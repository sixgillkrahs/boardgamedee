export type ArkMapId = "map_a" | "map_0" | "map_1" | "map_3";

export type ArkMapSelection = ArkMapId | "random_asymmetric";

export type ArkSetupMode = "standard" | "draft";

export type ArkSoloDifficulty = "standard" | "hard";

export interface ArkConfig {
  mapSelection: ArkMapSelection;
  setupMode: ArkSetupMode;
  interactiveEffects: boolean;
  soloDifficulty: ArkSoloDifficulty;
  turnTimerSeconds: number | null;
}

export type ArkActionId =
  | "cards"
  | "build"
  | "animals"
  | "sponsors"
  | "association";

export type ArkContinent =
  | "africa"
  | "americas"
  | "asia"
  | "australia"
  | "europe";

export type ArkSpeciesTag =
  | "predator"
  | "herbivore"
  | "bird"
  | "reptile"
  | "primate"
  | "bear"
  | "petting";

export type ArkIconTag =
  | ArkContinent
  | ArkSpeciesTag
  | "science"
  | "water"
  | "rock";

export type ArkBuildingKind =
  | "enclosure_1"
  | "enclosure_2"
  | "enclosure_3"
  | "enclosure_4"
  | "enclosure_5"
  | "kiosk"
  | "pavilion"
  | "reptile_house"
  | "large_bird_aviary"
  | "petting_zoo";

export interface HexCoord {
  q: number;
  r: number;
}

export type HexTerrain = "grass" | "water" | "rock" | "void";

export type HexBonusType =
  | "none"
  | "money_5"
  | "x_token"
  | "reputation_1"
  | "appeal_2"
  | "card_snap"
  | "conservation_1"
  | "silver_lake_2"
  | "tower_appeal_2";

export interface ArkMapHex {
  q: number;
  r: number;
  terrain: HexTerrain;
  bonus: HexBonusType;
  requiresUpgrade?: boolean;
}

export interface ArkMapDefinition {
  id: ArkMapId;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  specialPowerVi: string;
  cols: number;
  rows: number;
  hexes: ArkMapHex[];
}

export interface PlacedBuilding {
  id: string;
  kind: ArkBuildingKind;
  size: number;
  variantIndex: number;
  rotation: number;
  flipped: boolean;
  anchor: HexCoord;
  cells: HexCoord[];
  /** Animal card IDs currently housed here. Standard enclosures hold at most 1; special enclosures track slot sum. */
  occupantCardIds: string[];
  /** Used slots inside Reptile House / Large Bird Aviary / Petting Zoo */
  usedCapacity: number;
  maxCapacity: number;
}

export type ArkAbilityId =
  | "none"
  | "clever"
  | "pouch"
  | "snap"
  | "pack"
  | "hunter"
  | "flock"
  | "sprint"
  | "sun_bathing"
  | "full_throated"
  | "digging"
  | "determine"
  | "multiplier_cards"
  | "multiplier_build"
  | "multiplier_animals"
  | "multiplier_sponsors"
  | "multiplier_association"
  | "venom"
  | "constriction"
  | "pilfering"
  | "hypnosis"
  | "extra_money"
  | "extra_appeal"
  | "extra_conservation"
  | "extra_reputation"
  | "extra_x_token"
  | "release_bonus";

export interface ArkCardRequirement {
  icon: ArkIconTag;
  count: number;
}

export interface ArkAnimalCard {
  id: string;
  kind: "animal";
  number: number;
  nameVi: string;
  nameEn: string;
  spriteKey: string;
  cost: number;
  enclosureSize: number;
  needsWaterAdj?: boolean;
  needsRockAdj?: boolean;
  specialEnclosure?: "reptile_house" | "large_bird_aviary" | "petting_zoo";
  specialSlotSize?: number;
  continents: ArkContinent[];
  species: ArkSpeciesTag[];
  requirements: ArkCardRequirement[];
  reputationReq?: number;
  appeal: number;
  conservation: number;
  reputation: number;
  ability: ArkAbilityId;
  abilityValue?: number;
  /** Optional custom image URL for individual card art */
  customArtUrl?: string;
  abilityVi: string;
  soloAbilityVi?: string;
}

