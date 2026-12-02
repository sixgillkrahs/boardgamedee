import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import {
  getCityName,
  TTR_COLOR_LABEL_VI,
  TTR_DESTINATION_TICKETS,
  TTR_PLAYER_COLORS,
  TTR_ROUTE_MAP,
  TTR_ROUTE_POINTS,
  TTR_ROUTES,
  TTR_TICKET_MAP,
  TTR_TRAIN_COLORS,
  type TtrCardColor,
  type TtrPlayerColor,
  type TtrRouteDef,
  type TtrTicketDef,
  type TtrTrainColor,
} from "./map-data";

export * from "./map-data";

export type TtrPhase =
  | "initial_tickets"
  | "playing"
  | "choosing_tickets"
  | "match_over";

export interface TtrConfig {
  /** Official default: 45 trains per player (optional quick mode: 30 trains) */
  startingTrains: 45 | 30;
  timers?: {
    turnSeconds: number;
  };
}

export interface TtrEndGameBreakdown {
  routePoints: number;
  completedTickets: TtrTicketDef[];
  failedTickets: TtrTicketDef[];
  ticketDelta: number;
  longestPathLength: number;
  longestPathBonus: number;
  finalScore: number;
}

export interface TtrPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  connected: boolean;
  playerColor: TtrPlayerColor;
  score: number;
  trainsLeft: number;
  hand: TtrCardColor[];
  tickets: TtrTicketDef[];
  pendingTickets: TtrTicketDef[];
  initialTicketsDone: boolean;
  endGameBreakdown: TtrEndGameBreakdown | null;
}

export type TtrAnimKind =
  | "DRAW_CARD"
  | "LOCO_FLUSH"
  | "CLAIM_ROUTE"
  | "DRAW_TICKETS"
  | "KEEP_TICKETS"
  | "FINAL_ROUND"
  | "MATCH_OVER";

export interface TtrAnimRecord {
  id: number;
  kind: TtrAnimKind;
  actorSeatNo: number;
  actorName: string;
  cardColor?: TtrCardColor;
  fromSlot?: number | "deck";
  routeId?: string;
  playerColor?: TtrPlayerColor;
  points?: number;
  count?: number;
  labelVi: string;
}

export interface TtrState {
  config: TtrConfig;
  phase: TtrPhase;
  turnNo: number;
  activeSeatNo: number;
  /** Number of train cards drawn so far during the current turn (0 or 1) */
  turnDrawsTaken: number;
  /** Once any player hits <= 2 trains, counts down remaining turns (starts at seats.length) */
  finalRoundRemainingTurns: number | null;
  triggeredFinalRoundBySeatNo: number | null;
  seats: TtrPlayerState[];
  /** routeId -> owner seatNo */
  claimedRoutes: Record<string, number>;
  trainDeck: TtrCardColor[];
  trainDiscard: TtrCardColor[];
  /** Up to 5 face-up train cards (null slot only when deck+discard completely exhausted) */
  faceUpCards: (TtrCardColor | null)[];
  ticketDeck: TtrTicketDef[];
  longestPathSeatNos: number[];
  longestPathLength: number;
  winnerSeatNos: number[];
  winReasonVi: string | null;
  animSeq: number;
  lastAnim: TtrAnimRecord | null;
  recentAnims: TtrAnimRecord[];
  rngSeed: number;
}

export type TtrCommand =
  | { type: "KEEP_TICKETS"; ticketIds: string[] }
  | { type: "DRAW_TRAIN_CARD"; source: "deck" | number }
  | { type: "CLAIM_ROUTE"; routeId: string; payColor?: TtrTrainColor }
  | { type: "DRAW_TICKETS" };

export interface TtrPublicSeatView {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  connected: boolean;
  playerColor: TtrPlayerColor;
  score: number;
  trainsLeft: number;
  handCount: number;
  ticketCount: number;
  initialTicketsDone: boolean;
  /** Revealed only at match_over */
  revealedTickets: Array<TtrTicketDef & { completed: boolean }> | null;
  endGameBreakdown: TtrEndGameBreakdown | null;
}

export interface TtrPlayerView {
  config: TtrConfig;
  phase: TtrPhase;
  turnNo: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  turnDrawsTaken: number;
  finalRoundRemainingTurns: number | null;
  triggeredFinalRoundBySeatNo: number | null;
  seats: TtrPublicSeatView[];
  claimedRoutes: Record<string, number>;
  trainDeckCount: number;
  trainDiscardCount: number;
  faceUpCards: (TtrCardColor | null)[];
  ticketDeckCount: number;
  myHand: TtrCardColor[];
  myTickets: Array<TtrTicketDef & { completed: boolean }>;
  myPendingTickets: TtrTicketDef[];
  myMinKeepTickets: number;
  longestPathSeatNos: number[];
  longestPathLength: number;
  winnerSeatNos: number[];
  winReasonVi: string | null;
  lastAnim: TtrAnimRecord | null;
  recentAnims: TtrAnimRecord[];
}

function nextSeeded(seed: number): { value: number; nextSeed: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, nextSeed: next || 1 };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Builds the official 110-card Ticket to Ride train deck (12 × 8 colors + 14 Locomotives). */
export function buildTrainCarDeck(): TtrCardColor[] {
  const deck: TtrCardColor[] = [];
  for (const c of TTR_TRAIN_COLORS) {
    for (let i = 0; i < 12; i++) deck.push(c);
  }
  for (let i = 0; i < 14; i++) deck.push("wild");
  return deck;
}

function cloneState(state: TtrState): TtrState {
  return {
    ...state,
    seats: state.seats.map((s) => ({
      ...s,
      hand: [...s.hand],
      tickets: [...s.tickets],
      pendingTickets: [...s.pendingTickets],
      endGameBreakdown: s.endGameBreakdown
        ? {
            ...s.endGameBreakdown,
            completedTickets: [...s.endGameBreakdown.completedTickets],
            failedTickets: [...s.endGameBreakdown.failedTickets],
          }
        : null,
    })),
    claimedRoutes: { ...state.claimedRoutes },
    trainDeck: [...state.trainDeck],
    trainDiscard: [...state.trainDiscard],
    faceUpCards: [...state.faceUpCards],
    ticketDeck: [...state.ticketDeck],
    longestPathSeatNos: [...state.longestPathSeatNos],
    winnerSeatNos: [...state.winnerSeatNos],
    recentAnims: [...state.recentAnims],
  };
}

