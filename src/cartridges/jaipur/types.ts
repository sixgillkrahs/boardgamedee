export type JaipurGoodType =
  | "diamond"
  | "gold"
  | "silver"
  | "cloth"
  | "spice"
  | "leather";

export type JaipurCardType = JaipurGoodType | "camel";

export type JaipurBonusTier = 3 | 4 | 5;

export interface JaipurCard {
  id: string;
  type: JaipurCardType;
}

export interface JaipurBonusToken {
  id: string;
  tier: JaipurBonusTier;
  value: number;
}

export interface JaipurGoodsToken {
  id: string;
  good: JaipurGoodType;
  value: number;
}

export interface JaipurConfig {
  /** Official Jaipur is Best-of-3 (first to 2 Seals of Excellence). Quick mode allows 1 Seal. */
  sealsToWin: 1 | 2;
  /** Optional turn timer in seconds (0 = unlimited). */
  turnTimerSeconds: 0 | 45 | 60;
  /** Bot intelligence preset when playing with AI seats. */
  botDifficulty: "normal" | "hard";
}

export type JaipurPhase = "playing" | "round_over" | "match_over";

export interface JaipurLastActionSummary {
  seatNo: number;
  kind: "take_single" | "take_camels" | "exchange" | "sell" | "round_start";
  labelVi: string;
  cardsTaken?: JaipurCardType[];
  cardsGiven?: JaipurCardType[];
  marketIndices?: number[];
  soldGood?: JaipurGoodType;
  soldCount?: number;
  earnedGoodsPoints?: number;
  earnedTokenValues?: number[];
  earnedBonusTier?: JaipurBonusTier | null;
  timestampMs: number;
}

export interface JaipurPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  /** Non-camel good cards in hand (max 7). */
  hand: JaipurCard[];
  /** Number of camels in this player's herd (public info). */
  camelCount: number;
  /** Goods tokens earned in the current round. */
  goodsTokens: JaipurGoodsToken[];
  /** Secret bonus tokens earned in the current round (values hidden from opponent until round end). */
  bonusTokens: JaipurBonusToken[];
  /** Seals of Excellence won across rounds (first to sealsToWin wins the match). */
  seals: number;
  /** Ready flag during round_over to start next round. */
  readyForNextRound: boolean;
}

export interface JaipurRoundPlayerBreakdown {
  seatNo: number;
  displayName: string;
  goodsPoints: number;
  goodsTokenCount: number;
  bonusPoints: number;
  bonusTokenCount: number;
  bonusTokensRevealed: JaipurBonusToken[];
  camelCount: number;
  camelBonus: number;
  totalPoints: number;
}

export interface JaipurRoundSummary {
  roundNumber: number;
  endReason: "three_piles_empty" | "deck_exhausted";
  winnerSeatNo: number;
  tiebreakerUsed: "points" | "bonus_tokens" | "goods_tokens" | "defender";
  camelTokenSeatNo: number | null;
  players: JaipurRoundPlayerBreakdown[];
}

export interface JaipurState {
  config: JaipurConfig;
  phase: JaipurPhase;
  roundNumber: number;
  turnNumber: number;
  activeSeatNo: number;
  startingSeatNo: number;
  /** Deterministic PRNG state for reproducible shuffles & bot decisions */
  rngState: number;
  /** Remaining face-down deck */
  deck: JaipurCard[];
  /** Face-up discard pile of sold goods in the current round (last element = top visible card) */
  discardPile: JaipurCard[];
  /** 5 face-up cards in the central bazaar market */
  market: JaipurCard[];
  /** Remaining stacked goods tokens (index 0 = top / highest value) */
  goodsTokens: Record<JaipurGoodType, JaipurGoodsToken[]>;
  /** Remaining face-down bonus tokens per tier (index 0 = next to draw) */
  bonusTokens: Record<JaipurBonusTier, JaipurBonusToken[]>;
  /** Players (always 2 seats: seatNo 1 and seatNo 2) */
  players: [JaipurPlayerState, JaipurPlayerState];
  /** History of completed rounds */
  roundHistory: JaipurRoundSummary[];
  /** Most recent completed round summary (shown on round_over / match_over) */
  lastRoundSummary: JaipurRoundSummary | null;
  /** Last action banner / animation cue */
  lastAction: JaipurLastActionSummary | null;
  /** Winner seat number when phase === "match_over" */
  winnerSeatNo: number | null;
}

export type JaipurCommand =
  | {
      type: "TAKE_SINGLE_GOOD";
      marketIndex: number;
    }
  | {
      type: "TAKE_ALL_CAMELS";
    }
  | {
      type: "EXCHANGE_CARDS";
      /** Indices in market (all must be non-camel goods, length >= 2) */
      marketIndices: number[];
      /** Indices in player's hand to give back */
      handIndices: number[];
      /** Number of camels from player's herd to give back */
      giveCamels: number;
    }
  | {
      type: "SELL_GOODS";
      good: JaipurGoodType;
      /** How many cards of this good to sell from hand */
      count: number;
    }
  | {
      type: "START_NEXT_ROUND";
    };

