import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";

export type AzulColor = "blue" | "yellow" | "red" | "black" | "teal";
export type AzulFloorItem = AzulColor | "first_player";
export type AzulBoardVariant = "standard" | "gray";
export type AzulPhase = "drafting" | "wall_tiling_choice" | "match_over";

export const AZUL_COLORS: AzulColor[] = [
  "blue",
  "yellow",
  "red",
  "black",
  "teal",
];

export const AZUL_COLOR_LABEL_VI: Record<AzulColor, string> = {
  blue: "Xanh Lam",
  yellow: "Vàng Hoàng Kim",
  red: "Đỏ San Hô",
  black: "Đen Huyền",
  teal: "Ngọc Bích",
};

/** Official Next Move Games Azul floor line penalty values */
export const AZUL_FLOOR_PENALTIES = [-1, -1, -2, -2, -2, -3, -3] as const;

/** Official Next Move Games Standard 5×5 diagonal Wall pattern */
export const AZUL_STANDARD_WALL: readonly (readonly AzulColor[])[] = [
  ["blue", "yellow", "red", "black", "teal"],
  ["teal", "blue", "yellow", "red", "black"],
  ["black", "teal", "blue", "yellow", "red"],
  ["red", "black", "teal", "blue", "yellow"],
  ["yellow", "red", "black", "teal", "blue"],
];

export function getStandardWallCol(row: number, color: AzulColor): number {
  return AZUL_STANDARD_WALL[row]?.indexOf(color) ?? 0;
}

export function getFactoryCountForSeats(seatCount: number): number {
  if (seatCount <= 2) return 5;
  if (seatCount === 3) return 7;
  return 9;
}

export interface AzulConfig {
  /** "standard" = Official A-side colored wall; "gray" = Official B-side free-placement wall */
  boardVariant: AzulBoardVariant;
  timers?: {
    turnSeconds: number;
  };
}

export interface AzulPatternLine {
  capacity: number; // 1..5
  color: AzulColor | null;
  count: number;
}

export interface AzulEndGameBonus {
  rows: number;
  cols: number;
  colors: number;
  rowPoints: number;
  colPoints: number;
  colorPoints: number;
  totalBonus: number;
}

export interface AzulPlayerBoard {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  connected: boolean;
  score: number;
  patternLines: AzulPatternLine[]; // length 5 (index 0 = cap 1 ... index 4 = cap 5)
  /** 5x5 grid storing placed AzulColor or null */
  wall: (AzulColor | null)[][];
  floorLine: AzulFloorItem[]; // max 7 items
  endGameBonus: AzulEndGameBonus | null;
}

export type AzulDraftSource =
  | { kind: "factory"; factoryIdx: number }
  | { kind: "center" };

export type AzulAnimKind =
  | "DRAFT_TILES"
  | "WALL_TILE"
  | "FLOOR_PENALTY"
  | "NEW_ROUND"
  | "MATCH_OVER";

export interface AzulAnimRecord {
  id: number;
  kind: AzulAnimKind;
  actorSeatNo: number;
  actorName: string;
  source?: AzulDraftSource;
  color?: AzulColor;
  count?: number;
  targetLine?: number; // 0..4 or -1 (floor)
  overflowCount?: number;
  tookFirstPlayer?: boolean;
  wallRow?: number;
  wallCol?: number;
  points?: number;
  /** Snapshot of newly dealt factories right at NEW_ROUND so client playback can deal them cleanly */
  factoriesSnapshot?: AzulColor[][];
  roundNo?: number;
  bagCount?: number;
  lidDiscardCount?: number;
  labelVi: string;
}

export interface AzulPendingWallChoice {
  seatNo: number;
  row: number;
  color: AzulColor;
  validCols: number[];
}

export interface AzulState {
  config: AzulConfig;
  phase: AzulPhase;
  roundNo: number;
  turnNo: number;
  activeSeatNo: number;
  nextRoundStarterSeatNo: number;
  seats: AzulPlayerBoard[];
  bag: AzulColor[];
  lidDiscard: AzulColor[];
  factories: AzulColor[][];
  centerTiles: AzulColor[];
  centerHasFirstPlayer: boolean;
  /** Used in Gray-Wall variant when a player chooses which column receives a completed line */
  wallTilingCursorSeatIdx: number;
  wallTilingCursorRow: number;
  pendingWallChoice: AzulPendingWallChoice | null;
  winnerSeatNos: number[];
  winReasonVi: string | null;
  animSeq: number;
  lastAnim: AzulAnimRecord | null;
  recentAnims: AzulAnimRecord[];
  rngSeed: number;
}