function getSeat(seats: TtrPlayerState[], seatNo: number): TtrPlayerState {
  return seats.find((s) => s.seatNo === seatNo) ?? seats[0];
}

function getNextSeatNo(seats: TtrPlayerState[], currentSeatNo: number): number {
  const idx = seats.findIndex((s) => s.seatNo === currentSeatNo);
  if (idx < 0) return seats[0].seatNo;
  return seats[(idx + 1) % seats.length].seatNo;
}

function recordAnim(
  state: TtrState,
  anim: Omit<TtrAnimRecord, "id" | "actorName"> & { actorName?: string }
): void {
  state.animSeq += 1;
  const actorName =
    anim.actorName ??
    state.seats.find((s) => s.seatNo === anim.actorSeatNo)?.displayName ??
    `Ghế #${anim.actorSeatNo}`;
  const entry: TtrAnimRecord = {
    id: state.animSeq,
    ...anim,
    actorName,
  };
  state.lastAnim = entry;
  state.recentAnims = [...state.recentAnims, entry].slice(-30);
}

function drawOneTrainCard(state: TtrState): TtrCardColor | null {
  if (state.trainDeck.length === 0) {
    if (state.trainDiscard.length === 0) return null;
    const rng = () => {
      const r = nextSeeded(state.rngSeed);
      state.rngSeed = r.nextSeed;
      return r.value;
    };
    state.trainDeck = shuffleWithRng(state.trainDiscard, rng);
    state.trainDiscard = [];
  }
  return state.trainDeck.pop() ?? null;
}

/**
 * Refills empty face-up slots and enforces the official 3-Locomotive Flush rule:
 * if 3 or more face-up cards are Locomotives ("wild"), discard all 5 and deal 5 fresh cards.
 */
function refillFaceUpCards(
  state: TtrState,
  events: MatchEventRecord[],
  triggerSeatNo: number
): void {
  for (let i = 0; i < 5; i++) {
    if (state.faceUpCards[i] === null) {
      state.faceUpCards[i] = drawOneTrainCard(state);
    }
  }

  let safety = 0;
  while (safety < 6) {
    const wildCount = state.faceUpCards.filter((c) => c === "wild").length;
    if (wildCount < 3) break;

    // Safeguard: only flush if at least 3 non-wild cards exist across faceUp + deck + discard
    const allPool = [
      ...state.faceUpCards.filter((c): c is TtrCardColor => c !== null),
      ...state.trainDeck,
      ...state.trainDiscard,
    ];
    const nonWildTotal = allPool.filter((c) => c !== "wild").length;
    if (nonWildTotal < 3) break;

    safety += 1;
    for (let i = 0; i < 5; i++) {
      const c = state.faceUpCards[i];
      if (c) state.trainDiscard.push(c);
      state.faceUpCards[i] = null;
    }
    for (let i = 0; i < 5; i++) {
      state.faceUpCards[i] = drawOneTrainCard(state);
    }
    recordAnim(state, {
      kind: "LOCO_FLUSH",
      actorSeatNo: triggerSeatNo,
      labelVi: "3 Đầu Máy lộ mặt — Thay mới 5 thẻ toa tàu!",
    });
    events.push({
      eventType: "TTR_LOCO_FLUSH",
      message: "Có từ 3 thẻ Đầu Máy ngửa trên bàn — tự động thay mới 5 thẻ toa tàu!",
      visibleToSeatNos: "all",
    });
  }
}

