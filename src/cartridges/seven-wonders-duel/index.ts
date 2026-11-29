import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import {
  AGE_1_CARDS,
  AGE_2_CARDS,
  AGE_3_CARDS,
  ALL_CARDS_BY_ID,
  ALL_DIVINITIES,
  ALL_DIVINITIES_BY_ID,
  ALL_PROGRESS_TOKENS,
  ALL_PROGRESS_TOKENS_BY_ID,
  ALL_WONDERS,
  ALL_WONDERS_BY_ID,
  GRAND_TEMPLE_CARDS,
  GUILD_CARDS,
  MYTHOLOGY_META,
  type CardColor,
  type ChainSymbol,
  type DivinityId,
  type MythologyType,
  type ProgressTokenId,
  type ResourceCost,
  type ResourceType,
  type ScienceSymbol,
  type SwdCardDef,
  type SwdWonderDef,
} from "./data";
import { AGE_STRUCTURES } from "./structures";

export * from "./data";
export * from "./structures";

// ============================================================================
// CONFIGURATION & STATE TYPES
// ============================================================================

export type SwdDraftMode = "snake" | "random";

export interface SwdConfig {
  draftMode: SwdDraftMode;
  /** Toggle 7 Wonders Duel: Pantheon expansion (15 Divinities + Gate, 5 Grand Temples, 2 Wonders, 3 Progress Tokens) */
  pantheon: boolean;
  timers: {
    turnSeconds: number;
    draftSeconds: number;
  };
}

export type SwdStep =
  | "WonderDraftStep"
  | "TurnStep"
  | "ChooseProgressTokenStep"
  | "GreatLibraryStep"
  | "MausoleumStep"
  | "DestroyCardStep"
  | "ChooseAgeStarterStep"
  | "PlaceDivinityStep"
  | "DivinityEffectStep"
  | "GameOverStep";

export type SwdVictoryType = "military" | "science" | "civilian" | "draw";

export interface SwdWonderSlot {
  wonderId: string;
  built: boolean;
  tuckedCardId: string | null;
  discardedByLimit: boolean;
}

export interface SwdPantheonSlot {
  slotIndex: number; // 0..5
  divinityId: DivinityId | null;
  mythology: MythologyType | "gate" | null;
  revealed: boolean;
}

export interface SwdPlayerState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  coins: number;
  cards: string[];
  wonders: SwdWonderSlot[];
  progressTokens: ProgressTokenId[];
  // Pantheon Expansion per-player state
  mythologyTokens: MythologyType[];
  offeringTokens: number[]; // values 2 or 3
  activatedDivinities: DivinityId[];
  astarteCoins: number; // protected coins from Astarte (+1 VP each at end of game)
  nisabaSymbol: Exclude<ScienceSymbol, "scales"> | null;
}

export interface SwdPyramidSlot {
  slotIndex: number;
  row: number;
  xUnits: number;
  cardId: string | null;
  faceUp: boolean;
  coveredBy: number[];
}

export interface SwdMilitaryTokens {
  /** Seat 1 pushed to +3 (Seat 2 loses 2 coins) */
  s2Lose2Used: boolean;
  /** Seat 1 pushed to +6 (Seat 2 loses 5 coins) */
  s2Lose5Used: boolean;
  /** Seat 2 pushed to -3 (Seat 1 loses 2 coins) */
  s1Lose2Used: boolean;
  /** Seat 2 pushed to -6 (Seat 1 loses 5 coins) */
  s1Lose5Used: boolean;
}

export type MilitaryTokenKey = "s1_2" | "s1_5" | "s2_2" | "s2_5";

export type SwdDivinityEffectPrompt =
  | { kind: "enki"; tokens: ProgressTokenId[] }
  | { kind: "nisaba"; symbols: Exclude<ScienceSymbol, "scales">[] }
  | { kind: "baal"; cardIds: string[] }
  | { kind: "zeus" }
  | { kind: "anubis" }
  | { kind: "isis" }
  | { kind: "ra" }
  | { kind: "neptune"; tokens: MilitaryTokenKey[] }
  | { kind: "gate"; divinities: DivinityId[] }
  | { kind: "divine_theater"; divinities: DivinityId[] };

export type SwdInterrupt =
  | { kind: "choose_progress" }
  | { kind: "great_library"; options: ProgressTokenId[] }
  | { kind: "mausoleum" }
  | { kind: "destroy_card"; targetColor: "brown" | "grey" }
  | { kind: "place_divinity"; mythology: MythologyType; options: DivinityId[] }
  | { kind: "divinity_effect"; prompt: SwdDivinityEffectPrompt };

export interface SwdLastAnim {
  seq: number;
  actorSeatNo: number;
  action:
    | "draft_wonder"
    | "build_card"
    | "discard_card"
    | "build_wonder"
    | "pick_progress"
    | "destroy_card"
    | "place_divinity"
    | "activate_divinity"
    | "age_change"
    | "victory";
  cardId?: string;
  wonderId?: string;
  tokenId?: ProgressTokenId;
  divinityId?: DivinityId;
  coinsDelta?: number;
  shieldsDelta?: number;
  extraTurn?: boolean;
  summaryVi: string;
}

export interface SwdScoreBreakdown {
  seatNo: number;
  displayName: string;
  blue: number;
  green: number;
  yellow: number;
  purple: number;
  wonders: number;
  progress: number;
  pantheon: number;
  treasury: number;
  military: number;
  total: number;
}

export interface SwdMatchState {
  config: SwdConfig;
  step: SwdStep;
  age: 1 | 2 | 3;
  turnNumber: number;
  activeSeatNo: number;
  firstSeatNo: number;
  turnOwnerSeatNo: number;
  pendingExtraTurn: boolean;
  pendingInterrupts: SwdInterrupt[];
  draftBatch: 1 | 2;
  draftOffer: string[];
  draftBatch2Pool: string[];
  draftTurnQueue: number[];
  pyramid: SwdPyramidSlot[];
  age2Deck: string[];
  age3Deck: string[];
  discardPile: string[];
  conflictPos: number;
  militaryTokens: SwdMilitaryTokens;
  boardProgressTokens: ProgressTokenId[];
  unusedProgressTokens: ProgressTokenId[];
  libraryOffer: ProgressTokenId[];
  destroyTargetColor: "brown" | "grey" | null;
  // Pantheon Expansion match state
  pantheonSlots: SwdPantheonSlot[];
  divinityDecks: Record<MythologyType, DivinityId[]>;
  mythologyTokensOnPyramid: Record<number, MythologyType>;
  offeringTokensOnPyramid: Record<number, number>;
  placeDivinityOffer: {
    mythology: MythologyType;
    options: DivinityId[];
  } | null;
  divinityEffectPrompt: SwdDivinityEffectPrompt | null;
  minervaPos: number | null;
  minervaOwnerSeatNo: number | null;
  players: [SwdPlayerState, SwdPlayerState];
  lastAnim: SwdLastAnim | null;
  winnerSeatNo: number | null;
  victoryType: SwdVictoryType | null;
  finalScores: [SwdScoreBreakdown, SwdScoreBreakdown] | null;
  rngCounter: number;
}

// ============================================================================
// COMMANDS
// ============================================================================

export type SwdCommand =
  | { type: "DRAFT_WONDER"; wonderId: string }
  | { type: "BUILD_CARD"; slotIndex: number }
  | { type: "DISCARD_CARD"; slotIndex: number }
  | { type: "BUILD_WONDER"; slotIndex: number; wonderId: string }
  | { type: "PICK_PROGRESS_TOKEN"; tokenId: ProgressTokenId }
  | { type: "PICK_LIBRARY_TOKEN"; tokenId: ProgressTokenId }
  | { type: "MAUSOLEUM_BUILD"; cardId: string }
  | { type: "DESTROY_OPPONENT_CARD"; cardId: string }
  | { type: "CHOOSE_AGE_STARTER"; starterSeatNo: number }
  // Pantheon Expansion commands
  | { type: "PLACE_DIVINITY"; divinityId: DivinityId; slotIndex: number }
  | {
      type: "ACTIVATE_DIVINITY";
      slotIndex: number;
      useOfferingIndices?: number[];
    }
  | {
      type: "RESOLVE_DIVINITY_EFFECT";
      tokenId?: ProgressTokenId;
      scienceSymbol?: Exclude<ScienceSymbol, "scales">;
      cardId?: string;
      slotIndex?: number;
      wonderId?: string;
      ownerSeatNo?: number;
      militaryToken?: MilitaryTokenKey;
      divinityId?: DivinityId;
    };

// ============================================================================
// PLAYER VIEW (ANTI-CHEAT PROJECTION)
// ============================================================================

export interface SwdCostQuote {
  affordable: boolean;
  viaChain: boolean;
  viaGrandTempleToken?: boolean;
  viaEngineering?: boolean;
  baseCoins: number;
  tradingCoins: number;
  totalCoins: number;
  missingResources: Partial<Record<ResourceType, number>>;
}

export interface SwdDivinityQuote {
  affordable: boolean;
  baseSlotCost: number;
  sanctuaryDiscount: number;
  offeringDiscount: number;
  totalCoins: number;
}

export interface SwdViewPyramidSlot {
  slotIndex: number;
  row: number;
  xUnits: number;
  taken: boolean;
  faceUp: boolean;
  accessible: boolean;
  cardId: string | null;
  coveredBy: number[];
  /** Pantheon token resting on face-down Age I/II card */
  mythologyToken: MythologyType | null;
  offeringToken: number | null;
}

export interface SwdViewPantheonSlot {
  slotIndex: number;
  mythology: MythologyType | "gate" | null;
  revealed: boolean;
  /** Only revealed once Age II starts (or to nobody while face-down in Age I) */
  divinityId: DivinityId | null;
}

export interface SwdPlayerView {
  config: SwdConfig;
  step: SwdStep;
  age: 1 | 2 | 3;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  isMyTurn: boolean;
  pendingExtraTurn: boolean;
  draftBatch: 1 | 2;
  draftOffer: string[];
  draftPicksLeftInTurn: number;
  pyramid: SwdViewPyramidSlot[];
  discardPile: string[];
  conflictPos: number;
  militaryTokens: SwdMilitaryTokens;
  boardProgressTokens: ProgressTokenId[];
  unusedProgressCount: number;
  libraryOffer: ProgressTokenId[];
  destroyTargetColor: "brown" | "grey" | null;
  // Pantheon Expansion projected view
  pantheonSlots: SwdViewPantheonSlot[];
  placeDivinityOffer: {
    mythology: MythologyType;
    options: DivinityId[];
  } | null;
  divinityEffectPrompt: SwdDivinityEffectPrompt | null;
  minervaPos: number | null;
  minervaOwnerSeatNo: number | null;
  players: [SwdPlayerState, SwdPlayerState];
  totalBuiltWonders: number;
  liveScores: [SwdScoreBreakdown, SwdScoreBreakdown];
  lastAnim: SwdLastAnim | null;
  winnerSeatNo: number | null;
  victoryType: SwdVictoryType | null;
  finalScores: [SwdScoreBreakdown, SwdScoreBreakdown] | null;
}

// ============================================================================
// PURE HELPERS — SHUFFLE, RESOURCES, COST SOLVER, PANTHEON PRICING, SCORING
// ============================================================================

const ALL_RESOURCES: ResourceType[] = [
  "wood",
  "clay",
  "stone",
  "glass",
  "papyrus",
];

const ALL_MYTHOLOGIES: MythologyType[] = [
  "mesopotamia",
  "phoenicia",
  "greece",
  "egypt",
  "rome",
];

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function getPlayer(state: SwdMatchState, seatNo: number): SwdPlayerState {
  const p = state.players.find((pl) => pl.seatNo === seatNo);
  if (!p) throw new Error(`Seat ${seatNo} not found`);
  return p;
}

function getOpponent(state: SwdMatchState, seatNo: number): SwdPlayerState {
  const p = state.players.find((pl) => pl.seatNo !== seatNo);
  if (!p) throw new Error(`Opponent for seat ${seatNo} not found`);
  return p;
}

export function getSpendableCoins(player: SwdPlayerState): number {
  return player.coins + (player.astarteCoins ?? 0);
}

/** Spend regular coins first; spend Astarte protected coins only if needed */
function spendPlayerCoins(player: SwdPlayerState, amount: number): void {
  if (amount <= 0) return;
  const fromRegular = Math.min(player.coins, amount);
  player.coins -= fromRegular;
  const rem = amount - fromRegular;
  if (rem > 0) {
    player.astarteCoins = Math.max(0, player.astarteCoins - rem);
  }
}

function cloneState(state: SwdMatchState): SwdMatchState {
  return {
    ...state,
    pendingInterrupts: state.pendingInterrupts.map((i) => {
      if (i.kind === "great_library") return { ...i, options: [...i.options] };
      if (i.kind === "place_divinity") return { ...i, options: [...i.options] };
      if (i.kind === "divinity_effect") return { ...i, prompt: { ...i.prompt } };
      return { ...i };
    }),
    draftOffer: [...state.draftOffer],
    draftBatch2Pool: [...state.draftBatch2Pool],
    draftTurnQueue: [...state.draftTurnQueue],
    pyramid: state.pyramid.map((s) => ({ ...s, coveredBy: [...s.coveredBy] })),
    age2Deck: [...state.age2Deck],
    age3Deck: [...state.age3Deck],
    discardPile: [...state.discardPile],
    militaryTokens: { ...state.militaryTokens },
    boardProgressTokens: [...state.boardProgressTokens],
    unusedProgressTokens: [...state.unusedProgressTokens],
    libraryOffer: [...state.libraryOffer],
    pantheonSlots: state.pantheonSlots.map((s) => ({ ...s })),
    divinityDecks: {
      mesopotamia: [...state.divinityDecks.mesopotamia],
      phoenicia: [...state.divinityDecks.phoenicia],
      greece: [...state.divinityDecks.greece],
      egypt: [...state.divinityDecks.egypt],
      rome: [...state.divinityDecks.rome],
    },
    mythologyTokensOnPyramid: { ...state.mythologyTokensOnPyramid },
    offeringTokensOnPyramid: { ...state.offeringTokensOnPyramid },
    placeDivinityOffer: state.placeDivinityOffer
      ? {
          ...state.placeDivinityOffer,
          options: [...state.placeDivinityOffer.options],
        }
      : null,
    divinityEffectPrompt: state.divinityEffectPrompt
      ? { ...state.divinityEffectPrompt }
      : null,
    players: [
      {
        ...state.players[0],
        cards: [...state.players[0].cards],
        wonders: state.players[0].wonders.map((w) => ({ ...w })),
        progressTokens: [...state.players[0].progressTokens],
        mythologyTokens: [...state.players[0].mythologyTokens],
        offeringTokens: [...state.players[0].offeringTokens],
        activatedDivinities: [...state.players[0].activatedDivinities],
      },
      {
        ...state.players[1],
        cards: [...state.players[1].cards],
        wonders: state.players[1].wonders.map((w) => ({ ...w })),
        progressTokens: [...state.players[1].progressTokens],
        mythologyTokens: [...state.players[1].mythologyTokens],
        offeringTokens: [...state.players[1].offeringTokens],
        activatedDivinities: [...state.players[1].activatedDivinities],
      },
    ],
  };
}

