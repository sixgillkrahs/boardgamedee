export type CdFaction = "white" | "black";

export type CdDistrictColor =
  | "noble"
  | "religious"
  | "commercial"
  | "military"
  | "unique";

export type CdCharacterRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface CdDistrictDef {
  id: string;
  nameEn: string;
  nameVi: string;
  color: CdDistrictColor;
  cost: number;
  starter?: boolean;
  /** Column (0..7) on citadels-duel-districts-vi.webp */
  col: number;
  /** Base row (0..3) on citadels-duel-districts-vi.webp (black faction adds +4) */
  row: number;
  summaryVi: string;
}

export interface CdCharacterDef {
  rank: CdCharacterRank;
  id: string;
  nameEn: string;
  nameVi: string;
  color: CdDistrictColor | "neutral";
  accentHex: string;
  summaryVi: string;
}

export interface CdGridCell {
  districtId: string;
  owner: CdFaction;
  gold: number;
}

export interface CdCoord {
  row: number;
  col: number;
}

export type CdStep =
  | "DraftKeepTwo"
  | "DraftDiscardOne"
  | "ResolveAction"
  | "ExpansionAction"
  | "MatchOver";

export type CdPendingAction =
  | { kind: "assassin_pick"; actorSeatNo: number }
  | { kind: "thief_pick"; actorSeatNo: number }
  | { kind: "thief_steal"; actorSeatNo: number; remaining: number }
  | { kind: "king_guard"; actorSeatNo: number; canPlaceGold: boolean }
  | { kind: "abbot_build"; actorSeatNo: number; discount: number }
  | {
      kind: "merchant_gold";
      actorSeatNo: number;
      remaining: number;
      chosenKeys: string[];
    }
  | {
      kind: "architect_build";
      actorSeatNo: number;
      buildsLeft: number;
      discountUsed: boolean;
    }
  | { kind: "diplomat_choice"; actorSeatNo: number }
  | { kind: "warlord_choice"; actorSeatNo: number; discount: number }
  | {
      kind: "armory_guard";
      actorSeatNo: number;
      row: number;
      col: number;
      resumeAction: CdPendingAction | null;
      resumePhase: "resolve" | "expansion";
    }
  | {
      kind: "thieves_den_pick";
      actorSeatNo: number;
      resumeAction: CdPendingAction | null;
      resumePhase: "resolve" | "expansion";
    }
  | {
      kind: "wishing_well_prompt";
      actorSeatNo: number;
      resumeAction: CdPendingAction | null;
      resumePhase: "resolve" | "expansion";
    }
  | {
      kind: "wishing_well_build";
      actorSeatNo: number;
      resumeAction: CdPendingAction | null;
      resumePhase: "resolve" | "expansion";
    }
  | { kind: "expansion_majority_build"; actorSeatNo: number }
  | { kind: "expansion_minority_choice"; actorSeatNo: number };

export interface CdConfig {
  /** Starting gold for both players (default 3) */
  startingGold?: 3 | 4;
}

export interface CdPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  isBot: boolean;
  faction: CdFaction;
  gold: number;
  /** Secret hand during DraftKeepTwo / DraftDiscardOne */
  draftHand: CdCharacterRank[];
  /** Chosen 2 kept cards during DraftKeepTwo (secret until both submit) */
  draftSelection: CdCharacterRank[];
  /** Unrevealed active characters for this round */
  activeCharacters: CdCharacterRank[];
  /** Characters already revealed & resolved this round */
  revealedCharacters: CdCharacterRank[];
  /** Characters assassinated this round */
  assassinatedCharacters: CdCharacterRank[];
  /** Discarded character during DraftDiscardOne (secret) */
  discardedCharacter: CdCharacterRank | null;
  draftSubmitted: boolean;
}

export interface CdLastAction {
  kind:
    | "draft"
    | "reveal"
    | "assassinate"
    | "steal"
    | "build"
    | "guard"
    | "council"
    | "takeover"
    | "gold"
    | "win";
  actorSeatNo?: number;
  labelVi: string;
  coord?: CdCoord;
  rank?: CdCharacterRank;
}

export interface CdScoreBreakdown {
  seatNo: number;
  faction: CdFaction;
  displayName: string;
  districtCostPoints: number;
  goldOnDistrictsPoints: number;
  councilSeatCount: number;
  councilPoints: number;
  goldPileTiebreaker: number;
  totalPoints: number;
}

