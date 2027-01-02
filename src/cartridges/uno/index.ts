import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";

export type UnoMode = "classic" | "flip";
export type UnoFlipSide = "light" | "dark";
export type UnoLightColor = "red" | "yellow" | "green" | "blue";
export type UnoDarkColor = "pink" | "teal" | "orange" | "purple";
export type UnoColor = UnoLightColor | UnoDarkColor;
export type UnoCardColor = UnoColor | "wild";
export type UnoCardValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "wild_draw4"
  | "draw1"
  | "flip"
  | "wild_draw2"
  | "draw5"
  | "skip_everyone"
  | "wild_draw_color";

export type UnoStackingMode = "off" | "same_only" | "progressive";
export type UnoDrawMode = "draw_one" | "draw_to_match";

export interface UnoCardFace {
  color: UnoCardColor;
  value: UnoCardValue;
}

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoCardValue;
  /** Populated in UNO Flip mode (never leaked to clients in projectView) */
  light?: UnoCardFace;
  dark?: UnoCardFace;
}

export interface UnoConfig {
  /** "classic" = 108-card Classic Mattel UNO; "flip" = 112-card Double-Sided UNO Flip! */
  mode?: UnoMode;
  /** 0 = Single Round quick win; 100 / 200 / 500 = Official Mattel cumulative score race */
  targetScore: 0 | 100 | 200 | 500;
  /** Default true: 0 rotates all hands in direction (Classic), 7 swaps hands with any chosen player (Classic & Flip) */
  sevenZeroRule: boolean;
  /** Official Mattel default is "off"; toggleable to "same_only" or "progressive" */
  stackingMode: UnoStackingMode;
  /** Optional Jump-In house rule: play exact identical non-wild card out of turn */
  jumpInRule: boolean;
  /** Official Mattel default is "draw_one"; optional "draw_to_match" */
  drawMode: UnoDrawMode;
  /** Official Mattel Wild Draw Challenge (+4/+6 Classic, +2/+4 Flip Light, Draw-Color/+2 Flip Dark) when stacking is off */
  wd4ChallengeEnabled: boolean;
  timers?: {
    turnSeconds: number;
  };
}

export type UnoPhase =
  | "awaiting_opening_color"
  | "playing"
  | "drawn_card_decision"
  | "awaiting_wd4_challenge"
  | "awaiting_swap_target"
  | "round_over"
  | "match_over";

export type UnoChallengeKind = "wild_draw4" | "wild_draw2" | "wild_draw_color";

export interface UnoPendingWd4Challenge {
  kind?: UnoChallengeKind;
  actorSeatNo: number;
  targetSeatNo: number;
  previousActiveColor: UnoColor;
  chosenColor: UnoColor;
  actorHadMatchingColor: boolean;
  actorHandSnapshot: UnoCard[];
}

export type UnoAnimKind =
  | "PLAY_CARD"
  | "DRAW_CARD"
  | "PASS_TURN"
  | "WILD_COLOR"
  | "SKIP"
  | "SKIP_EVERYONE"
  | "REVERSE"
  | "FLIP_SIDE"
  | "DRAW_PENALTY"
  | "ROTATE_HANDS"
  | "SWAP_HANDS"
  | "CALL_UNO"
  | "CATCH_UNO"
  | "WD4_CHALLENGE_RESULT"
  | "JUMP_IN"
  | "ROUND_WIN"
  | "MATCH_WIN";

export interface UnoLastAnim {
  id: number;
  kind: UnoAnimKind;
  actorSeatNo: number;
  actorName?: string;
  targetSeatNo?: number;
  targetName?: string;
  card?: UnoCard;
  prevDiscardCard?: UnoCard | null;
  color?: UnoColor;
  side?: UnoFlipSide;
  count?: number;
  direction?: 1 | -1;
  wasGuilty?: boolean;
  labelVi: string;
  /** Screen-space X where the card was last seen in the hand (client-set), used as the flight origin so the card flies from its real hand position instead of the seat label. */
  cardFromX?: number;
  /** Screen-space Y where the card was last seen in the hand (client-set). */
  cardFromY?: number;
}

export interface UnoSeatState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  connected: boolean;
  score: number;
  saidUno: boolean;
}

export type UnoPendingDrawKind =
  | "draw1"
  | "draw2"
  | "draw5"
  | "wild_draw2"
  | "wild_draw4";

export interface UnoState {
  config: UnoConfig;
  activeSide?: UnoFlipSide;
  seats: UnoSeatState[];
  roundNo: number;
  turnNo: number;
  dealerSeatNo: number;
  phase: UnoPhase;
  direction: 1 | -1;
  activeSeatNo: number;
  activeColor: UnoColor;
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  hands: Record<number, UnoCard[]>;
  drawnPlayableCardId: string | null;
  pendingDrawCount: number;
  pendingDrawKind: UnoPendingDrawKind | null;
  pendingWd4Challenge: UnoPendingWd4Challenge | null;
  pendingSwapActorSeatNo: number | null;
  vulnerableUnoSeatNo: number | null;
  lastChallengeReveal: {
    challengerSeatNo: number;
    actorSeatNo: number;
    wasGuilty: boolean;
    previousActiveColor: UnoColor;
    revealedHand: UnoCard[];
  } | null;
  roundWinnerSeatNo: number | null;
  roundPointsAwarded: number;
  matchWinnerSeatNo: number | null;
  winReasonVi: string | null;
  animSeq: number;
  lastAnim: UnoLastAnim | null;
  recentAnims?: UnoLastAnim[];
  rngSeed: number;
}

export type UnoCommand =
  | { type: "CHOOSE_OPENING_COLOR"; color: UnoColor }
  | { type: "PLAY_CARD"; cardId: string; chosenColor?: UnoColor; callUno?: boolean }
  | { type: "DRAW_CARD" }
  | { type: "PASS_DRAWN_CARD" }
  | { type: "RESPOND_WD4_CHALLENGE"; challenge: boolean }
  | { type: "CHOOSE_SWAP_TARGET"; targetSeatNo: number }
  | { type: "CALL_UNO" }
  | { type: "CATCH_UNO"; targetSeatNo: number }
  | { type: "JUMP_IN"; cardId: string }
  | { type: "START_NEXT_ROUND" };

export interface UnoPublicSeatView {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  connected: boolean;
  handCount: number;
  score: number;
  saidUno: boolean;
  isDealer: boolean;
  isActive: boolean;
  /** Only populated during round_over / match_over so scoring is transparent */
  revealedHand?: UnoCard[];
}

export interface UnoPlayerView {
  config: UnoConfig;
  mode: UnoMode;
  activeSide: UnoFlipSide;
  roundNo: number;
  turnNo: number;
  phase: UnoPhase;
  direction: 1 | -1;
  activeSeatNo: number;
  activeColor: UnoColor;
  drawPileCount: number;
  topDiscard: UnoCard | null;
  discardCount: number;
  seats: UnoPublicSeatView[];
  viewerSeatNo: number | null;
  myHand: UnoCard[];
  playableCardIds: string[];
  jumpInCardIds: string[];
  drawnPlayableCardId: string | null;
  pendingDrawCount: number;
  pendingDrawKind: UnoPendingDrawKind | null;
  pendingWd4Challenge: {
    kind: UnoChallengeKind;
    actorSeatNo: number;
    targetSeatNo: number;
    previousActiveColor: UnoColor;
    chosenColor: UnoColor;
  } | null;
  pendingSwapActorSeatNo: number | null;
  vulnerableUnoSeatNo: number | null;
  canCallUno: boolean;
  canCatchUnoSeatNo: number | null;
  lastChallengeReveal: {
    challengerSeatNo: number;
    actorSeatNo: number;
    wasGuilty: boolean;
    previousActiveColor: UnoColor;
    revealedHand?: UnoCard[];
  } | null;
  roundWinnerSeatNo: number | null;
  roundPointsAwarded: number;
  matchWinnerSeatNo: number | null;
  winReasonVi: string | null;
  lastAnim: UnoLastAnim | null;
  recentAnims: UnoLastAnim[];
}

export const UNO_LIGHT_COLORS: UnoLightColor[] = ["red", "yellow", "green", "blue"];
export const UNO_DARK_COLORS: UnoDarkColor[] = ["pink", "teal", "orange", "purple"];
export const UNO_COLORS: UnoLightColor[] = UNO_LIGHT_COLORS;

export function getUnoColorsForSide(side: UnoFlipSide): UnoColor[] {
  return side === "dark" ? UNO_DARK_COLORS : UNO_LIGHT_COLORS;
}

export const UNO_COLOR_LABEL_VI: Record<UnoColor, string> = {
  red: "Đỏ",
  yellow: "Vàng",
  green: "Xanh Lá",
  blue: "Xanh Dương",
  pink: "Hồng",
  teal: "Ngọc Lam",
  orange: "Cam",
  purple: "Tím",
};

export function getUnoCardNameVi(card: Pick<UnoCard, "color" | "value">): string {
  if (card.value === "wild") return "Đổi Màu (Wild)";
  if (card.value === "wild_draw4") return "Đổi Màu +4";
  if (card.value === "wild_draw2") return "Đổi Màu +2";
  if (card.value === "wild_draw_color") return "Đổi Màu Rút Tới Màu";
  const col = card.color === "wild" ? "" : UNO_COLOR_LABEL_VI[card.color];
  if (card.value === "skip") return `Cấm Lượt ${col}`;
  if (card.value === "skip_everyone") return `Cấm Tất Cả ${col}`;
  if (card.value === "reverse") return `Đảo Chiều ${col}`;
  if (card.value === "flip") return `Lật Bài (Flip) ${col}`;
  if (card.value === "draw1") return `Rút +1 ${col}`;
  if (card.value === "draw2") return `Rút +2 ${col}`;
  if (card.value === "draw5") return `Rút +5 ${col}`;
  return `Số ${card.value} ${col}`;
}

export function getUnoCardPoints(
  card: Pick<UnoCard, "value">,
  mode: UnoMode = "classic"
): number {
  if (mode === "flip") {
    if (card.value === "wild_draw_color") return 60;
    if (card.value === "wild_draw2") return 50;
    if (card.value === "wild") return 40;
    if (card.value === "skip_everyone") return 30;
    if (
      card.value === "skip" ||
      card.value === "reverse" ||
      card.value === "flip" ||
      card.value === "draw5"
    ) {
      return 20;
    }
    if (card.value === "draw1") return 10;
    return Number(card.value) || 0;
  }
  if (card.value === "wild" || card.value === "wild_draw4") return 50;
  if (card.value === "skip" || card.value === "reverse" || card.value === "draw2") {
    return 20;
  }
  return Number(card.value) || 0;
}

