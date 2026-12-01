import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import { chooseJaipurBotCommand } from "./bot";
import {
  JAIPUR_BONUS_VALUES,
  JAIPUR_CAMEL_BONUS_POINTS,
  JAIPUR_CAMEL_DECK_COUNT,
  JAIPUR_GOOD_META,
  JAIPUR_GOODS_ORDER,
  JAIPUR_HAND_LIMIT,
  JAIPUR_MARKET_SIZE,
  type JaipurBonusTier,
  type JaipurBonusToken,
  type JaipurCard,
  type JaipurCardType,
  type JaipurCommand,
  type JaipurConfig,
  type JaipurGoodsToken,
  type JaipurGoodType,
  type JaipurPlayerPublicView,
  type JaipurPlayerState,
  type JaipurPlayerView,
  type JaipurRoundPlayerBreakdown,
  type JaipurRoundSummary,
  type JaipurState,
} from "./types";

export * from "./types";
export { chooseJaipurBotCommand } from "./bot";

// ================= DETERMINISTIC PRNG =================

function nextRng(seed: number): { value: number; nextSeed: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, nextSeed: next };
}

function shuffleWithSeed<T>(items: T[], seed: number): { result: T[]; nextSeed: number } {
  const arr = [...items];
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    const step = nextRng(s);
    s = step.nextSeed;
    const j = Math.floor(step.value * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { result: arr, nextSeed: s };
}

// ================= CARD & TOKEN BUILDERS =================

const GOOD_SORT_RANK: Record<JaipurGoodType, number> = {
  diamond: 0,
  gold: 1,
  silver: 2,
  cloth: 3,
  spice: 4,
  leather: 5,
};

export function sortJaipurHand(hand: JaipurCard[]): JaipurCard[] {
  return [...hand].sort((a, b) => {
    const ra = a.type === "camel" ? 99 : GOOD_SORT_RANK[a.type];
    const rb = b.type === "camel" ? 99 : GOOD_SORT_RANK[b.type];
    if (ra !== rb) return ra - rb;
    return a.id.localeCompare(b.id);
  });
}

function buildGoodsTokenStacks(roundNumber: number): Record<JaipurGoodType, JaipurGoodsToken[]> {
  const stacks = {} as Record<JaipurGoodType, JaipurGoodsToken[]>;
  for (const good of JAIPUR_GOODS_ORDER) {
    stacks[good] = JAIPUR_GOOD_META[good].tokenValues.map((val, idx) => ({
      id: `r${roundNumber}_${good}_t${idx}`,
      good,
      value: val,
    }));
  }
  return stacks;
}

function buildBonusTokenStacks(
  roundNumber: number,
  seed: number
): { stacks: Record<JaipurBonusTier, JaipurBonusToken[]>; nextSeed: number } {
  let s = seed;
  const stacks = {} as Record<JaipurBonusTier, JaipurBonusToken[]>;
  for (const tier of [3, 4, 5] as JaipurBonusTier[]) {
    const raw: JaipurBonusToken[] = JAIPUR_BONUS_VALUES[tier].map((val, idx) => ({
      id: `r${roundNumber}_b${tier}_${idx}`,
      tier,
      value: val,
    }));
    const shuf = shuffleWithSeed(raw, s);
    s = shuf.nextSeed;
    stacks[tier] = shuf.result;
  }
  return { stacks, nextSeed: s };
}

function buildRoundDeckAndMarket(
  roundNumber: number,
  seed: number
): {
  market: JaipurCard[];
  deck: JaipurCard[];
  p1Hand: JaipurCard[];
  p1Camels: number;
  p2Hand: JaipurCard[];
  p2Camels: number;
  nextSeed: number;
} {
  // Official Jaipur Setup:
  // 1. Place 3 Camels face-up in the Market.
  const startingCamels: JaipurCard[] = [0, 1, 2].map((i) => ({
    id: `r${roundNumber}_camel_${i}`,
    type: "camel",
  }));

  // 2. Shuffle remaining 52 cards (8 Camels + 44 Goods = 52).
  const remaining: JaipurCard[] = [];
  for (let i = 3; i < JAIPUR_CAMEL_DECK_COUNT; i++) {
    remaining.push({ id: `r${roundNumber}_camel_${i}`, type: "camel" });
  }
  for (const good of JAIPUR_GOODS_ORDER) {
    const cnt = JAIPUR_GOOD_META[good].deckCount;
    for (let i = 0; i < cnt; i++) {
      remaining.push({ id: `r${roundNumber}_${good}_${i}`, type: good });
    }
  }

  const shuf = shuffleWithSeed(remaining, seed);
  const deck = [...shuf.result];

  // 3. Deal 5 cards to each player; Camels automatically move into each player's herd!
  const p1Raw = deck.splice(0, 5);
  const p2Raw = deck.splice(0, 5);

  const p1Hand = sortJaipurHand(p1Raw.filter((c) => c.type !== "camel"));
  const p1Camels = p1Raw.length - p1Hand.length;

  const p2Hand = sortJaipurHand(p2Raw.filter((c) => c.type !== "camel"));
  const p2Camels = p2Raw.length - p2Hand.length;

  // 4. Reveal 2 more cards from deck to complete the 5-card Market (40 cards remain in deck).
  const market: JaipurCard[] = [...startingCamels, ...deck.splice(0, 2)];

  return {
    market,
    deck,
    p1Hand,
    p1Camels,
    p2Hand,
    p2Camels,
    nextSeed: shuf.nextSeed,
  };
}

// ================= SHARED VALIDATION & PREVIEW HELPERS =================

export function countEmptyGoodsPiles(
  goodsTokens: Record<JaipurGoodType, JaipurGoodsToken[]>
): number {
  let empty = 0;
  for (const g of JAIPUR_GOODS_ORDER) {
    if (goodsTokens[g].length === 0) empty++;
  }
  return empty;
}

export function previewSellReward(
  goodsTokens: Record<JaipurGoodType, JaipurGoodsToken[]>,
  bonusCounts: Record<JaipurBonusTier, number>,
  good: JaipurGoodType,
  count: number
): {
  valid: boolean;
  error?: string;
  goodsPoints: number;
  tokensTaken: number;
  bonusTier: JaipurBonusTier | null;
  bonusAvailable: boolean;
} {
  const meta = JAIPUR_GOOD_META[good];
  if (count < meta.minSell) {
    return {
      valid: false,
      error: `${meta.nameVi} cần bán ít nhất ${meta.minSell} lá cùng lúc.`,
      goodsPoints: 0,
      tokensTaken: 0,
      bonusTier: null,
      bonusAvailable: false,
    };
  }
  const pile = goodsTokens[good];
  const tokensTaken = Math.min(pile.length, count);
  let goodsPoints = 0;
  for (let i = 0; i < tokensTaken; i++) {
    goodsPoints += pile[i].value;
  }
  const bonusTier: JaipurBonusTier | null =
    count >= 5 ? 5 : count === 4 ? 4 : count === 3 ? 3 : null;
  const bonusAvailable = bonusTier !== null && bonusCounts[bonusTier] > 0;
  return {
    valid: true,
    goodsPoints,
    tokensTaken,
    bonusTier,
    bonusAvailable,
  };
}

export function validateJaipurExchange(input: {
  market: JaipurCard[];
  hand: JaipurCard[];
  camelCount: number;
  marketIndices: number[];
  handIndices: number[];
  giveCamels: number;
}): { valid: boolean; error?: string } {
  const { market, hand, camelCount, marketIndices, handIndices, giveCamels } = input;

  const uniqueMarket = new Set(marketIndices);
  if (uniqueMarket.size !== marketIndices.length) {
    return { valid: false, error: "Chỉ số lá hàng trên Chợ bị trùng lặp." };
  }
  if (marketIndices.length < 2) {
    return {
      valid: false,
      error: "Đổi hàng yêu cầu lấy ít nhất 2 lá hàng hóa từ Chợ.",
    };
  }

  const uniqueHand = new Set(handIndices);
  if (uniqueHand.size !== handIndices.length) {
    return { valid: false, error: "Chỉ số lá bài trên tay bị trùng lặp." };
  }
  if (!Number.isInteger(giveCamels) || giveCamels < 0) {
    return { valid: false, error: "Số Lạc Đà đem đổi không hợp lệ." };
  }
  if (giveCamels > camelCount) {
    return { valid: false, error: "Bạn không có đủ Lạc Đà trong đàn để đổi." };
  }

  const totalGiven = handIndices.length + giveCamels;
  if (totalGiven !== marketIndices.length) {
    return {
      valid: false,
      error: `Số lá đem đổi (${totalGiven}) phải bằng đúng số lá lấy từ Chợ (${marketIndices.length}).`,
    };
  }

  const takenTypes = new Set<JaipurGoodType>();
  for (const idx of marketIndices) {
    if (idx < 0 || idx >= market.length) {
      return { valid: false, error: "Lá bài trên Chợ không tồn tại." };
    }
    const card = market[idx];
    if (card.type === "camel") {
      return {
        valid: false,
        error: "Không thể lấy Lạc Đà trong lượt Đổi Hàng (hãy chọn 'Thu Toàn Bộ Lạc Đà').",
      };
    }
    takenTypes.add(card.type);
  }

  for (const hIdx of handIndices) {
    if (hIdx < 0 || hIdx >= hand.length) {
      return { valid: false, error: "Lá bài trên tay không tồn tại." };
    }
    const card = hand[hIdx];
    if (card.type === "camel") {
      return { valid: false, error: "Lạc Đà được quản lý trong Đàn riêng." };
    }
    if (takenTypes.has(card.type)) {
      return {
        valid: false,
        error: `Không được trả lại cùng loại hàng (${JAIPUR_GOOD_META[card.type].nameVi}) mà bạn đang lấy về.`,
      };
    }
  }

  const resultingHandSize = hand.length - handIndices.length + marketIndices.length;
  if (resultingHandSize > JAIPUR_HAND_LIMIT) {
    return {
      valid: false,
      error: `Sau khi đổi, tay bài sẽ có ${resultingHandSize} lá (vượt quá giới hạn tối đa ${JAIPUR_HAND_LIMIT} lá).`,
    };
  }

  return { valid: true };
}

// ================= ROUND END & SCORING =================

function scoreAndFinishRound(
  state: JaipurState,
  endReason: "three_piles_empty" | "deck_exhausted",
  events: MatchEventRecord[]
): void {
  const [p1, p2] = state.players;
  let camelTokenSeatNo: number | null = null;
  if (p1.camelCount > p2.camelCount) camelTokenSeatNo = p1.seatNo;
  else if (p2.camelCount > p1.camelCount) camelTokenSeatNo = p2.seatNo;

  const breakdowns: JaipurRoundPlayerBreakdown[] = state.players.map((p) => {
    const goodsPoints = p.goodsTokens.reduce((s, t) => s + t.value, 0);
    const bonusPoints = p.bonusTokens.reduce((s, t) => s + t.value, 0);
    const camelBonus = camelTokenSeatNo === p.seatNo ? JAIPUR_CAMEL_BONUS_POINTS : 0;
    return {
      seatNo: p.seatNo,
      displayName: p.displayName,
      goodsPoints,
      goodsTokenCount: p.goodsTokens.length,
      bonusPoints,
      bonusTokenCount: p.bonusTokens.length,
      bonusTokensRevealed: [...p.bonusTokens],
      camelCount: p.camelCount,
      camelBonus,
      totalPoints: goodsPoints + bonusPoints + camelBonus,
    };
  });

  const [b1, b2] = breakdowns;
  let winnerSeatNo: number;
  let tiebreakerUsed: JaipurRoundSummary["tiebreakerUsed"];

  if (b1.totalPoints !== b2.totalPoints) {
    winnerSeatNo = b1.totalPoints > b2.totalPoints ? b1.seatNo : b2.seatNo;
    tiebreakerUsed = "points";
  } else if (b1.bonusTokenCount !== b2.bonusTokenCount) {
    winnerSeatNo =
      b1.bonusTokenCount > b2.bonusTokenCount ? b1.seatNo : b2.seatNo;
    tiebreakerUsed = "bonus_tokens";
  } else if (b1.goodsTokenCount !== b2.goodsTokenCount) {
    winnerSeatNo =
      b1.goodsTokenCount > b2.goodsTokenCount ? b1.seatNo : b2.seatNo;
    tiebreakerUsed = "goods_tokens";
  } else {
    // Ultra-rare complete tie: player who did NOT take the last turn (defender) wins
    winnerSeatNo = state.activeSeatNo === p1.seatNo ? p2.seatNo : p1.seatNo;
    tiebreakerUsed = "defender";
  }

  const winner = state.players.find((p) => p.seatNo === winnerSeatNo)!;
  winner.seals += 1;

  const summary: JaipurRoundSummary = {
    roundNumber: state.roundNumber,
    endReason,
    winnerSeatNo,
    tiebreakerUsed,
    camelTokenSeatNo,
    players: breakdowns,
  };

  state.roundHistory.push(summary);
  state.lastRoundSummary = summary;
  p1.readyForNextRound = false;
  p2.readyForNextRound = false;

  const reasonVi =
    endReason === "three_piles_empty"
      ? "đã cạn 3 chồng token hàng hóa"
      : "chồng bài rút đã cạn không thể bù đủ 5 lá Chợ";

  events.push({
    eventType: "JAIPUR_ROUND_END",
    message: `Kết thúc Ván ${state.roundNumber} (${reasonVi})! ${winner.displayName} thắng ván (${b1.totalPoints} – ${b2.totalPoints}) và nhận 1 Ấn Tín Hoàng Gia (${winner.seals}/${state.config.sealsToWin}).`,
    visibleToSeatNos: "all",
    payload: { summary },
  });

  if (winner.seals >= state.config.sealsToWin) {
    state.phase = "match_over";
    state.winnerSeatNo = winner.seatNo;
    events.push({
      eventType: "JAIPUR_MATCH_OVER",
      message: `${winner.displayName} đạt ${winner.seals} Ấn Tín Hoàng Gia và trở thành Thương Nhân Độc Quyền của Maharaja xứ Jaipur!`,
      visibleToSeatNos: "all",
      payload: { winnerSeatNo: winner.seatNo },
    });
  } else {
    state.phase = "round_over";
  }
}

function beginNextRound(state: JaipurState, nowMs: number): MatchEventRecord[] {
  const nextRoundNumber = state.roundNumber + 1;
  const prevWinner = state.lastRoundSummary?.winnerSeatNo ?? state.startingSeatNo;
  // Official Jaipur rule: the LOSER of the previous round starts the next round!
  const loserSeatNo =
    state.players[0].seatNo === prevWinner
      ? state.players[1].seatNo
      : state.players[0].seatNo;

  const built = buildRoundDeckAndMarket(nextRoundNumber, state.rngState);
  const bonusBuilt = buildBonusTokenStacks(nextRoundNumber, built.nextSeed);

  state.phase = "playing";
  state.roundNumber = nextRoundNumber;
  state.turnNumber = 1;
  state.startingSeatNo = loserSeatNo;
  state.activeSeatNo = loserSeatNo;
  state.rngState = bonusBuilt.nextSeed;
  state.deck = built.deck;
  state.discardPile = [];
  state.market = built.market;
  state.goodsTokens = buildGoodsTokenStacks(nextRoundNumber);
  state.bonusTokens = bonusBuilt.stacks;

  state.players[0].hand = built.p1Hand;
  state.players[0].camelCount = built.p1Camels;
  state.players[0].goodsTokens = [];
  state.players[0].bonusTokens = [];
  state.players[0].readyForNextRound = false;

  state.players[1].hand = built.p2Hand;
  state.players[1].camelCount = built.p2Camels;
  state.players[1].goodsTokens = [];
  state.players[1].bonusTokens = [];
  state.players[1].readyForNextRound = false;

  const starter = state.players.find((p) => p.seatNo === loserSeatNo)!;
  state.lastAction = {
    seatNo: loserSeatNo,
    kind: "round_start",
    labelVi: `Ván ${nextRoundNumber} bắt đầu — ${starter.displayName} đi trước!`,
    timestampMs: nowMs,
  };

  return [
    {
      eventType: "JAIPUR_ROUND_START",
      message: `Ván ${nextRoundNumber} bắt đầu! ${starter.displayName} (người thua ván trước) được quyền đi trước.`,
      visibleToSeatNos: "all",
    },
  ];
}

function phaseDeadlineFor(state: JaipurState, nowMs: number): number | null {
  if (state.phase !== "playing" || state.config.turnTimerSeconds <= 0) {
    return null;
  }
  return nowMs + state.config.turnTimerSeconds * 1000;
}

function cardLabelVi(type: JaipurCardType): string {
  return type === "camel" ? "Lạc Đà" : JAIPUR_GOOD_META[type].nameVi;
}

// ================= CARTRIDGE DEFINITION =================

export const jaipurCartridge: GameCartridge<
  JaipurConfig,
  JaipurState,
  JaipurCommand,
  JaipurPlayerView
> = {
  cartridgeId: "jaipur",
  title: "Jaipur",
  subtitle: "Chợ Giao Thương Hoàng Gia • 1v1 • Best of 3",
  description:
    "Trở thành thương nhân xuất sắc nhất của Maharaja xứ Jaipur! Thu thập & trao đổi 6 loại hàng quý trên Chợ 5 lá, tích đàn Lạc Đà, bán bộ 3–4–5 lá gom Token Thưởng bí mật và giành 2 Ấn Tín Hoàng Gia.",
  minSeats: 2,
  maxSeats: 2,
  available: true,

  defaultConfig(): JaipurConfig {
    return {
      sealsToWin: 2,
      turnTimerSeconds: 0,
      botDifficulty: "hard",
    };
  },

  validateConfig(config: JaipurConfig, seatCount: number) {
    if (seatCount !== 2) {
      return { valid: false, error: "Jaipur chỉ hỗ trợ đúng 2 người chơi (1v1)." };
    }
    if (config.sealsToWin !== 1 && config.sealsToWin !== 2) {
      return { valid: false, error: "Số Ấn Tín để thắng phải là 1 hoặc 2." };
    }
    if (![0, 45, 60].includes(config.turnTimerSeconds)) {
      return { valid: false, error: "Thời gian mỗi lượt không hợp lệ." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const sortedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo);
    const seed = rng
      ? Math.floor(rng() * 0xffffffff) >>> 0
      : (Math.floor(Math.random() * 0xffffffff) ^ (nowMs >>> 0)) >>> 0;

    const firstRoll = nextRng(seed);
    const startingSeatNo =
      firstRoll.value < 0.5 ? sortedSeats[0].seatNo : sortedSeats[1].seatNo;

    const built = buildRoundDeckAndMarket(1, firstRoll.nextSeed);
    const bonusBuilt = buildBonusTokenStacks(1, built.nextSeed);

    const p1: JaipurPlayerState = {
      seatNo: sortedSeats[0].seatNo,
      actorId: sortedSeats[0].actorId,
      displayName: sortedSeats[0].displayName,
      avatarSeed: sortedSeats[0].avatarSeed,
      hand: built.p1Hand,
      camelCount: built.p1Camels,
      goodsTokens: [],
      bonusTokens: [],
      seals: 0,
      readyForNextRound: false,
    };

    const p2: JaipurPlayerState = {
      seatNo: sortedSeats[1].seatNo,
      actorId: sortedSeats[1].actorId,
      displayName: sortedSeats[1].displayName,
      avatarSeed: sortedSeats[1].avatarSeed,
      hand: built.p2Hand,
      camelCount: built.p2Camels,
      goodsTokens: [],
      bonusTokens: [],
      seals: 0,
      readyForNextRound: false,
    };

    const starter = p1.seatNo === startingSeatNo ? p1 : p2;

    const state: JaipurState = {
      config: { ...config },
      phase: "playing",
      roundNumber: 1,
      turnNumber: 1,
      activeSeatNo: startingSeatNo,
      startingSeatNo,
      rngState: bonusBuilt.nextSeed,
      deck: built.deck,
      discardPile: [],
      market: built.market,
      goodsTokens: buildGoodsTokenStacks(1),
      bonusTokens: bonusBuilt.stacks,
      players: [p1, p2],
      roundHistory: [],
      lastRoundSummary: null,
      lastAction: {
        seatNo: startingSeatNo,
        kind: "round_start",
        labelVi: `Chợ Jaipur mở cửa! ${starter.displayName} đi lượt đầu tiên.`,
        timestampMs: nowMs,
      },
      winnerSeatNo: null,
    };

    return {
      state,
      events: [
        {
          eventType: "JAIPUR_MATCH_START",
          message: `Phiên chợ Jaipur bắt đầu (Best of ${config.sealsToWin === 2 ? 3 : 1})! ${starter.displayName} đi trước.`,
          visibleToSeatNos: "all",
        },
      ],
      phaseDeadlineMs: phaseDeadlineFor(state, nowMs),
    };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    const state: JaipurState = structuredClone(prevState);
    const events: MatchEventRecord[] = [];

    if (state.phase === "match_over") {
      throw new Error("Trận đấu Jaipur đã kết thúc.");
    }

    if (state.phase === "round_over") {
      if (command.type !== "START_NEXT_ROUND") {
        throw new Error("Ván đã kết thúc — hãy bấm 'Bắt Đầu Ván Tiếp Theo'.");
      }
      const actor = state.players.find((p) => p.seatNo === actorSeatNo);
      if (!actor) throw new Error("Ghế không hợp lệ.");
      actor.readyForNextRound = true;

      // Start immediately once any player confirms (smooth UX in 1v1 & vs Bot)
      const roundEvents = beginNextRound(state, nowMs);
      return {
        state,
        events: roundEvents,
        phaseDeadlineMs: phaseDeadlineFor(state, nowMs),
      };
    }

    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const me = state.players.find((p) => p.seatNo === actorSeatNo)!;
    const opp = state.players.find((p) => p.seatNo !== actorSeatNo)!;

    let deckExhausted = false;

    switch (command.type) {
      case "TAKE_SINGLE_GOOD": {
        if (me.hand.length >= JAIPUR_HAND_LIMIT) {
          throw new Error(
            `Tay bài đã đầy (${JAIPUR_HAND_LIMIT}/${JAIPUR_HAND_LIMIT} lá). Hãy Bán Hàng, Đổi Hàng hoặc Thu Lạc Đà.`
          );
        }
        const idx = command.marketIndex;
        if (!Number.isInteger(idx) || idx < 0 || idx >= state.market.length) {
          throw new Error("Vị trí lá bài trên Chợ không hợp lệ.");
        }
        const picked = state.market[idx];
        if (picked.type === "camel") {
          throw new Error(
            "Không thể lấy lẻ 1 Lạc Đà — hãy chọn 'Thu Toàn Bộ Lạc Đà'."
          );
        }

        me.hand = sortJaipurHand([...me.hand, picked]);

        // Refill that exact market slot from deck
        if (state.deck.length > 0) {
          const replacement = state.deck.shift()!;
          state.market[idx] = replacement;
        } else {
          state.market.splice(idx, 1);
          deckExhausted = true;
        }

        const labelVi = `${me.displayName} lấy 1 ${cardLabelVi(picked.type)} từ Chợ.`;
        state.lastAction = {
          seatNo: me.seatNo,
          kind: "take_single",
          labelVi,
          cardsTaken: [picked.type],
          marketIndices: [idx],
          timestampMs: nowMs,
        };
        events.push({
          eventType: "JAIPUR_TAKE_SINGLE",
          message: labelVi,
          visibleToSeatNos: "all",
        });
        break;
      }

      case "TAKE_ALL_CAMELS": {
        const camelIndices: number[] = [];
        for (let i = 0; i < state.market.length; i++) {
          if (state.market[i].type === "camel") {
            camelIndices.push(i);
          }
        }
        if (camelIndices.length === 0) {
          throw new Error("Hiện không có Lạc Đà nào trên Chợ.");
        }

        me.camelCount += camelIndices.length;

        // Refill each camel slot from deck in-place; if deck runs out, remove unfilled slots
        const nextMarket: JaipurCard[] = [];
        for (let i = 0; i < state.market.length; i++) {
          if (state.market[i].type === "camel") {
            if (state.deck.length > 0) {
              nextMarket.push(state.deck.shift()!);
            } else {
              deckExhausted = true;
            }
          } else {
            nextMarket.push(state.market[i]);
          }
        }
        state.market = nextMarket;

        const labelVi = `${me.displayName} thu toàn bộ ${camelIndices.length} Lạc Đà về đàn (hiện có ${me.camelCount} Lạc Đà).`;
        state.lastAction = {
          seatNo: me.seatNo,
          kind: "take_camels",
          labelVi,
          cardsTaken: camelIndices.map(() => "camel"),
          marketIndices: camelIndices,
          timestampMs: nowMs,
        };
        events.push({
          eventType: "JAIPUR_TAKE_CAMELS",
          message: labelVi,
          visibleToSeatNos: "all",
        });
        break;
      }

      case "EXCHANGE_CARDS": {
        const check = validateJaipurExchange({
          market: state.market,
          hand: me.hand,
          camelCount: me.camelCount,
          marketIndices: command.marketIndices,
          handIndices: command.handIndices,
          giveCamels: command.giveCamels,
        });
        if (!check.valid) {
          throw new Error(check.error ?? "Lượt đổi hàng không hợp lệ.");
        }

        const takenCards: JaipurCard[] = command.marketIndices.map(
          (i) => state.market[i]
        );
        const handIdxSet = new Set(command.handIndices);
        const givenHandCards: JaipurCard[] = [];
        const remainingHand: JaipurCard[] = [];
        for (let i = 0; i < me.hand.length; i++) {
          if (handIdxSet.has(i)) {
            givenHandCards.push(me.hand[i]);
          } else {
            remainingHand.push(me.hand[i]);
          }
        }

        const givenCamels: JaipurCard[] = [];
        for (let c = 0; c < command.giveCamels; c++) {
          givenCamels.push({
            id: `r${state.roundNumber}_ex_camel_${state.turnNumber}_${c}`,
            type: "camel",
          });
        }
        me.camelCount -= command.giveCamels;

        const replacementPool: JaipurCard[] = [...givenHandCards, ...givenCamels];
        for (let k = 0; k < command.marketIndices.length; k++) {
          state.market[command.marketIndices[k]] = replacementPool[k];
        }

        me.hand = sortJaipurHand([...remainingHand, ...takenCards]);

        const takenSummary = takenCards.map((c) => cardLabelVi(c.type)).join(", ");
        const givenSummary = replacementPool.map((c) => cardLabelVi(c.type)).join(", ");
        const labelVi = `${me.displayName} đổi [${givenSummary}] lấy [${takenSummary}].`;
        state.lastAction = {
          seatNo: me.seatNo,
          kind: "exchange",
          labelVi,
          cardsTaken: takenCards.map((c) => c.type),
          cardsGiven: replacementPool.map((c) => c.type),
          marketIndices: [...command.marketIndices],
          timestampMs: nowMs,
        };
        events.push({
          eventType: "JAIPUR_EXCHANGE",
          message: labelVi,
          visibleToSeatNos: "all",
        });
        break;
      }

      case "SELL_GOODS": {
        const { good, count } = command;
        const meta = JAIPUR_GOOD_META[good];
        if (!meta) throw new Error("Loại hàng hóa không hợp lệ.");
        if (!Number.isInteger(count) || count < meta.minSell) {
          throw new Error(
            `${meta.nameVi} cần bán tối thiểu ${meta.minSell} lá cùng lúc.`
          );
        }

        const matchingIndices: number[] = [];
        for (let i = 0; i < me.hand.length; i++) {
          if (me.hand[i].type === good) matchingIndices.push(i);
        }
        if (matchingIndices.length < count) {
          throw new Error(
            `Bạn chỉ có ${matchingIndices.length} lá ${meta.nameVi} trên tay.`
          );
        }

        // Remove `count` cards of `good` from hand and place them face-up onto the discard pile
        const removeSet = new Set(matchingIndices.slice(0, count));
        const soldCards = me.hand.filter((_, i) => removeSet.has(i));
        me.hand = me.hand.filter((_, i) => !removeSet.has(i));
        if (!state.discardPile) state.discardPile = [];
        state.discardPile.push(...soldCards);

        // Award up to `count` top tokens from that good's stack
        const pile = state.goodsTokens[good];
        const takeCount = Math.min(pile.length, count);
        const earnedTokens = pile.splice(0, takeCount);
        me.goodsTokens.push(...earnedTokens);
        const earnedPoints = earnedTokens.reduce((s, t) => s + t.value, 0);

        // Award secret Bonus Token if selling 3 / 4 / 5+ cards
        const bonusTier: JaipurBonusTier | null =
          count >= 5 ? 5 : count === 4 ? 4 : count === 3 ? 3 : null;
        let earnedBonusTier: JaipurBonusTier | null = null;
        if (bonusTier !== null && state.bonusTokens[bonusTier].length > 0) {
          const bToken = state.bonusTokens[bonusTier].shift()!;
          me.bonusTokens.push(bToken);
          earnedBonusTier = bonusTier;
        }

        const bonusText = earnedBonusTier
          ? ` + 1 Token Thưởng bí mật (${earnedBonusTier} lá)`
          : "";
        const labelVi = `${me.displayName} bán ${count} ${meta.nameVi} thu +${earnedPoints} Rupee${bonusText}!`;
        state.lastAction = {
          seatNo: me.seatNo,
          kind: "sell",
          labelVi,
          soldGood: good,
          soldCount: count,
          earnedGoodsPoints: earnedPoints,
          earnedTokenValues: earnedTokens.map((t) => t.value),
          earnedBonusTier,
          timestampMs: nowMs,
        };
        events.push({
          eventType: "JAIPUR_SELL",
          message: labelVi,
          visibleToSeatNos: "all",
        });
        break;
      }

      default:
        throw new Error("Hành động không hợp lệ.");
    }

    // Check official Round-End Triggers immediately after the action:
    // 1. 3 or more goods token stacks are empty
    // 2. Deck ran out while refilling the market (< 5 cards in market)
    const emptyPiles = countEmptyGoodsPiles(state.goodsTokens);
    if (emptyPiles >= 3) {
      scoreAndFinishRound(state, "three_piles_empty", events);
    } else if (deckExhausted || state.market.length < JAIPUR_MARKET_SIZE) {
      scoreAndFinishRound(state, "deck_exhausted", events);
    } else {
      // Advance to opponent's turn
      state.activeSeatNo = opp.seatNo;
      state.turnNumber += 1;
    }

    return {
      state,
      events,
      phaseDeadlineMs: phaseDeadlineFor(state, nowMs),
    };
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.phase !== "playing") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    const autoCmd = chooseJaipurBotCommand(state, state.activeSeatNo);
    return this.reduce({
      state,
      command: autoCmd,
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let state = current.state;
    const events = [...current.events];
    let phaseDeadlineMs = current.phaseDeadlineMs;
    const botSet = new Set(botSeatNos);

    // If round_over and BOTH seats are bots (e.g. bot-vs-bot test), advance automatically
    if (
      state.phase === "round_over" &&
      state.players.every((p) => botSet.has(p.seatNo))
    ) {
      const res = this.reduce({
        state,
        command: { type: "START_NEXT_ROUND" },
        actorSeatNo: state.players[0].seatNo,
        nowMs,
      });
      state = res.state;
      events.push(...res.events);
      phaseDeadlineMs = res.phaseDeadlineMs;
    }

    // Execute up to 1 bot turn per call (or loop if both players are bots so tests finish smoothly)
    let safety = 0;
    while (
      state.phase === "playing" &&
      botSet.has(state.activeSeatNo) &&
      safety < 4
    ) {
      safety++;
      const cmd = chooseJaipurBotCommand(state, state.activeSeatNo);
      const res = this.reduce({
        state,
        command: cmd,
        actorSeatNo: state.activeSeatNo,
        nowMs: nowMs + safety * 250,
      });
      state = res.state;
      events.push(...res.events);
      phaseDeadlineMs = res.phaseDeadlineMs;
      // If a human is in the match, stop as soon as it's the human's turn
      if (!botSet.has(state.activeSeatNo)) break;
    }

    return { state, events, phaseDeadlineMs };
  },

  projectView({ state, viewerSeatNo }): JaipurPlayerView {
    const revealAll = state.phase === "round_over" || state.phase === "match_over";

    const players = state.players.map((p): JaipurPlayerPublicView => {
      const isSelf = viewerSeatNo === p.seatNo;
      const goodsPoints = p.goodsTokens.reduce((s, t) => s + t.value, 0);
      const canSeeBonus = isSelf || revealAll;
      const bonusPoints = canSeeBonus
        ? p.bonusTokens.reduce((s, t) => s + t.value, 0)
        : 0;

      return {
        seatNo: p.seatNo,
        actorId: p.actorId,
        displayName: p.displayName,
        avatarSeed: p.avatarSeed,
        handCount: p.hand.length,
        hand: isSelf || revealAll ? p.hand : null,
        camelCount: p.camelCount,
        goodsTokens: p.goodsTokens,
        goodsPoints,
        bonusTokens: p.bonusTokens.map((b) => ({
          id: b.id,
          tier: b.tier,
          value: canSeeBonus ? b.value : null,
        })),
        knownPoints: goodsPoints + bonusPoints,
        seals: p.seals,
        readyForNextRound: p.readyForNextRound,
      };
    }) as [JaipurPlayerPublicView, JaipurPlayerPublicView];

    return {
      config: state.config,
      phase: state.phase,
      roundNumber: state.roundNumber,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      deckCount: state.deck.length,
      discardCount: state.discardPile?.length ?? 0,
      topDiscard:
        state.discardPile && state.discardPile.length > 0
          ? state.discardPile[state.discardPile.length - 1]
          : null,
      market: state.market,
      goodsTokens: state.goodsTokens,
      bonusTokenCounts: {
        3: state.bonusTokens[3].length,
        4: state.bonusTokens[4].length,
        5: state.bonusTokens[5].length,
      },
      emptyGoodsPilesCount: countEmptyGoodsPiles(state.goodsTokens),
      players,
      roundHistory: state.roundHistory,
      lastRoundSummary: state.lastRoundSummary,
      lastAction: state.lastAction,
      winnerSeatNo: state.winnerSeatNo,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "public",
        label: "Chợ Jaipur",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state: JaipurState): boolean {
    return state.phase === "match_over";
  },

  getWinningFaction(state: JaipurState): string | null {
    if (state.phase !== "match_over" || state.winnerSeatNo === null) return null;
    const w = state.players.find((p) => p.seatNo === state.winnerSeatNo);
    return w ? w.displayName : null;
  },
};
