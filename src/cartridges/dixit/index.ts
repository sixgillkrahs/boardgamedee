import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import {
  DIXIT_CARDS,
  DIXIT_WIN_SCORE,
  getDixitCardDef,
  getRabbitStyleForSeatIndex,
} from "./data";

export type DixitPhaseTimerSec = 0 | 60 | 90;

export interface DixitConfig {
  phaseTimerSec: DixitPhaseTimerSec;
}

export type DixitStep =
  | "StorytellerClueStep"
  | "SubmitDecoysStep"
  | "VotingStep"
  | "RoundRevealStep"
  | "GameOverStep";

export type DixitOutcomeType = "ALL_CORRECT" | "NONE_CORRECT" | "MIXED";
export type DixitEndReason = "SCORE_30" | "DECK_DEPLETED";

export interface DixitPlayerState {
  seatNo: number;
  displayName: string;
  colorHex: string;
  lightHex: string;
  darkHex: string;
  rabbitNameVi: string;
  score: number;
  hand: string[];
}

export interface DixitSubmittedCard {
  slotNo: number; // 1..N
  cardId: string;
  ownerSeatNo: number;
  isStorytellerCard: boolean;
}

export interface DixitRoundScoreBreakdown {
  seatNo: number;
  delta: number;
  storytellerBonus: number;
  correctVoteBonus: number;
  allOrNoneBonus: number;
  decoyBonus: number;
  decoyVotesReceived: number;
  totalAfter: number;
}

export interface DixitRoundHistoryEntry {
  roundNo: number;
  storytellerSeatNo: number;
  clue: string;
  storytellerCardId: string;
  storytellerSlotNo: number;
  cards: DixitSubmittedCard[];
  votes: Record<number, number>; // voterSeatNo -> slotNo
  outcomeType: DixitOutcomeType;
  breakdowns: DixitRoundScoreBreakdown[];
}

export interface DixitState {
  config: DixitConfig;
  step: DixitStep;
  roundNo: number;
  seatOrder: number[];
  storytellerSeatNo: number;
  handSize: number; // 7 for 3P, 6 for 4-6P
  decoysRequired: number; // 2 for 3P, 1 for 4-6P
  players: Record<number, DixitPlayerState>;
  drawPile: string[];
  discardPile: string[];
  clue: string | null;
  storytellerCardId: string | null;
  submissions: Record<number, string[]>; // non-storyteller seatNo -> submitted cardIds
  tableCards: DixitSubmittedCard[];
  votes: Record<number, number>; // voterSeatNo -> chosen slotNo (1..N)
  readyNextRound: Record<number, boolean>;
  lastRoundResult: DixitRoundHistoryEntry | null;
  history: DixitRoundHistoryEntry[];
  winnerSeatNos: number[];
  endReason: DixitEndReason | null;
  currentPhaseDeadlineMs: number | null;
  rngState: number;
  lastActionSummary: string;
}

export type DixitCommand =
  | { type: "STORYTELLER_SUBMIT"; cardId: string; clue: string }
  | { type: "SUBMIT_DECOY"; cardIds: string[] }
  | { type: "CAST_VOTE"; slotNo: number }
  | { type: "READY_NEXT_ROUND" }
  | { type: "FORCE_NEXT_ROUND" };

export interface DixitPublicPlayerView {
  seatNo: number;
  displayName: string;
  colorHex: string;
  lightHex: string;
  darkHex: string;
  rabbitNameVi: string;
  score: number;
  handCount: number;
  isStoryteller: boolean;
  hasSubmitted: boolean;
  hasVoted: boolean;
  isReadyNextRound: boolean;
}

export interface DixitPublicTableCardView {
  slotNo: number;
  cardId: string;
  isMine: boolean;
  ownerSeatNo: number | null; // Hidden during VotingStep, revealed in RoundRevealStep/GameOverStep
  isStorytellerCard: boolean; // False during VotingStep, revealed in RoundRevealStep/GameOverStep
  voterSeatNos: number[]; // Empty during VotingStep, revealed in RoundRevealStep/GameOverStep
}

export interface DixitPlayerView {
  config: DixitConfig;
  step: DixitStep;
  roundNo: number;
  seatOrder: number[];
  storytellerSeatNo: number;
  handSize: number;
  decoysRequired: number;
  drawPileCount: number;
  discardPileCount: number;
  clue: string | null;
  players: DixitPublicPlayerView[];
  viewerSeatNo: number | null;
  myHand: string[];
  mySubmittedCardIds: string[];
  myVoteSlotNo: number | null;
  tableCards: DixitPublicTableCardView[];
  lastRoundResult: DixitRoundHistoryEntry | null;
  history: DixitRoundHistoryEntry[];
  willEndAfterReveal: DixitEndReason | null;
  winnerSeatNos: number[];
  endReason: DixitEndReason | null;
  lastActionSummary: string;
}

function nextRand(rngState: number): { value: number; nextState: number } {
  const nextState = (Math.imul(rngState >>> 0, 1664525) + 1013904223) >>> 0;
  return { value: nextState / 0x100000000, nextState };
}

