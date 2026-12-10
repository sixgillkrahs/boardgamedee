import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import {
  getRotatedEdges,
  HG_MENHIR_TILES,
  HG_REGULAR_TILES,
  HG_START_TILE,
  HG_TILE_MAP,
  rotateAnchor,
  rotateCorner,
  rotateEdge,
  type HgBonusEffect,
  type HgDeckCard,
  type HgFeatureKind,
  type HgTileTemplate,
} from "./tiles";

export * from "./tiles";

/** Exact 5 colors matching /sprites/carcassonne-hg-meeples.png (cols 0..4) */
export type CarcassonneHgColor = "blue" | "green" | "indigo" | "red" | "yellow";

export const HG_COLORS: CarcassonneHgColor[] = [
  "blue",
  "red",
  "yellow",
  "green",
  "indigo",
];

export const HG_COLOR_META: Record<
  CarcassonneHgColor,
  { nameVi: string; fill: string; stroke: string; light: string }
> = {
  blue: {
    nameVi: "Xanh dương",
    fill: "#1d8fe3",
    stroke: "#bae6fd",
    light: "#60a5fa",
  },
  green: {
    nameVi: "Xanh lá",
    fill: "#4ca334",
    stroke: "#bbf7d0",
    light: "#86efac",
  },
  indigo: {
    nameVi: "Chàm cổ",
    fill: "#312b74",
    stroke: "#c7d2fe",
    light: "#818cf8",
  },
  red: {
    nameVi: "Đỏ",
    fill: "#d31820",
    stroke: "#fecaca",
    light: "#f87171",
  },
  yellow: {
    nameVi: "Vàng",
    fill: "#eab308",
    stroke: "#fef08a",
    light: "#fde047",
  },
};

export interface CarcassonneHgConfig {
  /** Include the 16 Menhir Bonus Tiles when closing Menhir forests. */
  enableMenhirTiles: boolean;
  /** Enable Fishing Huts (3 huts/player scoring river systems at end-game). */
  enableHuts: boolean;
  /** Enable Hunters lying down in Meadows for wildlife end-game scoring. */
  enableHunters: boolean;
}

export type HgPieceType = "tribe" | "hut";

export interface HgPlacedPiece {
  seatNo: number;
  color: CarcassonneHgColor;
  pieceType: HgPieceType;
  featureId: string;
  featureKind: HgFeatureKind;
}

export interface HgPlacedTile {
  x: number;
  y: number;
  templateCode: string;
  rotation: number; // 0..3 CW
  pieces: HgPlacedPiece[];
}

export interface HgScorePopupRecord {
  id: number;
  x: number;
  y: number;
  seatNo: number;
  color: CarcassonneHgColor;
  points: number;
  labelVi: string;
  kind?: "forest" | "river" | "bonus" | "hut" | "meadow";
  tileCoords?: Array<{ x: number; y: number }>;
}

export interface HgEndGamePieceRef {
  x: number;
  y: number;
  featureId: string;
  seatNo: number;
  color: CarcassonneHgColor;
  pieceType: HgPieceType;
  featureKind: HgFeatureKind;
  anchor: [number, number];
}

export interface HgEndGameScoringStep {
  id: number;
  kind: "hut" | "meadow";
  tileCoords: Array<{ x: number; y: number }>;
  focus: { x: number; y: number };
  pieces: HgEndGamePieceRef[];
  winnerSeatNos: number[];
  points: number;
  titleVi: string;
  detailVi: string;
}

export interface CarcassonneHgSeatState {
  seatNo: number;
  actorId: string;
  displayName: string;
  color: CarcassonneHgColor;
  score: number;
  /** Tribe members in supply (official v2: 6 per player). */
  tribeLeft: number;
  /** Fishing huts in supply (official v2: 3 per player). */
  hutsLeft: number;
  scoreBreakdown: {
    forests: number;
    rivers: number;
    bonuses: number;
    huts: number;
    hunters: number;
  };
}

export type CarcassonneHgStep =
  | "DrawTileStep"
  | "PlaceTileStep"
  | "PlaceMeepleStep"
  | "MatchOver";

export interface CarcassonneHgState {
  config: CarcassonneHgConfig;
  step: CarcassonneHgStep;
  turnNumber: number;
  activeSeatNo: number;
  seats: CarcassonneHgSeatState[];
  board: Record<string, HgPlacedTile>;
  deck: HgDeckCard[];
  menhirDeck: HgDeckCard[];
  currentTile: HgDeckCard | null;
  draftPlacement: { x: number; y: number; rotation: number } | null;
  lastPlacedCoord: { x: number; y: number } | null;
  recentPlacedTile: { x: number; y: number; seatNo: number; seq: number } | null;
  /** Meadow sections covered by Hunting Trap immediate scoring (`x,y:meadowId`). */
  coveredMeadowKeys: string[];
  /** True if the active player must draw/play a bonus Menhir tile next turn! */
  pendingMenhirTurn: boolean;
  /** True if Shaman recall has already been used on this Shaman tile turn. */
  shamanUsedThisTurn: boolean;
  scorePopups: HgScorePopupRecord[];
  endGameScoringSteps: HgEndGameScoringStep[];
  lastActionSummaryVi: string;
  actionSeq: number;
  rngState: number;
}

export type CarcassonneHgCommand =
  | { type: "DRAW_TILE" }
  | { type: "STAGE_TILE"; x: number; y: number; rotation: number }
  | { type: "CLEAR_DRAFT" }
  | { type: "PLACE_TILE"; x: number; y: number; rotation: number }
  | { type: "PLACE_PIECE"; featureId: string; pieceType: HgPieceType }
  | { type: "SHAMAN_RECALL"; x: number; y: number; featureId: string }
  | { type: "SKIP_PIECE" };

export interface HgValidPieceOption {
  featureId: string;
  featureKind: HgFeatureKind;
  pieceType: HgPieceType;
  anchor: [number, number];
  labelVi: string;
}

export interface HgShamanTarget {
  x: number;
  y: number;
  featureId: string;
  featureKind: HgFeatureKind;
  anchor: [number, number];
  labelVi: string;
}

export interface CarcassonneHgPlayerView {
  config: CarcassonneHgConfig;
  step: CarcassonneHgStep;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  seats: CarcassonneHgSeatState[];
  board: Record<string, HgPlacedTile>;
  tilesRemaining: number;
  menhirTilesRemaining: number;
  currentTile: HgDeckCard | null;
  pendingMenhirTurn: boolean;
  shamanActive: boolean;
  draftPlacement: { x: number; y: number; rotation: number } | null;
  lastPlacedCoord: { x: number; y: number } | null;
  recentPlacedTile: { x: number; y: number; seatNo: number; seq: number } | null;
  coveredMeadowKeys: string[];
  validPieceOptions: HgValidPieceOption[];
  shamanTargets: HgShamanTarget[];
  scorePopups: HgScorePopupRecord[];
  endGameScoringSteps: HgEndGameScoringStep[];
  lastActionSummaryVi: string;
  actionSeq: number;
  winnerSeatNos: number[];
}

const DIR_DX = [0, 1, 0, -1]; // N, E, S, W
const DIR_DY = [-1, 0, 1, 0];
const OPP_DIR = [2, 3, 0, 1];
const CORNER_TO_DIR = [0, 0, 1, 1, 2, 2, 3, 3];
const OPP_CORNER = [5, 4, 7, 6, 1, 0, 3, 2];

export function hgCoordKey(x: number, y: number): string {
  return `${x},${y}`;
}

function nextRand(rngState: number): { value: number; nextState: number } {
  const next = (Math.imul(1664525, rngState >>> 0) + 1013904223) >>> 0;
  return { value: next / 0x100000000, nextState: next };
}