export type AzulCommand =
  | {
      type: "DRAFT_TILES";
      source: AzulDraftSource;
      color: AzulColor;
      /** 0..4 for Pattern Lines 1–5, or -1 to drop directly into Floor Line */
      targetLine: number;
    }
  | {
      type: "CHOOSE_WALL_COL";
      col: number;
    };

export interface AzulPlayerView {
  config: AzulConfig;
  phase: AzulPhase;
  roundNo: number;
  turnNo: number;
  activeSeatNo: number;
  nextRoundStarterSeatNo: number;
  viewerSeatNo: number | null;
  seats: AzulPlayerBoard[];
  bagCount: number;
  lidDiscardCount: number;
  factories: AzulColor[][];
  centerTiles: AzulColor[];
  centerHasFirstPlayer: boolean;
  pendingWallChoice: AzulPendingWallChoice | null;
  winnerSeatNos: number[];
  winReasonVi: string | null;
  lastAnim: AzulAnimRecord | null;
  recentAnims: AzulAnimRecord[];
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

/** Builds the exact official 100-tile Azul bag (20 tiles of each of the 5 colors). */
export function buildAzulTileBag(): AzulColor[] {
  const bag: AzulColor[] = [];
  for (const color of AZUL_COLORS) {
    for (let i = 0; i < 20; i++) {
      bag.push(color);
    }
  }
  return bag;
}

function createEmptyPatternLines(): AzulPatternLine[] {
  return [1, 2, 3, 4, 5].map((capacity) => ({
    capacity,
    color: null,
    count: 0,
  }));
}

function createEmptyWall(): (AzulColor | null)[][] {
  return Array.from({ length: 5 }, () => Array<AzulColor | null>(5).fill(null));
}

function cloneState(state: AzulState): AzulState {
  return {
    ...state,
    seats: state.seats.map((s) => ({
      ...s,
      patternLines: s.patternLines.map((pl) => ({ ...pl })),
      wall: s.wall.map((row) => [...row]),
      floorLine: [...s.floorLine],
      endGameBonus: s.endGameBonus ? { ...s.endGameBonus } : null,
    })),
    bag: [...state.bag],
    lidDiscard: [...state.lidDiscard],
    factories: state.factories.map((f) => [...f]),
    centerTiles: [...state.centerTiles],
    pendingWallChoice: state.pendingWallChoice
      ? {
          ...state.pendingWallChoice,
          validCols: [...state.pendingWallChoice.validCols],
        }
      : null,
    winnerSeatNos: [...state.winnerSeatNos],
    recentAnims: [...state.recentAnims],
  };
}

function getSeatByNo(seats: AzulPlayerBoard[], seatNo: number): AzulPlayerBoard {
  return seats.find((s) => s.seatNo === seatNo) ?? seats[0];
}

function getNextSeatNo(seats: AzulPlayerBoard[], currentSeatNo: number): number {
  const idx = seats.findIndex((s) => s.seatNo === currentSeatNo);
  if (idx < 0) return seats[0].seatNo;
  return seats[(idx + 1) % seats.length].seatNo;
}

function recordAnim(
  state: AzulState,
  anim: Omit<AzulAnimRecord, "id" | "actorName"> & { actorName?: string }
): void {
  state.animSeq += 1;
  const actorName =
    anim.actorName ??
    state.seats.find((s) => s.seatNo === anim.actorSeatNo)?.displayName ??
    `Ghế #${anim.actorSeatNo}`;
  const entry: AzulAnimRecord = {
    id: state.animSeq,
    ...anim,
    actorName,
  };
  state.lastAnim = entry;
  state.recentAnims = [...state.recentAnims, entry].slice(-40);
}

/**
 * Draws 1 tile from bag; if bag is empty, recycles lidDiscard into bag (official Azul rule).
 */
function drawOneFromBag(state: AzulState): AzulColor | null {
  if (state.bag.length === 0) {
    if (state.lidDiscard.length === 0) return null;
    const rng = () => {
      const r = nextSeeded(state.rngSeed);
      state.rngSeed = r.nextSeed;
      return r.value;
    };
    state.bag = shuffleWithRng(state.lidDiscard, rng);
    state.lidDiscard = [];
  }
  return state.bag.pop() ?? null;
}

function fillFactoriesForRound(state: AzulState): number {
  const count = getFactoryCountForSeats(state.seats.length);
  const factories: AzulColor[][] = [];
  let totalPlaced = 0;
  for (let i = 0; i < count; i++) {
    const f: AzulColor[] = [];
    for (let k = 0; k < 4; k++) {
      const tile = drawOneFromBag(state);
      if (!tile) break;
      f.push(tile);
      totalPlaced += 1;
    }
    factories.push(f);
  }
  state.factories = factories;
  state.centerTiles = [];
  state.centerHasFirstPlayer = true;
  return totalPlaced;
}

/**
 * Checks whether a player can legally place tiles of `color` onto `targetLine`
 * (`0..4` for Pattern Lines 1–5, or `-1` for Floor Line).
 */
export function canPlaceColorOnLine(
  board: AzulPlayerBoard,
  color: AzulColor,
  targetLine: number
): boolean {
  if (targetLine === -1) return true;
  if (targetLine < 0 || targetLine > 4) return false;
  const line = board.patternLines[targetLine];
  if (!line) return false;
  if (line.count >= line.capacity) return false;
  if (line.color !== null && line.color !== color) return false;
  // Cannot place if the corresponding Wall row already has this color!
  if (board.wall[targetLine].includes(color)) return false;
  return true;
}

/** Returns valid Wall columns for placing `color` on `row` (Standard = 1 fixed col; Gray = empty cols without duplicate color in col). */
export function getValidWallColumns(
  board: AzulPlayerBoard,
  row: number,
  color: AzulColor,
  variant: AzulBoardVariant
): number[] {
  if (board.wall[row].includes(color)) return [];
  if (variant === "standard") {
    const col = getStandardWallCol(row, color);
    return board.wall[row][col] === null ? [col] : [];
  }
  const cols: number[] = [];
  for (let c = 0; c < 5; c++) {
    if (board.wall[row][c] !== null) continue;
    let colHasColor = false;
    for (let r = 0; r < 5; r++) {
      if (board.wall[r][c] === color) {
        colHasColor = true;
        break;
      }
    }
    if (!colHasColor) cols.push(c);
  }
  return cols;
}

/**
 * Official Next Move Games Azul adjacency scoring for a newly placed tile at `(row, col)`.
 * - Isolated tile = 1 pt
 * - Connected only horizontally = hLen pts
 * - Connected only vertically = vLen pts
 * - Connected BOTH horizontally and vertically = hLen + vLen pts (tile counts in both!)
 */
export function scoreWallTilePlacement(
  wall: (AzulColor | null)[][],
  row: number,
  col: number
): number {
  let hLen = 1;
  for (let c = col - 1; c >= 0 && wall[row][c] !== null; c--) hLen += 1;
  for (let c = col + 1; c < 5 && wall[row][c] !== null; c++) hLen += 1;

  let vLen = 1;
  for (let r = row - 1; r >= 0 && wall[r][col] !== null; r--) vLen += 1;
  for (let r = row + 1; r < 5 && wall[r][col] !== null; r++) vLen += 1;

  if (hLen === 1 && vLen === 1) return 1;
  if (hLen > 1 && vLen > 1) return hLen + vLen;
  return Math.max(hLen, vLen);
}

export function computeEndGameBonus(
  wall: (AzulColor | null)[][]
): AzulEndGameBonus {
  let rows = 0;
  for (let r = 0; r < 5; r++) {
    if (wall[r].every((c) => c !== null)) rows += 1;
  }

  let cols = 0;
  for (let c = 0; c < 5; c++) {
    let full = true;
    for (let r = 0; r < 5; r++) {
      if (wall[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) cols += 1;
  }

  let colors = 0;
  for (const col of AZUL_COLORS) {
    let cnt = 0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (wall[r][c] === col) cnt += 1;
      }
    }
    if (cnt >= 5) colors += 1;
  }

  const rowPoints = rows * 2;
  const colPoints = cols * 7;
  const colorPoints = colors * 10;
  return {
    rows,
    cols,
    colors,
    rowPoints,
    colPoints,
    colorPoints,
    totalBonus: rowPoints + colPoints + colorPoints,
  };
}

function pushFloorTiles(
  state: AzulState,
  seat: AzulPlayerBoard,
  items: AzulFloorItem[]
): number {
  let added = 0;
  for (const item of items) {
    if (seat.floorLine.length < AZUL_FLOOR_PENALTIES.length) {
      seat.floorLine.push(item);
      added += 1;
    } else if (item !== "first_player") {
      // Excess beyond 7 floor slots returns straight to Lid Discard
      state.lidDiscard.push(item);
    }
  }
  return added;
}

function getTurnDeadline(config: AzulConfig, nowMs: number): number {
  const secs = Math.max(20, Math.min(180, config.timers?.turnSeconds ?? 45));
  return nowMs + secs * 1000;
}

function placeCompletedLineOnWall(
  state: AzulState,
  seat: AzulPlayerBoard,
  row: number,
  col: number,
  events: MatchEventRecord[]
): void {
  const line = seat.patternLines[row];
  const color = line.color!;
  seat.wall[row][col] = color;
  // Remaining tiles from the completed pattern line return to Lid Discard
  for (let i = 0; i < line.count - 1; i++) {
    state.lidDiscard.push(color);
  }
  line.color = null;
  line.count = 0;

  const pts = scoreWallTilePlacement(seat.wall, row, col);
  seat.score += pts;
  recordAnim(state, {
    kind: "WALL_TILE",
    actorSeatNo: seat.seatNo,
    color,
    wallRow: row,
    wallCol: col,
    points: pts,
    labelVi: `${seat.displayName} xếp ${AZUL_COLOR_LABEL_VI[color]} (+${pts}đ)`,
  });
  events.push({
    eventType: "AZUL_WALL_TILE",
    message: `${seat.displayName} xếp gạch ${AZUL_COLOR_LABEL_VI[color]} lên hàng ${row + 1} (+${pts} điểm).`,
    visibleToSeatNos: "all",
  });
}

function finalizeRoundAfterWallTiling(
  state: AzulState,
  events: MatchEventRecord[]
): void {
  // 1. Apply Floor Line penalties for all players (score never drops below 0!)
  for (const seat of state.seats) {
    if (seat.floorLine.length === 0) continue;
    let penalty = 0;
    for (let i = 0; i < seat.floorLine.length; i++) {
      penalty += Math.abs(AZUL_FLOOR_PENALTIES[i] ?? 0);
      const item = seat.floorLine[i];
      if (item !== "first_player") {
        state.lidDiscard.push(item);
      }
    }
    const prevScore = seat.score;
    seat.score = Math.max(0, seat.score - penalty);
    const actualLoss = prevScore - seat.score;
    seat.floorLine = [];

    if (penalty > 0) {
      recordAnim(state, {
        kind: "FLOOR_PENALTY",
        actorSeatNo: seat.seatNo,
        points: -penalty,
        labelVi: `${seat.displayName} gạch vỡ sàn (-${penalty}đ)`,
      });
      events.push({
        eventType: "AZUL_FLOOR_PENALTY",
        message: `${seat.displayName} bị trừ ${penalty} điểm gạch vỡ sàn${actualLoss < penalty ? " (chặn sàn 0đ)" : ""}.`,
        visibleToSeatNos: "all",
      });
    }
  }

  // 2. Check End-Game Trigger: any player completed at least 1 full horizontal row of 5 tiles!
  const anyRowCompleted = state.seats.some((s) =>
    s.wall.some((row) => row.every((c) => c !== null))
  );

  // Also check if refilling factories would yield 0 tiles (rare exhaustion safeguard)
  const totalAvailable = state.bag.length + state.lidDiscard.length;

  if (anyRowCompleted || totalAvailable === 0) {
    // Score official End-Game Bonuses (+2/row, +7/col, +10/5-of-a-color)
    for (const seat of state.seats) {
      const bonus = computeEndGameBonus(seat.wall);
      seat.endGameBonus = bonus;
      seat.score += bonus.totalBonus;
    }

    // Official tie-breaker: highest score -> most completed horizontal rows -> shared win!
    const maxScore = Math.max(...state.seats.map((s) => s.score));
    const topScorers = state.seats.filter((s) => s.score === maxScore);
    const maxRows = Math.max(
      ...topScorers.map((s) => s.endGameBonus?.rows ?? 0)
    );
    const winners = topScorers.filter(
      (s) => (s.endGameBonus?.rows ?? 0) === maxRows
    );

    state.phase = "match_over";
    state.pendingWallChoice = null;
    state.winnerSeatNos = winners.map((w) => w.seatNo);
    const winnerNames = winners.map((w) => w.displayName).join(" & ");
    state.winReasonVi =
      winners.length > 1
        ? `Đồng vô địch: ${winnerNames} (${maxScore} điểm • ${maxRows} hàng ngang)!`
        : `${winnerNames} chiến thắng Hoàng Cung Azul với ${maxScore} điểm!`;

    recordAnim(state, {
      kind: "MATCH_OVER",
      actorSeatNo: winners[0].seatNo,
      points: maxScore,
      labelVi: state.winReasonVi,
    });
    events.push({
      eventType: "AZUL_MATCH_OVER",
      message: state.winReasonVi,
      visibleToSeatNos: "all",
    });
    return;
  }

  // 3. Prepare Next Round
  state.roundNo += 1;
  state.phase = "drafting";
  state.pendingWallChoice = null;
  state.activeSeatNo = state.nextRoundStarterSeatNo;
  fillFactoriesForRound(state);
  const starterName = getSeatByNo(state.seats, state.activeSeatNo).displayName;
  recordAnim(state, {
    kind: "NEW_ROUND",
    actorSeatNo: state.activeSeatNo,
    factoriesSnapshot: state.factories.map((f) => [...f]),
    roundNo: state.roundNo,
    bagCount: state.bag.length,
    lidDiscardCount: state.lidDiscard.length,
    labelVi: `Vòng ${state.roundNo} • ${starterName} đi trước!`,
  });
  events.push({
    eventType: "AZUL_NEW_ROUND",
    message: `Bắt đầu Vòng ${state.roundNo}! ${starterName} chọn gạch đầu tiên.`,
    visibleToSeatNos: "all",
  });
}

/**
 * Advances through Wall-Tiling across all seats & rows 0..4.
 * In Standard mode, resolves everything immediately and advances to Next Round / Match Over.
 * In Gray-Wall mode, pauses in `wall_tiling_choice` whenever a player has 2+ legal columns to pick!
 */
function continueWallTiling(
  state: AzulState,
  events: MatchEventRecord[]
): void {
  const variant = state.config.boardVariant;
  for (let sIdx = state.wallTilingCursorSeatIdx; sIdx < state.seats.length; sIdx++) {
    const seat = state.seats[sIdx];
    const startRow = sIdx === state.wallTilingCursorSeatIdx ? state.wallTilingCursorRow : 0;
    for (let r = startRow; r < 5; r++) {
      const line = seat.patternLines[r];
      if (line.color === null || line.count < line.capacity) continue;

      const validCols = getValidWallColumns(seat, r, line.color, variant);
      if (validCols.length === 0) {
        // Blocked on Gray Wall: all tiles on this completed line drop to Floor Line
        const dropped: AzulFloorItem[] = Array.from(
          { length: line.count },
          () => line.color!
        );
        line.color = null;
        line.count = 0;
        pushFloorTiles(state, seat, dropped);
        continue;
      }

      if (validCols.length === 1) {
        placeCompletedLineOnWall(state, seat, r, validCols[0], events);
        continue;
      }

      // Gray Wall: multiple legal columns -> let active seat choose!
      state.phase = "wall_tiling_choice";
      state.activeSeatNo = seat.seatNo;
      state.wallTilingCursorSeatIdx = sIdx;
      state.wallTilingCursorRow = r;
      state.pendingWallChoice = {
        seatNo: seat.seatNo,
        row: r,
        color: line.color,
        validCols,
      };
      return;
    }
  }

  state.wallTilingCursorSeatIdx = 0;
  state.wallTilingCursorRow = 0;
  state.pendingWallChoice = null;
  finalizeRoundAfterWallTiling(state, events);
}

function isDraftPoolEmpty(state: AzulState): boolean {
  if (state.centerTiles.length > 0) return false;
  return state.factories.every((f) => f.length === 0);
}

/** Smart Bot AI for Azul (evaluates every legal draft move + wall column choice). */
function chooseBotCommand(state: AzulState, botSeatNo: number): AzulCommand {
  const seat = getSeatByNo(state.seats, botSeatNo);

  if (state.phase === "wall_tiling_choice" && state.pendingWallChoice) {
    const { row, color, validCols } = state.pendingWallChoice;
    let bestCol = validCols[0];
    let bestScore = -999;
    for (const col of validCols) {
      const tempWall = seat.wall.map((r) => [...r]);
      tempWall[row][col] = color;
      let sc = scoreWallTilePlacement(tempWall, row, col) * 4;
      // Prefer center columns slightly for better future adjacency
      sc += 2 - Math.abs(col - 2) * 0.4;
      if (sc > bestScore) {
        bestScore = sc;
        bestCol = col;
      }
    }
    return { type: "CHOOSE_WALL_COL", col: bestCol };
  }

  // Enumerate all legal draft options
  const sources: Array<{ source: AzulDraftSource; tiles: AzulColor[] }> = [];
  state.factories.forEach((f, idx) => {
    if (f.length > 0) sources.push({ source: { kind: "factory", factoryIdx: idx }, tiles: f });
  });
  if (state.centerTiles.length > 0) {
    sources.push({ source: { kind: "center" }, tiles: state.centerTiles });
  }

  let bestCmd: AzulCommand | null = null;
  let bestVal = -Infinity;

  for (const { source, tiles } of sources) {
    const uniqueColors = Array.from(new Set(tiles));
    for (const color of uniqueColors) {
      const takenCount = tiles.filter((t) => t === color).length;
      const takesFirstMarker =
        source.kind === "center" && state.centerHasFirstPlayer;

      for (let targetLine = -1; targetLine <= 4; targetLine++) {
        if (!canPlaceColorOnLine(seat, color, targetLine)) continue;

        let val = 0;
        let overflow = 0;

        if (targetLine === -1) {
          overflow = takenCount;
          val -= 14;
        } else {
          const line = seat.patternLines[targetLine];
          const need = line.capacity - line.count;
          const placed = Math.min(need, takenCount);
          overflow = Math.max(0, takenCount - need);
          const willComplete = line.count + placed === line.capacity;

          val += placed * 4.5;
          if (willComplete) {
            const validCols = getValidWallColumns(
              seat,
              targetLine,
              color,
              state.config.boardVariant
            );
            const col = validCols[0] ?? getStandardWallCol(targetLine, color);
            const tempWall = seat.wall.map((r) => [...r]);
            tempWall[targetLine][col] = color;
            const immediatePts = scoreWallTilePlacement(tempWall, targetLine, col);
            val += 10 + immediatePts * 3.8;

            // Bonus for approaching full row (+2), full col (+7), or 5-of-a-color (+10)
            const rowFilled = tempWall[targetLine].filter((c) => c !== null).length;
            let colFilled = 0;
            for (let r = 0; r < 5; r++) {
              if (tempWall[r][col] !== null) colFilled += 1;
            }
            let colorCnt = 0;
            for (let r = 0; r < 5; r++) {
              for (let c = 0; c < 5; c++) {
                if (tempWall[r][c] === color) colorCnt += 1;
              }
            }
            if (rowFilled === 5) val += 14;
            if (colFilled >= 4) val += colFilled === 5 ? 24 : 9;
            if (colorCnt >= 4) val += colorCnt === 5 ? 28 : 8;
          } else {
            // Prefer partially filling shorter lines or matching existing started lines
            if (line.count > 0) val += 3.5;
            val -= (line.capacity - (line.count + placed)) * 1.4;
          }
        }

        // Compute exact floor penalty impact
        const curFloor = seat.floorLine.length;
        const extraFloorItems = overflow + (takesFirstMarker ? 1 : 0);
        let floorCost = 0;
        for (let i = 0; i < extraFloorItems; i++) {
          const idx = curFloor + i;
          if (idx < AZUL_FLOOR_PENALTIES.length) {
            floorCost += Math.abs(AZUL_FLOOR_PENALTIES[idx]);
          } else {
            floorCost += 0.5;
          }
        }
        val -= floorCost * 4.2;

        // Taking first-player marker is slightly valuable for next round tempo!
        if (takesFirstMarker && overflow === 0 && curFloor <= 1) {
          val += 2.2;
        }

        // Tiny deterministic tie-break
        const noise = nextSeeded(state.rngSeed + state.turnNo * 13 + targetLine + takenCount).value * 0.25;
        val += noise;

        if (val > bestVal) {
          bestVal = val;
          bestCmd = { type: "DRAFT_TILES", source, color, targetLine };
        }
      }
    }
  }

  return (
    bestCmd ?? {
      type: "DRAFT_TILES",
      source: { kind: "center" },
      color: state.centerTiles[0] ?? "blue",
      targetLine: -1,
    }
  );
}

export const azulCartridge: GameCartridge<
  AzulConfig,
  AzulState,
  AzulCommand,
  AzulPlayerView
> = {
  cartridgeId: "azul",
  title: "Azul (Gạch Gốm Hoàng Gia)",
  subtitle: "2–4 người • 100 Gạch Azulejo • Xếp Tường 5×5 & Ép Gạch Vỡ Sàn",
  description:
    "Tuyệt tác chiến thuật giành giải Spiel des Jahres: chọn gạch gốm từ các đĩa nhà máy xếp lên bức tường cung điện Bồ Đào Nha 5×5, ăn combo hàng/cột liền kề và ép đối thủ ôm gạch vỡ sàn!",
  minSeats: 2,
  maxSeats: 4,
  available: true,

  defaultConfig() {
    return {
      boardVariant: "standard",
      timers: {
        turnSeconds: 45,
      },
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 2 || seatCount > 4) {
      return {
        valid: false,
        error: "Azul cần từ 2 đến 4 người chơi để bắt đầu.",
      };
    }
    if (
      config?.boardVariant &&
      config.boardVariant !== "standard" &&
      config.boardVariant !== "gray"
    ) {
      return { valid: false, error: "Chế độ bảng tường không hợp lệ." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const mergedConfig: AzulConfig = {
      boardVariant: config?.boardVariant === "gray" ? "gray" : "standard",
      timers: {
        turnSeconds: config?.timers?.turnSeconds ?? 45,
      },
    };
    const pickRand = rng ?? Math.random;
    const orderedSeats: AzulPlayerBoard[] = [...seats]
      .sort((a, b) => a.seatNo - b.seatNo)
      .map((s) => ({
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed,
        connected: s.connected ?? true,
        score: 0,
        patternLines: createEmptyPatternLines(),
        wall: createEmptyWall(),
        floorLine: [],
        endGameBonus: null,
      }));

    const seed = Math.max(1, Math.floor(pickRand() * 0x7fffffff));
    const bag = shuffleWithRng(buildAzulTileBag(), pickRand);
    const startIdx = Math.floor(pickRand() * orderedSeats.length);
    const starterSeatNo = orderedSeats[startIdx].seatNo;

    const state: AzulState = {
      config: mergedConfig,
      phase: "drafting",
      roundNo: 1,
      turnNo: 1,
      activeSeatNo: starterSeatNo,
      nextRoundStarterSeatNo: starterSeatNo,
      seats: orderedSeats,
      bag,
      lidDiscard: [],
      factories: [],
      centerTiles: [],
      centerHasFirstPlayer: true,
      wallTilingCursorSeatIdx: 0,
      wallTilingCursorRow: 0,
      pendingWallChoice: null,
      winnerSeatNos: [],
      winReasonVi: null,
      animSeq: 0,
      lastAnim: null,
      recentAnims: [],
      rngSeed: seed,
    };

    fillFactoriesForRound(state);

    const starterName = getSeatByNo(state.seats, starterSeatNo).displayName;
    recordAnim(state, {
      kind: "NEW_ROUND",
      actorSeatNo: starterSeatNo,
      labelVi: `Vòng 1 bắt đầu • ${starterName} chọn gạch trước!`,
    });

    const events: MatchEventRecord[] = [
      {
        eventType: "AZUL_MATCH_STARTED",
        message: `Ván Azul (${mergedConfig.boardVariant === "gray" ? "Tường Xám Tự Do" : "Tường Màu Chuẩn"}) bắt đầu! ${starterName} đi trước.`,
        visibleToSeatNos: "all",
      },
    ];

    return {
      state,
      events,
      phaseDeadlineMs: getTurnDeadline(mergedConfig, nowMs),
    };
  },

  reduce({ state: rawState, command, actorSeatNo, nowMs }) {
    const state = cloneState(rawState);
    const events: MatchEventRecord[] = [];

    if (state.phase === "match_over") {
      throw new Error("Ván đấu Azul đã kết thúc.");
    }
    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const seat = getSeatByNo(state.seats, actorSeatNo);

    if (state.phase === "wall_tiling_choice") {
      if (command.type !== "CHOOSE_WALL_COL" || !state.pendingWallChoice) {
        throw new Error("Hãy chọn cột trên tường để xếp gạch.");
      }
      if (!state.pendingWallChoice.validCols.includes(command.col)) {
        throw new Error("Cột tường này không hợp lệ.");
      }
      const { row } = state.pendingWallChoice;
      state.pendingWallChoice = null;
      placeCompletedLineOnWall(state, seat, row, command.col, events);
      state.wallTilingCursorRow = row + 1;
      continueWallTiling(state, events);
      return {
        state,
        events,
        phaseDeadlineMs:
          (state.phase as AzulPhase) === "match_over"
            ? null
            : getTurnDeadline(state.config, nowMs),
      };
    }

    if (command.type !== "DRAFT_TILES") {
      throw new Error("Hãy chọn gạch từ Đĩa Nhà Máy hoặc Giữa Bàn.");
    }

    const { source, color, targetLine } = command;
    if (!AZUL_COLORS.includes(color)) {
      throw new Error("Màu gạch không hợp lệ.");
    }
    if (!canPlaceColorOnLine(seat, color, targetLine)) {
      throw new Error(
        "Không thể đặt màu gạch này vào hàng đó (khác màu đang có, đã đầy, hoặc tường đã có màu này)."
      );
    }

    let takenCount = 0;
    let tookFirstPlayer = false;

    if (source.kind === "factory") {
      const factory = state.factories[source.factoryIdx];
      if (!factory || factory.length === 0) {
        throw new Error("Đĩa nhà máy này đã trống.");
      }
      const matching = factory.filter((t) => t === color);
      if (matching.length === 0) {
        throw new Error("Đĩa nhà máy này không có màu gạch bạn chọn.");
      }
      const leftover = factory.filter((t) => t !== color);
      takenCount = matching.length;
      state.factories[source.factoryIdx] = [];
      state.centerTiles.push(...leftover);
    } else {
      const matching = state.centerTiles.filter((t) => t === color);
      if (matching.length === 0) {
        throw new Error("Giữa bàn không có màu gạch bạn chọn.");
      }
      takenCount = matching.length;
      state.centerTiles = state.centerTiles.filter((t) => t !== color);
      if (state.centerHasFirstPlayer) {
        state.centerHasFirstPlayer = false;
        state.nextRoundStarterSeatNo = actorSeatNo;
        tookFirstPlayer = true;
        pushFloorTiles(state, seat, ["first_player"]);
      }
    }

    let overflowCount = 0;
    if (targetLine === -1) {
      overflowCount = takenCount;
      pushFloorTiles(
        state,
        seat,
        Array.from({ length: takenCount }, () => color)
      );
    } else {
      const line = seat.patternLines[targetLine];
      const space = line.capacity - line.count;
      const toLine = Math.min(space, takenCount);
      overflowCount = Math.max(0, takenCount - toLine);
      line.color = color;
      line.count += toLine;
      if (overflowCount > 0) {
        pushFloorTiles(
          state,
          seat,
          Array.from({ length: overflowCount }, () => color)
        );
      }
    }

    state.turnNo += 1;
    const targetLabel =
      targetLine === -1 ? "Sàn vỡ" : `Hàng ${targetLine + 1}`;
    recordAnim(state, {
      kind: "DRAFT_TILES",
      actorSeatNo,
      source,
      color,
      count: takenCount,
      targetLine,
      overflowCount,
      tookFirstPlayer,
      labelVi: `${seat.displayName} lấy ${takenCount} ${AZUL_COLOR_LABEL_VI[color]} → ${targetLabel}${overflowCount > 0 && targetLine >= 0 ? ` (tràn ${overflowCount})` : ""}`,
    });
    events.push({
      eventType: "AZUL_DRAFT",
      message: `${seat.displayName} lấy ${takenCount} gạch ${AZUL_COLOR_LABEL_VI[color]} từ ${source.kind === "factory" ? `Đĩa #${source.factoryIdx + 1}` : "Giữa Bàn"} vào ${targetLabel}${tookFirstPlayer ? " (nhận thẻ Đi Trước 1)" : ""}.`,
      visibleToSeatNos: "all",
    });

    if (isDraftPoolEmpty(state)) {
      state.wallTilingCursorSeatIdx = 0;
      state.wallTilingCursorRow = 0;
      continueWallTiling(state, events);
    } else {
      state.activeSeatNo = getNextSeatNo(state.seats, actorSeatNo);
    }

    return {
      state,
      events,
      phaseDeadlineMs:
        (state.phase as AzulPhase) === "match_over"
          ? null
          : getTurnDeadline(state.config, nowMs),
    };
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.phase === "match_over") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    const cmd = chooseBotCommand(state, state.activeSeatNo);
    return this.reduce({
      state,
      command: cmd,
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let state = current.state;
    const events = [...current.events];
    let phaseDeadlineMs = current.phaseDeadlineMs;
    const botSet = new Set(botSeatNos);

    let safety = 0;
    while (
      state.phase !== "match_over" &&
      botSet.has(state.activeSeatNo) &&
      safety < 8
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
    return {
      config: state.config,
      phase: state.phase,
      roundNo: state.roundNo,
      turnNo: state.turnNo,
      activeSeatNo: state.activeSeatNo,
      nextRoundStarterSeatNo: state.nextRoundStarterSeatNo,
      viewerSeatNo,
      seats: state.seats,
      bagCount: state.bag.length,
      lidDiscardCount: state.lidDiscard.length,
      factories: state.factories,
      centerTiles: state.centerTiles,
      centerHasFirstPlayer: state.centerHasFirstPlayer,
      pendingWallChoice: state.pendingWallChoice,
      winnerSeatNos: state.winnerSeatNos,
      winReasonVi: state.winReasonVi,
      lastAnim: state.lastAnim,
      recentAnims: state.recentAnims,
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
    if (state.winnerSeatNos.length === 0) return null;
    return state.winnerSeatNos
      .map((no) => getSeatByNo(state.seats, no).displayName)
      .join(" & ");
  },
};
