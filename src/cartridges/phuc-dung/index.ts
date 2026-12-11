import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import {
  buildGatesFromLayout,
  getAuxStartTokenIndex,
  PHUC_DUNG_CONSTRUCTION_TILES,
  PHUC_DUNG_EVENTS,
  PHUC_DUNG_EXECUTIVE_START_INDEX,
  PHUC_DUNG_MANAGER_CARDS,
  PHUC_DUNG_PLAYER_COLORS,
  PHUC_DUNG_REPUTATION_START_INDICES,
  PHUC_DUNG_WORKSHOPS,
  STANDARD_WORKSHOP_LAYOUT,
  type AchievementColumnId,
  type AuxSlotPosition,
  type AuxWorkshopId,
  type CeramicColor,
  type GateDefinition,
  type GateId,
  type PlayerColorId,
  type WorkshopId,
  type WorkshopLayoutMap,
} from "./data";
import {
  getActivePromptSeatNo,
  handlePhucDungTimeout,
  reducePhucDung,
} from "./engine";
import { autoActPhucDungBots } from "./bot";

export * from "./data";
export { computeScoreBreakdown, getActivePromptSeatNo } from "./engine";

export type PhucDungSetupMode = "standard" | "variable";

export interface PhucDungConfig {
  setupMode: PhucDungSetupMode;
}

export interface PhucDungWorkerToken {
  id: string;
  ownerSeatNo: number;
  isArtisan: boolean;
}

export interface PhucDungGateState extends GateDefinition {
  entrance: PhucDungWorkerToken[];
  collaborated: PhucDungWorkerToken[];
}

export interface ConstructionWorkerPlacement {
  workerId: string;
  ownerSeatNo: number;
  isArtisan: boolean;
  slotIndex: number;
}

export interface OpenConstructionState {
  tileId: number;
  workers: ConstructionWorkerPlacement[];
}

export interface PhucDungScoreBreakdown {
  constructionAp: number;
  artisanAp: number;
  firstPlayerAp: number;
  redManagerAp: number;
  summitAp: number;
  achievementColumns: Record<AchievementColumnId, number>;
  achievementTotalAp: number;
  totalAp: number;
}

export interface PhucDungPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  colorId: PlayerColorId;
  readyWorkers: number;
  lockedWorkers: number;
  restingWorkers: number;
  artisansReady: number;
  artisansResting: number;
  reputationIndex: number;
  developmentRow: number;
  executiveTokenIndex: number;
  executiveWorkers: PhucDungWorkerToken[];
  handManagerIds: number[];
  completedConstructionIds: number[];
  upgradeTokens: Record<AchievementColumnId, number>;
  unassignedUpgradeTokens: number;
  summitAp: number;
  scoreBreakdown: PhucDungScoreBreakdown | null;
}

export type PhucDungPhase =
  | "action"
  | "artisan"
  | "salary"
  | "return"
  | "finished";

export type PendingPrompt =
  | { type: "none" }
  | {
      type: "choose_step";
      seatNo: number;
      target: GateId | "executive";
      remainingSteps: number;
    }
  | {
      type: "collaborate";
      gateId: GateId;
      queue: PhucDungWorkerToken[];
    }
  | {
      type: "construction_action";
      seatNo: number;
      ceramicOrBreakthrough: CeramicColor | "breakthrough";
      isCollaboration?: boolean;
    }
  | {
      type: "development_reward";
      seatNo: number;
      row: number;
    }
  | {
      type: "assign_upgrade_token";
      seatNo: number;
    }
  | {
      type: "construction_recall";
      tileId: number;
      completingSeatNo: number;
      pendingWorkers: ConstructionWorkerPlacement[];
    }
  | {
      type: "draw_manager";
      seatNo: number;
      remaining: number;
    }
  | {
      type: "swap_workers";
      seatNo: number;
    }
  | {
      type: "move_or_recall_worker";
      seatNo: number;
    }
  | {
      type: "adjust_tokens";
      seatNo: number;
      remaining: number;
    }
  | {
      type: "return_keep";
      pendingSeatNos: number[];
    };

export interface PhucDungState {
  config: PhucDungConfig;
  rngSeed: number;
  round: 1 | 2 | 3;
  phase: PhucDungPhase;
  turnOrder: number[];
  activeTurnIndex: number;
  passedSeatNos: number[];
  firstPlayerSeatNo: number;
  firstPlayerTokenSeatNo: number | null;
  activeEventId: number;
  usedEventIds: number[];
  round1Event2PendingSeats: number[];
  workshopLayout: WorkshopLayoutMap;
  workshopTokens: Record<WorkshopId, number>;
  gates: PhucDungGateState[];
  openConstructionIds: number[];
  constructions: Record<number, OpenConstructionState>;
  constructionDeck: number[];
  openManagerIds: number[];
  managerDeck: number[];
  managerDiscard: number[];
  availableArtisans: number;
  summitClaimedOrder: number[];
  players: PhucDungPlayerState[];
  promptStack: PendingPrompt[];
  pending: PendingPrompt;
  workerPlacedThisTurn: boolean;
  managersPlayedThisTurn: number;
  winnerSeatNos: number[];
  nextWorkerSeq: number;
}

