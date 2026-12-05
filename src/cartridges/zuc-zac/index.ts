import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import {
  chooseBotLocksForCard,
  getZucZacCard,
  isZucZacFiveOfAKind,
  matchesZucZacCard,
  ZUC_ZAC_DECK_DEFS,
} from "./cards";
import type {
  ZucZacAnimEvent,
  ZucZacCommand,
  ZucZacConfig,
  ZucZacMode,
  ZucZacPlayerView,
  ZucZacSeatState,
  ZucZacSeatView,
  ZucZacState,
} from "./types";

export * from "./types";
export * from "./cards";

const INITIAL_TABLE_CARDS = 7;
const MAX_TABLE_CARDS_END = 12;
const INITIAL_GOLD_SUPPLY = 5;
const INITIAL_RED_SUPPLY = 10;
const GOLD_TOKEN_POINTS = 15;
const RED_TOKEN_PENALTY = 5;
const COMBO_BONUS_POINTS = 3;
const ARENA_STARTING_LIVES = 3;

export const ZUC_ZAC_MODES: Record<
  ZucZacMode,
  { nameVi: string; shortVi: string; descVi: string }
> = {
  classic: {
    nameVi: "Cơ Bản (Classic)",
    shortVi: "Cơ Bản",
    descVi:
      "Lật 7 lá mục tiêu. Tung 5 xúc xắc tối đa 3 lần để lấy bài. Trượt bị -5đ (Xu Đỏ) và lật thêm 1 lá ra bàn. Hết bài hoặc bàn đủ 12 lá là kết thúc.",
  },
  attack: {
    nameVi: "Tấn Công (Cướp Bài)",
    shortVi: "Cướp Bài",
    descVi:
      "Ngoài việc lấy bài trên bàn, bạn có thể cướp thẳng lá bài mới nhất của đối thủ nếu 5 xúc xắc của bạn khớp với lá đó!",
  },
  combo: {
    nameVi: "Combo Mở Rộng",
    shortVi: "Combo x2",
    descVi:
      "Một bộ 5 xúc xắc khớp nhiều lá trên bàn có thể ăn liên tiếp tối đa 2 lá trong cùng 1 lượt và nhận thêm +3đ thưởng Combo!",
  },
  arena: {
    nameVi: "Đấu Trường Sinh Tử",
    shortVi: "Đấu Trường",
    descVi:
      "Mỗi người có 3 mạng. Mỗi lần trượt lượt mất 1 mạng thay vì chỉ -5đ. Người sống sót cuối cùng hoặc cao điểm nhất khi hết bài sẽ chiến thắng!",
  },
};

function nextRng(seed: number): { value: number; nextSeed: number } {
  const nextSeed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: nextSeed / 0x100000000, nextSeed };
}

function rollDie(seed: number): { face: number; nextSeed: number } {
  const { value, nextSeed } = nextRng(seed);
  return { face: Math.floor(value * 6) + 1, nextSeed };
}

