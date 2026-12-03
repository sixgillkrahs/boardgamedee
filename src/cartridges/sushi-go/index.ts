import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";

export type SushiCardType =
  | "tempura"
  | "sashimi"
  | "dumpling"
  | "maki1"
  | "maki2"
  | "maki3"
  | "egg_nigiri"
  | "salmon_nigiri"
  | "squid_nigiri"
  | "pudding"
  | "wasabi"
  | "chopsticks";

export interface SushiCard {
  id: string;
  type: SushiCardType;
}

export interface SushiTableauItem {
  id: string;
  type: SushiCardType;
  /** If this card is a Nigiri placed onto an existing Wasabi */
  wasabiBoosted?: boolean;
  /** If this card is a Wasabi that already absorbed a Nigiri */
  wasabiConsumed?: boolean;
  /** Type of Nigiri paired onto this Wasabi (for rendering stacked visual) */
  pairedNigiriType?: "egg_nigiri" | "salmon_nigiri" | "squid_nigiri";
  /** Turn number within the round when this card was played */
  turnPlayed: number;
}

export interface SushiCardMeta {
  type: SushiCardType;
  nameVi: string;
  shortVi: string;
  jpLabel: string;
  category: "set" | "maki" | "nigiri" | "dessert" | "special";
  ruleVi: string;
  pointsBadge: string;
  accentHex: string;
  bgHex: string;
  deckCount: number;
}

export const SUSHI_CARD_META: Record<SushiCardType, SushiCardMeta> = {
  tempura: {
    type: "tempura",
    nameVi: "Tôm Tempura",
    shortVi: "Tempura",
    jpLabel: "天ぷら",
    category: "set",
    ruleVi: "Cặp 2 lá = 5 điểm (1 lá lẻ = 0đ)",
    pointsBadge: "×2 = 5đ",
    accentHex: "#f59e0b",
    bgHex: "#fef3c7",
    deckCount: 14,
  },
  sashimi: {
    type: "sashimi",
    nameVi: "Sashimi Tươi",
    shortVi: "Sashimi",
    jpLabel: "刺身",
    category: "set",
    ruleVi: "Bộ 3 lá = 10 điểm (dưới 3 lá = 0đ)",
    pointsBadge: "×3 = 10đ",
    accentHex: "#ec4899",
    bgHex: "#fce7f3",
    deckCount: 14,
  },
  dumpling: {
    type: "dumpling",
    nameVi: "Há Cảo Gyoza",
    shortVi: "Há Cảo",
    jpLabel: "餃子",
    category: "set",
    ruleVi: "1/2/3/4/5+ lá = 1/3/6/10/15 điểm",
    pointsBadge: "1·3·6·10·15",
    accentHex: "#6366f1",
    bgHex: "#e0e7ff",
    deckCount: 14,
  },
  maki1: {
    type: "maki1",
    nameVi: "Cuộn Maki ×1",
    shortVi: "Maki ×1",
    jpLabel: "巻き",
    category: "maki",
    ruleVi: "1 cuộn Maki — Nhiều nhất +6đ, nhì +3đ",
    pointsBadge: "🍙 1",
    accentHex: "#ef4444",
    bgHex: "#fee2e2",
    deckCount: 6,
  },
  maki2: {
    type: "maki2",
    nameVi: "Cuộn Maki ×2",
    shortVi: "Maki ×2",
    jpLabel: "巻き",
    category: "maki",
    ruleVi: "2 cuộn Maki — Nhiều nhất +6đ, nhì +3đ",
    pointsBadge: "🍙 2",
    accentHex: "#dc2626",
    bgHex: "#fee2e2",
    deckCount: 12,
  },
  maki3: {
    type: "maki3",
    nameVi: "Cuộn Maki ×3",
    shortVi: "Maki ×3",
    jpLabel: "巻き",
    category: "maki",
    ruleVi: "3 cuộn Maki — Nhiều nhất +6đ, nhì +3đ",
    pointsBadge: "🍙 3",
    accentHex: "#b91c1c",
    bgHex: "#fecaca",
    deckCount: 8,
  },
  egg_nigiri: {
    type: "egg_nigiri",
    nameVi: "Nigiri Trứng",
    shortVi: "Trứng",
    jpLabel: "玉子",
    category: "nigiri",
    ruleVi: "1 điểm (đặt lên Wasabi = 3 điểm)",
    pointsBadge: "1đ",
    accentHex: "#eab308",
    bgHex: "#fef9c3",
    deckCount: 5,
  },
  salmon_nigiri: {
    type: "salmon_nigiri",
    nameVi: "Nigiri Cá Hồi",
    shortVi: "Cá Hồi",
    jpLabel: "サーモン",
    category: "nigiri",
    ruleVi: "2 điểm (đặt lên Wasabi = 6 điểm)",
    pointsBadge: "2đ",
    accentHex: "#f97316",
    bgHex: "#ffedd5",
    deckCount: 10,
  },
  squid_nigiri: {
    type: "squid_nigiri",
    nameVi: "Nigiri Mực",
    shortVi: "Mực",
    jpLabel: "イカ",
    category: "nigiri",
    ruleVi: "3 điểm (đặt lên Wasabi = 9 điểm)",
    pointsBadge: "3đ",
    accentHex: "#f43f5e",
    bgHex: "#ffe4e6",
    deckCount: 5,
  },
  pudding: {
    type: "pudding",
    nameVi: "Bánh Pudding",
    shortVi: "Pudding",
    jpLabel: "プリン",
    category: "dessert",
    ruleVi: "Giữ qua cả 3 ván! Cuối trận: Nhiều nhất +6đ, ít nhất -6đ (3+ người)",
    pointsBadge: "+6 / -6",
    accentHex: "#f472b6",
    bgHex: "#fdf2f8",
    deckCount: 10,
  },
  wasabi: {
    type: "wasabi",
    nameVi: "Sốt Wasabi",
    shortVi: "Wasabi",
    jpLabel: "わさび",
    category: "special",
    ruleVi: "Nhân ×3 điểm cho lá Nigiri kế tiếp của bạn",
    pointsBadge: "×3 Nigiri",
    accentHex: "#65a30d",
    bgHex: "#ecfccb",
    deckCount: 6,
  },
  chopsticks: {
    type: "chopsticks",
    nameVi: "Đũa Thần",
    shortVi: "Đũa",
    jpLabel: "お箸",
    category: "special",
    ruleVi: "Lượt sau có thể trả Đũa vào tay bài để chọn liền 2 lá!",
    pointsBadge: "Chọn 2 lá",
    accentHex: "#0ea5e9",
    bgHex: "#e0f2fe",
    deckCount: 4,
  },
};