export function getFixedBrownGreyProduction(
  player: SwdPlayerState
): Record<ResourceType, number> {
  const prod: Record<ResourceType, number> = {
    wood: 0,
    clay: 0,
    stone: 0,
    glass: 0,
    papyrus: 0,
  };
  for (const cid of player.cards) {
    const card = ALL_CARDS_BY_ID[cid];
    if (!card || (card.color !== "brown" && card.color !== "grey")) continue;
    for (const eff of card.effects ?? []) {
      if (eff.kind === "produce") prod[eff.resource] += eff.amount;
    }
  }
  return prod;
}

export function getPlayerChoiceProducers(
  player: SwdPlayerState
): ResourceType[][] {
  const choices: ResourceType[][] = [];
  for (const cid of player.cards) {
    const card = ALL_CARDS_BY_ID[cid];
    for (const eff of card?.effects ?? []) {
      if (eff.kind === "produce_choice") choices.push([...eff.resources]);
    }
  }
  for (const wSlot of player.wonders) {
    if (!wSlot.built) continue;
    const w = ALL_WONDERS_BY_ID[wSlot.wonderId];
    if (!w) continue;
    if (w.specials.includes("produce_raw_choice")) {
      choices.push(["wood", "clay", "stone"]);
    }
    if (w.specials.includes("produce_mfg_choice")) {
      choices.push(["glass", "papyrus"]);
    }
  }
  return choices;
}

export function getPlayerTradeDiscounts(
  player: SwdPlayerState
): Set<ResourceType> {
  const set = new Set<ResourceType>();
  for (const cid of player.cards) {
    const card = ALL_CARDS_BY_ID[cid];
    for (const eff of card?.effects ?? []) {
      if (eff.kind === "trade_discount") {
        for (const r of eff.resources) set.add(r);
      }
    }
  }
  return set;
}

export function getPlayerChainSymbols(player: SwdPlayerState): Set<ChainSymbol> {
  const set = new Set<ChainSymbol>();
  for (const cid of player.cards) {
    const card = ALL_CARDS_BY_ID[cid];
    if (card?.chainTo) set.add(card.chainTo);
  }
  return set;
}

export function getPlayerScienceCounts(
  player: SwdPlayerState
): Record<ScienceSymbol, number> {
  const counts: Record<ScienceSymbol, number> = {
    wheel: 0,
    quill: 0,
    mortar: 0,
    sundial: 0,
    globe: 0,
    tablet: 0,
    scales: 0,
  };
  for (const cid of player.cards) {
    const card = ALL_CARDS_BY_ID[cid];
    if (card?.science) counts[card.science] += 1;
  }
  if (player.progressTokens.includes("law")) {
    counts.scales += 1;
  }
  if (player.activatedDivinities.includes("div_ishtar")) {
    counts.scales += 1;
  }
  if (player.nisabaSymbol) {
    counts[player.nisabaSymbol] += 1;
  }
  return counts;
}

export function countDistinctScience(player: SwdPlayerState): number {
  const counts = getPlayerScienceCounts(player);
  return Object.values(counts).filter((n) => n > 0).length;
}

export function getTotalBuiltWonders(
  players: readonly [SwdPlayerState, SwdPlayerState]
): number {
  return (
    players[0].wonders.filter((w) => w.built).length +
    players[1].wonders.filter((w) => w.built).length
  );
}

export function getUnitTradeCost(
  player: SwdPlayerState,
  opponent: SwdPlayerState,
  resource: ResourceType
): number {
  const discounts = getPlayerTradeDiscounts(player);
  if (discounts.has(resource)) return 1;
  const oppProd = getFixedBrownGreyProduction(opponent);
  return 2 + oppProd[resource];
}

export function quoteResourceCost(input: {
  player: SwdPlayerState;
  opponent: SwdPlayerState;
  cost: ResourceCost;
  freeResourceDiscount: number;
  viaChain?: boolean;
}): SwdCostQuote {
  if (input.viaChain) {
    return {
      affordable: true,
      viaChain: true,
      baseCoins: 0,
      tradingCoins: 0,
      totalCoins: 0,
      missingResources: {},
    };
  }

  const baseCoins = input.cost.coins ?? 0;
  const fixedProd = getFixedBrownGreyProduction(input.player);

  const initialNeeded: Record<ResourceType, number> = {
    wood: Math.max(0, (input.cost.wood ?? 0) - fixedProd.wood),
    clay: Math.max(0, (input.cost.clay ?? 0) - fixedProd.clay),
    stone: Math.max(0, (input.cost.stone ?? 0) - fixedProd.stone),
    glass: Math.max(0, (input.cost.glass ?? 0) - fixedProd.glass),
    papyrus: Math.max(0, (input.cost.papyrus ?? 0) - fixedProd.papyrus),
  };

  const choices = getPlayerChoiceProducers(input.player);
  const unitCosts: Record<ResourceType, number> = {
    wood: getUnitTradeCost(input.player, input.opponent, "wood"),
    clay: getUnitTradeCost(input.player, input.opponent, "clay"),
    stone: getUnitTradeCost(input.player, input.opponent, "stone"),
    glass: getUnitTradeCost(input.player, input.opponent, "glass"),
    papyrus: getUnitTradeCost(input.player, input.opponent, "papyrus"),
  };

  let bestTrading = Number.POSITIVE_INFINITY;
  let bestMissing: Record<ResourceType, number> = { ...initialNeeded };

  const evalRemaining = (rem: Record<ResourceType, number>) => {
    const units: ResourceType[] = [];
    for (const r of ALL_RESOURCES) {
      for (let k = 0; k < rem[r]; k++) units.push(r);
    }
    units.sort((a, b) => unitCosts[b] - unitCosts[a]);
    const afterDiscount = units.slice(input.freeResourceDiscount);
    let tradeSum = 0;
    const miss: Record<ResourceType, number> = {
      wood: 0,
      clay: 0,
      stone: 0,
      glass: 0,
      papyrus: 0,
    };
    for (const r of afterDiscount) {
      tradeSum += unitCosts[r];
      miss[r] += 1;
    }
    if (tradeSum < bestTrading) {
      bestTrading = tradeSum;
      bestMissing = miss;
    }
  };

  const dfs = (idx: number, rem: Record<ResourceType, number>) => {
    if (idx >= choices.length) {
      evalRemaining(rem);
      return;
    }
    const opts = choices[idx].filter((r) => rem[r] > 0);
    if (opts.length === 0) {
      dfs(idx + 1, rem);
      return;
    }
    for (const r of opts) {
      rem[r] -= 1;
      dfs(idx + 1, rem);
      rem[r] += 1;
    }
  };

  dfs(0, { ...initialNeeded });

  const totalCoins = baseCoins + bestTrading;
  const missingClean: Partial<Record<ResourceType, number>> = {};
  for (const r of ALL_RESOURCES) {
    if (bestMissing[r] > 0) missingClean[r] = bestMissing[r];
  }

  return {
    affordable: getSpendableCoins(input.player) >= totalCoins,
    viaChain: false,
    baseCoins,
    tradingCoins: bestTrading,
    totalCoins,
    missingResources: missingClean,
  };
}

export function quoteCardBuild(
  player: SwdPlayerState,
  opponent: SwdPlayerState,
  card: SwdCardDef
): SwdCostQuote {
  // Pantheon Grand Temple FREE if player owns matching Mythology Token!
  if (
    card.grandTempleMythology &&
    player.mythologyTokens.includes(card.grandTempleMythology)
  ) {
    return {
      affordable: true,
      viaChain: false,
      viaGrandTempleToken: true,
      baseCoins: 0,
      tradingCoins: 0,
      totalCoins: 0,
      missingResources: {},
    };
  }

  const chains = getPlayerChainSymbols(player);
  const viaChain = Boolean(card.chainFrom && chains.has(card.chainFrom));
  const masonryDiscount =
    card.color === "blue" && player.progressTokens.includes("masonry") ? 2 : 0;

  const normal = quoteResourceCost({
    player,
    opponent,
    cost: card.cost,
    freeResourceDiscount: masonryDiscount,
    viaChain,
  });

  // Pantheon Engineering token: construct any card with a chainFrom symbol for just 1 coin!
  if (
    !viaChain &&
    card.chainFrom &&
    player.progressTokens.includes("engineering") &&
    normal.totalCoins > 1
  ) {
    return {
      affordable: getSpendableCoins(player) >= 1,
      viaChain: false,
      viaEngineering: true,
      baseCoins: 1,
      tradingCoins: 0,
      totalCoins: 1,
      missingResources: {},
    };
  }

  return normal;
}

export function quoteWonderBuild(
  player: SwdPlayerState,
  opponent: SwdPlayerState,
  wonder: SwdWonderDef
): SwdCostQuote {
  const archDiscount = player.progressTokens.includes("architecture") ? 2 : 0;
  return quoteResourceCost({
    player,
    opponent,
    cost: wonder.cost,
    freeResourceDiscount: archDiscount,
    viaChain: false,
  });
}

/**
 * Official asymmetric Pantheon slot costs:
 *  - Seat 0: slots 0..5 cost 3, 4, 5, 6, 7, 8 coins
 *  - Seat 1: slots 0..5 cost 8, 7, 6, 5, 4, 3 coins
 *  - The Gate costs 2x the base slot cost.
 *  - The Sanctuary Wonder grants -2 coins discount.
 *  - Any Offering tokens selected subtract 2 or 3 coins each.
 */
export function quoteDivinityActivation(input: {
  player: SwdPlayerState;
  playerIsSeat0: boolean;
  slotIndex: number;
  divinityId: DivinityId;
  useOfferingIndices?: number[];
}): SwdDivinityQuote {
  const rawBase = input.playerIsSeat0
    ? 3 + input.slotIndex
    : 8 - input.slotIndex;
  const baseSlotCost = input.divinityId === "div_gate" ? rawBase * 2 : rawBase;
  const hasSanctuary = input.player.wonders.some(
    (w) => w.built && w.wonderId === "w_sanctuary"
  );
  const sanctuaryDiscount = hasSanctuary ? 2 : 0;

  // Compute offering discount (if indices omitted, auto-compute max available for preview)
  let offeringDiscount = 0;
  if (input.useOfferingIndices) {
    const seen = new Set<number>();
    for (const idx of input.useOfferingIndices) {
      if (seen.has(idx)) continue;
      seen.add(idx);
      offeringDiscount += input.player.offeringTokens[idx] ?? 0;
    }
  }

  const totalCoins = Math.max(
    0,
    baseSlotCost - sanctuaryDiscount - offeringDiscount
  );
  return {
    affordable: getSpendableCoins(input.player) >= totalCoins,
    baseSlotCost,
    sanctuaryDiscount,
    offeringDiscount,
    totalCoins,
  };
}

export function getDiscardCoinsValue(player: SwdPlayerState): number {
  const yellowCount = player.cards.filter(
    (cid) => ALL_CARDS_BY_ID[cid]?.color === "yellow"
  ).length;
  return 2 + yellowCount;
}

export function getMilitaryVp(conflictPos: number, seatIndex: 0 | 1): number {
  const advantage = seatIndex === 0 ? conflictPos : -conflictPos;
  if (advantage <= 0) return 0;
  if (advantage <= 2) return 2;
  if (advantage <= 5) return 5;
  return 10;
}