function shuffleIds(ids: string[], seed: number): { shuffled: string[]; nextSeed: number } {
  const arr = [...ids];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = nextRng(s);
    s = r.nextSeed;
    const j = Math.floor(r.value * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { shuffled: arr, nextSeed: s };
}

export function computeSeatScore(seat: ZucZacSeatState): number {
  const cardPts = seat.claimedCards.reduce(
    (sum, id) => sum + getZucZacCard(id).points,
    0
  );
  return (
    cardPts +
    seat.goldTokens * GOLD_TOKEN_POINTS -
    seat.redTokens * RED_TOKEN_PENALTY +
    seat.comboBonus
  );
}

function getTurnDeadline(config: ZucZacConfig, nowMs: number): number {
  const sec = Math.max(15, Math.min(180, config.timers?.turnSeconds ?? 45));
  return nowMs + sec * 1000;
}

function nextActiveSeatNo(seats: ZucZacSeatState[], currentSeatNo: number): number {
  const alive = seats.filter((s) => !s.eliminated);
  if (alive.length === 0) return seats[0]?.seatNo ?? 1;
  const idx = seats.findIndex((s) => s.seatNo === currentSeatNo);
  for (let step = 1; step <= seats.length; step++) {
    const cand = seats[(idx + step) % seats.length];
    if (!cand.eliminated) return cand.seatNo;
  }
  return alive[0].seatNo;
}

function evaluateGameEnd(
  state: ZucZacState,
  events: MatchEventRecord[]
): ZucZacState {
  const alive = state.seats.filter((s) => !s.eliminated);
  let reason: string | null = null;

  if (state.config.mode === "arena" && state.seats.length >= 2 && alive.length <= 1) {
    reason =
      alive.length === 1
        ? `${alive[0].displayName} là người cuối cùng trụ lại Đấu Trường!`
        : "Tất cả người chơi đã bị loại khỏi Đấu Trường!";
  } else if (state.tableCards.length >= MAX_TABLE_CARDS_END) {
    reason = `Bàn chơi đã chạm mốc ${MAX_TABLE_CARDS_END} lá bài — tổng kết điểm!`;
  } else if (state.deck.length === 0 && state.tableCards.length === 0) {
    reason = "Đã thu thập sạch toàn bộ 38 lá bài Zuc Zac!";
  } else if (state.deck.length === 0) {
    reason = "Chồng bài rút đã cạn — tổng kết điểm chung cuộc!";
  } else if (state.config.mode !== "arena" && state.redSupply <= 0) {
    reason = "Ngân hàng Xu Đỏ phạt đã cạn — tổng kết điểm!";
  }

  if (!reason) return state;

  const contenders =
    state.config.mode === "arena" && state.seats.length >= 2 && alive.length >= 1
      ? alive
      : state.seats;

  let bestScore = -Infinity;
  let bestCards = -1;
  let winners: ZucZacSeatState[] = [];
  for (const s of contenders) {
    const sc = computeSeatScore(s);
    const cnt = s.claimedCards.length;
    if (sc > bestScore || (sc === bestScore && cnt > bestCards)) {
      bestScore = sc;
      bestCards = cnt;
      winners = [s];
    } else if (sc === bestScore && cnt === bestCards) {
      winners.push(s);
    }
  }

  const winnerNames = winners.map((w) => w.displayName).join(", ");
  const winReasonVi =
    winners.length === 1
      ? `${winnerNames} chiến thắng với ${bestScore} điểm! (${reason})`
      : `Hòa điểm đỉnh cao (${bestScore}đ): ${winnerNames}! (${reason})`;

  const animSeq = state.animSeq + 1;
  const winAnim: ZucZacAnimEvent = {
    id: animSeq,
    kind: "WIN",
    actorSeatNo: winners[0]?.seatNo ?? state.activeSeatNo,
    pointsDelta: bestScore,
    textVi: winReasonVi,
  };

  events.push({
    eventType: "ZUC_ZAC_FINISHED",
    message: winReasonVi,
    visibleToSeatNos: "all",
  });

  return {
    ...state,
    step: "Finished",
    winnerSeatNos: winners.map((w) => w.seatNo),
    winReasonVi,
    animSeq,
    lastAnim: winAnim,
  };
}

function advanceTurn(
  state: ZucZacState,
  events: MatchEventRecord[],
  nowMs: number
): CartridgeTransitionResult<ZucZacState> {
  const checked = evaluateGameEnd(state, events);
  if (checked.step === "Finished") {
    return { state: checked, events, phaseDeadlineMs: null };
  }

  const nextSeat = nextActiveSeatNo(checked.seats, checked.activeSeatNo);
  const nextState: ZucZacState = {
    ...checked,
    turnNumber: checked.turnNumber + 1,
    activeSeatNo: nextSeat,
    dice: checked.dice.map((d) => ({ ...d, locked: false })),
    hasRolledThisTurn: false,
    rollsLeft: 3,
    zucZacTriggeredThisTurn: false,
    comboClaimedIds: [],
  };

  return {
    state: nextState,
    events,
    phaseDeadlineMs: getTurnDeadline(nextState.config, nowMs),
  };
}

function getMatchingTableIds(state: ZucZacState): string[] {
  if (!state.hasRolledThisTurn) return [];
  const vals = state.dice.map((d) => d.value);
  return state.tableCards.filter((id) => matchesZucZacCard(id, vals));
}

function getStealableSeats(state: ZucZacState, actorSeatNo: number): number[] {
  if (state.config.mode !== "attack" || !state.hasRolledThisTurn) return [];
  if (state.comboClaimedIds.length > 0) return [];
  const vals = state.dice.map((d) => d.value);
  const out: number[] = [];
  for (const s of state.seats) {
    if (s.seatNo === actorSeatNo || s.eliminated) continue;
    const topCard = s.claimedCards[s.claimedCards.length - 1];
    if (topCard && matchesZucZacCard(topCard, vals)) {
      out.push(s.seatNo);
    }
  }
  return out;
}

function performRoll(
  state: ZucZacState,
  actorSeatNo: number,
  nowMs: number
): CartridgeTransitionResult<ZucZacState> {
  if (state.rollsLeft <= 0 || state.comboClaimedIds.length > 0) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }
  const hasUnlocked = !state.hasRolledThisTurn || state.dice.some((d) => !d.locked);
  if (!hasUnlocked) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }

  let s = state.rngState;
  const nextDice = state.dice.map((d) => {
    if (state.hasRolledThisTurn && d.locked) return d;
    const r = rollDie(s);
    s = r.nextSeed;
    return { value: r.face, locked: false };
  });

  const actor = state.seats.find((seat) => seat.seatNo === actorSeatNo)!;
  const vals = nextDice.map((d) => d.value);
  const isFive = isZucZacFiveOfAKind(vals);
  const events: MatchEventRecord[] = [];
  let goldSupply = state.goldSupply;
  let zucZacTriggeredThisTurn = state.zucZacTriggeredThisTurn;
  let seats = state.seats;
  let animSeq = state.animSeq + 1;
  let lastAnim: ZucZacAnimEvent = {
    id: animSeq,
    kind: "ROLL",
    actorSeatNo,
    textVi: `${actor.displayName} tung xúc xắc: ${vals.join("-")}`,
  };

  if (isFive && !zucZacTriggeredThisTurn) {
    zucZacTriggeredThisTurn = true;
    if (goldSupply > 0) {
      goldSupply -= 1;
      seats = seats.map((seat) =>
        seat.seatNo === actorSeatNo
          ? { ...seat, goldTokens: seat.goldTokens + 1 }
          : seat
      );
      animSeq += 1;
      lastAnim = {
        id: animSeq,
        kind: "ZUC_ZAC",
        actorSeatNo,
        pointsDelta: GOLD_TOKEN_POINTS,
        textVi: `ZUC ZAC! ${actor.displayName} tung 5 mặt ${vals[0]} — nhận Xu Vàng +${GOLD_TOKEN_POINTS}đ!`,
      };
      events.push({
        eventType: "ZUC_ZAC_JACKPOT",
        message: lastAnim.textVi,
        visibleToSeatNos: "all",
      });
    }
  }

  const nextState: ZucZacState = {
    ...state,
    seats,
    goldSupply,
    dice: nextDice,
    hasRolledThisTurn: true,
    rollsLeft: state.rollsLeft - 1,
    zucZacTriggeredThisTurn,
    rngState: s,
    animSeq,
    lastAnim,
  };

  return {
    state: nextState,
    events,
    phaseDeadlineMs: getTurnDeadline(nextState.config, nowMs),
  };
}

