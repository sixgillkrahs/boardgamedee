import type {
  CartridgeTransitionResult,
  MatchEventRecord,
} from "@/cartridges/types";
import {
  ACTION_LABEL_VI,
  PHUC_DUNG_CONSTRUCTION_TILES,
  PHUC_DUNG_DEVELOPMENT_ROWS,
  PHUC_DUNG_EVENTS,
  PHUC_DUNG_EXECUTIVE_SPACES,
  PHUC_DUNG_MANAGER_CARDS,
  PHUC_DUNG_REPUTATION_TRACK,
  PHUC_DUNG_SUMMIT_AP,
  PHUC_DUNG_WORKSHOPS,
  type AchievementColumnId,
  type CeramicColor,
  type ConstructionSlotBonus,
  type DevelopmentRewardType,
  type EventCardDefinition,
  type GateId,
  type WorkshopId,
} from "./data";
import type {
  ConstructionWorkerPlacement,
  PendingPrompt,
  PhucDungCommand,
  PhucDungGateState,
  PhucDungPlayerState,
  PhucDungScoreBreakdown,
  PhucDungState,
  PhucDungWorkerToken,
} from "./index";

const CONSTRUCTION_BY_ID = new Map(
  PHUC_DUNG_CONSTRUCTION_TILES.map((t) => [t.id, t])
);
const MANAGER_BY_ID = new Map(PHUC_DUNG_MANAGER_CARDS.map((c) => [c.id, c]));
const EVENT_BY_ID = new Map(PHUC_DUNG_EVENTS.map((e) => [e.id, e]));

function nextRand(state: PhucDungState): number {
  state.rngSeed = (Math.imul(1664525, state.rngSeed) + 1013904223) >>> 0;
  return state.rngSeed / 0x100000000;
}

function getActiveEvent(state: PhucDungState): EventCardDefinition {
  return EVENT_BY_ID.get(state.activeEventId) ?? PHUC_DUNG_EVENTS[0];
}

function getPlayer(
  state: PhucDungState,
  seatNo: number
): PhucDungPlayerState | undefined {
  return state.players.find((p) => p.seatNo === seatNo);
}

function getGate(
  state: PhucDungState,
  gateId: GateId
): PhucDungGateState | undefined {
  return state.gates.find((g) => g.id === gateId);
}

function syncPending(state: PhucDungState): void {
  state.pending =
    state.promptStack.length > 0
      ? state.promptStack[state.promptStack.length - 1]
      : { type: "none" };
}

function pushPrompt(state: PhucDungState, prompt: PendingPrompt): void {
  state.promptStack.push(prompt);
  syncPending(state);
}

function popPrompt(state: PhucDungState): PendingPrompt | undefined {
  const popped = state.promptStack.pop();
  syncPending(state);
  return popped;
}

function topPrompt(state: PhucDungState): PendingPrompt {
  return state.promptStack.length > 0
    ? state.promptStack[state.promptStack.length - 1]
    : { type: "none" };
}

export function getActivePromptSeatNo(state: PhucDungState): number | null {
  if (state.phase === "finished") return null;
  const top = topPrompt(state);
  if (top.type === "none") {
    return state.phase === "action"
      ? (state.turnOrder[state.activeTurnIndex] ?? null)
      : null;
  }
  if (top.type === "collaborate") {
    return top.queue[0]?.ownerSeatNo ?? null;
  }
  if (top.type === "construction_recall") {
    return top.pendingWorkers[0]?.ownerSeatNo ?? null;
  }
  if (top.type === "return_keep") {
    return top.pendingSeatNos[0] ?? null;
  }
  return top.seatNo;
}

function addReputation(player: PhucDungPlayerState, delta: number): number {
  const prev = player.reputationIndex;
  player.reputationIndex = Math.max(0, Math.min(8, prev + delta));
  return player.reputationIndex - prev;
}

function logEvent(
  events: MatchEventRecord[],
  eventType: string,
  message: string,
  payload?: Record<string, unknown>
): void {
  events.push({
    eventType,
    message,
    visibleToSeatNos: "all",
    payload,
  });
}

function ensureManagerSupply(state: PhucDungState): boolean {
  if (state.managerDeck.length === 0 && state.managerDiscard.length > 0) {
    const recycled = [...state.managerDiscard];
    for (let i = recycled.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand(state) * (i + 1));
      [recycled[i], recycled[j]] = [recycled[j], recycled[i]];
    }
    state.managerDeck = recycled;
    state.managerDiscard = [];
  }
  return state.managerDeck.length > 0 || state.openManagerIds.length > 0;
}

function refillOpenManagers(state: PhucDungState): void {
  while (state.openManagerIds.length < 3) {
    if (!ensureManagerSupply(state) || state.managerDeck.length === 0) break;
    const cardId = state.managerDeck.shift();
    if (cardId !== undefined) state.openManagerIds.push(cardId);
  }
}

function grantManagerCardsDirect(
  state: PhucDungState,
  player: PhucDungPlayerState,
  count: number
): number {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    ensureManagerSupply(state);
    const id = state.managerDeck.shift() ?? state.openManagerIds.shift();
    if (id === undefined) break;
    player.handManagerIds.push(id);
    drawn += 1;
  }
  refillOpenManagers(state);
  return drawn;
}

function hasAnyBoardWorkerForMoveOrRecall(
  state: PhucDungState,
  seatNo: number
): boolean {
  const player = getPlayer(state, seatNo);
  if (!player) return false;
  if (player.restingWorkers > 0) return true;
  if (player.executiveWorkers.length > 0) return true;
  return state.gates.some(
    (g) =>
      g.entrance.some((w) => w.ownerSeatNo === seatNo) ||
      g.collaborated.some((w) => w.ownerSeatNo === seatNo)
  );
}

function countGateWorkers(state: PhucDungState): number {
  let total = 0;
  for (const g of state.gates) {
    total += g.entrance.length + g.collaborated.length;
  }
  return total;
}

function getValidConstructionActions(
  state: PhucDungState,
  seatNo: number,
  filter: CeramicColor | "breakthrough"
): {
  canStartTileIds: number[];
  canAdvance: Array<{ tileId: number; workerId: string }>;
} {
  const player = getPlayer(state, seatNo);
  const canStartTileIds: number[] = [];
  const canAdvance: Array<{ tileId: number; workerId: string }> = [];
  if (!player) return { canStartTileIds, canAdvance };

  const hasDeployable = player.readyWorkers > 0 || player.artisansReady > 0;

  for (const tileId of state.openConstructionIds) {
    const def = CONSTRUCTION_BY_ID.get(tileId);
    const cState = state.constructions[tileId];
    if (!def || !cState) continue;

    const firstCeramic = def.slots[0]?.ceramic;
    if (
      hasDeployable &&
      (filter === "breakthrough" || firstCeramic === filter)
    ) {
      canStartTileIds.push(tileId);
    }

    for (const w of cState.workers) {
      if (w.ownerSeatNo !== seatNo) continue;
      const nextSlot = def.slots[w.slotIndex + 1];
      if (!nextSlot) continue;
      if (filter === "breakthrough" || nextSlot.ceramic === filter) {
        canAdvance.push({ tileId, workerId: w.workerId });
      }
    }
  }

  return { canStartTileIds, canAdvance };
}

