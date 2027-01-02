export type SSPCardType = "duo" | "collector" | "multiplier" | "mermaid";

export type SSPDuoSuit = "crab" | "boat" | "fish" | "swimmer_shark";
export type SSPCollectType = "shell" | "octopus" | "penguin" | "sailor";
export type SSPMultiplierType = "lighthouse" | "school_of_fish" | "penguin_colony" | "captain";

/** Colors used for the LAST CHANCE color bonus (1 pt per card of most common color). */
export type SSPCardColor =
  | "red"
  | "blue"
  | "teal"
  | "purple"
  | "pink"
  | "orange"
  | "yellow"
  | "white";

export interface SSPCard {
  id: string;
  type: SSPCardType;
  /** For duo cards: the duo suit. For collector: collector type. For multiplier: multiplier type. For mermaid: "mermaid". */
  subtype: string;
  /** Display color (drives color bonus and card art). Mermaids are white-ish. */
  color: SSPCardColor;
}

export interface SSPPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  /** Cards in hand. */
  hand: SSPCard[];
  /** Duo pairs laid in front of the player (face up, effects already applied). */
  playedDuos: SSPCard[];
  /** Cumulative score across rounds. */
  totalScore: number;
}

export interface SSPScoreBreakdown {
  seatNo: number;
  duoPairs: number;
  collectorPoints: number;
  multiplierPoints: number;
  mermaidPoints: number;
  colorBonus: number;
  roundPoints: number;
}

export interface SSPRoundResult {
  roundNumber: number;
  endedBy: "stop" | "last_chance" | "deck_empty";
  winnerSeatNo: number | null;
  breakdowns: SSPScoreBreakdown[];
}

export type SSPPhase =
  | "drawing"
  | "playing"
  | "last_chance_turns"
  | "round_over"
  | "match_over";

export type SSPCommand =
  | { type: "DRAW_FROM_DECK"; keepIndex: 0 | 1; discardPile: 0 | 1 }
  | { type: "RESCUE_FROM_DISCARD"; discardPile: 0 | 1 }
  | { type: "PLAY_DUO"; cardIds: [string, string]; effect?: { discardPile?: 0 | 1; cardId?: string; targetSeatNo?: number } }
  | { type: "END_ROUND"; choice: "stop" | "last_chance" }
  | { type: "END_TURN" }
  | { type: "START_NEXT_ROUND" };

export interface SSPConfig {
  /** 2/3/4 players */
  maxPlayers: 2 | 3 | 4;
  /** Turn timer in seconds (0 = unlimited). */
  turnTimerSeconds: number;
}

export interface SSPState {
  config: SSPConfig;
  phase: SSPPhase;
  roundNumber: number;
  turnNumber: number;
  activeSeatNo: number;
  /** Remaining face-down deck */
  deck: SSPCard[];
  /** Two face-up discard piles (index 0 = left, index 1 = right). Last element = top. */
  discardPiles: SSPCard[][];
  players: SSPPlayerState[];
  /** Cumulative round history */
  roundHistory: SSPRoundResult[];
  lastRoundResult: SSPRoundResult | null;
  /** LAST CHANCE tracking */
  lastChanceAnnouncerSeatNo: number | null;
  lastChanceOpponents: number[];
  winnerSeatNo: number | null;
  lastActionLabel: string | null;
}

export interface SSPPlayerPublicView {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  handCount: number;
  /** Only populated for the viewer (or at round/match end) */
  hand: SSPCard[] | null;
  playedDuosCount: number;
  totalScore: number;
  /** Current round points for this player */
  roundPoints: number;
}

export interface SSPPlayerView {
  config: SSPConfig;
  phase: SSPPhase;
  roundNumber: number;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  deckCount: number;
  discardPiles: SSPCard[][];
  players: SSPPlayerPublicView[];
  myHand: SSPCard[];
  myPlayedDuos: SSPCard[];
  /** Total points this player has at the end of the round (hand + played + scoring). */
  myRoundPoints: number;
  canEndRound: boolean;
  lastRoundResult: SSPRoundResult | null;
  winnerSeatNo: number | null;
  /** Collector counts in hand (for display) */
  myCollectorCounts: Record<SSPCollectType, number>;
  /** Duo suit counts in hand (for display) */
  myDuoCounts: Record<string, number>;
  /** Whether it is the viewer's turn and they may act */
  isMyTurn: boolean;
  /** Last action banner text */
  lastActionLabel: string | null;
}

