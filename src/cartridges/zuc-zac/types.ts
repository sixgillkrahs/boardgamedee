export type ZucZacMode = "classic" | "attack" | "combo" | "arena";

export type ZucZacCardTier = "bronze" | "silver" | "gold" | "ruby";

export type ZucZacCardCategory =
  | "pair"
  | "triple"
  | "sum"
  | "parity"
  | "straight"
  | "fullhouse"
  | "quad"
  | "special";

export interface ZucZacCardDef {
  id: string;
  code: string;
  nameVi: string;
  shortVi: string;
  descVi: string;
  points: number;
  tier: ZucZacCardTier;
  category: ZucZacCardCategory;
  /** Compact visual pip icons rendered on Canvas cards (e.g. ["1","2","3","4","5"] or ["X","X","X","Y","Y"]) */
  pipHint: string[];
}

export interface ZucZacDie {
  value: number; // 1..6
  locked: boolean;
}

export interface ZucZacConfig {
  mode: ZucZacMode;
  timers: {
    turnSeconds: number;
  };
}

export interface ZucZacSeatState {
  seatNo: number;
  actorId: string;
  displayName: string;
  claimedCards: string[]; // card IDs in chronological claim order (last = top card, stealable in Attack mode)
  goldTokens: number; // +15 pts each (Zuc Zac 5-of-a-kind!)
  redTokens: number; // -5 pts each (Bust penalty)
  comboBonus: number; // +3 pts per multi-card combo in Combo mode
  lives: number; // used in Arena mode (starts at 3)
  eliminated: boolean; // used in Arena mode
}

export type ZucZacStep = "RollStep" | "Finished";

export interface ZucZacAnimEvent {
  id: number;
  kind: "ROLL" | "CLAIM" | "STEAL" | "COMBO" | "ZUC_ZAC" | "BUST" | "WIN";
  actorSeatNo: number;
  targetSeatNo?: number;
  cardIds?: string[];
  pointsDelta?: number;
  textVi: string;
}

export interface ZucZacState {
  config: ZucZacConfig;
  step: ZucZacStep;
  turnNumber: number;
  activeSeatNo: number;
  seats: ZucZacSeatState[];
  deck: string[]; // remaining draw pile card IDs
  tableCards: string[]; // face-up cards on table (starts at 7, ends game at 12!)
  goldSupply: number; // starts at 5 gold tokens (+15 pts)
  redSupply: number; // starts at 10 red tokens (-5 pts) -> total 15 tokens
  dice: ZucZacDie[]; // 5 dice
  hasRolledThisTurn: boolean;
  rollsLeft: number; // starts at 3 per turn
  zucZacTriggeredThisTurn: boolean; // award gold token at most once per turn
  comboClaimedIds: string[]; // in Combo mode, allows claiming up to 2 matching cards in one turn
  winnerSeatNos: number[];
  winReasonVi: string;
  lastAnim: ZucZacAnimEvent | null;
  animSeq: number;
  rngState: number;
}

export type ZucZacCommand =
  | { type: "ROLL_DICE" }
  | { type: "TOGGLE_LOCK"; dieIndex: number }
  | { type: "CLAIM_CARD"; cardId: string }
  | { type: "STEAL_CARD"; targetSeatNo: number }
  | { type: "FINISH_COMBO" }
  | { type: "BUST_TURN" };

export interface ZucZacSeatView extends ZucZacSeatState {
  score: number;
  topCardId: string | null;
  canBeStolen: boolean;
}

export interface ZucZacPlayerView {
  mode: ZucZacMode;
  step: ZucZacStep;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  seats: ZucZacSeatView[];
  deckCount: number;
  tableCards: string[];
  matchingTableCardIds: string[];
  stealableSeatNos: number[];
  goldSupply: number;
  redSupply: number;
  dice: ZucZacDie[];
  hasRolledThisTurn: boolean;
  rollsLeft: number;
  isFiveOfAKind: boolean;
  comboClaimedIds: string[];
  canFinishCombo: boolean;
  canBust: boolean;
  winnerSeatNos: number[];
  winReasonVi: string;
  lastAnim: ZucZacAnimEvent | null;
}