function shuffleWithSeed<T>(
  items: readonly T[],
  rngState: number
): { result: T[]; nextState: number } {
  const arr = [...items];
  let seed = rngState >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = nextRand(seed);
    seed = r.nextState;
    const j = Math.floor(r.value * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return { result: arr, nextState: seed };
}

function computePhaseDeadline(
  config: DixitConfig,
  step: DixitStep,
  nowMs: number
): number | null {
  if (!config.phaseTimerSec || config.phaseTimerSec <= 0) return null;
  if (
    step === "StorytellerClueStep" ||
    step === "SubmitDecoysStep" ||
    step === "VotingStep"
  ) {
    return nowMs + config.phaseTimerSec * 1000;
  }
  return null;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreCardClueAffinity(cardId: string, clue: string): number {
  const card = getDixitCardDef(cardId);
  if (!card) return 0;
  const normalizedClue = normalizeText(clue);
  if (!normalizedClue) return 0;
  const clueTokens = new Set(
    normalizedClue.split(" ").filter((t) => t.length >= 2)
  );
  let score = 0;
  for (const tag of card.tags) {
    const normTag = normalizeText(tag);
    if (!normTag) continue;
    if (normalizedClue.includes(normTag)) {
      score += 3;
      continue;
    }
    const tagTokens = normTag.split(" ");
    for (const token of tagTokens) {
      if (token.length >= 2 && clueTokens.has(token)) {
        score += 1.5;
      }
    }
  }
  const normTitle = normalizeText(card.titleVi);
  for (const token of normTitle.split(" ")) {
    if (token.length >= 3 && clueTokens.has(token)) {
      score += 2;
    }
  }
  return score;
}

function checkEndAfterReveal(state: DixitState): DixitEndReason | null {
  const maxScore = Math.max(
    ...state.seatOrder.map((s) => state.players[s]?.score ?? 0)
  );
  if (maxScore >= DIXIT_WIN_SCORE) {
    return "SCORE_30";
  }
  const cardsNeededForNextRound = state.tableCards.length;
  if (state.drawPile.length < cardsNeededForNextRound) {
    return "DECK_DEPLETED";
  }
  return null;
}

function computeWinners(state: DixitState): number[] {
  const maxScore = Math.max(
    ...state.seatOrder.map((s) => state.players[s]?.score ?? 0)
  );
  return state.seatOrder.filter(
    (s) => (state.players[s]?.score ?? 0) === maxScore
  );
}

function transitionToVoting(
  state: DixitState,
  nowMs: number,
  events: MatchEventRecord[]
): CartridgeTransitionResult<DixitState> {
  const rawEntries: Array<{
    cardId: string;
    ownerSeatNo: number;
    isStorytellerCard: boolean;
  }> = [];

  if (state.storytellerCardId) {
    rawEntries.push({
      cardId: state.storytellerCardId,
      ownerSeatNo: state.storytellerSeatNo,
      isStorytellerCard: true,
    });
  }

  for (const seatNo of state.seatOrder) {
    if (seatNo === state.storytellerSeatNo) continue;
    const submitted = state.submissions[seatNo] ?? [];
    for (const cardId of submitted) {
      rawEntries.push({
        cardId,
        ownerSeatNo: seatNo,
        isStorytellerCard: false,
      });
    }
  }

  const shuffled = shuffleWithSeed(rawEntries, state.rngState);
  const tableCards: DixitSubmittedCard[] = shuffled.result.map((item, idx) => ({
    slotNo: idx + 1,
    cardId: item.cardId,
    ownerSeatNo: item.ownerSeatNo,
    isStorytellerCard: item.isStorytellerCard,
  }));

  const votingDeadline = computePhaseDeadline(
    state.config,
    "VotingStep",
    nowMs
  );
  const nextState: DixitState = {
    ...state,
    step: "VotingStep",
    tableCards,
    votes: {},
    currentPhaseDeadlineMs: votingDeadline,
    rngState: shuffled.nextState,
    lastActionSummary: `Đã lật ${tableCards.length} lá bài trên bàn. Mọi người hãy bỏ phiếu tìm lá của Người kể chuyện!`,
  };

  events.push({
    eventType: "VOTING_STARTED",
    message: nextState.lastActionSummary,
    visibleToSeatNos: "all",
    payload: { cardCount: tableCards.length, clue: state.clue },
  });

  return {
    state: nextState,
    events,
    phaseDeadlineMs: votingDeadline,
  };
}

function resolveRoundToReveal(
  state: DixitState,
  events: MatchEventRecord[]
): CartridgeTransitionResult<DixitState> {
  const guessers = state.seatOrder.filter((s) => s !== state.storytellerSeatNo);
  const storytellerCard = state.tableCards.find((c) => c.isStorytellerCard);
  if (!storytellerCard) {
    throw new Error("Không tìm thấy lá bài của Người kể chuyện.");
  }

  const correctVoters = guessers.filter(
    (s) => state.votes[s] === storytellerCard.slotNo
  );
  const allCorrect = correctVoters.length === guessers.length;
  const noneCorrect = correctVoters.length === 0;
  const outcomeType: DixitOutcomeType = allCorrect
    ? "ALL_CORRECT"
    : noneCorrect
      ? "NONE_CORRECT"
      : "MIXED";

  // Count decoy votes received per owner seat
  const decoyVotesByOwner: Record<number, number> = {};
  for (const s of state.seatOrder) decoyVotesByOwner[s] = 0;

  for (const voterSeatNo of guessers) {
    const votedSlot = state.votes[voterSeatNo];
    const targetCard = state.tableCards.find((c) => c.slotNo === votedSlot);
    if (targetCard && !targetCard.isStorytellerCard) {
      decoyVotesByOwner[targetCard.ownerSeatNo] =
        (decoyVotesByOwner[targetCard.ownerSeatNo] ?? 0) + 1;
    }
  }

  const nextPlayers: Record<number, DixitPlayerState> = {};
  const breakdowns: DixitRoundScoreBreakdown[] = [];

  for (const seatNo of state.seatOrder) {
    const p = state.players[seatNo];
    let storytellerBonus = 0;
    let correctVoteBonus = 0;
    let allOrNoneBonus = 0;
    let decoyBonus = 0;
    const decoyVotesReceived = decoyVotesByOwner[seatNo] ?? 0;

    if (seatNo === state.storytellerSeatNo) {
      if (outcomeType === "MIXED") {
        storytellerBonus = 3;
      }
    } else {
      if (outcomeType === "ALL_CORRECT" || outcomeType === "NONE_CORRECT") {
        allOrNoneBonus = 2;
      } else if (state.votes[seatNo] === storytellerCard.slotNo) {
        correctVoteBonus = 3;
      }
      decoyBonus = decoyVotesReceived;
    }

    const delta =
      storytellerBonus + correctVoteBonus + allOrNoneBonus + decoyBonus;
    const totalAfter = p.score + delta;
    nextPlayers[seatNo] = {
      ...p,
      score: totalAfter,
    };
    breakdowns.push({
      seatNo,
      delta,
      storytellerBonus,
      correctVoteBonus,
      allOrNoneBonus,
      decoyBonus,
      decoyVotesReceived,
      totalAfter,
    });
  }

  const historyEntry: DixitRoundHistoryEntry = {
    roundNo: state.roundNo,
    storytellerSeatNo: state.storytellerSeatNo,
    clue: state.clue ?? "",
    storytellerCardId: storytellerCard.cardId,
    storytellerSlotNo: storytellerCard.slotNo,
    cards: state.tableCards,
    votes: { ...state.votes },
    outcomeType,
    breakdowns,
  };

  const storytellerName =
    state.players[state.storytellerSeatNo]?.displayName ?? "Người kể chuyện";
  let summary = "";
  if (outcomeType === "ALL_CORRECT") {
    summary = `Tất cả đều đoán trúng lá #${storytellerCard.slotNo} của ${storytellerName}! Mọi người đoán +2 điểm, ${storytellerName} 0 điểm.`;
  } else if (outcomeType === "NONE_CORRECT") {
    summary = `Không ai đoán trúng lá #${storytellerCard.slotNo} của ${storytellerName}! Mọi người đoán +2 điểm (cộng điểm đánh lừa).`;
  } else {
    summary = `${correctVoters.length}/${guessers.length} người đoán trúng lá #${storytellerCard.slotNo} của ${storytellerName}! Người kể chuyện và người đoán đúng nhận +3 điểm.`;
  }

  const nextState: DixitState = {
    ...state,
    step: "RoundRevealStep",
    players: nextPlayers,
    readyNextRound: {},
    lastRoundResult: historyEntry,
    history: [...state.history, historyEntry],
    currentPhaseDeadlineMs: null,
    lastActionSummary: summary,
  };

  events.push({
    eventType: "ROUND_REVEALED",
    message: summary,
    visibleToSeatNos: "all",
    payload: {
      roundNo: state.roundNo,
      outcomeType,
      storytellerSlotNo: storytellerCard.slotNo,
    },
  });

  return {
    state: nextState,
    events,
    phaseDeadlineMs: null,
  };
}

function advanceFromReveal(
  state: DixitState,
  nowMs: number,
  events: MatchEventRecord[]
): CartridgeTransitionResult<DixitState> {
  const endReason = checkEndAfterReveal(state);
  if (endReason) {
    const winnerSeatNos = computeWinners(state);
    const winnerNames = winnerSeatNos
      .map((s) => state.players[s]?.displayName ?? `Ghế ${s}`)
      .join(", ");
    const reasonText =
      endReason === "SCORE_30"
        ? `Chạm mốc ${DIXIT_WIN_SCORE} điểm`
        : "Đã cạn chồng bài rút";
    const summary = `Trận đấu kết thúc (${reasonText})! Chiến thắng thuộc về ${winnerNames}.`;

    events.push({
      eventType: "MATCH_FINISHED",
      message: summary,
      visibleToSeatNos: "all",
      payload: { winnerSeatNos, endReason },
    });

    return {
      state: {
        ...state,
        step: "GameOverStep",
        winnerSeatNos,
        endReason,
        currentPhaseDeadlineMs: null,
        lastActionSummary: summary,
      },
      events,
      phaseDeadlineMs: null,
    };
  }

  // Move played table cards to discard pile and refill hands up to handSize
  const nextDiscard = [
    ...state.discardPile,
    ...state.tableCards.map((c) => c.cardId),
  ];
  const nextDraw = [...state.drawPile];
  const nextPlayers: Record<number, DixitPlayerState> = {};

  for (const seatNo of state.seatOrder) {
    const p = state.players[seatNo];
    const hand = [...p.hand];
    while (hand.length < state.handSize && nextDraw.length > 0) {
      const drawn = nextDraw.pop();
      if (drawn) hand.push(drawn);
    }
    nextPlayers[seatNo] = {
      ...p,
      hand,
    };
  }

  const currentIdx = state.seatOrder.indexOf(state.storytellerSeatNo);
  const nextStorytellerSeatNo =
    state.seatOrder[(currentIdx + 1) % state.seatOrder.length];
  const nextStorytellerName =
    nextPlayers[nextStorytellerSeatNo]?.displayName ??
    `Ghế ${nextStorytellerSeatNo}`;
  const nextRoundNo = state.roundNo + 1;
  const summary = `Vòng ${nextRoundNo}: Đến lượt ${nextStorytellerName} kể chuyện.`;

  const nextRoundDeadline = computePhaseDeadline(
    state.config,
    "StorytellerClueStep",
    nowMs
  );
  const nextState: DixitState = {
    ...state,
    step: "StorytellerClueStep",
    roundNo: nextRoundNo,
    storytellerSeatNo: nextStorytellerSeatNo,
    players: nextPlayers,
    drawPile: nextDraw,
    discardPile: nextDiscard,
    clue: null,
    storytellerCardId: null,
    submissions: {},
    tableCards: [],
    votes: {},
    readyNextRound: {},
    currentPhaseDeadlineMs: nextRoundDeadline,
    lastActionSummary: summary,
  };

  events.push({
    eventType: "ROUND_STARTED",
    message: summary,
    visibleToSeatNos: "all",
    payload: {
      roundNo: nextRoundNo,
      storytellerSeatNo: nextStorytellerSeatNo,
    },
  });

  return {
    state: nextState,
    events,
    phaseDeadlineMs: nextRoundDeadline,
  };
}

function pickBotStorytellerMove(
  state: DixitState,
  seatNo: number
): { cardId: string; clue: string; nextSeed: number } {
  const player = state.players[seatNo];
  let seed = state.rngState;
  const rCard = nextRand(seed);
  seed = rCard.nextState;
  const cardId =
    player.hand[Math.floor(rCard.value * player.hand.length)] ?? player.hand[0];
  const cardDef = getDixitCardDef(cardId);
  const rClue = nextRand(seed);
  seed = rClue.nextState;
  const clue = cardDef
    ? cardDef.cluesVi[Math.floor(rClue.value * cardDef.cluesVi.length)]
    : "Một giấc mơ lạ lùng";
  return { cardId, clue, nextSeed: seed };
}

function pickBotDecoys(
  state: DixitState,
  seatNo: number
): { cardIds: string[]; nextSeed: number } {
  const player = state.players[seatNo];
  const clue = state.clue ?? "";
  let seed = state.rngState;

  const scored = player.hand.map((cardId) => {
    const r = nextRand(seed);
    seed = r.nextState;
    const affinity = scoreCardClueAffinity(cardId, clue);
    return {
      cardId,
      weight: affinity + r.value * 2.2,
    };
  });
  scored.sort((a, b) => b.weight - a.weight);

  return {
    cardIds: scored.slice(0, state.decoysRequired).map((s) => s.cardId),
    nextSeed: seed,
  };
}

function pickBotVoteSlot(
  state: DixitState,
  seatNo: number
): { slotNo: number; nextSeed: number } {
  const clue = state.clue ?? "";
  let seed = state.rngState;
  const candidates = state.tableCards.filter((c) => c.ownerSeatNo !== seatNo);

  const scored = candidates.map((c) => {
    const r = nextRand(seed);
    seed = r.nextState;
    const affinity = scoreCardClueAffinity(c.cardId, clue);
    return {
      slotNo: c.slotNo,
      weight: affinity + r.value * 2.6,
    };
  });
  scored.sort((a, b) => b.weight - a.weight);

  return {
    slotNo: scored[0]?.slotNo ?? candidates[0]?.slotNo ?? 1,
    nextSeed: seed,
  };
}

function sanitizeConfig(raw: Partial<DixitConfig> | undefined): DixitConfig {
  const t = raw?.phaseTimerSec;
  if (t === 60 || t === 90) {
    return { phaseTimerSec: t };
  }
  return { phaseTimerSec: 0 };
}

export const dixitCartridge: GameCartridge<
  DixitConfig,
  DixitState,
  DixitCommand,
  DixitPlayerView
> = {
  cartridgeId: "dixit",
  title: "Dixit",
  subtitle: "Kể chuyện siêu thực • Đoán ý đồng đội • Đường chạy Thỏ 0-30",
  description:
    "Phiên bản Dixit Classic 3-6 người chơi. Mỗi lượt một Người kể chuyện chọn lá tranh siêu thực và đưa ra gợi ý mơ hồ vừa đủ để một phần người chơi đoán đúng, trong khi những người khác tung lá bài mồi đánh lừa nhau trên đồng cỏ 30 điểm.",
  minSeats: 3,
  maxSeats: 6,
  available: true,

  defaultConfig(): DixitConfig {
    return { phaseTimerSec: 0 };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 3 || seatCount > 6) {
      return {
        valid: false,
        error: "Dixit Classic yêu cầu từ 3 đến 6 người chơi.",
      };
    }
    const timer = config?.phaseTimerSec ?? 0;
    if (timer !== 0 && timer !== 60 && timer !== 90) {
      return {
        valid: false,
        error: "Thời gian mỗi pha chỉ hỗ trợ Tắt (0), 60 giây hoặc 90 giây.",
      };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const cleanConfig = sanitizeConfig(config);
    const orderedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo);
    const seatOrder = orderedSeats.map((s) => s.seatNo);
    const seatCount = seatOrder.length;
    const handSize = seatCount === 3 ? 7 : 6;
    const decoysRequired = seatCount === 3 ? 2 : 1;

    const initialSeed =
      (rng ? Math.floor(rng() * 0xffffffff) : Math.floor(nowMs) ^ 0x5f3759df) >>>
      0;

    const allCardIds = DIXIT_CARDS.map((c) => c.id);
    const shuffledDeck = shuffleWithSeed(allCardIds, initialSeed);
    const drawPile = [...shuffledDeck.result];
    let seed = shuffledDeck.nextState;

    const players: Record<number, DixitPlayerState> = {};
    orderedSeats.forEach((seat, idx) => {
      const style = getRabbitStyleForSeatIndex(idx);
      const hand: string[] = [];
      for (let i = 0; i < handSize; i++) {
        const cardId = drawPile.pop();
        if (cardId) hand.push(cardId);
      }
      players[seat.seatNo] = {
        seatNo: seat.seatNo,
        displayName: seat.displayName,
        colorHex: style.colorHex,
        lightHex: style.lightHex,
        darkHex: style.darkHex,
        rabbitNameVi: style.nameVi,
        score: 0,
        hand,
      };
    });

    const firstRoll = nextRand(seed);
    seed = firstRoll.nextState;
    const storytellerSeatNo =
      seatOrder[Math.floor(firstRoll.value * seatOrder.length)] ?? seatOrder[0];
    const firstName = players[storytellerSeatNo]?.displayName ?? "Người kể chuyện";

    const summary = `Vòng 1 bắt đầu! ${firstName} là Người kể chuyện đầu tiên.`;

    const initialDeadline = computePhaseDeadline(
      cleanConfig,
      "StorytellerClueStep",
      nowMs
    );
    const state: DixitState = {
      config: cleanConfig,
      step: "StorytellerClueStep",
      roundNo: 1,
      seatOrder,
      storytellerSeatNo,
      handSize,
      decoysRequired,
      players,
      drawPile,
      discardPile: [],
      clue: null,
      storytellerCardId: null,
      submissions: {},
      tableCards: [],
      votes: {},
      readyNextRound: {},
      lastRoundResult: null,
      history: [],
      winnerSeatNos: [],
      endReason: null,
      currentPhaseDeadlineMs: initialDeadline,
      rngState: seed,
      lastActionSummary: summary,
    };

    return {
      state,
      events: [
        {
          eventType: "MATCH_STARTED",
          message: summary,
          visibleToSeatNos: "all",
          payload: {
            seatCount,
            handSize,
            decoysRequired,
            storytellerSeatNo,
          },
        },
      ],
      phaseDeadlineMs: initialDeadline,
    };
  },

  reduce({ state, command, actorSeatNo, nowMs }) {
    if (state.step === "GameOverStep") {
      throw new Error("Trận đấu Dixit đã kết thúc.");
    }
    const actor = state.players[actorSeatNo];
    if (!actor) {
      throw new Error("Người chơi không thuộc bàn đấu này.");
    }

    const events: MatchEventRecord[] = [];

    switch (command.type) {
      case "STORYTELLER_SUBMIT": {
        if (state.step !== "StorytellerClueStep") {
          throw new Error("Hiện không phải pha Người kể chuyện đặt gợi ý.");
        }
        if (actorSeatNo !== state.storytellerSeatNo) {
          throw new Error("Chỉ Người kể chuyện lượt này mới được đặt gợi ý.");
        }
        const trimmedClue = (command.clue ?? "").trim();
        if (!trimmedClue) {
          throw new Error("Vui lòng nhập câu gợi ý trước khi xác nhận.");
        }
        if (trimmedClue.length > 120) {
          throw new Error("Câu gợi ý tối đa 120 ký tự.");
        }
        if (!actor.hand.includes(command.cardId)) {
          throw new Error("Lá bài đã chọn không nằm trên tay bạn.");
        }

        const nextHand = actor.hand.filter((id) => id !== command.cardId);
        const nextPlayers: Record<number, DixitPlayerState> = {
          ...state.players,
          [actorSeatNo]: { ...actor, hand: nextHand },
        };

        const summary = `${actor.displayName} đã đưa ra gợi ý: "${trimmedClue}". Các người chơi khác hãy chọn ${state.decoysRequired} lá bài mồi.`;

        const decoyDeadline = computePhaseDeadline(
          state.config,
          "SubmitDecoysStep",
          nowMs
        );
        const nextState: DixitState = {
          ...state,
          step: "SubmitDecoysStep",
          players: nextPlayers,
          clue: trimmedClue,
          storytellerCardId: command.cardId,
          submissions: {},
          currentPhaseDeadlineMs: decoyDeadline,
          lastActionSummary: summary,
        };

        events.push({
          eventType: "CLUE_GIVEN",
          message: summary,
          visibleToSeatNos: "all",
          payload: { storytellerSeatNo: actorSeatNo, clue: trimmedClue },
        });

        return {
          state: nextState,
          events,
          phaseDeadlineMs: decoyDeadline,
        };
      }

      case "SUBMIT_DECOY": {
        if (state.step !== "SubmitDecoysStep") {
          throw new Error("Hiện không phải pha nộp bài mồi.");
        }
        if (actorSeatNo === state.storytellerSeatNo) {
          throw new Error("Người kể chuyện đã nộp bài ở bước trước.");
        }
        if (state.submissions[actorSeatNo]?.length) {
          throw new Error("Bạn đã nộp bài mồi cho vòng này rồi.");
        }

        const uniqueIds = Array.from(new Set(command.cardIds ?? []));
        if (uniqueIds.length !== state.decoysRequired) {
          throw new Error(
            `Vui lòng chọn đúng ${state.decoysRequired} lá bài mồi khác nhau.`
          );
        }
        for (const id of uniqueIds) {
          if (!actor.hand.includes(id)) {
            throw new Error("Lá bài mồi đã chọn không nằm trên tay bạn.");
          }
        }

        const removeSet = new Set(uniqueIds);
        const nextHand = actor.hand.filter((id) => !removeSet.has(id));
        const nextPlayers: Record<number, DixitPlayerState> = {
          ...state.players,
          [actorSeatNo]: { ...actor, hand: nextHand },
        };
        const nextSubmissions: Record<number, string[]> = {
          ...state.submissions,
          [actorSeatNo]: uniqueIds,
        };

        const guessers = state.seatOrder.filter(
          (s) => s !== state.storytellerSeatNo
        );
        const submittedCount = guessers.filter(
          (s) => (nextSubmissions[s]?.length ?? 0) === state.decoysRequired
        ).length;

        const interimState: DixitState = {
          ...state,
          players: nextPlayers,
          submissions: nextSubmissions,
          lastActionSummary: `${actor.displayName} đã nộp bài mồi (${submittedCount}/${guessers.length}).`,
        };

        events.push({
          eventType: "DECOY_SUBMITTED",
          message: interimState.lastActionSummary,
          visibleToSeatNos: "all",
          payload: { seatNo: actorSeatNo, submittedCount, total: guessers.length },
        });

        if (submittedCount >= guessers.length) {
          return transitionToVoting(interimState, nowMs, events);
        }

        return {
          state: interimState,
          events,
          phaseDeadlineMs: interimState.currentPhaseDeadlineMs,
        };
      }

      case "CAST_VOTE": {
        if (state.step !== "VotingStep") {
          throw new Error("Hiện không phải pha bỏ phiếu.");
        }
        if (actorSeatNo === state.storytellerSeatNo) {
          throw new Error("Người kể chuyện không tham gia bỏ phiếu.");
        }
        if (state.votes[actorSeatNo] !== undefined) {
          throw new Error("Bạn đã bỏ phiếu cho vòng này rồi.");
        }

        const targetCard = state.tableCards.find(
          (c) => c.slotNo === command.slotNo
        );
        if (!targetCard) {
          throw new Error("Vị trí lá bài bỏ phiếu không hợp lệ.");
        }
        if (targetCard.ownerSeatNo === actorSeatNo) {
          throw new Error("Bạn không được bỏ phiếu cho lá bài của chính mình.");
        }

        const nextVotes: Record<number, number> = {
          ...state.votes,
          [actorSeatNo]: command.slotNo,
        };
        const guessers = state.seatOrder.filter(
          (s) => s !== state.storytellerSeatNo
        );
        const votedCount = guessers.filter(
          (s) => nextVotes[s] !== undefined
        ).length;

        const interimState: DixitState = {
          ...state,
          votes: nextVotes,
          lastActionSummary: `${actor.displayName} đã bỏ phiếu (${votedCount}/${guessers.length}).`,
        };

        events.push({
          eventType: "VOTE_CAST",
          message: interimState.lastActionSummary,
          visibleToSeatNos: "all",
          payload: { seatNo: actorSeatNo, votedCount, total: guessers.length },
        });

        if (votedCount >= guessers.length) {
          return resolveRoundToReveal(interimState, events);
        }

        return {
          state: interimState,
          events,
          phaseDeadlineMs: interimState.currentPhaseDeadlineMs,
        };
      }

      case "READY_NEXT_ROUND": {
        if (state.step !== "RoundRevealStep") {
          throw new Error("Chỉ có thể xác nhận sẵn sàng ở pha công bố kết quả.");
        }
        const nextReady: Record<number, boolean> = {
          ...state.readyNextRound,
          [actorSeatNo]: true,
        };
        const allReady = state.seatOrder.every((s) => Boolean(nextReady[s]));

        const interimState: DixitState = {
          ...state,
          readyNextRound: nextReady,
          lastActionSummary: `${actor.displayName} đã sẵn sàng cho vòng tiếp theo.`,
        };

        if (allReady) {
          return advanceFromReveal(interimState, nowMs, events);
        }

        return {
          state: interimState,
          events,
          phaseDeadlineMs: null,
        };
      }

      case "FORCE_NEXT_ROUND": {
        if (state.step !== "RoundRevealStep") {
          throw new Error("Chỉ có thể chuyển vòng nhanh ở pha công bố kết quả.");
        }
        return advanceFromReveal(state, nowMs, events);
      }

      default:
        throw new Error("Lệnh không hợp lệ trong Dixit.");
    }
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.step === "GameOverStep" || state.step === "RoundRevealStep") {
      return { state, events: [], phaseDeadlineMs: null };
    }

    const events: MatchEventRecord[] = [];
    let currentState = state;

    if (currentState.step === "StorytellerClueStep") {
      const pick = pickBotStorytellerMove(
        currentState,
        currentState.storytellerSeatNo
      );
      currentState = { ...currentState, rngState: pick.nextSeed };
      return dixitCartridge.reduce({
        state: currentState,
        command: {
          type: "STORYTELLER_SUBMIT",
          cardId: pick.cardId,
          clue: pick.clue,
        },
        actorSeatNo: currentState.storytellerSeatNo,
        nowMs,
      });
    }

    if (currentState.step === "SubmitDecoysStep") {
      const guessers = currentState.seatOrder.filter(
        (s) => s !== currentState.storytellerSeatNo
      );
      let result: CartridgeTransitionResult<DixitState> = {
        state: currentState,
        events,
        phaseDeadlineMs: null,
      };
      for (const seatNo of guessers) {
        if (result.state.step !== "SubmitDecoysStep") break;
        if ((result.state.submissions[seatNo]?.length ?? 0) > 0) continue;
        const pick = pickBotDecoys(result.state, seatNo);
        const stepRes = dixitCartridge.reduce({
          state: { ...result.state, rngState: pick.nextSeed },
          command: { type: "SUBMIT_DECOY", cardIds: pick.cardIds },
          actorSeatNo: seatNo,
          nowMs,
        });
        result = {
          state: stepRes.state,
          events: [...result.events, ...stepRes.events],
          phaseDeadlineMs: stepRes.phaseDeadlineMs,
        };
      }
      return result;
    }

    if (currentState.step === "VotingStep") {
      const guessers = currentState.seatOrder.filter(
        (s) => s !== currentState.storytellerSeatNo
      );
      let result: CartridgeTransitionResult<DixitState> = {
        state: currentState,
        events,
        phaseDeadlineMs: null,
      };
      for (const seatNo of guessers) {
        if (result.state.step !== "VotingStep") break;
        if (result.state.votes[seatNo] !== undefined) continue;
        const pick = pickBotVoteSlot(result.state, seatNo);
        const stepRes = dixitCartridge.reduce({
          state: { ...result.state, rngState: pick.nextSeed },
          command: { type: "CAST_VOTE", slotNo: pick.slotNo },
          actorSeatNo: seatNo,
          nowMs,
        });
        result = {
          state: stepRes.state,
          events: [...result.events, ...stepRes.events],
          phaseDeadlineMs: stepRes.phaseDeadlineMs,
        };
      }
      return result;
    }

    return { state: currentState, events, phaseDeadlineMs: null };
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    if (!botSeatNos.length) return current;
    const botSet = new Set(botSeatNos);
    let result = current;

    for (let guard = 0; guard < 18; guard++) {
      const st = result.state;
      if (st.step === "GameOverStep") break;

      let acted = false;

      if (
        st.step === "StorytellerClueStep" &&
        botSet.has(st.storytellerSeatNo)
      ) {
        const pick = pickBotStorytellerMove(st, st.storytellerSeatNo);
        const stepRes = dixitCartridge.reduce({
          state: { ...st, rngState: pick.nextSeed },
          command: {
            type: "STORYTELLER_SUBMIT",
            cardId: pick.cardId,
            clue: pick.clue,
          },
          actorSeatNo: st.storytellerSeatNo,
          nowMs,
        });
        result = {
          state: stepRes.state,
          events: [...result.events, ...stepRes.events],
          phaseDeadlineMs: stepRes.phaseDeadlineMs,
        };
        acted = true;
      } else if (st.step === "SubmitDecoysStep") {
        const pendingBot = st.seatOrder.find(
          (s) =>
            s !== st.storytellerSeatNo &&
            botSet.has(s) &&
            (st.submissions[s]?.length ?? 0) < st.decoysRequired
        );
        if (pendingBot !== undefined) {
          const pick = pickBotDecoys(st, pendingBot);
          const stepRes = dixitCartridge.reduce({
            state: { ...st, rngState: pick.nextSeed },
            command: { type: "SUBMIT_DECOY", cardIds: pick.cardIds },
            actorSeatNo: pendingBot,
            nowMs,
          });
          result = {
            state: stepRes.state,
            events: [...result.events, ...stepRes.events],
            phaseDeadlineMs:
              stepRes.state.step === "SubmitDecoysStep"
                ? result.phaseDeadlineMs
                : stepRes.phaseDeadlineMs,
          };
          acted = true;
        }
      } else if (st.step === "VotingStep") {
        const pendingBot = st.seatOrder.find(
          (s) =>
            s !== st.storytellerSeatNo &&
            botSet.has(s) &&
            st.votes[s] === undefined
        );
        if (pendingBot !== undefined) {
          const pick = pickBotVoteSlot(st, pendingBot);
          const stepRes = dixitCartridge.reduce({
            state: { ...st, rngState: pick.nextSeed },
            command: { type: "CAST_VOTE", slotNo: pick.slotNo },
            actorSeatNo: pendingBot,
            nowMs,
          });
          result = {
            state: stepRes.state,
            events: [...result.events, ...stepRes.events],
            phaseDeadlineMs:
              stepRes.state.step === "VotingStep"
                ? result.phaseDeadlineMs
                : stepRes.phaseDeadlineMs,
          };
          acted = true;
        }
      } else if (st.step === "RoundRevealStep") {
        const unreadyBot = st.seatOrder.find(
          (s) => botSet.has(s) && !st.readyNextRound[s]
        );
        if (unreadyBot !== undefined) {
          const stepRes = dixitCartridge.reduce({
            state: st,
            command: { type: "READY_NEXT_ROUND" },
            actorSeatNo: unreadyBot,
            nowMs,
          });
          result = {
            state: stepRes.state,
            events: [...result.events, ...stepRes.events],
            phaseDeadlineMs: stepRes.phaseDeadlineMs,
          };
          acted = true;
        }
      }

      if (!acted) break;
    }

    return result;
  },

  projectView({ state, viewerSeatNo }): DixitPlayerView {
    const isRevealed =
      state.step === "RoundRevealStep" || state.step === "GameOverStep";

    const players: DixitPublicPlayerView[] = state.seatOrder.map((seatNo) => {
      const p = state.players[seatNo];
      const isStoryteller = seatNo === state.storytellerSeatNo;
      const hasSubmitted = isStoryteller
        ? state.storytellerCardId !== null
        : (state.submissions[seatNo]?.length ?? 0) >= state.decoysRequired;
      const hasVoted = isStoryteller
        ? true
        : state.votes[seatNo] !== undefined;

      return {
        seatNo: p.seatNo,
        displayName: p.displayName,
        colorHex: p.colorHex,
        lightHex: p.lightHex,
        darkHex: p.darkHex,
        rabbitNameVi: p.rabbitNameVi,
        score: p.score,
        handCount: p.hand.length,
        isStoryteller,
        hasSubmitted,
        hasVoted,
        isReadyNextRound: Boolean(state.readyNextRound[seatNo]),
      };
    });

    const viewer =
      viewerSeatNo !== null ? state.players[viewerSeatNo] ?? null : null;

    const mySubmittedCardIds: string[] =
      viewerSeatNo === null
        ? []
        : viewerSeatNo === state.storytellerSeatNo
          ? state.storytellerCardId
            ? [state.storytellerCardId]
            : []
          : state.submissions[viewerSeatNo] ?? [];

    const myVoteSlotNo =
      viewerSeatNo !== null && state.votes[viewerSeatNo] !== undefined
        ? state.votes[viewerSeatNo]
        : null;

    const tableCards: DixitPublicTableCardView[] = state.tableCards.map(
      (card) => {
        const voterSeatNos = isRevealed
          ? state.seatOrder.filter(
              (s) =>
                s !== state.storytellerSeatNo && state.votes[s] === card.slotNo
            )
          : [];
        return {
          slotNo: card.slotNo,
          cardId: card.cardId,
          isMine: viewerSeatNo !== null && card.ownerSeatNo === viewerSeatNo,
          ownerSeatNo: isRevealed ? card.ownerSeatNo : null,
          isStorytellerCard: isRevealed ? card.isStorytellerCard : false,
          voterSeatNos,
        };
      }
    );

    return {
      config: state.config,
      step: state.step,
      roundNo: state.roundNo,
      seatOrder: state.seatOrder,
      storytellerSeatNo: state.storytellerSeatNo,
      handSize: state.handSize,
      decoysRequired: state.decoysRequired,
      drawPileCount: state.drawPile.length,
      discardPileCount: state.discardPile.length,
      clue: state.clue,
      players,
      viewerSeatNo,
      myHand: viewer ? [...viewer.hand] : [],
      mySubmittedCardIds,
      myVoteSlotNo,
      tableCards,
      lastRoundResult: state.lastRoundResult,
      history: state.history,
      willEndAfterReveal:
        state.step === "RoundRevealStep" ? checkEndAfterReveal(state) : null,
      winnerSeatNos: state.winnerSeatNos,
      endReason: state.endReason,
      lastActionSummary: state.lastActionSummary,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "public",
        label: "Phòng Kể Chuyện",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state) {
    return state.step === "GameOverStep";
  },

  getWinningFaction(state) {
    if (state.step !== "GameOverStep" || state.winnerSeatNos.length === 0) {
      return null;
    }
    return state.winnerSeatNos
      .map((s) => state.players[s]?.displayName ?? `Ghế ${s}`)
      .join(", ");
  },
};