export type PhucDungCommand =
  | {
      type: "PLACE_WORKER";
      target: GateId | "executive";
      useArtisan?: boolean;
    }
  | {
      type: "PASS_TURN";
    }
  | {
      type: "MOVE_PRODUCTION_TOKEN";
      workshopId: WorkshopId | "executive";
    }
  | {
      type: "RESOLVE_CONSTRUCTION";
      mode: "start" | "advance" | "skip";
      tileId?: number;
      workerId?: string;
      useArtisan?: boolean;
    }
  | {
      type: "CHOOSE_DEVELOPMENT_REWARD";
      choiceIndex: number;
    }
  | {
      type: "ASSIGN_UPGRADE_TOKEN";
      column: AchievementColumnId;
    }
  | {
      type: "RESOLVE_COLLABORATE";
      workerId: string;
      choice: "move_token" | "gain_reputation";
      workshopId?: WorkshopId;
    }
  | {
      type: "RESOLVE_CONSTRUCTION_RECALL";
      workerId: string;
      payReputation: boolean;
    }
  | {
      type: "DRAW_MANAGER_CARD";
      source: "deck" | "open";
      cardId?: number;
    }
  | {
      type: "PLAY_MANAGER_CARD";
      cardId: number;
      mode: "ability" | "extra_move";
    }
  | {
      type: "RESOLVE_SWAP_WORKERS";
      skip?: boolean;
      workerAId?: string;
      workerBId?: string;
    }
  | {
      type: "RESOLVE_MOVE_OR_RECALL_WORKER";
      mode: "recall_rest" | "relocate_gate" | "recall_gate" | "skip";
      workerId?: string;
      targetGateId?: GateId;
    }
  | {
      type: "RESOLVE_ADJUST_TOKENS";
      done?: boolean;
      target?: WorkshopId | "executive";
      delta?: 1 | -1;
    }
  | {
      type: "END_TURN";
    }
  | {
      type: "RESOLVE_RETURN_KEEP";
      keepWorkerIds: string[];
    };

export interface PhucDungPlayerViewPlayer {
  seatNo: number;
  actorId: string;
  displayName: string;
  colorId: PlayerColorId;
  readyWorkers: number;
  lockedWorkers: number;
  restingWorkers: number;
  artisansReady: number;
  artisansResting: number;
  reputationIndex: number;
  developmentRow: number;
  executiveTokenIndex: number;
  executiveWorkers: PhucDungWorkerToken[];
  handManagerIds: number[] | null;
  handCount: number;
  completedConstructionIds: number[];
  upgradeTokens: Record<AchievementColumnId, number>;
  unassignedUpgradeTokens: number;
  summitAp: number;
  scoreBreakdown: PhucDungScoreBreakdown | null;
}

export interface PhucDungPlayerView {
  config: PhucDungConfig;
  viewerSeatNo: number | null;
  round: 1 | 2 | 3;
  phase: PhucDungPhase;
  turnOrder: number[];
  activeSeatNo: number | null;
  firstPlayerSeatNo: number;
  firstPlayerTokenSeatNo: number | null;
  activeEventId: number;
  workshopLayout: WorkshopLayoutMap;
  workshopTokens: Record<WorkshopId, number>;
  gates: PhucDungGateState[];
  openConstructionIds: number[];
  constructions: Record<number, OpenConstructionState>;
  constructionDeckCount: number;
  openManagerIds: number[];
  managerDeckCount: number;
  managerDiscardCount: number;
  availableArtisans: number;
  summitClaimedOrder: number[];
  players: PhucDungPlayerViewPlayer[];
  pending: PendingPrompt;
  workerPlacedThisTurn: boolean;
  managersPlayedThisTurn: number;
  winnerSeatNos: number[];
}

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildWorkshopLayout(
  setupMode: PhucDungSetupMode,
  rng: () => number
): WorkshopLayoutMap {
  if (setupMode === "standard") {
    return {
      TL: { ...STANDARD_WORKSHOP_LAYOUT.TL },
      BL: { ...STANDARD_WORKSHOP_LAYOUT.BL },
      TR: { ...STANDARD_WORKSHOP_LAYOUT.TR },
      BR: { ...STANDARD_WORKSHOP_LAYOUT.BR },
    };
  }
  const auxIds = shuffle<AuxWorkshopId>(["B", "C", "D", "E"], rng);
  const positions: AuxSlotPosition[] = ["TL", "BL", "TR", "BR"];
  const layout = {} as WorkshopLayoutMap;
  positions.forEach((pos, idx) => {
    layout[pos] = {
      workshopId: auxIds[idx],
      rotation: Math.floor(rng() * 4) as 0 | 1 | 2 | 3,
    };
  });
  return layout;
}

