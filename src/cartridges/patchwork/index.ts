import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
} from "@/cartridges/types";

export const PATCHWORK_BOARD_SIZE = 9;
export const PATCHWORK_TRACK_LAST = 53; // 54 spaces: 0..53
export const PATCHWORK_STARTING_BUTTONS = 5;
export const PATCHWORK_SEVEN_BY_SEVEN_BONUS = 7;

// Official Patchwork 54-space Time Board milestones (triggered when moving from < m to >= m)
export const PATCHWORK_BUTTON_MARKERS = [
  5, 11, 17, 23, 29, 35, 41, 47, 53,
] as const;

export const PATCHWORK_LEATHER_MARKERS = [26, 32, 38, 44, 50] as const;

export type PatchworkThemeId = "classic" | "americana" | "halloween";

export const PATCHWORK_THEME_META: Record<
  PatchworkThemeId,
  {
    nameVi: string;
    subtitleVi: string;
    currencyVi: string;
    specialPatchVi: string;
    p1Accent: string;
    p2Accent: string;
  }
> = {
  classic: {
    nameVi: "Cổ Điển",
    subtitleVi: "Nút xanh • Miếng da nâu",
    currencyVi: "nút áo",
    specialPatchVi: "miếng da 1×1",
    p1Accent: "#4ade80",
    p2Accent: "#fbbf24",
  },
  americana: {
    nameVi: "Americana",
    subtitleVi: "Nút bạc • Miếng sao xanh",
    currencyVi: "nút bạc",
    specialPatchVi: "miếng sao 1×1",
    p1Accent: "#f43f5e",
    p2Accent: "#38bdf8",
  },
  halloween: {
    nameVi: "Halloween",
    subtitleVi: "Nhãn cầu • Bí ngô phát sáng",
    currencyVi: "nhãn cầu",
    specialPatchVi: "miếng bí ngô 1×1",
    p1Accent: "#fb923c",
    p2Accent: "#c084fc",
  },
};

export type PatchworkFabricId =
  | "plaid_red"
  | "gingham_teal"
  | "polka_gold"
  | "calico_rose"
  | "stripe_navy"
  | "denim_sky"
  | "tartan_emerald"
  | "star_indigo"
  | "honey_amber"
  | "argyle_plum"
  | "floral_mint"
  | "brocade_coral"
  | "leather";

export interface PatchworkPatchDef {
  id: string;
  nameVi: string;
  cells: readonly (readonly [number, number])[];
  cost: number;
  time: number;
  income: number;
  fabric: Exclude<PatchworkFabricId, "leather">;
}

function parseShape(rows: string[]): readonly (readonly [number, number])[] {
  const out: [number, number][] = [];
  rows.forEach((line, r) => {
    for (let c = 0; c < line.length; c++) {
      if (line[c] === "#") out.push([r, c]);
    }
  });
  return out;
}

/**
 * All 33 official Patchwork polyomino fabric patches (plus `leather` 1x1 special patch).
 * `p00` is the iconic 1x2 starting patch placed immediately behind the Neutral Token.
 */
