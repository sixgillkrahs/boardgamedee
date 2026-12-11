import type {
  CartridgeTransitionResult,
  MatchEventRecord,
} from "@/cartridges/types";
import {
  PHUC_DUNG_CONSTRUCTION_TILES,
  PHUC_DUNG_DEVELOPMENT_ROWS,
  PHUC_DUNG_EVENTS,
  PHUC_DUNG_EXECUTIVE_SPACES,
  PHUC_DUNG_MANAGER_CARDS,
  PHUC_DUNG_REPUTATION_TRACK,
  PHUC_DUNG_WORKSHOPS,
  type AchievementColumnId,
  type CeramicColor,
  type DevelopmentRewardType,
  type GateId,
  type WorkshopId,
  type WorkshopSpaceAction,
} from "./data";
import {
  getActivePromptSeatNo,
  getTimeoutFallbackCommand,
  reducePhucDung,
} from "./engine";
import type { PhucDungCommand, PhucDungPlayerState, PhucDungState } from "./index";

const CONSTRUCTION_BY_ID = new Map(
  PHUC_DUNG_CONSTRUCTION_TILES.map((t) => [t.id, t])
);
const MANAGER_BY_ID = new Map(PHUC_DUNG_MANAGER_CARDS.map((c) => [c.id, c]));
const EVENT_BY_ID = new Map(PHUC_DUNG_EVENTS.map((e) => [e.id, e]));

function scoreSpaceForPlayer(
  state: PhucDungState,
  player: PhucDungPlayerState,
  action: WorkshopSpaceAction | "rep_up" | "swap_workers" | "move_or_recall_worker"
): number {
  if (
    action === "red" ||
    action === "blue" ||
    action === "green" ||
    action === "white" ||
    action === "breakthrough"
  ) {
    let best = 1;
    for (const tileId of state.openConstructionIds) {
      const def = CONSTRUCTION_BY_ID.get(tileId);
      const cState = state.constructions[tileId];
      if (!def || !cState) continue;
      for (const w of cState.workers) {
        if (w.ownerSeatNo !== player.seatNo) continue;
        const nextSlot = def.slots[w.slotIndex + 1];
        if (nextSlot && (action === "breakthrough" || nextSlot.ceramic === action)) {
          const isCompleting = w.slotIndex + 1 === def.slots.length - 1;
          best = Math.max(best, isCompleting ? def.ap + 12 : 6 + w.slotIndex * 2);
        }
      }
      if (
        player.readyWorkers > 0 &&
        (action === "breakthrough" || def.slots[0]?.ceramic === action)
      ) {
        best = Math.max(best, 4 + Math.floor(def.ap / 3));
      }
    }
    return best;
  }
  if (action === "develop") return player.developmentRow < 9 ? 7 : 3;
  if (action === "manager") return 5;
  if (action === "rep_up") return player.reputationIndex < 7 ? 5 : 1;
  return 2;
}

