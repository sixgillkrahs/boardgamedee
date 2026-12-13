export type FridayDifficulty = 1 | 2 | 3 | 4;

export type FridayPhase = "green" | "yellow" | "red" | "pirates";

export type FridayAbilityId =
  | "none"
  | "life_plus_1"
  | "life_plus_2"
  | "card_plus_1"
  | "card_plus_2"
  | "destroy"
  | "double"
  | "copy"
  | "exchange_1"
  | "exchange_2"
  | "below_pile"
  | "sort_3"
  | "phase_minus_1";

export type FridayAgingEffect =
  | "none"
  | "stop"
  | "lose_life_1"
  | "lose_life_2"
  | "highest_zero";

export type FridayPirateSpecial =
  | "none"
  | "extra_card_cost_2"
  | "plus_2_per_aging"
  | "half_cards_count"
  | "each_card_plus_1"
  | "remaining_hazards";

export type FridayTier = 1 | 2 | 3 | 4 | 5;

export interface FridayFightingCard {
  uid: string;
  templateId: string;
  kind: "robinson" | "knowledge" | "aging";
  nameVi: string;
  fightValue: number;
  ability: FridayAbilityId;
  agingEffect: FridayAgingEffect;
  destroyCost: 1 | 2;
  tier?: FridayTier;
}

export interface FridayPlayedCard {
  card: FridayFightingCard;
  slot: "free" | "paid";
  abilityUsed: boolean;
  doubled: boolean;
  copiedFromUid?: string;
  zeroedByScared?: boolean;
}

export interface FridayHazardCard {
  uid: string;
  templateId: string;
  tier: FridayTier;
  hazardNameVi: string;
  freeCards: number;
  /** [green, yellow, red] hazard strength targets */
  hazardValues: [number, number, number];
  rewardNameVi: string;
  rewardFightValue: number;
  rewardAbility: FridayAbilityId;
}

export interface FridayPirateCard {
  id: string;
  nameVi: string;
  freeCards: number;
  hazardValue: number;
  special: FridayPirateSpecial;
  specialDescVi: string;
}

export type FridayPendingAbility =
  | {
      kind: "destroy" | "double" | "copy" | "below_pile";
      sourceUid: string;
    }
  | {
      kind: "exchange";
      sourceUid: string;
      remaining: number;
    }
  | {
      kind: "sort_3";
      sourceUid: string;
      cards: FridayFightingCard[];
      discardedUid: string | null;
    };

export type FridayStep =
  | "ChooseHazardStep"
  | "ChoosePirateStep"
  | "FightStep"
  | "DestroyCardsStep"
  | "MatchOver";

export type FridayAnimKind =
  | "draw"
  | "paid_draw"
  | "ability"
  | "win_hazard"
  | "lose_hazard"
  | "destroy"
  | "aging"
  | "phase_up"
  | "win_pirate"
  | "victory"
  | "defeat";

export interface FridayAnimEvent {
  id: number;
  kind: FridayAnimKind;
  labelVi: string;
  deltaLife?: number;
  cardUid?: string;
}

export interface FridayScoreBreakdown {
  fightingSum: number;
  agingCount: number;
  agingPenalty: number;
  piratesDefeated: number;
  pirateBonus: number;
  remainingLife: number;
  lifeBonus: number;
  unbeatenHazards: number;
  hazardPenalty: number;
  total: number;
}

export interface FridayConfig {
  difficulty: FridayDifficulty;
}

export type FridayCommand =
  | { type: "CHOOSE_HAZARD"; hazardUid: string }
  | { type: "SKIP_LAST_HAZARD" }
  | { type: "CHOOSE_PIRATE"; pirateId: string }
  | { type: "DRAW_CARD" }
  | { type: "DRAW_ALL_FREE" }
  | { type: "ACTIVATE_ABILITY"; cardUid: string }
  | { type: "SELECT_ABILITY_TARGET"; targetUid: string }
  | { type: "FINISH_EXCHANGE" }
  | { type: "CANCEL_ABILITY" }
  | { type: "SORT_3_DISCARD"; cardUid: string }
  | { type: "SORT_3_CONFIRM"; orderedUids: string[] }
  | { type: "RESOLVE_FIGHT" }
  | { type: "DESTROY_CARD"; cardUid: string }
  | { type: "FINISH_DESTROY" }
  | { type: "CONCEDE_FIGHT" };

export interface FridayFightSummary {
  rawFightTotal: number;
  effectiveFightTotal: number;
  targetHazardValue: number;
  deficit: number;
  isWinning: boolean;
  endOfFightLifePenalty: number;
  extraCardLifeCost: number;
  freeSlotsRemaining: number;
  paidSlotsCount: number;
  effectivePhase: FridayPhase;
  phaseStepsReduced: number;
  halvedCardLimit: number | null;
  countedUids: string[];
  zeroedUids: string[];
  stopTriggered: boolean;
  effectiveFreeCardsAllowed: number;
}

export interface FridayState {
  config: FridayConfig;
  step: FridayStep;
  phase: FridayPhase;
  phaseReductionCount: number;
  turnNumber: number;
  seatNo: number;
  playerName: string;
  life: number;
  maxLife: number;
  robinsonDeck: FridayFightingCard[];
  robinsonDiscard: FridayFightingCard[];
  agingDeck: FridayFightingCard[];
  hazardDeck: FridayHazardCard[];
  hazardDiscard: FridayHazardCard[];
  hazardChoices: FridayHazardCard[];
  activeHazard: FridayHazardCard | null;
  pirates: FridayPirateCard[];
  defeatedPirateIds: string[];
  activePirate: FridayPirateCard | null;
  playedCards: FridayPlayedCard[];
  freeDrawsUsed: number;
  freeDrawBonus: number;
  stopTriggered: boolean;
  pendingAbility: FridayPendingAbility | null;
  destroyBudget: number;
  destroyedCount: number;
  outcome: "victory" | "defeat" | null;
  defeatReasonVi: string | null;
  scoreBreakdown: FridayScoreBreakdown | null;
  recentAnims: FridayAnimEvent[];
  lastActionSummaryVi: string;
  actionSeq: number;
  rngState: number;
}

export interface FridayPlayerView {
  config: FridayConfig;
  step: FridayStep;
  phase: FridayPhase;
  turnNumber: number;
  life: number;
  maxLife: number;
  robinsonDeckCount: number;
  robinsonDiscardCount: number;
  agingDeckCount: number;
  hazardDeckCount: number;
  hazardDiscardCount: number;
  robinsonDeckCards: FridayFightingCard[];
  robinsonDiscardCards: FridayFightingCard[];
  hazardChoices: FridayHazardCard[];
  activeHazard: FridayHazardCard | null;
  pirates: FridayPirateCard[];
  defeatedPirateIds: string[];
  activePirate: FridayPirateCard | null;
  playedCards: FridayPlayedCard[];
  fightSummary: FridayFightSummary | null;
  pendingAbility: FridayPendingAbility | null;
  destroyBudget: number;
  destroyedCount: number;
  outcome: "victory" | "defeat" | null;
  defeatReasonVi: string | null;
  scoreBreakdown: FridayScoreBreakdown | null;
  recentAnims: FridayAnimEvent[];
  lastActionSummaryVi: string;
  actionSeq: number;
}