function performClaim(
  state: ZucZacState,
  actorSeatNo: number,
  cardId: string,
  nowMs: number
): CartridgeTransitionResult<ZucZacState> {
  if (!state.hasRolledThisTurn) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }
  if (!state.tableCards.includes(cardId)) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }
  const vals = state.dice.map((d) => d.value);
  if (!matchesZucZacCard(cardId, vals)) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }

  const card = getZucZacCard(cardId);
  const actor = state.seats.find((s) => s.seatNo === actorSeatNo)!;
  const isSecondCombo =
    state.config.mode === "combo" && state.comboClaimedIds.length === 1;

  const remainingTable = state.tableCards.filter((id) => id !== cardId);
  const deck = [...state.deck];
  const nextComboIds = [...state.comboClaimedIds, cardId];
  const seats = state.seats.map((s) =>
    s.seatNo === actorSeatNo
      ? {
          ...s,
          claimedCards: [...s.claimedCards, cardId],
          comboBonus: s.comboBonus + (isSecondCombo ? COMBO_BONUS_POINTS : 0),
        }
      : s
  );

  const animSeq = state.animSeq + 1;
  const events: MatchEventRecord[] = [];

  // In Combo mode, if this is the 1st claim AND another remaining table card ALSO matches the exact same dice,
  // allow claiming a 2nd card before replenishing and ending turn!
  const moreComboMatches =
    state.config.mode === "combo" &&
    nextComboIds.length === 1 &&
    remainingTable.some((id) => matchesZucZacCard(id, vals));

  if (moreComboMatches) {
    const anim: ZucZacAnimEvent = {
      id: animSeq,
      kind: "CLAIM",
      actorSeatNo,
      cardIds: [cardId],
      pointsDelta: card.points,
      textVi: `${actor.displayName} lấy "${card.nameVi}" (+${card.points}đ) — có thể ăn Combo thêm 1 lá!`,
    };
    events.push({
      eventType: "ZUC_ZAC_CLAIM",
      message: anim.textVi,
      visibleToSeatNos: "all",
    });
    return {
      state: {
        ...state,
        seats,
        tableCards: remainingTable,
        comboClaimedIds: nextComboIds,
        rollsLeft: 0,
        animSeq,
        lastAnim: anim,
      },
      events,
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }

  // Replenish table up to at least INITIAL_TABLE_CARDS (or replace the claimed card(s) by 1 per claim while keeping >= 7)
  const targetTableSize = Math.max(
    INITIAL_TABLE_CARDS,
    remainingTable.length + nextComboIds.length
  );
  while (remainingTable.length < targetTableSize && deck.length > 0) {
    const drawn = deck.shift()!;
    remainingTable.push(drawn);
  }

  const ptsText = isSecondCombo
    ? `+${card.points}đ + ${COMBO_BONUS_POINTS}đ COMBO`
    : `+${card.points}đ`;
  const anim: ZucZacAnimEvent = {
    id: animSeq,
    kind: isSecondCombo ? "COMBO" : "CLAIM",
    actorSeatNo,
    cardIds: nextComboIds,
    pointsDelta: card.points + (isSecondCombo ? COMBO_BONUS_POINTS : 0),
    textVi: isSecondCombo
      ? `COMBO x2! ${actor.displayName} hốt thêm "${card.nameVi}" (${ptsText})!`
      : `${actor.displayName} thu thập "${card.nameVi}" (${ptsText})!`,
  };
  events.push({
    eventType: isSecondCombo ? "ZUC_ZAC_COMBO" : "ZUC_ZAC_CLAIM",
    message: anim.textVi,
    visibleToSeatNos: "all",
  });

  const nextState: ZucZacState = {
    ...state,
    seats,
    deck,
    tableCards: remainingTable,
    comboClaimedIds: [],
    animSeq,
    lastAnim: anim,
  };

  return advanceTurn(nextState, events, nowMs);
}