function triggerSpaceAction(
  state: PhucDungState,
  seatNo: number,
  action:
    | CeramicColor
    | "breakthrough"
    | "manager"
    | "develop"
    | "rep_up"
    | "swap_workers"
    | "move_or_recall_worker",
  events: MatchEventRecord[],
  isCollaboration = false
): void {
  const player = getPlayer(state, seatNo);
  if (!player) return;

  switch (action) {
    case "red":
    case "blue":
    case "green":
    case "white":
    case "breakthrough": {
      const { canStartTileIds, canAdvance } = getValidConstructionActions(
        state,
        seatNo,
        action
      );
      if (canStartTileIds.length === 0 && canAdvance.length === 0) {
        logEvent(
          events,
          "construction_skipped",
          `${player.displayName} không có công trình phù hợp (${ACTION_LABEL_VI[action]}) — bỏ qua.`
        );
        return;
      }
      pushPrompt(state, {
        type: "construction_action",
        seatNo,
        ceramicOrBreakthrough: action,
        isCollaboration,
      });
      return;
    }
    case "manager": {
      if (!ensureManagerSupply(state)) {
        logEvent(
          events,
          "manager_draw_skipped",
          `Hết Thẻ Quản Lý để rút.`
        );
        return;
      }
      pushPrompt(state, { type: "draw_manager", seatNo, remaining: 1 });
      return;
    }
    case "develop": {
      advanceDevelopment(state, seatNo, events);
      return;
    }
    case "rep_up": {
      addReputation(player, 1);
      logEvent(
        events,
        "reputation_gained",
        `${player.displayName} tăng +1 Danh tiếng (bậc ${player.reputationIndex}).`
      );
      return;
    }
    case "swap_workers": {
      if (countGateWorkers(state) < 2) {
        logEvent(
          events,
          "swap_skipped",
          `${player.displayName}: chưa đủ 2 nhân công tại các cổng Xưởng Gốm để hoán đổi.`
        );
        return;
      }
      pushPrompt(state, { type: "swap_workers", seatNo });
      return;
    }
    case "move_or_recall_worker": {
      if (!hasAnyBoardWorkerForMoveOrRecall(state, seatNo)) {
        logEvent(
          events,
          "move_recall_skipped",
          `${player.displayName}: không có nhân công nào để điều chuyển/thu hồi.`
        );
        return;
      }
      pushPrompt(state, { type: "move_or_recall_worker", seatNo });
      return;
    }
  }
}

function executeDevelopmentReward(
  state: PhucDungState,
  seatNo: number,
  reward: DevelopmentRewardType,
  events: MatchEventRecord[]
): void {
  const player = getPlayer(state, seatNo);
  if (!player) return;

  switch (reward) {
    case "manager":
      if (ensureManagerSupply(state)) {
        pushPrompt(state, { type: "draw_manager", seatNo, remaining: 1 });
      }
      return;
    case "manager_2":
      if (ensureManagerSupply(state)) {
        pushPrompt(state, { type: "draw_manager", seatNo, remaining: 2 });
      }
      return;
    case "rep_up":
      addReputation(player, 1);
      logEvent(
        events,
        "reputation_gained",
        `${player.displayName} nhận +1 Danh tiếng từ Khu Vực Phát Triển.`
      );
      return;
    case "breakthrough":
      triggerSpaceAction(state, seatNo, "breakthrough", events);
      return;
    case "swap_workers":
      triggerSpaceAction(state, seatNo, "swap_workers", events);
      return;
    case "move_or_recall_worker":
      triggerSpaceAction(state, seatNo, "move_or_recall_worker", events);
      return;
  }
}

function advanceDevelopment(
  state: PhucDungState,
  seatNo: number,
  events: MatchEventRecord[]
): void {
  const player = getPlayer(state, seatNo);
  if (!player) return;

  if (player.developmentRow >= 9) {
    addReputation(player, 1);
    logEvent(
      events,
      "development_overflow",
      `${player.displayName} đã đạt đỉnh Phát triển — quy đổi thành +1 Danh tiếng.`
    );
    return;
  }

  player.developmentRow += 1;
  const rowDef = PHUC_DUNG_DEVELOPMENT_ROWS.find(
    (r) => r.row === player.developmentRow
  );
  if (!rowDef) return;

  if (rowDef.unlocksWorker && player.lockedWorkers > 0) {
    player.lockedWorkers -= 1;
    player.readyWorkers += 1;
    logEvent(
      events,
      "worker_unlocked",
      `${player.displayName} mở khóa thêm 1 Nhân công tại bậc ${rowDef.row}!`
    );
  }

  if (rowDef.row === 9) {
    const summitAp = PHUC_DUNG_SUMMIT_AP[state.summitClaimedOrder.length] ?? 1;
    state.summitClaimedOrder.push(seatNo);
    player.summitAp = summitAp;
    logEvent(
      events,
      "development_summit",
      `${player.displayName} chạm đỉnh Khu Vực Phát Triển (+${summitAp} AP)!`
    );
    return;
  }

  if (rowDef.choices.length === 1) {
    executeDevelopmentReward(state, seatNo, rowDef.choices[0], events);
  } else if (rowDef.choices.length > 1) {
    pushPrompt(state, {
      type: "development_reward",
      seatNo,
      row: rowDef.row,
    });
  }
}

function triggerConstructionBonus(
  state: PhucDungState,
  seatNo: number,
  bonus: ConstructionSlotBonus | null,
  events: MatchEventRecord[]
): void {
  if (!bonus) return;
  triggerSpaceAction(state, seatNo, bonus, events);
}

function completeConstructionTile(
  state: PhucDungState,
  completingSeatNo: number,
  tileId: number,
  completingWorkerId: string,
  events: MatchEventRecord[]
): void {
  const player = getPlayer(state, completingSeatNo);
  const tileDef = CONSTRUCTION_BY_ID.get(tileId);
  const cState = state.constructions[tileId];
  if (!player || !tileDef || !cState) return;

  player.completedConstructionIds.push(tileId);
  player.unassignedUpgradeTokens += 1;

  const opponentRecallable: ConstructionWorkerPlacement[] = [];

  for (const w of cState.workers) {
    const owner = getPlayer(state, w.ownerSeatNo);
    if (!owner) continue;
    if (w.ownerSeatNo === completingSeatNo || w.workerId === completingWorkerId) {
      // Completing player's workers go straight to Rest (FAQ #3)
      if (w.isArtisan) {
        owner.artisansResting += 1;
      } else {
        owner.restingWorkers += 1;
      }
    } else if (owner.reputationIndex > 0) {
      opponentRecallable.push(w);
    } else {
      if (w.isArtisan) {
        owner.artisansResting += 1;
      } else {
        owner.restingWorkers += 1;
      }
    }
  }

  // Remove tile & refill open display
  delete state.constructions[tileId];
  state.openConstructionIds = state.openConstructionIds.filter(
    (id) => id !== tileId
  );
  if (state.constructionDeck.length > 0) {
    const nextId = state.constructionDeck.shift()!;
    state.openConstructionIds.push(nextId);
    state.constructions[nextId] = { tileId: nextId, workers: [] };
  }

  logEvent(
    events,
    "construction_completed",
    `${player.displayName} hoàn thành ${tileDef.code} (+${tileDef.ap} AP & +1 Token Nâng Cấp)!`,
    { tileId, ap: tileDef.ap }
  );

  // Push opponent recall first so assign_upgrade_token sits on top (or resolves both cleanly)
  if (opponentRecallable.length > 0) {
    pushPrompt(state, {
      type: "construction_recall",
      tileId,
      completingSeatNo,
      pendingWorkers: opponentRecallable,
    });
  }
  pushPrompt(state, {
    type: "assign_upgrade_token",
    seatNo: completingSeatNo,
  });
}

function buildCollaborateQueue(
  state: PhucDungState,
  gate: PhucDungGateState,
  activeSeatNo: number
): PhucDungWorkerToken[] {
  const nonArtisans = gate.collaborated.filter((w) => !w.isArtisan);
  if (nonArtisans.length === 0) return [];

  const n = state.turnOrder.length;
  const startIdx = Math.max(0, state.turnOrder.indexOf(activeSeatNo));
  const orderedSeats: number[] = [];
  for (let i = 0; i < n; i++) {
    orderedSeats.push(state.turnOrder[(startIdx + i) % n]);
  }

  const queue: PhucDungWorkerToken[] = [];
  for (const seatNo of orderedSeats) {
    for (const w of nonArtisans) {
      if (w.ownerSeatNo === seatNo) queue.push(w);
    }
  }
  return queue;
}