export interface ArkSponsorCard {
  id: string;
  kind: "sponsor";
  number: number;
  nameVi: string;
  nameEn: string;
  spriteKey: string;
  level: number; // required Sponsors action strength (1..6)
  icons: ArkIconTag[];
  requirements: ArkCardRequirement[];
  reputationReq?: number;
  /** Optional upgraded Action Card II requirement (e.g. Cards II for #219 Diversity Researcher) */
  requiresUpgradedAction?: ArkActionId;
  appeal: number;
  conservation: number;
  reputation: number;
  immediateMoney?: number;
  immediateXTokens?: number;
  breakIncomeMoney?: number;
  breakIncomeAppeal?: number;
  /** Ongoing discount or bonus key */
  passiveKey?:
    | "discount_africa"
    | "discount_americas"
    | "discount_asia"
    | "discount_australia"
    | "discount_europe"
    | "discount_predator"
    | "discount_herbivore"
    | "discount_bird"
    | "discount_reptile"
    | "discount_primate"
    | "kiosk_bonus"
    | "science_appeal"
    | "immediate_appeal_per_herbivore"
    | "break_money_per_herbivore_tiers"
    | "break_money_per_primate_tiers"
    | "pinball_arcade"
    | "diversity_researcher"
    | "endgame_conservation_per_science"
    | "endgame_appeal_per_sponsor"
    | "endgame_appeal_per_continent";
  passiveValue?: number;
  /** Optional custom image URL for individual card art */
  customArtUrl?: string;
  abilityVi: string;
}

export type ArkProjectGoalKind =
  | "continent"
  | "species"
  | "science"
  | "release_continent"
  | "release_species"
  | "habitat_variety"
  | "sponsors_count";

export interface ArkProjectTier {
  requiredCount: number;
  conservationReward: number;
}

export interface ArkConservationProjectCard {
  id: string;
  kind: "project";
  number: number;
  isBaseProject: boolean;
  nameVi: string;
  nameEn: string;
  spriteKey: string;
  goalKind: ArkProjectGoalKind;
  targetIcon?: ArkIconTag;
  tiers: [ArkProjectTier, ArkProjectTier, ArkProjectTier];
  descriptionVi: string;
}

export type ArkZooCard =
  | ArkAnimalCard
  | ArkSponsorCard
  | ArkConservationProjectCard;

export interface ArkFinalScoringCard {
  id: string;
  nameVi: string;
  nameEn: string;
  spriteKey: string;
  scoringKind:
    | "large_animals"
    | "small_animals"
    | "continents_diversity"
    | "species_diversity"
    | "science_icons"
    | "water_rock_buildings"
    | "sponsors_played"
    | "filled_enclosures";
  thresholds: [number, number, number, number]; // counts for 1, 2, 3, 4 Conservation points
  descriptionVi: string;
}

export type ArkUniversityId =
  | "science_2"
  | "reputation_2_hand_5"
  | "science_1_reputation_1";

export type ArkConservationRewardId =
  | "upgrade_action"
  | "extra_worker"
  | "partner_zoo_free"
  | "snap_free"
  | "money_5_per_break"
  | "x_token_3"
  | "money_12";

export interface ArkActionSlotState {
  id: ArkActionId;
  upgraded: boolean;
  venomTokens: number;
  constrictionTokens: number;
  multiplierActive: boolean;
}

export interface ArkPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  mapId: ArkMapId;
  money: number;
  appeal: number;
  conservation: number;
  reputation: number;
  xTokens: number;
  workersTotal: number;
  workersAvailable: number;
  handLimit: number;
  breakMoneyBonus: number;
  /** Ordered slots index 0..4 => strength 1..5 */
  actionOrder: ArkActionSlotState[];
  handCardIds: string[];
  finalScoringCardIds: string[];
  playedAnimalIds: string[];
  playedSponsorIds: string[];
  releasedAnimalIds: string[];
  partnerZoos: ArkContinent[];
  universities: ArkUniversityId[];
  buildings: PlacedBuilding[];
  /** Set of "q,r" strings whose placement bonus was already claimed */
  claimedBonusKeys: string[];
  /** Which conservation milestones (2, 5, 8, 10) have been triggered */
  claimedConservationMilestones: number[];
  /** Which reputation milestones (5, 8, 10, 12, 15) have been triggered */
  claimedReputationMilestones: number[];
  /** Donations made (cost 2, 5, 7, 10, 12) */
  donationsMade: number;
  /** Setup draft/keep state */
  setupPendingCardIds: string[];
  setupKeptCardIds: string[];
  setupReady: boolean;
  /** Break simultaneous discard tracking */
  breakDiscardNeeded: number;
}

export interface ArkActiveProjectSlot {
  cardId: string;
  /** seatNo occupying tier 0 (lowest), 1 (mid), 2 (highest), or null */
  tierOwners: [number | null, number | null, number | null];
}

export interface ArkAssociationBoard {
  partnerZoosAvailable: ArkContinent[];
  universitiesAvailable: ArkUniversityId[];
  donationsCount: number;
  activeProjects: ArkActiveProjectSlot[];
  /** Which association tasks have a worker from which seat this cycle */
  workerPlacements: {
    reputation: number[];
    partnerZoo: number[];
    university: number[];
    conservation: number[];
    donation: number[];
  };
}