function performFinishCombo(
  state: ZucZacState,
  nowMs: number
): CartridgeTransitionResult<ZucZacState> {
  if (state.config.mode !== "combo" || state.comboClaimedIds.length === 0) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }
  const deck = [...state.deck];
  const tableCards = [...state.tableCards];
  const targetTableSize = Math.max(
    INITIAL_TABLE_CARDS,
    tableCards.length + state.comboClaimedIds.length
  );
  while (tableCards.length < targetTableSize && deck.length > 0) {
    tableCards.push(deck.shift()!);
  }
  return advanceTurn(
    {
      ...state,
      deck,
      tableCards,
      comboClaimedIds: [],
    },
    [],
    nowMs
  );
}

function performSteal(
  state: ZucZacState,
  actorSeatNo: number,
  targetSeatNo: number,
  nowMs: number
): CartridgeTransitionResult<ZucZacState> {
  if (state.config.mode !== "attack" || !state.hasRolledThisTurn) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }
  if (actorSeatNo === targetSeatNo) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }
  const target = state.seats.find((s) => s.seatNo === targetSeatNo);
  const actor = state.seats.find((s) => s.seatNo === actorSeatNo);
  if (!target || !actor || target.claimedCards.length === 0) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }
  const stolenCardId = target.claimedCards[target.claimedCards.length - 1];
  const vals = state.dice.map((d) => d.value);
  if (!matchesZucZacCard(stolenCardId, vals)) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }

  const card = getZucZacCard(stolenCardId);
  const seats = state.seats.map((s) => {
    if (s.seatNo === targetSeatNo) {
      return { ...s, claimedCards: s.claimedCards.slice(0, -1) };
    }
    if (s.seatNo === actorSeatNo) {
      return { ...s, claimedCards: [...s.claimedCards, stolenCardId] };
    }
    return s;
  });

  const animSeq = state.animSeq + 1;
  const anim: ZucZacAnimEvent = {
    id: animSeq,
    kind: "STEAL",
    actorSeatNo,
    targetSeatNo,
    cardIds: [stolenCardId],
    pointsDelta: card.points,
    textVi: `CƯỚP BÀI! ${actor.displayName} đoạt "${card.nameVi}" (+${card.points}đ) của ${target.displayName}!`,
  };
  const events: MatchEventRecord[] = [
    {
      eventType: "ZUC_ZAC_STEAL",
      message: anim.textVi,
      visibleToSeatNos: "all",
    },
  ];

  return advanceTurn(
    {
      ...state,
      seats,
      animSeq,
      lastAnim: anim,
    },
    events,
    nowMs
  );
}