function shuffleWithRng<T>(arr: T[], initialSeed: number): { items: T[]; nextSeed: number } {
  const items = [...arr];
  let seed = initialSeed >>> 0;
  for (let i = items.length - 1; i > 0; i--) {
    const r = nextRand(seed);
    seed = r.nextState;
    const j = Math.floor(r.value * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return { items, nextSeed: seed };
}

export function canPlaceHgTileAt(
  board: Record<string, HgPlacedTile>,
  card: HgDeckCard,
  x: number,
  y: number,
  rot: number
): boolean {
  if (board[hgCoordKey(x, y)]) return false;
  const edges = getRotatedEdges(card.templateCode, rot);
  let hasNeighbor = false;
  for (let d = 0; d < 4; d++) {
    const nb = board[hgCoordKey(x + DIR_DX[d], y + DIR_DY[d])];
    if (!nb) continue;
    hasNeighbor = true;
    const nbEdges = getRotatedEdges(nb.templateCode, nb.rotation);
    if (nbEdges[OPP_DIR[d]] !== edges[d]) {
      return false;
    }
  }
  return hasNeighbor;
}

export function getAllValidHgPlacements(
  board: Record<string, HgPlacedTile>,
  card: HgDeckCard
): Array<{ x: number; y: number; rotation: number }> {
  const candidates = new Set<string>();
  for (const tile of Object.values(board)) {
    for (let d = 0; d < 4; d++) {
      const nk = hgCoordKey(tile.x + DIR_DX[d], tile.y + DIR_DY[d]);
      if (!board[nk]) candidates.add(nk);
    }
  }
  const results: Array<{ x: number; y: number; rotation: number }> = [];
  for (const k of candidates) {
    const [xs, ys] = k.split(",");
    const x = Number(xs);
    const y = Number(ys);
    for (let rot = 0; rot < 4; rot++) {
      if (canPlaceHgTileAt(board, card, x, y, rot)) {
        results.push({ x, y, rotation: rot });
      }
    }
  }
  return results;
}

function addPopup(
  state: CarcassonneHgState,
  popup: Omit<HgScorePopupRecord, "id">
): void {
  state.actionSeq += 1;
  state.scorePopups.push({ ...popup, id: state.actionSeq });
  if (state.scorePopups.length > 24) {
    state.scorePopups = state.scorePopups.slice(-24);
  }
}

function getTpl(code: string): HgTileTemplate {
  return HG_TILE_MAP[code];
}

// ============================================================================
// FEATURE GRAPH TRAVERSAL (FORESTS, RIVERS, RIVER SYSTEMS, MEADOWS)
// ============================================================================

interface ForestTrace {
  visitedKeys: Set<string>;
  tileCoords: Set<string>;
  openEdges: number;
  menhirs: number;
  mushrooms: number;
  pieces: Array<{ x: number; y: number; piece: HgPlacedPiece }>;
}

function traceForest(
  board: Record<string, HgPlacedTile>,
  startX: number,
  startY: number,
  startId: string
): ForestTrace {
  const visitedKeys = new Set<string>();
  const tileCoords = new Set<string>();
  const pieces: Array<{ x: number; y: number; piece: HgPlacedPiece }> = [];
  const countedBonusTiles = new Set<string>();
  let openEdges = 0;
  let menhirs = 0;
  let mushrooms = 0;

  const queue: Array<{ x: number; y: number; id: string }> = [
    { x: startX, y: startY, id: startId },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const fk = `${cur.x},${cur.y}:${cur.id}`;
    if (visitedKeys.has(fk)) continue;
    visitedKeys.add(fk);

    const tile = board[hgCoordKey(cur.x, cur.y)];
    if (!tile) continue;
    const tpl = getTpl(tile.templateCode);
    const fo = tpl.forests.find((f) => f.id === cur.id);
    if (!fo) continue;

    const tk = hgCoordKey(cur.x, cur.y);
    tileCoords.add(tk);
    if (!countedBonusTiles.has(fk)) {
      countedBonusTiles.add(fk);
      menhirs += fo.menhirs;
      mushrooms += fo.mushrooms;
    }

    for (const p of tile.pieces) {
      if (p.featureId === cur.id && p.pieceType === "tribe") {
        pieces.push({ x: cur.x, y: cur.y, piece: p });
      }
    }

    for (const rawEdge of fo.edges) {
      const worldEdge = rotateEdge(rawEdge, tile.rotation);
      const nx = cur.x + DIR_DX[worldEdge];
      const ny = cur.y + DIR_DY[worldEdge];
      const nb = board[hgCoordKey(nx, ny)];
      if (!nb) {
        openEdges += 1;
        continue;
      }
      const nbTpl = getTpl(nb.templateCode);
      const oppWorldEdge = OPP_DIR[worldEdge];
      const nbFo = nbTpl.forests.find((nf) =>
        nf.edges.some((ne) => rotateEdge(ne, nb.rotation) === oppWorldEdge)
      );
      if (nbFo) {
        queue.push({ x: nx, y: ny, id: nbFo.id });
      }
    }
  }

  return { visitedKeys, tileCoords, openEdges, menhirs, mushrooms, pieces };
}

interface RiverSegmentTrace {
  visitedKeys: Set<string>;
  tileCoords: Set<string>;
  openEnds: number;
  riverFish: number;
  lakeFish: number;
  pieces: Array<{ x: number; y: number; piece: HgPlacedPiece }>;
}

function traceRiverSegment(
  board: Record<string, HgPlacedTile>,
  startX: number,
  startY: number,
  startRiverId: string
): RiverSegmentTrace {
  const visitedKeys = new Set<string>();
  const tileCoords = new Set<string>();
  const countedLakes = new Set<string>();
  const pieces: Array<{ x: number; y: number; piece: HgPlacedPiece }> = [];
  let openEnds = 0;
  let riverFish = 0;
  let lakeFish = 0;

  const queue: Array<{ x: number; y: number; id: string }> = [
    { x: startX, y: startY, id: startRiverId },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const rk = `${cur.x},${cur.y}:${cur.id}`;
    if (visitedKeys.has(rk)) continue;
    visitedKeys.add(rk);

    const tile = board[hgCoordKey(cur.x, cur.y)];
    if (!tile) continue;
    const tpl = getTpl(tile.templateCode);
    const rv = tpl.rivers.find((r) => r.id === cur.id);
    if (!rv) continue;

    tileCoords.add(hgCoordKey(cur.x, cur.y));
    riverFish += rv.fish;

    if (rv.lakeId) {
      const lkKey = `${cur.x},${cur.y}:${rv.lakeId}`;
      if (!countedLakes.has(lkKey)) {
        countedLakes.add(lkKey);
        const lake = tpl.lakes.find((l) => l.id === rv.lakeId);
        if (lake) lakeFish += lake.fish;
      }
    }

    for (const p of tile.pieces) {
      if (p.featureId === cur.id && p.pieceType === "tribe") {
        pieces.push({ x: cur.x, y: cur.y, piece: p });
      }
    }

    for (const rawEdge of rv.edges) {
      const worldEdge = rotateEdge(rawEdge, tile.rotation);
      const nx = cur.x + DIR_DX[worldEdge];
      const ny = cur.y + DIR_DY[worldEdge];
      const nb = board[hgCoordKey(nx, ny)];
      if (!nb) {
        openEnds += 1;
        continue;
      }
      const nbTpl = getTpl(nb.templateCode);
      const oppWorldEdge = OPP_DIR[worldEdge];
      const nbRv = nbTpl.rivers.find((nr) =>
        nr.edges.some((ne) => rotateEdge(ne, nb.rotation) === oppWorldEdge)
      );
      if (nbRv) {
        queue.push({ x: nx, y: ny, id: nbRv.id });
      }
    }
  }

  return { visitedKeys, tileCoords, openEnds, riverFish, lakeFish, pieces };
}

interface RiverSystemTrace {
  visitedFeatureKeys: Set<string>;
  tileCoords: Set<string>;
  lakeCount: number;
  totalFish: number;
  hasRaft: boolean;
  huts: Array<{ x: number; y: number; piece: HgPlacedPiece }>;
}

/**
 * Traces an entire connected River System (traversing through Lakes & River edges)
 * for Fishing Hut placement/scoring and Logboat lake counting.
 */
function traceRiverSystem(
  board: Record<string, HgPlacedTile>,
  startX: number,
  startY: number,
  startId: string
): RiverSystemTrace {
  const visitedFeatureKeys = new Set<string>();
  const tileCoords = new Set<string>();
  const countedLakes = new Set<string>();
  const huts: Array<{ x: number; y: number; piece: HgPlacedPiece }> = [];
  let lakeCount = 0;
  let totalFish = 0;
  let hasRaft = false;

  const queue: Array<{ x: number; y: number; id: string }> = [
    { x: startX, y: startY, id: startId },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const key = `${cur.x},${cur.y}:${cur.id}`;
    if (visitedFeatureKeys.has(key)) continue;
    visitedFeatureKeys.add(key);

    const tile = board[hgCoordKey(cur.x, cur.y)];
    if (!tile) continue;
    const tpl = getTpl(tile.templateCode);
    tileCoords.add(hgCoordKey(cur.x, cur.y));
    if (tpl.special === "raft") hasRaft = true;

    for (const p of tile.pieces) {
      if (p.featureId === cur.id && p.pieceType === "hut") {
        huts.push({ x: cur.x, y: cur.y, piece: p });
      }
    }

    const lake = tpl.lakes.find((l) => l.id === cur.id);
    if (lake) {
      if (!countedLakes.has(key)) {
        countedLakes.add(key);
        lakeCount += 1;
        totalFish += lake.fish;
      }
      // Traverse all river segments connected to this lake inside this tile
      for (const rv of tpl.rivers) {
        if (rv.lakeId === lake.id) {
          queue.push({ x: cur.x, y: cur.y, id: rv.id });
        }
      }
      continue;
    }

    const rv = tpl.rivers.find((r) => r.id === cur.id);
    if (!rv) continue;
    totalFish += rv.fish;
    if (rv.lakeId) {
      queue.push({ x: cur.x, y: cur.y, id: rv.lakeId });
    }
    for (const rawEdge of rv.edges) {
      const worldEdge = rotateEdge(rawEdge, tile.rotation);
      const nx = cur.x + DIR_DX[worldEdge];
      const ny = cur.y + DIR_DY[worldEdge];
      const nb = board[hgCoordKey(nx, ny)];
      if (!nb) continue;
      const nbTpl = getTpl(nb.templateCode);
      const oppWorldEdge = OPP_DIR[worldEdge];
      const nbRv = nbTpl.rivers.find((nr) =>
        nr.edges.some((ne) => rotateEdge(ne, nb.rotation) === oppWorldEdge)
      );
      if (nbRv) {
        queue.push({ x: nx, y: ny, id: nbRv.id });
      }
    }
  }

  return {
    visitedFeatureKeys,
    tileCoords,
    lakeCount,
    totalFish,
    hasRaft,
    huts,
  };
}

interface MeadowTrace {
  visitedKeys: Set<string>;
  tileCoords: Set<string>;
  members: Array<{ x: number; y: number; key: string; tpl: HgTileTemplate; meadow: HgTileTemplate["meadows"][number] }>;
  hasWildfire: boolean;
  pitTrapCoords: Array<{ x: number; y: number }>;
  hunters: Array<{ x: number; y: number; piece: HgPlacedPiece }>;
}

function traceMeadow(
  board: Record<string, HgPlacedTile>,
  startX: number,
  startY: number,
  startMeadowId: string
): MeadowTrace {
  const visitedKeys = new Set<string>();
  const tileCoords = new Set<string>();
  const members: MeadowTrace["members"] = [];
  const pitTrapCoords: Array<{ x: number; y: number }> = [];
  const pitTrapSeen = new Set<string>();
  const hunters: Array<{ x: number; y: number; piece: HgPlacedPiece }> = [];
  let hasWildfire = false;

  const queue: Array<{ x: number; y: number; id: string }> = [
    { x: startX, y: startY, id: startMeadowId },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const mk = `${cur.x},${cur.y}:${cur.id}`;
    if (visitedKeys.has(mk)) continue;
    visitedKeys.add(mk);

    const tile = board[hgCoordKey(cur.x, cur.y)];
    if (!tile) continue;
    const tpl = getTpl(tile.templateCode);
    const md = tpl.meadows.find((m) => m.id === cur.id);
    if (!md) continue;

    const tk = hgCoordKey(cur.x, cur.y);
    tileCoords.add(tk);
    members.push({ x: cur.x, y: cur.y, key: mk, tpl, meadow: md });
    if (tpl.special === "wildfire") hasWildfire = true;
    if (tpl.special === "pit_trap" && !pitTrapSeen.has(tk)) {
      pitTrapSeen.add(tk);
      pitTrapCoords.push({ x: cur.x, y: cur.y });
    }

    for (const p of tile.pieces) {
      if (p.featureId === cur.id && p.pieceType === "tribe") {
        hunters.push({ x: cur.x, y: cur.y, piece: p });
      }
    }

    for (const rawCorner of md.fieldCorners) {
      const worldCorner = rotateCorner(rawCorner, tile.rotation);
      const worldDir = CORNER_TO_DIR[worldCorner];
      const nx = cur.x + DIR_DX[worldDir];
      const ny = cur.y + DIR_DY[worldDir];
      const nb = board[hgCoordKey(nx, ny)];
      if (!nb) continue;
      const nbTpl = getTpl(nb.templateCode);
      const oppWorldCorner = OPP_CORNER[worldCorner];
      const nbMd = nbTpl.meadows.find((nm) =>
        nm.fieldCorners.some((nc) => rotateCorner(nc, nb.rotation) === oppWorldCorner)
      );
      if (nbMd) {
        queue.push({ x: nx, y: ny, id: nbMd.id });
      }
    }
  }

  return {
    visitedKeys,
    tileCoords,
    members,
    hasWildfire,
    pitTrapCoords,
    hunters,
  };
}

function getMajorityWinners(
  pieces: Array<{ piece: HgPlacedPiece }>
): number[] {
  if (pieces.length === 0) return [];
  const counts = new Map<number, number>();
  for (const { piece } of pieces) {
    counts.set(piece.seatNo, (counts.get(piece.seatNo) ?? 0) + 1);
  }
  let best = 0;
  for (const c of counts.values()) {
    if (c > best) best = c;
  }
  if (best === 0) return [];
  const winners: number[] = [];
  for (const [seatNo, c] of counts.entries()) {
    if (c === best) winners.push(seatNo);
  }
  return winners;
}

function scoreAnimalsOnMeadow(
  trace: MeadowTrace,
  coveredKeys: Set<string>,
  restrictToCenter?: { x: number; y: number }
): {
  points: number;
  mammoths: number;
  aurochs: number;
  deer: number;
  tigers: number;
  scoredKeys: string[];
} {
  let mammoths = 0;
  let aurochs = 0;
  let regularDeer = 0;
  let pitDeer = 0;
  let tigers = 0;
  let points = 0;
  const scoredKeys: string[] = [];

  for (const m of trace.members) {
    if (coveredKeys.has(m.key)) continue;
    if (restrictToCenter) {
      if (
        Math.abs(m.x - restrictToCenter.x) > 1 ||
        Math.abs(m.y - restrictToCenter.y) > 1
      ) {
        continue;
      }
    }

    const hasPitBonus = trace.pitTrapCoords.some(
      (pt) => Math.abs(m.x - pt.x) <= 1 && Math.abs(m.y - pt.y) <= 1
    );
    const mult = hasPitBonus ? 2 : 1;

    mammoths += m.meadow.mammoth;
    aurochs += m.meadow.aurochs;
    if (hasPitBonus) pitDeer += m.meadow.deer;
    else regularDeer += m.meadow.deer;
    if (!trace.hasWildfire) tigers += m.meadow.tiger;

    points += (m.meadow.mammoth * 3 + m.meadow.aurochs * 2) * mult;
    scoredKeys.push(m.key);
  }

  // Official rule: each active tiger cancels 1 deer; scoring player prioritizes cancelling 1pt regular deer first!
  let remainingTigers = trace.hasWildfire ? 0 : tigers;
  const regUsed = Math.min(regularDeer, remainingTigers);
  remainingTigers -= regUsed;
  const pitUsed = Math.min(pitDeer, remainingTigers);
  points += (regularDeer - regUsed) * 1 + (pitDeer - pitUsed) * 2;

  return {
    points,
    mammoths,
    aurochs,
    deer: regularDeer + pitDeer,
    tigers,
    scoredKeys,
  };
}

// ============================================================================
// VALID PIECE PLACEMENT & SHAMAN TARGETS
// ============================================================================

export function computeValidHgPieceOptions(
  state: CarcassonneHgState,
  seatNo: number
): HgValidPieceOption[] {
  if (state.step !== "PlaceMeepleStep" || !state.lastPlacedCoord) return [];
  const seat = state.seats.find((s) => s.seatNo === seatNo);
  if (!seat) return [];

  const tile =
    state.board[hgCoordKey(state.lastPlacedCoord.x, state.lastPlacedCoord.y)];
  if (!tile) return [];
  const tpl = getTpl(tile.templateCode);
  const opts: HgValidPieceOption[] = [];

  if (seat.tribeLeft > 0) {
    for (const fo of tpl.forests) {
      const tr = traceForest(state.board, tile.x, tile.y, fo.id);
      if (tr.pieces.length === 0) {
        opts.push({
          featureId: fo.id,
          featureKind: "forest",
          pieceType: "tribe",
          anchor: rotateAnchor(fo.anchor, tile.rotation),
          labelVi: "Người Hái Lượm (Rừng)",
        });
      }
    }

    for (const rv of tpl.rivers) {
      const tr = traceRiverSegment(state.board, tile.x, tile.y, rv.id);
      if (tr.pieces.length === 0) {
        opts.push({
          featureId: rv.id,
          featureKind: "river",
          pieceType: "tribe",
          anchor: rotateAnchor(rv.anchor, tile.rotation),
          labelVi: "Ngư Dân (Sông)",
        });
      }
    }

    if (state.config.enableHunters) {
      for (const md of tpl.meadows) {
        const tr = traceMeadow(state.board, tile.x, tile.y, md.id);
        if (tr.hunters.length === 0) {
          opts.push({
            featureId: md.id,
            featureKind: "meadow",
            pieceType: "tribe",
            anchor: rotateAnchor(md.anchor, tile.rotation),
            labelVi: "Thợ Săn (Đồng cỏ • Nằm)",
          });
        }
      }
    }
  }

  if (state.config.enableHuts && seat.hutsLeft > 0) {
    // Allow 1 Hut placement per distinct connected River System on this tile (prefer Lake anchor if present)
    const seenSystems = new Set<string>();
    const hutAnchors: Array<{ id: string; anchor: [number, number] }> = [
      ...tpl.lakes.map((l) => ({ id: l.id, anchor: l.anchor })),
      ...tpl.rivers.map((r) => ({ id: r.id, anchor: r.anchor })),
    ];
    for (const cand of hutAnchors) {
      const sys = traceRiverSystem(state.board, tile.x, tile.y, cand.id);
      const sysKey = Array.from(sys.visitedFeatureKeys).sort().join("|");
      if (seenSystems.has(sysKey)) continue;
      seenSystems.add(sysKey);
      if (sys.huts.length === 0) {
        opts.push({
          featureId: cand.id,
          featureKind: "hut_spot",
          pieceType: "hut",
          anchor: rotateAnchor(cand.anchor, tile.rotation),
          labelVi: "Chòi Đánh Cá (Hệ sông)",
        });
      }
    }
  }

  return opts;
}

export function computeShamanTargets(
  state: CarcassonneHgState,
  seatNo: number
): HgShamanTarget[] {
  if (state.step !== "PlaceMeepleStep" || !state.lastPlacedCoord) return [];
  const lastTile =
    state.board[hgCoordKey(state.lastPlacedCoord.x, state.lastPlacedCoord.y)];
  if (!lastTile) return [];
  const tpl = getTpl(lastTile.templateCode);
  if (tpl.special !== "shaman" || state.shamanUsedThisTurn) return [];

  const targets: HgShamanTarget[] = [];
  for (const tile of Object.values(state.board)) {
    const tTpl = getTpl(tile.templateCode);
    for (const p of tile.pieces) {
      if (p.seatNo !== seatNo || p.pieceType !== "tribe") continue;
      const feat =
        tTpl.forests.find((f) => f.id === p.featureId) ??
        tTpl.rivers.find((r) => r.id === p.featureId) ??
        tTpl.meadows.find((m) => m.id === p.featureId);
      targets.push({
        x: tile.x,
        y: tile.y,
        featureId: p.featureId,
        featureKind: p.featureKind,
        anchor: feat ? rotateAnchor(feat.anchor, tile.rotation) : [0.5, 0.5],
        labelVi:
          p.featureKind === "forest"
            ? "Thu hồi Người Hái Lượm"
            : p.featureKind === "river"
              ? "Thu hồi Ngư Dân"
              : "Thu hồi Thợ Săn",
      });
    }
  }
  return targets;
}

// ============================================================================
// TURN SCORING & END-GAME SCORING
// ============================================================================

function returnPieceToSupply(
  state: CarcassonneHgState,
  seatNo: number,
  pieceType: HgPieceType
): void {
  const seat = state.seats.find((s) => s.seatNo === seatNo);
  if (!seat) return;
  if (pieceType === "hut") seat.hutsLeft = Math.min(3, seat.hutsLeft + 1);
  else seat.tribeLeft = Math.min(6, seat.tribeLeft + 1);
}

function removePieceFromBoard(
  board: Record<string, HgPlacedTile>,
  x: number,
  y: number,
  featureId: string,
  seatNo: number,
  pieceType: HgPieceType
): void {
  const tile = board[hgCoordKey(x, y)];
  if (!tile) return;
  const idx = tile.pieces.findIndex(
    (p) =>
      p.featureId === featureId &&
      p.seatNo === seatNo &&
      p.pieceType === pieceType
  );
  if (idx >= 0) tile.pieces.splice(idx, 1);
}

function scoreCompletedFeaturesOnTile(
  state: CarcassonneHgState,
  x: number,
  y: number,
  activeSeatNo: number,
  events: MatchEventRecord[]
): void {
  const tile = state.board[hgCoordKey(x, y)];
  if (!tile) return;
  const tpl = getTpl(tile.templateCode);
  let closedMenhirForest = false;

  // 1. Check all Forests on this tile
  const scoredForestKeys = new Set<string>();
  for (const fo of tpl.forests) {
    const startKey = `${x},${y}:${fo.id}`;
    if (scoredForestKeys.has(startKey)) continue;
    const tr = traceForest(state.board, x, y, fo.id);
    for (const k of tr.visitedKeys) scoredForestKeys.add(k);

    if (tr.openEdges > 0) continue;

    if (tr.menhirs > 0) closedMenhirForest = true;

    if (tr.pieces.length > 0) {
      const pts = tr.tileCoords.size * 2 + tr.mushrooms * 3;
      const winners = getMajorityWinners(tr.pieces);
      const tileList = Array.from(tr.tileCoords).map((k) => {
        const [tx, ty] = k.split(",");
        return { x: Number(tx), y: Number(ty) };
      });
      for (const wn of winners) {
        const wSeat = state.seats.find((s) => s.seatNo === wn);
        if (wSeat) {
          wSeat.score += pts;
          wSeat.scoreBreakdown.forests += pts;
          addPopup(state, {
            x,
            y,
            seatNo: wn,
            color: wSeat.color,
            points: pts,
            labelVi:
              tr.mushrooms > 0
                ? `+${pts}đ Rừng Nấm (${tr.tileCoords.size} mảnh)`
                : `+${pts}đ Rừng (${tr.tileCoords.size} mảnh)`,
            kind: "forest",
            tileCoords: tileList,
          });
        }
      }
      for (const { x: px, y: py, piece } of tr.pieces) {
        removePieceFromBoard(state.board, px, py, piece.featureId, piece.seatNo, "tribe");
        returnPieceToSupply(state, piece.seatNo, "tribe");
      }
      events.push({
        eventType: "HG_SCORE_FOREST",
        message: `Hoàn thành Rừng (${tr.tileCoords.size} mảnh${tr.mushrooms > 0 ? ", có Nấm +3đ" : ""}): +${pts} điểm.`,
        visibleToSeatNos: "all",
      });
    }
  }

  // Official rule: Any player closing a forest containing >= 1 Menhir earns a bonus Menhir draw
  // (provided it wasn't triggered by placing a Menhir tile itself, and Menhir deck is non-empty).
  if (
    closedMenhirForest &&
    !tpl.isMenhir &&
    state.config.enableMenhirTiles &&
    state.menhirDeck.length > 0
  ) {
    state.pendingMenhirTurn = true;
    events.push({
      eventType: "HG_MENHIR_TRIGGER",
      message: `Đá Dựng phát sáng! Người chơi #${activeSeatNo} được rút thêm 1 mảnh Menhir.`,
      visibleToSeatNos: "all",
    });
  }

  // 2. Check all River Segments on this tile
  const scoredRiverKeys = new Set<string>();
  for (const rv of tpl.rivers) {
    const startKey = `${x},${y}:${rv.id}`;
    if (scoredRiverKeys.has(startKey)) continue;
    const tr = traceRiverSegment(state.board, x, y, rv.id);
    for (const k of tr.visitedKeys) scoredRiverKeys.add(k);

    if (tr.openEnds > 0 || tr.pieces.length === 0) continue;

    const pts = tr.tileCoords.size + tr.riverFish + tr.lakeFish;
    const winners = getMajorityWinners(tr.pieces);
    const tileList = Array.from(tr.tileCoords).map((k) => {
      const [tx, ty] = k.split(",");
      return { x: Number(tx), y: Number(ty) };
    });
    for (const wn of winners) {
      const wSeat = state.seats.find((s) => s.seatNo === wn);
      if (wSeat) {
        wSeat.score += pts;
        wSeat.scoreBreakdown.rivers += pts;
        addPopup(state, {
          x,
          y,
          seatNo: wn,
          color: wSeat.color,
          points: pts,
          labelVi: `+${pts}đ Sông (${tr.riverFish + tr.lakeFish} cá)`,
          kind: "river",
          tileCoords: tileList,
        });
      }
    }
    for (const { x: px, y: py, piece } of tr.pieces) {
      removePieceFromBoard(state.board, px, py, piece.featureId, piece.seatNo, "tribe");
      returnPieceToSupply(state, piece.seatNo, "tribe");
    }
    events.push({
      eventType: "HG_SCORE_RIVER",
      message: `Hoàn thành đoạn Sông (${tr.tileCoords.size} mảnh, ${tr.riverFish + tr.lakeFish} cá): +${pts} điểm.`,
      visibleToSeatNos: "all",
    });
  }
}

function finalizeEndGameScoring(
  state: CarcassonneHgState,
  events: MatchEventRecord[]
): void {
  const steps: HgEndGameScoringStep[] = [];
  let stepSeq = 0;

  // 1. Fishing Huts (Connected River Systems)
  if (state.config.enableHuts) {
    const seenSystems = new Set<string>();
    for (const tile of Object.values(state.board)) {
      const tpl = getTpl(tile.templateCode);
      for (const hutPiece of tile.pieces.filter((p) => p.pieceType === "hut")) {
        const sys = traceRiverSystem(
          state.board,
          tile.x,
          tile.y,
          hutPiece.featureId
        );
        const sysKey = Array.from(sys.visitedFeatureKeys).sort().join("|");
        if (seenSystems.has(sysKey)) continue;
        seenSystems.add(sysKey);

        const winners = getMajorityWinners(sys.huts);
        const pts = sys.totalFish + (sys.hasRaft ? sys.lakeCount : 0);
        if (winners.length > 0 && pts > 0) {
          for (const wn of winners) {
            const seat = state.seats.find((s) => s.seatNo === wn);
            if (seat) {
              seat.score += pts;
              seat.scoreBreakdown.huts += pts;
            }
          }
          const tileCoords = Array.from(sys.tileCoords).map((k) => {
            const [tx, ty] = k.split(",");
            return { x: Number(tx), y: Number(ty) };
          });
          steps.push({
            id: ++stepSeq,
            kind: "hut",
            tileCoords,
            focus: { x: tile.x, y: tile.y },
            pieces: sys.huts.map((h) => {
              const ht = state.board[hgCoordKey(h.x, h.y)];
              const htTpl = getTpl(ht.templateCode);
              const feat =
                htTpl.lakes.find((l) => l.id === h.piece.featureId) ??
                htTpl.rivers.find((r) => r.id === h.piece.featureId);
              return {
                x: h.x,
                y: h.y,
                featureId: h.piece.featureId,
                seatNo: h.piece.seatNo,
                color: h.piece.color,
                pieceType: "hut",
                featureKind: h.piece.featureKind,
                anchor: feat
                  ? rotateAnchor(feat.anchor, ht.rotation)
                  : [0.5, 0.5],
              };
            }),
            winnerSeatNos: winners,
            points: pts,
            titleVi: `Chòi Đánh Cá (+${pts}đ)`,
            detailVi: `${sys.totalFish} cá trong hệ sông${sys.hasRaft ? ` + ${sys.lakeCount}đ Bè gỗ` : ""}`,
          });
        }
      }
    }
  }

  // 2. Hunters (Grasslands / Meadows)
  if (state.config.enableHunters) {
    const coveredSet = new Set(state.coveredMeadowKeys);
    const seenMeadows = new Set<string>();
    for (const tile of Object.values(state.board)) {
      for (const hunterPiece of tile.pieces.filter(
        (p) => p.pieceType === "tribe" && p.featureKind === "meadow"
      )) {
        const startKey = `${tile.x},${tile.y}:${hunterPiece.featureId}`;
        if (seenMeadows.has(startKey)) continue;
        const tr = traceMeadow(state.board, tile.x, tile.y, hunterPiece.featureId);
        for (const k of tr.visitedKeys) seenMeadows.add(k);

        const winners = getMajorityWinners(tr.hunters);
        const evalRes = scoreAnimalsOnMeadow(tr, coveredSet);
        if (winners.length > 0 && evalRes.points > 0) {
          for (const wn of winners) {
            const seat = state.seats.find((s) => s.seatNo === wn);
            if (seat) {
              seat.score += evalRes.points;
              seat.scoreBreakdown.hunters += evalRes.points;
            }
          }
          const tileCoords = Array.from(tr.tileCoords).map((k) => {
            const [tx, ty] = k.split(",");
            return { x: Number(tx), y: Number(ty) };
          });
          steps.push({
            id: ++stepSeq,
            kind: "meadow",
            tileCoords,
            focus: { x: tile.x, y: tile.y },
            pieces: tr.hunters.map((h) => {
              const ht = state.board[hgCoordKey(h.x, h.y)];
              const htTpl = getTpl(ht.templateCode);
              const md = htTpl.meadows.find((m) => m.id === h.piece.featureId);
              return {
                x: h.x,
                y: h.y,
                featureId: h.piece.featureId,
                seatNo: h.piece.seatNo,
                color: h.piece.color,
                pieceType: "tribe",
                featureKind: "meadow",
                anchor: md ? rotateAnchor(md.anchor, ht.rotation) : [0.5, 0.5],
              };
            }),
            winnerSeatNos: winners,
            points: evalRes.points,
            titleVi: `Thợ Săn Đồng Cỏ (+${evalRes.points}đ)`,
            detailVi: `Ma Mút ${evalRes.mammoths} • Bò ${evalRes.aurochs} • Hươu ${evalRes.deer}${evalRes.tigers > 0 ? ` (Hổ -${evalRes.tigers} Hươu)` : ""}${tr.hasWildfire ? " 🔥 Lửa rừng" : ""}`,
          });
        }
      }
    }
  }

  state.endGameScoringSteps = steps;
  state.step = "MatchOver";
  state.currentTile = null;
  state.draftPlacement = null;
  state.lastPlacedCoord = null;

  const sorted = [...state.seats].sort((a, b) => b.score - a.score);
  const topScore = sorted[0]?.score ?? 0;
  const winNames = sorted
    .filter((s) => s.score === topScore)
    .map((s) => s.displayName)
    .join(" & ");
  state.lastActionSummaryVi = `🏆 Kết thúc! Quán quân Thời Tiền Sử: ${winNames} (${topScore} điểm)`;
  events.push({
    eventType: "HG_MATCH_OVER",
    message: state.lastActionSummaryVi,
    visibleToSeatNos: "all",
  });
}

function advanceTurn(
  state: CarcassonneHgState,
  events: MatchEventRecord[]
): void {
  state.lastPlacedCoord = null;
  state.draftPlacement = null;
  state.shamanUsedThisTurn = false;

  if (state.pendingMenhirTurn && state.menhirDeck.length > 0) {
    state.pendingMenhirTurn = false;
    drawNextPlayableTile(state, true, events);
    return;
  }
  state.pendingMenhirTurn = false;

  // Move to next seat
  const idx = state.seats.findIndex((s) => s.seatNo === state.activeSeatNo);
  const nextSeat = state.seats[(idx + 1) % state.seats.length];
  state.activeSeatNo = nextSeat.seatNo;
  state.turnNumber += 1;

  if (state.deck.length === 0) {
    finalizeEndGameScoring(state, events);
    return;
  }

  state.step = "DrawTileStep";
  state.currentTile = null;
  state.lastActionSummaryVi = `Đến lượt ${nextSeat.displayName} rút mảnh bản đồ.`;
}

function drawNextPlayableTile(
  state: CarcassonneHgState,
  fromMenhirDeck: boolean,
  events: MatchEventRecord[]
): void {
  const sourceDeck = fromMenhirDeck ? state.menhirDeck : state.deck;
  while (sourceDeck.length > 0) {
    const candidate = sourceDeck.shift()!;
    const placements = getAllValidHgPlacements(state.board, candidate);
    if (placements.length > 0) {
      state.currentTile = candidate;
      state.step = "PlaceTileStep";
      const tpl = getTpl(candidate.templateCode);
      const seat = state.seats.find((s) => s.seatNo === state.activeSeatNo);
      state.lastActionSummaryVi = `${seat?.displayName ?? "Người chơi"} vừa rút${fromMenhirDeck ? " mảnh Menhir đặc biệt" : ""}: ${tpl.nameVi}`;
      return;
    }
    events.push({
      eventType: "HG_DISCARD_UNPLACEABLE",
      message: `Bỏ mảnh ${candidate.templateCode} vì không có ô hợp lệ trên bàn.`,
      visibleToSeatNos: "all",
    });
  }

  // If Menhir deck ran out or all remaining tiles were unplaceable
  if (fromMenhirDeck) {
    const idx = state.seats.findIndex((s) => s.seatNo === state.activeSeatNo);
    const nextSeat = state.seats[(idx + 1) % state.seats.length];
    state.activeSeatNo = nextSeat.seatNo;
    state.turnNumber += 1;
  }
  if (state.deck.length === 0) {
    finalizeEndGameScoring(state, events);
  } else {
    state.step = "DrawTileStep";
    state.currentTile = null;
  }
}

function applyImmediateTileEffect(
  state: CarcassonneHgState,
  x: number,
  y: number,
  tpl: HgTileTemplate,
  seat: CarcassonneHgSeatState,
  events: MatchEventRecord[]
): void {
  if (!tpl.special) return;

  if (tpl.special === "logboat") {
    // Score 2 points per lake in this connected river system
    const startId = tpl.lakes[0]?.id ?? tpl.rivers[0]?.id;
    if (startId) {
      const sys = traceRiverSystem(state.board, x, y, startId);
      const pts = sys.lakeCount * 2;
      if (pts > 0) {
        seat.score += pts;
        seat.scoreBreakdown.bonuses += pts;
        addPopup(state, {
          x,
          y,
          seatNo: seat.seatNo,
          color: seat.color,
          points: pts,
          labelVi: `🛶 Thuyền độc mộc +${pts}đ (${sys.lakeCount} hồ)`,
          kind: "bonus",
        });
        events.push({
          eventType: "HG_LOGBOAT",
          message: `${seat.displayName} kích hoạt Thuyền Độc Mộc: +${pts} điểm (${sys.lakeCount} hồ).`,
          visibleToSeatNos: "all",
        });
      }
    }
  } else if (tpl.special === "hunting_trap") {
    // Immediate minor meadow scoring across 8 surrounding tiles in connected meadow
    const md = tpl.meadows[0];
    if (md) {
      const tr = traceMeadow(state.board, x, y, md.id);
      const coveredSet = new Set(state.coveredMeadowKeys);
      const evalRes = scoreAnimalsOnMeadow(tr, coveredSet, { x, y });
      for (const sk of evalRes.scoredKeys) {
        if (!coveredSet.has(sk)) {
          coveredSet.add(sk);
          state.coveredMeadowKeys.push(sk);
        }
      }
      if (evalRes.points > 0) {
        seat.score += evalRes.points;
        seat.scoreBreakdown.bonuses += evalRes.points;
        addPopup(state, {
          x,
          y,
          seatNo: seat.seatNo,
          color: seat.color,
          points: evalRes.points,
          labelVi: `🪤 Bẫy Thú ăn ngay +${evalRes.points}đ`,
          kind: "bonus",
        });
      }
      events.push({
        eventType: "HG_HUNTING_TRAP",
        message: `${seat.displayName} đặt Bẫy Thú Menhir: +${evalRes.points} điểm thú xung quanh.`,
        visibleToSeatNos: "all",
      });
    }
  } else if (tpl.special === "wildfire") {
    events.push({
      eventType: "HG_WILDFIRE",
      message: `🔥 Lửa rừng bùng cháy! Hổ răng kiếm trên đồng cỏ này bị xua đuổi hoàn toàn.`,
      visibleToSeatNos: "all",
    });
  }
}

// ============================================================================
// SMART BOT AI
// ============================================================================

function chooseBotPlacement(
  state: CarcassonneHgState,
  card: HgDeckCard,
  seatNo: number
): { x: number; y: number; rotation: number } | null {
  const options = getAllValidHgPlacements(state.board, card);
  if (options.length === 0) return null;

  let best = options[0];
  let bestScore = -Infinity;
  const tpl = getTpl(card.templateCode);

  for (const opt of options) {
    let sc = 0;
    // Slight preference to stay compact near existing tiles
    sc -= (Math.abs(opt.x) + Math.abs(opt.y)) * 0.05;

    // Test extending/closing adjacent forests & rivers
    for (let d = 0; d < 4; d++) {
      const nb = state.board[hgCoordKey(opt.x + DIR_DX[d], opt.y + DIR_DY[d])];
      if (!nb) continue;
      sc += 0.4; // more neighbors = closes features faster!
      const nbTpl = getTpl(nb.templateCode);
      const myEdge = getRotatedEdges(card.templateCode, opt.rotation)[d];
      if (myEdge === "forest") {
        const nbFo = nbTpl.forests.find((f) =>
          f.edges.some((e) => rotateEdge(e, nb.rotation) === OPP_DIR[d])
        );
        if (nbFo) {
          const tr = traceForest(state.board, nb.x, nb.y, nbFo.id);
          if (tr.pieces.some((p) => p.piece.seatNo === seatNo)) {
            sc += tr.openEdges === 1 ? 12 + tr.menhirs * 5 : 4;
          } else if (tr.pieces.length > 0 && tr.openEdges === 1) {
            sc -= 4; // don't gift opponent an easy completion
          }
        }
      }
      if (myEdge === "river") {
        const nbRv = nbTpl.rivers.find((r) =>
          r.edges.some((e) => rotateEdge(e, nb.rotation) === OPP_DIR[d])
        );
        if (nbRv) {
          const tr = traceRiverSegment(state.board, nb.x, nb.y, nbRv.id);
          if (tr.pieces.some((p) => p.piece.seatNo === seatNo)) {
            sc += tr.openEnds === 1 ? 8 : 3;
          }
        }
      }
    }

    if (tpl.special === "logboat") sc += 2;
    if (sc > bestScore) {
      bestScore = sc;
      best = opt;
    }
  }
  return best;
}

function chooseBotPiece(
  state: CarcassonneHgState,
  seat: CarcassonneHgSeatState
): HgValidPieceOption | null {
  const opts = computeValidHgPieceOptions(state, seat.seatNo);
  if (opts.length === 0 || !state.lastPlacedCoord) return null;
  const tile =
    state.board[hgCoordKey(state.lastPlacedCoord.x, state.lastPlacedCoord.y)];
  if (!tile) return null;
  const tpl = getTpl(tile.templateCode);

  let bestOpt: HgValidPieceOption | null = null;
  let bestVal = 1.1; // minimum threshold to spend a limited tribe member

  for (const o of opts) {
    let val = 0;
    if (o.pieceType === "hut") {
      const sys = traceRiverSystem(state.board, tile.x, tile.y, o.featureId);
      val = 3 + sys.totalFish * 1.4 + sys.lakeCount * 1.1;
    } else if (o.featureKind === "forest") {
      const tr = traceForest(state.board, tile.x, tile.y, o.featureId);
      const isClosedNow = tr.openEdges === 0;
      val =
        (isClosedNow ? 9 : 2.8) +
        tr.menhirs * 3.5 +
        tr.mushrooms * 3 +
        tr.tileCoords.size * 1.1;
    } else if (o.featureKind === "river") {
      const tr = traceRiverSegment(state.board, tile.x, tile.y, o.featureId);
      const isClosedNow = tr.openEnds === 0;
      val =
        (isClosedNow ? 7 : 2.2) +
        (tr.riverFish + tr.lakeFish) * 1.1 +
        tr.tileCoords.size * 0.7;
    } else if (o.featureKind === "meadow") {
      // Save hunters unless we have surplus tribe members OR the meadow is rich!
      const md = tpl.meadows.find((m) => m.id === o.featureId);
      const tr = traceMeadow(state.board, tile.x, tile.y, o.featureId);
      const evalRes = scoreAnimalsOnMeadow(tr, new Set(state.coveredMeadowKeys));
      if (seat.tribeLeft >= 3 || evalRes.points >= 6) {
        val = 0.8 + evalRes.points * 0.7 + (md?.mammoth ?? 0) * 1.2;
      }
    }
    if (seat.tribeLeft <= 1 && o.pieceType === "tribe") {
      // Don't burn last meeple on an unclosed meadow
      if (o.featureKind === "meadow") val -= 4;
    }
    if (val > bestVal) {
      bestVal = val;
      bestOpt = o;
    }
  }
  return bestOpt;
}

// ============================================================================
// CARTRIDGE EXPORT
// ============================================================================

export const carcassonneHgCartridge: GameCartridge<
  CarcassonneHgConfig,
  CarcassonneHgState,
  CarcassonneHgCommand,
  CarcassonneHgPlayerView
> = {
  cartridgeId: "carcassonne-hg",
  title: "Carcassonne: Thợ Săn & Hái Lượm",
  subtitle: "2–5 người • 79 Mảnh + 16 Đá Dựng Menhir • Sông, Rừng & Chòi Cá",
  description:
    "Phiên bản tiền sử kinh điển Carcassonne: Hunters & Gatherers! Xây dựng Rừng Đá Dựng rút thêm mảnh Menhir đặc biệt (Lửa rừng, Pháp sư, Bẫy thú, Thuyền độc mộc), câu cá trên Sông Hồ với Chòi Đánh Cá và săn Voi Ma Mút, Bò Rừng trên Thảo nguyên.",
  minSeats: 2,
  maxSeats: 5,
  available: true,

  defaultConfig(seatCount: number): CarcassonneHgConfig {
    void seatCount;
    return {
      enableMenhirTiles: true,
      enableHuts: true,
      enableHunters: true,
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 2 || seatCount > 5) {
      return { valid: false, error: "Carcassonne H&G hỗ trợ từ 2 đến 5 người." };
    }
    void config;
    return { valid: true };
  },

  createInitialState({
    config,
    seats,
    nowMs,
    rng,
  }): CartridgeTransitionResult<CarcassonneHgState> {
    const safeCfg: CarcassonneHgConfig = {
      enableMenhirTiles: config?.enableMenhirTiles ?? true,
      enableHuts: config?.enableHuts ?? true,
      enableHunters: config?.enableHunters ?? true,
    };
    const baseSeed = Math.floor((rng ? rng() : Math.random()) * 0x7fffffff) || 12345;
    const regShuffle = shuffleWithRng(
      HG_REGULAR_TILES.map((t) => ({ templateCode: t.code, isMenhir: false })),
      baseSeed
    );
    const menShuffle = shuffleWithRng(
      HG_MENHIR_TILES.map((t) => ({ templateCode: t.code, isMenhir: true })),
      regShuffle.nextSeed
    );

    const startKey = hgCoordKey(0, 0);
    const seatStates: CarcassonneHgSeatState[] = seats.map((s, idx) => ({
      seatNo: s.seatNo,
      actorId: s.actorId,
      displayName: s.displayName,
      color: HG_COLORS[idx % HG_COLORS.length],
      score: 0,
      tribeLeft: 6,
      hutsLeft: safeCfg.enableHuts ? 3 : 0,
      scoreBreakdown: {
        forests: 0,
        rivers: 0,
        bonuses: 0,
        huts: 0,
        hunters: 0,
      },
    }));

    const state: CarcassonneHgState = {
      config: safeCfg,
      step: "DrawTileStep",
      turnNumber: 1,
      activeSeatNo: seatStates[0].seatNo,
      seats: seatStates,
      board: {
        [startKey]: {
          x: 0,
          y: 0,
          templateCode: HG_START_TILE.code,
          rotation: 0,
          pieces: [],
        },
      },
      deck: regShuffle.items,
      menhirDeck: safeCfg.enableMenhirTiles ? menShuffle.items : [],
      currentTile: null,
      draftPlacement: null,
      lastPlacedCoord: null,
      recentPlacedTile: { x: 0, y: 0, seatNo: 0, seq: 1 },
      coveredMeadowKeys: [],
      pendingMenhirTurn: false,
      shamanUsedThisTurn: false,
      scorePopups: [],
      endGameScoringSteps: [],
      lastActionSummaryVi: `Ván đấu bắt đầu! ${seatStates[0].displayName} đi trước — bấm vào chồng bài để rút mảnh.`,
      actionSeq: 1,
      rngState: menShuffle.nextSeed,
    };

    void nowMs;
    return {
      state,
      events: [
        {
          eventType: "HG_MATCH_START",
          message: state.lastActionSummaryVi,
          visibleToSeatNos: "all",
        },
      ],
      phaseDeadlineMs: null,
    };
  },

  reduce({ state, command, actorSeatNo }): CartridgeTransitionResult<CarcassonneHgState> {
    if (state.step === "MatchOver") {
      throw new Error("Trận đấu đã kết thúc.");
    }
    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const next: CarcassonneHgState = structuredClone(state);
    const events: MatchEventRecord[] = [];
    const seat = next.seats.find((s) => s.seatNo === actorSeatNo);
    if (!seat) throw new Error("Không tìm thấy ghế người chơi.");

    if (command.type === "DRAW_TILE") {
      if (next.step !== "DrawTileStep") {
        throw new Error("Hiện không phải bước rút mảnh.");
      }
      drawNextPlayableTile(next, false, events);
      next.actionSeq += 1;
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "STAGE_TILE") {
      if (next.step !== "PlaceTileStep" || !next.currentTile) {
        throw new Error("Không thể đặt thử mảnh lúc này.");
      }
      if (
        !canPlaceHgTileAt(
          next.board,
          next.currentTile,
          command.x,
          command.y,
          command.rotation & 3
        )
      ) {
        throw new Error("Vị trí hoặc hướng xoay chưa khớp cạnh bản đồ.");
      }
      next.draftPlacement = {
        x: command.x,
        y: command.y,
        rotation: command.rotation & 3,
      };
      next.actionSeq += 1;
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "CLEAR_DRAFT") {
      if (next.step !== "PlaceTileStep") {
        throw new Error("Không thể hủy nháp lúc này.");
      }
      next.draftPlacement = null;
      next.actionSeq += 1;
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "PLACE_TILE") {
      if (next.step !== "PlaceTileStep" || !next.currentTile) {
        throw new Error("Chưa rút mảnh để đặt.");
      }
      const rot = command.rotation & 3;
      if (!canPlaceHgTileAt(next.board, next.currentTile, command.x, command.y, rot)) {
        throw new Error("Không thể đặt mảnh vào ô đã chọn.");
      }

      const tpl = getTpl(next.currentTile.templateCode);
      next.board[hgCoordKey(command.x, command.y)] = {
        x: command.x,
        y: command.y,
        templateCode: next.currentTile.templateCode,
        rotation: rot,
        pieces: [],
      };
      next.draftPlacement = null;
      next.lastPlacedCoord = { x: command.x, y: command.y };
      next.actionSeq += 1;
      next.recentPlacedTile = {
        x: command.x,
        y: command.y,
        seatNo: seat.seatNo,
        seq: next.actionSeq,
      };
      next.shamanUsedThisTurn = false;

      // Apply immediate Menhir Bonus effects (Logboat / Hunting Trap / Wildfire)
      applyImmediateTileEffect(next, command.x, command.y, tpl, seat, events);

      next.step = "PlaceMeepleStep";
      const validPieces = computeValidHgPieceOptions(next, seat.seatNo);
      const shamanTargets = computeShamanTargets(next, seat.seatNo);

      if (validPieces.length === 0 && shamanTargets.length === 0) {
        // Nothing deployable: auto-score & advance!
        scoreCompletedFeaturesOnTile(next, command.x, command.y, seat.seatNo, events);
        advanceTurn(next, events);
      } else {
        next.lastActionSummaryVi = `${seat.displayName} đã đặt ${tpl.nameVi}. Chọn đặt quân Bộ Tộc / Chòi Cá hoặc Bỏ qua.`;
      }

      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "SHAMAN_RECALL") {
      if (next.step !== "PlaceMeepleStep" || !next.lastPlacedCoord) {
        throw new Error("Không thể dùng Pháp Sư lúc này.");
      }
      const targets = computeShamanTargets(next, seat.seatNo);
      const match = targets.find(
        (t) =>
          t.x === command.x &&
          t.y === command.y &&
          t.featureId === command.featureId
      );
      if (!match) {
        throw new Error("Không thể thu hồi quân tại vị trí này.");
      }
      removePieceFromBoard(
        next.board,
        command.x,
        command.y,
        command.featureId,
        seat.seatNo,
        "tribe"
      );
      returnPieceToSupply(next, seat.seatNo, "tribe");
      next.shamanUsedThisTurn = true;
      next.actionSeq += 1;
      events.push({
        eventType: "HG_SHAMAN_RECALL",
        message: `🔮 Pháp Sư: ${seat.displayName} thu hồi 1 quân Bộ Tộc về tay.`,
        visibleToSeatNos: "all",
      });
      next.lastActionSummaryVi = `🔮 ${seat.displayName} đã thu hồi 1 quân về tay bằng Pháp Sư!`;
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "PLACE_PIECE") {
      if (next.step !== "PlaceMeepleStep" || !next.lastPlacedCoord) {
        throw new Error("Hiện không phải bước đặt quân.");
      }
      const valid = computeValidHgPieceOptions(next, seat.seatNo);
      const match = valid.find(
        (v) =>
          v.featureId === command.featureId && v.pieceType === command.pieceType
      );
      if (!match) {
        throw new Error("Vị trí đặt quân không hợp lệ.");
      }

      const tile =
        next.board[hgCoordKey(next.lastPlacedCoord.x, next.lastPlacedCoord.y)];
      tile.pieces.push({
        seatNo: seat.seatNo,
        color: seat.color,
        pieceType: command.pieceType,
        featureId: command.featureId,
        featureKind: match.featureKind,
      });

      if (command.pieceType === "hut") seat.hutsLeft -= 1;
      else seat.tribeLeft -= 1;

      scoreCompletedFeaturesOnTile(next, tile.x, tile.y, seat.seatNo, events);
      advanceTurn(next, events);
      next.actionSeq += 1;
      return { state: next, events, phaseDeadlineMs: null };
    }

    if (command.type === "SKIP_PIECE") {
      if (next.step !== "PlaceMeepleStep" || !next.lastPlacedCoord) {
        throw new Error("Không thể bỏ qua lúc này.");
      }
      scoreCompletedFeaturesOnTile(
        next,
        next.lastPlacedCoord.x,
        next.lastPlacedCoord.y,
        seat.seatNo,
        events
      );
      advanceTurn(next, events);
      next.actionSeq += 1;
      return { state: next, events, phaseDeadlineMs: null };
    }

    throw new Error("Lệnh không hợp lệ.");
  },

  onPhaseTimeout({ state }): CartridgeTransitionResult<CarcassonneHgState> {
    return { state, events: [], phaseDeadlineMs: null };
  },

  autoActBots({
    current,
    botSeatNos,
  }): CartridgeTransitionResult<CarcassonneHgState> {
    let cur = current;
    const botSet = new Set(botSeatNos);
    let safety = 0;

    while (
      cur.state.step !== "MatchOver" &&
      botSet.has(cur.state.activeSeatNo) &&
      safety < 40
    ) {
      safety += 1;
      const st = cur.state;
      const actorSeatNo = st.activeSeatNo;
      const seat = st.seats.find((s) => s.seatNo === actorSeatNo);
      if (!seat) break;

      if (st.step === "DrawTileStep") {
        cur = this.reduce({
          state: st,
          command: { type: "DRAW_TILE" },
          actorSeatNo,
          nowMs: Date.now(),
        });
      } else if (st.step === "PlaceTileStep" && st.currentTile) {
        const move = chooseBotPlacement(st, st.currentTile, actorSeatNo);
        if (!move) break;
        cur = this.reduce({
          state: st,
          command: {
            type: "PLACE_TILE",
            x: move.x,
            y: move.y,
            rotation: move.rotation,
          },
          actorSeatNo,
          nowMs: Date.now(),
        });
      } else if (st.step === "PlaceMeepleStep") {
        const chosen = chooseBotPiece(st, seat);
        cur = this.reduce({
          state: st,
          command: chosen
            ? {
                type: "PLACE_PIECE",
                featureId: chosen.featureId,
                pieceType: chosen.pieceType,
              }
            : { type: "SKIP_PIECE" },
          actorSeatNo,
          nowMs: Date.now(),
        });
      } else {
        break;
      }
    }

    return cur;
  },

  projectView({ state, viewerSeatNo }): CarcassonneHgPlayerView {
    const isMyTurn =
      viewerSeatNo !== null && state.activeSeatNo === viewerSeatNo;
    const validPieceOptions =
      isMyTurn && state.step === "PlaceMeepleStep"
        ? computeValidHgPieceOptions(state, state.activeSeatNo)
        : [];
    const shamanTargets =
      isMyTurn && state.step === "PlaceMeepleStep"
        ? computeShamanTargets(state, state.activeSeatNo)
        : [];

    const maxScore = Math.max(0, ...state.seats.map((s) => s.score));
    const winnerSeatNos =
      state.step === "MatchOver"
        ? state.seats.filter((s) => s.score === maxScore).map((s) => s.seatNo)
        : [];

    return {
      config: state.config,
      step: state.step,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      seats: state.seats,
      board: state.board,
      tilesRemaining: state.deck.length,
      menhirTilesRemaining: state.menhirDeck.length,
      currentTile: state.currentTile,
      pendingMenhirTurn: state.pendingMenhirTurn,
      shamanActive: shamanTargets.length > 0,
      draftPlacement: state.draftPlacement,
      lastPlacedCoord: state.lastPlacedCoord,
      recentPlacedTile: state.recentPlacedTile,
      coveredMeadowKeys: state.coveredMeadowKeys,
      validPieceOptions,
      shamanTargets,
      scorePopups: state.scorePopups,
      endGameScoringSteps: state.endGameScoringSteps,
      lastActionSummaryVi: state.lastActionSummaryVi,
      actionSeq: state.actionSeq,
      winnerSeatNos,
    };
  },

  resolveChannels({ state, viewerSeatNo }): ChannelPermission[] {
    void state;
    return [
      {
        channelId: "table",
        label: "Thảo Nguyên & Sông Hồ",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state: CarcassonneHgState): boolean {
    return state.step === "MatchOver";
  },

  getWinningFaction(state: CarcassonneHgState): string | null {
    if (state.step !== "MatchOver") return null;
    const maxScore = Math.max(0, ...state.seats.map((s) => s.score));
    return state.seats
      .filter((s) => s.score === maxScore)
      .map((s) => s.displayName)
      .join(" & ");
  },
};