export function computeScores(
  players: readonly [SwdPlayerState, SwdPlayerState],
  conflictPos: number
): [SwdScoreBreakdown, SwdScoreBreakdown] {
  const countColor = (p: SwdPlayerState, colors: CardColor[]) =>
    p.cards.filter((cid) => {
      const c = ALL_CARDS_BY_ID[cid];
      return c ? colors.includes(c.color) : false;
    }).length;

  const builtCount = (p: SwdPlayerState) =>
    p.wonders.filter((w) => w.built).length;

  const scoreFor = (idx: 0 | 1): SwdScoreBreakdown => {
    const me = players[idx];
    const opp = players[idx === 0 ? 1 : 0];

    let blue = 0;
    let green = 0;
    let yellow = 0;
    let purple = 0;
    let grandTemplesCount = 0;

    for (const cid of me.cards) {
      const c = ALL_CARDS_BY_ID[cid];
      if (!c) continue;
      if (c.grandTempleMythology) {
        grandTemplesCount += 1;
        continue;
      }
      if (c.color === "blue") blue += c.vp ?? 0;
      else if (c.color === "green") green += c.vp ?? 0;
      else if (c.color === "yellow") yellow += c.vp ?? 0;
      else if (c.color === "purple") {
        for (const eff of c.effects ?? []) {
          if (eff.kind === "guild_coins_and_vp") {
            const best = Math.max(
              countColor(me, eff.colors),
              countColor(opp, eff.colors)
            );
            purple += best * eff.vpPerCard;
          } else if (eff.kind === "guild_builders") {
            const best = Math.max(builtCount(me), builtCount(opp));
            purple += best * 2;
          } else if (eff.kind === "guild_moneylenders") {
            const bestCoins = Math.max(me.coins, opp.coins);
            purple += Math.floor(bestCoins / 3);
          }
        }
      }
    }

    // Grand Temples escalating VP: 1 = 5, 2 = 12, 3+ = 21
    if (grandTemplesCount === 1) purple += 5;
    else if (grandTemplesCount === 2) purple += 12;
    else if (grandTemplesCount >= 3) purple += 21;

    let wonders = 0;
    for (const wSlot of me.wonders) {
      if (!wSlot.built) continue;
      wonders += ALL_WONDERS_BY_ID[wSlot.wonderId]?.vp ?? 0;
    }

    let progress = 0;
    for (const tid of me.progressTokens) {
      const def = ALL_PROGRESS_TOKENS_BY_ID[tid];
      if (def?.vp) progress += def.vp;
      if (tid === "mathematics") {
        progress += me.progressTokens.length * 3;
      }
      if (tid === "mysticism") {
        progress += (me.mythologyTokens.length + me.offeringTokens.length) * 2;
      }
    }

    // Pantheon Divinities VP: Aphrodite (9 VP) + remaining Astarte coins (1 VP each)
    let pantheon = 0;
    if (me.activatedDivinities.includes("div_aphrodite")) pantheon += 9;
    pantheon += me.astarteCoins ?? 0;

    const treasury = Math.floor(me.coins / 3);
    const military = getMilitaryVp(conflictPos, idx);
    const total =
      blue +
      green +
      yellow +
      purple +
      wonders +
      progress +
      pantheon +
      treasury +
      military;

    return {
      seatNo: me.seatNo,
      displayName: me.displayName,
      blue,
      green,
      yellow,
      purple,
      wonders,
      progress,
      pantheon,
      treasury,
      military,
      total,
    };
  };

  return [scoreFor(0), scoreFor(1)];
}

export function isSlotAccessible(
  pyramid: readonly SwdPyramidSlot[],
  slotIndex: number
): boolean {
  const slot = pyramid[slotIndex];
  if (!slot || slot.cardId === null) return false;
  return slot.coveredBy.every((childIdx) => pyramid[childIdx]?.cardId === null);
}

/**
 * Flip newly uncovered face-down cards AND claim any Pantheon Mythology / Offering tokens resting on them!
 */
function flipNewlyUncoveredAndClaimTokens(
  state: SwdMatchState,
  actor: SwdPlayerState,
  events: MatchEventRecord[]
): number {
  let flipped = 0;
  for (const slot of state.pyramid) {
    if (slot.cardId !== null && !slot.faceUp) {
      const uncovered = slot.coveredBy.every(
        (childIdx) => state.pyramid[childIdx]?.cardId === null
      );
      if (uncovered) {
        slot.faceUp = true;
        flipped += 1;

        // Claim Mythology Token on Age I face-down card
        const myth = state.mythologyTokensOnPyramid[slot.slotIndex];
        if (myth) {
          delete state.mythologyTokensOnPyramid[slot.slotIndex];
          actor.mythologyTokens.push(myth);
          const deck = state.divinityDecks[myth];
          const options = deck.splice(0, 2);
          const hasEmptySlot = state.pantheonSlots.some(
            (ps) => ps.divinityId === null
          );
          if (options.length > 0 && hasEmptySlot) {
            state.pendingInterrupts.push({
              kind: "place_divinity",
              mythology: myth,
              options,
            });
          }
          events.push({
            eventType: "SWD_MYTHOLOGY_TOKEN",
            message: `${actor.displayName} thu thập Token Thần Thoại ${MYTHOLOGY_META[myth].nameVi}!`,
            visibleToSeatNos: "all",
          });
        }

        // Claim Offering Token on Age II face-down card
        const offering = state.offeringTokensOnPyramid[slot.slotIndex];
        if (offering) {
          delete state.offeringTokensOnPyramid[slot.slotIndex];
          actor.offeringTokens.push(offering);
          events.push({
            eventType: "SWD_OFFERING_TOKEN",
            message: `${actor.displayName} nhận Token Cúng Tế (-${offering} xu triệu hồi Thần)!`,
            visibleToSeatNos: "all",
          });
        }
      }
    }
  }
  return flipped;
}

function buildPyramidForAge(
  age: 1 | 2 | 3,
  cardIds: string[]
): SwdPyramidSlot[] {
  const template = AGE_STRUCTURES[age];
  return template.map((tpl, i) => ({
    slotIndex: tpl.slotIndex,
    row: tpl.row,
    xUnits: tpl.xUnits,
    cardId: cardIds[i] ?? null,
    faceUp: tpl.initialFaceUp,
    coveredBy: [...tpl.coveredBy],
  }));
}

// ============================================================================
// CORE RESOLUTION HELPERS
// ============================================================================

function applyShields(
  state: SwdMatchState,
  actorSeatNo: number,
  shields: number,
  events: MatchEventRecord[]
): boolean {
  if (shields <= 0) return false;
  const isSeat0 = state.players[0].seatNo === actorSeatNo;
  const actor = getPlayer(state, actorSeatNo);
  const opp = getOpponent(state, actorSeatNo);
  const prevPos = state.conflictPos;

  // Check Minerva shield pawn interception!
  let effectiveShields = shields;
  if (
    state.minervaPos !== null &&
    state.minervaOwnerSeatNo !== null &&
    state.minervaOwnerSeatNo !== actorSeatNo
  ) {
    if (isSeat0 && prevPos <= state.minervaPos && prevPos + shields > state.minervaPos) {
      // Halts at minervaPos!
      effectiveShields = Math.max(0, state.minervaPos - prevPos);
      state.minervaPos = null;
      state.minervaOwnerSeatNo = null;
      events.push({
        eventType: "SWD_MINERVA_BLOCK",
        message: `Khiên Bảo Hộ Minerva chặn đứng bước tiến quân của ${actor.displayName}!`,
        visibleToSeatNos: "all",
      });
    } else if (
      !isSeat0 &&
      prevPos >= state.minervaPos &&
      prevPos - shields < state.minervaPos
    ) {
      effectiveShields = Math.max(0, prevPos - state.minervaPos);
      state.minervaPos = null;
      state.minervaOwnerSeatNo = null;
      events.push({
        eventType: "SWD_MINERVA_BLOCK",
        message: `Khiên Bảo Hộ Minerva chặn đứng bước tiến quân của ${actor.displayName}!`,
        visibleToSeatNos: "all",
      });
    }
  }

  if (effectiveShields <= 0) return false;

  const targetPos = isSeat0
    ? Math.min(9, prevPos + effectiveShields)
    : Math.max(-9, prevPos - effectiveShields);
  const movedSpaces = Math.abs(targetPos - prevPos);
  state.conflictPos = targetPos;

  // Pantheon Poliorcetics Progress Token: opponent loses 1 coin per space moved!
  if (movedSpaces > 0 && actor.progressTokens.includes("poliorcetics")) {
    const drained = Math.min(opp.coins, movedSpaces);
    opp.coins -= drained;
    if (drained > 0) {
      events.push({
        eventType: "SWD_POLIORCETICS",
        message: `${opp.displayName} mất -${drained} xu do Token Vây Thành Chiến!`,
        visibleToSeatNos: "all",
      });
    }
  }

  if (isSeat0) {
    if (state.conflictPos >= 3 && !state.militaryTokens.s2Lose2Used) {
      state.militaryTokens.s2Lose2Used = true;
      const lost = Math.min(opp.coins, 2);
      opp.coins -= lost;
      events.push({
        eventType: "SWD_MILITARY_TOKEN",
        message: `${opp.displayName} bị áp sát quân sự (-${lost} xu)!`,
        visibleToSeatNos: "all",
      });
    }
    if (state.conflictPos >= 6 && !state.militaryTokens.s2Lose5Used) {
      state.militaryTokens.s2Lose5Used = true;
      const lost = Math.min(opp.coins, 5);
      opp.coins -= lost;
      events.push({
        eventType: "SWD_MILITARY_TOKEN",
        message: `${opp.displayName} bị công phá mạnh (-${lost} xu)!`,
        visibleToSeatNos: "all",
      });
    }
    if (state.conflictPos >= 9) {
      finalizeInstantVictory(state, actor.seatNo, "military", events);
      return true;
    }
  } else {
    if (state.conflictPos <= -3 && !state.militaryTokens.s1Lose2Used) {
      state.militaryTokens.s1Lose2Used = true;
      const lost = Math.min(opp.coins, 2);
      opp.coins -= lost;
      events.push({
        eventType: "SWD_MILITARY_TOKEN",
        message: `${opp.displayName} bị áp sát quân sự (-${lost} xu)!`,
        visibleToSeatNos: "all",
      });
    }
    if (state.conflictPos <= -6 && !state.militaryTokens.s1Lose5Used) {
      state.militaryTokens.s1Lose5Used = true;
      const lost = Math.min(opp.coins, 5);
      opp.coins -= lost;
      events.push({
        eventType: "SWD_MILITARY_TOKEN",
        message: `${opp.displayName} bị công phá mạnh (-${lost} xu)!`,
        visibleToSeatNos: "all",
      });
    }
    if (state.conflictPos <= -9) {
      finalizeInstantVictory(state, actor.seatNo, "military", events);
      return true;
    }
  }
  return false;
}

function finalizeInstantVictory(
  state: SwdMatchState,
  winnerSeatNo: number,
  victoryType: "military" | "science",
  events: MatchEventRecord[]
) {
  const winner = getPlayer(state, winnerSeatNo);
  state.step = "GameOverStep";
  state.winnerSeatNo = winnerSeatNo;
  state.victoryType = victoryType;
  state.finalScores = computeScores(state.players, state.conflictPos);
  state.pendingInterrupts = [];
  state.pendingExtraTurn = false;
  const label =
    victoryType === "military"
      ? "Thắng Quân Sự Tuyệt Đối"
      : "Thắng Khoa Học Tuyệt Đối";
  state.lastAnim = {
    seq: (state.lastAnim?.seq ?? 0) + 1,
    actorSeatNo: winnerSeatNo,
    action: "victory",
    summaryVi: `${winner.displayName} giành ${label}!`,
  };
  events.push({
    eventType: "SWD_GAME_OVER",
    message: `${winner.displayName} giành chiến thắng bằng ${label}!`,
    visibleToSeatNos: "all",
  });
}

function grantProgressToken(
  state: SwdMatchState,
  player: SwdPlayerState,
  tokenId: ProgressTokenId,
  events: MatchEventRecord[]
): boolean {
  const def = ALL_PROGRESS_TOKENS_BY_ID[tokenId];
  player.progressTokens.push(tokenId);
  if (def.immediateCoins) {
    player.coins += def.immediateCoins;
  }
  events.push({
    eventType: "SWD_PROGRESS_TOKEN",
    message: `${player.displayName} nhận Token Tiến Bộ ${def.nameVi} (${def.summaryVi}).`,
    visibleToSeatNos: "all",
  });

  if (tokenId === "law") {
    const counts = getPlayerScienceCounts(player);
    if (counts.scales === 2 && state.boardProgressTokens.length > 0) {
      state.pendingInterrupts.push({ kind: "choose_progress" });
    }
    if (countDistinctScience(player) >= 6) {
      finalizeInstantVictory(state, player.seatNo, "science", events);
      return true;
    }
  }
  return false;
}

function applyCardConstructed(
  state: SwdMatchState,
  actor: SwdPlayerState,
  opponent: SwdPlayerState,
  card: SwdCardDef,
  events: MatchEventRecord[]
): { ended: boolean; coinsGained: number; shieldsGained: number } {
  actor.cards.push(card.id);
  let coinsGained = 0;
  let shieldsGained = 0;

  for (const eff of card.effects ?? []) {
    if (eff.kind === "coins") {
      actor.coins += eff.amount;
      coinsGained += eff.amount;
    } else if (eff.kind === "coins_per_color") {
      const cnt = actor.cards.filter(
        (cid) => ALL_CARDS_BY_ID[cid]?.color === eff.color
      ).length;
      const gain = cnt * eff.amount;
      actor.coins += gain;
      coinsGained += gain;
    } else if (eff.kind === "coins_per_wonder") {
      const cnt = actor.wonders.filter((w) => w.built).length;
      const gain = cnt * eff.amount;
      actor.coins += gain;
      coinsGained += gain;
    } else if (eff.kind === "guild_coins_and_vp") {
      const myCnt = actor.cards.filter((cid) => {
        const c = ALL_CARDS_BY_ID[cid];
        return c ? eff.colors.includes(c.color) : false;
      }).length;
      const oppCnt = opponent.cards.filter((cid) => {
        const c = ALL_CARDS_BY_ID[cid];
        return c ? eff.colors.includes(c.color) : false;
      }).length;
      const gain = Math.max(myCnt, oppCnt) * eff.coinsPerCard;
      actor.coins += gain;
      coinsGained += gain;
    }
  }

  if (card.shields && card.shields > 0) {
    const strategyBonus =
      card.color === "red" && actor.progressTokens.includes("strategy") ? 1 : 0;
    shieldsGained = card.shields + strategyBonus;
    if (applyShields(state, actor.seatNo, shieldsGained, events)) {
      return { ended: true, coinsGained, shieldsGained };
    }
  }

  if (card.science) {
    const counts = getPlayerScienceCounts(actor);
    if (counts[card.science] === 2 && state.boardProgressTokens.length > 0) {
      state.pendingInterrupts.push({ kind: "choose_progress" });
    }
    if (countDistinctScience(actor) >= 6) {
      finalizeInstantVictory(state, actor.seatNo, "science", events);
      return { ended: true, coinsGained, shieldsGained };
    }
  }

  return { ended: false, coinsGained, shieldsGained };
}