export const PATCHWORK_PATCH_DEFS: readonly PatchworkPatchDef[] = [
  { id: "p00", nameVi: "Khăn Vuông Nhỏ", cells: parseShape(["##"]), cost: 2, time: 1, income: 0, fabric: "gingham_teal" },
  { id: "p01", nameVi: "Dải Ruy-băng", cells: parseShape(["###"]), cost: 2, time: 2, income: 0, fabric: "stripe_navy" },
  { id: "p02", nameVi: "Thước Vải Dài", cells: parseShape(["####"]), cost: 3, time: 3, income: 1, fabric: "plaid_red" },
  { id: "p03", nameVi: "Băng Đô Hoàng Gia", cells: parseShape(["#####"]), cost: 7, time: 1, income: 1, fabric: "polka_gold" },
  { id: "p04", nameVi: "Gối Vuông Êm Ái", cells: parseShape(["##", "##"]), cost: 6, time: 5, income: 2, fabric: "tartan_emerald" },
  { id: "p05", nameVi: "Góc Vải Mộc", cells: parseShape(["##", "#."]), cost: 1, time: 3, income: 0, fabric: "calico_rose" },
  { id: "p06", nameVi: "Góc Lụa Nhỏ", cells: parseShape(["##", "#."]), cost: 3, time: 1, income: 0, fabric: "denim_sky" },
  { id: "p07", nameVi: "Khủy Áo Cổ Điển", cells: parseShape(["###", "#.."]), cost: 4, time: 2, income: 1, fabric: "honey_amber" },
  { id: "p08", nameVi: "Khủy Áo Thêu Nút", cells: parseShape(["###", "#.."]), cost: 4, time: 6, income: 2, fabric: "argyle_plum" },
  { id: "p09", nameVi: "Cổ Áo Chữ T", cells: parseShape(["###", ".#."]), cost: 2, time: 2, income: 0, fabric: "floral_mint" },
  { id: "p10", nameVi: "Nơ Xéo Duyên Dáng", cells: parseShape(["##.", ".##"]), cost: 3, time: 2, income: 1, fabric: "brocade_coral" },
  { id: "p11", nameVi: "Nơ Xéo Đính Cúc", cells: parseShape(["##.", ".##"]), cost: 7, time: 6, income: 3, fabric: "star_indigo" },
  { id: "p12", nameVi: "Túi Áo Hình Chữ U", cells: parseShape(["###", "#.#"]), cost: 1, time: 2, income: 0, fabric: "gingham_teal" },
  { id: "p13", nameVi: "Mảnh Gấu Áo", cells: parseShape(["###", "##."]), cost: 2, time: 2, income: 0, fabric: "plaid_red" },
  { id: "p14", nameVi: "Vạt Áo Thượng Hạng", cells: parseShape(["####", "#..."]), cost: 10, time: 3, income: 2, fabric: "polka_gold" },
  { id: "p15", nameVi: "Mảnh Chữ T Dài", cells: parseShape(["####", ".#.."]), cost: 3, time: 4, income: 1, fabric: "denim_sky" },
  { id: "p16", nameVi: "Dải Sóng Lượn", cells: parseShape(["###.", "..##"]), cost: 2, time: 3, income: 1, fabric: "tartan_emerald" },
  { id: "p17", nameVi: "Cầu Vải Chữ U", cells: parseShape(["####", "#..#"]), cost: 1, time: 5, income: 1, fabric: "calico_rose" },
  { id: "p18", nameVi: "Mũ Đế Vương", cells: parseShape(["####", ".##."]), cost: 7, time: 4, income: 2, fabric: "stripe_navy" },
  { id: "p19", nameVi: "Khung Góc Lớn", cells: parseShape(["###", "#..", "#.."]), cost: 5, time: 5, income: 2, fabric: "honey_amber" },
  { id: "p20", nameVi: "Bậc Thang Thêu Hoa", cells: parseShape(["#..", "##.", ".##"]), cost: 10, time: 4, income: 3, fabric: "argyle_plum" },
  { id: "p21", nameVi: "Hoa Chữ Thập", cells: parseShape([".#.", "###", ".#."]), cost: 5, time: 4, income: 2, fabric: "brocade_coral" },
  { id: "p22", nameVi: "Cây Đinh Ba Vải", cells: parseShape(["###", ".#.", ".#."]), cost: 7, time: 2, income: 2, fabric: "star_indigo" },
  { id: "p23", nameVi: "Zic-Zac Cổ Điển", cells: parseShape(["##.", ".#.", ".##"]), cost: 1, time: 4, income: 1, fabric: "floral_mint" },
  { id: "p24", nameVi: "Thảm Góc Quý Tộc", cells: parseShape(["###", "##.", "#.."]), cost: 8, time: 6, income: 3, fabric: "plaid_red" },
  { id: "p25", nameVi: "Cổng Thành Chữ H", cells: parseShape(["#.#", "###", "#.#"]), cost: 2, time: 3, income: 0, fabric: "gingham_teal" },
  { id: "p26", nameVi: "Vòng Xoáy Lụa", cells: parseShape(["##.", "###", "..#"]), cost: 3, time: 6, income: 2, fabric: "polka_gold" },
  { id: "p27", nameVi: "Cầu Thang Dài", cells: parseShape(["##..", ".##.", "..##"]), cost: 4, time: 2, income: 0, fabric: "denim_sky" },
  { id: "p28", nameVi: "Mảnh Chữ T Lớn", cells: parseShape(["####", ".#..", ".#.."]), cost: 5, time: 5, income: 2, fabric: "tartan_emerald" },
  { id: "p29", nameVi: "Cánh Chim Nhỏ", cells: parseShape([".#..", "####", "..#."]), cost: 2, time: 1, income: 0, fabric: "calico_rose" },
  { id: "p30", nameVi: "Tấm Vải Miễn Phí", cells: parseShape(["##..", ".###", "..#."]), cost: 0, time: 3, income: 1, fabric: "floral_mint" },
  { id: "p31", nameVi: "Thập Tự Đại Bàng", cells: parseShape(["..#..", "#####", "..#.."]), cost: 1, time: 4, income: 1, fabric: "stripe_navy" },
  { id: "p32", nameVi: "Tấm Chăn Hoàng Kim", cells: parseShape(["###", "###"]), cost: 10, time: 5, income: 3, fabric: "brocade_coral" },
];

export const PATCHWORK_PATCH_MAP: Record<string, PatchworkPatchDef> =
  Object.fromEntries(PATCHWORK_PATCH_DEFS.map((p) => [p.id, p]));

export interface PatchworkQuiltCell {
  patchId: string;
  fabric: PatchworkFabricId;
  /** Bitmask for neighbor continuity inside same patch (1=top, 2=right, 4=bottom, 8=left) */
  edges: number;
  hasButton?: boolean;
}

export type PatchworkGrid = (PatchworkQuiltCell | null)[][];

export interface PatchworkConfig {
  theme?: PatchworkThemeId;
  timers: {
    turnSeconds: number;
    leatherSeconds: number;
  };
}

export type PatchworkStep =
  | "ChooseActionStep"
  | "PlaceLeatherStep"
  | "Finished";

export interface PatchworkSeatState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  /** Color theme index (0 = Teal Artisan, 1 = Coral Artisan) */
  colorIndex: 0 | 1;
  buttons: number;
  income: number;
  timePos: number;
  grid: PatchworkGrid;
  placedPatchCount: number;
  hasSevenBySevenBonus: boolean;
}

export interface PatchworkVisualEffect {
  seq: number;
  kind: "BUY_PATCH" | "ADVANCE" | "PLACE_LEATHER";
  actorSeatNo: number;
  patchId?: string;
  fabric?: PatchworkFabricId;
  cells?: [number, number][];
  fromPos: number;
  toPos: number;
  buttonsGained: number;
  buttonsSpent: number;
  incomeTriggered: number;
  leatherClaimed: number;
  sevenBySevenEarned: boolean;
  messageVi: string;
}

export interface PatchworkMatchState {
  config: PatchworkConfig;
  turnNumber: number;
  step: PatchworkStep;
  activeSeatNo: number;
  /** Seat whose time token sits on top when both players share the same track space */
  topSeatNo: number;
  /** First seat to arrive at space 53 (official Patchwork tie-breaker) */
  firstFinisherSeatNo: number | null;
  phaseDeadlineMs: number | null;

  /** Ordered circular ring of remaining patch IDs */
  ring: string[];
  /** Index in `ring` where the Neutral Token currently points (indices 0, 1, 2 ahead are buyable) */
  neutralIndex: number;
  /** Fixed 33-slot tabletop circle (bought tiles become `null` without shifting any other tile) */
  fixedRing: (string | null)[];
  /** Fixed tabletop slot index where the Neutral Pawn stands (starts at 33, right before slot 0) */
  neutralSlot: number;
  /** Remaining unclaimed 1x1 Leather Patch positions on the 54-space track */
  remainingLeathers: number[];
  /** Pending 1x1 leather patches the active player must immediately sew onto their quilt */
  pendingLeatherCount: number;
  /** Whether the 7x7 bonus tile (+7 pts) is still unclaimed */
  sevenBySevenAvailable: boolean;

