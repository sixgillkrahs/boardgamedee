import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
} from "@/cartridges/types";
import {
  buildAgingPools,
  buildHazardDeck,
  buildRobinsonStartingDeck,
  FRIDAY_ABILITY_META,
  FRIDAY_DIFFICULTY_META,
  FRIDAY_PHASE_META,
  FRIDAY_PIRATES,
} from "./cards";
import type {
  FridayAbilityId,
  FridayAnimKind,
  FridayCommand,
  FridayConfig,
  FridayDifficulty,
  FridayFightingCard,
  FridayFightSummary,
  FridayHazardCard,
  FridayPhase,
  FridayPirateCard,
  FridayPlayedCard,
  FridayPlayerView,
  FridayScoreBreakdown,
  FridayState,
} from "./types";

export * from "./types";
export * from "./cards";

const PHASE_ORDER: FridayPhase[] = ["green", "yellow", "red", "pirates"];

function nextRand(rngState: number): { value: number; nextState: number } {
  const next = (Math.imul(1664525, rngState >>> 0) + 1013904223) >>> 0;
  return { value: next / 0x100000000, nextState: next };
}

function shuffleWithRng<T>(
  arr: T[],
  initialSeed: number
): { items: T[]; nextSeed: number } {
  const items = [...arr];
  let seed = initialSeed >>> 0;
  for (let i = items.length - 1; i > 0; i--) {
    const r = nextRand(seed);
    seed = r.nextState;
    const j = Math.floor(r.value * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return { items, nextSeed: seed };
}

function pushAnim(
  state: FridayState,
  kind: FridayAnimKind,
  labelVi: string,
  extra?: { deltaLife?: number; cardUid?: string }
): void {
  state.actionSeq += 1;
  state.recentAnims.push({
    id: state.actionSeq,
    kind,
    labelVi,
    deltaLife: extra?.deltaLife,
    cardUid: extra?.cardUid,
  });
  if (state.recentAnims.length > 16) {
    state.recentAnims = state.recentAnims.slice(-16);
  }
}

function countAllAgingCardsInRobinsonPool(state: FridayState): number {
  let count = 0;
  for (const c of state.robinsonDeck) if (c.kind === "aging") count += 1;
  for (const c of state.robinsonDiscard) if (c.kind === "aging") count += 1;
  for (const pc of state.playedCards) if (pc.card.kind === "aging") count += 1;
  if (state.pendingAbility?.kind === "sort_3") {
    for (const c of state.pendingAbility.cards) if (c.kind === "aging") count += 1;
  }
  return count;
}

function computeDynamicPirateTarget(
  state: FridayState,
  pirate: FridayPirateCard
): number {
  if (pirate.special === "plus_2_per_aging") {
    const totalAgingPool = state.config.difficulty >= 3 ? 11 : 10;
    const enteredCount = Math.max(
      countAllAgingCardsInRobinsonPool(state),
      totalAgingPool - state.agingDeck.length
    );
    return pirate.hazardValue + enteredCount * 2;
  }
  if (pirate.special === "remaining_hazards") {
    const redSum = state.hazardDiscard.reduce(
      (sum, h) => sum + h.hazardValues[2],
      0
    );
    return Math.max(15, redSum);
  }
  return pirate.hazardValue;
}

function computeEffectiveFreeCards(
  state: FridayState,
  pirate: FridayPirateCard | null,
  hazard: FridayHazardCard | null
): number {
  if (pirate) {
    if (pirate.special === "remaining_hazards") {
      const remFree = state.hazardDiscard.reduce((sum, h) => sum + h.freeCards, 0);
      return (remFree > 0 ? remFree : 5) + state.freeDrawBonus;
    }
    return pirate.freeCards + state.freeDrawBonus;
  }
  if (hazard) {
    return hazard.freeCards + state.freeDrawBonus;
  }
  return 0;
}

export function computeFightSummary(state: FridayState): FridayFightSummary | null {
  if (
    (state.step !== "FightStep" && state.step !== "DestroyCardsStep") ||
    (!state.activeHazard && !state.activePirate)
  ) {
    return null;
  }

  const pirate = state.activePirate;
  const hazard = state.activeHazard;

  // Determine effective phase (Phase -1 ability reduces Red->Yellow->Green for Hazards, not Pirates)
  const baseIdx =
    state.phase === "green" ? 0 : state.phase === "yellow" ? 1 : state.phase === "red" ? 2 : 3;
  const effectivePhaseIdx = pirate
    ? 3
    : Math.max(0, Math.min(2, baseIdx - state.phaseReductionCount));
  const effectivePhase = PHASE_ORDER[effectivePhaseIdx];

  let targetHazardValue = 0;
  if (pirate) {
    targetHazardValue = computeDynamicPirateTarget(state, pirate);
  } else if (hazard) {
    targetHazardValue = hazard.hazardValues[effectivePhaseIdx];
  }

  const eachPlus1 = pirate?.special === "each_card_plus_1" ? 1 : 0;

  // Step A: Base contribution per card (with double & each_card_plus_1)
  const cardScores = state.playedCards.map((pc) => {
    const doubledMult = pc.doubled ? 2 : 1;
    const val = pc.card.fightValue * doubledMult + eachPlus1;
    return { uid: pc.card.uid, val };
  });

  // Step B: Apply "Hoảng Sợ" (highest_zero) aging penalty — each active Scared card zeroes 1 highest card
  const scaredCount = state.playedCards.filter(
    (pc) => pc.card.agingEffect === "highest_zero"
  ).length;
  const zeroedSet = new Set<string>();
  if (scaredCount > 0) {
    const sortedForZero = [...cardScores].sort((a, b) => b.val - a.val);
    for (let i = 0; i < Math.min(scaredCount, sortedForZero.length); i++) {
      if (sortedForZero[i].val > 0) {
        zeroedSet.add(sortedForZero[i].uid);
      }
    }
  }

  const afterScared = cardScores.map((cs) => ({
    uid: cs.uid,
    val: zeroedSet.has(cs.uid) ? 0 : cs.val,
  }));

  const rawFightTotal = afterScared.reduce((sum, cs) => sum + cs.val, 0);

  // Step C: Apply Pirate "half_cards_count" — ceil(N / 2) cards count, and all Aging cards MUST be included
  let effectiveFightTotal = rawFightTotal;
  let countedUids = afterScared.map((c) => c.uid);
  let halvedCardLimit: number | null = null;

  if (pirate?.special === "half_cards_count" && afterScared.length > 0) {
    halvedCardLimit = Math.ceil(afterScared.length / 2);
    const kindByUid = new Map(
      state.playedCards.map((pc) => [pc.card.uid, pc.card.kind] as const)
    );
    const agingItems = afterScared
      .filter((c) => kindByUid.get(c.uid) === "aging")
      .sort((a, b) => b.val - a.val);
    const normalItems = afterScared
      .filter((c) => kindByUid.get(c.uid) !== "aging")
      .sort((a, b) => b.val - a.val);
    const chosenAging = agingItems.slice(0, halvedCardLimit);
    const remainingSlots = Math.max(0, halvedCardLimit - chosenAging.length);
    const chosen = [...chosenAging, ...normalItems.slice(0, remainingSlots)];
    countedUids = chosen.map((c) => c.uid);
    effectiveFightTotal = chosen.reduce((sum, c) => sum + c.val, 0);
  }

  // Step D: End-of-fight aging life penalties
  let endOfFightLifePenalty = 0;
  for (const pc of state.playedCards) {
    if (pc.card.agingEffect === "lose_life_1") endOfFightLifePenalty += 1;
    else if (pc.card.agingEffect === "lose_life_2") endOfFightLifePenalty += 2;
  }

  const effectiveFreeCardsAllowed = computeEffectiveFreeCards(state, pirate, hazard);
  const freeSlotsRemaining = state.stopTriggered
    ? 0
    : Math.max(0, effectiveFreeCardsAllowed - state.freeDrawsUsed);
  const paidSlotsCount = state.playedCards.filter((pc) => pc.slot === "paid").length;
  const extraCardLifeCost = pirate?.special === "extra_card_cost_2" ? 2 : 1;

  const deficit = Math.max(0, targetHazardValue - effectiveFightTotal);

  return {
    rawFightTotal,
    effectiveFightTotal,
    targetHazardValue,
    deficit,
    isWinning: deficit === 0,
    endOfFightLifePenalty,
    extraCardLifeCost,
    freeSlotsRemaining,
    paidSlotsCount,
    effectivePhase,
    phaseStepsReduced: state.phaseReductionCount,
    halvedCardLimit,
    countedUids,
    zeroedUids: Array.from(zeroedSet),
    stopTriggered: state.stopTriggered,
    effectiveFreeCardsAllowed,
  };
}

export function computeFinalScore(state: FridayState): FridayScoreBreakdown {
  const allRobinsonCards: FridayFightingCard[] = [
    ...state.robinsonDeck,
    ...state.robinsonDiscard,
    ...state.playedCards.map((p) => p.card),
    ...(state.pendingAbility?.kind === "sort_3" ? state.pendingAbility.cards : []),
  ];

  let fightingSum = 0;
  let agingCount = 0;
  for (const card of allRobinsonCards) {
    if (card.kind === "aging") {
      agingCount += 1;
    } else {
      fightingSum += card.fightValue;
    }
  }

  const agingPenalty = agingCount * 5;
  const piratesDefeated = state.defeatedPirateIds.length;
  const pirateBonus = piratesDefeated * 15;
  const remainingLife = state.outcome === "victory" ? Math.max(0, state.life) : 0;
  const lifeBonus = remainingLife * 5;
  const unbeatenHazards =
    state.hazardDeck.length +
    state.hazardDiscard.length +
    state.hazardChoices.length +
    (state.activeHazard ? 1 : 0);
  const hazardPenalty = unbeatenHazards * 3;

  const total =
    fightingSum - agingPenalty + pirateBonus + lifeBonus - hazardPenalty;

  return {
    fightingSum,
    agingCount,
    agingPenalty,
    piratesDefeated,
    pirateBonus,
    remainingLife,
    lifeBonus,
    unbeatenHazards,
    hazardPenalty,
    total,
  };
}

function drawOneFromRobinson(
  state: FridayState,
  events: MatchEventRecord[]
): FridayFightingCard | null {
  if (state.robinsonDeck.length === 0) {
    if (state.robinsonDiscard.length === 0 && state.agingDeck.length === 0) {
      return null;
    }
    const pool = [...state.robinsonDiscard];
    state.robinsonDiscard = [];
    const aged = state.agingDeck.shift() ?? null;
    if (aged) {
      pool.push(aged);
      pushAnim(state, "aging", `Lão hóa: thêm "${aged.nameVi}" vào bộ bài`, {
        cardUid: aged.uid,
      });
      events.push({
        eventType: "FRIDAY_AGING_ADDED",
        message: `Hết chồng rút! Thêm thẻ Lão Hóa "${aged.nameVi}" và xào lại bài.`,
        visibleToSeatNos: "all",
      });
    }
    const shuffled = shuffleWithRng(pool, state.rngState);
    state.robinsonDeck = shuffled.items;
    state.rngState = shuffled.nextSeed;
  }
  return state.robinsonDeck.shift() ?? null;
}

function advanceHazardQueueOrPhase(
  state: FridayState,
  events: MatchEventRecord[]
): void {
  state.activeHazard = null;
  state.playedCards = [];
  state.freeDrawsUsed = 0;
  state.freeDrawBonus = 0;
  state.phaseReductionCount = 0;
  state.stopTriggered = false;
  state.pendingAbility = null;
  state.destroyBudget = 0;
  state.destroyedCount = 0;

  if (state.hazardDeck.length === 0) {
    if (state.hazardDiscard.length === 0) {
      state.phase = "pirates";
      state.step = "ChoosePirateStep";
      pushAnim(state, "phase_up", "Vượt qua toàn bộ hiểm họa! Đối đầu Hải Tặc");
      state.lastActionSummaryVi =
        "Bạn đã chinh phục sạch hiểm họa trên đảo! Chọn 1 trong 2 Hải Tặc để quyết đấu.";
      events.push({
        eventType: "FRIDAY_PIRATE_PHASE",
        message: state.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return;
    }

    if (state.phase === "green") {
      state.phase = "yellow";
      const shuffled = shuffleWithRng(state.hazardDiscard, state.rngState);
      state.hazardDeck = shuffled.items;
      state.hazardDiscard = [];
      state.rngState = shuffled.nextSeed;
      pushAnim(state, "phase_up", "Bước sang Giai đoạn Vàng!");
      events.push({
        eventType: "FRIDAY_PHASE_YELLOW",
        message: "Hết hiểm họa Rừng Xanh! Bước sang Giai đoạn 2: Hoàng Hôn (Vàng).",
        visibleToSeatNos: "all",
      });
    } else if (state.phase === "yellow") {
      state.phase = "red";
      const shuffled = shuffleWithRng(state.hazardDiscard, state.rngState);
      state.hazardDeck = shuffled.items;
      state.hazardDiscard = [];
      state.rngState = shuffled.nextSeed;
      pushAnim(state, "phase_up", "Bước sang Giai đoạn Đỏ!");
      events.push({
        eventType: "FRIDAY_PHASE_RED",
        message: "Hết hiểm họa Hoàng Hôn! Bước sang Giai đoạn 3: Núi Lửa (Đỏ).",
        visibleToSeatNos: "all",
      });
    } else {
      state.phase = "pirates";
      state.step = "ChoosePirateStep";
      pushAnim(state, "phase_up", "Chạm trán Hải Tặc cuối cùng!");
      state.lastActionSummaryVi =
        "Kết thúc Giai đoạn Đỏ! Chọn 1 trong 2 Hải Tặc để chiến đấu thoát khỏi đảo.";
      events.push({
        eventType: "FRIDAY_PIRATE_PHASE",
        message: state.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return;
    }
  }

  const drawCount = Math.min(2, state.hazardDeck.length);
  state.hazardChoices = state.hazardDeck.splice(0, drawCount);
  state.step = "ChooseHazardStep";
  state.turnNumber += 1;
}

function finishDefeat(
  state: FridayState,
  reasonVi: string,
  events: MatchEventRecord[]
): void {
  state.step = "MatchOver";
  state.outcome = "defeat";
  state.defeatReasonVi = reasonVi;
  state.pendingAbility = null;
  state.scoreBreakdown = computeFinalScore(state);
  pushAnim(state, "defeat", "Thất bại trên đảo hoang");
  state.lastActionSummaryVi = `${reasonVi} Tổng điểm: ${state.scoreBreakdown.total}.`;
  events.push({
    eventType: "FRIDAY_DEFEAT",
    message: state.lastActionSummaryVi,
    visibleToSeatNos: "all",
  });
}

function finishVictory(state: FridayState, events: MatchEventRecord[]): void {
  state.step = "MatchOver";
  state.outcome = "victory";
  state.defeatReasonVi = null;
  state.pendingAbility = null;
  state.scoreBreakdown = computeFinalScore(state);
  pushAnim(state, "victory", "Đánh bại cả 2 Hải Tặc! Thoát đảo thành công");
  state.lastActionSummaryVi = `Chiến thắng! Bạn đã giúp Robinson thoát khỏi đảo với ${state.scoreBreakdown.total} điểm.`;
  events.push({
    eventType: "FRIDAY_VICTORY",
    message: state.lastActionSummaryVi,
    visibleToSeatNos: "all",
  });
}

function discardPlayedCardsToRobinson(state: FridayState): void {
  for (const pc of state.playedCards) {
    state.robinsonDiscard.push(pc.card);
  }
  state.playedCards = [];
}

function canAffordAnyDestroy(state: FridayState): boolean {
  return state.playedCards.some((pc) => pc.card.destroyCost <= state.destroyBudget);
}

function applyImmediateOrTargetedAbility(
  state: FridayState,
  sourcePc: FridayPlayedCard,
  ability: FridayAbilityId,
  events: MatchEventRecord[]
): void {
  if (ability === "none") {
    throw new Error("Lá bài này không có kỹ năng kích hoạt.");
  }

  if (ability === "life_plus_1" || ability === "life_plus_2") {
    const gain = ability === "life_plus_2" ? 2 : 1;
    const prevLife = state.life;
    state.life = Math.min(state.maxLife, state.life + gain);
    const actual = state.life - prevLife;
    sourcePc.abilityUsed = true;
    pushAnim(state, "ability", `${sourcePc.card.nameVi}: +${actual} Máu`, {
      deltaLife: actual,
      cardUid: sourcePc.card.uid,
    });
    state.lastActionSummaryVi = `Dùng ${sourcePc.card.nameVi}: hồi ${actual} Máu (${state.life}/${state.maxLife}).`;
    events.push({
      eventType: "FRIDAY_ABILITY",
      message: state.lastActionSummaryVi,
      visibleToSeatNos: "all",
    });
    return;
  }

  if (ability === "card_plus_1" || ability === "card_plus_2") {
    const extra = ability === "card_plus_2" ? 2 : 1;
    sourcePc.abilityUsed = true;
    const drawnNames: string[] = [];
    for (let i = 0; i < extra; i++) {
      const card = drawOneFromRobinson(state, events);
      if (!card) break;
      state.playedCards.push({
        card,
        slot: "free",
        abilityUsed: false,
        doubled: false,
      });
      drawnNames.push(card.nameVi);
      if (card.agingEffect === "stop") {
        state.stopTriggered = true;
      }
    }
    pushAnim(
      state,
      "ability",
      `${sourcePc.card.nameVi}: +${drawnNames.length} lá`,
      { cardUid: sourcePc.card.uid }
    );
    state.lastActionSummaryVi =
      drawnNames.length > 0
        ? `Dùng ${sourcePc.card.nameVi}: rút thêm ${drawnNames.join(", ")}.`
        : `Dùng ${sourcePc.card.nameVi} nhưng bộ bài đã cạn.`;
    events.push({
      eventType: "FRIDAY_ABILITY",
      message: state.lastActionSummaryVi,
      visibleToSeatNos: "all",
    });
    return;
  }

  if (ability === "phase_minus_1") {
    sourcePc.abilityUsed = true;
    if (state.activePirate) {
      state.lastActionSummaryVi =
        "Hạ 1 bậc không có tác dụng với Hải Tặc, nhưng kỹ năng đã được ghi nhận.";
    } else {
      state.phaseReductionCount += 1;
      pushAnim(state, "ability", `${sourcePc.card.nameVi}: Hạ 1 bậc hiểm họa`, {
        cardUid: sourcePc.card.uid,
      });
      state.lastActionSummaryVi = `Dùng ${sourcePc.card.nameVi}: giảm 1 bậc độ khó của hiểm họa hiện tại.`;
    }
    events.push({
      eventType: "FRIDAY_ABILITY",
      message: state.lastActionSummaryVi,
      visibleToSeatNos: "all",
    });
    return;
  }

  if (ability === "sort_3") {
    sourcePc.abilityUsed = true;
    const peekCount = Math.min(3, state.robinsonDeck.length);
    if (peekCount === 0) {
      pushAnim(state, "ability", `${sourcePc.card.nameVi}: chồng rút đang trống`, {
        cardUid: sourcePc.card.uid,
      });
      state.lastActionSummaryVi = `Dùng ${sourcePc.card.nameVi}: chồng rút không còn lá để soi.`;
      return;
    }
    const cards = state.robinsonDeck.splice(0, peekCount);
    state.pendingAbility = {
      kind: "sort_3",
      sourceUid: sourcePc.card.uid,
      cards,
      discardedUid: null,
    };
    pushAnim(state, "ability", `${sourcePc.card.nameVi}: Soi ${peekCount} lá đầu`, {
      cardUid: sourcePc.card.uid,
    });
    state.lastActionSummaryVi = `Đang xem ${peekCount} lá đầu chồng rút: chọn bỏ 1 lá (tùy chọn) và sắp xếp lại thứ tự.`;
    return;
  }

  // Targeted abilities
  if (ability === "destroy") {
    const hasTarget = state.playedCards.some((p) => p.card.uid !== sourcePc.card.uid);
    if (!hasTarget) {
      throw new Error("Cần có ít nhất 1 lá khác trên bàn để tiêu hủy.");
    }
    state.pendingAbility = { kind: "destroy", sourceUid: sourcePc.card.uid };
    state.lastActionSummaryVi = `Chọn 1 lá bài khác trên bàn để tiêu hủy vĩnh viễn.`;
    return;
  }

  if (ability === "double") {
    const hasTarget = state.playedCards.some(
      (p) => p.card.uid !== sourcePc.card.uid && !p.doubled
    );
    if (!hasTarget) {
      throw new Error("Không có lá bài phù hợp để nhân đôi.");
    }
    state.pendingAbility = { kind: "double", sourceUid: sourcePc.card.uid };
    state.lastActionSummaryVi = `Chọn 1 lá bài khác trên bàn để nhân đôi sức mạnh.`;
    return;
  }

  if (ability === "copy") {
    const hasTarget = state.playedCards.some(
      (p) =>
        p.card.uid !== sourcePc.card.uid &&
        p.card.ability !== "none" &&
        p.card.ability !== "copy"
    );
    if (!hasTarget) {
      throw new Error("Không có lá bài khác mang kỹ năng hợp lệ để sao chép.");
    }
    state.pendingAbility = { kind: "copy", sourceUid: sourcePc.card.uid };
    state.lastActionSummaryVi = `Chọn 1 lá bài có kỹ năng trên bàn để sao chép.`;
    return;
  }

  if (ability === "exchange_1" || ability === "exchange_2") {
    const hasTarget = state.playedCards.some((p) => p.card.uid !== sourcePc.card.uid);
    if (!hasTarget) {
      throw new Error("Cần có lá khác trên bàn để đổi bài.");
    }
    state.pendingAbility = {
      kind: "exchange",
      sourceUid: sourcePc.card.uid,
      remaining: ability === "exchange_2" ? 2 : 1,
    };
    state.lastActionSummaryVi = `Chọn lá bài trên bàn để bỏ và rút lá mới thay thế (còn ${ability === "exchange_2" ? 2 : 1} lần).`;
    return;
  }

  if (ability === "below_pile") {
    const hasTarget = state.playedCards.some((p) => p.card.uid !== sourcePc.card.uid);
    if (!hasTarget) {
      throw new Error("Cần có lá khác trên bàn để đưa xuống đáy chồng rút.");
    }
    state.pendingAbility = { kind: "below_pile", sourceUid: sourcePc.card.uid };
    state.lastActionSummaryVi = `Chọn 1 lá trên bàn để đặt xuống dưới cùng chồng rút Robinson.`;
  }
}

export const fridayCartridge: GameCartridge<
  FridayConfig,
  FridayState,
  FridayCommand,
  FridayPlayerView
> = {
  cartridgeId: "friday",
  title: "Friday: Đảo Hoang Robinson",
  subtitle: "1 người chơi (Solo) • Xây bộ bài sinh tồn & Đánh bại 2 Hải Tặc",
  description:
    "Nhập vai thổ dân Friday rèn luyện Robinson vụng về qua 3 giai đoạn Hiểm Họa (Xanh, Vàng, Đỏ), thanh lọc bài yếu bằng những trận thua có tính toán, đối phó bài Lão Hóa và hạ gục 2 Hải Tặc cuối cùng.",
  minSeats: 1,
  maxSeats: 1,
  available: true,

  defaultConfig(seatCount: number): FridayConfig {
    void seatCount;
    return { difficulty: 1 };
  },

  validateConfig(config, seatCount) {
    if (seatCount !== 1) {
      return { valid: false, error: "Friday là trò chơi độc lập dành cho đúng 1 người chơi." };
    }
    const diff = config?.difficulty ?? 1;
    if (![1, 2, 3, 4].includes(diff)) {
      return { valid: false, error: "Độ khó phải nằm trong khoảng Cấp 1 đến Cấp 4." };
    }
    return { valid: true };
  },

  createInitialState({
    config,
    seats,
    nowMs,
    rng,
  }): CartridgeTransitionResult<FridayState> {
    void nowMs;
    const diff: FridayDifficulty = ([1, 2, 3, 4].includes(config?.difficulty)
      ? config.difficulty
      : 1) as FridayDifficulty;
    const meta = FRIDAY_DIFFICULTY_META[diff];
    const seed = Math.floor((rng ? rng() : Math.random()) * 0x7fffffff) || 24681357;

    let robinsonPool = buildRobinsonStartingDeck();
    const agingPools = buildAgingPools(meta.includeVeryStupid);
    const shufNorm = shuffleWithRng(agingPools.normal, seed);
    const shufDiff = shuffleWithRng(agingPools.difficult, shufNorm.nextSeed);
    const agingDeck = [...shufNorm.items, ...shufDiff.items];

    if (meta.initialAgingInDeck > 0 && agingDeck.length > 0) {
      const earlyAging = agingDeck.shift()!;
      robinsonPool.push(earlyAging);
    }

    const shufRob = shuffleWithRng(robinsonPool, shufDiff.nextSeed);
    const shufHaz = shuffleWithRng(buildHazardDeck(), shufRob.nextSeed);
    const shufPir = shuffleWithRng(FRIDAY_PIRATES, shufHaz.nextSeed);

    const hazardDeck = shufHaz.items;
    const hazardChoices = hazardDeck.splice(0, 2);
    const pirates = shufPir.items.slice(0, 2);
    const seat = seats[0];

    const state: FridayState = {
      config: { difficulty: diff },
      step: "ChooseHazardStep",
      phase: "green",
      phaseReductionCount: 0,
      turnNumber: 1,
      seatNo: seat?.seatNo ?? 1,
      playerName: seat?.displayName ?? "Friday",
      life: meta.startLife,
      maxLife: meta.maxLife,
      robinsonDeck: shufRob.items,
      robinsonDiscard: [],
      agingDeck,
      hazardDeck,
      hazardDiscard: [],
      hazardChoices,
      activeHazard: null,
      pirates,
      defeatedPirateIds: [],
      activePirate: null,
      playedCards: [],
      freeDrawsUsed: 0,
      freeDrawBonus: 0,
      stopTriggered: false,
      pendingAbility: null,
      destroyBudget: 0,
      destroyedCount: 0,
      outcome: null,
      defeatReasonVi: null,
      scoreBreakdown: null,
      recentAnims: [],
      lastActionSummaryVi: `Ván sinh tồn (${meta.nameVi}) bắt đầu! Chọn 1 trong 2 Hiểm Họa để đối mặt.`,
      actionSeq: 1,
      rngState: shufPir.nextSeed,
    };

    return {
      state,
      events: [
        {
          eventType: "FRIDAY_MATCH_START",
          message: state.lastActionSummaryVi,
          visibleToSeatNos: "all",
        },
      ],
      phaseDeadlineMs: null,
    };
  },

  reduce({ state, command, actorSeatNo }): CartridgeTransitionResult<FridayState> {
    if (state.step === "MatchOver") {
      throw new Error("Trận đấu đã kết thúc.");
    }
    if (actorSeatNo !== state.seatNo) {
      throw new Error("Chỉ người chơi trong phòng mới có thể điều khiển.");
    }

    const next: FridayState = structuredClone(state);
    const events: MatchEventRecord[] = [];

    if (command.type === "CHOOSE_HAZARD") {
      if (next.step !== "ChooseHazardStep") {
        throw new Error("Hiện không phải bước chọn Hiểm Họa.");
      }
      const idx = next.hazardChoices.findIndex((h) => h.uid === command.hazardUid);
      if (idx < 0) {
        throw new Error("Không tìm thấy lá Hiểm Họa đã chọn.");
      }
      const chosen = next.hazardChoices[idx];
      const other = next.hazardChoices.filter((_, i) => i !== idx);
      next.hazardDiscard.push(...other);
      next.hazardChoices = [];
      next.activeHazard = chosen;
      next.activePirate = null;
      next.playedCards = [];
      next.freeDrawsUsed = 0;
      next.freeDrawBonus = 0;
      next.phaseReductionCount = 0;
      next.stopTriggered = false;
      next.pendingAbility = null;
      next.step = "FightStep";
      next.actionSeq += 1;
      next.lastActionSummaryVi = `Đối đầu "${chosen.hazardNameVi}" (${chosen.freeCards} lá miễn phí, cần ${chosen.hazardValues[next.phase === "green" ? 0 : next.phase === "yellow" ? 1 : 2]} điểm).`;
      events.push({
        eventType: "FRIDAY_CHOOSE_HAZARD",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "SKIP_LAST_HAZARD") {
      if (next.step !== "ChooseHazardStep" || next.hazardChoices.length !== 1) {
        throw new Error("Chỉ có thể bỏ qua khi chỉ còn duy nhất 1 lá Hiểm Họa cuối giai đoạn.");
      }
      const skipped = next.hazardChoices[0];
      next.hazardDiscard.push(skipped);
      next.hazardChoices = [];
      next.lastActionSummaryVi = `Đã bỏ qua Hiểm Họa cuối cùng "${skipped.hazardNameVi}" để sang giai đoạn mới.`;
      events.push({
        eventType: "FRIDAY_SKIP_HAZARD",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      advanceHazardQueueOrPhase(next, events);
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "CHOOSE_PIRATE") {
      if (next.step !== "ChoosePirateStep") {
        throw new Error("Hiện chưa đến lượt chọn Hải Tặc.");
      }
      const pirate = next.pirates.find(
        (p) => p.id === command.pirateId && !next.defeatedPirateIds.includes(p.id)
      );
      if (!pirate) {
        throw new Error("Hải Tặc không hợp lệ hoặc đã bị đánh bại.");
      }
      next.activePirate = pirate;
      next.activeHazard = null;
      next.playedCards = [];
      next.freeDrawsUsed = 0;
      next.freeDrawBonus = 0;
      next.phaseReductionCount = 0;
      next.stopTriggered = false;
      next.pendingAbility = null;
      next.step = "FightStep";
      next.actionSeq += 1;
      next.lastActionSummaryVi = `Quyết đấu Hải Tặc "${pirate.nameVi}"! ${pirate.specialDescVi}`;
      events.push({
        eventType: "FRIDAY_CHOOSE_PIRATE",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "DRAW_CARD") {
      if (next.step !== "FightStep") {
        throw new Error("Hiện không phải bước chiến đấu.");
      }
      if (next.pendingAbility) {
        throw new Error("Hãy hoàn tất kỹ năng đang chờ trước khi rút bài.");
      }
      const summary = computeFightSummary(next)!;
      const isFree = summary.freeSlotsRemaining > 0;
      if (!isFree) {
        if (next.life - summary.extraCardLifeCost < 0) {
          throw new Error("Không đủ Máu để rút thêm lá trả phí.");
        }
        next.life -= summary.extraCardLifeCost;
      } else {
        next.freeDrawsUsed += 1;
      }

      const card = drawOneFromRobinson(next, events);
      if (!card) {
        if (!isFree) {
          // Refund if no cards exist anywhere
          next.life += summary.extraCardLifeCost;
        }
        throw new Error("Không còn lá bài nào để rút.");
      }

      next.playedCards.push({
        card,
        slot: isFree ? "free" : "paid",
        abilityUsed: false,
        doubled: false,
      });

      if (card.agingEffect === "stop") {
        next.stopTriggered = true;
      }

      pushAnim(
        next,
        isFree ? "draw" : "paid_draw",
        isFree
          ? `Rút miễn phí: ${card.nameVi}`
          : `Trả ${summary.extraCardLifeCost} Máu rút: ${card.nameVi}`,
        {
          deltaLife: isFree ? 0 : -summary.extraCardLifeCost,
          cardUid: card.uid,
        }
      );
      next.lastActionSummaryVi = isFree
        ? `Rút miễn phí: ${card.nameVi} (${card.fightValue >= 0 ? `+${card.fightValue}` : card.fightValue}).`
        : `Trả ${summary.extraCardLifeCost} Máu rút thêm: ${card.nameVi} (${card.fightValue >= 0 ? `+${card.fightValue}` : card.fightValue}).`;
      events.push({
        eventType: "FRIDAY_DRAW_CARD",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "DRAW_ALL_FREE") {
      if (next.step !== "FightStep") {
        throw new Error("Hiện không phải bước chiến đấu.");
      }
      if (next.pendingAbility) {
        throw new Error("Hãy hoàn tất kỹ năng đang chờ trước khi rút bài.");
      }
      const summary = computeFightSummary(next)!;
      if (summary.freeSlotsRemaining <= 0) {
        throw new Error("Đã hết lượt rút miễn phí.");
      }
      const names: string[] = [];
      let remaining = summary.freeSlotsRemaining;
      while (remaining > 0 && !next.stopTriggered) {
        const card = drawOneFromRobinson(next, events);
        if (!card) break;
        next.freeDrawsUsed += 1;
        remaining -= 1;
        next.playedCards.push({
          card,
          slot: "free",
          abilityUsed: false,
          doubled: false,
        });
        names.push(card.nameVi);
        if (card.agingEffect === "stop") {
          next.stopTriggered = true;
          break;
        }
      }
      if (names.length === 0) {
        throw new Error("Không còn lá bài nào để rút.");
      }
      pushAnim(next, "draw", `Rút ${names.length} lá miễn phí`);
      next.lastActionSummaryVi = next.stopTriggered
        ? `Rút ${names.join(", ")} — gặp Kiệt Sức nên dừng rút miễn phí!`
        : `Đã rút ${names.length} lá miễn phí: ${names.join(", ")}.`;
      events.push({
        eventType: "FRIDAY_DRAW_FREE_ALL",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "ACTIVATE_ABILITY") {
      if (next.step !== "FightStep") {
        throw new Error("Chỉ có thể dùng kỹ năng trong bước chiến đấu.");
      }
      if (next.pendingAbility) {
        throw new Error("Đang có kỹ năng khác chờ chọn mục tiêu.");
      }
      const sourcePc = next.playedCards.find((p) => p.card.uid === command.cardUid);
      if (!sourcePc) {
        throw new Error("Không tìm thấy lá bài trên bàn.");
      }
      if (sourcePc.abilityUsed) {
        throw new Error("Kỹ năng của lá bài này đã được sử dụng trong trận.");
      }
      applyImmediateOrTargetedAbility(next, sourcePc, sourcePc.card.ability, events);
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "CANCEL_ABILITY") {
      if (!next.pendingAbility) {
        throw new Error("Không có kỹ năng nào đang chờ.");
      }
      if (next.pendingAbility.kind === "sort_3") {
        throw new Error("Đã mở xem 3 lá đầu, hãy bấm Xác nhận thứ tự.");
      }
      // If exchange_2 already did 1 exchange, keep abilityUsed = true; otherwise cancel cleanly
      if (
        next.pendingAbility.kind === "exchange" &&
        next.pendingAbility.remaining === 1
      ) {
        const src = next.playedCards.find(
          (p) => p.card.uid === next.pendingAbility?.sourceUid
        );
        if (src && src.card.ability === "exchange_2") {
          src.abilityUsed = true;
        }
      }
      next.pendingAbility = null;
      next.actionSeq += 1;
      next.lastActionSummaryVi = "Đã hủy chọn mục tiêu kỹ năng.";
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "FINISH_EXCHANGE") {
      if (!next.pendingAbility || next.pendingAbility.kind !== "exchange") {
        throw new Error("Không ở trạng thái Đổi bài.");
      }
      const src = next.playedCards.find(
        (p) => p.card.uid === next.pendingAbility?.sourceUid
      );
      if (src) src.abilityUsed = true;
      next.pendingAbility = null;
      next.actionSeq += 1;
      next.lastActionSummaryVi = "Đã hoàn tất đổi bài.";
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "SELECT_ABILITY_TARGET") {
      if (!next.pendingAbility || next.pendingAbility.kind === "sort_3") {
        throw new Error("Không có kỹ năng chọn mục tiêu đang mở.");
      }
      const pending = next.pendingAbility;
      const sourcePc = next.playedCards.find((p) => p.card.uid === pending.sourceUid);
      const targetIdx = next.playedCards.findIndex(
        (p) => p.card.uid === command.targetUid
      );
      if (!sourcePc || targetIdx < 0) {
        throw new Error("Mục tiêu không hợp lệ.");
      }
      const targetPc = next.playedCards[targetIdx];
      if (targetPc.card.uid === sourcePc.card.uid) {
        throw new Error("Không thể tự chọn chính lá bài đang kích hoạt kỹ năng.");
      }

      if (pending.kind === "destroy") {
        sourcePc.abilityUsed = true;
        const [removed] = next.playedCards.splice(targetIdx, 1);
        next.pendingAbility = null;
        pushAnim(next, "destroy", `Tiêu hủy: ${removed.card.nameVi}`, {
          cardUid: removed.card.uid,
        });
        next.lastActionSummaryVi = `Dùng ${sourcePc.card.nameVi}: tiêu hủy vĩnh viễn "${removed.card.nameVi}".`;
      } else if (pending.kind === "double") {
        if (targetPc.doubled) {
          throw new Error("Lá này đã được nhân đôi trong trận.");
        }
        sourcePc.abilityUsed = true;
        targetPc.doubled = true;
        next.pendingAbility = null;
        pushAnim(next, "ability", `Nhân đôi: ${targetPc.card.nameVi}`, {
          cardUid: targetPc.card.uid,
        });
        next.lastActionSummaryVi = `Dùng ${sourcePc.card.nameVi}: nhân đôi sức mạnh của "${targetPc.card.nameVi}".`;
      } else if (pending.kind === "below_pile") {
        sourcePc.abilityUsed = true;
        const [moved] = next.playedCards.splice(targetIdx, 1);
        next.robinsonDeck.push(moved.card);
        next.pendingAbility = null;
        pushAnim(next, "ability", `Đưa ${moved.card.nameVi} xuống đáy`, {
          cardUid: moved.card.uid,
        });
        next.lastActionSummaryVi = `Đưa "${moved.card.nameVi}" xuống đáy chồng rút Robinson.`;
      } else if (pending.kind === "copy") {
        if (targetPc.card.ability === "none" || targetPc.card.ability === "copy") {
          throw new Error("Không thể sao chép lá này.");
        }
        sourcePc.abilityUsed = true;
        sourcePc.copiedFromUid = targetPc.card.uid;
        next.pendingAbility = null;
        applyImmediateOrTargetedAbility(
          next,
          sourcePc,
          targetPc.card.ability,
          events
        );
        return { state: next, events, phaseDeadlineMs: null };
      } else if (pending.kind === "exchange") {
        sourcePc.abilityUsed = true;
        const [discarded] = next.playedCards.splice(targetIdx, 1);
        next.robinsonDiscard.push(discarded.card);
        const replacement = drawOneFromRobinson(next, events);
        if (replacement) {
          next.playedCards.splice(targetIdx, 0, {
            card: replacement,
            slot: discarded.slot,
            abilityUsed: false,
            doubled: false,
          });
          if (replacement.agingEffect === "stop") {
            next.stopTriggered = true;
          }
        }
        const rem = pending.remaining - 1;
        if (
          rem > 0 &&
          next.playedCards.some((p) => p.card.uid !== sourcePc.card.uid)
        ) {
          next.pendingAbility = {
            kind: "exchange",
            sourceUid: sourcePc.card.uid,
            remaining: rem,
          };
        } else {
          next.pendingAbility = null;
        }
        pushAnim(
          next,
          "ability",
          replacement
            ? `Đổi ${discarded.card.nameVi} -> ${replacement.nameVi}`
            : `Bỏ ${discarded.card.nameVi}`,
          { cardUid: replacement?.uid ?? discarded.card.uid }
        );
        next.lastActionSummaryVi = replacement
          ? `Đã đổi "${discarded.card.nameVi}" lấy "${replacement.nameVi}".`
          : `Đã bỏ "${discarded.card.nameVi}" (chồng rút đã hết).`;
      }

      events.push({
        eventType: "FRIDAY_ABILITY_TARGET",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "SORT_3_DISCARD") {
      if (!next.pendingAbility || next.pendingAbility.kind !== "sort_3") {
        throw new Error("Không ở trạng thái Soi 3 lá.");
      }
      const p = next.pendingAbility;
      if (!p.cards.some((c) => c.uid === command.cardUid)) {
        throw new Error("Lá bài không nằm trong danh sách Soi 3 lá.");
      }
      p.discardedUid = p.discardedUid === command.cardUid ? null : command.cardUid;
      next.actionSeq += 1;
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "SORT_3_CONFIRM") {
      if (!next.pendingAbility || next.pendingAbility.kind !== "sort_3") {
        throw new Error("Không ở trạng thái Soi 3 lá.");
      }
      const p = next.pendingAbility;
      const discarded = p.discardedUid
        ? p.cards.find((c) => c.uid === p.discardedUid) ?? null
        : null;
      if (discarded) {
        next.robinsonDiscard.push(discarded);
      }
      const kept = p.cards.filter((c) => c.uid !== p.discardedUid);
      const byUid = new Map(kept.map((c) => [c.uid, c]));
      const ordered: FridayFightingCard[] = [];
      for (const uid of command.orderedUids) {
        const found = byUid.get(uid);
        if (found) {
          ordered.push(found);
          byUid.delete(uid);
        }
      }
      for (const leftover of byUid.values()) {
        ordered.push(leftover);
      }
      next.robinsonDeck = [...ordered, ...next.robinsonDeck];
      next.pendingAbility = null;
      next.actionSeq += 1;
      next.lastActionSummaryVi = discarded
        ? `Đã bỏ "${discarded.nameVi}" và xếp lại ${ordered.length} lá lên đầu chồng rút.`
        : `Đã sắp xếp lại ${ordered.length} lá lên đầu chồng rút.`;
      events.push({
        eventType: "FRIDAY_SORT_3",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "RESOLVE_FIGHT") {
      if (next.step !== "FightStep") {
        throw new Error("Hiện không phải bước kết thúc giao tranh.");
      }
      if (next.pendingAbility) {
        throw new Error("Hãy hoàn tất kỹ năng đang chờ trước.");
      }
      const summary = computeFightSummary(next)!;

      // Pirate fight resolution
      if (next.activePirate) {
        if (!summary.isWinning) {
          throw new Error("Chưa đủ điểm để đánh bại Hải Tặc! Hãy rút thêm bài hoặc Đầu hàng.");
        }
        const netLife = next.life - summary.endOfFightLifePenalty;
        if (netLife < 0) {
          next.life = netLife;
          finishDefeat(
            next,
            `Robinson cạn kiệt sinh lực sau đòn Lão Hóa khi đánh Hải Tặc "${next.activePirate.nameVi}".`,
            events
          );
          return { state: next, events, phaseDeadlineMs: null };
        }
        next.life = netLife;
        const defeated = next.activePirate;
        next.defeatedPirateIds.push(defeated.id);
        discardPlayedCardsToRobinson(next);
        next.activePirate = null;
        next.freeDrawsUsed = 0;
        next.freeDrawBonus = 0;
        next.phaseReductionCount = 0;
        next.stopTriggered = false;

        pushAnim(next, "win_pirate", `Hạ gục Hải Tặc: ${defeated.nameVi}!`, {
          deltaLife: -summary.endOfFightLifePenalty,
        });
        events.push({
          eventType: "FRIDAY_WIN_PIRATE",
          message: `Đánh bại Hải Tặc "${defeated.nameVi}"!`,
          visibleToSeatNos: "all",
        });

        const remainingPirates = next.pirates.filter(
          (p) => !next.defeatedPirateIds.includes(p.id)
        );
        if (remainingPirates.length === 0) {
          finishVictory(next, events);
          return { state: next, events, phaseDeadlineMs: null };
        }
        next.step = "ChoosePirateStep";
        next.lastActionSummaryVi = `Đã hạ gục "${defeated.nameVi}"! Còn 1 Hải Tặc cuối cùng: "${remainingPirates[0].nameVi}".`;
        return { state: next, events, phaseDeadlineMs: null };
      }

      // Hazard fight resolution
      const hazard = next.activeHazard!;
      if (summary.isWinning) {
        const netLife = next.life - summary.endOfFightLifePenalty;
        if (netLife < 0) {
          next.life = netLife;
          finishDefeat(
            next,
            `Robinson mất hết sinh lực vì hiệu ứng Lão Hóa khi vượt qua "${hazard.hazardNameVi}".`,
            events
          );
          return { state: next, events, phaseDeadlineMs: null };
        }
        next.life = netLife;
        discardPlayedCardsToRobinson(next);
        const knowledgeCard: FridayFightingCard = {
          uid: `know_${hazard.uid}`,
          templateId: hazard.templateId,
          kind: "knowledge",
          nameVi: hazard.rewardNameVi,
          fightValue: hazard.rewardFightValue,
          ability: hazard.rewardAbility,
          agingEffect: "none",
          destroyCost: 1,
          tier: hazard.tier,
        };
        next.robinsonDiscard.push(knowledgeCard);
        const abilityLabel =
          hazard.rewardAbility !== "none"
            ? ` (${FRIDAY_ABILITY_META[hazard.rewardAbility].nameVi})`
            : "";
        pushAnim(
          next,
          "win_hazard",
          `Vượt "${hazard.hazardNameVi}" -> +${hazard.rewardNameVi}`,
          {
            deltaLife: -summary.endOfFightLifePenalty,
            cardUid: knowledgeCard.uid,
          }
        );
        next.lastActionSummaryVi = `Thắng "${hazard.hazardNameVi}" (${summary.effectiveFightTotal}/${summary.targetHazardValue})! Nhận thẻ "${hazard.rewardNameVi}" (+${hazard.rewardFightValue})${abilityLabel}.`;
        events.push({
          eventType: "FRIDAY_WIN_HAZARD",
          message: next.lastActionSummaryVi,
          visibleToSeatNos: "all",
        });
        advanceHazardQueueOrPhase(next, events);
        return { state: next, events, phaseDeadlineMs: null };
      }

      // Lost against Hazard
      const totalLifeLoss = summary.deficit + summary.endOfFightLifePenalty;
      next.life -= totalLifeLoss;
      next.hazardDiscard.push(hazard);
      next.activeHazard = null;

      if (next.life < 0) {
        finishDefeat(
          next,
          `Robinson thất bại trước "${hazard.hazardNameVi}" và mất ${totalLifeLoss} Máu (sinh lực xuống dưới 0).`,
          events
        );
        return { state: next, events, phaseDeadlineMs: null };
      }

      next.destroyBudget = summary.deficit;
      next.destroyedCount = 0;

      pushAnim(
        next,
        "lose_hazard",
        `Thua "${hazard.hazardNameVi}" (-${totalLifeLoss} Máu)`,
        { deltaLife: -totalLifeLoss }
      );

      if (next.destroyBudget > 0 && canAffordAnyDestroy(next)) {
        next.step = "DestroyCardsStep";
        next.lastActionSummaryVi = `Thua "${hazard.hazardNameVi}", mất ${totalLifeLoss} Máu (còn ${next.life} Máu). Bạn có ${next.destroyBudget} điểm Tiêu Hủy để xóa bài yếu trên bàn!`;
        events.push({
          eventType: "FRIDAY_LOSE_HAZARD",
          message: next.lastActionSummaryVi,
          visibleToSeatNos: "all",
        });
        return { state: next, events, phaseDeadlineMs: null };
      }

      discardPlayedCardsToRobinson(next);
      next.lastActionSummaryVi = `Thua "${hazard.hazardNameVi}", mất ${totalLifeLoss} Máu (còn ${next.life} Máu).`;
      events.push({
        eventType: "FRIDAY_LOSE_HAZARD",
        message: next.lastActionSummaryVi,
        visibleToSeatNos: "all",
      });
      advanceHazardQueueOrPhase(next, events);
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "DESTROY_CARD") {
      if (next.step !== "DestroyCardsStep") {
        throw new Error("Hiện không phải bước tiêu hủy bài.");
      }
      const idx = next.playedCards.findIndex(
        (pc) => pc.card.uid === command.cardUid
      );
      if (idx < 0) {
        throw new Error("Không tìm thấy lá bài để tiêu hủy.");
      }
      const target = next.playedCards[idx];
      if (target.card.destroyCost > next.destroyBudget) {
        throw new Error(
          `Lá "${target.card.nameVi}" cần ${target.card.destroyCost} điểm tiêu hủy, bạn chỉ còn ${next.destroyBudget}.`
        );
      }
      next.destroyBudget -= target.card.destroyCost;
      next.destroyedCount += 1;
      next.playedCards.splice(idx, 1);

      pushAnim(
        next,
        "destroy",
        `Xóa vĩnh viễn: ${target.card.nameVi} (-${target.card.destroyCost} ngân sách)`,
        { cardUid: target.card.uid }
      );
      events.push({
        eventType: "FRIDAY_DESTROY_CARD",
        message: `Đã tiêu hủy vĩnh viễn lá "${target.card.nameVi}" (chi phí ${target.card.destroyCost}).`,
        visibleToSeatNos: "all",
      });

      if (next.destroyBudget <= 0 || !canAffordAnyDestroy(next)) {
        const destroyed = next.destroyedCount;
        discardPlayedCardsToRobinson(next);
        advanceHazardQueueOrPhase(next, events);
        next.lastActionSummaryVi = `Đã tiêu hủy ${destroyed} lá bài và chuyển sang thử thách tiếp theo.`;
      } else {
        next.lastActionSummaryVi = `Đã xóa "${target.card.nameVi}". Còn ${next.destroyBudget} điểm Tiêu Hủy.`;
      }
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "FINISH_DESTROY") {
      if (next.step !== "DestroyCardsStep") {
        throw new Error("Hiện không phải bước tiêu hủy bài.");
      }
      const destroyed = next.destroyedCount;
      discardPlayedCardsToRobinson(next);
      advanceHazardQueueOrPhase(next, events);
      next.lastActionSummaryVi =
        destroyed > 0
          ? `Đã tiêu hủy ${destroyed} lá bài. Chọn Hiểm Họa tiếp theo.`
          : `Bỏ qua tiêu hủy bài. Chọn Hiểm Họa tiếp theo.`;
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "CONCEDE_FIGHT") {
      if (next.step !== "FightStep" || !next.activePirate) {
        throw new Error("Chỉ có thể đầu hàng khi đang đối đầu Hải Tặc.");
      }
      finishDefeat(
        next,
        `Robinson không đủ sức vượt qua Hải Tặc "${next.activePirate.nameVi}".`,
        events
      );
      return { state: next, events, phaseDeadlineMs: null };
    }

    throw new Error("Lệnh không hợp lệ.");
  },

  onPhaseTimeout({ state }): CartridgeTransitionResult<FridayState> {
    return { state, events: [], phaseDeadlineMs: null };
  },

  projectView({ state, viewerSeatNo }): FridayPlayerView {
    void viewerSeatNo;
    return {
      config: state.config,
      step: state.step,
      phase: state.phase,
      turnNumber: state.turnNumber,
      life: state.life,
      maxLife: state.maxLife,
      robinsonDeckCount: state.robinsonDeck.length,
      robinsonDiscardCount: state.robinsonDiscard.length,
      agingDeckCount: state.agingDeck.length,
      hazardDeckCount: state.hazardDeck.length,
      hazardDiscardCount: state.hazardDiscard.length,
      robinsonDeckCards: state.robinsonDeck,
      robinsonDiscardCards: state.robinsonDiscard,
      hazardChoices: state.hazardChoices,
      activeHazard: state.activeHazard,
      pirates: state.pirates,
      defeatedPirateIds: state.defeatedPirateIds,
      activePirate: state.activePirate,
      playedCards: state.playedCards,
      fightSummary: computeFightSummary(state),
      pendingAbility: state.pendingAbility,
      destroyBudget: state.destroyBudget,
      destroyedCount: state.destroyedCount,
      outcome: state.outcome,
      defeatReasonVi: state.defeatReasonVi,
      scoreBreakdown: state.scoreBreakdown,
      recentAnims: state.recentAnims,
      lastActionSummaryVi: state.lastActionSummaryVi,
      actionSeq: state.actionSeq,
    };
  },

  resolveChannels({ state, viewerSeatNo }): ChannelPermission[] {
    void state;
    return [
      {
        channelId: "table",
        label: "Nhật ký sinh tồn",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state: FridayState): boolean {
    return state.step === "MatchOver";
  },

  getWinningFaction(state: FridayState): string | null {
    if (state.step !== "MatchOver") return null;
    if (state.outcome === "victory") {
      return `${state.playerName} (${state.scoreBreakdown?.total ?? 0} điểm)`;
    }
    return "Đảo Hoang & Hải Tặc";
  },
};