function chooseBestUpgradeColumn(player: PhucDungPlayerState): AchievementColumnId {
  const completedTiles = player.completedConstructionIds
    .map((id) => CONSTRUCTION_BY_ID.get(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const count9Plus = completedTiles.filter((t) => t.ap >= 9).length;
  const count7Pairs = Math.floor(
    completedTiles.filter((t) => t.ap === 7).length / 2
  );
  const scores: Record<AchievementColumnId, number> = {
    A: Math.max(player.readyWorkers + player.artisansReady, 3),
    B: Math.max(2 * count9Plus, 2),
    C: Math.max(PHUC_DUNG_REPUTATION_TRACK[player.reputationIndex] ?? 0, 1),
    D: Math.max(3 * count7Pairs, 0),
    E: Math.max(player.handManagerIds.length, 2),
  };
  let best: AchievementColumnId = "A";
  let bestVal = -1;
  for (const col of ["A", "B", "C", "D", "E"] as AchievementColumnId[]) {
    if (scores[col] > bestVal) {
      bestVal = scores[col];
      best = col;
    }
  }
  return best;
}

function pickBotCommand(
  state: PhucDungState,
  seatNo: number
): PhucDungCommand | null {
  const player = state.players.find((p) => p.seatNo === seatNo);
  if (!player) return null;
  const activeEvent = EVENT_BY_ID.get(state.activeEventId) ?? PHUC_DUNG_EVENTS[0];
  const top = state.pending;

  if (top.type === "none") {
    if (player.unassignedUpgradeTokens > 0) {
      return {
        type: "ASSIGN_UPGRADE_TOKEN",
        column: chooseBestUpgradeColumn(player),
      };
    }

    const useArtisan = player.readyWorkers === 0 && player.artisansReady > 0;
    if (player.readyWorkers === 0 && !useArtisan) {
      return { type: "PASS_TURN" };
    }

    let bestTarget: GateId | "executive" = "executive";
    let bestScore = -999;

    // Score executive department
    const execNextIdx = (player.executiveTokenIndex + 1) % 8;
    const execScore = scoreSpaceForPlayer(
      state,
      player,
      PHUC_DUNG_EXECUTIVE_SPACES[execNextIdx]
    );
    bestScore = execScore;

    // Score all 6 gates
    for (const gate of state.gates) {
      if (gate.entrance.length + gate.collaborated.length >= 5) continue;
      let gateScore = 0;
      for (const side of gate.sides) {
        const wDef = PHUC_DUNG_WORKSHOPS[side.workshopId];
        const nextIdx = (state.workshopTokens[side.workshopId] + 1) % wDef.spaces.length;
        const stepScore = scoreSpaceForPlayer(state, player, wDef.spaces[nextIdx]);
        const dotWeight = side.workshopId === "A" ? side.dots * 2.2 : side.dots * 1.4;
        gateScore = Math.max(gateScore, stepScore + dotWeight);
      }
      // Small penalty if many opponent workers get free collaboration
      const oppCollab = gate.collaborated.filter(
        (w) => !w.isArtisan && w.ownerSeatNo !== seatNo
      ).length;
      gateScore -= oppCollab * 0.8;

      if (gateScore > bestScore) {
        bestScore = gateScore;
        bestTarget = gate.id;
      }
    }

    return { type: "PLACE_WORKER", target: bestTarget, useArtisan };
  }

  if (top.type === "choose_step") {
    if (top.remainingSteps > 0) {
      if (top.target === "executive") {
        return { type: "MOVE_PRODUCTION_TOKEN", workshopId: "executive" };
      }
      const gate = state.gates.find((g) => g.id === top.target);
      if (gate) {
        const [s0, s1] = gate.sides;
        const act0 =
          PHUC_DUNG_WORKSHOPS[s0.workshopId].spaces[
            (state.workshopTokens[s0.workshopId] + 1) %
              PHUC_DUNG_WORKSHOPS[s0.workshopId].spaces.length
          ];
        const act1 =
          PHUC_DUNG_WORKSHOPS[s1.workshopId].spaces[
            (state.workshopTokens[s1.workshopId] + 1) %
              PHUC_DUNG_WORKSHOPS[s1.workshopId].spaces.length
          ];
        const sc0 = scoreSpaceForPlayer(state, player, act0);
        const sc1 = scoreSpaceForPlayer(state, player, act1);
        return {
          type: "MOVE_PRODUCTION_TOKEN",
          workshopId: sc1 > sc0 ? s1.workshopId : s0.workshopId,
        };
      }
    }

    // Check if we can and want to play a Manager Card
    if (
      state.managersPlayedThisTurn < activeEvent.managerLimit &&
      player.handManagerIds.length > 0 &&
      !(activeEvent.effectCode === "storm_rep_penalty" && player.reputationIndex <= 2)
    ) {
      const nonRed = player.handManagerIds.find(
        (id) => !MANAGER_BY_ID.get(id)?.isRedEndgame
      );
      if (nonRed !== undefined) {
        return { type: "PLAY_MANAGER_CARD", cardId: nonRed, mode: "ability" };
      }
      if (state.round === 3 && player.handManagerIds.length > 1) {
        return {
          type: "PLAY_MANAGER_CARD",
          cardId: player.handManagerIds[0],
          mode: "extra_move",
        };
      }
    }

    return { type: "END_TURN" };
  }

  if (top.type === "construction_action") {
    const filter = top.ceramicOrBreakthrough;
    // 1. Check advancing existing workers (prefer completing or furthest along)
    let bestAdv: { tileId: number; workerId: string; score: number } | null = null;
    for (const tileId of state.openConstructionIds) {
      const def = CONSTRUCTION_BY_ID.get(tileId);
      const cState = state.constructions[tileId];
      if (!def || !cState) continue;
      for (const w of cState.workers) {
        if (w.ownerSeatNo !== seatNo) continue;
        const nextSlot = def.slots[w.slotIndex + 1];
        if (!nextSlot) continue;
        if (filter !== "breakthrough" && nextSlot.ceramic !== filter) continue;
        const isFinal = w.slotIndex + 1 === def.slots.length - 1;
        const sc = (isFinal ? def.ap + 20 : w.slotIndex * 3) + (nextSlot.bonus ? 3 : 0);
        if (!bestAdv || sc > bestAdv.score) {
          bestAdv = { tileId, workerId: w.workerId, score: sc };
        }
      }
    }
    if (bestAdv) {
      return {
        type: "RESOLVE_CONSTRUCTION",
        mode: "advance",
        tileId: bestAdv.tileId,
        workerId: bestAdv.workerId,
      };
    }

    // 2. Check starting a new tile
    const canDeployWorker = player.readyWorkers > 0;
    const canDeployArtisan = player.artisansReady > 0;
    if (canDeployWorker || canDeployArtisan) {
      let bestStart: { tileId: number; score: number } | null = null;
      for (const tileId of state.openConstructionIds) {
        const def = CONSTRUCTION_BY_ID.get(tileId);
        if (!def) continue;
        const first = def.slots[0];
        if (!first) continue;
        if (filter !== "breakthrough" && first.ceramic !== filter) continue;
        const sc = def.ap - def.slots.length + (first.bonus ? 2 : 0);
        if (!bestStart || sc > bestStart.score) {
          bestStart = { tileId, score: sc };
        }
      }
      if (bestStart) {
        return {
          type: "RESOLVE_CONSTRUCTION",
          mode: "start",
          tileId: bestStart.tileId,
          useArtisan: !canDeployWorker && canDeployArtisan,
        };
      }
    }

    return { type: "RESOLVE_CONSTRUCTION", mode: "skip" };
  }

  if (top.type === "development_reward") {
    const rowDef = PHUC_DUNG_DEVELOPMENT_ROWS.find((r) => r.row === top.row);
    const priority: DevelopmentRewardType[] = [
      "breakthrough",
      "manager_2",
      "rep_up",
      "manager",
      "move_or_recall_worker",
      "swap_workers",
    ];
    let bestIdx = 0;
    let bestRank = 99;
    rowDef?.choices.forEach((c, idx) => {
      const r = priority.indexOf(c);
      if (r >= 0 && r < bestRank) {
        bestRank = r;
        bestIdx = idx;
      }
    });
    return { type: "CHOOSE_DEVELOPMENT_REWARD", choiceIndex: bestIdx };
  }

  if (top.type === "assign_upgrade_token") {
    return {
      type: "ASSIGN_UPGRADE_TOKEN",
      column: chooseBestUpgradeColumn(player),
    };
  }

  if (top.type === "construction_recall") {
    const w = top.pendingWorkers[0];
    if (!w) return null;
    const payRep = player.reputationIndex >= 3 && player.readyWorkers <= 1;
    return {
      type: "RESOLVE_CONSTRUCTION_RECALL",
      workerId: w.workerId,
      payReputation: payRep,
    };
  }

  if (top.type === "collaborate") {
    const w = top.queue[0];
    if (!w) return null;
    const gate = state.gates.find((g) => g.id === top.gateId);
    if (gate) {
      for (const side of gate.sides) {
        const wDef = PHUC_DUNG_WORKSHOPS[side.workshopId];
        const act =
          wDef.spaces[(state.workshopTokens[side.workshopId] + 1) % wDef.spaces.length];
        if (scoreSpaceForPlayer(state, player, act) >= 6) {
          return {
            type: "RESOLVE_COLLABORATE",
            workerId: w.id,
            choice: "move_token",
            workshopId: side.workshopId,
          };
        }
      }
    }
    return {
      type: "RESOLVE_COLLABORATE",
      workerId: w.id,
      choice: "gain_reputation",
    };
  }

  if (top.type === "draw_manager") {
    if (state.openManagerIds.length > 0) {
      const preferred = state.openManagerIds.find((id) => {
        const c = MANAGER_BY_ID.get(id);
        return c && (c.role === "art_admin" || c.role === "history" || c.role === "tourism");
      });
      if (preferred !== undefined) {
        return { type: "DRAW_MANAGER_CARD", source: "open", cardId: preferred };
      }
    }
    return { type: "DRAW_MANAGER_CARD", source: "deck" };
  }

  if (top.type === "swap_workers") {
    return { type: "RESOLVE_SWAP_WORKERS", skip: true };
  }

  if (top.type === "move_or_recall_worker") {
    if (player.restingWorkers > 0) {
      return { type: "RESOLVE_MOVE_OR_RECALL_WORKER", mode: "recall_rest" };
    }
    return { type: "RESOLVE_MOVE_OR_RECALL_WORKER", mode: "skip" };
  }

  if (top.type === "adjust_tokens") {
    return { type: "RESOLVE_ADJUST_TOKENS", done: true };
  }

  if (top.type === "return_keep") {
    return { type: "RESOLVE_RETURN_KEEP", keepWorkerIds: [] };
  }

  return null;
}

export function autoActPhucDungBots(
  current: CartridgeTransitionResult<PhucDungState>,
  botSeatNos: number[],
  _nowMs: number
): CartridgeTransitionResult<PhucDungState> {
  let state = current.state;
  const allEvents: MatchEventRecord[] = [...current.events];
  const botSet = new Set(botSeatNos);

  for (let step = 0; step < 200; step++) {
    if (state.phase === "finished") break;
    const activeSeatNo = getActivePromptSeatNo(state);
    if (activeSeatNo === null || !botSet.has(activeSeatNo)) break;

    const cmd =
      pickBotCommand(state, activeSeatNo) ??
      getTimeoutFallbackCommand(state)?.command;
    if (!cmd) break;

    const next = reducePhucDung(state, cmd, activeSeatNo);
    if (next.state === state) {
      // Fallback if heuristic picked a disallowed move
      const fb = getTimeoutFallbackCommand(state);
      if (!fb || fb.seatNo !== activeSeatNo) break;
      const fbRes = reducePhucDung(state, fb.command, fb.seatNo);
      if (fbRes.state === state) break;
      state = fbRes.state;
      allEvents.push(...fbRes.events);
    } else {
      state = next.state;
      allEvents.push(...next.events);
    }
  }

  return {
    state,
    events: allEvents,
    phaseDeadlineMs: current.phaseDeadlineMs,
  };
}