/**
 * Shared Wonder completion resolver (used by both BUILD_WONDER and Isis Divinity).
 */
function resolveWonderBuilt(
  state: SwdMatchState,
  actor: SwdPlayerState,
  opponent: SwdPlayerState,
  wSlot: SwdWonderSlot,
  tuckedCardId: string,
  coinsSpent: number,
  events: MatchEventRecord[]
): boolean {
  const wDef = ALL_WONDERS_BY_ID[wSlot.wonderId];
  wSlot.built = true;
  wSlot.tuckedCardId = tuckedCardId;

  // Enforce 7-Wonder Limit across both cities
  if (getTotalBuiltWonders(state.players) >= 7) {
    for (const p of state.players) {
      for (const ws of p.wonders) {
        if (!ws.built) ws.discardedByLimit = true;
      }
    }
    events.push({
      eventType: "SWD_WONDER_LIMIT",
      message:
        "Kỳ Quan thứ 7 đã hoàn thành — Kỳ Quan thứ 8 còn lại bị loại khỏi ván đấu!",
      visibleToSeatNos: "all",
    });
  }

  let coinsGained = 0;
  if (wDef.coins) {
    actor.coins += wDef.coins;
    coinsGained += wDef.coins;
  }
  if (wDef.specials.includes("opponent_loses_3_coins")) {
    const lost = Math.min(opponent.coins, 3);
    opponent.coins -= lost;
    events.push({
      eventType: "SWD_WONDER_DRAIN",
      message: `${opponent.displayName} bị mất ${lost} xu do ${wDef.nameVi}!`,
      visibleToSeatNos: "all",
    });
  }

  const grantsExtraTurn =
    wDef.specials.includes("play_again") ||
    actor.progressTokens.includes("theology");
  if (grantsExtraTurn) {
    state.pendingExtraTurn = true;
  }

  if (wDef.specials.includes("destroy_brown")) {
    state.pendingInterrupts.push({
      kind: "destroy_card",
      targetColor: "brown",
    });
  }
  if (wDef.specials.includes("destroy_grey")) {
    state.pendingInterrupts.push({
      kind: "destroy_card",
      targetColor: "grey",
    });
  }
  if (wDef.specials.includes("draw_progress_library")) {
    const options = state.unusedProgressTokens.slice(0, 3);
    if (options.length > 0) {
      state.pendingInterrupts.push({ kind: "great_library", options });
    }
  }
  if (wDef.specials.includes("build_from_discard")) {
    if (state.discardPile.length > 0) {
      state.pendingInterrupts.push({ kind: "mausoleum" });
    }
  }
  if (wDef.specials.includes("divine_theater")) {
    const avail: DivinityId[] = [];
    for (const m of ALL_MYTHOLOGIES) {
      for (const d of state.divinityDecks[m]) avail.push(d);
    }
    if (avail.length > 0) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "divine_theater", divinities: avail },
      });
    }
  }

  if (wDef.shields && wDef.shields > 0) {
    if (applyShields(state, actor.seatNo, wDef.shields, events)) {
      return true;
    }
  }

  state.lastAnim = {
    seq: (state.lastAnim?.seq ?? 0) + 1,
    actorSeatNo: actor.seatNo,
    action: "build_wonder",
    wonderId: wDef.id,
    cardId: tuckedCardId,
    coinsDelta: coinsGained - coinsSpent,
    shieldsDelta: wDef.shields ?? 0,
    extraTurn: grantsExtraTurn,
    summaryVi: `${actor.displayName} hoàn thành Kỳ Quan ${wDef.nameVi}${grantsExtraTurn ? " (Đi thêm 1 lượt!)" : ""}`,
  };
  events.push({
    eventType: "SWD_BUILD_WONDER",
    message: state.lastAnim.summaryVi,
    visibleToSeatNos: "all",
  });
  return false;
}

/**
 * Resolve activating any Divinity (from Pantheon board, The Gate, or The Divine Theater).
 * Returns true if the match ended via instant Military or Science victory.
 */
function applyDivinityActivated(
  state: SwdMatchState,
  actor: SwdPlayerState,
  opponent: SwdPlayerState,
  divinityId: DivinityId,
  coinsSpent: number,
  events: MatchEventRecord[]
): boolean {
  const def = ALL_DIVINITIES_BY_ID[divinityId];
  actor.activatedDivinities.push(divinityId);

  let coinsGained = 0;
  let shieldsGained = 0;

  if (divinityId === "div_tanit") {
    actor.coins += 12;
    coinsGained = 12;
  } else if (divinityId === "div_astarte") {
    actor.astarteCoins += 7;
    coinsGained = 7;
  } else if (divinityId === "div_aphrodite") {
    // 9 VP scored in computeScores
  } else if (divinityId === "div_ishtar") {
    const counts = getPlayerScienceCounts(actor);
    if (counts.scales === 2 && state.boardProgressTokens.length > 0) {
      state.pendingInterrupts.push({ kind: "choose_progress" });
    }
    if (countDistinctScience(actor) >= 6) {
      finalizeInstantVictory(state, actor.seatNo, "science", events);
      return true;
    }
  } else if (divinityId === "div_mars") {
    shieldsGained = 2;
    if (applyShields(state, actor.seatNo, 2, events)) return true;
  } else if (divinityId === "div_minerva") {
    state.minervaPos = state.conflictPos;
    state.minervaOwnerSeatNo = actor.seatNo;
  } else if (divinityId === "div_hades") {
    if (state.discardPile.length > 0) {
      state.pendingInterrupts.push({ kind: "mausoleum" });
    }
  } else if (divinityId === "div_enki") {
    const tokens = state.unusedProgressTokens.slice(0, 2);
    if (tokens.length > 0) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "enki", tokens },
      });
    }
  } else if (divinityId === "div_nisaba") {
    const oppSymbols = Array.from(
      new Set(
        opponent.cards
          .map((cid) => ALL_CARDS_BY_ID[cid]?.science)
          .filter((s): s is Exclude<ScienceSymbol, "scales"> => Boolean(s))
      )
    );
    if (oppSymbols.length > 0) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "nisaba", symbols: oppSymbols },
      });
    }
  } else if (divinityId === "div_baal") {
    const cardIds = opponent.cards.filter((cid) => {
      const c = ALL_CARDS_BY_ID[cid];
      return c && (c.color === "brown" || c.color === "grey");
    });
    if (cardIds.length > 0) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "baal", cardIds },
      });
    }
  } else if (divinityId === "div_zeus") {
    const hasCards = state.pyramid.some((s) => s.cardId !== null);
    if (hasCards) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "zeus" },
      });
    }
  } else if (divinityId === "div_anubis") {
    const hasBuilt = state.players.some((p) => p.wonders.some((w) => w.built));
    if (hasBuilt) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "anubis" },
      });
    }
  } else if (divinityId === "div_isis") {
    const canBuild =
      state.discardPile.length > 0 &&
      getTotalBuiltWonders(state.players) < 7 &&
      actor.wonders.some((w) => !w.built && !w.discardedByLimit);
    if (canBuild) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "isis" },
      });
    }
  } else if (divinityId === "div_ra") {
    const hasUnbuiltOpp = opponent.wonders.some(
      (w) => !w.built && !w.discardedByLimit
    );
    if (hasUnbuiltOpp) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "ra" },
      });
    }
  } else if (divinityId === "div_neptune") {
    const avail: MilitaryTokenKey[] = [];
    if (!state.militaryTokens.s1Lose2Used) avail.push("s1_2");
    if (!state.militaryTokens.s1Lose5Used) avail.push("s1_5");
    if (!state.militaryTokens.s2Lose2Used) avail.push("s2_2");
    if (!state.militaryTokens.s2Lose5Used) avail.push("s2_5");
    if (avail.length > 0) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "neptune", tokens: avail },
      });
    }
  } else if (divinityId === "div_gate") {
    const topFive: DivinityId[] = [];
    for (const m of ALL_MYTHOLOGIES) {
      const d = state.divinityDecks[m][0];
      if (d) topFive.push(d);
    }
    if (topFive.length > 0) {
      state.pendingInterrupts.push({
        kind: "divinity_effect",
        prompt: { kind: "gate", divinities: topFive },
      });
    }
  }

  state.lastAnim = {
    seq: (state.lastAnim?.seq ?? 0) + 1,
    actorSeatNo: actor.seatNo,
    action: "activate_divinity",
    divinityId,
    coinsDelta: coinsGained - coinsSpent,
    shieldsDelta: shieldsGained,
    summaryVi: `${actor.displayName} triệu hồi ${def.nameVi}${coinsSpent > 0 ? ` (-${coinsSpent} xu)` : ""}!`,
  };
  events.push({
    eventType: "SWD_ACTIVATE_DIVINITY",
    message: state.lastAnim.summaryVi,
    visibleToSeatNos: "all",
  });
  return false;
}

function advanceAfterAction(
  state: SwdMatchState,
  events: MatchEventRecord[],
  nowMs: number
): CartridgeTransitionResult<SwdMatchState> {
  if (state.step === "GameOverStep") {
    return { state, events, phaseDeadlineMs: null };
  }

  // 1. Resolve queued interrupts belonging to turnOwnerSeatNo
  while (state.pendingInterrupts.length > 0) {
    const next = state.pendingInterrupts.shift()!;
    if (next.kind === "place_divinity") {
      const hasEmpty = state.pantheonSlots.some((s) => s.divinityId === null);
      if (next.options.length > 0 && hasEmpty) {
        state.placeDivinityOffer = {
          mythology: next.mythology,
          options: [...next.options],
        };
        state.step = "PlaceDivinityStep";
        state.activeSeatNo = state.turnOwnerSeatNo;
        return {
          state,
          events,
          phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
        };
      }
    } else if (next.kind === "divinity_effect") {
      state.divinityEffectPrompt = next.prompt;
      state.step = "DivinityEffectStep";
      state.activeSeatNo = state.turnOwnerSeatNo;
      return {
        state,
        events,
        phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
      };
    } else if (next.kind === "choose_progress") {
      if (state.boardProgressTokens.length > 0) {
        state.step = "ChooseProgressTokenStep";
        state.activeSeatNo = state.turnOwnerSeatNo;
        return {
          state,
          events,
          phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
        };
      }
    } else if (next.kind === "great_library") {
      if (next.options.length > 0) {
        state.libraryOffer = [...next.options];
        state.step = "GreatLibraryStep";
        state.activeSeatNo = state.turnOwnerSeatNo;
        return {
          state,
          events,
          phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
        };
      }
    } else if (next.kind === "mausoleum") {
      if (state.discardPile.length > 0) {
        state.step = "MausoleumStep";
        state.activeSeatNo = state.turnOwnerSeatNo;
        return {
          state,
          events,
          phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
        };
      }
    } else if (next.kind === "destroy_card") {
      const opp = getOpponent(state, state.turnOwnerSeatNo);
      const hasTarget = opp.cards.some(
        (cid) => ALL_CARDS_BY_ID[cid]?.color === next.targetColor
      );
      if (hasTarget) {
        state.destroyTargetColor = next.targetColor;
        state.step = "DestroyCardStep";
        state.activeSeatNo = state.turnOwnerSeatNo;
        return {
          state,
          events,
          phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
        };
      }
    }
  }

  // 2. Check if current Age pyramid is empty
  const remainingCards = state.pyramid.filter((s) => s.cardId !== null).length;
  if (remainingCards === 0) {
    state.pendingExtraTurn = false;
    if (state.age < 3) {
      const nextAge = (state.age + 1) as 2 | 3;
      state.age = nextAge;
      const deck = nextAge === 2 ? state.age2Deck : state.age3Deck;
      state.pyramid = buildPyramidForAge(nextAge, deck);

      // Pantheon transition from Age I -> Age II: reveal all placed Divinities, place The Gate, and deal 3 Offering Tokens!
      if (state.config.pantheon && nextAge === 2) {
        let gatePlaced = false;
        for (const ps of state.pantheonSlots) {
          if (ps.divinityId !== null) {
            ps.revealed = true;
          } else if (!gatePlaced) {
            ps.divinityId = "div_gate";
            ps.mythology = "gate";
            ps.revealed = true;
            gatePlaced = true;
          }
        }
        // Place 3 Offering Tokens (-2, -2, -3) onto Age II Row 3 face-down slots (15, 16, 17)
        const offers = [2, 3, 2];
        state.offeringTokensOnPyramid = {
          15: offers[0],
          16: offers[1],
          17: offers[2],
        };
        events.push({
          eventType: "SWD_PANTHEON_REVEALED",
          message:
            "Đền Thờ Pantheon mở cửa! Toàn bộ Thần Linh và Cánh Cổng Thần Giới đã lộ diện cho Kỷ Nguyên II!",
          visibleToSeatNos: "all",
        });
      }

      let chooserSeatNo = state.turnOwnerSeatNo;
      if (state.conflictPos > 0) chooserSeatNo = state.players[1].seatNo;
      else if (state.conflictPos < 0) chooserSeatNo = state.players[0].seatNo;

      const chooser = getPlayer(state, chooserSeatNo);
      state.step = "ChooseAgeStarterStep";
      state.activeSeatNo = chooserSeatNo;
      state.turnNumber += 1;
      state.lastAnim = {
        seq: (state.lastAnim?.seq ?? 0) + 1,
        actorSeatNo: chooserSeatNo,
        action: "age_change",
        summaryVi: `Bước sang Kỷ Nguyên ${nextAge === 2 ? "II" : "III"}! ${chooser.displayName} chọn người đi trước.`,
      };
      events.push({
        eventType: "SWD_AGE_START",
        message: `Kết thúc Kỷ Nguyên ${nextAge - 1}! Bước sang Kỷ Nguyên ${nextAge === 2 ? "II" : "III"} — ${chooser.displayName} chọn người đi trước.`,
        visibleToSeatNos: "all",
      });
      return {
        state,
        events,
        phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
      };
    } else {
      // End of Age III -> Civilian Victory scoring
      const scores = computeScores(state.players, state.conflictPos);
      state.finalScores = scores;
      state.step = "GameOverStep";
      if (scores[0].total > scores[1].total) {
        state.winnerSeatNo = scores[0].seatNo;
        state.victoryType = "civilian";
      } else if (scores[1].total > scores[0].total) {
        state.winnerSeatNo = scores[1].seatNo;
        state.victoryType = "civilian";
      } else if (scores[0].blue > scores[1].blue) {
        state.winnerSeatNo = scores[0].seatNo;
        state.victoryType = "civilian";
      } else if (scores[1].blue > scores[0].blue) {
        state.winnerSeatNo = scores[1].seatNo;
        state.victoryType = "civilian";
      } else {
        state.winnerSeatNo = null;
        state.victoryType = "draw";
      }

      const summary =
        state.winnerSeatNo !== null
          ? `${getPlayer(state, state.winnerSeatNo).displayName} thắng Dân Sự (${scores[0].total} - ${scores[1].total})!`
          : `Hòa tuyệt đối (${scores[0].total} - ${scores[1].total})!`;
      state.lastAnim = {
        seq: (state.lastAnim?.seq ?? 0) + 1,
        actorSeatNo: state.winnerSeatNo ?? state.players[0].seatNo,
        action: "victory",
        summaryVi: summary,
      };
      events.push({
        eventType: "SWD_GAME_OVER",
        message: summary,
        visibleToSeatNos: "all",
      });
      return { state, events, phaseDeadlineMs: null };
    }
  }

  // 3. Continue to next turn (or extra turn!)
  state.step = "TurnStep";
  state.turnNumber += 1;
  if (state.pendingExtraTurn) {
    state.pendingExtraTurn = false;
    state.activeSeatNo = state.turnOwnerSeatNo;
  } else {
    const nextSeat = getOpponent(state, state.turnOwnerSeatNo).seatNo;
    state.turnOwnerSeatNo = nextSeat;
    state.activeSeatNo = nextSeat;
  }

  return {
    state,
    events,
    phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
  };
}