  seats: [PatchworkSeatState, PatchworkSeatState];
  lastEffect: PatchworkVisualEffect | null;
  winnerSeatNos: number[];
  winReasonVi: string | null;
}

export type PatchworkCommand =
  | { type: "ADVANCE" }
  | {
      type: "BUY_PATCH";
      ringOffset: 0 | 1 | 2;
      row: number;
      col: number;
      rotation: 0 | 1 | 2 | 3;
      flipped: boolean;
    }
  | {
      type: "PLACE_LEATHER";
      row: number;
      col: number;
    };

export interface PatchworkProjectedSeat {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed?: string;
  colorIndex: 0 | 1;
  buttons: number;
  income: number;
  timePos: number;
  grid: PatchworkGrid;
  placedPatchCount: number;
  emptyCells: number;
  hasSevenBySevenBonus: boolean;
  projectedScore: number;
}

export interface PatchworkPlayerView {
  cartridgeId: "patchwork";
  turnNumber: number;
  step: PatchworkStep;
  activeSeatNo: number;
  topSeatNo: number;
  firstFinisherSeatNo: number | null;
  phaseDeadlineMs: number | null;
  viewerSeatNo: number | null;

  ring: string[];
  neutralIndex: number;
  fixedRing: (string | null)[];
  neutralSlot: number;
  buyablePatchIds: string[];
  remainingLeathers: number[];
  pendingLeatherCount: number;
  sevenBySevenAvailable: boolean;

  seats: [PatchworkProjectedSeat, PatchworkProjectedSeat];
  lastEffect: PatchworkVisualEffect | null;
  winnerSeatNos: number[];
  winReasonVi: string | null;
  config: PatchworkConfig;
}

export function createEmptyQuiltGrid(): PatchworkGrid {
  return Array.from({ length: PATCHWORK_BOARD_SIZE }, () =>
    Array.from({ length: PATCHWORK_BOARD_SIZE }, () => null)
  );
}

export function cloneQuiltGrid(grid: PatchworkGrid): PatchworkGrid {
  return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

/**
 * Applies optional horizontal flip followed by `rotation * 90°` clockwise rotation,
 * then normalizes coordinates so minRow = 0 and minCol = 0.
 */
export function transformPatchCells(
  cells: readonly (readonly [number, number])[],
  rotation: 0 | 1 | 2 | 3,
  flipped: boolean
): [number, number][] {
  let pts: [number, number][] = cells.map(([r, c]) => [r, flipped ? -c : c]);

  for (let i = 0; i < rotation; i++) {
    // 90° clockwise: (r, c) -> (c, -r)
    pts = pts.map(([r, c]) => [c, -r]);
  }

  let minR = Infinity;
  let minC = Infinity;
  for (const [r, c] of pts) {
    if (r < minR) minR = r;
    if (c < minC) minC = c;
  }

  return pts.map(([r, c]) => [r - minR, c - minC]);
}

export function getPatchBoundingBox(
  cells: readonly (readonly [number, number])[]
): { rows: number; cols: number } {
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}

export function canPlaceCellsOnQuilt(
  grid: PatchworkGrid,
  cells: readonly (readonly [number, number])[],
  anchorRow: number,
  anchorCol: number
): boolean {
  for (const [dr, dc] of cells) {
    const r = anchorRow + dr;
    const c = anchorCol + dc;
    if (
      r < 0 ||
      r >= PATCHWORK_BOARD_SIZE ||
      c < 0 ||
      c >= PATCHWORK_BOARD_SIZE
    ) {
      return false;
    }
    if (grid[r][c] !== null) {
      return false;
    }
  }
  return true;
}

function sewCellsOntoGrid(
  grid: PatchworkGrid,
  cells: readonly (readonly [number, number])[],
  anchorRow: number,
  anchorCol: number,
  patchId: string,
  fabric: PatchworkFabricId,
  incomeButtons: number
): [number, number][] {
  const absCells: [number, number][] = cells.map(([dr, dc]) => [
    anchorRow + dr,
    anchorCol + dc,
  ]);
  const cellSet = new Set(absCells.map(([r, c]) => `${r},${c}`));

  absCells.forEach(([r, c], idx) => {
    let edges = 0;
    if (cellSet.has(`${r - 1},${c}`)) edges |= 1; // top
    if (cellSet.has(`${r},${c + 1}`)) edges |= 2; // right
    if (cellSet.has(`${r + 1},${c}`)) edges |= 4; // bottom
    if (cellSet.has(`${r},${c - 1}`)) edges |= 8; // left

    grid[r][c] = {
      patchId,
      fabric,
      edges,
      hasButton: idx < incomeButtons,
    };
  });

  return absCells;
}

export function countEmptyQuiltCells(grid: PatchworkGrid): number {
  let empty = 0;
  for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
    for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
      if (grid[r][c] === null) empty++;
    }
  }
  return empty;
}

const sevenBySevenMaskScratch = new Uint8Array(
  PATCHWORK_BOARD_SIZE * PATCHWORK_BOARD_SIZE
);

/**
 * Checks whether placing `extraCells` on `grid` completes any 7x7 filled square,
 * without cloning the 9x9 quilt grid.
 */
export function hasSevenBySevenWithOverlay(
  grid: PatchworkGrid,
  extraCells: readonly (readonly [number, number])[]
): boolean {
  for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
    const rowOff = r * PATCHWORK_BOARD_SIZE;
    for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
      sevenBySevenMaskScratch[rowOff + c] = grid[r][c] !== null ? 1 : 0;
    }
  }
  for (const [er, ec] of extraCells) {
    if (
      er >= 0 &&
      er < PATCHWORK_BOARD_SIZE &&
      ec >= 0 &&
      ec < PATCHWORK_BOARD_SIZE
    ) {
      sevenBySevenMaskScratch[er * PATCHWORK_BOARD_SIZE + ec] = 1;
    }
  }
  for (let r0 = 0; r0 <= PATCHWORK_BOARD_SIZE - 7; r0++) {
    for (let c0 = 0; c0 <= PATCHWORK_BOARD_SIZE - 7; c0++) {
      let full = true;
      for (let r = r0; r < r0 + 7 && full; r++) {
        const rowOff = r * PATCHWORK_BOARD_SIZE;
        for (let c = c0; c < c0 + 7; c++) {
          if (sevenBySevenMaskScratch[rowOff + c] === 0) {
            full = false;
            break;
          }
        }
      }
      if (full) return true;
    }
  }
  return false;
}