export const phucDungCartridge: GameCartridge<
  PhucDungConfig,
  PhucDungState,
  PhucDungCommand,
  PhucDungPlayerView
> = {
  cartridgeId: "phuc-dung",
  title: "Phục Dựng",
  subtitle: "Điện Kiến Trung • Đại Nội Huế",
  description:
    "Chiến thuật Eurogame thuần Việt: điều phối nhân công qua 5 Xưởng Gốm xoay vòng, hợp tác thi công, quản lí và trùng tu 24 hạng mục Điện Kiến Trung.",
  minSeats: 2,
  maxSeats: 4,
  available: true,

  defaultConfig(): PhucDungConfig {
    return { setupMode: "standard" };
  },

  validateConfig(config: PhucDungConfig, seatCount: number) {
    if (seatCount < 2 || seatCount > 4) {
      return {
        valid: false,
        error: "Phục Dựng hỗ trợ từ 2 đến 4 người chơi.",
      };
    }
    if (
      !config ||
      (config.setupMode !== "standard" && config.setupMode !== "variable")
    ) {
      return {
        valid: false,
        error: "Chế độ thiết lập xưởng gốm không hợp lệ.",
      };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, rng = Math.random }) {
    const setupMode: PhucDungSetupMode =
      config?.setupMode === "variable" ? "variable" : "standard";
    const sortedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo);
    const workshopLayout = buildWorkshopLayout(setupMode, rng);
    const gateDefs = buildGatesFromLayout(workshopLayout);
    const gates: PhucDungGateState[] = gateDefs.map((g) => ({
      ...g,
      entrance: [],
      collaborated: [],
    }));

    const workshopTokens: Record<WorkshopId, number> = {
      A: PHUC_DUNG_WORKSHOPS.A.startTokenIndex,
      B: 0,
      C: 0,
      D: 0,
      E: 0,
    };
    for (const pos of ["TL", "BL", "TR", "BR"] as AuxSlotPosition[]) {
      const slot = workshopLayout[pos];
      workshopTokens[slot.workshopId] = getAuxStartTokenIndex(
        slot.workshopId,
        slot.rotation
      );
    }

    const constructionIds = shuffle(
      PHUC_DUNG_CONSTRUCTION_TILES.map((t) => t.id),
      rng
    );
    const openConstructionIds = constructionIds.slice(0, 4);
    const constructionDeck = constructionIds.slice(4);
    const constructions: Record<number, OpenConstructionState> = {};
    for (const id of openConstructionIds) {
      constructions[id] = { tileId: id, workers: [] };
    }

    const managerIds = shuffle(
      PHUC_DUNG_MANAGER_CARDS.map((c) => c.id),
      rng
    );
    const openManagerIds = managerIds.slice(0, 3);
    let managerCursor = 3;

    const round1Events = PHUC_DUNG_EVENTS.filter((e) => e.round === 1);
    const activeEvent =
      round1Events[Math.floor(rng() * round1Events.length)] ?? round1Events[0];

    const players: PhucDungPlayerState[] = sortedSeats.map((seat, idx) => {
      const hand = managerIds.slice(managerCursor, managerCursor + 2);
      managerCursor += 2;
      const color = PHUC_DUNG_PLAYER_COLORS[idx % PHUC_DUNG_PLAYER_COLORS.length];
      return {
        seatNo: seat.seatNo,
        actorId: seat.actorId,
        displayName: seat.displayName,
        colorId: color.id,
        readyWorkers: 3,
        lockedWorkers: 2,
        restingWorkers: 0,
        artisansReady: 0,
        artisansResting: 0,
        reputationIndex: PHUC_DUNG_REPUTATION_START_INDICES[idx] ?? 2,
        developmentRow: 0,
        executiveTokenIndex: PHUC_DUNG_EXECUTIVE_START_INDEX,
        executiveWorkers: [],
        handManagerIds: hand,
        completedConstructionIds: [],
        upgradeTokens: { A: 0, B: 0, C: 0, D: 0, E: 0 },
        unassignedUpgradeTokens:
          activeEvent.effectCode === "tech_upgrade_token" ? 1 : 0,
        summitAp: 0,
        scoreBreakdown: null,
      };
    });

    const managerDeck = managerIds.slice(managerCursor);
    const turnOrder = players.map((p) => p.seatNo);
    const rngSeed = Math.floor(rng() * 0xffffffff) >>> 0 || 20240210;

    const state: PhucDungState = {
      config: { setupMode },
      rngSeed,
      round: 1,
      phase: "action",
      turnOrder,
      activeTurnIndex: 0,
      passedSeatNos: [],
      firstPlayerSeatNo: turnOrder[0],
      firstPlayerTokenSeatNo: null,
      activeEventId: activeEvent.id,
      usedEventIds: [activeEvent.id],
      round1Event2PendingSeats:
        activeEvent.effectCode === "tech_extra_step_or_dev" ? [...turnOrder] : [],
      workshopLayout,
      workshopTokens,
      gates,
      openConstructionIds,
      constructions,
      constructionDeck,
      openManagerIds,
      managerDeck,
      managerDiscard: [],
      availableArtisans: 5,
      summitClaimedOrder: [],
      players,
      promptStack: [],
      pending: { type: "none" },
      workerPlacedThisTurn: false,
      managersPlayedThisTurn: 0,
      winnerSeatNos: [],
      nextWorkerSeq: 1,
    };

    const events: MatchEventRecord[] = [
      {
        eventType: "match_started",
        message: `Ván Phục Dựng bắt đầu (${setupMode === "variable" ? "Bố cục biến đổi" : "Bố cục chuẩn"}) — Sự kiện Vòng 1: ${activeEvent.titleVi}.`,
        visibleToSeatNos: "all",
      },
    ];

    return { state, events, phaseDeadlineMs: null };
  },

  reduce({ state, command, actorSeatNo }): CartridgeTransitionResult<PhucDungState> {
    return reducePhucDung(state, command, actorSeatNo);
  },

  onPhaseTimeout({ state }): CartridgeTransitionResult<PhucDungState> {
    return handlePhucDungTimeout(state);
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    return autoActPhucDungBots(current, botSeatNos, nowMs);
  },

  projectView({ state, viewerSeatNo }): PhucDungPlayerView {
    const activeSeatNo = getActivePromptSeatNo(state);

    return {
      config: state.config,
      viewerSeatNo,
      round: state.round,
      phase: state.phase,
      turnOrder: state.turnOrder,
      activeSeatNo,
      firstPlayerSeatNo: state.firstPlayerSeatNo,
      firstPlayerTokenSeatNo: state.firstPlayerTokenSeatNo,
      activeEventId: state.activeEventId,
      workshopLayout: state.workshopLayout,
      workshopTokens: state.workshopTokens,
      gates: state.gates,
      openConstructionIds: state.openConstructionIds,
      constructions: state.constructions,
      constructionDeckCount: state.constructionDeck.length,
      openManagerIds: state.openManagerIds,
      managerDeckCount: state.managerDeck.length,
      managerDiscardCount: state.managerDiscard.length,
      availableArtisans: state.availableArtisans,
      summitClaimedOrder: state.summitClaimedOrder,
      players: state.players.map((p) => ({
        seatNo: p.seatNo,
        actorId: p.actorId,
        displayName: p.displayName,
        colorId: p.colorId,
        readyWorkers: p.readyWorkers,
        lockedWorkers: p.lockedWorkers,
        restingWorkers: p.restingWorkers,
        artisansReady: p.artisansReady,
        artisansResting: p.artisansResting,
        reputationIndex: p.reputationIndex,
        developmentRow: p.developmentRow,
        executiveTokenIndex: p.executiveTokenIndex,
        executiveWorkers: p.executiveWorkers,
        handManagerIds:
          viewerSeatNo !== null && p.seatNo === viewerSeatNo
            ? p.handManagerIds
            : null,
        handCount: p.handManagerIds.length,
        completedConstructionIds: p.completedConstructionIds,
        upgradeTokens: p.upgradeTokens,
        unassignedUpgradeTokens: p.unassignedUpgradeTokens,
        summitAp: p.summitAp,
        scoreBreakdown: p.scoreBreakdown,
      })),
      pending: state.pending,
      workerPlacedThisTurn: state.workerPlacedThisTurn,
      managersPlayedThisTurn: state.managersPlayedThisTurn,
      winnerSeatNos: state.winnerSeatNos,
    };
  },

  resolveChannels({ viewerSeatNo }): ChannelPermission[] {
    return [
      {
        channelId: "table",
        label: "Bàn chơi",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state: PhucDungState): boolean {
    return state.phase === "finished";
  },

  getWinningFaction(state: PhucDungState): string | null {
    if (state.phase !== "finished" || state.winnerSeatNos.length === 0) {
      return null;
    }
    return state.winnerSeatNos
      .map(
        (seatNo) =>
          state.players.find((p) => p.seatNo === seatNo)?.displayName ??
          `Ghế ${seatNo}`
      )
      .join(" & ");
  },
};