function performBust(
  state: ZucZacState,
  actorSeatNo: number,
  nowMs: number
): CartridgeTransitionResult<ZucZacState> {
  if (!state.hasRolledThisTurn || state.comboClaimedIds.length > 0) {
    return { state, events: [], phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
  }

  const actor = state.seats.find((s) => s.seatNo === actorSeatNo)!;
  const deck = [...state.deck];
  const tableCards = [...state.tableCards];
  let redSupply = state.redSupply;

  // Classic Zuc Zac rule: busting flips 1 extra card onto the center table!
  if (deck.length > 0 && tableCards.length < MAX_TABLE_CARDS_END) {
    tableCards.push(deck.shift()!);
  }

  let seats = state.seats;
  let msg = "";

  if (state.config.mode === "arena") {
    const nextLives = Math.max(0, actor.lives - 1);
    const eliminated = nextLives <= 0;
    seats = seats.map((s) =>
      s.seatNo === actorSeatNo
        ? { ...s, lives: nextLives, eliminated }
        : s
    );
    msg = eliminated
      ? `${actor.displayName} trượt lượt, hết mạng và bị loại khỏi Đấu Trường!`
      : `${actor.displayName} trượt lượt (-1 mạng, còn ${nextLives}) & lật thêm 1 bài ra bàn!`;
  } else {
    const gotRed = redSupply > 0;
    if (gotRed) redSupply -= 1;
    seats = seats.map((s) =>
      s.seatNo === actorSeatNo
        ? { ...s, redTokens: s.redTokens + (gotRed ? 1 : 0) }
        : s
    );
    msg = `${actor.displayName} trượt lượt — nhận Xu Đỏ (-${RED_TOKEN_PENALTY}đ) & lật thêm 1 bài ra bàn!`;
  }

  const animSeq = state.animSeq + 1;
  const anim: ZucZacAnimEvent = {
    id: animSeq,
    kind: "BUST",
    actorSeatNo,
    pointsDelta: state.config.mode === "arena" ? 0 : -RED_TOKEN_PENALTY,
    textVi: msg,
  };
  const events: MatchEventRecord[] = [
    {
      eventType: "ZUC_ZAC_BUST",
      message: msg,
      visibleToSeatNos: "all",
    },
  ];

  return advanceTurn(
    {
      ...state,
      seats,
      deck,
      tableCards,
      redSupply,
      animSeq,
      lastAnim: anim,
    },
    events,
    nowMs
  );
}

/** Picks the best card to chase for a Bot given the current 5 dice */
function pickBotTargetCardId(state: ZucZacState, botSeatNo: number): string | null {
  const vals = state.dice.map((d) => d.value);
  const candidates: { id: string; score: number }[] = [];

  for (const id of state.tableCards) {
    const def = getZucZacCard(id);
    const locks = chooseBotLocksForCard(id, vals);
    const lockedCount = locks.filter(Boolean).length;
    const priority = def.points * 0.75 + lockedCount * 3.2;
    candidates.push({ id, score: priority });
  }

  if (state.config.mode === "attack") {
    for (const s of state.seats) {
      if (s.seatNo === botSeatNo || s.eliminated) continue;
      const topId = s.claimedCards[s.claimedCards.length - 1];
      if (!topId) continue;
      const def = getZucZacCard(topId);
      const locks = chooseBotLocksForCard(topId, vals);
      const lockedCount = locks.filter(Boolean).length;
      // Stealing is a 2x swing in points!
      candidates.push({ id: topId, score: def.points * 1.15 + lockedCount * 3 });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.id ?? null;
}

export const zucZacCartridge: GameCartridge<
  ZucZacConfig,
  ZucZacState,
  ZucZacCommand,
  ZucZacPlayerView
> = {
  cartridgeId: "zuc-zac",
  title: "Zuc Zac",
  subtitle: "5 Xúc Xắc • 38 Lá Bài Mục Tiêu • 4 Chế Độ Tiệc Tùng",
  description:
    "Board game thuần Việt siêu vui nhộn! Lắc 5 viên xúc xắc tối đa 3 lần để gom các lá bài tổ hợp điểm cao, săn Xu Vàng Zuc Zac +15đ và né Xu Đỏ phạt -5đ.",
  minSeats: 1,
  maxSeats: 6,
  available: true,

  defaultConfig(): ZucZacConfig {
    return {
      mode: "classic",
      timers: {
        turnSeconds: 45,
      },
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 1 || seatCount > 6) {
      return { valid: false, error: "Zuc Zac hỗ trợ từ 1 đến 6 người chơi." };
    }
    const mode = config?.mode ?? "classic";
    if (!ZUC_ZAC_MODES[mode]) {
      return { valid: false, error: "Chế độ chơi không hợp lệ." };
    }
    if ((mode === "attack" || mode === "arena") && seatCount < 2) {
      return {
        valid: false,
        error: `Chế độ ${ZUC_ZAC_MODES[mode].shortVi} cần ít nhất 2 người chơi (hoặc thêm Bot).`,
      };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const safeConfig: ZucZacConfig = {
      mode: config?.mode && ZUC_ZAC_MODES[config.mode] ? config.mode : "classic",
      timers: {
        turnSeconds: Math.max(
          15,
          Math.min(180, config?.timers?.turnSeconds ?? 45)
        ),
      },
    };
    const initialSeed = rng
      ? Math.floor(rng() * 0xffffffff) >>> 0
      : (nowMs ^ 0x5a7c1234) >>> 0;
    const allIds = ZUC_ZAC_DECK_DEFS.map((c) => c.id);
    const { shuffled, nextSeed } = shuffleIds(allIds, initialSeed || 1337);

    const tableCards = shuffled.slice(0, INITIAL_TABLE_CARDS);
    const deck = shuffled.slice(INITIAL_TABLE_CARDS);

    const seatStates: ZucZacSeatState[] = seats.map((s: SeatDescriptor) => ({
      seatNo: s.seatNo,
      actorId: s.actorId,
      displayName: s.displayName,
      claimedCards: [],
      goldTokens: 0,
      redTokens: 0,
      comboBonus: 0,
      lives: ARENA_STARTING_LIVES,
      eliminated: false,
    }));

    const firstSeat = seatStates[0]?.seatNo ?? 1;
    const state: ZucZacState = {
      config: safeConfig,
      step: "RollStep",
      turnNumber: 1,
      activeSeatNo: firstSeat,
      seats: seatStates,
      deck,
      tableCards,
      goldSupply: INITIAL_GOLD_SUPPLY,
      redSupply: INITIAL_RED_SUPPLY,
      dice: [
        { value: 1, locked: false },
        { value: 2, locked: false },
        { value: 3, locked: false },
        { value: 4, locked: false },
        { value: 5, locked: false },
      ],
      hasRolledThisTurn: false,
      rollsLeft: 3,
      zucZacTriggeredThisTurn: false,
      comboClaimedIds: [],
      winnerSeatNos: [],
      winReasonVi: "",
      lastAnim: null,
      animSeq: 0,
      rngState: nextSeed,
    };

    return {
      state,
      events: [
        {
          eventType: "ZUC_ZAC_STARTED",
          message: `Ván Zuc Zac (${ZUC_ZAC_MODES[safeConfig.mode].nameVi}) bắt đầu! Lật ${INITIAL_TABLE_CARDS} lá bài mục tiêu.`,
          visibleToSeatNos: "all",
        },
      ],
      phaseDeadlineMs: getTurnDeadline(safeConfig, nowMs),
    };
  },

  reduce({ state, command, actorSeatNo, nowMs }) {
    if (state.step === "Finished") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    if (actorSeatNo !== state.activeSeatNo) {
      return {
        state,
        events: [],
        phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
      };
    }

    switch (command.type) {
      case "ROLL_DICE":
        return performRoll(state, actorSeatNo, nowMs);

      case "TOGGLE_LOCK": {
        if (
          !state.hasRolledThisTurn ||
          state.rollsLeft <= 0 ||
          state.comboClaimedIds.length > 0
        ) {
          return {
            state,
            events: [],
            phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
          };
        }
        const idx = command.dieIndex;
        if (idx < 0 || idx >= state.dice.length) {
          return {
            state,
            events: [],
            phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
          };
        }
        const nextDice = state.dice.map((d, i) =>
          i === idx ? { ...d, locked: !d.locked } : d
        );
        return {
          state: { ...state, dice: nextDice },
          events: [],
          phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
        };
      }

      case "CLAIM_CARD":
        return performClaim(state, actorSeatNo, command.cardId, nowMs);

      case "STEAL_CARD":
        return performSteal(state, actorSeatNo, command.targetSeatNo, nowMs);

      case "FINISH_COMBO":
        return performFinishCombo(state, nowMs);

      case "BUST_TURN":
        return performBust(state, actorSeatNo, nowMs);

      default:
        return {
          state,
          events: [],
          phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
        };
    }
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.step === "Finished") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    let cur = state;
    const allEvents: MatchEventRecord[] = [];
    if (!cur.hasRolledThisTurn) {
      const rolled = performRoll(cur, cur.activeSeatNo, nowMs);
      cur = rolled.state;
      allEvents.push(...rolled.events);
    }
    if (cur.comboClaimedIds.length > 0) {
      const done = performFinishCombo(cur, nowMs);
      return {
        state: done.state,
        events: [...allEvents, ...done.events],
        phaseDeadlineMs: done.phaseDeadlineMs,
      };
    }
    const matching = getMatchingTableIds(cur);
    if (matching.length > 0) {
      matching.sort((a, b) => getZucZacCard(b).points - getZucZacCard(a).points);
      const claimed = performClaim(cur, cur.activeSeatNo, matching[0], nowMs);
      return {
        state: claimed.state,
        events: [...allEvents, ...claimed.events],
        phaseDeadlineMs: claimed.phaseDeadlineMs,
      };
    }
    const busted = performBust(cur, cur.activeSeatNo, nowMs);
    return {
      state: busted.state,
      events: [...allEvents, ...busted.events],
      phaseDeadlineMs: busted.phaseDeadlineMs,
    };
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    const botSet = new Set(botSeatNos);
    let state = current.state;
    const events = [...current.events];
    let phaseDeadlineMs = current.phaseDeadlineMs;
    let guard = 0;

    while (
      state.step !== "Finished" &&
      botSet.has(state.activeSeatNo) &&
      guard < 24
    ) {
      guard += 1;
      const actorSeatNo = state.activeSeatNo;

      // 1. If Bot hasn't rolled yet, roll!
      if (!state.hasRolledThisTurn) {
        const res = performRoll(state, actorSeatNo, nowMs);
        state = res.state;
        events.push(...res.events);
        phaseDeadlineMs = res.phaseDeadlineMs;
        continue;
      }

      // 2. If Bot already claimed 1 card in Combo mode, claim best 2nd match or finish!
      if (state.comboClaimedIds.length > 0) {
        const extraMatches = getMatchingTableIds(state);
        if (extraMatches.length > 0) {
          extraMatches.sort(
            (a, b) => getZucZacCard(b).points - getZucZacCard(a).points
          );
          const res = performClaim(state, actorSeatNo, extraMatches[0], nowMs);
          state = res.state;
          events.push(...res.events);
          phaseDeadlineMs = res.phaseDeadlineMs;
        } else {
          const res = performFinishCombo(state, nowMs);
          state = res.state;
          events.push(...res.events);
          phaseDeadlineMs = res.phaseDeadlineMs;
        }
        continue;
      }

      // 3. Check immediate steals & table matches
      const stealTargets = getStealableSeats(state, actorSeatNo);
      const bestSteal = stealTargets
        .map((sno) => {
          const seat = state.seats.find((s) => s.seatNo === sno)!;
          const topId = seat.claimedCards[seat.claimedCards.length - 1];
          return { sno, pts: getZucZacCard(topId).points };
        })
        .sort((a, b) => b.pts - a.pts)[0];

      const matching = getMatchingTableIds(state);
      matching.sort((a, b) => getZucZacCard(b).points - getZucZacCard(a).points);
      const bestMatchId = matching[0] ?? null;
      const bestMatchPts = bestMatchId ? getZucZacCard(bestMatchId).points : 0;

      // Claim early if strong match (>= 10 pts) or good steal (>= 7 pts), OR if out of rolls
      if (bestSteal && (bestSteal.pts >= 7 || state.rollsLeft === 0)) {
        const res = performSteal(state, actorSeatNo, bestSteal.sno, nowMs);
        state = res.state;
        events.push(...res.events);
        phaseDeadlineMs = res.phaseDeadlineMs;
        continue;
      }
      if (bestMatchId && (bestMatchPts >= 10 || state.rollsLeft === 0)) {
        const res = performClaim(state, actorSeatNo, bestMatchId, nowMs);
        state = res.state;
        events.push(...res.events);
        phaseDeadlineMs = res.phaseDeadlineMs;
        continue;
      }

      // 4. Reroll with smart locks if rolls remain
      if (state.rollsLeft > 0) {
        const targetId = pickBotTargetCardId(state, actorSeatNo);
        const vals = state.dice.map((d) => d.value);
        const desiredLocks = targetId
          ? chooseBotLocksForCard(targetId, vals)
          : vals.map(() => false);
        // Ensure at least 1 die stays unlocked so reroll actually progresses
        if (desiredLocks.every(Boolean)) {
          desiredLocks[desiredLocks.length - 1] = false;
        }
        state = {
          ...state,
          dice: state.dice.map((d, i) => ({ ...d, locked: desiredLocks[i] })),
        };
        const res = performRoll(state, actorSeatNo, nowMs);
        state = res.state;
        events.push(...res.events);
        phaseDeadlineMs = res.phaseDeadlineMs;
        continue;
      }

      // 5. Out of rolls and no match -> Bust!
      const res = performBust(state, actorSeatNo, nowMs);
      state = res.state;
      events.push(...res.events);
      phaseDeadlineMs = res.phaseDeadlineMs;
    }

    return { state, events, phaseDeadlineMs };
  },

  projectView({ state, viewerSeatNo }): ZucZacPlayerView {
    const matchingTableCardIds = getMatchingTableIds(state);
    const stealableSeatNos =
      viewerSeatNo !== null && viewerSeatNo === state.activeSeatNo
        ? getStealableSeats(state, viewerSeatNo)
        : [];
    const stealSet = new Set(stealableSeatNos);

    const seats: ZucZacSeatView[] = state.seats.map((s) => ({
      ...s,
      score: computeSeatScore(s),
      topCardId: s.claimedCards[s.claimedCards.length - 1] ?? null,
      canBeStolen: stealSet.has(s.seatNo),
    }));

    const vals = state.dice.map((d) => d.value);

    return {
      mode: state.config.mode,
      step: state.step,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      seats,
      deckCount: state.deck.length,
      tableCards: state.tableCards,
      matchingTableCardIds,
      stealableSeatNos,
      goldSupply: state.goldSupply,
      redSupply: state.redSupply,
      dice: state.dice,
      hasRolledThisTurn: state.hasRolledThisTurn,
      rollsLeft: state.rollsLeft,
      isFiveOfAKind: state.hasRolledThisTurn && isZucZacFiveOfAKind(vals),
      comboClaimedIds: state.comboClaimedIds,
      canFinishCombo:
        state.config.mode === "combo" && state.comboClaimedIds.length > 0,
      canBust:
        state.step === "RollStep" &&
        state.hasRolledThisTurn &&
        state.comboClaimedIds.length === 0,
      winnerSeatNos: state.winnerSeatNos,
      winReasonVi: state.winReasonVi,
      lastAnim: state.lastAnim,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "table",
        label: "Bàn chơi",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state) {
    return state.step === "Finished";
  },

  getWinningFaction(state) {
    if (state.step !== "Finished" || state.winnerSeatNos.length === 0) {
      return null;
    }
    return state.winnerSeatNos
      .map(
        (sno) =>
          state.seats.find((s) => s.seatNo === sno)?.displayName ?? `Ghế #${sno}`
      )
      .join(", ");
  },
};