export function hasSevenBySevenSquare(grid: PatchworkGrid): boolean {
  return hasSevenBySevenWithOverlay(grid, []);
}

export function computePatchworkScore(
  seat: Pick<PatchworkSeatState, "buttons" | "hasSevenBySevenBonus" | "grid">
): number {
  const empty = countEmptyQuiltCells(seat.grid);
  return (
    seat.buttons +
    (seat.hasSevenBySevenBonus ? PATCHWORK_SEVEN_BY_SEVEN_BONUS : 0) -
    empty * 2
  );
}

export function getBuyablePatchIds(
  ring: readonly string[],
  neutralIndex: number
): string[] {
  if (ring.length === 0) return [];
  const count = Math.min(3, ring.length);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(ring[(neutralIndex + i) % ring.length]);
  }
  return out;
}

export interface PatchOrientation {
  rotation: 0 | 1 | 2 | 3;
  flipped: boolean;
  cells: [number, number][];
  rows: number;
  cols: number;
}

const PATCH_ORIENTATION_CACHE = new Map<string, readonly PatchOrientation[]>();

function computeUniqueOrientations(
  cells: readonly (readonly [number, number])[]
): readonly PatchOrientation[] {
  const seen = new Set<string>();
  const out: PatchOrientation[] = [];

  for (const flipped of [false, true]) {
    for (const rotation of [0, 1, 2, 3] as const) {
      const transformed = transformPatchCells(cells, rotation, flipped);
      const bb = getPatchBoundingBox(transformed);
      const key = [...transformed]
        .sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]))
        .map(([r, c]) => `${r}:${c}`)
        .join("|");
      if (!seen.has(key)) {
        seen.add(key);
        out.push({
          rotation,
          flipped,
          cells: transformed,
          rows: bb.rows,
          cols: bb.cols,
        });
      }
    }
  }
  return out;
}

export function getUniquePatchOrientations(
  patch: Pick<PatchworkPatchDef, "id" | "cells">
): readonly PatchOrientation[] {
  let cached = PATCH_ORIENTATION_CACHE.get(patch.id);
  if (!cached) {
    cached = computeUniqueOrientations(patch.cells);
    PATCH_ORIENTATION_CACHE.set(patch.id, cached);
  }
  return cached;
}

export function canFitPatchAnywhere(
  grid: PatchworkGrid,
  patch: PatchworkPatchDef
): boolean {
  const orientations = getUniquePatchOrientations(patch);
  for (const ori of orientations) {
    for (let r = 0; r <= PATCHWORK_BOARD_SIZE - ori.rows; r++) {
      for (let c = 0; c <= PATCHWORK_BOARD_SIZE - ori.cols; c++) {
        if (canPlaceCellsOnQuilt(grid, ori.cells, r, c)) {
          return true;
        }
      }
    }
  }
  return false;
}

function shuffleArray<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function cloneState(state: PatchworkMatchState): PatchworkMatchState {
  return {
    ...state,
    ring: [...state.ring],
    fixedRing: state.fixedRing ? [...state.fixedRing] : [...state.ring],
    remainingLeathers: [...state.remainingLeathers],
    seats: [
      { ...state.seats[0], grid: cloneQuiltGrid(state.seats[0].grid) },
      { ...state.seats[1], grid: cloneQuiltGrid(state.seats[1].grid) },
    ],
    winnerSeatNos: [...state.winnerSeatNos],
    lastEffect: state.lastEffect ? { ...state.lastEffect } : null,
  };
}

function determineNextActiveSeat(state: PatchworkMatchState): number {
  const [s0, s1] = state.seats;
  if (s0.timePos < s1.timePos) return s0.seatNo;
  if (s1.timePos < s0.timePos) return s1.seatNo;
  return state.topSeatNo;
}

function resolveTurnProgression(
  next: PatchworkMatchState,
  nowMs: number
): CartridgeTransitionResult<PatchworkMatchState> {
  // Check if active player must place claimed 1x1 leather patches first
  const activeSeat = next.seats.find((s) => s.seatNo === next.activeSeatNo)!;
  while (
    next.pendingLeatherCount > 0 &&
    countEmptyQuiltCells(activeSeat.grid) === 0
  ) {
    // Quilt is already 100% full; discard extra leather patch cleanly
    next.pendingLeatherCount--;
  }

  if (next.pendingLeatherCount > 0) {
    next.step = "PlaceLeatherStep";
    const deadline = nowMs + next.config.timers.leatherSeconds * 1000;
    next.phaseDeadlineMs = deadline;
    return { state: next, events: [], phaseDeadlineMs: deadline };
  }

  // Check end-of-game condition: BOTH players reached space 53
  if (
    next.seats[0].timePos >= PATCHWORK_TRACK_LAST &&
    next.seats[1].timePos >= PATCHWORK_TRACK_LAST
  ) {
    next.step = "Finished";
    next.phaseDeadlineMs = null;

    const score0 = computePatchworkScore(next.seats[0]);
    const score1 = computePatchworkScore(next.seats[1]);

    if (score0 > score1) {
      next.winnerSeatNos = [next.seats[0].seatNo];
      next.winReasonVi = `${next.seats[0].displayName} thắng với ${score0} điểm (so với ${score1} điểm)!`;
    } else if (score1 > score0) {
      next.winnerSeatNos = [next.seats[1].seatNo];
      next.winReasonVi = `${next.seats[1].displayName} thắng với ${score1} điểm (so với ${score0} điểm)!`;
    } else {
      // Official tie-breaker: player who reached space 53 first wins
      const firstSeat =
        next.seats.find((s) => s.seatNo === next.firstFinisherSeatNo) ??
        next.seats[0];
      next.winnerSeatNos = [firstSeat.seatNo];
      next.winReasonVi = `Hòa ${score0} điểm — ${firstSeat.displayName} thắng nhờ về đích 53 trước!`;
    }

    return { state: next, events: [], phaseDeadlineMs: null };
  }

  // Otherwise hand turn to whoever is farthest behind (or on top if tied)
  next.activeSeatNo = determineNextActiveSeat(next);
  next.step = "ChooseActionStep";
  next.turnNumber += 1;
  const deadline = nowMs + next.config.timers.turnSeconds * 1000;
  next.phaseDeadlineMs = deadline;
  return { state: next, events: [], phaseDeadlineMs: deadline };
}