/** Checks via BFS whether `seatNo` has connected `fromCity` and `toCity` using their claimed routes. */
export function isTicketCompleted(
  claimedRoutes: Record<string, number>,
  seatNo: number,
  fromCity: string,
  toCity: string
): boolean {
  if (fromCity === toCity) return true;
  const adj = new Map<string, string[]>();
  for (const [routeId, owner] of Object.entries(claimedRoutes)) {
    if (owner !== seatNo) continue;
    const r = TTR_ROUTE_MAP.get(routeId);
    if (!r) continue;
    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from)!.push(r.to);
    adj.get(r.to)!.push(r.from);
  }

  const visited = new Set<string>([fromCity]);
  const queue: string[] = [fromCity];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const neighbors = adj.get(cur);
    if (!neighbors) continue;
    for (const next of neighbors) {
      if (next === toCity) return true;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

/**
 * Exact official Longest Continuous Path (longest simple edge-trail in train-car length)
 * for a player's claimed routes using backtracking DFS over edges.
 */
export function computeLongestContinuousPath(
  claimedRoutes: Record<string, number>,
  seatNo: number
): number {
  const playerRoutes: TtrRouteDef[] = [];
  for (const [routeId, owner] of Object.entries(claimedRoutes)) {
    if (owner !== seatNo) continue;
    const r = TTR_ROUTE_MAP.get(routeId);
    if (r) playerRoutes.push(r);
  }
  if (playerRoutes.length === 0) return 0;

  const adj = new Map<string, Array<{ to: string; length: number; edgeIdx: number }>>();
  playerRoutes.forEach((r, edgeIdx) => {
    if (!adj.has(r.from)) adj.set(r.from, []);
    if (!adj.has(r.to)) adj.set(r.to, []);
    adj.get(r.from)!.push({ to: r.to, length: r.length, edgeIdx });
    adj.get(r.to)!.push({ to: r.from, length: r.length, edgeIdx });
  });

  const used = new Uint8Array(playerRoutes.length);
  let best = 0;

  const dfs = (city: string, acc: number) => {
    if (acc > best) best = acc;
    const edges = adj.get(city);
    if (!edges) return;
    for (const e of edges) {
      if (used[e.edgeIdx]) continue;
      used[e.edgeIdx] = 1;
      dfs(e.to, acc + e.length);
      used[e.edgeIdx] = 0;
    }
  };

  for (const city of adj.keys()) {
    dfs(city, 0);
  }
  return best;
}

/** Returns all legal single-color options a player can use to claim `route` (or empty if impossible). */
export function getValidRoutePayColors(
  seat: TtrPlayerState,
  route: TtrRouteDef,
  claimedRoutes: Record<string, number>,
  totalSeats: number
): TtrTrainColor[] {
  if (claimedRoutes[route.id] !== undefined) return [];
  if (seat.trainsLeft < route.length) return [];

  // Double-route restriction check
  if (route.doubleGroup) {
    const twin = TTR_ROUTES.find(
      (r) => r.doubleGroup === route.doubleGroup && r.id !== route.id
    );
    if (twin && claimedRoutes[twin.id] !== undefined) {
      // 2-3 players: entire double-route closes once 1 track is claimed!
      if (totalSeats <= 3) return [];
      // 4-5 players: same player cannot claim both parallel tracks!
      if (claimedRoutes[twin.id] === seat.seatNo) return [];
    }
  }

  const counts = new Map<TtrCardColor, number>();
  for (const c of seat.hand) {
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const wilds = counts.get("wild") ?? 0;

  const candidates: readonly TtrTrainColor[] =
    route.color === "gray" ? TTR_TRAIN_COLORS : [route.color];

  const legal: TtrTrainColor[] = [];
  for (const color of candidates) {
    const colorCnt = counts.get(color) ?? 0;
    if (colorCnt + wilds >= route.length) {
      legal.push(color);
    }
  }
  // Sort so colors requiring the FEWEST wilds appear first!
  legal.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  return legal;
}

export function canClaimRouteFromHand(
  hand: TtrCardColor[],
  trainsLeft: number,
  seatNo: number,
  route: TtrRouteDef,
  claimedRoutes: Record<string, number>,
  totalSeats: number
): TtrTrainColor[] {
  return getValidRoutePayColors(
    {
      seatNo,
      actorId: "",
      displayName: "",
      connected: true,
      playerColor: "red",
      score: 0,
      trainsLeft,
      hand,
      tickets: [],
      pendingTickets: [],
      initialTicketsDone: true,
      endGameBreakdown: null,
    },
    route,
    claimedRoutes,
    totalSeats
  );
}

function getTurnDeadline(config: TtrConfig, nowMs: number): number {
  const secs = Math.max(20, Math.min(180, config.timers?.turnSeconds ?? 60));
  return nowMs + secs * 1000;
}

function finishMatchAndScore(
  state: TtrState,
  events: MatchEventRecord[]
): void {
  // 1. Compute Longest Continuous Path across all players
  const pathLengths = new Map<number, number>();
  let maxPath = 0;
  for (const s of state.seats) {
    const len = computeLongestContinuousPath(state.claimedRoutes, s.seatNo);
    pathLengths.set(s.seatNo, len);
    if (len > maxPath) maxPath = len;
  }

  const longestHolders =
    maxPath > 0
      ? state.seats
          .filter((s) => pathLengths.get(s.seatNo) === maxPath)
          .map((s) => s.seatNo)
      : [];
  state.longestPathLength = maxPath;
  state.longestPathSeatNos = longestHolders;

  // 2. Score Destination Tickets (+pts if connected, -pts if incomplete) & Longest Path (+10)
  for (const seat of state.seats) {
    const routePoints = seat.score;
    const completed: TtrTicketDef[] = [];
    const failed: TtrTicketDef[] = [];
    let ticketDelta = 0;
    for (const t of seat.tickets) {
      if (isTicketCompleted(state.claimedRoutes, seat.seatNo, t.from, t.to)) {
        completed.push(t);
        ticketDelta += t.points;
      } else {
        failed.push(t);
        ticketDelta -= t.points;
      }
    }
    const longestBonus = longestHolders.includes(seat.seatNo) ? 10 : 0;
    const finalScore = routePoints + ticketDelta + longestBonus;
    seat.score = finalScore;
    seat.endGameBreakdown = {
      routePoints,
      completedTickets: completed,
      failedTickets: failed,
      ticketDelta,
      longestPathLength: pathLengths.get(seat.seatNo) ?? 0,
      longestPathBonus: longestBonus,
      finalScore,
    };
  }

  // 3. Official tie-breakers: Highest score -> Most completed tickets -> Longest Path holder -> Shared win
  const maxScore = Math.max(...state.seats.map((s) => s.score));
  let candidates = state.seats.filter((s) => s.score === maxScore);
  if (candidates.length > 1) {
    const maxCompleted = Math.max(
      ...candidates.map((s) => s.endGameBreakdown?.completedTickets.length ?? 0)
    );
    candidates = candidates.filter(
      (s) =>
        (s.endGameBreakdown?.completedTickets.length ?? 0) === maxCompleted
    );
  }
  if (candidates.length > 1) {
    const withLongest = candidates.filter((s) =>
      longestHolders.includes(s.seatNo)
    );
    if (withLongest.length > 0) candidates = withLongest;
  }

  state.phase = "match_over";
  state.winnerSeatNos = candidates.map((s) => s.seatNo);
  const names = candidates.map((s) => s.displayName).join(" & ");
  state.winReasonVi =
    candidates.length > 1
      ? `Đồng vô địch: ${names} (${maxScore} điểm)!`
      : `${names} giành chiến thắng Ticket to Ride với ${maxScore} điểm!`;

  recordAnim(state, {
    kind: "MATCH_OVER",
    actorSeatNo: candidates[0].seatNo,
    points: maxScore,
    labelVi: state.winReasonVi,
  });
  events.push({
    eventType: "TTR_MATCH_OVER",
    message: state.winReasonVi,
    visibleToSeatNos: "all",
  });
}

function advanceTurn(
  state: TtrState,
  justActedSeatNo: number,
  events: MatchEventRecord[]
): void {
  state.turnNo += 1;
  state.turnDrawsTaken = 0;
  state.phase = "playing";

  const actor = getSeat(state.seats, justActedSeatNo);

  if (state.finalRoundRemainingTurns !== null) {
    state.finalRoundRemainingTurns -= 1;
    if (state.finalRoundRemainingTurns <= 0) {
      finishMatchAndScore(state, events);
      return;
    }
  } else if (actor.trainsLeft <= 2) {
    // Official rule: every player (including triggering player!) gets 1 final turn
    state.finalRoundRemainingTurns = state.seats.length;
    state.triggeredFinalRoundBySeatNo = actor.seatNo;
    recordAnim(state, {
      kind: "FINAL_ROUND",
      actorSeatNo: actor.seatNo,
      labelVi: `${actor.displayName} chỉ còn ${actor.trainsLeft} toa tàu — VÒNG CUỐI CÙNG!`,
    });
    events.push({
      eventType: "TTR_FINAL_ROUND",
      message: `${actor.displayName} chỉ còn ${actor.trainsLeft} toa tàu! Mỗi người chơi còn đúng 1 lượt cuối cùng.`,
      visibleToSeatNos: "all",
    });
  }

  state.activeSeatNo = getNextSeatNo(state.seats, justActedSeatNo);
}

// --- SMART BOT AI (Dijkstra Ticket Pathing + Route Value) ---

function findShortestRouteSetForTicket(
  state: TtrState,
  seatNo: number,
  fromCity: string,
  toCity: string
): TtrRouteDef[] {
  const dist = new Map<string, number>();
  const prev = new Map<string, { city: string; route: TtrRouteDef }>();
  const visited = new Set<string>();
  dist.set(fromCity, 0);

  while (true) {
    let bestCity: string | null = null;
    let bestD = Infinity;
    for (const [c, d] of dist.entries()) {
      if (!visited.has(c) && d < bestD) {
        bestD = d;
        bestCity = c;
      }
    }
    if (!bestCity || bestCity === toCity) break;
    visited.add(bestCity);

    for (const r of TTR_ROUTES) {
      if (r.from !== bestCity && r.to !== bestCity) continue;
      const other = r.from === bestCity ? r.to : r.from;
      if (visited.has(other)) continue;

      const owner = state.claimedRoutes[r.id];
      let weight: number;
      if (owner === seatNo) {
        weight = 0;
      } else if (owner !== undefined) {
        continue; // blocked by opponent
      } else {
        // Check double-route block for 2-3p
        if (r.doubleGroup && state.seats.length <= 3) {
          const twin = TTR_ROUTES.find(
            (x) => x.doubleGroup === r.doubleGroup && x.id !== r.id
          );
          if (twin && state.claimedRoutes[twin.id] !== undefined) continue;
        }
        weight = r.length + 0.1;
      }

      const nd = bestD + weight;
      if (nd < (dist.get(other) ?? Infinity)) {
        dist.set(other, nd);
        prev.set(other, { city: bestCity, route: r });
      }
    }
  }

  if (!prev.has(toCity)) return [];
  const needed: TtrRouteDef[] = [];
  let cur = toCity;
  while (cur !== fromCity) {
    const step = prev.get(cur);
    if (!step) break;
    if (state.claimedRoutes[step.route.id] === undefined) {
      needed.push(step.route);
    }
    cur = step.city;
  }
  return needed;
}

function chooseBotTickets(
  pending: TtrTicketDef[],
  minKeep: number
): string[] {
  // Prefer compact / lower-risk tickets to avoid negative end-game swings
  const sorted = [...pending].sort((a, b) => a.points - b.points);
  return sorted.slice(0, Math.max(minKeep, 1)).map((t) => t.id);
}

export function chooseBotCommand(
  state: TtrState,
  seatNo: number
): TtrCommand {
  const seat = getSeat(state.seats, seatNo);

  if (state.phase === "initial_tickets") {
    return {
      type: "KEEP_TICKETS",
      ticketIds: chooseBotTickets(seat.pendingTickets, 2),
    };
  }
  if (state.phase === "choosing_tickets") {
    return {
      type: "KEEP_TICKETS",
      ticketIds: chooseBotTickets(seat.pendingTickets, 1),
    };
  }

  // If already drew 1 card this turn, must draw 2nd card (non-wild face-up or deck)
  if (state.turnDrawsTaken === 1) {
    const handCounts = new Map<TtrCardColor, number>();
    for (const c of seat.hand) {
      handCounts.set(c, (handCounts.get(c) ?? 0) + 1);
    }
    let bestSlot = -1;
    let bestWeight = -1;
    for (let i = 0; i < 5; i++) {
      const c = state.faceUpCards[i];
      if (!c || c === "wild") continue;
      const w = (handCounts.get(c) ?? 0) + 1;
      if (w > bestWeight) {
        bestWeight = w;
        bestSlot = i;
      }
    }
    if (bestSlot >= 0) return { type: "DRAW_TRAIN_CARD", source: bestSlot };
    return { type: "DRAW_TRAIN_CARD", source: "deck" };
  }

  // Collect desired unclaimed routes along active incomplete tickets
  const neededRouteIds = new Set<string>();
  const neededColors = new Set<TtrTrainColor>();
  let incompleteCount = 0;

  for (const t of seat.tickets) {
    if (isTicketCompleted(state.claimedRoutes, seatNo, t.from, t.to)) continue;
    incompleteCount += 1;
    const pathRoutes = findShortestRouteSetForTicket(
      state,
      seatNo,
      t.from,
      t.to
    );
    for (const r of pathRoutes) {
      neededRouteIds.add(r.id);
      if (r.color !== "gray") neededColors.add(r.color);
    }
  }

  // 1. Try to claim the best affordable route (heavily prioritizing ticket routes & long routes)
  let bestClaim: { routeId: string; payColor: TtrTrainColor; score: number } | null =
    null;

  for (const r of TTR_ROUTES) {
    const payColors = getValidRoutePayColors(
      seat,
      r,
      state.claimedRoutes,
      state.seats.length
    );
    if (payColors.length === 0) continue;
    const isTicketRoute = neededRouteIds.has(r.id);
    // Avoid wasting trains on tiny non-ticket routes early if we have incomplete tickets
    if (
      !isTicketRoute &&
      incompleteCount > 0 &&
      r.length <= 2 &&
      seat.trainsLeft > 8 &&
      seat.hand.length < 11
    ) {
      continue;
    }

    const score =
      (isTicketRoute ? 55 : 0) +
      (TTR_ROUTE_POINTS[r.length] ?? r.length) * 3 +
      (seat.trainsLeft <= 8 ? r.length * 4 : 0);

    if (!bestClaim || score > bestClaim.score) {
      bestClaim = { routeId: r.id, payColor: payColors[0], score };
    }
  }

  if (bestClaim && (bestClaim.score >= 40 || seat.hand.length >= 10 || seat.trainsLeft <= 6)) {
    return {
      type: "CLAIM_ROUTE",
      routeId: bestClaim.routeId,
      payColor: bestClaim.payColor,
    };
  }

  // 2. If all current tickets are complete and we still have plenty of trains, draw new tickets!
  if (
    incompleteCount === 0 &&
    seat.trainsLeft >= 16 &&
    state.ticketDeck.length >= 3 &&
    seat.tickets.length < 5
  ) {
    return { type: "DRAW_TICKETS" };
  }

  // 3. Draw Train Cards: prefer needed colors, or face-up Locomotive if low on wilds
  const hasDeckOrFaceUp =
    state.trainDeck.length > 0 ||
    state.trainDiscard.length > 0 ||
    state.faceUpCards.some((c) => c !== null);

  if (hasDeckOrFaceUp) {
    // Prefer matching needed colors
    for (let i = 0; i < 5; i++) {
      const c = state.faceUpCards[i];
      if (c && c !== "wild" && neededColors.has(c)) {
        return { type: "DRAW_TRAIN_CARD", source: i };
      }
    }
    // Or grab a face-up Locomotive occasionally
    const wildSlot = state.faceUpCards.findIndex((c) => c === "wild");
    if (wildSlot >= 0 && seat.hand.filter((c) => c === "wild").length < 2) {
      return { type: "DRAW_TRAIN_CARD", source: wildSlot };
    }
    // Otherwise pick most-held face-up color or deck
    const handCounts = new Map<TtrCardColor, number>();
    for (const c of seat.hand) {
      handCounts.set(c, (handCounts.get(c) ?? 0) + 1);
    }
    let bestSlot = -1;
    let bestCnt = 0;
    for (let i = 0; i < 5; i++) {
      const c = state.faceUpCards[i];
      if (!c || c === "wild") continue;
      const cnt = handCounts.get(c) ?? 0;
      if (cnt > bestCnt) {
        bestCnt = cnt;
        bestSlot = i;
      }
    }
    if (bestSlot >= 0) return { type: "DRAW_TRAIN_CARD", source: bestSlot };
    if (state.trainDeck.length > 0 || state.trainDiscard.length > 0) {
      return { type: "DRAW_TRAIN_CARD", source: "deck" };
    }
    const anySlot = state.faceUpCards.findIndex((c) => c !== null);
    if (anySlot >= 0) return { type: "DRAW_TRAIN_CARD", source: anySlot };
  }

  // Fallback: claim any legal route if deck completely exhausted
  if (bestClaim) {
    return {
      type: "CLAIM_ROUTE",
      routeId: bestClaim.routeId,
      payColor: bestClaim.payColor,
    };
  }
  for (const r of TTR_ROUTES) {
    const payColors = getValidRoutePayColors(
      seat,
      r,
      state.claimedRoutes,
      state.seats.length
    );
    if (payColors.length > 0) {
      return {
        type: "CLAIM_ROUTE",
        routeId: r.id,
        payColor: payColors[0],
      };
    }
  }

  return { type: "DRAW_TRAIN_CARD", source: "deck" };
}

export const ticketToRideCartridge: GameCartridge<
  TtrConfig,
  TtrState,
  TtrCommand,
  TtrPlayerView
> = {
  cartridgeId: "ticket-to-ride",
  title: "Ticket to Ride (Chuyến Tàu Huyền Thoại)",
  subtitle: "2–5 người • Bản đồ 36 thành phố Mỹ • 110 thẻ toa tàu & 30 vé đích",
  description:
    "Thu thập thẻ toa tàu 8 màu & Đầu Máy cầu vồng, chiếm tuyến đường ray nối liền 36 thành phố Bắc Mỹ, hoàn thành Vé Đích bí mật và săn thưởng +10 Tuyến Đường Dài Nhất.",
  minSeats: 2,
  maxSeats: 5,
  available: true,

  defaultConfig(): TtrConfig {
    return {
      startingTrains: 45,
      timers: {
        turnSeconds: 60,
      },
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 2 || seatCount > 5) {
      return {
        valid: false,
        error: "Ticket to Ride cần từ 2 đến 5 người chơi.",
      };
    }
    const trains = config?.startingTrains ?? 45;
    if (trains !== 45 && trains !== 30) {
      return {
        valid: false,
        error: "Số toa tàu khởi đầu chỉ hỗ trợ 45 (Chuẩn) hoặc 30 (Chơi nhanh).",
      };
    }
    return { valid: true };
  },

  createInitialState({
    config,
    seats,
    nowMs,
    rng = Math.random,
  }): CartridgeTransitionResult<TtrState> {
    const normalizedConfig: TtrConfig = {
      startingTrains: config?.startingTrains === 30 ? 30 : 45,
      timers: {
        turnSeconds: Math.max(
          20,
          Math.min(180, config?.timers?.turnSeconds ?? 60)
        ),
      },
    };

    const trainDeck = shuffleWithRng(buildTrainCarDeck(), rng);
    const ticketDeck = shuffleWithRng([...TTR_DESTINATION_TICKETS], rng);

    const playerStates: TtrPlayerState[] = seats.map((s, idx) => {
      const hand: TtrCardColor[] = [];
      for (let i = 0; i < 4; i++) {
        const c = trainDeck.pop();
        if (c) hand.push(c);
      }
      const pendingTickets: TtrTicketDef[] = [];
      for (let i = 0; i < 3; i++) {
        const t = ticketDeck.pop();
        if (t) pendingTickets.push(t);
      }
      return {
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed,
        connected: s.connected ?? true,
        playerColor: TTR_PLAYER_COLORS[idx % TTR_PLAYER_COLORS.length],
        score: 0,
        trainsLeft: normalizedConfig.startingTrains,
        hand,
        tickets: [],
        pendingTickets,
        initialTicketsDone: false,
        endGameBreakdown: null,
      };
    });

    const state: TtrState = {
      config: normalizedConfig,
      phase: "initial_tickets",
      turnNo: 1,
      activeSeatNo: playerStates[0].seatNo,
      turnDrawsTaken: 0,
      finalRoundRemainingTurns: null,
      triggeredFinalRoundBySeatNo: null,
      seats: playerStates,
      claimedRoutes: {},
      trainDeck,
      trainDiscard: [],
      faceUpCards: [null, null, null, null, null],
      ticketDeck,
      longestPathSeatNos: [],
      longestPathLength: 0,
      winnerSeatNos: [],
      winReasonVi: null,
      animSeq: 0,
      lastAnim: null,
      recentAnims: [],
      rngSeed: Math.floor(rng() * 1_000_000_000) || 42,
    };

    const events: MatchEventRecord[] = [
      {
        eventType: "TTR_MATCH_START",
        message: `Bắt đầu Ticket to Ride (${playerStates.length} người chơi • ${normalizedConfig.startingTrains} toa tàu/người). Hãy chọn giữ ít nhất 2 trong 3 Vé Đích ban đầu!`,
        visibleToSeatNos: "all",
      },
    ];

    refillFaceUpCards(state, events, playerStates[0].seatNo);

    return {
      state,
      events,
      phaseDeadlineMs: getTurnDeadline(normalizedConfig, nowMs),
    };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    if (prevState.phase === "match_over") {
      throw new Error("Ván đấu Ticket to Ride đã kết thúc.");
    }

    const state = cloneState(prevState);
    const events: MatchEventRecord[] = [];
    const seat = getSeat(state.seats, actorSeatNo);

    // 1. INITIAL TICKET SELECTION (simultaneous for all seats)
    if (state.phase === "initial_tickets") {
      if (command.type !== "KEEP_TICKETS") {
        throw new Error("Hãy chọn giữ ít nhất 2 Vé Đích ban đầu trước khi chơi.");
      }
      if (seat.initialTicketsDone) {
        throw new Error("Bạn đã hoàn tất chọn Vé Đích ban đầu.");
      }
      const uniqueIds = Array.from(new Set(command.ticketIds));
      if (uniqueIds.length < 2) {
        throw new Error("Bạn phải giữ lại ít nhất 2 trong 3 Vé Đích ban đầu.");
      }
      const pendingIds = new Set(seat.pendingTickets.map((t) => t.id));
      for (const tid of uniqueIds) {
        if (!pendingIds.has(tid)) {
          throw new Error("Vé Đích được chọn không hợp lệ.");
        }
      }

      const kept: TtrTicketDef[] = [];
      const returned: TtrTicketDef[] = [];
      for (const t of seat.pendingTickets) {
        if (uniqueIds.includes(t.id)) kept.push(t);
        else returned.push(t);
      }
      seat.tickets.push(...kept);
      seat.pendingTickets = [];
      seat.initialTicketsDone = true;
      // Unkept tickets go to the bottom of the Destination Ticket deck (index 0 = bottom, pop() draws from top)
      state.ticketDeck.unshift(...returned);

      recordAnim(state, {
        kind: "KEEP_TICKETS",
        actorSeatNo,
        count: kept.length,
        labelVi: `${seat.displayName} giữ ${kept.length} Vé Đích khởi đầu`,
      });
      events.push({
        eventType: "TTR_KEEP_TICKETS",
        message: `${seat.displayName} đã chọn giữ ${kept.length} Vé Đích ban đầu.`,
        visibleToSeatNos: "all",
      });

      if (state.seats.every((s) => s.initialTicketsDone)) {
        state.phase = "playing";
        state.activeSeatNo = state.seats[0].seatNo;
      }

      return {
        state,
        events,
        phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
      };
    }

    // All subsequent actions strictly belong to activeSeatNo
    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa tới lượt của bạn.");
    }

    // 2. MID-GAME TICKET SELECTION (keep at least 1 of drawn tickets)
    if (state.phase === "choosing_tickets") {
      if (command.type !== "KEEP_TICKETS") {
        throw new Error("Hãy chọn giữ lại ít nhất 1 Vé Đích vừa rút.");
      }
      const uniqueIds = Array.from(new Set(command.ticketIds));
      if (uniqueIds.length < 1) {
        throw new Error("Bạn phải giữ ít nhất 1 Vé Đích.");
      }
      const pendingIds = new Set(seat.pendingTickets.map((t) => t.id));
      for (const tid of uniqueIds) {
        if (!pendingIds.has(tid)) {
          throw new Error("Vé Đích được chọn không hợp lệ.");
        }
      }

      const kept: TtrTicketDef[] = [];
      const returned: TtrTicketDef[] = [];
      for (const t of seat.pendingTickets) {
        if (uniqueIds.includes(t.id)) kept.push(t);
        else returned.push(t);
      }
      seat.tickets.push(...kept);
      seat.pendingTickets = [];
      state.ticketDeck.unshift(...returned);

      recordAnim(state, {
        kind: "KEEP_TICKETS",
        actorSeatNo,
        count: kept.length,
        labelVi: `${seat.displayName} giữ ${kept.length} Vé Đích mới`,
      });
      events.push({
        eventType: "TTR_KEEP_TICKETS",
        message: `${seat.displayName} đã giữ thêm ${kept.length} Vé Đích mới.`,
        visibleToSeatNos: "all",
      });

      advanceTurn(state, actorSeatNo, events);
      return {
        state,
        events,
        phaseDeadlineMs:
          (state.phase as TtrPhase) === "match_over"
            ? null
            : getTurnDeadline(state.config, nowMs),
      };
    }

    // 3. MAIN PLAYING PHASE (3 official actions)
    if (command.type === "DRAW_TRAIN_CARD") {
      let drawn: TtrCardColor | null = null;
      let isFaceUpWild = false;

      if (command.source === "deck") {
        drawn = drawOneTrainCard(state);
        if (!drawn) {
          throw new Error("Chồng bài toa tàu đã hết.");
        }
      } else {
        const slot = command.source;
        if (slot < 0 || slot > 4 || !state.faceUpCards[slot]) {
          throw new Error("Ô thẻ toa tàu không hợp lệ hoặc đã trống.");
        }
        const card = state.faceUpCards[slot]!;
        if (card === "wild" && state.turnDrawsTaken > 0) {
          throw new Error(
            "Không thể lấy thẻ Đầu Máy ngửa ở lượt rút thứ 2! Hãy chọn thẻ màu khác hoặc rút úp."
          );
        }
        drawn = card;
        isFaceUpWild = card === "wild";
        state.faceUpCards[slot] = null;
      }

      seat.hand.push(drawn);
      refillFaceUpCards(state, events, actorSeatNo);

      const drawLabel =
        command.source === "deck"
          ? `${seat.displayName} rút 1 thẻ úp từ chồng bài`
          : `${seat.displayName} lấy thẻ ${TTR_COLOR_LABEL_VI[drawn]}`;
      recordAnim(state, {
        kind: "DRAW_CARD",
        actorSeatNo,
        cardColor: command.source === "deck" ? undefined : drawn,
        fromSlot: command.source,
        labelVi: drawLabel,
      });
      events.push({
        eventType: "TTR_DRAW_CARD",
        message: `${drawLabel}.`,
        visibleToSeatNos: "all",
      });

      const canStillDrawSecond =
        !isFaceUpWild &&
        state.turnDrawsTaken === 0 &&
        (state.trainDeck.length > 0 ||
          state.trainDiscard.length > 0 ||
          state.faceUpCards.some((c) => c !== null && c !== "wild"));

      if (canStillDrawSecond) {
        state.turnDrawsTaken = 1;
      } else {
        advanceTurn(state, actorSeatNo, events);
      }

      return {
        state,
        events,
        phaseDeadlineMs:
          (state.phase as TtrPhase) === "match_over"
            ? null
            : getTurnDeadline(state.config, nowMs),
      };
    }

    if (command.type === "CLAIM_ROUTE") {
      if (state.turnDrawsTaken > 0) {
        throw new Error(
          "Bạn đã rút 1 thẻ toa tàu trong lượt này — hãy rút nốt thẻ thứ 2."
        );
      }
      const route = TTR_ROUTE_MAP.get(command.routeId);
      if (!route) {
        throw new Error("Tuyến đường không tồn tại.");
      }

      const validPayColors = getValidRoutePayColors(
        seat,
        route,
        state.claimedRoutes,
        state.seats.length
      );
      if (validPayColors.length === 0) {
        throw new Error(
          "Không thể chiếm tuyến này (đã có người chiếm, không đủ thẻ hoặc không đủ toa tàu)."
        );
      }

      const payColor = command.payColor ?? validPayColors[0];
      if (!validPayColors.includes(payColor)) {
        throw new Error(
          `Bạn không đủ thẻ ${TTR_COLOR_LABEL_VI[payColor]} (kèm Đầu Máy) để xây tuyến này.`
        );
      }

      // Deduct matching color cards first, then Wilds for any remainder
      let remaining = route.length;
      const nextHand: TtrCardColor[] = [];
      let usedColor = 0;
      let usedWild = 0;

      for (const c of seat.hand) {
        if (c === payColor && remaining > 0) {
          remaining -= 1;
          usedColor += 1;
          state.trainDiscard.push(c);
        } else {
          nextHand.push(c);
        }
      }
      const finalHand: TtrCardColor[] = [];
      for (const c of nextHand) {
        if (c === "wild" && remaining > 0) {
          remaining -= 1;
          usedWild += 1;
          state.trainDiscard.push(c);
        } else {
          finalHand.push(c);
        }
      }

      seat.hand = finalHand;
      seat.trainsLeft -= route.length;
      state.claimedRoutes[route.id] = actorSeatNo;

      const pts = TTR_ROUTE_POINTS[route.length] ?? route.length;
      seat.score += pts;

      // Ensure face-up slots are filled if discard just replenished an empty deck
      if (state.faceUpCards.some((c) => c === null)) {
        refillFaceUpCards(state, events, actorSeatNo);
      }

      const routeTitle = `${getCityName(route.from)} – ${getCityName(route.to)}`;
      const payText =
        usedWild > 0 && usedColor > 0
          ? `${usedColor} ${TTR_COLOR_LABEL_VI[payColor]} + ${usedWild} Đầu Máy`
          : usedWild > 0
            ? `${usedWild} Đầu Máy`
            : `${usedColor} ${TTR_COLOR_LABEL_VI[payColor]}`;

      recordAnim(state, {
        kind: "CLAIM_ROUTE",
        actorSeatNo,
        routeId: route.id,
        playerColor: seat.playerColor,
        points: pts,
        labelVi: `${seat.displayName} nối ${routeTitle} (+${pts}đ)`,
      });
      events.push({
        eventType: "TTR_CLAIM_ROUTE",
        message: `${seat.displayName} xây tuyến ${routeTitle} (${route.length} toa bằng ${payText}, +${pts} điểm).`,
        visibleToSeatNos: "all",
      });

      advanceTurn(state, actorSeatNo, events);
      return {
        state,
        events,
        phaseDeadlineMs:
          (state.phase as TtrPhase) === "match_over"
            ? null
            : getTurnDeadline(state.config, nowMs),
      };
    }

    if (command.type === "DRAW_TICKETS") {
      if (state.turnDrawsTaken > 0) {
        throw new Error(
          "Bạn đã rút 1 thẻ toa tàu trong lượt này — hãy rút nốt thẻ thứ 2."
        );
      }
      if (state.ticketDeck.length === 0) {
        throw new Error("Chồng thẻ Vé Đích đã hết.");
      }

      const drawn: TtrTicketDef[] = [];
      for (let i = 0; i < 3; i++) {
        const t = state.ticketDeck.pop();
        if (t) drawn.push(t);
      }
      seat.pendingTickets = drawn;
      state.phase = "choosing_tickets";

      recordAnim(state, {
        kind: "DRAW_TICKETS",
        actorSeatNo,
        count: drawn.length,
        labelVi: `${seat.displayName} rút ${drawn.length} Vé Đích mới`,
      });
      events.push({
        eventType: "TTR_DRAW_TICKETS",
        message: `${seat.displayName} rút ${drawn.length} thẻ Vé Đích để chọn giữ ít nhất 1 thẻ.`,
        visibleToSeatNos: "all",
      });

      return {
        state,
        events,
        phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
      };
    }

    throw new Error("Lệnh Ticket to Ride không hợp lệ.");
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.phase === "match_over") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    if (state.phase === "initial_tickets") {
      let curState = state;
      const allEvents: MatchEventRecord[] = [];
      let deadline: number | null = getTurnDeadline(state.config, nowMs);
      for (const s of curState.seats) {
        if (s.initialTicketsDone) continue;
        const cmd = chooseBotCommand(curState, s.seatNo);
        const res = this.reduce({
          state: curState,
          command: cmd,
          actorSeatNo: s.seatNo,
          nowMs,
        });
        curState = res.state;
        allEvents.push(...res.events);
        deadline = res.phaseDeadlineMs;
      }
      return { state: curState, events: allEvents, phaseDeadlineMs: deadline };
    }

    const cmd = chooseBotCommand(state, state.activeSeatNo);
    return this.reduce({
      state,
      command: cmd,
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let state = current.state;
    const events = [...current.events];
    let phaseDeadlineMs = current.phaseDeadlineMs;
    const botSet = new Set(botSeatNos);

    // 1. In initial_tickets phase, let every bot immediately keep its initial 2 tickets
    if (state.phase === "initial_tickets") {
      for (const s of state.seats) {
        if (!s.initialTicketsDone && botSet.has(s.seatNo)) {
          const cmd = chooseBotCommand(state, s.seatNo);
          const res = this.reduce({
            state,
            command: cmd,
            actorSeatNo: s.seatNo,
            nowMs,
          });
          state = res.state;
          events.push(...res.events);
          phaseDeadlineMs = res.phaseDeadlineMs;
        }
      }
    }

    // 2. While it's a bot's turn in playing/choosing_tickets, step cleanly (bounded safety)
    let safety = 0;
    while (
      state.phase !== "match_over" &&
      state.phase !== "initial_tickets" &&
      botSet.has(state.activeSeatNo) &&
      safety < 14
    ) {
      safety += 1;
      const cmd = chooseBotCommand(state, state.activeSeatNo);
      const res = this.reduce({
        state,
        command: cmd,
        actorSeatNo: state.activeSeatNo,
        nowMs: nowMs + safety * 180,
      });
      state = res.state;
      events.push(...res.events);
      phaseDeadlineMs = res.phaseDeadlineMs;
    }

    return { state, events, phaseDeadlineMs };
  },

  projectView({ state, viewerSeatNo }): TtrPlayerView {
    const me =
      viewerSeatNo !== null
        ? state.seats.find((s) => s.seatNo === viewerSeatNo) ?? null
        : null;

    const myTickets = me
      ? me.tickets.map((t) => ({
          ...t,
          completed: isTicketCompleted(
            state.claimedRoutes,
            me.seatNo,
            t.from,
            t.to
          ),
        }))
      : [];

    const myPendingTickets = me ? [...me.pendingTickets] : [];
    const myMinKeepTickets =
      state.phase === "initial_tickets" ? 2 : myPendingTickets.length > 0 ? 1 : 0;

    return {
      config: state.config,
      phase: state.phase,
      turnNo: state.turnNo,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      turnDrawsTaken: state.turnDrawsTaken,
      finalRoundRemainingTurns: state.finalRoundRemainingTurns,
      triggeredFinalRoundBySeatNo: state.triggeredFinalRoundBySeatNo,
      seats: state.seats.map((s) => ({
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed,
        connected: s.connected ?? true,
        playerColor: s.playerColor,
        score: s.score,
        trainsLeft: s.trainsLeft,
        handCount: s.hand.length,
        ticketCount: s.tickets.length,
        initialTicketsDone: s.initialTicketsDone,
        revealedTickets:
          state.phase === "match_over"
            ? s.tickets.map((t) => ({
                ...t,
                completed: isTicketCompleted(
                  state.claimedRoutes,
                  s.seatNo,
                  t.from,
                  t.to
                ),
              }))
            : null,
        endGameBreakdown: s.endGameBreakdown,
      })),
      claimedRoutes: state.claimedRoutes,
      trainDeckCount: state.trainDeck.length,
      trainDiscardCount: state.trainDiscard.length,
      faceUpCards: state.faceUpCards,
      ticketDeckCount: state.ticketDeck.length,
      myHand: me ? [...me.hand] : [],
      myTickets,
      myPendingTickets,
      myMinKeepTickets,
      longestPathSeatNos: state.longestPathSeatNos,
      longestPathLength: state.longestPathLength,
      winnerSeatNos: state.winnerSeatNos,
      winReasonVi: state.winReasonVi,
      lastAnim: state.lastAnim,
      recentAnims: state.recentAnims,
    };
  },

  resolveChannels({ viewerSeatNo }): ChannelPermission[] {
    return [
      {
        channelId: "public",
        label: "Kênh Chung",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state) {
    return state.phase === "match_over";
  },

  getWinningFaction(state) {
    if (state.winnerSeatNos.length === 0) return null;
    return state.winnerSeatNos
      .map((no) => getSeat(state.seats, no).displayName)
      .join(" & ");
  },
};

export { TTR_TICKET_MAP };