export interface CdState {
  config: Required<CdConfig>;
  step: CdStep;
  roundNumber: number;
  players: [CdPlayerState, CdPlayerState];
  /** 4x4 shared city grid */
  grid: (CdGridCell | null)[][];
  /** 9 council seats on the Council Board (indices 0..3 top-black, 4 middle, 5..8 bottom-white) */
  councilSeats: (CdFaction | null)[];
  /** Position of King's Guard on the 4x4 city grid, or null if still on the Council pedestal */
  kingsGuardPos: CdCoord | null;
  /** Gold supply bank (starts at 25 minus player starting gold) */
  goldSupply: number;
  /** Face-up buildable district market (up to 4 tiles) */
  market: string[];
  /** Remaining shuffled district supply deck */
  districtDeck: string[];
  /** Hidden set-aside character card for the current round */
  setAsideCharacter: CdCharacterRank | null;
  /** Current character rank being resolved (1..9) during ResolveAction */
  currentRank: CdCharacterRank | null;
  /** Pending interactive player action */
  pendingAction: CdPendingAction | null;
  /** Queue of expansion steps remaining in Phase 3 */
  expansionQueue: Array<
    | { kind: "majority"; seatNo: number }
    | { kind: "minority"; seatNo: number }
  >;
  actionSeq: number;
  lastAction: CdLastAction | null;
  winnerSeatNos: number[];
  winReasonVi: string;
  finalScores: CdScoreBreakdown[];
}

export interface CdPlayerPublicView {
  seatNo: number;
  actorId: string;
  displayName: string;
  isBot: boolean;
  faction: CdFaction;
  gold: number;
  activeCount: number;
  revealedCharacters: CdCharacterRank[];
  assassinatedCharacters: CdCharacterRank[];
  draftSubmitted: boolean;
  councilCount: number;
  districtCount: number;
  livePoints: number;
  /** Only populated for the viewer (or at MatchOver) */
  myDraftHand?: CdCharacterRank[];
  myDraftSelection?: CdCharacterRank[];
  myActiveCharacters?: CdCharacterRank[];
  myDiscardedCharacter?: CdCharacterRank | null;
}

export interface CdPlayerView {
  config: Required<CdConfig>;
  step: CdStep;
  roundNumber: number;
  viewerSeatNo: number | null;
  players: [CdPlayerPublicView, CdPlayerPublicView];
  grid: (CdGridCell | null)[][];
  councilSeats: (CdFaction | null)[];
  kingsGuardPos: CdCoord | null;
  goldSupply: number;
  market: string[];
  districtDeckCount: number;
  currentRank: CdCharacterRank | null;
  pendingAction: CdPendingAction | null;
  actionSeq: number;
  lastAction: CdLastAction | null;
  winnerSeatNos: number[];
  winReasonVi: string;
  finalScores: CdScoreBreakdown[];
}

export type CdCommand =
  | { type: "DRAFT_KEEP_TWO"; ranks: [CdCharacterRank, CdCharacterRank] }
  | { type: "DRAFT_DISCARD_ONE"; rank: CdCharacterRank }
  | { type: "ASSASSIN_CALL"; targetRank: CdCharacterRank }
  | { type: "THIEF_CALL"; targetRank: CdCharacterRank }
  | { type: "THIEF_STEAL_PILE" }
  | { type: "THIEF_STEAL_DISTRICT"; row: number; col: number }
  | { type: "THIEF_STEAL_AUTO" }
  | { type: "THIEF_STEAL_DONE" }
  | { type: "MOVE_GUARD"; row: number; col: number; placeGold?: boolean }
  | { type: "BUILD_DISTRICT"; marketIndex: number; row: number; col: number }
  | { type: "PASS_BUILD" }
  | { type: "MERCHANT_PLACE_GOLD"; row: number; col: number }
  | { type: "MERCHANT_DONE" }
  | { type: "DIPLOMAT_GAIN_SEATS" }
  | { type: "DIPLOMAT_TAKEOVER"; row: number; col: number }
  | { type: "WARLORD_TAKEOVER"; row: number; col: number }
  | { type: "WARLORD_MOVE_GUARD"; row: number; col: number }
  | { type: "ARMORY_DECISION"; moveGuard: boolean }
  | { type: "THIEVES_DEN_TAKE"; row: number; col: number }
  | { type: "THIEVES_DEN_SKIP" }
  | { type: "WISHING_WELL_DECISION"; payAndBuild: boolean }
  | { type: "EXPANSION_TAKE_GOLD" };