export type ArkPendingChoice =
  | {
      type: "discard_cards";
      seatNo: number;
      count: number;
      reason: string;
    }
  | {
      type: "snap_display";
      seatNo: number;
      maxSlotIndex: number; // 0..5 (0-based, up to reputation or 5 for any)
      reason: string;
    }
  | {
      type: "choose_conservation_reward";
      seatNo: number;
      milestone: number;
      availableRewards: ArkConservationRewardId[];
    }
  | {
      type: "choose_upgrade_action";
      seatNo: number;
      reason: string;
    }
  | {
      type: "choose_partner_zoo_free";
      seatNo: number;
      reason: string;
    }
  | {
      type: "discard_final_scoring";
      seatNo: number;
    }
  | {
      type: "choose_interactive_target";
      seatNo: number;
      ability: "venom" | "constriction" | "pilfering" | "hypnosis";
      strength: number;
      cardNameVi: string;
    }
  | {
      type: "continue_build";
      seatNo: number;
      remainingSize: number;
      alreadyBuiltKinds: ArkBuildingKind[];
    }
  | {
      type: "continue_animals";
      seatNo: number;
      remainingPlays: number;
    }
  | {
      type: "continue_sponsors";
      seatNo: number;
      remainingStrength: number;
    }
  | {
      type: "choose_pouch_cards";
      seatNo: number;
      maxCards: number;
    }
  | {
      type: "choose_clever_action";
      seatNo: number;
    };

export type ArkPhase =
  | "setup_keep"
  | "setup_draft"
  | "playing"
  | "break_discard"
  | "finished";

export interface ArkUndoSnapshot {
  players: ArkPlayerState[];
  displayCardIds: (string | null)[];
  deckCardIds: string[];
  discardCardIds: string[];
  breakRemaining: number;
  association: ArkAssociationBoard;
  availableConservationRewards: ArkConservationRewardId[];
  pendingQueue: ArkPendingChoice[];
  endgameTriggeredBySeatNo: number | null;
  finalTurnsRemainingSeats: number[];
  soloTurnsRemaining: number;
  soloBreakSchedule: number[];
  soloTurnsInCycle: number;
}

export interface ArkFinalScoreBreakdown {
  seatNo: number;
  displayName: string;
  appeal: number;
  conservation: number;
  finalScoringConservation: number;
  sponsorEndgameAppeal: number;
  sponsorEndgameConservation: number;
  appealTarget: number;
  totalScore: number;
  money: number;
  wonSolo?: boolean;
}

export interface ArkState {
  config: ArkConfig;
  phase: ArkPhase;
  round: number;
  turnNumber: number;
  activeSeatNo: number;
  firstPlayerSeatNo: number;
  players: ArkPlayerState[];
  displayCardIds: (string | null)[];
  deckCardIds: string[];
  discardCardIds: string[];
  breakMax: number;
  breakRemaining: number;
  breakCount: number;
  association: ArkAssociationBoard;
  availableConservationRewards: ArkConservationRewardId[];
  pendingQueue: ArkPendingChoice[];
  /** Draft round 1 (4 cards) or 2 (4 cards) */
  draftRound: number;
  draftPassStep: number;
  /** End-game state */
  endgameTriggeredBySeatNo: number | null;
  finalTurnsRemainingSeats: number[];
  /** Solo mode official 27-turn tracker */
  isSolo: boolean;
  soloTurnsRemaining: number;
  soloBreakSchedule: number[];
  soloTurnsInCycle: number;
  /** Step-by-step Undo within the active turn (cleared on hidden info reveal or turn end) */
  turnUndoStack: ArkUndoSnapshot[];
  undoLocked: boolean;
  /** Deterministic RNG state for pure replay/testing */
  rngSeed: number;
  /** Final scoring results when phase === "finished" */
  finalScores: ArkFinalScoreBreakdown[] | null;
  winnerSeatNos: number[];
  lastActionSummary: string;
}