function advanceSeatOnTrack(
  next: PatchworkMatchState,
  seat: PatchworkSeatState,
  opponent: PatchworkSeatState,
  targetPosRaw: number
): {
  fromPos: number;
  toPos: number;
  incomeGained: number;
  leathersClaimed: number;
} {
  const fromPos = seat.timePos;
  const toPos = Math.min(PATCHWORK_TRACK_LAST, Math.max(fromPos, targetPosRaw));
  seat.timePos = toPos;

  // Track first finisher at 53 for tie-breaker
  if (toPos >= PATCHWORK_TRACK_LAST && next.firstFinisherSeatNo === null) {
    next.firstFinisherSeatNo = seat.seatNo;
  }

  // Official stack rule: arriving onto the same space as opponent puts you ON TOP
  if (toPos === opponent.timePos) {
    next.topSeatNo = seat.seatNo;
  }

  // Resolve all crossed Button Income markers
  let incomeTriggeredCount = 0;
  for (const m of PATCHWORK_BUTTON_MARKERS) {
    if (fromPos < m && toPos >= m) {
      incomeTriggeredCount++;
    }
  }
  const incomeGained = incomeTriggeredCount * seat.income;
  seat.buttons += incomeGained;

  // Claim any unclaimed 1x1 Special Leather Patches crossed
  let leathersClaimed = 0;
  const keptLeathers: number[] = [];
  for (const lm of next.remainingLeathers) {
    if (fromPos < lm && toPos >= lm) {
      leathersClaimed++;
    } else {
      keptLeathers.push(lm);
    }
  }
  next.remainingLeathers = keptLeathers;
  next.pendingLeatherCount += leathersClaimed;

  return { fromPos, toPos, incomeGained, leathersClaimed };
}

/**
 * Evaluates compactness & hole creation of a candidate quilt placement for Bot AI.
 */
function scoreQuiltPlacementHeuristic(
  grid: PatchworkGrid,
  placedCells: readonly [number, number][]
): number {
  let touchScore = 0;
  let isolatedHoles = 0;

  // Reward touching borders & existing sewn cells (tight quilting)
  const placedSet = new Set(placedCells.map(([r, c]) => `${r},${c}`));
  for (const [r, c] of placedCells) {
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (
        nr < 0 ||
        nr >= PATCHWORK_BOARD_SIZE ||
        nc < 0 ||
        nc >= PATCHWORK_BOARD_SIZE
      ) {
        touchScore += 0.9;
      } else if (grid[nr][nc] !== null && !placedSet.has(`${nr},${nc}`)) {
        touchScore += 1.25;
      }
    }
  }

  // Penalize creating isolated 1x1 empty holes adjacent to the newly placed patch
  const checkedEmpty = new Set<string>();
  for (const [r, c] of placedCells) {
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (
        nr < 0 ||
        nr >= PATCHWORK_BOARD_SIZE ||
        nc < 0 ||
        nc >= PATCHWORK_BOARD_SIZE
      ) {
        continue;
      }
      const key = `${nr},${nc}`;
      if (grid[nr][nc] !== null || checkedEmpty.has(key)) continue;
      checkedEmpty.add(key);

      let blockedSides = 0;
      for (const [er, ec] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const) {
        const rr = nr + er;
        const cc = nc + ec;
        if (
          rr < 0 ||
          rr >= PATCHWORK_BOARD_SIZE ||
          cc < 0 ||
          cc >= PATCHWORK_BOARD_SIZE ||
          grid[rr][cc] !== null
        ) {
          blockedSides++;
        }
      }
      if (blockedSides === 4) {
        isolatedHoles += 1;
      }
    }
  }

  // Slight preference for packing toward top-left to build a clean 7x7 block
  let cornerBias = 0;
  for (const [r, c] of placedCells) {
    if (r < 7 && c < 7) cornerBias += 0.12;
  }

  return touchScore * 0.45 + cornerBias - isolatedHoles * 2.6;
}

function chooseBestLeatherSpot(
  grid: PatchworkGrid,
  sevenBySevenAvailable: boolean
): { row: number; col: number } | null {
  let best: { row: number; col: number; score: number } | null = null;

  for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
    for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
      if (grid[r][c] !== null) continue;
      let neighbors = 0;
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const) {
        const nr = r + dr;
        const nc = c + dc;
        if (
          nr < 0 ||
          nr >= PATCHWORK_BOARD_SIZE ||
          nc < 0 ||
          nc >= PATCHWORK_BOARD_SIZE ||
          grid[nr][nc] !== null
        ) {
          neighbors++;
        }
      }
      // Filling a 4-walled isolated 1x1 pocket is gold!
      let score = neighbors === 4 ? 20 : neighbors * 2.5;
      if (r < 7 && c < 7) score += 0.6;

      if (
        sevenBySevenAvailable &&
        hasSevenBySevenWithOverlay(grid, [[r, c]])
      ) {
        score += 35;
      }

      if (!best || score > best.score) {
        best = { row: r, col: c, score };
      }
    }
  }

  return best ? { row: best.row, col: best.col } : null;
}