// ============================================================================
// BOT AI (BASE GAME + FULL PANTHEON STRATEGY)
// ============================================================================

function pickBestBotCommand(state: SwdMatchState, botSeatNo: number): SwdCommand {
  const me = getPlayer(state, botSeatNo);
  const opp = getOpponent(state, botSeatNo);
  const isSeat0 = state.players[0].seatNo === botSeatNo;

  if (state.step === "WonderDraftStep") {
    let bestId = state.draftOffer[0];
    let bestScore = -1e9;
    for (const wid of state.draftOffer) {
      const w = ALL_WONDERS_BY_ID[wid];
      if (!w) continue;
      let sc = w.vp * 1.4 + (w.coins ?? 0) * 0.6 + (w.shields ?? 0) * 2.4;
      if (w.specials.includes("play_again")) sc += 4.5;
      if (w.specials.includes("divinity_discount_2")) sc += 4.2;
      if (w.specials.includes("divine_theater")) sc += 4.4;
      if (w.specials.includes("draw_progress_library")) sc += 4.0;
      if (w.specials.includes("produce_raw_choice")) sc += 3.6;
      if (w.specials.includes("produce_mfg_choice")) sc += 3.4;
      if (w.specials.includes("build_from_discard")) sc += 2.6;
      if (sc > bestScore) {
        bestScore = sc;
        bestId = wid;
      }
    }
    return { type: "DRAFT_WONDER", wonderId: bestId };
  }

  if (state.step === "PlaceDivinityStep" && state.placeDivinityOffer) {
    const emptySlots = state.pantheonSlots.filter((s) => s.divinityId === null);
    // Prefer putting strong Divinity in a cheap slot for self (low index if seat0, high index if seat1)
    const sortedSlots = [...emptySlots].sort((a, b) =>
      isSeat0 ? a.slotIndex - b.slotIndex : b.slotIndex - a.slotIndex
    );
    return {
      type: "PLACE_DIVINITY",
      divinityId: state.placeDivinityOffer.options[0],
      slotIndex: sortedSlots[0].slotIndex,
    };
  }

  if (state.step === "DivinityEffectStep" && state.divinityEffectPrompt) {
    const p = state.divinityEffectPrompt;
    if (p.kind === "enki") {
      return { type: "RESOLVE_DIVINITY_EFFECT", tokenId: p.tokens[0] };
    }
    if (p.kind === "nisaba") {
      return { type: "RESOLVE_DIVINITY_EFFECT", scienceSymbol: p.symbols[0] };
    }
    if (p.kind === "baal") {
      return { type: "RESOLVE_DIVINITY_EFFECT", cardId: p.cardIds[0] };
    }
    if (p.kind === "zeus") {
      const rem = state.pyramid.find((s) => s.cardId !== null)!;
      return { type: "RESOLVE_DIVINITY_EFFECT", slotIndex: rem.slotIndex };
    }
    if (p.kind === "anubis") {
      const oppBuilt = opp.wonders.find((w) => w.built);
      if (oppBuilt) {
        return {
          type: "RESOLVE_DIVINITY_EFFECT",
          ownerSeatNo: opp.seatNo,
          wonderId: oppBuilt.wonderId,
        };
      }
      const myBuilt = me.wonders.find((w) => w.built)!;
      return {
        type: "RESOLVE_DIVINITY_EFFECT",
        ownerSeatNo: me.seatNo,
        wonderId: myBuilt.wonderId,
      };
    }
    if (p.kind === "isis") {
      const wSlot = me.wonders.find((w) => !w.built && !w.discardedByLimit)!;
      return {
        type: "RESOLVE_DIVINITY_EFFECT",
        cardId: state.discardPile[0],
        wonderId: wSlot.wonderId,
      };
    }
    if (p.kind === "ra") {
      const oppUnbuilt = opp.wonders.find(
        (w) => !w.built && !w.discardedByLimit
      )!;
      return {
        type: "RESOLVE_DIVINITY_EFFECT",
        wonderId: oppUnbuilt.wonderId,
      };
    }
    if (p.kind === "neptune") {
      // Prefer triggering opponent's -5 or -2 token!
      const pref = isSeat0
        ? (["s2_5", "s2_2", "s1_5", "s1_2"] as MilitaryTokenKey[])
        : (["s1_5", "s1_2", "s2_5", "s2_2"] as MilitaryTokenKey[]);
      const chosen = pref.find((k) => p.tokens.includes(k)) ?? p.tokens[0];
      return { type: "RESOLVE_DIVINITY_EFFECT", militaryToken: chosen };
    }
    if (p.kind === "gate" || p.kind === "divine_theater") {
      return { type: "RESOLVE_DIVINITY_EFFECT", divinityId: p.divinities[0] };
    }
  }

  if (state.step === "ChooseProgressTokenStep") {
    const tokenScore = (tid: ProgressTokenId): number => {
      if (tid === "law") return countDistinctScience(me) >= 5 ? 1000 : 10;
      if (tid === "theology" || tid === "economy" || tid === "engineering") return 9;
      if (tid === "poliorcetics" || tid === "strategy") return 8.6;
      if (tid === "mysticism") return 5 + (me.mythologyTokens.length + me.offeringTokens.length) * 2.5;
      if (tid === "philosophy") return 8.2;
      if (tid === "mathematics") return 6 + (me.progressTokens.length + 1) * 3;
      return 7.5;
    };
    const best = [...state.boardProgressTokens].sort(
      (a, b) => tokenScore(b) - tokenScore(a)
    )[0];
    return { type: "PICK_PROGRESS_TOKEN", tokenId: best };
  }

  if (state.step === "GreatLibraryStep") {
    return { type: "PICK_LIBRARY_TOKEN", tokenId: state.libraryOffer[0] };
  }

  if (state.step === "MausoleumStep") {
    const best = [...state.discardPile].sort((a, b) => {
      const sa = scoreCardForBot(state, me, opp, ALL_CARDS_BY_ID[a], 0, isSeat0);
      const sb = scoreCardForBot(state, me, opp, ALL_CARDS_BY_ID[b], 0, isSeat0);
      return sb - sa;
    })[0];
    return { type: "MAUSOLEUM_BUILD", cardId: best };
  }

  if (state.step === "DestroyCardStep") {
    const targetColor = state.destroyTargetColor ?? "brown";
    const candidates = opp.cards.filter(
      (cid) => ALL_CARDS_BY_ID[cid]?.color === targetColor
    );
    return { type: "DESTROY_OPPONENT_CARD", cardId: candidates[0] };
  }

  if (state.step === "ChooseAgeStarterStep") {
    return {
      type: "CHOOSE_AGE_STARTER",
      starterSeatNo: state.age === 2 ? opp.seatNo : me.seatNo,
    };
  }

  // TurnStep: evaluate Pyramid Cards + Pantheon Divinities (in Age II & III)
  const accessible = state.pyramid.filter((s) =>
    isSlotAccessible(state.pyramid, s.slotIndex)
  );
  const totalBuilt = getTotalBuiltWonders(state.players);
  const myUnbuiltWonders =
    totalBuilt < 7
      ? me.wonders.filter((w) => !w.built && !w.discardedByLimit)
      : [];

  let bestCmd: SwdCommand = {
    type: "DISCARD_CARD",
    slotIndex: accessible[0].slotIndex,
  };
  let bestVal = -1e9;

  // Evaluate Pantheon Divinity Activation (Age II & III)
  if (state.config.pantheon && state.age >= 2) {
    const allOfferingIndices = me.offeringTokens.map((_, idx) => idx);
    for (const ps of state.pantheonSlots) {
      if (!ps.divinityId || !ps.revealed) continue;
      const q = quoteDivinityActivation({
        player: me,
        playerIsSeat0: isSeat0,
        slotIndex: ps.slotIndex,
        divinityId: ps.divinityId,
        useOfferingIndices: allOfferingIndices,
      });
      if (!q.affordable) continue;
      let dVal = 9.5 - q.totalCoins * 0.7;
      if (ps.divinityId === "div_aphrodite") dVal = 14.5 - q.totalCoins * 0.7;
      else if (ps.divinityId === "div_tanit") dVal = 12 * 0.75 - q.totalCoins * 0.7;
      else if (ps.divinityId === "div_astarte") dVal = 11.5 - q.totalCoins * 0.7;
      else if (ps.divinityId === "div_mars") {
        const adv = isSeat0 ? state.conflictPos : -state.conflictPos;
        dVal = adv + 2 >= 9 ? 10000 : 10.5 - q.totalCoins * 0.7;
      } else if (ps.divinityId === "div_ishtar") {
        dVal =
          !getPlayerScienceCounts(me).scales && countDistinctScience(me) >= 5
            ? 10000
            : 11.0 - q.totalCoins * 0.7;
      }
      if (dVal > bestVal) {
        bestVal = dVal;
        bestCmd = {
          type: "ACTIVATE_DIVINITY",
          slotIndex: ps.slotIndex,
          useOfferingIndices: allOfferingIndices,
        };
      }
    }
  }

  for (const slot of accessible) {
    const card = slot.cardId ? ALL_CARDS_BY_ID[slot.cardId] : null;
    if (!card) continue;

    const quote = quoteCardBuild(me, opp, card);
    if (quote.affordable) {
      const val = scoreCardForBot(state, me, opp, card, quote.totalCoins, isSeat0);
      if (val > bestVal) {
        bestVal = val;
        bestCmd = { type: "BUILD_CARD", slotIndex: slot.slotIndex };
      }
    }

    for (const wSlot of myUnbuiltWonders) {
      const wDef = ALL_WONDERS_BY_ID[wSlot.wonderId];
      if (!wDef) continue;
      const wQuote = quoteWonderBuild(me, opp, wDef);
      if (!wQuote.affordable) continue;
      let wVal =
        wDef.vp * 1.6 + (wDef.coins ?? 0) * 0.7 - wQuote.totalCoins * 0.55;
      if (wDef.shields) {
        const nextAdv =
          (isSeat0 ? state.conflictPos : -state.conflictPos) + wDef.shields;
        wVal += nextAdv >= 9 ? 1000 : wDef.shields * 3.0;
      }
      if (
        wDef.specials.includes("play_again") ||
        me.progressTokens.includes("theology")
      ) {
        wVal += 5.5;
      }
      if (wVal > bestVal) {
        bestVal = wVal;
        bestCmd = {
          type: "BUILD_WONDER",
          slotIndex: slot.slotIndex,
          wonderId: wSlot.wonderId,
        };
      }
    }

    const discardVal =
      getDiscardCoinsValue(me) * 0.75 +
      (me.coins <= 2 ? 2.8 : 0) +
      denyThreatBonus(state, opp, card, isSeat0) * 0.85;
    if (discardVal > bestVal) {
      bestVal = discardVal;
      bestCmd = { type: "DISCARD_CARD", slotIndex: slot.slotIndex };
    }
  }

  return bestCmd;
}

function denyThreatBonus(
  state: SwdMatchState,
  opp: SwdPlayerState,
  card: SwdCardDef,
  botIsSeat0: boolean
): number {
  let bonus = 0;
  if (card.science) {
    const oppSci = getPlayerScienceCounts(opp);
    const oppDistinct = countDistinctScience(opp);
    if (oppSci[card.science] === 0 && oppDistinct >= 5) bonus += 120;
    else if (oppSci[card.science] === 1 && state.boardProgressTokens.length > 0)
      bonus += 5;
  }
  if (card.shields) {
    const oppAdv = botIsSeat0 ? -state.conflictPos : state.conflictPos;
    const oppBonus =
      card.color === "red" && opp.progressTokens.includes("strategy") ? 1 : 0;
    if (oppAdv + card.shields + oppBonus >= 9) bonus += 140;
    else if (oppAdv + card.shields + oppBonus >= 6) bonus += 7;
  }
  return bonus;
}

