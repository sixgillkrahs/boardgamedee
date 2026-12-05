export type KotMonsterId =
  | "gigazaur"
  | "cyber_kitty"
  | "the_king"
  | "space_penguin"
  | "alienoid"
  | "meka_dragon";

export interface KotMonsterDef {
  id: KotMonsterId;
  name: string;
  titleVi: string;
  taglineVi: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  /** Grid coordinate in 3x2 custom monsters sprite sheet */
  sheetCol: number;
  sheetRow: number;
}

export type KotDieFace = "1" | "2" | "3" | "claw" | "heart" | "energy";

export interface KotDie {
  id: number;
  face: KotDieFace;
  locked: boolean;
  /** Green bonus dice come from Extra Head */
  isGreen: boolean;
}

export type KotCardKind = "keep" | "discard";

export type KotCardCategory =
  | "attack"
  | "defense"
  | "dice"
  | "economy"
  | "vp"
  | "heal"
  | "special";

export interface KotCardDef {
  /** Base card key (shared by duplicate cards like Extra Head / Evacuation Orders) */
  key: string;
  /** Unique copy ID inside the 66-card deck */
  id: string;
  nameEn: string;
  nameVi: string;
  cost: number;
  kind: KotCardKind;
  category: KotCardCategory;
  summaryVi: string;
}

export interface KotConfig {
  /** Target victory points to win: 20 (standard) or 15 (fast) */
  targetVp: 15 | 20;
  /** Reaction / Yield / Opportunist window timer in seconds (0 = unlimited) */
  reactionSeconds: 0 | 15 | 30;
  /** Optional host pre-assignments in lobby */
  seatMonsters?: Record<string, KotMonsterId>;
}

export interface KotPlayerTokens {
  poison: number;
  shrink: number;
  smoke: number;
}

export interface KotPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  monsterId: KotMonsterId | null;
  hp: number;
  maxHp: number;
  vp: number;
  energy: number;
  alive: boolean;
  keepCards: string[];
  tokens: KotPlayerTokens;
  /** If player owns Mimic, which card ID is currently mimicked (and whose seat owns it) */
  mimicTargetCardId: string | null;
  mimicTargetSeatNo: number | null;
  /** Per-turn flags */
  usedPsychicProbeThisTurn: boolean;
  usedHerdCullerThisTurn: boolean;
  usedPlotTwistThisTurn: boolean;
  /** Extra turn queued by Frenzy */
  extraTurnQueued: boolean;
}

export interface KotPendingHit {
  targetSeatNo: number;
  amount: number;
  sourceSeatNo: number;
  /** Whether this hit comes from an Outside attacker hitting Tokyo (eligible for Yield + Jets) */
  fromOutsideIntoTokyo: boolean;
  /** Whether attacker has Poison Spit / Shrink Ray */
  applyPoison: boolean;
  applyShrink: boolean;
  /** Defender has already resolved DamageReactStep */
  reactResolved: boolean;
  /** Defender activated Wings (negates all damage this turn) */
  wingsActive: boolean;
  /** Defender rolled Camouflage dice results (number of hearts rolled) */
  camouflageRolled: boolean;
  /** Final applied damage after mitigation */
  appliedDamage: number;
}

export type KotStep =
  | "MonsterPickStep"
  | "RollStep"
  | "PsychicProbeStep"
  | "DamageReactStep"
  | "YieldTokyoStep"
  | "BuyStep"
  | "OpportunistStep"
  | "MatchOver";

export interface KotLastActionFx {
  seq: number;
  kind:
    | "monster_pick"
    | "roll"
    | "modify_die"
    | "resolve_dice"
    | "attack"
    | "heal"
    | "enter_tokyo"
    | "yield_tokyo"
    | "buy_card"
    | "sweep_market"
    | "react"
    | "eliminate"
    | "win";
  actorSeatNo: number | null;
  targetSeatNos?: number[];
  value?: number;
  cardId?: string;
  labelVi: string;
  timestampMs: number;
}