export interface JaipurPlayerPublicView {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  handCount: number;
  /** Only populated for the viewer (or when round_over / match_over) */
  hand: JaipurCard[] | null;
  camelCount: number;
  goodsTokens: JaipurGoodsToken[];
  goodsPoints: number;
  /** Bonus tokens: value is visible to self or at round/match end, null for opponent during play */
  bonusTokens: Array<{
    id: string;
    tier: JaipurBonusTier;
    value: number | null;
  }>;
  /** Total known points (self includes bonus values; opponent during play is goodsPoints only) */
  knownPoints: number;
  seals: number;
  readyForNextRound: boolean;
}

export interface JaipurPlayerView {
  config: JaipurConfig;
  phase: JaipurPhase;
  roundNumber: number;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  deckCount: number;
  discardCount: number;
  topDiscard: JaipurCard | null;
  market: JaipurCard[];
  goodsTokens: Record<JaipurGoodType, JaipurGoodsToken[]>;
  bonusTokenCounts: Record<JaipurBonusTier, number>;
  emptyGoodsPilesCount: number;
  players: [JaipurPlayerPublicView, JaipurPlayerPublicView];
  roundHistory: JaipurRoundSummary[];
  lastRoundSummary: JaipurRoundSummary | null;
  lastAction: JaipurLastActionSummary | null;
  winnerSeatNo: number | null;
}

export const JAIPUR_GOODS_ORDER: JaipurGoodType[] = [
  "diamond",
  "gold",
  "silver",
  "cloth",
  "spice",
  "leather",
];

export interface JaipurGoodMeta {
  type: JaipurGoodType;
  nameVi: string;
  nameEn: string;
  shortVi: string;
  deckCount: number;
  minSell: 1 | 2;
  tokenValues: number[];
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  badgeTextHex: string;
}

export const JAIPUR_GOOD_META: Record<JaipurGoodType, JaipurGoodMeta> = {
  diamond: {
    type: "diamond",
    nameVi: "Kim Cương",
    nameEn: "Diamonds",
    shortVi: "Kim Cương",
    deckCount: 6,
    minSell: 2,
    tokenValues: [7, 7, 5, 5, 5],
    primaryHex: "#B91C1C",
    secondaryHex: "#7F1D1D",
    accentHex: "#FCA5A5",
    badgeTextHex: "#FEF2F2",
  },
  gold: {
    type: "gold",
    nameVi: "Vàng Ròng",
    nameEn: "Gold",
    shortVi: "Vàng",
    deckCount: 6,
    minSell: 2,
    tokenValues: [6, 6, 5, 5, 5],
    primaryHex: "#D97706",
    secondaryHex: "#92400E",
    accentHex: "#FDE68A",
    badgeTextHex: "#FFFBEB",
  },
  silver: {
    type: "silver",
    nameVi: "Bạc Khối",
    nameEn: "Silver",
    shortVi: "Bạc",
    deckCount: 6,
    minSell: 2,
    tokenValues: [5, 5, 5, 5, 5],
    primaryHex: "#475569",
    secondaryHex: "#1E293B",
    accentHex: "#CBD5E1",
    badgeTextHex: "#F8FAFC",
  },
  cloth: {
    type: "cloth",
    nameVi: "Vải Lụa",
    nameEn: "Cloth",
    shortVi: "Lụa",
    deckCount: 8,
    minSell: 1,
    tokenValues: [5, 3, 3, 2, 2, 1, 1],
    primaryHex: "#7E22CE",
    secondaryHex: "#4C1D95",
    accentHex: "#E9D5FF",
    badgeTextHex: "#FAF5FF",
  },
  spice: {
    type: "spice",
    nameVi: "Gia Vị",
    nameEn: "Spice",
    shortVi: "Gia Vị",
    deckCount: 8,
    minSell: 1,
    tokenValues: [5, 3, 3, 2, 2, 1, 1],
    primaryHex: "#15803D",
    secondaryHex: "#14532D",
    accentHex: "#BBF7D0",
    badgeTextHex: "#F0FDF4",
  },
  leather: {
    type: "leather",
    nameVi: "Da Thuộc",
    nameEn: "Leather",
    shortVi: "Da",
    deckCount: 10,
    minSell: 1,
    tokenValues: [4, 3, 2, 1, 1, 1, 1, 1, 1],
    primaryHex: "#9A5B25",
    secondaryHex: "#5C3311",
    accentHex: "#FDBA74",
    badgeTextHex: "#FFF7ED",
  },
};

export const JAIPUR_CAMEL_DECK_COUNT = 11;
export const JAIPUR_HAND_LIMIT = 7;
export const JAIPUR_MARKET_SIZE = 5;
export const JAIPUR_CAMEL_BONUS_POINTS = 5;

/** Exact official 18 bonus token distribution: 7×(3-card), 6×(4-card), 5×(5-card) */
export const JAIPUR_BONUS_VALUES: Record<JaipurBonusTier, number[]> = {
  3: [1, 1, 2, 2, 2, 3, 3],
  4: [4, 4, 5, 5, 6, 6],
  5: [8, 8, 9, 9, 10],
};