export type ArkCommand =
  | {
      type: "SETUP_KEEP_CARDS";
      cardIds: string[];
    }
  | {
      type: "SETUP_DRAFT_PICK";
      cardId: string;
    }
  | {
      type: "ACTION_CARDS";
      xTokensSpent?: number;
      mode: "draw" | "snap";
      displaySlotIndex?: number; // for snap or drawing from display within reputation
      drawFromDisplaySlots?: number[]; // optional display slot indices (0..reputation)
    }
  | {
      type: "ACTION_BUILD";
      xTokensSpent?: number;
      buildingKind: ArkBuildingKind;
      variantIndex: number;
      rotation: number;
      flipped: boolean;
      anchor: HexCoord;
    }
  | {
      type: "CONTINUE_BUILD_PLACE";
      buildingKind: ArkBuildingKind;
      variantIndex: number;
      rotation: number;
      flipped: boolean;
      anchor: HexCoord;
    }
  | {
      type: "FINISH_MULTI_STEP";
    }
  | {
      type: "ACTION_ANIMALS";
      xTokensSpent?: number;
      cardId: string;
      fromDisplaySlot?: number; // Animals II allows playing from Display within Reputation (+cost)
      enclosureId: string;
    }
  | {
      type: "CONTINUE_ANIMALS_PLAY";
      cardId: string;
      fromDisplaySlot?: number;
      enclosureId: string;
    }
  | {
      type: "ACTION_SPONSORS";
      xTokensSpent?: number;
      mode: "play" | "break";
      cardId?: string;
      fromDisplaySlot?: number;
    }
  | {
      type: "CONTINUE_SPONSORS_PLAY";
      cardId: string;
      fromDisplaySlot?: number;
    }
  | {
      type: "ACTION_ASSOCIATION";
      xTokensSpent?: number;
      task:
        | "reputation"
        | "partner_zoo"
        | "university"
        | "conservation_project";
      partnerZooContinent?: ArkContinent;
      universityId?: ArkUniversityId;
      projectCardId?: string;
      projectFromHand?: boolean;
      projectTierIndex?: 0 | 1 | 2;
      releaseAnimalId?: string;
      donate?: boolean;
    }
  | {
      type: "TAKE_X_TOKEN";
      actionId: ArkActionId;
    }
  | {
      type: "RESOLVE_DISCARD";
      cardIds: string[];
    }
  | {
      type: "RESOLVE_SNAP_DISPLAY";
      displaySlotIndex: number; // -1 to take top of deck
    }
  | {
      type: "RESOLVE_CONSERVATION_REWARD";
      rewardId: ArkConservationRewardId;
    }
  | {
      type: "RESOLVE_UPGRADE_ACTION";
      actionId: ArkActionId;
    }
  | {
      type: "RESOLVE_PARTNER_ZOO_FREE";
      continent: ArkContinent;
    }
  | {
      type: "RESOLVE_DISCARD_FINAL_SCORING";
      discardCardId: string;
    }
  | {
      type: "RESOLVE_INTERACTIVE_TARGET";
      targetSeatNo: number;
      targetActionId?: ArkActionId;
      pilferMode?: "money" | "card";
    }
  | {
      type: "RESOLVE_POUCH";
      cardIds: string[];
    }
  | {
      type: "RESOLVE_CLEVER";
      actionId: ArkActionId;
    }
  | {
      type: "BREAK_DISCARD";
      cardIds: string[];
    }
  | {
      type: "UNDO_STEP";
    };

export interface ArkPublicPlayerView {
  seatNo: number;
  actorId: string;
  displayName: string;
  mapId: ArkMapId;
  money: number;
  appeal: number;
  conservation: number;
  reputation: number;
  xTokens: number;
  workersTotal: number;
  workersAvailable: number;
  handLimit: number;
  handCount: number;
  finalScoringCount: number;
  breakMoneyBonus: number;
  actionOrder: ArkActionSlotState[];
  playedAnimalIds: string[];
  playedSponsorIds: string[];
  releasedAnimalIds: string[];
  partnerZoos: ArkContinent[];
  universities: ArkUniversityId[];
  buildings: PlacedBuilding[];
  claimedBonusKeys: string[];
  donationsMade: number;
  setupReady: boolean;
  breakDiscardNeeded: number;
  /** Only populated for viewerSeatNo (or everyone when phase === "finished") */
  handCardIds?: string[];
  finalScoringCardIds?: string[];
  setupPendingCardIds?: string[];
  setupKeptCardIds?: string[];
}

export interface ArkPlayerView {
  config: ArkConfig;
  phase: ArkPhase;
  round: number;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  players: ArkPublicPlayerView[];
  displayCardIds: (string | null)[];
  deckCount: number;
  discardCount: number;
  topDiscardId: string | null;
  breakMax: number;
  breakRemaining: number;
  breakCount: number;
  association: ArkAssociationBoard;
  availableConservationRewards: ArkConservationRewardId[];
  activePendingChoice: ArkPendingChoice | null;
  pendingCount: number;
  draftRound: number;
  draftPassStep: number;
  endgameTriggeredBySeatNo: number | null;
  finalTurnsRemainingSeats: number[];
  isSolo: boolean;
  soloTurnsRemaining: number;
  soloBreakSchedule: number[];
  soloTurnsInCycle: number;
  canUndo: boolean;
  undoLocked: boolean;
  finalScores: ArkFinalScoreBreakdown[] | null;
  winnerSeatNos: number[];
  lastActionSummary: string;
}