function scoreCardForBot(
  state: SwdMatchState,
  me: SwdPlayerState,
  opp: SwdPlayerState,
  card: SwdCardDef | undefined,
  coinCost: number,
  isSeat0: boolean
): number {
  if (!card) return -100;
  let score = (card.vp ?? 0) * 1.65 - coinCost * 0.65;
  if (card.grandTempleMythology) {
    score += me.mythologyTokens.includes(card.grandTempleMythology) ? 14 : 9.5;
  }
  if (card.shields) {
    const myAdv = isSeat0 ? state.conflictPos : -state.conflictPos;
    const totalSh =
      card.shields +
      (card.color === "red" && me.progressTokens.includes("strategy") ? 1 : 0);
    if (myAdv + totalSh >= 9) return 10000;
    score += totalSh * 2.9;
  }
  if (card.science) {
    const mySci = getPlayerScienceCounts(me);
    const myDistinct = countDistinctScience(me);
    if (mySci[card.science] === 0 && myDistinct >= 5) return 10000;
    if (mySci[card.science] === 1 && state.boardProgressTokens.length > 0) {
      score += 7.5;
    } else if (mySci[card.science] === 0) {
      score += 4.2;
    }
  }
  const ageWeight = state.age === 1 ? 1.5 : state.age === 2 ? 1.0 : 0.4;
  for (const eff of card.effects ?? []) {
    if (eff.kind === "produce") score += eff.amount * 3.4 * ageWeight;
    else if (eff.kind === "produce_choice") score += 4.6 * ageWeight;
    else if (eff.kind === "trade_discount") score += 2.6 * ageWeight;
    else if (eff.kind === "coins") score += eff.amount * 0.72;
    else if (eff.kind === "coins_per_color") {
      const cnt = me.cards.filter(
        (cid) => ALL_CARDS_BY_ID[cid]?.color === eff.color
      ).length;
      score += (cnt + (card.color === eff.color ? 1 : 0)) * eff.amount * 0.65;
    } else if (eff.kind === "coins_per_wonder") {
      score += me.wonders.filter((w) => w.built).length * eff.amount * 0.65;
    } else if (eff.kind === "guild_coins_and_vp") {
      const myCnt = me.cards.filter((cid) =>
        eff.colors.includes(ALL_CARDS_BY_ID[cid]?.color ?? "blue")
      ).length;
      const oppCnt = opp.cards.filter((cid) =>
        eff.colors.includes(ALL_CARDS_BY_ID[cid]?.color ?? "blue")
      ).length;
      score += Math.max(myCnt, oppCnt) * 2.1;
    } else if (eff.kind === "guild_builders") {
      const bestW = Math.max(
        me.wonders.filter((w) => w.built).length,
        opp.wonders.filter((w) => w.built).length
      );
      score += bestW * 3.2;
    } else if (eff.kind === "guild_moneylenders") {
      score += Math.floor(Math.max(me.coins, opp.coins) / 3) * 1.65;
    }
  }
  if (card.chainTo && state.age < 3) score += 1.2;
  score += denyThreatBonus(state, opp, card, isSeat0) * 0.55;
  return score;
}

// ============================================================================
// CARTRIDGE EXPORT
// ============================================================================

export const sevenWondersDuelCartridge: GameCartridge<
  SwdConfig,
  SwdMatchState,
  SwdCommand,
  SwdPlayerView