function nextSeeded(seed: number): { value: number; nextSeed: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, nextSeed: next || 1 };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Builds the exact official 108-card Classic Mattel UNO deck. */
export function buildClassicUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  for (const color of UNO_COLORS) {
    deck.push({ id: `${color}_0_1`, color, value: "0" });
    for (let n = 1; n <= 9; n++) {
      const val = String(n) as UnoCardValue;
      deck.push({ id: `${color}_${val}_1`, color, value: val });
      deck.push({ id: `${color}_${val}_2`, color, value: val });
    }
    for (const act of ["skip", "reverse", "draw2"] as const) {
      deck.push({ id: `${color}_${act}_1`, color, value: act });
      deck.push({ id: `${color}_${act}_2`, color, value: act });
    }
  }
  for (let i = 1; i <= 4; i++) {
    deck.push({ id: `wild_${i}`, color: "wild", value: "wild" });
    deck.push({ id: `wild_draw4_${i}`, color: "wild", value: "wild_draw4" });
  }
  return deck;
}

/**
 * Builds the exact official 112-card double-sided Mattel UNO Flip! deck:
 * - Light Side (112 faces): 1–9 ×2 per color (72) + Draw1/Skip/Reverse/Flip ×2 per color (32) + Wild ×4 + Wild Draw2 ×4 (8)
 * - Dark Side  (112 faces): 1–9 ×2 per color (72) + Draw5/SkipEveryone/Reverse/Flip ×2 per color (32) + Wild ×4 + Wild DrawColor ×4 (8)
 */
export function buildUnoFlipDeck(rng: () => number = Math.random): UnoCard[] {
  const lightFaces: UnoCardFace[] = [];
  for (const color of UNO_LIGHT_COLORS) {
    for (let n = 1; n <= 9; n++) {
      const val = String(n) as UnoCardValue;
      lightFaces.push({ color, value: val });
      lightFaces.push({ color, value: val });
    }
    for (const act of ["draw1", "skip", "reverse", "flip"] as const) {
      lightFaces.push({ color, value: act });
      lightFaces.push({ color, value: act });
    }
  }
  for (let i = 0; i < 4; i++) {
    lightFaces.push({ color: "wild", value: "wild" });
    lightFaces.push({ color: "wild", value: "wild_draw2" });
  }

  const darkFaces: UnoCardFace[] = [];
  for (const color of UNO_DARK_COLORS) {
    for (let n = 1; n <= 9; n++) {
      const val = String(n) as UnoCardValue;
      darkFaces.push({ color, value: val });
      darkFaces.push({ color, value: val });
    }
    for (const act of ["draw5", "skip_everyone", "reverse", "flip"] as const) {
      darkFaces.push({ color, value: act });
      darkFaces.push({ color, value: act });
    }
  }
  for (let i = 0; i < 4; i++) {
    darkFaces.push({ color: "wild", value: "wild" });
    darkFaces.push({ color: "wild", value: "wild_draw_color" });
  }

  const shuffledDark = shuffleWithRng(darkFaces, rng);
  return lightFaces.map((light, i) => {
    const dark = shuffledDark[i];
    return {
      id: `flip_${i + 1}`,
      color: light.color,
      value: light.value,
      light,
      dark,
    };
  });
}

function getActiveSide(state: UnoState): UnoFlipSide {
  return state.activeSide ?? "light";
}

function getMode(config: UnoConfig | undefined): UnoMode {
  return config?.mode === "flip" ? "flip" : "classic";
}

function stripHiddenCardFaces(card: UnoCard): UnoCard {
  return { id: card.id, color: card.color, value: card.value };
}

function syncCardToSide(card: UnoCard, side: UnoFlipSide): UnoCard {
  const face = side === "dark" ? card.dark : card.light;
  if (!face) return card;
  return { ...card, color: face.color, value: face.value };
}

/**
 * Official Mattel UNO Flip! mechanic:
 * Toggles Light <-> Dark, flips Discard Pile (putting the Flip card on the bottom),
 * flips Draw Pile, and flips every player's hand to the opposite side.
 */
function applyFlipTable(state: UnoState): UnoCard | null {
  const nextSide: UnoFlipSide = getActiveSide(state) === "light" ? "dark" : "light";
  state.activeSide = nextSide;
  state.discardPile = [...state.discardPile]
    .reverse()
    .map((c) => syncCardToSide(c, nextSide));
  state.drawPile = [...state.drawPile]
    .reverse()
    .map((c) => syncCardToSide(c, nextSide));
  for (const s of state.seats) {
    state.hands[s.seatNo] = (state.hands[s.seatNo] ?? []).map((c) =>
      syncCardToSide(c, nextSide)
    );
  }
  return state.discardPile[state.discardPile.length - 1] ?? null;
}

/** Draws cards one-by-one until a card matching `targetColor` is drawn (Dark Side Wild Draw Color). */
function drawUntilColorIntoHand(
  state: UnoState,
  seatNo: number,
  targetColor: UnoColor
): UnoCard[] {
  const drawn: UnoCard[] = [];
  let safety = 0;
  while (safety < 40) {
    safety += 1;
    const [card] = drawCardsIntoHand(state, seatNo, 1);
    if (!card) break;
    drawn.push(card);
    if (card.color === targetColor) break;
  }
  return drawn;
}

function getSeatIndex(seats: UnoSeatState[], seatNo: number): number {
  return seats.findIndex((s) => s.seatNo === seatNo);
}

function getStepSeatNo(
  seats: UnoSeatState[],
  fromSeatNo: number,
  direction: 1 | -1,
  steps = 1
): number {
  const n = seats.length;
  const idx = getSeatIndex(seats, fromSeatNo);
  if (idx < 0 || n === 0) return seats[0]?.seatNo ?? fromSeatNo;
  const nextIdx = (((idx + direction * steps) % n) + n) % n;
  return seats[nextIdx].seatNo;
}

function getSeatName(seats: UnoSeatState[], seatNo: number): string {
  return seats.find((s) => s.seatNo === seatNo)?.displayName ?? `Ghế #${seatNo}`;
}

function cloneState(state: UnoState): UnoState {
  const hands: Record<number, UnoCard[]> = {};
  for (const [k, v] of Object.entries(state.hands)) {
    hands[Number(k)] = [...v];
  }
  return {
    ...state,
    seats: state.seats.map((s) => ({ ...s })),
    drawPile: [...state.drawPile],
    discardPile: [...state.discardPile],
    hands,
    pendingWd4Challenge: state.pendingWd4Challenge
      ? {
          ...state.pendingWd4Challenge,
          actorHandSnapshot: [...state.pendingWd4Challenge.actorHandSnapshot],
        }
      : null,
    lastChallengeReveal: state.lastChallengeReveal
      ? {
          ...state.lastChallengeReveal,
          revealedHand: [...state.lastChallengeReveal.revealedHand],
        }
      : null,
  };
}

function drawCardsIntoHand(
  state: UnoState,
  seatNo: number,
  count: number
): UnoCard[] {
  const drawn: UnoCard[] = [];
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) break;
      const top = state.discardPile[state.discardPile.length - 1];
      const recycle = state.discardPile.slice(0, -1);
      state.discardPile = [top];
      const rng = () => {
        const r = nextSeeded(state.rngSeed);
        state.rngSeed = r.nextSeed;
        return r.value;
      };
      state.drawPile = shuffleWithRng(recycle, rng);
    }
    const card = state.drawPile.pop();
    if (!card) break;
    state.hands[seatNo].push(card);
    drawn.push(card);
  }
  if (drawn.length > 0 && state.hands[seatNo].length > 1) {
    const seat = state.seats.find((s) => s.seatNo === seatNo);
    if (seat) seat.saidUno = false;
    if (state.vulnerableUnoSeatNo === seatNo) {
      state.vulnerableUnoSeatNo = null;
    }
  }
  return drawn;
}

export function isCardPlayableInState(
  state: UnoState,
  card: UnoCard
): boolean {
  const top = state.discardPile[state.discardPile.length - 1];
  if (!top) return true;

  // Stacking penalty active: only valid stacking draw cards may be played
  if (state.pendingDrawCount > 0 && state.config.stackingMode !== "off") {
    const kind = state.pendingDrawKind;
    const prog = state.config.stackingMode === "progressive";
    if (kind === "draw1") {
      return card.value === "draw1" || (prog && card.value === "wild_draw2");
    }
    if (kind === "draw2") {
      return card.value === "draw2" || (prog && card.value === "wild_draw4");
    }
    if (kind === "draw5") {
      return card.value === "draw5";
    }
    if (kind === "wild_draw2") {
      return card.value === "wild_draw2";
    }
    if (kind === "wild_draw4") {
      return card.value === "wild_draw4";
    }
  }

  if (card.color === "wild") return true;
  if (card.color === state.activeColor) return true;
  if (card.value === top.value) return true;
  return false;
}

export function canCardJumpIn(state: UnoState, card: UnoCard): boolean {
  if (!state.config.jumpInRule) return false;
  if (state.phase !== "playing") return false;
  if (state.pendingDrawCount > 0) return false;
  const top = state.discardPile[state.discardPile.length - 1];
  if (!top || top.color === "wild" || card.color === "wild") return false;
  return card.color === top.color && card.value === top.value;
}

function getTurnDeadline(config: UnoConfig, nowMs: number): number {
  const secs = Math.max(15, Math.min(180, config.timers?.turnSeconds ?? 35));
  return nowMs + secs * 1000;
}

function recordAnim(
  state: UnoState,
  anim: Omit<UnoLastAnim, "id">
): void {
  state.animSeq += 1;
  const actorName = anim.actorName ?? getSeatName(state.seats, anim.actorSeatNo);
  const targetName =
    anim.targetName ??
    (anim.targetSeatNo !== undefined
      ? getSeatName(state.seats, anim.targetSeatNo)
      : undefined);

  // Capture the discard card underneath the played card so the client can hold
  // the previous top card visually until the flying card lands on the pile.
  let prevDiscardCard = anim.prevDiscardCard;
  if (prevDiscardCard === undefined && anim.card && state.discardPile.length >= 2) {
    const top = state.discardPile[state.discardPile.length - 1];
    if (top && top.id === anim.card.id) {
      prevDiscardCard = state.discardPile[state.discardPile.length - 2] ?? null;
    }
  }

  const entry: UnoLastAnim = {
    id: state.animSeq,
    ...anim,
    side: anim.side ?? getActiveSide(state),
    card: anim.card ? stripHiddenCardFaces(anim.card) : undefined,
    actorName,
    targetName,
    prevDiscardCard: prevDiscardCard ? stripHiddenCardFaces(prevDiscardCard) : prevDiscardCard,
  };
  state.lastAnim = entry;
  const list = state.recentAnims ? [...state.recentAnims, entry] : [entry];
  state.recentAnims = list.slice(-12);
}