export const SUSHI_DECK_COMPOSITION: Array<[SushiCardType, number]> = [
  ["tempura", 14],
  ["sashimi", 14],
  ["dumpling", 14],
  ["maki2", 12],
  ["maki3", 8],
  ["maki1", 6],
  ["salmon_nigiri", 10],
  ["squid_nigiri", 5],
  ["egg_nigiri", 5],
  ["pudding", 10],
  ["wasabi", 6],
  ["chopsticks", 4],
];

export function getHandSizeForPlayerCount(playerCount: number): number {
  if (playerCount <= 2) return 10;
  if (playerCount === 3) return 9;
  if (playerCount === 4) return 8;
  return 7;
}

export function isNigiri(
  type: SushiCardType
): type is "egg_nigiri" | "salmon_nigiri" | "squid_nigiri" {
  return (
    type === "egg_nigiri" || type === "salmon_nigiri" || type === "squid_nigiri"
  );
}

export function getNigiriBasePoints(
  type: "egg_nigiri" | "salmon_nigiri" | "squid_nigiri"
): number {
  if (type === "egg_nigiri") return 1;
  if (type === "salmon_nigiri") return 2;
  return 3;
}

export function getMakiIcons(type: SushiCardType): number {
  if (type === "maki1") return 1;
  if (type === "maki2") return 2;
  if (type === "maki3") return 3;
  return 0;
}

export function getDumplingPoints(count: number): number {
  const table = [0, 1, 3, 6, 10, 15];
  return table[Math.min(Math.max(0, count), 5)];
}

export interface SushiConfig {
  pickSeconds: number;
  summarySeconds: number;
}

export interface SushiSeatState {
  seatNo: number;
  actorId: string;
  displayName: string;
  isBot: boolean;
  connected: boolean;
  hand: SushiCard[];
  tableau: SushiTableauItem[];
  puddingCount: number;
  roundScores: number[];
  puddingDelta: number;
  totalScore: number;
}

export interface SushiSeatRoundScore {
  seatNo: number;
  displayName: string;
  makiCount: number;
  makiPts: number;
  tempuraCount: number;
  tempuraPts: number;
  sashimiCount: number;
  sashimiPts: number;
  dumplingCount: number;
  dumplingPts: number;
  nigiriPts: number;
  roundTotal: number;
  puddingCount: number;
  puddingDelta: number;
  cumulativeTotal: number;
}

export interface SushiRoundSummary {
  roundNo: number;
  isFinal: boolean;
  rows: SushiSeatRoundScore[];
}

export interface SushiAnimEvent {
  seq: number;
  kind: "REVEAL_TURN" | "ROUND_SCORED" | "MATCH_OVER";
  roundNo: number;
  turnNo: number;
  reveals?: Array<{
    seatNo: number;
    cards: SushiCardType[];
    usedChopsticks: boolean;
    wasabiTriggered: boolean;
  }>;
  passedHands?: boolean;
}

export interface SushiPendingPick {
  cardIds: string[];
  useChopsticks: boolean;
}

export interface SushiState {
  config: SushiConfig;
  phase: "picking" | "round_summary" | "match_over";
  roundNo: number; // 1..3
  turnNo: number; // 1..initialHandSize
  initialHandSize: number;
  deck: SushiCard[];
  discardCount: number;
  seats: SushiSeatState[];
  pendingPicks: Record<number, SushiPendingPick>;
  roundSummaries: SushiRoundSummary[];
  winnerSeatNos: number[];
  phaseEndsAt: number;
  animSeq: number;
  recentAnims: SushiAnimEvent[];
  lastBannerVi: string;
  log: string[];
}

export type SushiCommand =
  | {
      type: "PICK_CARDS";
      cardIds: string[];
      useChopsticks?: boolean;
    }
  | {
      type: "CANCEL_PICK";
    }
  | {
      type: "START_NEXT_ROUND";
    };

export interface SushiPublicSeatView {
  seatNo: number;
  displayName: string;
  isBot: boolean;
  connected: boolean;
  handCount: number;
  tableau: SushiTableauItem[];
  puddingCount: number;
  makiCount: number;
  roundScores: number[];
  puddingDelta: number;
  totalScore: number;
  hasPicked: boolean;
  hasChopsticks: boolean;
  hasUnusedWasabi: boolean;
}

