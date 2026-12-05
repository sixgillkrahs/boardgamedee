export type CatanResource = "wood" | "brick" | "sheep" | "wheat" | "ore";

export type CatanTerrain = CatanResource | "desert";

export type CatanHarborKind = "generic" | CatanResource;

export type CatanDevCardKind =
  | "knight"
  | "vp"
  | "road_building"
  | "year_of_plenty"
  | "monopoly";

export type CatanResourceBundle = Record<CatanResource, number>;

export type CatanOwnerId = number | "neutral_a" | "neutral_b";

export interface CatanConfig {
  targetVp?: 8 | 10 | 12;
  mapMode?: "random" | "beginner";
  friendlyRobber?: boolean;
  turnSeconds?: 0 | 45 | 60 | 90;
}

export interface CatanHex {
  id: number;
  q: number;
  r: number;
  /** Normalized board center in unit-radius space */
  cx: number;
  cy: number;
  terrain: CatanTerrain;
  numberToken: number | null;
  vertexIds: number[];
  edgeIds: number[];
}

export interface CatanVertex {
  id: number;
  x: number;
  y: number;
  hexIds: number[];
  edgeIds: number[];
  neighborVertexIds: number[];
  harbor: CatanHarborKind | null;
  building: {
    owner: CatanOwnerId;
    kind: "settlement" | "city";
  } | null;
}

export interface CatanEdge {
  id: number;
  v1: number;
  v2: number;
  hexIds: number[];
  roadOwner: CatanOwnerId | null;
}

export interface CatanHarbor {
  id: number;
  edgeId: number;
  v1: number;
  v2: number;
  kind: CatanHarborKind;
  /** Outward ocean anchor for rendering harbor pier/badge */
  x: number;
  y: number;
}

export interface CatanDevCardInstance {
  id: string;
  kind: CatanDevCardKind;
  boughtTurn: number;
}

export interface CatanTradeOffer {
  id: string;
  fromSeatNo: number;
  /** null = open to all opponents, number = targeted counter/direct offer */
  toSeatNo: number | null;
  give: CatanResourceBundle;
  want: CatanResourceBundle;
  responses: Record<number, "pending" | "accepted" | "declined">;
  isCounterOffer?: boolean;
}

export type CatanStep =
  | "SetupSettlement"
  | "SetupRoad"
  | "RollPhase"
  | "DiscardPhase"
  | "RobberMovePhase"
  | "RobberStealPhase"
  | "MainPhase"
  | "RoadBuildingStep"
  | "NeutralBuildStep"
  | "MatchOver";

export interface CatanPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  isBot: boolean;
  colorHex: string;
  colorNameVi: string;
  resources: CatanResourceBundle;
  devCards: CatanDevCardInstance[];
  knightsPlayed: number;
  roadsRemaining: number;
  settlementsRemaining: number;
  citiesRemaining: number;
  longestRoadLength: number;
}

export interface CatanYieldEvent {
  hexId: number;
  resource: CatanResource;
  seatNo: number;
  amount: number;
}

export interface CatanLastAction {
  kind:
    | "setup"
    | "roll"
    | "discard"
    | "robber"
    | "steal"
    | "build_road"
    | "build_settlement"
    | "build_city"
    | "buy_dev"
    | "play_dev"
    | "trade"
    | "neutral"
    | "end_turn"
    | "win";
  actorSeatNo?: number;
  labelVi: string;
  dice?: [number, number];
  hexId?: number;
  vertexId?: number;
  edgeId?: number;
  yields?: CatanYieldEvent[];
}

export interface CatanState {
  config: Required<CatanConfig>;
  isTwoPlayerVariant: boolean;
  step: CatanStep;
  turnNumber: number;
  activeSeatNo: number;
  /** Snake-order list of seatNos for initial 2 settlements + 2 roads */
  setupOrder: number[];
  setupCursor: number;
  lastSetupVertexId: number | null;
  players: CatanPlayerState[];
  hexes: CatanHex[];
  vertices: CatanVertex[];
  edges: CatanEdge[];
  harbors: CatanHarbor[];
  robberHexId: number;
  devDeck: CatanDevCardKind[];
  lastRoll: [number, number] | null;
  playedDevThisTurn: boolean;
  /** SeatNos that still must discard half their cards on a 7 roll */
  pendingDiscardSeatNos: number[];
  /** Candidate victims adjacent to new Robber hex */
  robberStealCandidates: number[];
  /** Free roads left to place from Road Building dev card */
  roadBuildingRemaining: number;
  /** 2P variant pending free neutral placement */
  pendingNeutralBuild: {
    kind: "road" | "settlement";
    owner: "neutral_a" | "neutral_b";
  } | null;
  nextNeutralToggle: 0 | 1;
  longestRoadSeatNo: number | null;
  largestArmySeatNo: number | null;
  activeTrade: CatanTradeOffer | null;
  actionSeq: number;
  lastAction: CatanLastAction | null;
  winnerSeatNo: number | null;
  winReasonVi: string;
}