function finishRound(
  state: UnoState,
  winnerSeatNo: number,
  nowMs: number,
  events: MatchEventRecord[]
): CartridgeTransitionResult<UnoState> {
  // Official Mattel rule: sum all remaining cards held by all opponents (using active side in UNO Flip!)
  const mode = getMode(state.config);
  let pts = 0;
  for (const seat of state.seats) {
    if (seat.seatNo === winnerSeatNo) continue;
    for (const c of state.hands[seat.seatNo] ?? []) {
      pts += getUnoCardPoints(c, mode);
    }
  }

  const winner = state.seats.find((s) => s.seatNo === winnerSeatNo);
  if (winner) {
    winner.score += pts;
  }

  state.roundWinnerSeatNo = winnerSeatNo;
  state.roundPointsAwarded = pts;
  state.vulnerableUnoSeatNo = null;
  state.drawnPlayableCardId = null;
  state.pendingDrawCount = 0;
  state.pendingDrawKind = null;
  state.pendingWd4Challenge = null;
  state.pendingSwapActorSeatNo = null;

  const reachedGoal =
    state.config.targetScore === 0 ||
    (winner !== undefined && winner.score >= state.config.targetScore);

  if (reachedGoal) {
    state.phase = "match_over";
    state.matchWinnerSeatNo = winnerSeatNo;
    state.winReasonVi =
      state.config.targetScore === 0
        ? `${winner?.displayName ?? "Người chơi"} đã hết bài và chiến thắng UNO!`
        : `${winner?.displayName ?? "Người chơi"} đạt ${winner?.score ?? pts}/${state.config.targetScore} điểm (+${pts}đ ván này) và vô địch UNO!`;
    recordAnim(state, {
      kind: "MATCH_WIN",
      actorSeatNo: winnerSeatNo,
      count: pts,
      labelVi: `${winner?.displayName ?? "Người chơi"} VÔ ĐỊCH UNO!`,
    });
    events.push({
      eventType: "UNO_MATCH_OVER",
      message: state.winReasonVi,
      visibleToSeatNos: "all",
    });
    return { state, events, phaseDeadlineMs: null };
  }

  state.phase = "round_over";
  state.winReasonVi = `${winner?.displayName ?? "Người chơi"} thắng Ván ${state.roundNo} (+${pts} điểm • Tổng: ${winner?.score ?? pts}/${state.config.targetScore}đ)!`;
  recordAnim(state, {
    kind: "ROUND_WIN",
    actorSeatNo: winnerSeatNo,
    count: pts,
    labelVi: `Thắng ván (+${pts}đ)!`,
  });
  events.push({
    eventType: "UNO_ROUND_OVER",
    message: state.winReasonVi,
    visibleToSeatNos: "all",
  });
  return { state, events, phaseDeadlineMs: null };
}

function setupRound(
  config: UnoConfig,
  seats: UnoSeatState[],
  roundNo: number,
  dealerSeatNo: number,
  rngSeed: number,
  nowMs: number,
  rngOverride?: () => number,
  initialAnimSeq = 0
): CartridgeTransitionResult<UnoState> {
  let seed = rngSeed || 1337;
  const rng =
    rngOverride ??
    (() => {
      const r = nextSeeded(seed);
      seed = r.nextSeed;
      return r.value;
    });

  const mode = getMode(config);
  const rawDeck =
    mode === "flip" ? buildUnoFlipDeck(rng) : buildClassicUnoDeck();
  let drawPile = shuffleWithRng(rawDeck, rng);
  const hands: Record<number, UnoCard[]> = {};
  const resetSeats = seats.map((s) => ({ ...s, saidUno: false }));

  for (const s of resetSeats) {
    hands[s.seatNo] = [];
  }
  // Deal 7 cards each
  for (let k = 0; k < 7; k++) {
    for (const s of resetSeats) {
      const card = drawPile.pop();
      if (card) hands[s.seatNo].push(card);
    }
  }

  // Flip first card — Mattel official rule: never start with Wild Draw penalty cards!
  let firstCard = drawPile.pop()!;
  let safety = 0;
  while (
    (firstCard.value === "wild_draw4" ||
      firstCard.value === "wild_draw2" ||
      firstCard.value === "wild_draw_color") &&
    safety < 24
  ) {
    safety++;
    drawPile.unshift(firstCard);
    drawPile = shuffleWithRng(drawPile, rng);
    firstCard = drawPile.pop()!;
  }

  const discardPile: UnoCard[] = [firstCard];
  let direction: 1 | -1 = 1;
  const leftOfDealer = getStepSeatNo(resetSeats, dealerSeatNo, 1, 1);
  let activeSeatNo = leftOfDealer;
  let activeColor: UnoColor =
    firstCard.color === "wild" ? "red" : firstCard.color;
  let phase: UnoPhase = "playing";

  const state: UnoState = {
    config,
    activeSide: "light",
    seats: resetSeats,
    roundNo,
    turnNo: 1,
    dealerSeatNo,
    phase,
    direction,
    activeSeatNo,
    activeColor,
    drawPile,
    discardPile,
    hands,
    drawnPlayableCardId: null,
    pendingDrawCount: 0,
    pendingDrawKind: null,
    pendingWd4Challenge: null,
    pendingSwapActorSeatNo: null,
    vulnerableUnoSeatNo: null,
    lastChallengeReveal: null,
    roundWinnerSeatNo: null,
    roundPointsAwarded: 0,
    matchWinnerSeatNo: null,
    winReasonVi: null,
    animSeq: initialAnimSeq,
    lastAnim: null,
    recentAnims: [],
    rngSeed: seed,
  };

  const events: MatchEventRecord[] = [
    {
      eventType: "UNO_ROUND_STARTED",
      message: `Ván ${roundNo} ${mode === "flip" ? "UNO Flip!" : "UNO"} bắt đầu! Lá mở bàn: ${getUnoCardNameVi(firstCard)}.`,
      visibleToSeatNos: "all",
    },
  ];

  // Apply official Mattel First-Card Flip edge cases
  if (firstCard.value === "wild") {
    state.phase = "awaiting_opening_color";
    state.activeSeatNo = leftOfDealer;
    events.push({
      eventType: "UNO_OPENING_WILD",
      message: `Lá mở bàn là Đổi Màu (Wild)! ${getSeatName(resetSeats, leftOfDealer)} chọn màu khởi đầu.`,
      visibleToSeatNos: "all",
    });
  } else if (firstCard.value === "draw1") {
    drawCardsIntoHand(state, leftOfDealer, 1);
    state.activeSeatNo = getStepSeatNo(resetSeats, leftOfDealer, 1, 1);
    events.push({
      eventType: "UNO_OPENING_DRAW1",
      message: `Lá mở bàn là Rút +1! ${getSeatName(resetSeats, leftOfDealer)} rút 1 lá và mất lượt đầu.`,
      visibleToSeatNos: "all",
    });
  } else if (firstCard.value === "draw2") {
    drawCardsIntoHand(state, leftOfDealer, 2);
    state.activeSeatNo = getStepSeatNo(resetSeats, leftOfDealer, 1, 1);
    events.push({
      eventType: "UNO_OPENING_DRAW2",
      message: `Lá mở bàn là Rút +2! ${getSeatName(resetSeats, leftOfDealer)} rút 2 lá và mất lượt đầu.`,
      visibleToSeatNos: "all",
    });
  } else if (firstCard.value === "skip") {
    state.activeSeatNo = getStepSeatNo(resetSeats, leftOfDealer, 1, 1);
    events.push({
      eventType: "UNO_OPENING_SKIP",
      message: `Lá mở bàn là Cấm Lượt! ${getSeatName(resetSeats, leftOfDealer)} bị bỏ lượt đầu.`,
      visibleToSeatNos: "all",
    });
  } else if (firstCard.value === "reverse") {
    state.direction = -1;
    state.activeSeatNo = dealerSeatNo;
    events.push({
      eventType: "UNO_OPENING_REVERSE",
      message: `Lá mở bàn là Đảo Chiều! Đổi sang ngược chiều kim đồng hồ và ${getSeatName(resetSeats, dealerSeatNo)} đi trước.`,
      visibleToSeatNos: "all",
    });
  } else if (firstCard.value === "flip" && mode === "flip") {
    const exposed = applyFlipTable(state);
    if (exposed && exposed.color !== "wild") {
      state.activeColor = exposed.color;
    } else {
      state.activeColor = "pink";
      state.phase = "awaiting_opening_color";
    }
    events.push({
      eventType: "UNO_OPENING_FLIP",
      message: `Lá mở bàn là Lật Bài (Flip)! Cả bàn lật sang Mặt Tối 🌙 ngay từ đầu ván!`,
      visibleToSeatNos: "all",
    });
  }

  return {
    state,
    events,
    phaseDeadlineMs: getTurnDeadline(config, nowMs),
  };
}

/** Rotates every seat's hand in the current play direction (Rule 0). */
function applyRotateAllHands(state: UnoState): void {
  const n = state.seats.length;
  if (n < 2) return;
  const oldHands: Record<number, UnoCard[]> = {};
  for (const s of state.seats) {
    oldHands[s.seatNo] = [...(state.hands[s.seatNo] ?? [])];
  }
  for (let i = 0; i < n; i++) {
    const fromSeatNo = state.seats[i].seatNo;
    const toIdx = (((i + state.direction) % n) + n) % n;
    const toSeatNo = state.seats[toIdx].seatNo;
    state.hands[toSeatNo] = oldHands[fromSeatNo];
  }
  // Reset UNO vulnerability safely after rotation (receiving 1 card from another player is safe)
  state.vulnerableUnoSeatNo = null;
  for (const s of state.seats) {
    s.saidUno = (state.hands[s.seatNo]?.length ?? 0) === 1;
  }
}