export interface SushiPlayerView {
  phase: SushiState["phase"];
  roundNo: number;
  turnNo: number;
  initialHandSize: number;
  deckRemaining: number;
  discardCount: number;
  viewerSeatNo: number | null;
  myHand: SushiCard[];
  myPendingPick: SushiPendingPick | null;
  myCanUseChopsticks: boolean;
  seats: SushiPublicSeatView[];
  roundSummaries: SushiRoundSummary[];
  winnerSeatNos: number[];
  phaseEndsAt: number;
  animSeq: number;
  recentAnims: SushiAnimEvent[];
  lastBannerVi: string;
  log: string[];
}

export function buildOfficialSushiDeck(rng: () => number = Math.random): SushiCard[] {
  const deck: SushiCard[] = [];
  let idx = 0;
  for (const [type, count] of SUSHI_DECK_COMPOSITION) {
    for (let i = 0; i < count; i++) {
      deck.push({ id: `sg_${type}_${idx++}`, type });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function appendLog(log: string[], line: string): string[] {
  const next = [...log, line];
  return next.length > 40 ? next.slice(next.length - 40) : next;
}

function pushAnim(
  state: SushiState,
  event: Omit<SushiAnimEvent, "seq">
): void {
  state.animSeq += 1;
  state.recentAnims.push({ ...event, seq: state.animSeq });
  if (state.recentAnims.length > 16) {
    state.recentAnims = state.recentAnims.slice(-16);
  }
}

export function countMakiInTableau(tableau: SushiTableauItem[]): number {
  let sum = 0;
  for (const item of tableau) {
    sum += getMakiIcons(item.type);
  }
  return sum;
}

export function hasUnusedWasabiInTableau(tableau: SushiTableauItem[]): boolean {
  return tableau.some((t) => t.type === "wasabi" && !t.wasabiConsumed);
}

export function hasChopsticksInTableau(tableau: SushiTableauItem[]): boolean {
  return tableau.some((t) => t.type === "chopsticks");
}

function dealRound(
  state: SushiState,
  roundNo: number,
  config: SushiConfig,
  now: number
): void {
  const handSize = getHandSizeForPlayerCount(state.seats.length);
  state.roundNo = roundNo;
  state.turnNo = 1;
  state.initialHandSize = handSize;
  state.phase = "picking";
  state.pendingPicks = {};
  state.phaseEndsAt = now + config.pickSeconds * 1000;

  for (const seat of state.seats) {
    seat.tableau = [];
    seat.hand = state.deck.splice(0, handSize);
  }

  state.lastBannerVi = `Ván ${roundNo}/3 bắt đầu! Chọn 1 món Sushi từ băng chuyền`;
  state.log = appendLog(
    state.log,
    `🍣 Ván ${roundNo}/3: Mỗi người nhận ${handSize} lá bài trên băng chuyền.`
  );
}

function placeCardOnTableau(
  seat: SushiSeatState,
  card: SushiCard,
  turnNo: number
): { wasabiTriggered: boolean } {
  if (isNigiri(card.type)) {
    const unusedWasabi = seat.tableau.find(
      (t) => t.type === "wasabi" && !t.wasabiConsumed
    );
    if (unusedWasabi) {
      unusedWasabi.wasabiConsumed = true;
      unusedWasabi.pairedNigiriType = card.type;
      seat.tableau.push({
        id: card.id,
        type: card.type,
        wasabiBoosted: true,
        turnPlayed: turnNo,
      });
      return { wasabiTriggered: true };
    }
  }

  if (card.type === "pudding") {
    seat.puddingCount += 1;
  }

  seat.tableau.push({
    id: card.id,
    type: card.type,
    turnPlayed: turnNo,
  });
  return { wasabiTriggered: false };
}

export function computeRoundScores(
  seats: SushiSeatState[],
  isFinalRound: boolean
): SushiSeatRoundScore[] {
  // 1. Compute Maki totals & awards
  const makiCounts = seats.map((s) => countMakiInTableau(s.tableau));
  const makiPtsMap = new Map<number, number>();
  for (const s of seats) makiPtsMap.set(s.seatNo, 0);

  const maxMaki = Math.max(0, ...makiCounts);
  if (maxMaki > 0) {
    const firstWinners = seats.filter((_, idx) => makiCounts[idx] === maxMaki);
    const firstEach = Math.floor(6 / firstWinners.length);
    for (const w of firstWinners) {
      makiPtsMap.set(w.seatNo, firstEach);
    }

    // Official Gamewright rule: NO 2nd place points if 2+ players tie for 1st
    if (firstWinners.length === 1) {
      let secondMax = 0;
      for (let i = 0; i < seats.length; i++) {
        if (makiCounts[i] < maxMaki && makiCounts[i] > secondMax) {
          secondMax = makiCounts[i];
        }
      }
      if (secondMax > 0) {
        const secondWinners = seats.filter(
          (_, idx) => makiCounts[idx] === secondMax
        );
        const secondEach = Math.floor(3 / secondWinners.length);
        for (const w of secondWinners) {
          makiPtsMap.set(w.seatNo, secondEach);
        }
      }
    }
  }

  // 2. Compute Pudding final awards (only end of Round 3)
  const puddingDeltaMap = new Map<number, number>();
  for (const s of seats) puddingDeltaMap.set(s.seatNo, 0);

  if (isFinalRound) {
    const counts = seats.map((s) => s.puddingCount);
    const maxPud = Math.max(...counts);
    const minPud = Math.min(...counts);
    if (maxPud !== minPud) {
      const mostWinners = seats.filter((s) => s.puddingCount === maxPud);
      const mostEach = Math.floor(6 / mostWinners.length);
      for (const w of mostWinners) {
        puddingDeltaMap.set(w.seatNo, (puddingDeltaMap.get(w.seatNo) ?? 0) + mostEach);
      }

      // Official 2-player rule: nobody loses points for fewest puddings in 2P!
      if (seats.length >= 3) {
        const leastLosers = seats.filter((s) => s.puddingCount === minPud);
        const leastEach = Math.floor(6 / leastLosers.length);
        for (const l of leastLosers) {
          puddingDeltaMap.set(
            l.seatNo,
            (puddingDeltaMap.get(l.seatNo) ?? 0) - leastEach
          );
        }
      }
    }
  }

  // 3. Per-seat itemized breakdown
  return seats.map((seat, idx) => {
    let tempuraCount = 0;
    let sashimiCount = 0;
    let dumplingCount = 0;
    let nigiriPts = 0;

    for (const item of seat.tableau) {
      if (item.type === "tempura") tempuraCount += 1;
      else if (item.type === "sashimi") sashimiCount += 1;
      else if (item.type === "dumpling") dumplingCount += 1;
      else if (isNigiri(item.type)) {
        const base = getNigiriBasePoints(item.type);
        nigiriPts += item.wasabiBoosted ? base * 3 : base;
      }
    }

    const tempuraPts = Math.floor(tempuraCount / 2) * 5;
    const sashimiPts = Math.floor(sashimiCount / 3) * 10;
    const dumplingPts = getDumplingPoints(dumplingCount);
    const makiPts = makiPtsMap.get(seat.seatNo) ?? 0;
    const roundTotal =
      makiPts + tempuraPts + sashimiPts + dumplingPts + nigiriPts;
    const puddingDelta = puddingDeltaMap.get(seat.seatNo) ?? 0;
    const cumulativeTotal = seat.totalScore + roundTotal + puddingDelta;

    return {
      seatNo: seat.seatNo,
      displayName: seat.displayName,
      makiCount: makiCounts[idx],
      makiPts,
      tempuraCount,
      tempuraPts,
      sashimiCount,
      sashimiPts,
      dumplingCount,
      dumplingPts,
      nigiriPts,
      roundTotal,
      puddingCount: seat.puddingCount,
      puddingDelta,
      cumulativeTotal,
    };
  });
}

function resolveSimultaneousReveal(
  state: SushiState,
  config: SushiConfig,
  now: number
): void {
  const reveals: NonNullable<SushiAnimEvent["reveals"]> = [];
  const logBits: string[] = [];

  for (const seat of state.seats) {
    const pick = state.pendingPicks[seat.seatNo];
    if (!pick || pick.cardIds.length === 0) continue;

    const chosenCards: SushiCard[] = [];
    for (const cid of pick.cardIds) {
      const idx = seat.hand.findIndex((c) => c.id === cid);
      if (idx >= 0) {
        chosenCards.push(seat.hand[idx]);
        seat.hand.splice(idx, 1);
      }
    }

    // Official Chopsticks rule: if playing Wasabi + Nigiri together via Chopsticks,
    // place Wasabi first so the Nigiri lands right on top of it for ×3 points!
    chosenCards.sort((a, b) => {
      if (a.type === "wasabi" && isNigiri(b.type)) return -1;
      if (isNigiri(a.type) && b.type === "wasabi") return 1;
      return 0;
    });

    let wasabiTriggered = false;
    for (const card of chosenCards) {
      const res = placeCardOnTableau(seat, card, state.turnNo);
      if (res.wasabiTriggered) wasabiTriggered = true;
    }

    // Return 1 Chopsticks card from tableau back into remaining hand before passing
    if (pick.useChopsticks) {
      const chopIdx = seat.tableau.findIndex((t) => t.type === "chopsticks");
      if (chopIdx >= 0) {
        const [returned] = seat.tableau.splice(chopIdx, 1);
        seat.hand.push({ id: returned.id, type: "chopsticks" });
      }
    }

    reveals.push({
      seatNo: seat.seatNo,
      cards: chosenCards.map((c) => c.type),
      usedChopsticks: pick.useChopsticks,
      wasabiTriggered,
    });

    const names = chosenCards.map((c) => SUSHI_CARD_META[c.type].shortVi).join(" + ");
    logBits.push(
      `${seat.displayName}: ${pick.useChopsticks ? "🥢 " : ""}${names}${
        wasabiTriggered ? " (×3 Wasabi!)" : ""
      }`
    );
  }

  state.pendingPicks = {};
  state.log = appendLog(
    state.log,
    `Lượt ${state.turnNo}: ${logBits.join(" • ")}`
  );

  // Check if hands are now empty (end of round)
  const handsEmpty = state.seats.every((s) => s.hand.length === 0);

  if (!handsEmpty) {
    // Pass remaining hands clockwise (seat i gives their hand to seat (i + 1) % n)
    const oldHands = state.seats.map((s) => s.hand);
    const n = state.seats.length;
    for (let i = 0; i < n; i++) {
      const fromIdx = (i - 1 + n) % n;
      state.seats[i].hand = oldHands[fromIdx];
    }

    pushAnim(state, {
      kind: "REVEAL_TURN",
      roundNo: state.roundNo,
      turnNo: state.turnNo,
      reveals,
      passedHands: true,
    });

    state.turnNo += 1;
    state.phaseEndsAt = now + config.pickSeconds * 1000;
    const remaining = state.seats[0]?.hand.length ?? 0;
    state.lastBannerVi =
      remaining === 1
        ? `Băng chuyền xoay! Chọn món cuối cùng của Ván ${state.roundNo}/3`
        : `Băng chuyền đã chuyển bài! Chọn món lượt ${state.turnNo}/${state.initialHandSize}`;
    return;
  }

  // Round is over! Emit reveal first, then score the round.
  pushAnim(state, {
    kind: "REVEAL_TURN",
    roundNo: state.roundNo,
    turnNo: state.turnNo,
    reveals,
    passedHands: false,
  });

  const isFinal = state.roundNo >= 3;
  const rows = computeRoundScores(state.seats, isFinal);

  for (const row of rows) {
    const seat = state.seats.find((s) => s.seatNo === row.seatNo);
    if (!seat) continue;
    seat.roundScores.push(row.roundTotal);
    seat.puddingDelta = row.puddingDelta;
    seat.totalScore = row.cumulativeTotal;
    // Count non-pudding cards discarded after round ends
    const discardedNow = seat.tableau.filter((t) => t.type !== "pudding").length;
    state.discardCount += discardedNow;
  }

  const summary: SushiRoundSummary = {
    roundNo: state.roundNo,
    isFinal,
    rows,
  };
  state.roundSummaries.push(summary);

  const topRow = [...rows].sort((a, b) => b.roundTotal - a.roundTotal)[0];

  if (isFinal) {
    // Determine winner(s): highest totalScore, tie-broken by highest puddingCount
    let bestScore = -Infinity;
    let bestPudding = -Infinity;
    for (const s of state.seats) {
      if (
        s.totalScore > bestScore ||
        (s.totalScore === bestScore && s.puddingCount > bestPudding)
      ) {
        bestScore = s.totalScore;
        bestPudding = s.puddingCount;
      }
    }
    state.winnerSeatNos = state.seats
      .filter((s) => s.totalScore === bestScore && s.puddingCount === bestPudding)
      .map((s) => s.seatNo);

    state.phase = "match_over";
    state.phaseEndsAt = 0;
    const winnerNames = state.seats
      .filter((s) => state.winnerSeatNos.includes(s.seatNo))
      .map((s) => s.displayName)
      .join(" & ");
    state.lastBannerVi = `🏆 Đại tiệc kết thúc! Quán quân Sushi: ${winnerNames} (${bestScore} điểm)`;
    state.log = appendLog(
      state.log,
      `🏆 Kết thúc 3 ván + Pudding! Quán quân: ${winnerNames} (${bestScore}đ).`
    );
    pushAnim(state, {
      kind: "MATCH_OVER",
      roundNo: state.roundNo,
      turnNo: state.turnNo,
    });
  } else {
    state.phase = "round_summary";
    state.phaseEndsAt = now + config.summarySeconds * 1000;
    state.lastBannerVi = `✨ Xong Ván ${state.roundNo}/3! ${topRow?.displayName ?? ""} dẫn đầu ván với +${topRow?.roundTotal ?? 0}đ`;
    state.log = appendLog(
      state.log,
      `📊 Xong Ván ${state.roundNo}/3: ${rows
        .map((r) => `${r.displayName} +${r.roundTotal}đ (tổng ${r.cumulativeTotal}đ)`)
        .join(" | ")}`
    );
    pushAnim(state, {
      kind: "ROUND_SCORED",
      roundNo: state.roundNo,
      turnNo: state.turnNo,
    });
  }
}

function scoreCardForBot(
  card: SushiCard,
  seat: SushiSeatState,
  state: SushiState,
  extraTableauTypes: SushiCardType[] = []
): number {
  const turnsLeft = seat.hand.length; // including this turn
  const tableauTypes = [
    ...seat.tableau.map((t) => t.type),
    ...extraTableauTypes,
  ];
  const hasUnusedWasabi =
    hasUnusedWasabiInTableau(seat.tableau) ||
    extraTableauTypes.includes("wasabi");
  const hasChopsticks = hasChopsticksInTableau(seat.tableau);

  switch (card.type) {
    case "squid_nigiri":
      return hasUnusedWasabi ? 9.6 : 3.2;
    case "salmon_nigiri":
      return hasUnusedWasabi ? 6.4 : 2.15;
    case "egg_nigiri":
      return hasUnusedWasabi ? 3.1 : 1.05;
    case "wasabi": {
      if (turnsLeft <= 1) return 0.05;
      if (hasUnusedWasabi) return turnsLeft >= 4 ? 1.8 : 0.4;
      if (turnsLeft >= 5) return 4.9;
      if (turnsLeft >= 3) return 4.1;
      return 2.6;
    }
    case "tempura": {
      const count = tableauTypes.filter((t) => t === "tempura").length;
      if (count % 2 === 1) return 5.35; // completes a 5pt pair right now!
      if (turnsLeft <= 1) return 0.05;
      return turnsLeft >= 3 ? 2.75 : 1.7;
    }
    case "sashimi": {
      const count = tableauTypes.filter((t) => t === "sashimi").length;
      const mod = count % 3;
      if (mod === 2) return 10.4; // completes 10pt set right now!
      if (mod === 1) {
        if (turnsLeft <= 1) return 0.05;
        return turnsLeft >= 3 ? 4.8 : 2.5;
      }
      if (turnsLeft <= 2) return 0.05;
      return turnsLeft >= 5 ? 3.4 : 2.1;
    }
    case "dumpling": {
      const count = tableauTypes.filter((t) => t === "dumpling").length;
      const marginal = getDumplingPoints(count + 1) - getDumplingPoints(count);
      const momentum = count >= 1 && turnsLeft >= 2 ? 0.65 : 0.25;
      return marginal + momentum;
    }
    case "maki3":
    case "maki2":
    case "maki1": {
      const icons = getMakiIcons(card.type);
      const myMaki = countMakiInTableau(seat.tableau);
      const oppMaki = state.seats
        .filter((s) => s.seatNo !== seat.seatNo)
        .map((s) => countMakiInTableau(s.tableau));
      const maxOpp = Math.max(0, ...oppMaki);
      if (myMaki + icons > maxOpp && myMaki <= maxOpp) {
        return 1.7 * icons + 1.1; // overtakes 1st!
      }
      if (myMaki > maxOpp + 3) {
        return 0.45 * icons; // already safely ahead
      }
      return 1.35 * icons + (myMaki === 0 ? 0.4 : 0);
    }
    case "pudding": {
      const oppPud = state.seats
        .filter((s) => s.seatNo !== seat.seatNo)
        .map((s) => s.puddingCount);
      const minOpp = Math.min(...oppPud);
      const maxOpp = Math.max(...oppPud);
      const roundBoost = state.roundNo === 3 ? 1.1 : state.roundNo === 2 ? 0.45 : 0;
      if (state.seats.length >= 3 && seat.puddingCount <= minOpp) {
        return 3.7 + roundBoost; // avoid -6 penalty
      }
      if (seat.puddingCount >= maxOpp && seat.puddingCount <= maxOpp + 1) {
        return 3.4 + roundBoost; // contest +6 bonus
      }
      return 2.45 + roundBoost * 0.5;
    }
    case "chopsticks": {
      if (hasChopsticks) return 0.4;
      if (turnsLeft >= 5) return 3.8;
      if (turnsLeft >= 3) return 2.5;
      return 0.05;
    }
  }
}

function chooseBotPick(seat: SushiSeatState, state: SushiState): SushiPendingPick {
  if (seat.hand.length === 0) {
    return { cardIds: [], useChopsticks: false };
  }

  // Evaluate best single card
  let bestSingle = seat.hand[0];
  let bestSingleScore = -Infinity;
  for (const card of seat.hand) {
    const sc = scoreCardForBot(card, seat, state);
    if (sc > bestSingleScore) {
      bestSingleScore = sc;
      bestSingle = card;
    }
  }

  // Evaluate Chopsticks 2-card combo if available
  const canUseChopsticks =
    hasChopsticksInTableau(seat.tableau) && seat.hand.length >= 2;

  if (canUseChopsticks) {
    let bestPairIds: [string, string] | null = null;
    let bestPairGain = -Infinity;

    for (let i = 0; i < seat.hand.length; i++) {
      for (let j = i + 1; j < seat.hand.length; j++) {
        const a = seat.hand[i];
        const b = seat.hand[j];
        // Don't bother spending chopsticks to pick chopsticks
        if (a.type === "chopsticks" || b.type === "chopsticks") continue;

        // Order Wasabi before Nigiri when evaluating pair synergy
        const first = a.type === "wasabi" && isNigiri(b.type) ? a : b.type === "wasabi" && isNigiri(a.type) ? b : a;
        const second = first === a ? b : a;

        const score1 = scoreCardForBot(first, seat, state);
        const score2 = scoreCardForBot(second, seat, state, [first.type]);
        const pairTotal = score1 + score2;
        if (pairTotal > bestPairGain) {
          bestPairGain = pairTotal;
          bestPairIds = [first.id, second.id];
        }
      }
    }

    // Use chopsticks if 2nd card adds meaningful value, or if only 2 turns left before chopsticks expires!
    const threshold = seat.hand.length <= 3 ? 2.4 : 4.2;
    if (bestPairIds && bestPairGain - bestSingleScore >= threshold) {
      return { cardIds: bestPairIds, useChopsticks: true };
    }
  }

  return { cardIds: [bestSingle.id], useChopsticks: false };
}

function validateAndApplyPick(
  state: SushiState,
  seat: SushiSeatState,
  cardIds: string[],
  useChopsticks: boolean,
  config: SushiConfig,
  now: number
): string | null {
  if (state.phase !== "picking") {
    return "Hiện không phải giai đoạn chọn món.";
  }
  const uniqueIds = Array.from(new Set(cardIds));
  if (useChopsticks) {
    if (!hasChopsticksInTableau(seat.tableau)) {
      return "Bạn chưa có Đũa Thần trên bàn để chọn 2 món.";
    }
    if (seat.hand.length < 2) {
      return "Cần ít nhất 2 lá trên tay để dùng Đũa Thần.";
    }
    if (uniqueIds.length !== 2) {
      return "Dùng Đũa Thần phải chọn đúng 2 lá bài khác nhau.";
    }
  } else {
    if (uniqueIds.length !== 1) {
      return "Hãy chọn đúng 1 lá bài Sushi.";
    }
  }

  for (const cid of uniqueIds) {
    if (!seat.hand.some((c) => c.id === cid)) {
      return "Lá bài đã chọn không nằm trên tay bạn.";
    }
  }

  state.pendingPicks[seat.seatNo] = {
    cardIds: uniqueIds,
    useChopsticks,
  };

  // If every seat has picked, reveal simultaneously right now!
  const allPicked = state.seats.every(
    (s) => Boolean(state.pendingPicks[s.seatNo]?.cardIds.length)
  );
  if (allPicked) {
    resolveSimultaneousReveal(state, config, now);
  }

  return null;
}

export const sushiGoCartridge: GameCartridge<
  SushiConfig,
  SushiState,
  SushiCommand,
  SushiPlayerView
> = {
  cartridgeId: "sushi-go",
  title: "Sushi Go! • Băng Chuyền Sushi",
  subtitle: "Chọn & chuyền bài đồng thời • 2–5 người • 3 Ván Đại Tiệc",
  description:
    "Game chọn bài (Pick & Pass) siêu vui từ Gamewright: cả bàn chọn món đồng thời không phải chờ lượt, kết hợp Tempura, Sashimi, Há Cảo, Maki, Wasabi ×3 Nigiri, Đũa Thần chọn 2 lá và Bánh Pudding quyết định cuối trận!",
  minSeats: 2,
  maxSeats: 5,
  available: true,

  defaultConfig(seatCount: number): SushiConfig {
    void seatCount;
    return {
      pickSeconds: 30,
      summarySeconds: 20,
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 2 || seatCount > 5) {
      return { valid: false, error: "Sushi Go! hỗ trợ từ 2 đến 5 người chơi." };
    }
    const pick = Number(config?.pickSeconds ?? 30);
    const summary = Number(config?.summarySeconds ?? 20);
    if (!Number.isFinite(pick) || pick < 10 || pick > 90) {
      return { valid: false, error: "Thời gian chọn món phải từ 10 đến 90 giây." };
    }
    if (!Number.isFinite(summary) || summary < 5 || summary > 60) {
      return { valid: false, error: "Thời gian xem bảng điểm phải từ 5 đến 60 giây." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }): CartridgeTransitionResult<SushiState> {
    const safeConfig: SushiConfig = {
      pickSeconds: Math.min(90, Math.max(10, Math.round(config?.pickSeconds ?? 30))),
      summarySeconds: Math.min(60, Math.max(5, Math.round(config?.summarySeconds ?? 20))),
    };
    const deck = buildOfficialSushiDeck(rng ?? Math.random);
    const state: SushiState = {
      config: safeConfig,
      phase: "picking",
      roundNo: 1,
      turnNo: 1,
      initialHandSize: getHandSizeForPlayerCount(seats.length),
      deck,
      discardCount: 0,
      seats: seats.map((s) => ({
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        isBot: s.actorId.startsWith("bot:"),
        connected: s.connected ?? true,
        hand: [],
        tableau: [],
        puddingCount: 0,
        roundScores: [],
        puddingDelta: 0,
        totalScore: 0,
      })),
      pendingPicks: {},
      roundSummaries: [],
      winnerSeatNos: [],
      phaseEndsAt: nowMs + safeConfig.pickSeconds * 1000,
      animSeq: 0,
      recentAnims: [],
      lastBannerVi: "",
      log: [],
    };
    dealRound(state, 1, safeConfig, nowMs);
    const events: MatchEventRecord[] = [
      {
        eventType: "SUSHI_ROUND_START",
        message: state.lastBannerVi,
        visibleToSeatNos: "all",
      },
    ];
    return {
      state,
      events,
      phaseDeadlineMs: state.phaseEndsAt || null,
    };
  },

  reduce({ state, command, actorSeatNo, nowMs }): CartridgeTransitionResult<SushiState> {
    if (state.phase === "match_over") {
      throw new Error("Trận đấu đã kết thúc.");
    }

    const next: SushiState = structuredClone(state);
    const config = next.config;
    const seat = next.seats.find((s) => s.seatNo === actorSeatNo);
    if (!seat) {
      throw new Error("Bạn không ngồi trong bàn chơi này.");
    }

    const events: MatchEventRecord[] = [];

    if (command.type === "PICK_CARDS") {
      const err = validateAndApplyPick(
        next,
        seat,
        command.cardIds ?? [],
        Boolean(command.useChopsticks),
        config,
        nowMs
      );
      if (err) throw new Error(err);
      events.push({
        eventType: "SUSHI_PICK",
        message: `${seat.displayName} đã chọn món Sushi.`,
        visibleToSeatNos: "all",
      });
      return {
        state: next,
        events,
        phaseDeadlineMs: next.phaseEndsAt > 0 ? next.phaseEndsAt : null,
      };
    }

    if (command.type === "CANCEL_PICK") {
      if (next.phase !== "picking") {
        throw new Error("Không thể hủy chọn lúc này.");
      }
      delete next.pendingPicks[seat.seatNo];
      return {
        state: next,
        events,
        phaseDeadlineMs: next.phaseEndsAt || null,
      };
    }

    if (command.type === "START_NEXT_ROUND") {
      if (next.phase !== "round_summary") {
        throw new Error("Chưa đến lúc sang ván mới.");
      }
      if (next.roundNo >= 3) {
        throw new Error("Đã hoàn thành cả 3 ván.");
      }
      dealRound(next, next.roundNo + 1, config, nowMs);
      events.push({
        eventType: "SUSHI_ROUND_START",
        message: next.lastBannerVi,
        visibleToSeatNos: "all",
      });
      return {
        state: next,
        events,
        phaseDeadlineMs: next.phaseEndsAt || null,
      };
    }

    throw new Error("Lệnh không hợp lệ.");
  },

  onPhaseTimeout({ state, nowMs }): CartridgeTransitionResult<SushiState> {
    if (state.phase === "match_over") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    const next: SushiState = structuredClone(state);
    const config = next.config;

    if (next.phase === "picking") {
      for (const seat of next.seats) {
        if (!next.pendingPicks[seat.seatNo]) {
          next.pendingPicks[seat.seatNo] = chooseBotPick(seat, next);
        }
      }
      resolveSimultaneousReveal(next, config, nowMs);
      return {
        state: next,
        events: [
          {
            eventType: "SUSHI_TIMEOUT_REVEAL",
            message: next.lastBannerVi,
            visibleToSeatNos: "all",
          },
        ],
        phaseDeadlineMs: next.phaseEndsAt > 0 ? next.phaseEndsAt : null,
      };
    }

    if (next.phase === "round_summary" && next.roundNo < 3) {
      dealRound(next, next.roundNo + 1, config, nowMs);
      return {
        state: next,
        events: [
          {
            eventType: "SUSHI_ROUND_START",
            message: next.lastBannerVi,
            visibleToSeatNos: "all",
          },
        ],
        phaseDeadlineMs: next.phaseEndsAt || null,
      };
    }

    return {
      state: next,
      events: [],
      phaseDeadlineMs: next.phaseEndsAt || null,
    };
  },

  autoActBots({ current, botSeatNos, nowMs }): CartridgeTransitionResult<SushiState> {
    if (current.state.phase === "match_over" || botSeatNos.length === 0) {
      return current;
    }
    const botSet = new Set(botSeatNos);
    const next: SushiState = structuredClone(current.state);
    const config = next.config;
    const events = [...current.events];
    let changed = false;

    for (const seat of next.seats) {
      if (botSet.has(seat.seatNo) && !seat.isBot) {
        seat.isBot = true;
      }
    }

    if (next.phase === "picking") {
      for (const seat of next.seats) {
        if (
          botSet.has(seat.seatNo) &&
          !next.pendingPicks[seat.seatNo] &&
          seat.hand.length > 0
        ) {
          next.pendingPicks[seat.seatNo] = chooseBotPick(seat, next);
          changed = true;
        }
      }

      const allPicked = next.seats.every(
        (s) => Boolean(next.pendingPicks[s.seatNo]?.cardIds.length)
      );
      if (allPicked) {
        resolveSimultaneousReveal(next, config, nowMs);
        events.push({
          eventType: "SUSHI_REVEAL",
          message: next.lastBannerVi,
          visibleToSeatNos: "all",
        });
        changed = true;
      }
    } else if (next.phase === "round_summary") {
      const hasHuman = next.seats.some((s) => !botSet.has(s.seatNo));
      if (!hasHuman && next.roundNo < 3) {
        dealRound(next, next.roundNo + 1, config, nowMs);
        events.push({
          eventType: "SUSHI_ROUND_START",
          message: next.lastBannerVi,
          visibleToSeatNos: "all",
        });
        changed = true;
      }
    }

    if (!changed) return current;
    return {
      state: next,
      events,
      phaseDeadlineMs: next.phase === "match_over" ? null : next.phaseEndsAt || null,
    };
  },

  projectView({ state, viewerSeatNo }): SushiPlayerView {
    const viewerSeat =
      viewerSeatNo !== null
        ? state.seats.find((s) => s.seatNo === viewerSeatNo) ?? null
        : null;

    return {
      phase: state.phase,
      roundNo: state.roundNo,
      turnNo: state.turnNo,
      initialHandSize: state.initialHandSize,
      deckRemaining: state.deck.length,
      discardCount: state.discardCount,
      viewerSeatNo,
      myHand: viewerSeat ? viewerSeat.hand.map((c) => ({ ...c })) : [],
      myPendingPick:
        viewerSeat && state.pendingPicks[viewerSeat.seatNo]
          ? {
              cardIds: [...state.pendingPicks[viewerSeat.seatNo].cardIds],
              useChopsticks: state.pendingPicks[viewerSeat.seatNo].useChopsticks,
            }
          : null,
      myCanUseChopsticks: Boolean(
        viewerSeat &&
          state.phase === "picking" &&
          viewerSeat.hand.length >= 2 &&
          hasChopsticksInTableau(viewerSeat.tableau)
      ),
      seats: state.seats.map((s) => ({
        seatNo: s.seatNo,
        displayName: s.displayName,
        isBot: s.isBot,
        connected: s.connected,
        handCount: s.hand.length,
        tableau: s.tableau.map((t) => ({ ...t })),
        puddingCount: s.puddingCount,
        makiCount: countMakiInTableau(s.tableau),
        roundScores: [...s.roundScores],
        puddingDelta: s.puddingDelta,
        totalScore: s.totalScore,
        hasPicked: Boolean(state.pendingPicks[s.seatNo]?.cardIds.length),
        hasChopsticks: hasChopsticksInTableau(s.tableau),
        hasUnusedWasabi: hasUnusedWasabiInTableau(s.tableau),
      })),
      roundSummaries: state.roundSummaries,
      winnerSeatNos: [...state.winnerSeatNos],
      phaseEndsAt: state.phaseEndsAt,
      animSeq: state.animSeq,
      recentAnims: state.recentAnims,
      lastBannerVi: state.lastBannerVi,
      log: state.log,
    };
  },

  resolveChannels({ state, viewerSeatNo }): ChannelPermission[] {
    void state;
    return [
      {
        channelId: "table",
        label: "Bàn Băng Chuyền",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state: SushiState): boolean {
    return state.phase === "match_over";
  },

  getWinningFaction(state: SushiState): string | null {
    if (state.phase !== "match_over" || state.winnerSeatNos.length === 0) {
      return null;
    }
    return state.seats
      .filter((s) => state.winnerSeatNos.includes(s.seatNo))
      .map((s) => s.displayName)
      .join(" & ");
  },
};