export interface CatanPlayerPublicView {
  seatNo: number;
  actorId: string;
  displayName: string;
  isBot: boolean;
  colorHex: string;
  colorNameVi: string;
  resourceCount: number;
  devCardCount: number;
  knightsPlayed: number;
  roadsRemaining: number;
  settlementsRemaining: number;
  citiesRemaining: number;
  longestRoadLength: number;
  publicVp: number;
  hasLongestRoad: boolean;
  hasLargestArmy: boolean;
  /** Only populated for viewer (or MatchOver) */
  myResources?: CatanResourceBundle;
  myDevCards?: CatanDevCardInstance[];
  myTotalVp?: number;
  myTradeRatios?: Record<CatanResource, number>;
}

export interface CatanPlayerView {
  config: Required<CatanConfig>;
  isTwoPlayerVariant: boolean;
  step: CatanStep;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  players: CatanPlayerPublicView[];
  hexes: CatanHex[];
  vertices: CatanVertex[];
  edges: CatanEdge[];
  harbors: CatanHarbor[];
  robberHexId: number;
  devDeckCount: number;
  lastRoll: [number, number] | null;
  playedDevThisTurn: boolean;
  pendingDiscardSeatNos: number[];
  robberStealCandidates: number[];
  roadBuildingRemaining: number;
  pendingNeutralBuild: {
    kind: "road" | "settlement";
    owner: "neutral_a" | "neutral_b";
  } | null;
  longestRoadSeatNo: number | null;
  largestArmySeatNo: number | null;
  activeTrade: CatanTradeOffer | null;
  actionSeq: number;
  lastAction: CatanLastAction | null;
  winnerSeatNo: number | null;
  winReasonVi: string;
}

export type CatanCommand =
  | { type: "PLACE_SETUP_SETTLEMENT"; vertexId: number }
  | { type: "PLACE_SETUP_ROAD"; edgeId: number }
  | { type: "ROLL_DICE" }
  | { type: "DISCARD_RESOURCES"; resources: CatanResourceBundle }
  | { type: "MOVE_ROBBER"; hexId: number }
  | { type: "STEAL_FROM_PLAYER"; targetSeatNo: number }
  | { type: "BUILD_ROAD"; edgeId: number }
  | { type: "BUILD_SETTLEMENT"; vertexId: number }
  | { type: "BUILD_CITY"; vertexId: number }
  | { type: "BUY_DEV_CARD" }
  | { type: "PLAY_KNIGHT" }
  | { type: "PLAY_ROAD_BUILDING" }
  | { type: "PLACE_FREE_ROAD"; edgeId: number }
  | { type: "PLAY_YEAR_OF_PLENTY"; r1: CatanResource; r2: CatanResource }
  | { type: "PLAY_MONOPOLY"; resource: CatanResource }
  | { type: "BANK_TRADE"; give: CatanResource; receive: CatanResource }
  | {
      type: "PROPOSE_TRADE";
      give: CatanResourceBundle;
      want: CatanResourceBundle;
      toSeatNo?: number | null;
    }
  | { type: "RESPOND_TRADE"; accept: boolean }
  | {
      type: "COUNTER_TRADE";
      give: CatanResourceBundle;
      want: CatanResourceBundle;
    }
  | { type: "CONFIRM_TRADE"; partnerSeatNo: number }
  | { type: "CANCEL_TRADE" }
  | { type: "PLACE_NEUTRAL_ROAD"; edgeId: number }
  | { type: "PLACE_NEUTRAL_SETTLEMENT"; vertexId: number }
  | { type: "SKIP_NEUTRAL_BUILD" }
  | { type: "END_TURN" };