/** Swaps entire hands between two seats (Rule 7). */
function applySwapHands(state: UnoState, seatA: number, seatB: number): void {
  const tmp = [...(state.hands[seatA] ?? [])];
  state.hands[seatA] = [...(state.hands[seatB] ?? [])];
  state.hands[seatB] = tmp;

  state.vulnerableUnoSeatNo = null;
  for (const sNo of [seatA, seatB]) {
    const seat = state.seats.find((s) => s.seatNo === sNo);
    if (seat) {
      seat.saidUno = (state.hands[sNo]?.length ?? 0) === 1;
    }
  }
}

/** Resolves playing a validated card (used by both PLAY_CARD and JUMP_IN). */
function resolvePlayedCard(
  state: UnoState,
  actorSeatNo: number,
  cardIndex: number,
  chosenColor: UnoColor | undefined,
  callUno: boolean | undefined,
  isJumpIn: boolean,
  nowMs: number,
  events: MatchEventRecord[]
): CartridgeTransitionResult<UnoState> {
  const hand = state.hands[actorSeatNo];
  const prevHandCount = hand.length;
  const previousActiveColor = state.activeColor;
  const hadMatchingColorBeforePlay = hand.some(
    (c, idx) => idx !== cardIndex && c.color === previousActiveColor
  );

  const [card] = hand.splice(cardIndex, 1);
  state.discardPile.push(card);
  state.drawnPlayableCardId = null;
  state.lastChallengeReveal = null;

  // Resolve active color (side-aware for Light vs Dark side in UNO Flip!)
  const sideColors = getUnoColorsForSide(getActiveSide(state));
  if (card.color === "wild") {
    state.activeColor =
      chosenColor && sideColors.includes(chosenColor)
        ? chosenColor
        : sideColors[0];
  } else {
    state.activeColor = card.color;
  }

  const actorSeat = state.seats.find((s) => s.seatNo === actorSeatNo)!;
  const actorName = actorSeat.displayName;

  // Handle UNO! call status when going 2 -> 1
  if (prevHandCount === 2 && hand.length === 1) {
    if (callUno || actorSeat.saidUno) {
      actorSeat.saidUno = true;
      state.vulnerableUnoSeatNo = null;
      events.push({
        eventType: "UNO_CALLED",
        message: `${actorName} hô to "UNO!" (còn 1 lá)!`,
        visibleToSeatNos: "all",
      });
    } else {
      actorSeat.saidUno = false;
      state.vulnerableUnoSeatNo = actorSeatNo;
    }
  } else if (hand.length !== 1) {
    actorSeat.saidUno = false;
    if (state.vulnerableUnoSeatNo === actorSeatNo) {
      state.vulnerableUnoSeatNo = null;
    }
  }

  const nextSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 1);
  const nextSeatName = getSeatName(state.seats, nextSeatNo);

  // Check immediate win (0 cards remaining) — official Mattel rule:
  // If winning on a Draw penalty card (+1/+2/+4/+5/Wild Draw Color), next player still draws before scoring!
  // If winning on 0 or 7, win immediately with NO rotate/swap!
  if (hand.length === 0) {
    if (
      card.value === "draw1" ||
      card.value === "draw2" ||
      card.value === "draw5" ||
      card.value === "wild_draw2" ||
      card.value === "wild_draw4"
    ) {
      const basePenalty =
        card.value === "draw1"
          ? 1
          : card.value === "draw2" || card.value === "wild_draw2"
            ? 2
            : card.value === "wild_draw4"
              ? 4
              : 5;
      const penalty =
        state.pendingDrawCount > 0
          ? state.pendingDrawCount + basePenalty
          : basePenalty;
      drawCardsIntoHand(state, nextSeatNo, penalty);
      events.push({
        eventType: "UNO_FINAL_DRAW",
        message: `${actorName} về nhất bằng ${getUnoCardNameVi(card)} — ${nextSeatName} rút ${penalty} lá trước khi tính điểm!`,
        visibleToSeatNos: "all",
      });
    } else if (card.value === "wild_draw_color") {
      const drawn = drawUntilColorIntoHand(state, nextSeatNo, state.activeColor);
      events.push({
        eventType: "UNO_FINAL_DRAW",
        message: `${actorName} về nhất bằng Đổi Màu Rút Tới Màu (${UNO_COLOR_LABEL_VI[state.activeColor]}) — ${nextSeatName} rút ${drawn.length} lá trước khi tính điểm!`,
        visibleToSeatNos: "all",
      });
    } else {
      events.push({
        eventType: "UNO_PLAY_CARD",
        message: `${actorName} đánh lá cuối ${getUnoCardNameVi(card)}!`,
        visibleToSeatNos: "all",
      });
    }
    return finishRound(state, actorSeatNo, nowMs, events);
  }

  state.turnNo += 1;

  // Action & 7–0 & UNO Flip card effects
  if (card.value === "skip_everyone") {
    // Dark Side: Skips ALL other players — actor immediately gets another turn!
    state.activeSeatNo = actorSeatNo;
    state.phase = "playing";
    recordAnim(state, {
      kind: "SKIP_EVERYONE",
      actorSeatNo,
      card,
      color: state.activeColor,
      labelVi: `${actorName} CẤM TẤT CẢ — ĐI TIẾP!`,
    });
    events.push({
      eventType: "UNO_SKIP_EVERYONE",
      message: `${actorName} đánh ${getUnoCardNameVi(card)} — CẤM LƯỢT TẤT CẢ mọi người và được đi tiếp ngay!`,
      visibleToSeatNos: "all",
    });
  } else if (card.value === "flip" && getMode(state.config) === "flip") {
    // Official Mattel UNO Flip!: Flip discard pile, draw pile, and every hand to the opposite side!
    const prevSide = getActiveSide(state);
    const playedFlipCardSnapshot = stripHiddenCardFaces(card);
    const prevDiscardBeforeFlip =
      state.discardPile.length >= 2
        ? stripHiddenCardFaces(state.discardPile[state.discardPile.length - 2])
        : null;
    const exposed = applyFlipTable(state);
    const newSide = getActiveSide(state);
    const newSideColors = getUnoColorsForSide(newSide);

    if (exposed && exposed.color !== "wild") {
      state.activeColor = exposed.color;
      state.activeSeatNo = nextSeatNo;
      state.phase = "playing";
    } else {
      // Newly exposed top card after flipping is Wild: actor who played Flip picks the new side's color!
      state.activeColor = newSideColors[0];
      state.activeSeatNo = actorSeatNo;
      state.phase = "awaiting_opening_color";
    }

    recordAnim(state, {
      kind: "FLIP_SIDE",
      actorSeatNo,
      card: playedFlipCardSnapshot,
      prevDiscardCard: prevDiscardBeforeFlip,
      color: state.activeColor,
      side: newSide,
      labelVi:
        newSide === "dark"
          ? `${actorName} LẬT SANG MẶT TỐI 🌙!`
          : `${actorName} LẬT VỀ MẶT SÁNG ☀️!`,
    });
    events.push({
      eventType: "UNO_FLIP_SIDE",
      message: `${actorName} đánh Lật Bài (Flip) — cả bàn chuyển từ ${prevSide === "light" ? "Mặt Sáng" : "Mặt Tối"} sang ${newSide === "dark" ? "Mặt Tối 🌙" : "Mặt Sáng ☀️"}!`,
      visibleToSeatNos: "all",
    });
  } else if (card.value === "skip") {
    const afterSkip = getStepSeatNo(state.seats, actorSeatNo, state.direction, 2);
    state.activeSeatNo = afterSkip;
    state.phase = "playing";
    recordAnim(state, {
      kind: isJumpIn ? "JUMP_IN" : "SKIP",
      actorSeatNo,
      targetSeatNo: nextSeatNo,
      card,
      color: state.activeColor,
      labelVi: `${nextSeatName} BỊ CẤM LƯỢT!`,
    });
    events.push({
      eventType: "UNO_SKIP",
      message: `${actorName} ${isJumpIn ? "nhảy cóc " : ""}đánh ${getUnoCardNameVi(card)} — ${nextSeatName} mất lượt!`,
      visibleToSeatNos: "all",
    });
  } else if (card.value === "reverse") {
    state.direction = state.direction === 1 ? -1 : 1;
    if (state.seats.length === 2) {
      // Official Mattel 2-player rule: Reverse acts like Skip!
      state.activeSeatNo = actorSeatNo;
      recordAnim(state, {
        kind: "REVERSE",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        direction: state.direction,
        labelVi: "ĐẢO CHIỀU (ĐI TIẾP)!",
      });
      events.push({
        eventType: "UNO_REVERSE",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} (luật 2 người: đi tiếp ngay)!`,
        visibleToSeatNos: "all",
      });
    } else {
      state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 1);
      recordAnim(state, {
        kind: isJumpIn ? "JUMP_IN" : "REVERSE",
        actorSeatNo,
        card,
        color: state.activeColor,
        direction: state.direction,
        labelVi:
          state.direction === 1
            ? "↻ ĐẢO CHIỀU KIM ĐỒNG HỒ!"
            : "↺ ĐẢO NGƯỢC CHIỀU!",
      });
      events.push({
        eventType: "UNO_REVERSE",
        message: `${actorName} ${isJumpIn ? "nhảy cóc " : ""}đánh ${getUnoCardNameVi(card)} — đảo chiều bàn chơi!`,
        visibleToSeatNos: "all",
      });
    }
    state.phase = "playing";
  } else if (card.value === "draw1" || card.value === "draw2" || card.value === "draw5") {
    const drawAmt = card.value === "draw1" ? 1 : card.value === "draw2" ? 2 : 5;
    if (state.config.stackingMode !== "off") {
      state.pendingDrawCount += drawAmt;
      state.pendingDrawKind = card.value;
      state.activeSeatNo = nextSeatNo;
      state.phase = "playing";
      recordAnim(state, {
        kind: isJumpIn ? "JUMP_IN" : "PLAY_CARD",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        count: state.pendingDrawCount,
        labelVi: `CỘNG DỒN +${state.pendingDrawCount}!`,
      });
      events.push({
        eventType: "UNO_STACK_DRAW",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} — mức phạt cộng dồn lên +${state.pendingDrawCount} cho ${nextSeatName}!`,
        visibleToSeatNos: "all",
      });
    } else {
      drawCardsIntoHand(state, nextSeatNo, drawAmt);
      state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 2);
      state.phase = "playing";
      recordAnim(state, {
        kind: "DRAW_PENALTY",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        count: drawAmt,
        labelVi: `${nextSeatName} +${drawAmt} LÁ!`,
      });
      events.push({
        eventType: "UNO_DRAW_PENALTY",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} — ${nextSeatName} rút ${drawAmt} lá và mất lượt!`,
        visibleToSeatNos: "all",
      });
    }
  } else if (card.value === "wild_draw2" || card.value === "wild_draw4") {
    const drawAmt = card.value === "wild_draw2" ? 2 : 4;
    if (state.config.stackingMode !== "off") {
      state.pendingDrawCount += drawAmt;
      state.pendingDrawKind = card.value;
      state.activeSeatNo = nextSeatNo;
      state.phase = "playing";
      recordAnim(state, {
        kind: "PLAY_CARD",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        count: state.pendingDrawCount,
        labelVi: `ĐỔI MÀU ${UNO_COLOR_LABEL_VI[state.activeColor].toUpperCase()} • +${state.pendingDrawCount}!`,
      });
      events.push({
        eventType: "UNO_STACK_WD4",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} (chọn ${UNO_COLOR_LABEL_VI[state.activeColor]}) — cộng dồn +${state.pendingDrawCount} cho ${nextSeatName}!`,
        visibleToSeatNos: "all",
      });
    } else if (state.config.wd4ChallengeEnabled) {
      state.phase = "awaiting_wd4_challenge";
      state.activeSeatNo = nextSeatNo;
      state.pendingWd4Challenge = {
        kind: card.value,
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        previousActiveColor,
        chosenColor: state.activeColor,
        actorHadMatchingColor: hadMatchingColorBeforePlay,
        actorHandSnapshot: hand.map(stripHiddenCardFaces),
      };
      recordAnim(state, {
        kind: "PLAY_CARD",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        count: drawAmt,
        labelVi: `ĐỔI MÀU ${UNO_COLOR_LABEL_VI[state.activeColor].toUpperCase()} +${drawAmt}!`,
      });
      events.push({
        eventType: "UNO_WD4_PENDING",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} (chọn ${UNO_COLOR_LABEL_VI[state.activeColor]})! ${nextSeatName} có thể Nhận +${drawAmt} hoặc Thách Đấu (+${drawAmt} / +${drawAmt + 2})!`,
        visibleToSeatNos: "all",
      });
    } else {
      drawCardsIntoHand(state, nextSeatNo, drawAmt);
      state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 2);
      state.phase = "playing";
      recordAnim(state, {
        kind: "DRAW_PENALTY",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        count: drawAmt,
        labelVi: `${nextSeatName} +${drawAmt} LÁ!`,
      });
      events.push({
        eventType: "UNO_WD4",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} (chọn ${UNO_COLOR_LABEL_VI[state.activeColor]}) — ${nextSeatName} rút ${drawAmt} lá và mất lượt!`,
        visibleToSeatNos: "all",
      });
    }
  } else if (card.value === "wild_draw_color") {
    // Dark Side: Next player draws until they pull the chosen Dark color (or challenges!)
    if (state.config.wd4ChallengeEnabled && state.config.stackingMode === "off") {
      state.phase = "awaiting_wd4_challenge";
      state.activeSeatNo = nextSeatNo;
      state.pendingWd4Challenge = {
        kind: "wild_draw_color",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        previousActiveColor,
        chosenColor: state.activeColor,
        actorHadMatchingColor: hadMatchingColorBeforePlay,
        actorHandSnapshot: hand.map(stripHiddenCardFaces),
      };
      recordAnim(state, {
        kind: "WILD_COLOR",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        labelVi: `RÚT ĐẾN MÀU ${UNO_COLOR_LABEL_VI[state.activeColor].toUpperCase()}!`,
      });
      events.push({
        eventType: "UNO_WDC_PENDING",
        message: `${actorName} đánh Wild Rút Đến Đúng Màu (chọn ${UNO_COLOR_LABEL_VI[state.activeColor]})! ${nextSeatName} có thể Rút Đến Đúng Màu hoặc Thách Đấu!`,
        visibleToSeatNos: "all",
      });
    } else {
      const drawn = drawUntilColorIntoHand(state, nextSeatNo, state.activeColor);
      state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 2);
      state.phase = "playing";
      recordAnim(state, {
        kind: "DRAW_PENALTY",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        count: Math.max(1, drawn.length),
        labelVi: `${nextSeatName} RÚT +${drawn.length} ĐẾN MÀU ${UNO_COLOR_LABEL_VI[state.activeColor].toUpperCase()}!`,
      });
      events.push({
        eventType: "UNO_WDC_DRAW",
        message: `${actorName} đánh Wild Rút Đến Đúng Màu (${UNO_COLOR_LABEL_VI[state.activeColor]}) — ${nextSeatName} phải rút ${drawn.length} lá và mất lượt!`,
        visibleToSeatNos: "all",
      });
    }
  } else if (card.value === "0" && state.config.sevenZeroRule) {
    // Rule 0: Rotate EVERY hand in the current play direction!
    applyRotateAllHands(state);
    state.activeSeatNo = nextSeatNo;
    state.phase = "playing";
    recordAnim(state, {
      kind: "ROTATE_HANDS",
      actorSeatNo,
      card,
      color: state.activeColor,
      direction: state.direction,
      labelVi:
        state.direction === 1
          ? "LÁ 0 — XOAY BÀI CẢ BÀN ↻!"
          : "LÁ 0 — XOAY BÀI CẢ BÀN ↺!",
    });
    events.push({
      eventType: "UNO_RULE_ZERO_ROTATE",
      message: `${actorName} đánh ${getUnoCardNameVi(card)} — CẢ BÀN CHUYỀN BÀI theo chiều ${state.direction === 1 ? "kim đồng hồ" : "ngược kim đồng hồ"}!`,
      visibleToSeatNos: "all",
    });
  } else if (card.value === "7" && state.config.sevenZeroRule) {
    // Rule 7: Swap entire hand with any chosen player!
    if (state.seats.length === 2) {
      applySwapHands(state, actorSeatNo, nextSeatNo);
      state.activeSeatNo = nextSeatNo;
      state.phase = "playing";
      recordAnim(state, {
        kind: "SWAP_HANDS",
        actorSeatNo,
        targetSeatNo: nextSeatNo,
        card,
        color: state.activeColor,
        labelVi: `LÁ 7 — ĐỔI BÀI VỚI ${nextSeatName.toUpperCase()}!`,
      });
      events.push({
        eventType: "UNO_RULE_SEVEN_SWAP",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} — đổi nguyên bài trên tay với ${nextSeatName}!`,
        visibleToSeatNos: "all",
      });
    } else {
      state.phase = "awaiting_swap_target";
      state.activeSeatNo = actorSeatNo;
      state.pendingSwapActorSeatNo = actorSeatNo;
      recordAnim(state, {
        kind: "PLAY_CARD",
        actorSeatNo,
        card,
        color: state.activeColor,
        labelVi: "LÁ 7 — CHỌN NGƯỜI ĐỔI BÀI!",
      });
      events.push({
        eventType: "UNO_RULE_SEVEN_PICK",
        message: `${actorName} đánh ${getUnoCardNameVi(card)} — chọn 1 người chơi bất kỳ để đổi bài!`,
        visibleToSeatNos: "all",
      });
    }
  } else {
    // Regular number or plain Wild
    state.activeSeatNo = nextSeatNo;
    state.phase = "playing";
    recordAnim(state, {
      kind: isJumpIn
        ? "JUMP_IN"
        : card.value === "wild"
          ? "WILD_COLOR"
          : "PLAY_CARD",
      actorSeatNo,
      card,
      color: state.activeColor,
      labelVi:
        card.value === "wild"
          ? `${actorName} ĐỔI MÀU ${UNO_COLOR_LABEL_VI[state.activeColor].toUpperCase()}!`
          : isJumpIn
            ? `${actorName} NHẢY CÓC ${getUnoCardNameVi(card).toUpperCase()}!`
            : `${actorName} đánh ${getUnoCardNameVi(card)}`,
    });
    events.push({
      eventType: isJumpIn ? "UNO_JUMP_IN" : "UNO_PLAY_CARD",
      message: `${actorName} ${isJumpIn ? "nhảy cóc " : ""}đánh ${getUnoCardNameVi(card)}${card.value === "wild" ? ` → chọn màu ${UNO_COLOR_LABEL_VI[state.activeColor]}` : ""}.`,
      visibleToSeatNos: "all",
    });
  }

  return {
    state,
    events,
    phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
  };
}

function chooseBotColor(hand: UnoCard[], side: UnoFlipSide = "light"): UnoColor {
  const palette = getUnoColorsForSide(side);
  const counts: Record<string, number> = {};
  for (const col of palette) counts[col] = 0;
  for (const c of hand) {
    if (c.color !== "wild" && counts[c.color] !== undefined) {
      counts[c.color] += 1;
    }
  }
  let best: UnoColor = palette[0];
  let bestCount = -1;
  for (const col of palette) {
    if (counts[col] > bestCount) {
      bestCount = counts[col];
      best = col;
    }
  }
  return best;
}

function chooseBotCommand(state: UnoState, botSeatNo: number): UnoCommand {
  const hand = state.hands[botSeatNo] ?? [];
  const chosenColor = chooseBotColor(hand, getActiveSide(state));

  if (state.phase === "awaiting_opening_color") {
    return { type: "CHOOSE_OPENING_COLOR", color: chosenColor };
  }

  if (state.phase === "awaiting_swap_target") {
    // Pick opponent with the fewest cards!
    const opps = state.seats
      .filter((s) => s.seatNo !== botSeatNo)
      .sort(
        (a, b) =>
          (state.hands[a.seatNo]?.length ?? 99) -
          (state.hands[b.seatNo]?.length ?? 99)
      );
    return {
      type: "CHOOSE_SWAP_TARGET",
      targetSeatNo: opps[0]?.seatNo ?? state.seats[0].seatNo,
    };
  }

  if (state.phase === "awaiting_wd4_challenge" && state.pendingWd4Challenge) {
    const actorCount = state.hands[state.pendingWd4Challenge.actorSeatNo]?.length ?? 0;
    const roll = nextSeeded(state.rngSeed + state.turnNo * 17).value;
    // More cards held by actor -> higher chance they bluffed
    const challengeProb = actorCount >= 6 ? 0.45 : actorCount >= 4 ? 0.25 : 0.1;
    return {
      type: "RESPOND_WD4_CHALLENGE",
      challenge: roll < challengeProb,
    };
  }

  if (state.phase === "drawn_card_decision" && state.drawnPlayableCardId) {
    const card = hand.find((c) => c.id === state.drawnPlayableCardId);
    if (card && isCardPlayableInState(state, card)) {
      return {
        type: "PLAY_CARD",
        cardId: card.id,
        chosenColor: card.color === "wild" ? chosenColor : undefined,
        callUno: hand.length === 2,
      };
    }
    return { type: "PASS_DRAWN_CARD" };
  }

  // Playing phase: rank playable cards smartly
  const playable = hand.filter((c) => isCardPlayableInState(state, c));
  if (playable.length === 0) {
    return { type: "DRAW_CARD" };
  }

  const nextSeatNo = getStepSeatNo(state.seats, botSeatNo, state.direction, 1);
  const nextCount = state.hands[nextSeatNo]?.length ?? 7;
  const minOppCount = Math.min(
    ...state.seats
      .filter((s) => s.seatNo !== botSeatNo)
      .map((s) => state.hands[s.seatNo]?.length ?? 7)
  );
  const hasMatchingActiveColor = hand.some((c) => c.color === state.activeColor);

  const mode = getMode(state.config);
  const scored = playable.map((card) => {
    let score = getUnoCardPoints(card, mode);
    // Win immediately if last card!
    if (hand.length === 1) score += 1000;

    // Avoid illegal Wild Draw bluffs unless desperate
    if (
      card.value === "wild_draw4" ||
      card.value === "wild_draw2" ||
      card.value === "wild_draw_color"
    ) {
      score += hasMatchingActiveColor ? -80 : -15;
      if (nextCount <= 2) score += 55;
    } else if (card.value === "wild") {
      score -= 20;
    }

    // Dark Side Skip Everyone gives a free extra turn — very strong!
    if (card.value === "skip_everyone") {
      score += 48;
    }

    // Flip card: fun tactical shift when holding high cards or opponent near win
    if (card.value === "flip") {
      score += nextCount <= 2 ? 32 : 12;
    }

    // Attack next player aggressively if they are close to winning
    if (
      nextCount <= 2 &&
      (card.value === "draw1" ||
        card.value === "draw2" ||
        card.value === "draw5" ||
        card.value === "skip" ||
        card.value === "reverse")
    ) {
      score += 45;
    }

    // Smart Rule 7-0 strategy!
    if (state.config.sevenZeroRule && hand.length > 1) {
      if (card.value === "7") {
        // Love playing 7 when bot has MORE cards than leader, hate playing 7 when bot has <= 2 cards!
        if (hand.length - 1 > minOppCount + 1) score += 60;
        else if (hand.length <= 2) score -= 70;
      } else if (card.value === "0") {
        const prevSeatNo = getStepSeatNo(state.seats, botSeatNo, state.direction, -1);
        const prevCount = state.hands[prevSeatNo]?.length ?? 7;
        if (prevCount + 1 < hand.length) score += 40;
        else if (hand.length <= 2) score -= 65;
      }
    }

    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].card;

  // Bot declares UNO ~90% of the time when playing 2 -> 1 (leaving occasional fun catch opportunity!)
  const unoRoll = nextSeeded(state.rngSeed + state.turnNo * 31).value;
  return {
    type: "PLAY_CARD",
    cardId: best.id,
    chosenColor: best.color === "wild" ? chosenColor : undefined,
    callUno: hand.length === 2 && unoRoll < 0.9,
  };
}

export const unoCartridge: GameCartridge<
  UnoConfig,
  UnoState,
  UnoCommand,
  UnoPlayerView
> = {
  cartridgeId: "uno",
  title: "UNO (Luật 7–0 • Flip)",
  subtitle: "2–10 người • Classic 108 lá & UNO Flip! 112 lá 2 Mặt Sáng/Tối",
  description:
    "Game bài UNO chuẩn Mattel hỗ trợ cả UNO Classic 108 lá (Luật 7–0 mặc định) và UNO Flip! 112 lá 2 mặt Sáng/Tối (+1, +5, Cấm Tất Cả, Lật Bàn & Wild Rút Đến Đúng Màu).",
  minSeats: 2,
  maxSeats: 10,
  available: true,

  defaultConfig() {
    return {
      mode: "classic",
      targetScore: 0,
      sevenZeroRule: true,
      stackingMode: "off",
      jumpInRule: false,
      drawMode: "draw_one",
      wd4ChallengeEnabled: true,
      timers: {
        turnSeconds: 35,
      },
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 2 || seatCount > 10) {
      return {
        valid: false,
        error: "UNO cần từ 2 đến 10 người chơi để bắt đầu.",
      };
    }
    if (![0, 100, 200, 500].includes(config?.targetScore ?? 0)) {
      return { valid: false, error: "Mức điểm thắng không hợp lệ." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const mergedConfig: UnoConfig = {
      ...this.defaultConfig(seats.length),
      ...(config ?? {}),
      timers: {
        turnSeconds: config?.timers?.turnSeconds ?? 35,
      },
    };
    const pickRand = rng ?? Math.random;
    const orderedSeats: UnoSeatState[] = [...seats]
      .sort((a, b) => a.seatNo - b.seatNo)
      .map((s) => ({
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed,
        connected: s.connected ?? true,
        score: 0,
        saidUno: false,
      }));

    // Randomize starting dealer so starting player is fairly randomized each match
    const dealerIdx = Math.floor(pickRand() * orderedSeats.length);
    const dealerSeatNo = orderedSeats[dealerIdx].seatNo;
    const initialSeed = Math.max(1, Math.floor(pickRand() * 0x7fffffff));

    return setupRound(
      mergedConfig,
      orderedSeats,
      1,
      dealerSeatNo,
      initialSeed,
      nowMs,
      rng
    );
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    const state = cloneState(prevState);
    const events: MatchEventRecord[] = [];

    if (state.phase === "match_over") {
      throw new Error("Trận đấu UNO đã kết thúc.");
    }

    // 1. Multi-round advance
    if (command.type === "START_NEXT_ROUND") {
      if (state.phase !== "round_over") {
        throw new Error("Chỉ có thể sang ván tiếp theo khi ván hiện tại đã kết thúc.");
      }
      const nextDealer = getStepSeatNo(state.seats, state.dealerSeatNo, 1, 1);
      return setupRound(
        state.config,
        state.seats,
        state.roundNo + 1,
        nextDealer,
        state.rngSeed + 97,
        nowMs,
        undefined,
        state.animSeq
      );
    }

    // 2. CALL_UNO (allowed anytime when holding 2 cards on own turn, or 1 card before caught)
    if (command.type === "CALL_UNO") {
      const seat = state.seats.find((s) => s.seatNo === actorSeatNo);
      const handLen = state.hands[actorSeatNo]?.length ?? 0;
      if (!seat) throw new Error("Ghế không hợp lệ.");
      if (handLen > 2 || handLen === 0) {
        throw new Error("Chỉ có thể hô UNO khi còn 1 hoặc 2 lá bài!");
      }
      seat.saidUno = true;
      if (state.vulnerableUnoSeatNo === actorSeatNo) {
        state.vulnerableUnoSeatNo = null;
      }
      recordAnim(state, {
        kind: "CALL_UNO",
        actorSeatNo,
        labelVi: `${seat.displayName} HÔ UNO!`,
      });
      events.push({
        eventType: "UNO_CALLED",
        message: `${seat.displayName} hô to "UNO!"`,
        visibleToSeatNos: "all",
      });
      return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
    }

    // 3. CATCH_UNO (any opponent catches vulnerableUnoSeatNo before next player acts)
    if (command.type === "CATCH_UNO") {
      if (
        state.vulnerableUnoSeatNo === null ||
        state.vulnerableUnoSeatNo !== command.targetSeatNo ||
        actorSeatNo === command.targetSeatNo
      ) {
        throw new Error("Không có người chơi nào đang quên hô UNO để bắt phạt.");
      }
      const victimName = getSeatName(state.seats, command.targetSeatNo);
      const catcherName = getSeatName(state.seats, actorSeatNo);
      drawCardsIntoHand(state, command.targetSeatNo, 2);
      state.vulnerableUnoSeatNo = null;
      recordAnim(state, {
        kind: "CATCH_UNO",
        actorSeatNo,
        targetSeatNo: command.targetSeatNo,
        count: 2,
        labelVi: `BẮT QUÊN UNO! ${victimName} +2 LÁ!`,
      });
      events.push({
        eventType: "UNO_CAUGHT",
        message: `${catcherName} bắt lỗi ${victimName} quên hô UNO — phạt rút 2 lá!`,
        visibleToSeatNos: "all",
      });
      return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
    }

    // 4. JUMP_IN (optional house rule: exact match out of turn)
    if (command.type === "JUMP_IN") {
      if (!state.config.jumpInRule) {
        throw new Error("Luật Nhảy Cóc (Jump-In) đang tắt.");
      }
      if (state.phase !== "playing" || state.pendingDrawCount > 0) {
        throw new Error("Không thể Nhảy Cóc ở thời điểm này.");
      }
      if (actorSeatNo === state.activeSeatNo) {
        throw new Error("Đang là lượt của bạn, hãy đánh bài bình thường.");
      }
      const hand = state.hands[actorSeatNo] ?? [];
      const idx = hand.findIndex((c) => c.id === command.cardId);
      if (idx < 0 || !canCardJumpIn(state, hand[idx])) {
        throw new Error("Lá bài không khớp hoàn toàn để Nhảy Cóc.");
      }
      // Clear previous UNO vulnerability since a new player just played
      state.vulnerableUnoSeatNo = null;
      return resolvePlayedCard(
        state,
        actorSeatNo,
        idx,
        undefined,
        hand.length === 2,
        true,
        nowMs,
        events
      );
    }

    // 5. Phase-gated active-seat commands
    if (state.phase === "awaiting_opening_color") {
      if (command.type !== "CHOOSE_OPENING_COLOR") {
        throw new Error("Hãy chọn màu khởi đầu cho lá Wild mở bàn.");
      }
      if (actorSeatNo !== state.activeSeatNo) {
        throw new Error("Chưa đến lượt bạn chọn màu khởi đầu.");
      }
      const allowedColors = getUnoColorsForSide(getActiveSide(state));
      const picked = allowedColors.includes(command.color)
        ? command.color
        : allowedColors[0];
      state.activeColor = picked;
      state.phase = "playing";
      recordAnim(state, {
        kind: "WILD_COLOR",
        actorSeatNo,
        color: picked,
        labelVi: `${getSeatName(state.seats, actorSeatNo)} CHỌN MÀU ${UNO_COLOR_LABEL_VI[picked].toUpperCase()}!`,
      });
      events.push({
        eventType: "UNO_OPENING_COLOR_CHOSEN",
        message: `${getSeatName(state.seats, actorSeatNo)} chọn màu khởi đầu là ${UNO_COLOR_LABEL_VI[picked]}.`,
        visibleToSeatNos: "all",
      });
      return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
    }

    if (state.phase === "awaiting_swap_target") {
      if (command.type !== "CHOOSE_SWAP_TARGET") {
        throw new Error("Hãy chọn 1 người chơi để đổi bài (Luật Lá 7).");
      }
      if (actorSeatNo !== state.pendingSwapActorSeatNo) {
        throw new Error("Chỉ người vừa đánh lá 7 mới được chọn mục tiêu đổi bài.");
      }
      if (
        command.targetSeatNo === actorSeatNo ||
        !state.seats.some((s) => s.seatNo === command.targetSeatNo)
      ) {
        throw new Error("Mục tiêu đổi bài không hợp lệ.");
      }
      applySwapHands(state, actorSeatNo, command.targetSeatNo);
      const actorName = getSeatName(state.seats, actorSeatNo);
      const targetName = getSeatName(state.seats, command.targetSeatNo);
      state.pendingSwapActorSeatNo = null;
      state.phase = "playing";
      state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 1);
      recordAnim(state, {
        kind: "SWAP_HANDS",
        actorSeatNo,
        targetSeatNo: command.targetSeatNo,
        color: state.activeColor,
        labelVi: `${actorName} ⇄ ${targetName} ĐỔI BÀI!`,
      });
      events.push({
        eventType: "UNO_RULE_SEVEN_SWAP",
        message: `${actorName} đổi toàn bộ bài trên tay với ${targetName} (Luật Lá 7)!`,
        visibleToSeatNos: "all",
      });
      return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
    }

    if (state.phase === "awaiting_wd4_challenge") {
      if (command.type !== "RESPOND_WD4_CHALLENGE") {
        throw new Error("Hãy chọn Nhận +4 hoặc Thách Đấu (+4 / +6).");
      }
      const pending = state.pendingWd4Challenge;
      if (!pending || actorSeatNo !== pending.targetSeatNo) {
        throw new Error("Chỉ người bị đánh +4 mới được phản hồi thách đấu.");
      }
      const actorName = getSeatName(state.seats, pending.actorSeatNo);
      const targetName = getSeatName(state.seats, pending.targetSeatNo);

      const kind: UnoChallengeKind = pending.kind ?? "wild_draw4";
      const baseDraw = kind === "wild_draw2" ? 2 : 4;
      const failDraw = kind === "wild_draw2" ? 4 : 6;

      state.pendingWd4Challenge = null;
      state.phase = "playing";

      if (!command.challenge) {
        let drawnCnt = baseDraw;
        if (kind === "wild_draw_color") {
          const drawn = drawUntilColorIntoHand(
            state,
            pending.targetSeatNo,
            pending.chosenColor
          );
          drawnCnt = Math.max(1, drawn.length);
        } else {
          drawCardsIntoHand(state, pending.targetSeatNo, baseDraw);
        }
        state.activeSeatNo = getStepSeatNo(
          state.seats,
          pending.targetSeatNo,
          state.direction,
          1
        );
        recordAnim(state, {
          kind: "DRAW_PENALTY",
          actorSeatNo: pending.actorSeatNo,
          targetSeatNo: pending.targetSeatNo,
          count: drawnCnt,
          color: pending.chosenColor,
          labelVi:
            kind === "wild_draw_color"
              ? `${targetName} RÚT +${drawnCnt} ĐẾN MÀU ${UNO_COLOR_LABEL_VI[pending.chosenColor].toUpperCase()}!`
              : `${targetName} NHẬN +${drawnCnt} LÁ!`,
        });
        events.push({
          eventType: "UNO_WD4_ACCEPTED",
          message: `${targetName} chấp nhận rút ${drawnCnt} lá và mất lượt.`,
          visibleToSeatNos: "all",
        });
        return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
      }

      // Challenge! Show actor's hand snapshot privately to challenger
      state.lastChallengeReveal = {
        challengerSeatNo: pending.targetSeatNo,
        actorSeatNo: pending.actorSeatNo,
        wasGuilty: pending.actorHadMatchingColor,
        previousActiveColor: pending.previousActiveColor,
        revealedHand: pending.actorHandSnapshot.map(stripHiddenCardFaces),
      };

      if (pending.actorHadMatchingColor) {
        // Guilty! Actor draws penalty, challenger keeps their turn!
        let drawnCnt = baseDraw;
        if (kind === "wild_draw_color") {
          const drawn = drawUntilColorIntoHand(
            state,
            pending.actorSeatNo,
            pending.chosenColor
          );
          drawnCnt = Math.max(1, drawn.length);
        } else {
          drawCardsIntoHand(state, pending.actorSeatNo, baseDraw);
        }
        state.activeSeatNo = pending.targetSeatNo;
        recordAnim(state, {
          kind: "WD4_CHALLENGE_RESULT",
          actorSeatNo: pending.targetSeatNo,
          targetSeatNo: pending.actorSeatNo,
          count: drawnCnt,
          wasGuilty: true,
          color: pending.chosenColor,
          labelVi: `BẮT BÀI THÀNH CÔNG! ${actorName} +${drawnCnt} LÁ!`,
        });
        events.push({
          eventType: "UNO_WD4_CHALLENGE_WON",
          message: `${targetName} thách đấu thành công! ${actorName} có lá màu ${UNO_COLOR_LABEL_VI[pending.previousActiveColor]} nên bị phạt rút ${drawnCnt} lá; đến lượt ${targetName}!`,
          visibleToSeatNos: "all",
        });
      } else {
        // Innocent! Challenger draws penalty (+2 extra) and loses turn!
        let drawnCnt = failDraw;
        if (kind === "wild_draw_color") {
          const drawn1 = drawUntilColorIntoHand(
            state,
            pending.targetSeatNo,
            pending.chosenColor
          );
          const drawn2 = drawCardsIntoHand(state, pending.targetSeatNo, 2);
          drawnCnt = Math.max(2, drawn1.length + drawn2.length);
        } else {
          drawCardsIntoHand(state, pending.targetSeatNo, failDraw);
        }
        state.activeSeatNo = getStepSeatNo(
          state.seats,
          pending.targetSeatNo,
          state.direction,
          1
        );
        recordAnim(state, {
          kind: "WD4_CHALLENGE_RESULT",
          actorSeatNo: pending.targetSeatNo,
          targetSeatNo: pending.targetSeatNo,
          count: drawnCnt,
          wasGuilty: false,
          color: pending.chosenColor,
          labelVi: `THÁCH ĐẤU THẤT BẠI! ${targetName} +${drawnCnt} LÁ!`,
        });
        events.push({
          eventType: "UNO_WD4_CHALLENGE_LOST",
          message: `${targetName} thách đấu thất bại (${actorName} đánh hợp lệ)! ${targetName} bị phạt rút ${drawnCnt} lá và mất lượt.`,
          visibleToSeatNos: "all",
        });
      }
      return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
    }

    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    // Beginning of next player's action closes any prior seat's UNO catch window
    if (
      state.vulnerableUnoSeatNo !== null &&
      state.vulnerableUnoSeatNo !== actorSeatNo
    ) {
      state.vulnerableUnoSeatNo = null;
    }

    if (state.phase === "drawn_card_decision") {
      if (command.type === "PASS_DRAWN_CARD") {
        state.drawnPlayableCardId = null;
        state.phase = "playing";
        state.turnNo += 1;
        state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 1);
        recordAnim(state, {
          kind: "PASS_TURN",
          actorSeatNo,
          color: state.activeColor,
          labelVi: `${getSeatName(state.seats, actorSeatNo)} giữ lá vừa rút`,
        });
        events.push({
          eventType: "UNO_PASS",
          message: `${getSeatName(state.seats, actorSeatNo)} giữ lá vừa rút và chuyển lượt.`,
          visibleToSeatNos: "all",
        });
        return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
      }
      if (command.type === "PLAY_CARD") {
        if (command.cardId !== state.drawnPlayableCardId) {
          throw new Error("Sau khi rút bài, bạn chỉ có thể đánh đúng lá vừa rút hoặc Bỏ qua.");
        }
        const hand = state.hands[actorSeatNo];
        const idx = hand.findIndex((c) => c.id === command.cardId);
        if (idx < 0 || !isCardPlayableInState(state, hand[idx])) {
          throw new Error("Lá vừa rút không thể đánh.");
        }
        return resolvePlayedCard(
          state,
          actorSeatNo,
          idx,
          command.chosenColor,
          command.callUno,
          false,
          nowMs,
          events
        );
      }
      throw new Error("Hãy đánh lá bài vừa rút hoặc chọn Bỏ qua.");
    }

    // Normal "playing" phase
    if (command.type === "PLAY_CARD") {
      const hand = state.hands[actorSeatNo];
      const idx = hand.findIndex((c) => c.id === command.cardId);
      if (idx < 0) throw new Error("Không tìm thấy lá bài trên tay.");
      if (!isCardPlayableInState(state, hand[idx])) {
        throw new Error(
          state.pendingDrawCount > 0
            ? `Đang chịu phạt +${state.pendingDrawCount}! Hãy chồng lá cộng hợp lệ hoặc Rút ${state.pendingDrawCount} lá.`
            : "Lá bài này không khớp màu hoặc số/biểu tượng với chồng bỏ."
        );
      }
      return resolvePlayedCard(
        state,
        actorSeatNo,
        idx,
        command.chosenColor,
        command.callUno,
        false,
        nowMs,
        events
      );
    }

    if (command.type === "DRAW_CARD") {
      const actorName = getSeatName(state.seats, actorSeatNo);
      // If suffering a stacked draw penalty, draw all accumulated penalty cards & lose turn
      if (state.pendingDrawCount > 0) {
        const penalty = state.pendingDrawCount;
        drawCardsIntoHand(state, actorSeatNo, penalty);
        state.pendingDrawCount = 0;
        state.pendingDrawKind = null;
        state.turnNo += 1;
        state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 1);
        recordAnim(state, {
          kind: "DRAW_PENALTY",
          actorSeatNo,
          targetSeatNo: actorSeatNo,
          count: penalty,
          color: state.activeColor,
          labelVi: `${actorName} RÚT +${penalty} LÁ!`,
        });
        events.push({
          eventType: "UNO_ACCEPT_STACK",
          message: `${actorName} chịu phạt rút ${penalty} lá và mất lượt!`,
          visibleToSeatNos: "all",
        });
        return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
      }

      if (state.config.drawMode === "draw_to_match") {
        let drawnTotal = 0;
        let lastCard: UnoCard | null = null;
        while (drawnTotal < 25) {
          const [c] = drawCardsIntoHand(state, actorSeatNo, 1);
          if (!c) break;
          drawnTotal += 1;
          lastCard = c;
          if (isCardPlayableInState(state, c)) break;
        }
        recordAnim(state, {
          kind: "DRAW_CARD",
          actorSeatNo,
          count: drawnTotal,
          labelVi: `Rút ${drawnTotal} lá`,
        });
        if (lastCard && isCardPlayableInState(state, lastCard)) {
          state.phase = "drawn_card_decision";
          state.drawnPlayableCardId = lastCard.id;
          events.push({
            eventType: "UNO_DRAW_TO_MATCH",
            message: `${actorName} rút ${drawnTotal} lá và tìm thấy lá đánh được!`,
            visibleToSeatNos: "all",
          });
        } else {
          state.turnNo += 1;
          state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 1);
          events.push({
            eventType: "UNO_DRAW",
            message: `${actorName} rút ${drawnTotal} lá nhưng không đánh được — chuyển lượt.`,
            visibleToSeatNos: "all",
          });
        }
        return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
      }

      // Official Mattel Draw 1 rule
      const [drawnCard] = drawCardsIntoHand(state, actorSeatNo, 1);
      recordAnim(state, {
        kind: "DRAW_CARD",
        actorSeatNo,
        count: drawnCard ? 1 : 0,
        labelVi: `${actorName} rút 1 lá`,
      });

      if (drawnCard && isCardPlayableInState(state, drawnCard)) {
        state.phase = "drawn_card_decision";
        state.drawnPlayableCardId = drawnCard.id;
        events.push({
          eventType: "UNO_DRAW_PLAYABLE",
          message: `${actorName} rút 1 lá (có thể đánh ngay hoặc bỏ qua).`,
          visibleToSeatNos: "all",
        });
      } else {
        state.turnNo += 1;
        state.activeSeatNo = getStepSeatNo(state.seats, actorSeatNo, state.direction, 1);
        events.push({
          eventType: "UNO_DRAW",
          message: `${actorName} rút 1 lá và chuyển lượt.`,
          visibleToSeatNos: "all",
        });
      }
      return { state, events, phaseDeadlineMs: getTurnDeadline(state.config, nowMs) };
    }

    throw new Error("Lệnh không hợp lệ trong pha hiện tại.");
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.phase === "match_over" || state.phase === "round_over") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    if (state.phase === "awaiting_opening_color") {
      return this.reduce({
        state,
        command: {
          type: "CHOOSE_OPENING_COLOR",
          color: chooseBotColor(
            state.hands[state.activeSeatNo] ?? [],
            getActiveSide(state)
          ),
        },
        actorSeatNo: state.activeSeatNo,
        nowMs,
      });
    }
    if (state.phase === "awaiting_wd4_challenge" && state.pendingWd4Challenge) {
      return this.reduce({
        state,
        command: { type: "RESPOND_WD4_CHALLENGE", challenge: false },
        actorSeatNo: state.pendingWd4Challenge.targetSeatNo,
        nowMs,
      });
    }
    if (state.phase === "awaiting_swap_target" && state.pendingSwapActorSeatNo !== null) {
      const target =
        state.seats.find((s) => s.seatNo !== state.pendingSwapActorSeatNo)?.seatNo ??
        state.seats[0].seatNo;
      return this.reduce({
        state,
        command: { type: "CHOOSE_SWAP_TARGET", targetSeatNo: target },
        actorSeatNo: state.pendingSwapActorSeatNo,
        nowMs,
      });
    }
    if (state.phase === "drawn_card_decision") {
      return this.reduce({
        state,
        command: { type: "PASS_DRAWN_CARD" },
        actorSeatNo: state.activeSeatNo,
        nowMs,
      });
    }
    return this.reduce({
      state,
      command: { type: "DRAW_CARD" },
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let state = current.state;
    const events = [...current.events];
    let phaseDeadlineMs = current.phaseDeadlineMs;
    const botSet = new Set(botSeatNos);

    if (
      state.phase === "round_over" &&
      state.seats.every((s) => botSet.has(s.seatNo))
    ) {
      const res = this.reduce({
        state,
        command: { type: "START_NEXT_ROUND" },
        actorSeatNo: state.seats[0].seatNo,
        nowMs,
      });
      state = res.state;
      events.push(...res.events);
      phaseDeadlineMs = res.phaseDeadlineMs;
    }

    let safety = 0;
    while (
      state.phase !== "round_over" &&
      state.phase !== "match_over" &&
      botSet.has(state.activeSeatNo) &&
      safety < 6
    ) {
      safety += 1;
      const cmd = chooseBotCommand(state, state.activeSeatNo);
      const res = this.reduce({
        state,
        command: cmd,
        actorSeatNo: state.activeSeatNo,
        nowMs: nowMs + safety * 200,
      });
      state = res.state;
      events.push(...res.events);
      phaseDeadlineMs = res.phaseDeadlineMs;
    }

    return { state, events, phaseDeadlineMs };
  },

  projectView({ state, viewerSeatNo }) {
    const revealAllHands =
      state.phase === "round_over" || state.phase === "match_over";
    const myHand =
      viewerSeatNo !== null ? [...(state.hands[viewerSeatNo] ?? [])] : [];

    const isViewerActive =
      viewerSeatNo !== null && state.activeSeatNo === viewerSeatNo;

    let playableCardIds: string[] = [];
    if (isViewerActive && state.phase === "playing") {
      playableCardIds = myHand
        .filter((c) => isCardPlayableInState(state, c))
        .map((c) => c.id);
    } else if (
      isViewerActive &&
      state.phase === "drawn_card_decision" &&
      state.drawnPlayableCardId
    ) {
      playableCardIds = [state.drawnPlayableCardId];
    }

    const jumpInCardIds =
      viewerSeatNo !== null &&
      !isViewerActive &&
      state.config.jumpInRule &&
      state.phase === "playing" &&
      state.pendingDrawCount === 0
        ? myHand.filter((c) => canCardJumpIn(state, c)).map((c) => c.id)
        : [];

    const viewerSeat =
      viewerSeatNo !== null
        ? state.seats.find((s) => s.seatNo === viewerSeatNo)
        : null;

    const canCallUno =
      viewerSeat !== null &&
      viewerSeat !== undefined &&
      !viewerSeat.saidUno &&
      ((myHand.length === 2 &&
        isViewerActive &&
        (state.phase === "playing" || state.phase === "drawn_card_decision")) ||
        (myHand.length === 1 && state.vulnerableUnoSeatNo === viewerSeatNo));

    const canCatchUnoSeatNo =
      viewerSeatNo !== null &&
      state.vulnerableUnoSeatNo !== null &&
      state.vulnerableUnoSeatNo !== viewerSeatNo
        ? state.vulnerableUnoSeatNo
        : null;

    return {
      config: state.config,
      mode: getMode(state.config),
      activeSide: getActiveSide(state),
      roundNo: state.roundNo,
      turnNo: state.turnNo,
      phase: state.phase,
      direction: state.direction,
      activeSeatNo: state.activeSeatNo,
      activeColor: state.activeColor,
      drawPileCount: state.drawPile.length,
      topDiscard:
        state.discardPile.length > 0
          ? stripHiddenCardFaces(state.discardPile[state.discardPile.length - 1])
          : null,
      discardCount: state.discardPile.length,
      seats: state.seats.map((s) => ({
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed,
        connected: s.connected,
        handCount: (state.hands[s.seatNo] ?? []).length,
        score: s.score,
        saidUno: s.saidUno,
        isDealer: s.seatNo === state.dealerSeatNo,
        isActive: s.seatNo === state.activeSeatNo && state.phase !== "match_over" && state.phase !== "round_over",
        revealedHand: revealAllHands
          ? (state.hands[s.seatNo] ?? []).map(stripHiddenCardFaces)
          : undefined,
      })),
      viewerSeatNo,
      myHand: myHand.map(stripHiddenCardFaces),
      playableCardIds,
      jumpInCardIds,
      drawnPlayableCardId: isViewerActive ? state.drawnPlayableCardId : null,
      pendingDrawCount: state.pendingDrawCount,
      pendingDrawKind: state.pendingDrawKind,
      pendingWd4Challenge: state.pendingWd4Challenge
        ? {
            kind: state.pendingWd4Challenge.kind ?? "wild_draw4",
            actorSeatNo: state.pendingWd4Challenge.actorSeatNo,
            targetSeatNo: state.pendingWd4Challenge.targetSeatNo,
            previousActiveColor: state.pendingWd4Challenge.previousActiveColor,
            chosenColor: state.pendingWd4Challenge.chosenColor,
          }
        : null,
      pendingSwapActorSeatNo: state.pendingSwapActorSeatNo,
      vulnerableUnoSeatNo: state.vulnerableUnoSeatNo,
      canCallUno,
      canCatchUnoSeatNo,
      lastChallengeReveal: state.lastChallengeReveal
        ? {
            challengerSeatNo: state.lastChallengeReveal.challengerSeatNo,
            actorSeatNo: state.lastChallengeReveal.actorSeatNo,
            wasGuilty: state.lastChallengeReveal.wasGuilty,
            previousActiveColor: state.lastChallengeReveal.previousActiveColor,
            // Only reveal actor's hand privately to the challenger!
            revealedHand:
              viewerSeatNo === state.lastChallengeReveal.challengerSeatNo
                ? state.lastChallengeReveal.revealedHand.map(stripHiddenCardFaces)
                : undefined,
          }
        : null,
      roundWinnerSeatNo: state.roundWinnerSeatNo,
      roundPointsAwarded: state.roundPointsAwarded,
      matchWinnerSeatNo: state.matchWinnerSeatNo,
      winReasonVi: state.winReasonVi,
      lastAnim: state.lastAnim,
      recentAnims: state.recentAnims ?? (state.lastAnim ? [state.lastAnim] : []),
    };
  },

  resolveChannels({ viewerSeatNo }): ChannelPermission[] {
    return [
      {
        channelId: "public",
        label: "Kênh Chung",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state) {
    return state.phase === "match_over";
  },

  getWinningFaction(state) {
    if (state.matchWinnerSeatNo === null) return null;
    return getSeatName(state.seats, state.matchWinnerSeatNo);
  },
};