export const SSP_DUO_SUITS: SSPDuoSuit[] = ["crab", "boat", "fish", "swimmer_shark"];
export const SSP_COLLECT_TYPES: SSPCollectType[] = ["shell", "octopus", "penguin", "sailor"];
export const SSP_MULTIPLIER_TYPES: SSPMultiplierType[] = [
  "lighthouse",
  "school_of_fish",
  "penguin_colony",
  "captain",
];

/** Deck composition (58 cards total, matches physical game). */
export const SSP_DECK_COUNTS: Record<string, number> = {
  crab: 8,
  boat: 8,
  fish: 8,
  swimmer_shark: 6, // swimmer + shark pairs
  shell: 6,
  octopus: 5,
  penguin: 3,
  sailor: 2,
  lighthouse: 2,
  school_of_fish: 2,
  penguin_colony: 2,
  captain: 2,
  mermaid: 4,
};

/** Per-card display color by subtype (drives color bonus). */
export const SSP_SUBTYPE_COLOR: Record<string, SSPCardColor> = {
  crab: "red",
  boat: "blue",
  fish: "teal",
  swimmer_shark: "purple",
  shell: "pink",
  octopus: "orange",
  penguin: "yellow",
  sailor: "white",
  lighthouse: "white",
  school_of_fish: "blue",
  penguin_colony: "yellow",
  captain: "orange",
  mermaid: "white",
};

export function sspDeck(): SSPCard[] {
  const cards: SSPCard[] = [];
  let id = 0;
  const push = (type: SSPCardType, subtype: string) => {
    cards.push({ id: `c${id++}`, type, subtype, color: SSP_SUBTYPE_COLOR[subtype] ?? "white" });
  };
  // Duos
  for (let i = 0; i < SSP_DECK_COUNTS.crab; i++) push("duo", "crab");
  for (let i = 0; i < SSP_DECK_COUNTS.boat; i++) push("duo", "boat");
  for (let i = 0; i < SSP_DECK_COUNTS.fish; i++) push("duo", "fish");
  for (let i = 0; i < SSP_DECK_COUNTS.swimmer_shark; i++) push("duo", "swimmer_shark");
  // Collectors
  for (let i = 0; i < SSP_DECK_COUNTS.shell; i++) push("collector", "shell");
  for (let i = 0; i < SSP_DECK_COUNTS.octopus; i++) push("collector", "octopus");
  for (let i = 0; i < SSP_DECK_COUNTS.penguin; i++) push("collector", "penguin");
  for (let i = 0; i < SSP_DECK_COUNTS.sailor; i++) push("collector", "sailor");
  // Multipliers
  for (let i = 0; i < SSP_DECK_COUNTS.lighthouse; i++) push("multiplier", "lighthouse");
  for (let i = 0; i < SSP_DECK_COUNTS.school_of_fish; i++) push("multiplier", "school_of_fish");
  for (let i = 0; i < SSP_DECK_COUNTS.penguin_colony; i++) push("multiplier", "penguin_colony");
  for (let i = 0; i < SSP_DECK_COUNTS.captain; i++) push("multiplier", "captain");
  // Mermaids
  for (let i = 0; i < SSP_DECK_COUNTS.mermaid; i++) push("mermaid", "mermaid");
  return cards;
}

/** Points for a collector based on total count (hand + played) of that type. */
export function collectorPoints(type: SSPCollectType, count: number): number {
  switch (type) {
    case "shell":
      return [0, 0, 2, 4, 6, 8, 10][Math.min(6, Math.max(0, count))] ?? 0;
    case "octopus":
      return [0, 0, 3, 6, 9, 12][Math.min(5, Math.max(0, count))] ?? 0;
    case "penguin":
      return [0, 1, 3, 5][Math.min(3, Math.max(0, count))] ?? 0;
    case "sailor":
      return [0, 0, 5][Math.min(2, Math.max(0, count))] ?? 0;
  }
}