export interface KotState {
  config: KotConfig;
  step: KotStep;
  turnNumber: number;
  activeSeatNo: number;
  /** Seat occupying Tokyo City (null if empty) */
  tokyoCitySeatNo: number | null;
  /** Seat occupying Tokyo Bay (only usable when >= 5 living monsters) */
  tokyoBaySeatNo: number | null;
  players: KotPlayerState[];
  dice: KotDie[];
  rollsLeft: number;
  /** Total damage dealt by active player during this turn (for Herbivore & Urbavore) */
  dealtDamageThisTurn: boolean;
  /** Seat currently prompted in PsychicProbeStep / DamageReactStep / YieldTokyoStep / OpportunistStep */
  pendingActorSeatNos: number[];
  /** Pending hits being resolved in DamageReactStep -> YieldTokyoStep */
  pendingHits: KotPendingHit[];
  /** Tokyo occupants waiting to decide Stay / Yield */
  pendingYieldSeatNos: number[];
  /** Whether attacker should enter Tokyo if a Tokyo slot becomes vacant */
  pendingAttackerEnterTokyo: boolean;
  /** Newly revealed market card index eligible for Opportunist purchase */
  opportunistMarketIndex: number | null;
  /** Remaining seats with Opportunist to ask in clockwise order */
  opportunistQueueSeatNos: number[];
  /** 3 open power cards in the Market */
  marketCardIds: string[];
  /** Remaining face-down Power Card deck */
  deckCardIds: string[];
  /** Discarded Power Cards */
  discardCardIds: string[];
  /** Winner info when MatchOver */
  winnerSeatNo: number | null;
  winReasonVi: string | null;
  /** Deterministic PRNG seed */
  rngState: number;
  actionSeq: number;
  lastAction: KotLastActionFx | null;
}

export type KotCommand =
  | { type: "PICK_MONSTER"; monsterId: KotMonsterId }
  | { type: "TOGGLE_LOCK_DIE"; dieIndex: number }
  | { type: "REROLL_DICE" }
  | { type: "BACKGROUND_DWELLER_REROLL"; dieIndex: number }
  | { type: "USE_STRETCHY"; dieIndex: number; newFace: KotDieFace }
  | { type: "USE_PLOT_TWIST"; dieIndex: number; newFace: KotDieFace }
  | { type: "USE_HERD_CULLER"; dieIndex: number }
  | { type: "SET_MIMIC_TARGET"; targetSeatNo: number; cardId: string }
  | { type: "CONFIRM_ROLL" }
  | { type: "PSYCHIC_PROBE_REROLL"; dieIndex: number }
  | { type: "PSYCHIC_PROBE_SKIP" }
  | { type: "REACT_USE_WINGS" }
  | { type: "REACT_USE_CAMOUFLAGE" }
  | { type: "REACT_RAPID_HEAL" }
  | { type: "REACT_ACCEPT_DAMAGE" }
  | { type: "YIELD_TOKYO"; yieldTokyo: boolean }
  | { type: "BUY_MARKET_CARD"; marketIndex: number }
  | { type: "BUY_TOP_DECK_CARD" }
  | { type: "BUY_OPPONENT_KEEP_CARD"; targetSeatNo: number; cardId: string }
  | { type: "SWEEP_MARKET" }
  | { type: "SELL_KEEP_CARD"; cardId: string }
  | { type: "USE_RAPID_HEALING" }
  | { type: "USE_HEALING_RAY"; targetSeatNo: number }
  | { type: "END_TURN" }
  | { type: "OPPORTUNIST_BUY" }
  | { type: "OPPORTUNIST_SKIP" };

export interface KotPlayerView {
  config: KotConfig;
  step: KotStep;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  tokyoCitySeatNo: number | null;
  tokyoBaySeatNo: number | null;
  tokyoBayEnabled: boolean;
  players: KotPlayerState[];
  dice: KotDie[];
  rollsLeft: number;
  pendingActorSeatNos: number[];
  pendingHits: KotPendingHit[];
  pendingYieldSeatNos: number[];
  opportunistMarketIndex: number | null;
  marketCards: KotCardDef[];
  deckCount: number;
  discardCount: number;
  /** Visible ONLY to the active player if they hold Made in a Lab during BuyStep */
  topDeckCardPeek: KotCardDef | null;
  winnerSeatNo: number | null;
  winReasonVi: string | null;
  actionSeq: number;
  lastAction: KotLastActionFx | null;
}