function bestAutoUpgradeColumn(player: PhucDungPlayerState): AchievementColumnId {
  const completedTiles = player.completedConstructionIds
    .map((id) => CONSTRUCTION_BY_ID.get(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const count9Plus = completedTiles.filter((t) => t.ap >= 9).length;
  const count7Pairs = Math.floor(
    completedTiles.filter((t) => t.ap === 7).length / 2
  );
  const values: Record<AchievementColumnId, number> = {
    A: player.readyWorkers + player.artisansReady,
    B: 2 * count9Plus,
    C: PHUC_DUNG_REPUTATION_TRACK[player.reputationIndex] ?? 0,
    D: 3 * count7Pairs,
    E: player.handManagerIds.length,
  };
  let bestCol: AchievementColumnId = "A";
  let bestVal = -1;
  for (const col of ["A", "B", "C", "D", "E"] as AchievementColumnId[]) {
    if (values[col] > bestVal) {
      bestVal = values[col];
      bestCol = col;
    }
  }
  return bestCol;
}

export function computeScoreBreakdown(
  state: PhucDungState,
  player: PhucDungPlayerState
): PhucDungScoreBreakdown {
  const completedTiles = player.completedConstructionIds
    .map((id) => CONSTRUCTION_BY_ID.get(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const constructionAp = completedTiles.reduce((sum, t) => sum + t.ap, 0);
  const artisanAp = player.artisansReady * 3;
  const firstPlayerAp =
    state.firstPlayerTokenSeatNo === player.seatNo ? 3 : 0;

  const returnedTotalWorkers = player.readyWorkers + player.artisansReady;
  const repMultiplier = PHUC_DUNG_REPUTATION_TRACK[player.reputationIndex] ?? 0;
  const handCount = player.handManagerIds.length;

  let redManagerAp = 0;
  for (const cardId of player.handManagerIds) {
    const card = MANAGER_BY_ID.get(cardId);
    if (!card || !card.isRedEndgame) continue;
    if (card.role === "reporter_workers") redManagerAp += returnedTotalWorkers;
    else if (card.role === "reporter_reputation") redManagerAp += repMultiplier;
    else if (card.role === "reporter_managers") redManagerAp += handCount;
  }

  const summitAp = player.summitAp;

  const count9Plus = completedTiles.filter((t) => t.ap >= 9).length;
  const count7Pairs = Math.floor(
    completedTiles.filter((t) => t.ap === 7).length / 2
  );

  const achievementColumns: Record<AchievementColumnId, number> = {
    A: player.upgradeTokens.A * returnedTotalWorkers,
    B: player.upgradeTokens.B * 2 * count9Plus,
    C: player.upgradeTokens.C * repMultiplier,
    D: player.upgradeTokens.D * 3 * count7Pairs,
    E: player.upgradeTokens.E * handCount,
  };
  const achievementTotalAp =
    achievementColumns.A +
    achievementColumns.B +
    achievementColumns.C +
    achievementColumns.D +
    achievementColumns.E;

  const totalAp =
    constructionAp +
    artisanAp +
    firstPlayerAp +
    redManagerAp +
    summitAp +
    achievementTotalAp;

  return {
    constructionAp,
    artisanAp,
    firstPlayerAp,
    redManagerAp,
    summitAp,
    achievementColumns,
    achievementTotalAp,
    totalAp,
  };
}

function retrieveNonArtisansFromBoard(
  state: PhucDungState,
  seatNo: number,
  keepIds: Set<string>
): void {
  const player = getPlayer(state, seatNo);
  if (!player) return;

  for (const gate of state.gates) {
    const nextEnt: PhucDungWorkerToken[] = [];
    for (const w of gate.entrance) {
      if (w.ownerSeatNo === seatNo && !w.isArtisan && !keepIds.has(w.id)) {
        player.readyWorkers += 1;
      } else {
        nextEnt.push(w);
      }
    }
    gate.entrance = nextEnt;

    const nextCol: PhucDungWorkerToken[] = [];
    for (const w of gate.collaborated) {
      if (w.ownerSeatNo === seatNo && !w.isArtisan && !keepIds.has(w.id)) {
        player.readyWorkers += 1;
      } else {
        nextCol.push(w);
      }
    }
    gate.collaborated = nextCol;
  }

  const nextExec: PhucDungWorkerToken[] = [];
  for (const w of player.executiveWorkers) {
    if (w.ownerSeatNo === seatNo && !w.isArtisan && !keepIds.has(w.id)) {
      player.readyWorkers += 1;
    } else {
      nextExec.push(w);
    }
  }
  player.executiveWorkers = nextExec;
}

function startNextRound(
  state: PhucDungState,
  events: MatchEventRecord[]
): void {
  const nextRound = (state.round + 1) as 2 | 3;
  state.round = nextRound;
  state.phase = "action";
  state.passedSeatNos = [];
  state.workerPlacedThisTurn = false;
  state.managersPlayedThisTurn = 0;

  // Rebuild turn order starting clockwise from firstPlayerSeatNo
  const baseOrder = [...state.players]
    .map((p) => p.seatNo)
    .sort((a, b) => a - b);
  const startIdx = Math.max(0, baseOrder.indexOf(state.firstPlayerSeatNo));
  state.turnOrder = baseOrder.map((_, i) => baseOrder[(startIdx + i) % baseOrder.length]);
  state.activeTurnIndex = 0;

  const roundEvents = PHUC_DUNG_EVENTS.filter((e) => e.round === nextRound);
  const picked =
    roundEvents[Math.floor(nextRand(state) * roundEvents.length)] ??
    roundEvents[0];
  state.activeEventId = picked.id;
  state.usedEventIds.push(picked.id);

  logEvent(
    events,
    "round_started",
    `Bắt đầu Vòng ${nextRound} (${picked.era}) — Sự kiện: ${picked.titleVi}.`,
    { round: nextRound, eventId: picked.id }
  );

  // Apply immediate start-of-round event effects
  if (picked.effectCode === "storm_rep_penalty") {
    for (const p of state.players) {
      addReputation(p, -1);
    }
    logEvent(
      events,
      "event_storm",
      "Bão Noru: tất cả người chơi giảm 1 Danh tiếng và tốn 1 Danh tiếng khi dùng Thẻ Quản Lý."
    );
  } else if (picked.effectCode === "accelerate_draw_managers") {
    for (const p of state.players) {
      grantManagerCardsDirect(state, p, 2);
    }
    logEvent(
      events,
      "event_accelerate",
      "Đẩy mạnh hoàn thiện: mỗi người rút thêm 2 Thẻ Quản Lý."
    );
  } else if (picked.effectCode === "inauguration_rep_boost") {
    for (const p of state.players) {
      addReputation(p, 2);
    }
    logEvent(
      events,
      "event_inauguration",
      "Khánh thành: tất cả người chơi tăng +2 Danh tiếng."
    );
  }
}

function finalizeMatch(
  state: PhucDungState,
  events: MatchEventRecord[]
): void {
  // Retrieve all gate & executive non-artisan workers; workers on unfinished tiles stay stranded (FAQ #5)
  for (const p of state.players) {
    retrieveNonArtisansFromBoard(state, p.seatNo, new Set());
    while (p.unassignedUpgradeTokens > 0) {
      const col = bestAutoUpgradeColumn(p);
      p.upgradeTokens[col] += 1;
      p.unassignedUpgradeTokens -= 1;
    }
  }

  for (const p of state.players) {
    p.scoreBreakdown = computeScoreBreakdown(state, p);
  }

  const ranked = [...state.players].sort((a, b) => {
    const diffAp = (b.scoreBreakdown?.totalAp ?? 0) - (a.scoreBreakdown?.totalAp ?? 0);
    if (diffAp !== 0) return diffAp;
    const diffRep = b.reputationIndex - a.reputationIndex;
    if (diffRep !== 0) return diffRep;
    const diffComp = b.completedConstructionIds.length - a.completedConstructionIds.length;
    if (diffComp !== 0) return diffComp;
    if (state.firstPlayerTokenSeatNo === a.seatNo) return -1;
    if (state.firstPlayerTokenSeatNo === b.seatNo) return 1;
    return a.seatNo - b.seatNo;
  });

  const top = ranked[0];
  state.winnerSeatNos = ranked
    .filter(
      (p) =>
        p.scoreBreakdown?.totalAp === top.scoreBreakdown?.totalAp &&
        p.reputationIndex === top.reputationIndex &&
        p.completedConstructionIds.length === top.completedConstructionIds.length
    )
    .map((p) => p.seatNo);
  state.phase = "finished";
  state.promptStack = [];
  syncPending(state);

  const winnerNames = state.winnerSeatNos
    .map((sn) => getPlayer(state, sn)?.displayName ?? `Ghế ${sn}`)
    .join(" & ");
  logEvent(
    events,
    "match_finished",
    `Kết thúc dự án Điện Kiến Trung! Chiến thắng: ${winnerNames} (${top.scoreBreakdown?.totalAp ?? 0} AP).`,
    { winnerSeatNos: state.winnerSeatNos }
  );
}

function runEndOfRoundPhases(
  state: PhucDungState,
  events: MatchEventRecord[]
): void {
  const activeEvent = getActiveEvent(state);
  const isCovid = activeEvent.effectCode === "covid_no_artisans";

  // 1. ArtisanPhase: tally influence from all workers & artisans on gates, then return deployed artisans to owners
  state.phase = "artisan";
  if (!isCovid) {
    const workshops: WorkshopId[] = ["A", "B", "C", "D", "E"];
    for (const wId of workshops) {
      const influenceBySeat = new Map<number, number>();
      for (const gate of state.gates) {
        const side = gate.sides.find((s) => s.workshopId === wId);
        if (!side) continue;
        for (const w of [...gate.entrance, ...gate.collaborated]) {
          influenceBySeat.set(
            w.ownerSeatNo,
            (influenceBySeat.get(w.ownerSeatNo) ?? 0) + side.dots
          );
        }
      }

      let bestSeat: number | null = null;
      let bestScore = 0;
      let tied = false;
      for (const [seatNo, score] of influenceBySeat.entries()) {
        if (score > bestScore) {
          bestScore = score;
          bestSeat = seatNo;
          tied = false;
        } else if (score === bestScore && score > 0) {
          tied = true;
        }
      }

      if (bestSeat !== null && !tied && bestScore > 0) {
        const winner = getPlayer(state, bestSeat);
        if (winner && state.availableArtisans > 0) {
          winner.artisansReady += 1;
          state.availableArtisans -= 1;
          logEvent(
            events,
            "artisan_awarded",
            `${winner.displayName} thắng ảnh hưởng Xưởng ${wId} (${bestScore} điểm) — nhận 1 Nghệ nhân.`
          );
        }
        if (wId === "A" && winner) {
          state.firstPlayerTokenSeatNo = winner.seatNo;
          state.firstPlayerSeatNo = winner.seatNo;
          logEvent(
            events,
            "first_player_awarded",
            `${winner.displayName} giữ Token Người Chơi Đầu Tiên (3 AP).`
          );
        }
      }
    }
  } else {
    logEvent(
      events,
      "artisan_skipped_covid",
      "Đại dịch: không phân bổ Nghệ nhân ở cuối vòng 2."
    );
  }

  for (const gate of state.gates) {
    const keepEnt: PhucDungWorkerToken[] = [];
    for (const w of gate.entrance) {
      if (w.isArtisan) {
        const owner = getPlayer(state, w.ownerSeatNo);
        if (owner) owner.artisansReady += 1;
        else state.availableArtisans += 1;
      } else {
        keepEnt.push(w);
      }
    }
    gate.entrance = keepEnt;

    const keepCol: PhucDungWorkerToken[] = [];
    for (const w of gate.collaborated) {
      if (w.isArtisan) {
        const owner = getPlayer(state, w.ownerSeatNo);
        if (owner) owner.artisansReady += 1;
        else state.availableArtisans += 1;
      } else {
        keepCol.push(w);
      }
    }
    gate.collaborated = keepCol;
  }
  for (const p of state.players) {
    const keepExec: PhucDungWorkerToken[] = [];
    for (const w of p.executiveWorkers) {
      if (w.isArtisan) {
        const owner = getPlayer(state, w.ownerSeatNo);
        if (owner) owner.artisansReady += 1;
        else state.availableArtisans += 1;
      } else {
        keepExec.push(w);
      }
    }
    p.executiveWorkers = keepExec;
    p.artisansReady += p.artisansResting;
    p.artisansResting = 0;
  }

  // 2. SalaryPhase (mandatory 1 Rep per Artisan held)
  state.phase = "salary";
  for (const p of state.players) {
    if (p.artisansReady <= 0) continue;
    const paid = Math.min(p.artisansReady, p.reputationIndex);
    const unpaid = p.artisansReady - paid;
    p.reputationIndex -= paid;
    p.artisansReady = paid;
    state.availableArtisans += unpaid;
    logEvent(
      events,
      "salary_paid",
      `${p.displayName} trả ${paid} Danh tiếng cho ${paid} Nghệ nhân${unpaid > 0 ? `, trả lại ${unpaid} Nghệ nhân thiếu lương` : ""}.`
    );
  }

  // 3. ReturnPhase
  state.phase = "return";
  for (const p of state.players) {
    p.readyWorkers += p.restingWorkers;
    p.restingWorkers = 0;
  }

  if (state.round >= 3) {
    finalizeMatch(state, events);
    return;
  }

  const pendingReturnSeats: number[] = [];
  for (const seatNo of state.turnOrder) {
    const p = getPlayer(state, seatNo);
    if (!p) continue;
    const hasBoardWorkers =
      p.executiveWorkers.some((w) => !w.isArtisan) ||
      state.gates.some(
        (g) =>
          g.entrance.some((w) => w.ownerSeatNo === seatNo && !w.isArtisan) ||
          g.collaborated.some((w) => w.ownerSeatNo === seatNo && !w.isArtisan)
      );
    if (hasBoardWorkers && p.reputationIndex > 0) {
      pendingReturnSeats.push(seatNo);
    } else {
      retrieveNonArtisansFromBoard(state, seatNo, new Set());
    }
  }

  if (pendingReturnSeats.length > 0) {
    pushPrompt(state, { type: "return_keep", pendingSeatNos: pendingReturnSeats });
  } else {
    startNextRound(state, events);
  }
}

function advanceToNextTurn(
  state: PhucDungState,
  events: MatchEventRecord[]
): void {
  const n = state.turnOrder.length;

  for (let offset = 1; offset <= n; offset++) {
    const idx = (state.activeTurnIndex + offset) % n;
    const candidateSeatNo = state.turnOrder[idx];
    if (state.passedSeatNos.includes(candidateSeatNo)) continue;

    const p = getPlayer(state, candidateSeatNo);
    const hasDeployable = p && (p.readyWorkers > 0 || p.artisansReady > 0);
    if (!hasDeployable) {
      state.passedSeatNos.push(candidateSeatNo);
      continue;
    }

    state.activeTurnIndex = idx;
    state.workerPlacedThisTurn = false;
    state.managersPlayedThisTurn = 0;
    return;
  }

  // Everyone passed or out of workers -> End of Round!
  runEndOfRoundPhases(state, events);
}

function resolvePostPromptCleanup(
  state: PhucDungState,
  events: MatchEventRecord[]
): void {
  let guard = 0;
  while (state.promptStack.length > 0 && guard++ < 20) {
    const top = topPrompt(state);
    if (top.type === "choose_step") {
      if (top.remainingSteps > 0) break;
      const player = getPlayer(state, top.seatNo);
      const event = getActiveEvent(state);
      const canPlayManager =
        Boolean(player && player.handManagerIds.length > 0) &&
        state.managersPlayedThisTurn < event.managerLimit;
      if (canPlayManager) break;

      popPrompt(state);
      if (top.target !== "executive") {
        const gate = getGate(state, top.target);
        if (gate) {
          const queue = buildCollaborateQueue(state, gate, top.seatNo);
          if (queue.length > 0) {
            pushPrompt(state, {
              type: "collaborate",
              gateId: top.target,
              queue,
            });
            continue;
          }
        }
      }
      break;
    } else if (top.type === "collaborate" && top.queue.length === 0) {
      popPrompt(state);
    } else if (
      top.type === "construction_recall" &&
      top.pendingWorkers.length === 0
    ) {
      popPrompt(state);
    } else if (top.type === "draw_manager" && top.remaining <= 0) {
      popPrompt(state);
    } else if (top.type === "adjust_tokens" && top.remaining <= 0) {
      popPrompt(state);
    } else if (top.type === "return_keep" && top.pendingSeatNos.length === 0) {
      popPrompt(state);
      startNextRound(state, events);
      return;
    } else {
      break;
    }
  }

  if (
    state.promptStack.length === 0 &&
    state.phase === "action" &&
    state.workerPlacedThisTurn
  ) {
    advanceToNextTurn(state, events);
  }
}

function handlePlaceWorker(
  state: PhucDungState,
  actorSeatNo: number,
  target: GateId | "executive",
  useArtisan: boolean | undefined,
  events: MatchEventRecord[]
): boolean {
  if (state.phase !== "action" || state.promptStack.length > 0 || state.workerPlacedThisTurn) {
    return false;
  }
  const activeSeat = state.turnOrder[state.activeTurnIndex];
  if (activeSeat !== actorSeatNo) return false;
  const player = getPlayer(state, actorSeatNo);
  if (!player) return false;

  const deployArtisan = Boolean(useArtisan);
  if (deployArtisan) {
    if (player.artisansReady <= 0) return false;
  } else if (player.readyWorkers <= 0) {
    return false;
  }

  const token: PhucDungWorkerToken = {
    id: `w-${state.nextWorkerSeq++}`,
    ownerSeatNo: actorSeatNo,
    isArtisan: deployArtisan,
  };

  if (target === "executive") {
    if (deployArtisan) player.artisansReady -= 1;
    else player.readyWorkers -= 1;
    player.executiveWorkers.push(token);
    logEvent(
      events,
      "worker_placed",
      `${player.displayName} đặt ${deployArtisan ? "Nghệ nhân" : "Nhân công"} vào Ban Điều Hành.`
    );
  } else {
    const gate = getGate(state, target);
    if (!gate || gate.entrance.length + gate.collaborated.length >= 5) {
      return false;
    }
    if (deployArtisan) player.artisansReady -= 1;
    else player.readyWorkers -= 1;

    if (gate.entrance.length > 0) {
      gate.collaborated.push(...gate.entrance);
      gate.entrance = [];
    }
    gate.entrance.push(token);
    logEvent(
      events,
      "worker_placed",
      `${player.displayName} đặt ${deployArtisan ? "Nghệ nhân" : "Nhân công"} tại ${gate.labelVi}.`
    );
  }

  state.workerPlacedThisTurn = true;
  const activeEvent = getActiveEvent(state);
  pushPrompt(state, {
    type: "choose_step",
    seatNo: actorSeatNo,
    target,
    remainingSteps: activeEvent.movesPerTurn,
  });

  // Event 2 (3D laser scanning): free +1 Development on first turn in Round 1
  if (state.round1Event2PendingSeats.includes(actorSeatNo)) {
    state.round1Event2PendingSeats = state.round1Event2PendingSeats.filter(
      (s) => s !== actorSeatNo
    );
    advanceDevelopment(state, actorSeatNo, events);
  }

  return true;
}

function handleMoveProductionToken(
  state: PhucDungState,
  actorSeatNo: number,
  workshopId: WorkshopId | "executive",
  events: MatchEventRecord[]
): boolean {
  const top = topPrompt(state);
  if (
    top.type !== "choose_step" ||
    top.seatNo !== actorSeatNo ||
    top.remainingSteps <= 0
  ) {
    return false;
  }

  if (top.target === "executive") {
    if (workshopId !== "executive") return false;
    const player = getPlayer(state, actorSeatNo);
    if (!player) return false;
    top.remainingSteps -= 1;
    player.executiveTokenIndex = (player.executiveTokenIndex + 1) % 8;
    const spaceAction = PHUC_DUNG_EXECUTIVE_SPACES[player.executiveTokenIndex];
    logEvent(
      events,
      "executive_step",
      `${player.displayName} di chuyển trên Ban Điều Hành tới ô ${ACTION_LABEL_VI[spaceAction]}.`
    );
    triggerSpaceAction(state, actorSeatNo, spaceAction, events);
    return true;
  }

  if (workshopId === "executive") return false;
  const gate = getGate(state, top.target);
  if (!gate || !gate.sides.some((s) => s.workshopId === workshopId)) {
    return false;
  }

  const wDef = PHUC_DUNG_WORKSHOPS[workshopId];
  top.remainingSteps -= 1;
  state.workshopTokens[workshopId] =
    (state.workshopTokens[workshopId] + 1) % wDef.spaces.length;
  const spaceAction = wDef.spaces[state.workshopTokens[workshopId]];
  const player = getPlayer(state, actorSeatNo);
  logEvent(
    events,
    "workshop_step",
    `${player?.displayName ?? `Ghế ${actorSeatNo}`} xoay Xưởng ${workshopId} tới ô ${ACTION_LABEL_VI[spaceAction]}.`
  );
  triggerSpaceAction(state, actorSeatNo, spaceAction, events);
  return true;
}

function handleResolveConstruction(
  state: PhucDungState,
  actorSeatNo: number,
  cmd: Extract<PhucDungCommand, { type: "RESOLVE_CONSTRUCTION" }>,
  events: MatchEventRecord[]
): boolean {
  const top = topPrompt(state);
  if (top.type !== "construction_action" || top.seatNo !== actorSeatNo) {
    return false;
  }
  const player = getPlayer(state, actorSeatNo);
  if (!player) return false;

  if (cmd.mode === "skip") {
    popPrompt(state);
    return true;
  }

  const tileId = cmd.tileId;
  if (tileId === undefined) return false;
  const def = CONSTRUCTION_BY_ID.get(tileId);
  const cState = state.constructions[tileId];
  if (!def || !cState) return false;

  const filter = top.ceramicOrBreakthrough;

  if (cmd.mode === "start") {
    const firstSlot = def.slots[0];
    if (!firstSlot) return false;
    if (filter !== "breakthrough" && firstSlot.ceramic !== filter) return false;

    const useArtisan = Boolean(cmd.useArtisan);
    if (useArtisan) {
      if (player.artisansReady <= 0) return false;
      player.artisansReady -= 1;
    } else {
      if (player.readyWorkers <= 0) return false;
      player.readyWorkers -= 1;
    }

    const workerId = `w-${state.nextWorkerSeq++}`;
    cState.workers.push({
      workerId,
      ownerSeatNo: actorSeatNo,
      isArtisan: useArtisan,
      slotIndex: 0,
    });
    popPrompt(state);

    logEvent(
      events,
      "construction_started",
      `${player.displayName} khởi công ${def.code} (ô 1/${def.slots.length}).`
    );

    if (def.slots.length === 1) {
      completeConstructionTile(state, actorSeatNo, tileId, workerId, events);
    } else {
      triggerConstructionBonus(state, actorSeatNo, firstSlot.bonus, events);
    }
    return true;
  }

  // cmd.mode === "advance"
  const worker = cState.workers.find(
    (w) => w.workerId === cmd.workerId && w.ownerSeatNo === actorSeatNo
  );
  if (!worker) return false;
  const nextSlotIndex = worker.slotIndex + 1;
  const nextSlot = def.slots[nextSlotIndex];
  if (!nextSlot) return false;
  if (filter !== "breakthrough" && nextSlot.ceramic !== filter) return false;

  worker.slotIndex = nextSlotIndex;
  popPrompt(state);

  logEvent(
    events,
    "construction_advanced",
    `${player.displayName} thi công tiếp ${def.code} (ô ${nextSlotIndex + 1}/${def.slots.length}).`
  );

  if (nextSlotIndex === def.slots.length - 1) {
    completeConstructionTile(state, actorSeatNo, tileId, worker.workerId, events);
  } else {
    triggerConstructionBonus(state, actorSeatNo, nextSlot.bonus, events);
  }
  return true;
}

function handlePlayManagerCard(
  state: PhucDungState,
  actorSeatNo: number,
  cardId: number,
  mode: "ability" | "extra_move",
  events: MatchEventRecord[]
): boolean {
  const top = topPrompt(state);
  if (
    top.type !== "choose_step" ||
    top.seatNo !== actorSeatNo ||
    !state.workerPlacedThisTurn
  ) {
    return false;
  }
  const activeEvent = getActiveEvent(state);
  if (state.managersPlayedThisTurn >= activeEvent.managerLimit) return false;

  const player = getPlayer(state, actorSeatNo);
  if (!player || !player.handManagerIds.includes(cardId)) return false;
  const card = MANAGER_BY_ID.get(cardId);
  if (!card) return false;
  if (mode === "ability" && card.isRedEndgame) return false;

  // Discard card
  player.handManagerIds = player.handManagerIds.filter((id) => id !== cardId);
  state.managerDiscard.push(cardId);
  state.managersPlayedThisTurn += 1;

  if (activeEvent.effectCode === "storm_rep_penalty") {
    addReputation(player, -1);
  }

  if (mode === "extra_move") {
    top.remainingSteps += 1;
    logEvent(
      events,
      "manager_played",
      `${player.displayName} dùng ${card.titleVi} lấy +1 Di chuyển & Hành động.`
    );
    return true;
  }

  logEvent(
    events,
    "manager_played",
    `${player.displayName} kích hoạt ${card.titleVi}.`
  );

  switch (card.role) {
    case "tourism":
      addReputation(player, 2);
      break;
    case "construction":
      addReputation(player, 1);
      break;
    case "art_admin":
      advanceDevelopment(state, actorSeatNo, events);
      break;
    case "history":
      triggerSpaceAction(state, actorSeatNo, "breakthrough", events);
      break;
    case "project":
      triggerSpaceAction(state, actorSeatNo, "move_or_recall_worker", events);
      break;
    case "hr":
      triggerSpaceAction(state, actorSeatNo, "swap_workers", events);
      break;
    case "supplies":
      pushPrompt(state, {
        type: "adjust_tokens",
        seatNo: actorSeatNo,
        remaining: 2,
      });
      break;
  }

  return true;
}

function findWorkerEntry(
  state: PhucDungState,
  workerId: string
):
  | { kind: "gate_entrance"; gate: PhucDungGateState; idx: number }
  | { kind: "gate_collab"; gate: PhucDungGateState; idx: number }
  | { kind: "exec"; player: PhucDungPlayerState; idx: number }
  | null {
  for (const gate of state.gates) {
    const eIdx = gate.entrance.findIndex((w) => w.id === workerId);
    if (eIdx >= 0) return { kind: "gate_entrance", gate, idx: eIdx };
    const cIdx = gate.collaborated.findIndex((w) => w.id === workerId);
    if (cIdx >= 0) return { kind: "gate_collab", gate, idx: cIdx };
  }
  for (const p of state.players) {
    const xIdx = p.executiveWorkers.findIndex((w) => w.id === workerId);
    if (xIdx >= 0) return { kind: "exec", player: p, idx: xIdx };
  }
  return null;
}

function getWorkerAtEntry(
  entry: NonNullable<ReturnType<typeof findWorkerEntry>>
): PhucDungWorkerToken {
  if (entry.kind === "gate_entrance") return entry.gate.entrance[entry.idx];
  if (entry.kind === "gate_collab") return entry.gate.collaborated[entry.idx];
  return entry.player.executiveWorkers[entry.idx];
}

function setWorkerAtEntry(
  entry: NonNullable<ReturnType<typeof findWorkerEntry>>,
  token: PhucDungWorkerToken
): void {
  if (entry.kind === "gate_entrance") entry.gate.entrance[entry.idx] = token;
  else if (entry.kind === "gate_collab") entry.gate.collaborated[entry.idx] = token;
  else entry.player.executiveWorkers[entry.idx] = token;
}

function removeWorkerAtEntry(
  entry: NonNullable<ReturnType<typeof findWorkerEntry>>
): PhucDungWorkerToken {
  if (entry.kind === "gate_entrance") {
    return entry.gate.entrance.splice(entry.idx, 1)[0];
  }
  if (entry.kind === "gate_collab") {
    return entry.gate.collaborated.splice(entry.idx, 1)[0];
  }
  return entry.player.executiveWorkers.splice(entry.idx, 1)[0];
}

export function reducePhucDung(
  inputState: PhucDungState,
  command: PhucDungCommand,
  actorSeatNo: number
): CartridgeTransitionResult<PhucDungState> {
  const state = structuredClone(inputState);
  const events: MatchEventRecord[] = [];
  let applied = false;

  switch (command.type) {
    case "PLACE_WORKER": {
      applied = handlePlaceWorker(
        state,
        actorSeatNo,
        command.target,
        command.useArtisan,
        events
      );
      break;
    }

    case "PASS_TURN": {
      if (
        state.phase === "action" &&
        state.promptStack.length === 0 &&
        !state.workerPlacedThisTurn &&
        state.turnOrder[state.activeTurnIndex] === actorSeatNo
      ) {
        if (!state.passedSeatNos.includes(actorSeatNo)) {
          state.passedSeatNos.push(actorSeatNo);
        }
        const player = getPlayer(state, actorSeatNo);
        logEvent(
          events,
          "turn_passed",
          `${player?.displayName ?? `Ghế ${actorSeatNo}`} kết thúc lượt trong vòng ${state.round}.`
        );
        advanceToNextTurn(state, events);
        applied = true;
      }
      break;
    }

    case "MOVE_PRODUCTION_TOKEN": {
      applied = handleMoveProductionToken(
        state,
        actorSeatNo,
        command.workshopId,
        events
      );
      break;
    }

    case "RESOLVE_CONSTRUCTION": {
      applied = handleResolveConstruction(state, actorSeatNo, command, events);
      break;
    }

    case "CHOOSE_DEVELOPMENT_REWARD": {
      const top = topPrompt(state);
      if (top.type === "development_reward" && top.seatNo === actorSeatNo) {
        const rowDef = PHUC_DUNG_DEVELOPMENT_ROWS.find(
          (r) => r.row === top.row
        );
        const choice = rowDef?.choices[command.choiceIndex];
        if (choice) {
          popPrompt(state);
          executeDevelopmentReward(state, actorSeatNo, choice, events);
          applied = true;
        }
      }
      break;
    }

    case "ASSIGN_UPGRADE_TOKEN": {
      const top = topPrompt(state);
      const player = getPlayer(state, actorSeatNo);
      const validCol = ["A", "B", "C", "D", "E"].includes(command.column);
      if (player && validCol && player.unassignedUpgradeTokens > 0) {
        if (top.type === "assign_upgrade_token" && top.seatNo === actorSeatNo) {
          popPrompt(state);
          player.unassignedUpgradeTokens -= 1;
          player.upgradeTokens[command.column] += 1;
          logEvent(
            events,
            "upgrade_assigned",
            `${player.displayName} gắn 1 Token Nâng Cấp vào Cột ${command.column}.`
          );
          applied = true;
        } else if (getActivePromptSeatNo(state) === actorSeatNo) {
          player.unassignedUpgradeTokens -= 1;
          player.upgradeTokens[command.column] += 1;
          logEvent(
            events,
            "upgrade_assigned",
            `${player.displayName} gắn 1 Token Nâng Cấp vào Cột ${command.column}.`
          );
          applied = true;
        }
      }
      break;
    }

    case "RESOLVE_COLLABORATE": {
      const top = topPrompt(state);
      if (top.type === "collaborate" && top.queue.length > 0) {
        const current = top.queue[0];
        if (
          current.ownerSeatNo === actorSeatNo &&
          current.id === command.workerId
        ) {
          const owner = getPlayer(state, actorSeatNo);
          const gate = getGate(state, top.gateId);
          if (owner && gate) {
            if (command.choice === "gain_reputation") {
              top.queue.shift();
              if (top.queue.length === 0) popPrompt(state);
              addReputation(owner, 1);
              logEvent(
                events,
                "collaborate_reputation",
                `${owner.displayName} hợp tác thi công tại ${gate.labelVi} nhận +1 Danh tiếng.`
              );
              applied = true;
            } else if (
              command.choice === "move_token" &&
              command.workshopId &&
              gate.sides.some((s) => s.workshopId === command.workshopId)
            ) {
              const wId = command.workshopId;
              const wDef = PHUC_DUNG_WORKSHOPS[wId];
              top.queue.shift();
              if (top.queue.length === 0) popPrompt(state);
              state.workshopTokens[wId] =
                (state.workshopTokens[wId] + 1) % wDef.spaces.length;
              const spaceAction = wDef.spaces[state.workshopTokens[wId]];
              logEvent(
                events,
                "collaborate_step",
                `${owner.displayName} hợp tác thi công xoay Xưởng ${wId} tới ô ${spaceAction}.`
              );
              triggerSpaceAction(state, actorSeatNo, spaceAction, events, true);
              applied = true;
            }
          }
        }
      }
      break;
    }

    case "RESOLVE_CONSTRUCTION_RECALL": {
      const top = topPrompt(state);
      if (
        top.type === "construction_recall" &&
        top.pendingWorkers.length > 0
      ) {
        const nextW = top.pendingWorkers[0];
        if (
          nextW.ownerSeatNo === actorSeatNo &&
          nextW.workerId === command.workerId &&
          nextW.ownerSeatNo !== top.completingSeatNo
        ) {
          const owner = getPlayer(state, actorSeatNo);
          if (owner) {
            top.pendingWorkers.shift();
            if (top.pendingWorkers.length === 0) popPrompt(state);
            if (command.payReputation && owner.reputationIndex > 0) {
              owner.reputationIndex -= 1;
              if (nextW.isArtisan) owner.artisansReady += 1;
              else owner.readyWorkers += 1;
              logEvent(
                events,
                "worker_recalled",
                `${owner.displayName} trả 1 Danh tiếng để thu hồi nhân công từ công trình.`
              );
            } else {
              if (nextW.isArtisan) owner.artisansResting += 1;
              else owner.restingWorkers += 1;
            }
            applied = true;
          }
        }
      }
      break;
    }

    case "DRAW_MANAGER_CARD": {
      const top = topPrompt(state);
      if (
        top.type === "draw_manager" &&
        top.seatNo === actorSeatNo &&
        top.remaining > 0
      ) {
        const player = getPlayer(state, actorSeatNo);
        if (player) {
          if (command.source === "open" && command.cardId !== undefined) {
            if (state.openManagerIds.includes(command.cardId)) {
              state.openManagerIds = state.openManagerIds.filter(
                (id) => id !== command.cardId
              );
              player.handManagerIds.push(command.cardId);
              refillOpenManagers(state);
              top.remaining -= 1;
              if (top.remaining <= 0) popPrompt(state);
              logEvent(
                events,
                "manager_drawn",
                `${player.displayName} lấy 1 Thẻ Quản Lý mở.`
              );
              applied = true;
            }
          } else if (command.source === "deck") {
            ensureManagerSupply(state);
            const drawn = state.managerDeck.shift() ?? state.openManagerIds.shift();
            if (drawn !== undefined) {
              player.handManagerIds.push(drawn);
              refillOpenManagers(state);
              top.remaining -= 1;
              if (top.remaining <= 0) popPrompt(state);
              logEvent(
                events,
                "manager_drawn",
                `${player.displayName} rút 1 Thẻ Quản Lý từ chồng bài.`
              );
              applied = true;
            } else {
              popPrompt(state);
              applied = true;
            }
          }
        }
      }
      break;
    }

    case "PLAY_MANAGER_CARD": {
      applied = handlePlayManagerCard(
        state,
        actorSeatNo,
        command.cardId,
        command.mode,
        events
      );
      break;
    }

    case "RESOLVE_SWAP_WORKERS": {
      const top = topPrompt(state);
      if (top.type === "swap_workers" && top.seatNo === actorSeatNo) {
        if (command.skip) {
          popPrompt(state);
          applied = true;
        } else if (
          command.workerAId &&
          command.workerBId &&
          command.workerAId !== command.workerBId
        ) {
          const entryA = findWorkerEntry(state, command.workerAId);
          const entryB = findWorkerEntry(state, command.workerBId);
          if (
            entryA &&
            entryB &&
            entryA.kind !== "exec" &&
            entryB.kind !== "exec"
          ) {
            const tokA = getWorkerAtEntry(entryA);
            const tokB = getWorkerAtEntry(entryB);
            setWorkerAtEntry(entryA, tokB);
            setWorkerAtEntry(entryB, tokA);
            popPrompt(state);
            logEvent(
              events,
              "workers_swapped",
              `${getPlayer(state, actorSeatNo)?.displayName ?? ""} hoán đổi vị trí 2 nhân công.`
            );
            applied = true;
          }
        }
      }
      break;
    }

    case "RESOLVE_MOVE_OR_RECALL_WORKER": {
      const top = topPrompt(state);
      if (top.type === "move_or_recall_worker" && top.seatNo === actorSeatNo) {
        const player = getPlayer(state, actorSeatNo);
        if (!player) break;

        if (command.mode === "skip") {
          popPrompt(state);
          applied = true;
        } else if (command.mode === "recall_rest" && player.restingWorkers > 0) {
          player.restingWorkers -= 1;
          player.readyWorkers += 1;
          popPrompt(state);
          logEvent(
            events,
            "worker_recalled",
            `${player.displayName} gọi 1 Nhân công từ Nghỉ ngơi về tay.`
          );
          applied = true;
        } else if (command.mode === "recall_gate" && command.workerId) {
          const entry = findWorkerEntry(state, command.workerId);
          if (entry) {
            const tok = getWorkerAtEntry(entry);
            if (tok.ownerSeatNo === actorSeatNo) {
              removeWorkerAtEntry(entry);
              if (tok.isArtisan) player.artisansReady += 1;
              else player.readyWorkers += 1;
              popPrompt(state);
              logEvent(
                events,
                "worker_recalled",
                `${player.displayName} thu hồi 1 nhân công trên bàn về tay.`
              );
              applied = true;
            }
          }
        } else if (
          command.mode === "relocate_gate" &&
          command.workerId &&
          command.targetGateId
        ) {
          const entry = findWorkerEntry(state, command.workerId);
          const dstGate = getGate(state, command.targetGateId);
          if (entry && dstGate && dstGate.entrance.length + dstGate.collaborated.length < 5) {
            const tok = getWorkerAtEntry(entry);
            if (tok.ownerSeatNo === actorSeatNo) {
              removeWorkerAtEntry(entry);
              if (dstGate.entrance.length > 0) {
                dstGate.collaborated.push(...dstGate.entrance);
                dstGate.entrance = [];
              }
              dstGate.entrance.push(tok);
              popPrompt(state);
              logEvent(
                events,
                "worker_relocated",
                `${player.displayName} điều chuyển nhân công sang ${dstGate.labelVi}.`
              );
              applied = true;
            }
          }
        }
      }
      break;
    }

    case "RESOLVE_ADJUST_TOKENS": {
      const top = topPrompt(state);
      if (top.type === "adjust_tokens" && top.seatNo === actorSeatNo) {
        if (command.done) {
          popPrompt(state);
          applied = true;
        } else if (
          command.target &&
          (command.delta === 1 || command.delta === -1) &&
          top.remaining > 0
        ) {
          if (command.target === "executive") {
            const p = getPlayer(state, actorSeatNo);
            if (p) {
              p.executiveTokenIndex =
                (p.executiveTokenIndex + command.delta + 8) % 8;
              top.remaining -= 1;
              if (top.remaining <= 0) popPrompt(state);
              applied = true;
            }
          } else {
            const wDef = PHUC_DUNG_WORKSHOPS[command.target];
            if (wDef) {
              const len = wDef.spaces.length;
              state.workshopTokens[command.target] =
                (state.workshopTokens[command.target] + command.delta + len) % len;
              top.remaining -= 1;
              if (top.remaining <= 0) popPrompt(state);
              applied = true;
            }
          }
        }
      }
      break;
    }

    case "END_TURN": {
      const top = topPrompt(state);
      if (
        top.type === "choose_step" &&
        top.seatNo === actorSeatNo &&
        top.remainingSteps === 0
      ) {
        popPrompt(state);
        if (top.target !== "executive") {
          const gate = getGate(state, top.target);
          if (gate) {
            const queue = buildCollaborateQueue(state, gate, top.seatNo);
            if (queue.length > 0) {
              pushPrompt(state, {
                type: "collaborate",
                gateId: top.target,
                queue,
              });
            }
          }
        }
        applied = true;
      }
      break;
    }

    case "RESOLVE_RETURN_KEEP": {
      const top = topPrompt(state);
      if (
        top.type === "return_keep" &&
        top.pendingSeatNos[0] === actorSeatNo
      ) {
        const player = getPlayer(state, actorSeatNo);
        if (player) {
          const uniqueKeep = [...new Set(command.keepWorkerIds)];
          if (uniqueKeep.length <= player.reputationIndex) {
            // Verify every keepId actually belongs to a non-artisan board worker of actorSeatNo
            const validIds = uniqueKeep.filter((id) => {
              const e = findWorkerEntry(state, id);
              if (!e) return false;
              const tok = getWorkerAtEntry(e);
              return tok.ownerSeatNo === actorSeatNo && !tok.isArtisan;
            });
            player.reputationIndex -= validIds.length;
            retrieveNonArtisansFromBoard(state, actorSeatNo, new Set(validIds));
            top.pendingSeatNos.shift();
            logEvent(
              events,
              "return_resolved",
              `${player.displayName} giữ lại ${validIds.length} nhân công trên bàn (-${validIds.length} Danh tiếng).`
            );
            applied = true;
          }
        }
      }
      break;
    }
  }

  if (!applied) {
    return { state: inputState, events: [], phaseDeadlineMs: null };
  }

  resolvePostPromptCleanup(state, events);
  return { state, events, phaseDeadlineMs: null };
}

export function getTimeoutFallbackCommand(
  state: PhucDungState
): { seatNo: number; command: PhucDungCommand } | null {
  const seatNo = getActivePromptSeatNo(state);
  if (seatNo === null) return null;

  const top = topPrompt(state);
  switch (top.type) {
    case "none": {
      const openGate = state.gates.find(
        (g) => g.entrance.length + g.collaborated.length < 5
      );
      const p = getPlayer(state, seatNo);
      if (p && p.readyWorkers > 0) {
        return {
          seatNo,
          command: {
            type: "PLACE_WORKER",
            target: openGate ? openGate.id : "executive",
          },
        };
      }
      return { seatNo, command: { type: "PASS_TURN" } };
    }
    case "choose_step": {
      if (top.remainingSteps > 0) {
        if (top.target === "executive") {
          return {
            seatNo,
            command: { type: "MOVE_PRODUCTION_TOKEN", workshopId: "executive" },
          };
        }
        const gate = getGate(state, top.target);
        return {
          seatNo,
          command: {
            type: "MOVE_PRODUCTION_TOKEN",
            workshopId: gate?.sides[0].workshopId ?? "A",
          },
        };
      }
      return { seatNo, command: { type: "END_TURN" } };
    }
    case "collaborate": {
      const w = top.queue[0];
      if (!w) return null;
      return {
        seatNo: w.ownerSeatNo,
        command: {
          type: "RESOLVE_COLLABORATE",
          workerId: w.id,
          choice: "gain_reputation",
        },
      };
    }
    case "construction_action":
      return {
        seatNo,
        command: { type: "RESOLVE_CONSTRUCTION", mode: "skip" },
      };
    case "development_reward":
      return {
        seatNo,
        command: { type: "CHOOSE_DEVELOPMENT_REWARD", choiceIndex: 0 },
      };
    case "assign_upgrade_token": {
      const p = getPlayer(state, seatNo);
      return {
        seatNo,
        command: {
          type: "ASSIGN_UPGRADE_TOKEN",
          column: p ? bestAutoUpgradeColumn(p) : "A",
        },
      };
    }
    case "construction_recall": {
      const w = top.pendingWorkers[0];
      if (!w) return null;
      return {
        seatNo: w.ownerSeatNo,
        command: {
          type: "RESOLVE_CONSTRUCTION_RECALL",
          workerId: w.workerId,
          payReputation: false,
        },
      };
    }
    case "draw_manager":
      return { seatNo, command: { type: "DRAW_MANAGER_CARD", source: "deck" } };
    case "swap_workers":
      return { seatNo, command: { type: "RESOLVE_SWAP_WORKERS", skip: true } };
    case "move_or_recall_worker":
      return {
        seatNo,
        command: { type: "RESOLVE_MOVE_OR_RECALL_WORKER", mode: "skip" },
      };
    case "adjust_tokens":
      return {
        seatNo,
        command: { type: "RESOLVE_ADJUST_TOKENS", done: true },
      };
    case "return_keep":
      return {
        seatNo,
        command: { type: "RESOLVE_RETURN_KEEP", keepWorkerIds: [] },
      };
  }
}

export function handlePhucDungTimeout(
  state: PhucDungState
): CartridgeTransitionResult<PhucDungState> {
  const fb = getTimeoutFallbackCommand(state);
  if (!fb) return { state, events: [], phaseDeadlineMs: null };
  return reducePhucDung(state, fb.command, fb.seatNo);
}