function chooseBestBotCommand(
  state: PatchworkMatchState
): PatchworkCommand | null {
  const seat = state.seats.find((s) => s.seatNo === state.activeSeatNo);
  const opp = state.seats.find((s) => s.seatNo !== state.activeSeatNo);
  if (!seat || !opp) return null;

  if (state.step === "PlaceLeatherStep") {
    const spot = chooseBestLeatherSpot(seat.grid, state.sevenBySevenAvailable);
    return spot ? { type: "PLACE_LEATHER", row: spot.row, col: spot.col } : null;
  }

  if (state.step !== "ChooseActionStep") return null;

  // Evaluate ADVANCE baseline EV
  const advTarget = Math.min(PATCHWORK_TRACK_LAST, opp.timePos + 1);
  const advSteps = Math.max(0, advTarget - seat.timePos);
  let advIncomeMult = 0;
  for (const m of PATCHWORK_BUTTON_MARKERS) {
    if (seat.timePos < m && advTarget >= m) advIncomeMult++;
  }
  let advLeathers = 0;
  for (const lm of state.remainingLeathers) {
    if (seat.timePos < lm && advTarget >= lm) advLeathers++;
  }
  const advanceEv =
    advSteps * 0.95 +
    advIncomeMult * seat.income * 0.55 +
    advLeathers * 3.8 -
    (advSteps > 7 ? 1.5 : 0);

  let bestCmd: PatchworkCommand = { type: "ADVANCE" };
  let bestEv = advanceEv;

  const buyable = getBuyablePatchIds(state.ring, state.neutralIndex);
  for (let offset = 0; offset < buyable.length; offset++) {
    const patch = PATCHWORK_PATCH_MAP[buyable[offset]];
    if (!patch || seat.buttons < patch.cost) continue;

    const nextPos = Math.min(PATCHWORK_TRACK_LAST, seat.timePos + patch.time);
    let remainingIncomesAfter = 0;
    for (const m of PATCHWORK_BUTTON_MARKERS) {
      if (nextPos < m) remainingIncomesAfter++;
    }
    let crossedIncomes = 0;
    for (const m of PATCHWORK_BUTTON_MARKERS) {
      if (seat.timePos < m && nextPos >= m) crossedIncomes++;
    }
    let crossedLeathers = 0;
    for (const lm of state.remainingLeathers) {
      if (seat.timePos < lm && nextPos >= lm) crossedLeathers++;
    }

    const extraTurnBonus = nextPos <= opp.timePos ? 1.6 : 0;
    const basePatchEv =
      patch.cells.length * 2.15 +
      patch.income * (remainingIncomesAfter + crossedIncomes) * 0.92 -
      patch.cost * 1.0 -
      patch.time * 0.52 +
      crossedLeathers * 3.8 +
      extraTurnBonus;

    // Search best placement on 9x9 quilt across all unique cached orientations
    const orientations = getUniquePatchOrientations(patch);
    for (const ori of orientations) {
      for (let r = 0; r <= PATCHWORK_BOARD_SIZE - ori.rows; r++) {
        for (let c = 0; c <= PATCHWORK_BOARD_SIZE - ori.cols; c++) {
          if (!canPlaceCellsOnQuilt(seat.grid, ori.cells, r, c)) continue;

          const placedAbs: [number, number][] = ori.cells.map(([dr, dc]) => [
            r + dr,
            c + dc,
          ]);
          let geomScore = scoreQuiltPlacementHeuristic(seat.grid, placedAbs);

          if (
            state.sevenBySevenAvailable &&
            !seat.hasSevenBySevenBonus &&
            hasSevenBySevenWithOverlay(seat.grid, placedAbs)
          ) {
            geomScore += 11;
          }

          const totalEv = basePatchEv + geomScore;
          if (totalEv > bestEv) {
            bestEv = totalEv;
            bestCmd = {
              type: "BUY_PATCH",
              ringOffset: offset as 0 | 1 | 2,
              row: r,
              col: c,
              rotation: ori.rotation,
              flipped: ori.flipped,
            };
          }
        }
      }
    }
  }

  return bestCmd;
}

export const patchworkCartridge: GameCartridge<
  PatchworkConfig,
  PatchworkMatchState,
  PatchworkCommand,
  PatchworkPlayerView