> = {
  cartridgeId: "seven-wonders-duel",
  title: "7 Wonders Duel",
  subtitle: "Đối kháng 1v1 • 3 Kỷ Nguyên • Bản Gốc & Mở Rộng Pantheon",
  description:
    "Xây dựng nền văn minh cổ đại qua 3 Kỷ Nguyên kim tự tháp, draft Kỳ Quan, triệu hồi 15 vị Thần Pantheon, cạnh tranh Quân Sự, Khoa Học và Tiến Bộ.",
  minSeats: 2,
  maxSeats: 2,
  available: true,

  defaultConfig(): SwdConfig {
    return {
      draftMode: "snake",
      pantheon: true,
      timers: {
        turnSeconds: 90,
        draftSeconds: 45,
      },
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount !== 2) {
      return {
        valid: false,
        error: "7 Wonders Duel yêu cầu đúng 2 người chơi (1v1).",
      };
    }
    const mode = config?.draftMode ?? "snake";
    if (mode !== "snake" && mode !== "random") {
      return { valid: false, error: "Chế độ chọn Kỳ Quan không hợp lệ." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng = Math.random }) {
    if (seats.length !== 2) {
      throw new Error("7 Wonders Duel requires exactly 2 seats.");
    }

    const pantheonEnabled = config?.pantheon !== false;
    const normalized: SwdConfig = {
      draftMode: config?.draftMode === "random" ? "random" : "snake",
      pantheon: pantheonEnabled,
      timers: {
        turnSeconds: Math.max(
          30,
          Math.min(300, Number(config?.timers?.turnSeconds) || 90)
        ),
        draftSeconds: Math.max(
          20,
          Math.min(180, Number(config?.timers?.draftSeconds) || 45)
        ),
      },
    };

    const sortedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo);
    const firstIdx = rng() < 0.5 ? 0 : 1;
    const firstSeatNo = sortedSeats[firstIdx].seatNo;
    const secondSeatNo = sortedSeats[1 - firstIdx].seatNo;

    // Progress Token pool (10 base, or 13 with Pantheon)
    const tokenPool = ALL_PROGRESS_TOKENS.filter(
      (t) => pantheonEnabled || !t.expansion
    ).map((t) => t.id);
    const shuffledTokens = shuffle(tokenPool, rng);
    const boardProgressTokens = shuffledTokens.slice(0, 5);
    const unusedProgressTokens = shuffledTokens.slice(5);

    // Age I / II / III decks (Grand Temples replace Guilds when Pantheon is ON!)
    const age1Deck = shuffle(
      AGE_1_CARDS.map((c) => c.id),
      rng
    ).slice(0, 20);
    const age2Deck = shuffle(
      AGE_2_CARDS.map((c) => c.id),
      rng
    ).slice(0, 20);
    const age3Base = shuffle(
      AGE_3_CARDS.map((c) => c.id),
      rng
    ).slice(0, 17);
    const age3Special = pantheonEnabled
      ? shuffle(
          GRAND_TEMPLE_CARDS.map((c) => c.id),
          rng
        ).slice(0, 3)
      : shuffle(
          GUILD_CARDS.map((c) => c.id),
          rng
        ).slice(0, 3);
    const age3Deck = shuffle([...age3Base, ...age3Special], rng);

    // Wonders pool (12 base, or 14 with Pantheon)
    const wonderPool = ALL_WONDERS.filter(
      (w) => pantheonEnabled || !w.expansion
    ).map((w) => w.id);
    const chosenWonders = shuffle(wonderPool, rng).slice(0, 8);
    const batch1 = chosenWonders.slice(0, 4);
    const batch2 = chosenWonders.slice(4, 8);

    // Pantheon Divinity decks (3 per mythology, shuffled) + 5 Mythology tokens on Age I Row 3 (slots 9..13)
    const divinityDecks: Record<MythologyType, DivinityId[]> = {
      mesopotamia: shuffle(
        ALL_DIVINITIES.filter((d) => d.mythology === "mesopotamia").map(
          (d) => d.id
        ),
        rng
      ),
      phoenicia: shuffle(
        ALL_DIVINITIES.filter((d) => d.mythology === "phoenicia").map((d) => d.id),
        rng
      ),
      greece: shuffle(
        ALL_DIVINITIES.filter((d) => d.mythology === "greece").map((d) => d.id),
        rng
      ),
      egypt: shuffle(
        ALL_DIVINITIES.filter((d) => d.mythology === "egypt").map((d) => d.id),
        rng
      ),
      rome: shuffle(
        ALL_DIVINITIES.filter((d) => d.mythology === "rome").map((d) => d.id),
        rng
      ),
    };

    const mythologyTokensOnPyramid: Record<number, MythologyType> = {};
    if (pantheonEnabled) {
      const shuffledMyths = shuffle(ALL_MYTHOLOGIES, rng);
      // Age I Row 3 face-down slots are indices 9, 10, 11, 12, 13
      [9, 10, 11, 12, 13].forEach((slotIdx, i) => {
        mythologyTokensOnPyramid[slotIdx] = shuffledMyths[i];
      });
    }

    const pantheonSlots: SwdPantheonSlot[] = [0, 1, 2, 3, 4, 5].map((idx) => ({
      slotIndex: idx,
      divinityId: null,
      mythology: null,
      revealed: false,
    }));

    const makePlayer = (
      seat: SeatDescriptor,
      wonderIds: string[]
    ): SwdPlayerState => ({
      seatNo: seat.seatNo,
      actorId: seat.actorId,
      displayName: seat.displayName,
      avatarSeed: seat.avatarSeed,
      coins: 7,
      cards: [],
      wonders: wonderIds.map((wid) => ({
        wonderId: wid,
        built: false,
        tuckedCardId: null,
        discardedByLimit: false,
      })),
      progressTokens: [],
      mythologyTokens: [],
      offeringTokens: [],
      activatedDivinities: [],
      astarteCoins: 0,
      nisabaSymbol: null,
    });

    const isRandomDraft = normalized.draftMode === "random";
    const players: [SwdPlayerState, SwdPlayerState] = isRandomDraft
      ? [
          makePlayer(sortedSeats[0], batch1),
          makePlayer(sortedSeats[1], batch2),
        ]
      : [makePlayer(sortedSeats[0], []), makePlayer(sortedSeats[1], [])];

    const state: SwdMatchState = {
      config: normalized,
      step: isRandomDraft ? "TurnStep" : "WonderDraftStep",
      age: 1,
      turnNumber: 1,
      activeSeatNo: firstSeatNo,
      firstSeatNo,
      turnOwnerSeatNo: firstSeatNo,
      pendingExtraTurn: false,
      pendingInterrupts: [],
      draftBatch: 1,
      draftOffer: isRandomDraft ? [] : batch1,
      draftBatch2Pool: isRandomDraft ? [] : batch2,
      draftTurnQueue: isRandomDraft
        ? []
        : [firstSeatNo, secondSeatNo, secondSeatNo],
      pyramid: buildPyramidForAge(1, age1Deck),
      age2Deck,
      age3Deck,
      discardPile: [],
      conflictPos: 0,
      militaryTokens: {
        s2Lose2Used: false,
        s2Lose5Used: false,
        s1Lose2Used: false,
        s1Lose5Used: false,
      },
      boardProgressTokens,
      unusedProgressTokens,
      libraryOffer: [],
      destroyTargetColor: null,
      pantheonSlots,
      divinityDecks,
      mythologyTokensOnPyramid,
      offeringTokensOnPyramid: {},
      placeDivinityOffer: null,
      divinityEffectPrompt: null,
      minervaPos: null,
      minervaOwnerSeatNo: null,
      players,
      lastAnim: null,
      winnerSeatNo: null,
      victoryType: null,
      finalScores: null,
      rngCounter: 1,
    };

    const firstPlayer = getPlayer(state, firstSeatNo);
    const modeTag = pantheonEnabled ? " (Bản Mở Rộng Pantheon)" : " (Bản Gốc)";
    const events: MatchEventRecord[] = [
      {
        eventType: "SWD_MATCH_STARTED",
        message: isRandomDraft
          ? `7 Wonders Duel${modeTag} bắt đầu! ${firstPlayer.displayName} đi trước Kỷ Nguyên I.`
          : `7 Wonders Duel${modeTag} bắt đầu! ${firstPlayer.displayName} chọn Kỳ Quan đầu tiên (Draft 1/2).`,
        visibleToSeatNos: "all",
      },
    ];

    const deadlineSeconds = isRandomDraft
      ? normalized.timers.turnSeconds
      : normalized.timers.draftSeconds;

    return {
      state,
      events,
      phaseDeadlineMs: nowMs + deadlineSeconds * 1000,
    };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    if (prevState.step === "GameOverStep") {
      throw new Error("Trận đấu đã kết thúc.");
    }
    if (actorSeatNo !== prevState.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const state = cloneState(prevState);
    const events: MatchEventRecord[] = [];
    const actor = getPlayer(state, actorSeatNo);
    const opponent = getOpponent(state, actorSeatNo);
    const actorIsSeat0 = state.players[0].seatNo === actorSeatNo;

    // ------------------------------------------------------------------
    // 1. WONDER DRAFT STEP
    // ------------------------------------------------------------------
    if (command.type === "DRAFT_WONDER") {
      if (state.step !== "WonderDraftStep") {
        throw new Error("Không ở giai đoạn chọn Kỳ Quan.");
      }
      const idx = state.draftOffer.indexOf(command.wonderId);
      if (idx === -1) throw new Error("Kỳ Quan không có trong danh sách chọn.");
      const wDef = ALL_WONDERS_BY_ID[command.wonderId];
      state.draftOffer.splice(idx, 1);
      actor.wonders.push({
        wonderId: command.wonderId,
        built: false,
        tuckedCardId: null,
        discardedByLimit: false,
      });
      state.draftTurnQueue.shift();

      events.push({
        eventType: "SWD_WONDER_DRAFTED",
        message: `${actor.displayName} chọn Kỳ Quan ${wDef?.nameVi ?? command.wonderId}.`,
        visibleToSeatNos: "all",
      });
      state.lastAnim = {
        seq: (state.lastAnim?.seq ?? 0) + 1,
        actorSeatNo,
        action: "draft_wonder",
        wonderId: command.wonderId,
        summaryVi: `${actor.displayName} chọn ${wDef?.nameVi ?? command.wonderId}`,
      };

      if (state.draftOffer.length === 1) {
        const lastWonderId = state.draftOffer.shift()!;
        const lastDef = ALL_WONDERS_BY_ID[lastWonderId];
        const receiver =
          state.players[0].wonders.length <= state.players[1].wonders.length
            ? state.players[0]
            : state.players[1];
        receiver.wonders.push({
          wonderId: lastWonderId,
          built: false,
          tuckedCardId: null,
          discardedByLimit: false,
        });
        events.push({
          eventType: "SWD_WONDER_AUTO",
          message: `${receiver.displayName} tự động nhận Kỳ Quan cuối vòng: ${lastDef?.nameVi ?? lastWonderId}.`,
          visibleToSeatNos: "all",
        });

        if (state.draftBatch === 1) {
          const secondSeatNo = getOpponent(state, state.firstSeatNo).seatNo;
          state.draftBatch = 2;
          state.draftOffer = [...state.draftBatch2Pool];
          state.draftBatch2Pool = [];
          state.draftTurnQueue = [
            secondSeatNo,
            state.firstSeatNo,
            state.firstSeatNo,
          ];
          state.activeSeatNo = state.draftTurnQueue[0];
          return {
            state,
            events,
            phaseDeadlineMs: nowMs + state.config.timers.draftSeconds * 1000,
          };
        } else {
          state.step = "TurnStep";
          state.activeSeatNo = state.firstSeatNo;
          state.turnOwnerSeatNo = state.firstSeatNo;
          const starter = getPlayer(state, state.firstSeatNo);
          events.push({
            eventType: "SWD_DRAFT_COMPLETE",
            message: `Hoàn tất chọn 8 Kỳ Quan! ${starter.displayName} đi lượt đầu Kỷ Nguyên I.`,
            visibleToSeatNos: "all",
          });
          return {
            state,
            events,
            phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
          };
        }
      }

      state.activeSeatNo = state.draftTurnQueue[0];
      return {
        state,
        events,
        phaseDeadlineMs: nowMs + state.config.timers.draftSeconds * 1000,
      };
    }

    // ------------------------------------------------------------------
    // 2. TURN STEP — BUILD CARD / DISCARD / BUILD WONDER / ACTIVATE DIVINITY
    // ------------------------------------------------------------------
    if (command.type === "BUILD_CARD") {
      if (state.step !== "TurnStep") {
        throw new Error("Hiện không thể xây công trình từ Kim Tự Tháp.");
      }
      if (!isSlotAccessible(state.pyramid, command.slotIndex)) {
        throw new Error("Thẻ này đang bị che hoặc đã được lấy.");
      }
      const slot = state.pyramid[command.slotIndex];
      const card = ALL_CARDS_BY_ID[slot.cardId!];
      if (!card) throw new Error("Thẻ không tồn tại.");

      const quote = quoteCardBuild(actor, opponent, card);
      if (!quote.affordable) {
        throw new Error(
          `Không đủ xu để xây ${card.nameVi} (cần ${quote.totalCoins} xu).`
        );
      }

      slot.cardId = null;
      flipNewlyUncoveredAndClaimTokens(state, actor, events);

      spendPlayerCoins(actor, quote.totalCoins);
      if (quote.tradingCoins > 0 && opponent.progressTokens.includes("economy")) {
        opponent.coins += quote.tradingCoins;
        events.push({
          eventType: "SWD_ECONOMY_TAX",
          message: `${opponent.displayName} thu +${quote.tradingCoins} xu nhờ Token Kinh Tế!`,
          visibleToSeatNos: "all",
        });
      }

      let urbanismBonus = 0;
      if (quote.viaChain && actor.progressTokens.includes("urbanism")) {
        actor.coins += 4;
        urbanismBonus = 4;
      }

      const res = applyCardConstructed(state, actor, opponent, card, events);
      const netCoins = res.coinsGained + urbanismBonus - quote.totalCoins;

      if (!res.ended) {
        state.lastAnim = {
          seq: (state.lastAnim?.seq ?? 0) + 1,
          actorSeatNo,
          action: "build_card",
          cardId: card.id,
          coinsDelta: netCoins,
          shieldsDelta: res.shieldsGained,
          summaryVi: quote.viaGrandTempleToken
            ? `${actor.displayName} xây miễn phí ${card.nameVi} nhờ Token Thần Thoại!`
            : quote.viaChain
              ? `${actor.displayName} xây miễn phí ${card.nameVi} qua Liên Kết${urbanismBonus ? " (+4 xu Đô Thị Hóa)" : ""}`
              : quote.viaEngineering
                ? `${actor.displayName} xây ${card.nameVi} với 1 xu (Kỹ Thuật Công Trình)`
                : `${actor.displayName} xây ${card.nameVi}${quote.totalCoins > 0 ? ` (-${quote.totalCoins} xu)` : ""}`,
        };
        events.push({
          eventType: "SWD_BUILD_CARD",
          message: state.lastAnim.summaryVi,
          visibleToSeatNos: "all",
        });
      }

      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "DISCARD_CARD") {
      if (state.step !== "TurnStep") {
        throw new Error("Hiện không thể bỏ thẻ lấy xu.");
      }
      if (!isSlotAccessible(state.pyramid, command.slotIndex)) {
        throw new Error("Thẻ này đang bị che hoặc đã được lấy.");
      }
      const slot = state.pyramid[command.slotIndex];
      const cardId = slot.cardId!;
      const card = ALL_CARDS_BY_ID[cardId];

      slot.cardId = null;
      flipNewlyUncoveredAndClaimTokens(state, actor, events);

      const gain = getDiscardCoinsValue(actor);
      actor.coins += gain;
      state.discardPile.push(cardId);

      state.lastAnim = {
        seq: (state.lastAnim?.seq ?? 0) + 1,
        actorSeatNo,
        action: "discard_card",
        cardId,
        coinsDelta: gain,
        summaryVi: `${actor.displayName} bỏ ${card?.nameVi ?? cardId} lấy +${gain} xu`,
      };
      events.push({
        eventType: "SWD_DISCARD_CARD",
        message: state.lastAnim.summaryVi,
        visibleToSeatNos: "all",
      });

      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "BUILD_WONDER") {
      if (state.step !== "TurnStep") {
        throw new Error("Hiện không thể xây Kỳ Quan.");
      }
      if (getTotalBuiltWonders(state.players) >= 7) {
        throw new Error("Đã đạt giới hạn tối đa 7 Kỳ Quan trong trận.");
      }
      if (!isSlotAccessible(state.pyramid, command.slotIndex)) {
        throw new Error("Thẻ này đang bị che hoặc đã được lấy.");
      }
      const wSlot = actor.wonders.find((w) => w.wonderId === command.wonderId);
      if (!wSlot || wSlot.built || wSlot.discardedByLimit) {
        throw new Error("Kỳ Quan không khả dụng để xây.");
      }
      const wDef = ALL_WONDERS_BY_ID[wSlot.wonderId];
      if (!wDef) throw new Error("Không tìm thấy dữ liệu Kỳ Quan.");

      const quote = quoteWonderBuild(actor, opponent, wDef);
      if (!quote.affordable) {
        throw new Error(
          `Không đủ xu để xây ${wDef.nameVi} (cần ${quote.totalCoins} xu).`
        );
      }

      const slot = state.pyramid[command.slotIndex];
      const tuckedCardId = slot.cardId!;
      slot.cardId = null;
      flipNewlyUncoveredAndClaimTokens(state, actor, events);

      spendPlayerCoins(actor, quote.totalCoins);
      if (quote.tradingCoins > 0 && opponent.progressTokens.includes("economy")) {
        opponent.coins += quote.tradingCoins;
        events.push({
          eventType: "SWD_ECONOMY_TAX",
          message: `${opponent.displayName} thu +${quote.tradingCoins} xu nhờ Token Kinh Tế!`,
          visibleToSeatNos: "all",
        });
      }

      resolveWonderBuilt(
        state,
        actor,
        opponent,
        wSlot,
        tuckedCardId,
        quote.totalCoins,
        events
      );
      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "ACTIVATE_DIVINITY") {
      if (state.step !== "TurnStep" || !state.config.pantheon || state.age < 2) {
        throw new Error("Chỉ có thể triệu hồi Thần Linh từ Kỷ Nguyên II trở đi.");
      }
      const pSlot = state.pantheonSlots[command.slotIndex];
      if (!pSlot || !pSlot.divinityId || !pSlot.revealed) {
        throw new Error("Ô Pantheon này không có Thần Linh khả dụng.");
      }
      const offerIndices = (command.useOfferingIndices ?? []).filter(
        (i) => i >= 0 && i < actor.offeringTokens.length
      );
      const quote = quoteDivinityActivation({
        player: actor,
        playerIsSeat0: actorIsSeat0,
        slotIndex: pSlot.slotIndex,
        divinityId: pSlot.divinityId,
        useOfferingIndices: offerIndices,
      });
      if (!quote.affordable) {
        throw new Error(
          `Không đủ xu triệu hồi Thần (cần ${quote.totalCoins} xu).`
        );
      }

      const divId = pSlot.divinityId;
      pSlot.divinityId = null;
      pSlot.mythology = null;

      // Consume used offering tokens (descending index order)
      const uniqueDesc = Array.from(new Set(offerIndices)).sort((a, b) => b - a);
      for (const idx of uniqueDesc) {
        actor.offeringTokens.splice(idx, 1);
      }
      spendPlayerCoins(actor, quote.totalCoins);

      applyDivinityActivated(
        state,
        actor,
        opponent,
        divId,
        quote.totalCoins,
        events
      );
      return advanceAfterAction(state, events, nowMs);
    }

    // ------------------------------------------------------------------
    // 3. PANTHEON INTERRUPT STEPS (PLACE_DIVINITY / RESOLVE_DIVINITY_EFFECT)
    // ------------------------------------------------------------------
    if (command.type === "PLACE_DIVINITY") {
      if (state.step !== "PlaceDivinityStep" || !state.placeDivinityOffer) {
        throw new Error("Không ở bước đặt Thần Linh vào Đền Pantheon.");
      }
      const offer = state.placeDivinityOffer;
      if (!offer.options.includes(command.divinityId)) {
        throw new Error("Thần Linh không nằm trong 2 lựa chọn rút được.");
      }
      const targetSlot = state.pantheonSlots[command.slotIndex];
      if (!targetSlot || targetSlot.divinityId !== null) {
        throw new Error("Ô Pantheon đã có Thần Linh.");
      }

      targetSlot.divinityId = command.divinityId;
      targetSlot.mythology = offer.mythology;
      targetSlot.revealed = false;

      // Return unchosen Divinity to bottom of its mythology deck
      for (const d of offer.options) {
        if (d !== command.divinityId) {
          state.divinityDecks[offer.mythology].push(d);
        }
      }
      state.placeDivinityOffer = null;

      state.lastAnim = {
        seq: (state.lastAnim?.seq ?? 0) + 1,
        actorSeatNo,
        action: "place_divinity",
        summaryVi: `${actor.displayName} đặt 1 vị Thần ${MYTHOLOGY_META[offer.mythology].nameVi} vào ô #${command.slotIndex + 1} Pantheon`,
      };
      events.push({
        eventType: "SWD_PLACE_DIVINITY",
        message: state.lastAnim.summaryVi,
        visibleToSeatNos: "all",
      });
      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "RESOLVE_DIVINITY_EFFECT") {
      if (state.step !== "DivinityEffectStep" || !state.divinityEffectPrompt) {
        throw new Error("Không ở bước chọn hiệu ứng Thần Linh.");
      }
      const prompt = state.divinityEffectPrompt;
      state.divinityEffectPrompt = null;

      if (prompt.kind === "enki") {
        if (!command.tokenId || !prompt.tokens.includes(command.tokenId)) {
          throw new Error("Token Enki không hợp lệ.");
        }
        state.unusedProgressTokens = state.unusedProgressTokens.filter(
          (t) => t !== command.tokenId
        );
        grantProgressToken(state, actor, command.tokenId, events);
      } else if (prompt.kind === "nisaba") {
        if (
          !command.scienceSymbol ||
          !prompt.symbols.includes(command.scienceSymbol)
        ) {
          throw new Error("Biểu tượng Khoa Học Nisaba không hợp lệ.");
        }
        actor.nisabaSymbol = command.scienceSymbol;
        const counts = getPlayerScienceCounts(actor);
        if (
          counts[command.scienceSymbol] === 2 &&
          state.boardProgressTokens.length > 0
        ) {
          state.pendingInterrupts.push({ kind: "choose_progress" });
        }
        if (countDistinctScience(actor) >= 6) {
          finalizeInstantVictory(state, actor.seatNo, "science", events);
        }
      } else if (prompt.kind === "baal") {
        if (!command.cardId || !prompt.cardIds.includes(command.cardId)) {
          throw new Error("Thẻ Nâu/Xám cần cướp không hợp lệ.");
        }
        const idx = opponent.cards.indexOf(command.cardId);
        if (idx === -1) throw new Error("Đối thủ không còn thẻ này.");
        opponent.cards.splice(idx, 1);
        actor.cards.push(command.cardId);
        const c = ALL_CARDS_BY_ID[command.cardId];
        events.push({
          eventType: "SWD_BAAL_STEAL",
          message: `${actor.displayName} dùng Thần Baal cướp ${c?.nameVi ?? command.cardId} từ ${opponent.displayName}!`,
          visibleToSeatNos: "all",
        });
      } else if (prompt.kind === "zeus") {
        if (
          command.slotIndex === undefined ||
          !state.pyramid[command.slotIndex]?.cardId
        ) {
          throw new Error("Ô Kim Tự Tháp cần loại không hợp lệ.");
        }
        const s = state.pyramid[command.slotIndex];
        const removedId = s.cardId!;
        s.cardId = null;
        delete state.mythologyTokensOnPyramid[command.slotIndex];
        delete state.offeringTokensOnPyramid[command.slotIndex];
        state.discardPile.push(removedId);
        flipNewlyUncoveredAndClaimTokens(state, actor, events);
        events.push({
          eventType: "SWD_ZEUS_SMITE",
          message: `${actor.displayName} dùng Thần Zeus đánh tan 1 lá bài khỏi Kim Tự Tháp!`,
          visibleToSeatNos: "all",
        });
      } else if (prompt.kind === "anubis") {
        const owner =
          command.ownerSeatNo !== undefined
            ? getPlayer(state, command.ownerSeatNo)
            : opponent;
        const ws = owner.wonders.find(
          (w) => w.wonderId === command.wonderId && w.built
        );
        if (!ws) throw new Error("Kỳ Quan cần hủy không hợp lệ.");
        ws.built = false;
        if (ws.tuckedCardId) {
          state.discardPile.push(ws.tuckedCardId);
          ws.tuckedCardId = null;
        }
        // Re-enable any 8th wonder discarded by 7-limit since total built is now < 7
        for (const p of state.players) {
          for (const w of p.wonders) {
            if (!w.built) w.discardedByLimit = false;
          }
        }
        const wDef = ALL_WONDERS_BY_ID[ws.wonderId];
        events.push({
          eventType: "SWD_ANUBIS_UNBUILD",
          message: `${actor.displayName} dùng Thần Anubis hủy Kỳ Quan ${wDef?.nameVi ?? ws.wonderId} của ${owner.displayName}!`,
          visibleToSeatNos: "all",
        });
      } else if (prompt.kind === "isis") {
        if (!command.cardId || !command.wonderId) {
          throw new Error("Cần chọn lá bài bỏ và Kỳ Quan chưa xây cho Isis.");
        }
        const dIdx = state.discardPile.indexOf(command.cardId);
        const ws = actor.wonders.find(
          (w) =>
            w.wonderId === command.wonderId && !w.built && !w.discardedByLimit
        );
        if (dIdx === -1 || !ws) {
          throw new Error("Lựa chọn Isis không hợp lệ.");
        }
        state.discardPile.splice(dIdx, 1);
        resolveWonderBuilt(state, actor, opponent, ws, command.cardId, 0, events);
      } else if (prompt.kind === "ra") {
        const idx = opponent.wonders.findIndex(
          (w) =>
            w.wonderId === command.wonderId && !w.built && !w.discardedByLimit
        );
        if (idx === -1) throw new Error("Kỳ Quan chưa xây của đối thủ không hợp lệ.");
        const [stolen] = opponent.wonders.splice(idx, 1);
        actor.wonders.push(stolen);
        const wDef = ALL_WONDERS_BY_ID[stolen.wonderId];
        events.push({
          eventType: "SWD_RA_STEAL_WONDER",
          message: `${actor.displayName} dùng Thần Ra cướp Kỳ Quan ${wDef?.nameVi ?? stolen.wonderId} của ${opponent.displayName}!`,
          visibleToSeatNos: "all",
        });
      } else if (prompt.kind === "neptune") {
        if (
          !command.militaryToken ||
          !prompt.tokens.includes(command.militaryToken)
        ) {
          throw new Error("Token quân sự Neptune không hợp lệ.");
        }
        const tk = command.militaryToken;
        if (tk === "s1_2") {
          state.militaryTokens.s1Lose2Used = true;
          if (!actorIsSeat0) {
            const lost = Math.min(state.players[0].coins, 2);
            state.players[0].coins -= lost;
          }
        } else if (tk === "s1_5") {
          state.militaryTokens.s1Lose5Used = true;
          if (!actorIsSeat0) {
            const lost = Math.min(state.players[0].coins, 5);
            state.players[0].coins -= lost;
          }
        } else if (tk === "s2_2") {
          state.militaryTokens.s2Lose2Used = true;
          if (actorIsSeat0) {
            const lost = Math.min(state.players[1].coins, 2);
            state.players[1].coins -= lost;
          }
        } else if (tk === "s2_5") {
          state.militaryTokens.s2Lose5Used = true;
          if (actorIsSeat0) {
            const lost = Math.min(state.players[1].coins, 5);
            state.players[1].coins -= lost;
          }
        }
        events.push({
          eventType: "SWD_NEPTUNE_STRIKE",
          message: `${actor.displayName} kích hoạt hiệu ứng Thần Biển Neptune!`,
          visibleToSeatNos: "all",
        });
      } else if (prompt.kind === "gate" || prompt.kind === "divine_theater") {
        if (
          !command.divinityId ||
          !prompt.divinities.includes(command.divinityId)
        ) {
          throw new Error("Thần Linh lựa chọn không hợp lệ.");
        }
        const chosenDef = ALL_DIVINITIES_BY_ID[command.divinityId];
        if (chosenDef.mythology !== "gate") {
          const deck = state.divinityDecks[chosenDef.mythology];
          const di = deck.indexOf(command.divinityId);
          if (di !== -1) deck.splice(di, 1);
        }
        applyDivinityActivated(
          state,
          actor,
          opponent,
          command.divinityId,
          0,
          events
        );
      }

      return advanceAfterAction(state, events, nowMs);
    }

    // ------------------------------------------------------------------
    // 4. STANDARD INTERRUPT STEPS
    // ------------------------------------------------------------------
    if (command.type === "PICK_PROGRESS_TOKEN") {
      if (state.step !== "ChooseProgressTokenStep") {
        throw new Error("Không ở bước chọn Token Tiến Bộ.");
      }
      const idx = state.boardProgressTokens.indexOf(command.tokenId);
      if (idx === -1) throw new Error("Token Tiến Bộ không còn trên bàn.");
      state.boardProgressTokens.splice(idx, 1);
      const ended = grantProgressToken(state, actor, command.tokenId, events);
      if (!ended) {
        const def = ALL_PROGRESS_TOKENS_BY_ID[command.tokenId];
        state.lastAnim = {
          seq: (state.lastAnim?.seq ?? 0) + 1,
          actorSeatNo,
          action: "pick_progress",
          tokenId: command.tokenId,
          coinsDelta: def.immediateCoins ?? 0,
          summaryVi: `${actor.displayName} nhận Token ${def.nameVi}`,
        };
      }
      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "PICK_LIBRARY_TOKEN") {
      if (state.step !== "GreatLibraryStep") {
        throw new Error("Không ở bước Đại Thư Viện Alexandria.");
      }
      if (!state.libraryOffer.includes(command.tokenId)) {
        throw new Error("Token không nằm trong 3 lựa chọn của Đại Thư Viện.");
      }
      state.unusedProgressTokens = state.unusedProgressTokens.filter(
        (t) => t !== command.tokenId
      );
      state.libraryOffer = [];
      const ended = grantProgressToken(state, actor, command.tokenId, events);
      if (!ended) {
        const def = ALL_PROGRESS_TOKENS_BY_ID[command.tokenId];
        state.lastAnim = {
          seq: (state.lastAnim?.seq ?? 0) + 1,
          actorSeatNo,
          action: "pick_progress",
          tokenId: command.tokenId,
          coinsDelta: def.immediateCoins ?? 0,
          summaryVi: `${actor.displayName} chọn ${def.nameVi} từ Đại Thư Viện`,
        };
      }
      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "MAUSOLEUM_BUILD") {
      if (state.step !== "MausoleumStep") {
        throw new Error("Không ở bước Lăng Mộ / Hades.");
      }
      const idx = state.discardPile.indexOf(command.cardId);
      if (idx === -1) throw new Error("Thẻ này không nằm trong chồng bài bỏ.");
      const card = ALL_CARDS_BY_ID[command.cardId];
      if (!card) throw new Error("Thẻ không tồn tại.");

      state.discardPile.splice(idx, 1);
      const res = applyCardConstructed(state, actor, opponent, card, events);
      if (!res.ended) {
        state.lastAnim = {
          seq: (state.lastAnim?.seq ?? 0) + 1,
          actorSeatNo,
          action: "build_card",
          cardId: card.id,
          coinsDelta: res.coinsGained,
          shieldsDelta: res.shieldsGained,
          summaryVi: `${actor.displayName} hồi sinh miễn phí ${card.nameVi} từ chồng bài bỏ!`,
        };
        events.push({
          eventType: "SWD_MAUSOLEUM",
          message: state.lastAnim.summaryVi,
          visibleToSeatNos: "all",
        });
      }
      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "DESTROY_OPPONENT_CARD") {
      if (state.step !== "DestroyCardStep") {
        throw new Error("Không ở bước phá hủy công trình đối thủ.");
      }
      const targetColor = state.destroyTargetColor;
      const idx = opponent.cards.indexOf(command.cardId);
      const card = ALL_CARDS_BY_ID[command.cardId];
      if (idx === -1 || !card || card.color !== targetColor) {
        throw new Error("Công trình đối thủ không hợp lệ để phá hủy.");
      }
      opponent.cards.splice(idx, 1);
      state.discardPile.push(card.id);
      state.destroyTargetColor = null;

      state.lastAnim = {
        seq: (state.lastAnim?.seq ?? 0) + 1,
        actorSeatNo,
        action: "destroy_card",
        cardId: card.id,
        summaryVi: `${actor.displayName} phá hủy ${card.nameVi} của ${opponent.displayName}!`,
      };
      events.push({
        eventType: "SWD_DESTROY_CARD",
        message: state.lastAnim.summaryVi,
        visibleToSeatNos: "all",
      });
      return advanceAfterAction(state, events, nowMs);
    }

    if (command.type === "CHOOSE_AGE_STARTER") {
      if (state.step !== "ChooseAgeStarterStep") {
        throw new Error("Không ở bước chọn người đi trước Kỷ Nguyên mới.");
      }
      if (
        command.starterSeatNo !== state.players[0].seatNo &&
        command.starterSeatNo !== state.players[1].seatNo
      ) {
        throw new Error("Người đi trước không hợp lệ.");
      }
      const starter = getPlayer(state, command.starterSeatNo);
      state.step = "TurnStep";
      state.turnOwnerSeatNo = command.starterSeatNo;
      state.activeSeatNo = command.starterSeatNo;

      events.push({
        eventType: "SWD_AGE_STARTER_CHOSEN",
        message: `${actor.displayName} chọn ${starter.displayName} đi trước Kỷ Nguyên ${state.age === 2 ? "II" : "III"}.`,
        visibleToSeatNos: "all",
      });

      return {
        state,
        events,
        phaseDeadlineMs: nowMs + state.config.timers.turnSeconds * 1000,
      };
    }

    throw new Error("Lệnh không được hỗ trợ.");
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.step === "GameOverStep") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    const autoCmd = pickBestBotCommand(state, state.activeSeatNo);
    return sevenWondersDuelCartridge.reduce({
      state,
      command: autoCmd,
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let result = current;
    let guard = 0;
    while (
      result.state.step !== "GameOverStep" &&
      botSeatNos.includes(result.state.activeSeatNo) &&
      guard < 32
    ) {
      guard += 1;
      const cmd = pickBestBotCommand(result.state, result.state.activeSeatNo);
      const next = sevenWondersDuelCartridge.reduce({
        state: result.state,
        command: cmd,
        actorSeatNo: result.state.activeSeatNo,
        nowMs,
      });
      result = {
        state: next.state,
        events: [...result.events, ...next.events],
        phaseDeadlineMs: next.phaseDeadlineMs,
      };
    }
    return result;
  },

  projectView({ state, viewerSeatNo }): SwdPlayerView {
    const pyramid: SwdViewPyramidSlot[] = state.pyramid.map((slot) => ({
      slotIndex: slot.slotIndex,
      row: slot.row,
      xUnits: slot.xUnits,
      taken: slot.cardId === null,
      faceUp: slot.faceUp,
      accessible: isSlotAccessible(state.pyramid, slot.slotIndex),
      cardId: slot.faceUp ? slot.cardId : null,
      coveredBy: slot.coveredBy,
      mythologyToken: state.mythologyTokensOnPyramid[slot.slotIndex] ?? null,
      offeringToken: state.offeringTokensOnPyramid[slot.slotIndex] ?? null,
    }));

    // Anti-cheat: hide face-down Pantheon Divinities in Age I!
    const pantheonSlots: SwdViewPantheonSlot[] = state.pantheonSlots.map(
      (ps) => ({
        slotIndex: ps.slotIndex,
        mythology: ps.mythology,
        revealed: ps.revealed,
        divinityId: ps.revealed ? ps.divinityId : null,
      })
    );

    let draftPicksLeftInTurn = 0;
    if (state.step === "WonderDraftStep") {
      for (const s of state.draftTurnQueue) {
        if (s === state.activeSeatNo) draftPicksLeftInTurn += 1;
        else break;
      }
    }

    const isActiveViewer =
      viewerSeatNo !== null && viewerSeatNo === state.activeSeatNo;

    return {
      config: state.config,
      step: state.step,
      age: state.age,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      isMyTurn: isActiveViewer,
      pendingExtraTurn: state.pendingExtraTurn,
      draftBatch: state.draftBatch,
      draftOffer: state.draftOffer,
      draftPicksLeftInTurn,
      pyramid,
      discardPile: state.discardPile,
      conflictPos: state.conflictPos,
      militaryTokens: state.militaryTokens,
      boardProgressTokens: state.boardProgressTokens,
      unusedProgressCount: state.unusedProgressTokens.length,
      libraryOffer:
        state.step === "GreatLibraryStep" ? state.libraryOffer : [],
      destroyTargetColor: state.destroyTargetColor,
      pantheonSlots,
      // Anti-cheat: only reveal the 2 drawn Divinities to the player placing them!
      placeDivinityOffer:
        state.step === "PlaceDivinityStep" && isActiveViewer
          ? state.placeDivinityOffer
          : null,
      divinityEffectPrompt:
        state.step === "DivinityEffectStep" ? state.divinityEffectPrompt : null,
      minervaPos: state.minervaPos,
      minervaOwnerSeatNo: state.minervaOwnerSeatNo,
      players: state.players,
      totalBuiltWonders: getTotalBuiltWonders(state.players),
      liveScores: computeScores(state.players, state.conflictPos),
      lastAnim: state.lastAnim,
      winnerSeatNo: state.winnerSeatNo,
      victoryType: state.victoryType,
      finalScores: state.finalScores,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "public",
        label: "Phòng chung",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state) {
    return state.step === "GameOverStep";
  },

  getWinningFaction(state) {
    if (state.step !== "GameOverStep") return null;
    if (state.winnerSeatNo === null) return "DRAW";
    const winner = state.players.find((p) => p.seatNo === state.winnerSeatNo);
    return winner ? winner.displayName : `SEAT_${state.winnerSeatNo}`;
  },
};