> = {
  cartridgeId: "patchwork",
  title: "Patchwork",
  subtitle: "Khâu chăn ghép mảnh 1v1 • Quản lý nút áo & thời gian",
  description:
    "Tuyệt phẩm đấu trí 2 người của Uwe Rosenberg: mua 33 mảnh vải polyomino, cân bằng giữa chi phí nút áo và thời gian để khâu kín tấm chăn 9×9 đẹp nhất và giành thưởng 7×7!",
  minSeats: 2,
  maxSeats: 2,
  available: true,

  defaultConfig() {
    return {
      theme: "classic" as PatchworkThemeId,
      timers: {
        turnSeconds: 75,
        leatherSeconds: 30,
      },
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount !== 2) {
      return { valid: false, error: "Patchwork yêu cầu đúng 2 người chơi." };
    }
    const theme = config?.theme ?? "classic";
    if (theme !== "classic" && theme !== "americana" && theme !== "halloween") {
      return { valid: false, error: "Giao diện bàn chơi không hợp lệ." };
    }
    const turnSec = config?.timers?.turnSeconds ?? 75;
    if (turnSec < 20 || turnSec > 300) {
      return {
        valid: false,
        error: "Thời gian mỗi lượt phải từ 20 đến 300 giây.",
      };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng = Math.random }) {
    if (seats.length !== 2) {
      throw new Error("Patchwork yêu cầu đúng 2 người chơi.");
    }

    // Shuffle all 32 patches except p00 (1x2), then put p00 at the end of the ring
    // so Neutral Token at index 0 sits immediately clockwise after p00 (official rule!)
    const otherIds = PATCHWORK_PATCH_DEFS.filter((p) => p.id !== "p00").map(
      (p) => p.id
    );
    const ring = [...shuffleArray(otherIds, rng), "p00"];

    const starterIdx = rng() < 0.5 ? 0 : 1;
    const starterSeatNo = seats[starterIdx].seatNo;

    const seatStates: [PatchworkSeatState, PatchworkSeatState] = [
      {
        seatNo: seats[0].seatNo,
        actorId: seats[0].actorId,
        displayName: seats[0].displayName,
        avatarSeed: seats[0].avatarSeed,
        colorIndex: 0,
        buttons: PATCHWORK_STARTING_BUTTONS,
        income: 0,
        timePos: 0,
        grid: createEmptyQuiltGrid(),
        placedPatchCount: 0,
        hasSevenBySevenBonus: false,
      },
      {
        seatNo: seats[1].seatNo,
        actorId: seats[1].actorId,
        displayName: seats[1].displayName,
        avatarSeed: seats[1].avatarSeed,
        colorIndex: 1,
        buttons: PATCHWORK_STARTING_BUTTONS,
        income: 0,
        timePos: 0,
        grid: createEmptyQuiltGrid(),
        placedPatchCount: 0,
        hasSevenBySevenBonus: false,
      },
    ];

    const deadline = nowMs + config.timers.turnSeconds * 1000;
    const state: PatchworkMatchState = {
      config,
      turnNumber: 1,
      step: "ChooseActionStep",
      activeSeatNo: starterSeatNo,
      topSeatNo: starterSeatNo,
      firstFinisherSeatNo: null,
      phaseDeadlineMs: deadline,
      ring,
      neutralIndex: 0,
      fixedRing: [...ring],
      neutralSlot: ring.length,
      remainingLeathers: [...PATCHWORK_LEATHER_MARKERS],
      pendingLeatherCount: 0,
      sevenBySevenAvailable: true,
      seats: seatStates,
      lastEffect: null,
      winnerSeatNos: [],
      winReasonVi: null,
    };

    return {
      state,
      events: [] as MatchEventRecord[],
      phaseDeadlineMs: deadline,
    };
  },

  reduce({ state, command, actorSeatNo, nowMs }) {
    if (state.step === "Finished") {
      throw new Error("Ván Patchwork đã kết thúc.");
    }
    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const next = cloneState(state);
    const seat = next.seats.find((s) => s.seatNo === actorSeatNo)!;
    const opponent = next.seats.find((s) => s.seatNo !== actorSeatNo)!;
    const nextSeq = (state.lastEffect?.seq ?? 0) + 1;

    if (command.type === "PLACE_LEATHER") {
      if (state.step !== "PlaceLeatherStep" || next.pendingLeatherCount <= 0) {
        throw new Error("Hiện không có miếng da 1×1 cần đặt.");
      }
      const { row, col } = command;
      if (!canPlaceCellsOnQuilt(seat.grid, [[0, 0]], row, col)) {
        throw new Error("Ô đã chọn không hợp lệ hoặc đã có vải.");
      }

      const placedCells = sewCellsOntoGrid(
        seat.grid,
        [[0, 0]],
        row,
        col,
        `leather-${nextSeq}`,
        "leather",
        0
      );
      seat.placedPatchCount += 1;
      next.pendingLeatherCount -= 1;

      let sevenBySevenEarned = false;
      if (
        next.sevenBySevenAvailable &&
        !seat.hasSevenBySevenBonus &&
        hasSevenBySevenSquare(seat.grid)
      ) {
        seat.hasSevenBySevenBonus = true;
        next.sevenBySevenAvailable = false;
        sevenBySevenEarned = true;
      }

      next.lastEffect = {
        seq: nextSeq,
        kind: "PLACE_LEATHER",
        actorSeatNo,
        patchId: "leather",
        fabric: "leather",
        cells: placedCells,
        fromPos: seat.timePos,
        toPos: seat.timePos,
        buttonsGained: 0,
        buttonsSpent: 0,
        incomeTriggered: 0,
        leatherClaimed: 0,
        sevenBySevenEarned,
        messageVi: sevenBySevenEarned
          ? `${seat.displayName} đặt miếng da 1×1 và giành thưởng 7×7 (+7 điểm)!`
          : `${seat.displayName} đã khâu miếng da 1×1 vào chăn!`,
      };

      return resolveTurnProgression(next, nowMs);
    }

    if (state.step !== "ChooseActionStep") {
      throw new Error("Hãy đặt xong miếng da 1×1 trước khi thực hiện hành động khác.");
    }

    if (command.type === "ADVANCE") {
      const targetPos = Math.min(PATCHWORK_TRACK_LAST, opponent.timePos + 1);
      const stepsMoved = Math.max(0, targetPos - seat.timePos);
      seat.buttons += stepsMoved;

      const { fromPos, toPos, incomeGained, leathersClaimed } =
        advanceSeatOnTrack(next, seat, opponent, targetPos);

      const totalGained = stepsMoved + incomeGained;
      next.lastEffect = {
        seq: nextSeq,
        kind: "ADVANCE",
        actorSeatNo,
        fromPos,
        toPos,
        buttonsGained: totalGained,
        buttonsSpent: 0,
        incomeTriggered: incomeGained,
        leatherClaimed: leathersClaimed,
        sevenBySevenEarned: false,
        messageVi:
          incomeGained > 0
            ? `${seat.displayName} tiến ${stepsMoved} ô (+${stepsMoved} nút) và thu hoạch +${incomeGained} nút!`
            : `${seat.displayName} tiến ${stepsMoved} ô và nhận +${stepsMoved} nút áo.`,
      };

      return resolveTurnProgression(next, nowMs);
    }

    if (command.type === "BUY_PATCH") {
      const { ringOffset, row, col, rotation, flipped } = command;
      if (ringOffset !== 0 && ringOffset !== 1 && ringOffset !== 2) {
        throw new Error("Chỉ được chọn 1 trong 3 mảnh vải trước quân gỗ.");
      }
      if (ringOffset >= next.ring.length) {
        throw new Error("Không còn mảnh vải ở vị trí này.");
      }

      const targetIdx = (next.neutralIndex + ringOffset) % next.ring.length;
      const patchId = next.ring[targetIdx];
      const patch = PATCHWORK_PATCH_MAP[patchId];
      if (!patch) {
        throw new Error("Mảnh vải không tồn tại.");
      }
      if (seat.buttons < patch.cost) {
        throw new Error(
          `Không đủ nút áo (cần ${patch.cost}, đang có ${seat.buttons}).`
        );
      }

      const transformed = transformPatchCells(patch.cells, rotation, flipped);
      if (!canPlaceCellsOnQuilt(seat.grid, transformed, row, col)) {
        throw new Error("Vị trí đặt mảnh vải bị trùng hoặc vượt ra ngoài khung 9×9.");
      }

      // Pay button cost, sew patch, update ring & Neutral Token
      seat.buttons -= patch.cost;
      seat.income += patch.income;
      seat.placedPatchCount += 1;

      const placedCells = sewCellsOntoGrid(
        seat.grid,
        transformed,
        row,
        col,
        patch.id,
        patch.fabric,
        patch.income
      );

      next.ring.splice(targetIdx, 1);
      next.neutralIndex =
        next.ring.length > 0 ? targetIdx % next.ring.length : 0;

      const fixedIdx = next.fixedRing.indexOf(patchId);
      if (fixedIdx >= 0) {
        next.fixedRing[fixedIdx] = null;
        next.neutralSlot = fixedIdx;
      }

      // Check 7x7 bonus tile
      let sevenBySevenEarned = false;
      if (
        next.sevenBySevenAvailable &&
        !seat.hasSevenBySevenBonus &&
        hasSevenBySevenSquare(seat.grid)
      ) {
        seat.hasSevenBySevenBonus = true;
        next.sevenBySevenAvailable = false;
        sevenBySevenEarned = true;
      }

      // Advance time token by patch.time
      const { fromPos, toPos, incomeGained, leathersClaimed } =
        advanceSeatOnTrack(next, seat, opponent, seat.timePos + patch.time);

      next.lastEffect = {
        seq: nextSeq,
        kind: "BUY_PATCH",
        actorSeatNo,
        patchId: patch.id,
        fabric: patch.fabric,
        cells: placedCells,
        fromPos,
        toPos,
        buttonsGained: incomeGained,
        buttonsSpent: patch.cost,
        incomeTriggered: incomeGained,
        leatherClaimed: leathersClaimed,
        sevenBySevenEarned,
        messageVi: sevenBySevenEarned
          ? `${seat.displayName} khâu ${patch.nameVi} và HOÀN THÀNH 7×7 (+7 điểm)!`
          : incomeGained > 0
            ? `${seat.displayName} khâu ${patch.nameVi} (-${patch.cost} nút) và thu hoạch +${incomeGained} nút!`
            : `${seat.displayName} khâu ${patch.nameVi} (-${patch.cost} nút, +${patch.time} thời gian).`,
      };

      return resolveTurnProgression(next, nowMs);
    }

    throw new Error("Lệnh Patchwork không hợp lệ.");
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.step === "Finished") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    if (state.step === "PlaceLeatherStep") {
      const seat = state.seats.find((s) => s.seatNo === state.activeSeatNo)!;
      const spot = chooseBestLeatherSpot(seat.grid, state.sevenBySevenAvailable);
      if (spot) {
        return patchworkCartridge.reduce({
          state,
          command: { type: "PLACE_LEATHER", row: spot.row, col: spot.col },
          actorSeatNo: state.activeSeatNo,
          nowMs,
        });
      }
      const next = cloneState(state);
      next.pendingLeatherCount = 0;
      return resolveTurnProgression(next, nowMs);
    }

    return patchworkCartridge.reduce({
      state,
      command: { type: "ADVANCE" },
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    if (current.state.step === "Finished") return current;
    if (!botSeatNos.includes(current.state.activeSeatNo)) return current;

    let res = current;
    let safety = 0;
    while (
      res.state.step !== "Finished" &&
      botSeatNos.includes(res.state.activeSeatNo) &&
      safety < 8
    ) {
      safety++;
      const cmd = chooseBestBotCommand(res.state);
      if (!cmd) break;
      res = patchworkCartridge.reduce({
        state: res.state,
        command: cmd,
        actorSeatNo: res.state.activeSeatNo,
        nowMs,
      });
    }
    return res;
  },

  projectView({ state, viewerSeatNo }) {
    const projectedSeats = state.seats.map((s) => ({
      seatNo: s.seatNo,
      actorId: s.actorId,
      displayName: s.displayName,
      avatarSeed: s.avatarSeed,
      colorIndex: s.colorIndex,
      buttons: s.buttons,
      income: s.income,
      timePos: s.timePos,
      grid: s.grid,
      placedPatchCount: s.placedPatchCount,
      emptyCells: countEmptyQuiltCells(s.grid),
      hasSevenBySevenBonus: s.hasSevenBySevenBonus,
      projectedScore: computePatchworkScore(s),
    })) as [PatchworkProjectedSeat, PatchworkProjectedSeat];

    return {
      cartridgeId: "patchwork",
      turnNumber: state.turnNumber,
      step: state.step,
      activeSeatNo: state.activeSeatNo,
      topSeatNo: state.topSeatNo,
      firstFinisherSeatNo: state.firstFinisherSeatNo,
      phaseDeadlineMs: state.phaseDeadlineMs,
      viewerSeatNo,
      ring: state.ring,
      neutralIndex: state.neutralIndex,
      fixedRing: state.fixedRing ?? [...state.ring],
      neutralSlot: state.neutralSlot ?? state.ring.length,
      buyablePatchIds: getBuyablePatchIds(state.ring, state.neutralIndex),
      remainingLeathers: state.remainingLeathers,
      pendingLeatherCount: state.pendingLeatherCount,
      sevenBySevenAvailable: state.sevenBySevenAvailable,
      seats: projectedSeats,
      lastEffect: state.lastEffect,
      winnerSeatNos: state.winnerSeatNos,
      winReasonVi: state.winReasonVi,
      config: state.config,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "public",
        label: "Kênh Chung",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state) {
    return state.step === "Finished";
  },

  getWinningFaction(state) {
    if (state.step !== "Finished" || state.winnerSeatNos.length === 0) {
      return null;
    }
    const winner = state.seats.find((s) => s.seatNo === state.winnerSeatNos[0]);
    return winner ? winner.displayName : null;
  },
};
