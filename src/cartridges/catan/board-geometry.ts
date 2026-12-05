import type {
  CatanEdge,
  CatanHarbor,
  CatanHarborKind,
  CatanHex,
  CatanOwnerId,
  CatanResource,
  CatanResourceBundle,
  CatanTerrain,
  CatanVertex,
} from "./types";

export const CATAN_RESOURCES: readonly CatanResource[] = [
  "wood",
  "brick",
  "sheep",
  "wheat",
  "ore",
];

export const CATAN_RESOURCE_LABELS_VI: Record<CatanResource, string> = {
  wood: "Gỗ",
  brick: "Gạch",
  sheep: "Cừu",
  wheat: "Lúa",
  ore: "Quặng",
};

export const CATAN_TERRAIN_LABELS_VI: Record<CatanTerrain, string> = {
  wood: "Rừng Gỗ",
  brick: "Đồi Gạch",
  sheep: "Đồng Cỏ Cừu",
  wheat: "Cánh Đồng Lúa",
  ore: "Núi Quặng",
  desert: "Sa Mạc",
};

export const CATAN_RESOURCE_COLORS: Record<
  CatanResource,
  { bg: string; border: string; light: string }
> = {
  wood: { bg: "#166534", border: "#4ade80", light: "#bbf7d0" },
  brick: { bg: "#9a3412", border: "#fb923c", light: "#fed7aa" },
  sheep: { bg: "#4d7c0f", border: "#a3e635", light: "#ecfccb" },
  wheat: { bg: "#a16207", border: "#facc15", light: "#fef08a" },
  ore: { bg: "#334155", border: "#94a3b8", light: "#e2e8f0" },
};

export const CATAN_PLAYER_COLORS: ReadonlyArray<{
  hex: string;
  nameVi: string;
}> = [
  { hex: "#ef4444", nameVi: "Đỏ" },
  { hex: "#3b82f6", nameVi: "Xanh Dương" },
  { hex: "#f59e0b", nameVi: "Cam" },
  { hex: "#f8fafc", nameVi: "Trắng" },
];

export const CATAN_BUILD_COSTS: Record<
  "road" | "settlement" | "city" | "dev_card",
  CatanResourceBundle
> = {
  road: { wood: 1, brick: 1, sheep: 0, wheat: 0, ore: 0 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1, ore: 0 },
  city: { wood: 0, brick: 0, sheep: 0, wheat: 2, ore: 3 },
  dev_card: { wood: 0, brick: 0, sheep: 1, wheat: 1, ore: 1 },
};

export function emptyBundle(): CatanResourceBundle {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

export function bundleTotal(b: CatanResourceBundle): number {
  return b.wood + b.brick + b.sheep + b.wheat + b.ore;
}

export function canAfford(
  have: CatanResourceBundle,
  cost: CatanResourceBundle
): boolean {
  return (
    have.wood >= cost.wood &&
    have.brick >= cost.brick &&
    have.sheep >= cost.sheep &&
    have.wheat >= cost.wheat &&
    have.ore >= cost.ore
  );
}

export function subtractBundle(
  have: CatanResourceBundle,
  cost: CatanResourceBundle
): void {
  have.wood -= cost.wood;
  have.brick -= cost.brick;
  have.sheep -= cost.sheep;
  have.wheat -= cost.wheat;
  have.ore -= cost.ore;
}

export function addBundle(
  have: CatanResourceBundle,
  gain: CatanResourceBundle
): void {
  have.wood += gain.wood;
  have.brick += gain.brick;
  have.sheep += gain.sheep;
  have.wheat += gain.wheat;
  have.ore += gain.ore;
}

export function numberPips(num: number | null): number {
  if (!num || num < 2 || num > 12 || num === 7) return 0;
  return 6 - Math.abs(7 - num);
}

const SQRT3 = Math.sqrt(3);

/** Standard 19-hex axial coordinates (radius 2, pointy-top) */
export const CATAN_AXIAL_COORDS: ReadonlyArray<{ q: number; r: number }> = [
  // r = -2 (top row, 3)
  { q: 0, r: -2 },
  { q: 1, r: -2 },
  { q: 2, r: -2 },
  // r = -1 (4)
  { q: -1, r: -1 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: 2, r: -1 },
  // r = 0 (middle row, 5)
  { q: -2, r: 0 },
  { q: -1, r: 0 },
  { q: 0, r: 0 },
  { q: 1, r: 0 },
  { q: 2, r: 0 },
  // r = 1 (4)
  { q: -2, r: 1 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
  { q: 1, r: 1 },
  // r = 2 (bottom row, 3)
  { q: -2, r: 2 },
  { q: -1, r: 2 },
  { q: 0, r: 2 },
];

/** Balanced official-style Beginner Map (19 hexes matching CATAN_AXIAL_COORDS, Desert at center index 9) */
const BEGINNER_LAYOUT: ReadonlyArray<{
  terrain: CatanTerrain;
  numberToken: number | null;
}> = [
  // r = -2
  { terrain: "ore", numberToken: 10 },
  { terrain: "sheep", numberToken: 2 },
  { terrain: "wood", numberToken: 9 },
  // r = -1
  { terrain: "wheat", numberToken: 12 },
  { terrain: "brick", numberToken: 6 },
  { terrain: "sheep", numberToken: 4 },
  { terrain: "brick", numberToken: 10 },
  // r = 0
  { terrain: "wheat", numberToken: 9 },
  { terrain: "wood", numberToken: 11 },
  { terrain: "desert", numberToken: null },
  { terrain: "wood", numberToken: 3 },
  { terrain: "ore", numberToken: 8 },
  // r = 1
  { terrain: "wood", numberToken: 8 },
  { terrain: "ore", numberToken: 3 },
  { terrain: "wheat", numberToken: 4 },
  { terrain: "sheep", numberToken: 5 },
  // r = 2
  { terrain: "brick", numberToken: 5 },
  { terrain: "wheat", numberToken: 6 },
  { terrain: "sheep", numberToken: 11 },
];

const ALL_TERRAINS: readonly CatanTerrain[] = [
  "wood",
  "wood",
  "wood",
  "wood",
  "sheep",
  "sheep",
  "sheep",
  "sheep",
  "wheat",
  "wheat",
  "wheat",
  "wheat",
  "brick",
  "brick",
  "brick",
  "ore",
  "ore",
  "ore",
  "desert",
];

const ALL_NUMBER_TOKENS: readonly number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

const ALL_HARBOR_KINDS: readonly CatanHarborKind[] = [
  "generic",
  "wheat",
  "ore",
  "generic",
  "sheep",
  "generic",
  "generic",
  "brick",
  "wood",
];

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function areHexesAdjacent(
  a: { q: number; r: number },
  b: { q: number; r: number }
): boolean {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -a.q - a.r - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds)) === 1;
}

function hasAdjacentRedNumbers(
  tokens: (number | null)[]
): boolean {
  for (let i = 0; i < CATAN_AXIAL_COORDS.length; i++) {
    const ti = tokens[i];
    if (ti !== 6 && ti !== 8) continue;
    for (let j = i + 1; j < CATAN_AXIAL_COORDS.length; j++) {
      const tj = tokens[j];
      if (tj !== 6 && tj !== 8) continue;
      if (areHexesAdjacent(CATAN_AXIAL_COORDS[i], CATAN_AXIAL_COORDS[j])) {
        return true;
      }
    }
  }
  return false;
}

export function generateCatanBoard(
  mapMode: "random" | "beginner",
  rng: () => number = Math.random
): {
  hexes: CatanHex[];
  vertices: CatanVertex[];
  edges: CatanEdge[];
  harbors: CatanHarbor[];
  robberHexId: number;
} {
  let terrains: CatanTerrain[];
  let numbers: (number | null)[];
  let harborKinds: CatanHarborKind[];

  if (mapMode === "beginner") {
    terrains = BEGINNER_LAYOUT.map((b) => b.terrain);
    numbers = BEGINNER_LAYOUT.map((b) => b.numberToken);
    harborKinds = [...ALL_HARBOR_KINDS];
  } else {
    terrains = shuffleWithRng(ALL_TERRAINS, rng);
    harborKinds = shuffleWithRng(ALL_HARBOR_KINDS, rng);
    numbers = [];

    // Retry number assignment until no 6 or 8 red tokens are adjacent
    let valid = false;
    for (let attempt = 0; attempt < 250; attempt++) {
      const shuffledNums = shuffleWithRng(ALL_NUMBER_TOKENS, rng);
      let cursor = 0;
      const candidate: (number | null)[] = terrains.map((t) =>
        t === "desert" ? null : shuffledNums[cursor++]
      );
      if (!hasAdjacentRedNumbers(candidate)) {
        numbers = candidate;
        valid = true;
        break;
      }
    }
    if (!valid) {
      // Deterministic safe fallback using beginner numbers mapped onto non-desert tiles
      const safeOrder = [10, 2, 9, 12, 6, 4, 10, 9, 11, 3, 8, 8, 3, 4, 5, 5, 6, 11];
      let c = 0;
      numbers = terrains.map((t) => (t === "desert" ? null : safeOrder[c++]));
    }
  }

  // Build exact 19 hexes, 54 unique vertices, and 72 unique edges
  const vertexKeyToId = new Map<string, number>();
  const vertices: CatanVertex[] = [];
  const edgeKeyToId = new Map<string, number>();
  const edges: CatanEdge[] = [];
  const hexes: CatanHex[] = [];

  const getOrCreateVertex = (x: number, y: number): number => {
    const kx = Math.round(x * 1000);
    const ky = Math.round(y * 1000);
    const key = `${kx},${ky}`;
    const existing = vertexKeyToId.get(key);
    if (existing !== undefined) return existing;
    const id = vertices.length;
    vertexKeyToId.set(key, id);
    vertices.push({
      id,
      x,
      y,
      hexIds: [],
      edgeIds: [],
      neighborVertexIds: [],
      harbor: null,
      building: null,
    });
    return id;
  };

  const getOrCreateEdge = (vA: number, vB: number): number => {
    const v1 = Math.min(vA, vB);
    const v2 = Math.max(vA, vB);
    const key = `${v1}-${v2}`;
    const existing = edgeKeyToId.get(key);
    if (existing !== undefined) return existing;
    const id = edges.length;
    edgeKeyToId.set(key, id);
    edges.push({
      id,
      v1,
      v2,
      hexIds: [],
      roadOwner: null,
    });
    if (!vertices[v1].edgeIds.includes(id)) vertices[v1].edgeIds.push(id);
    if (!vertices[v2].edgeIds.includes(id)) vertices[v2].edgeIds.push(id);
    if (!vertices[v1].neighborVertexIds.includes(v2)) {
      vertices[v1].neighborVertexIds.push(v2);
    }
    if (!vertices[v2].neighborVertexIds.includes(v1)) {
      vertices[v2].neighborVertexIds.push(v1);
    }
    return id;
  };

  let robberHexId = 9;

  for (let i = 0; i < CATAN_AXIAL_COORDS.length; i++) {
    const { q, r } = CATAN_AXIAL_COORDS[i];
    const cx = SQRT3 * (q + r / 2);
    const cy = 1.5 * r;
    const terrain = terrains[i];
    const numberToken = numbers[i];
    if (terrain === "desert") robberHexId = i;

    const hexVertexIds: number[] = [];
    for (let corner = 0; corner < 6; corner++) {
      const ang = ((60 * corner - 30) * Math.PI) / 180;
      const vx = cx + Math.cos(ang);
      const vy = cy + Math.sin(ang);
      const vid = getOrCreateVertex(vx, vy);
      hexVertexIds.push(vid);
      if (!vertices[vid].hexIds.includes(i)) {
        vertices[vid].hexIds.push(i);
      }
    }

    const hexEdgeIds: number[] = [];
    for (let corner = 0; corner < 6; corner++) {
      const vA = hexVertexIds[corner];
      const vB = hexVertexIds[(corner + 1) % 6];
      const eid = getOrCreateEdge(vA, vB);
      hexEdgeIds.push(eid);
      if (!edges[eid].hexIds.includes(i)) {
        edges[eid].hexIds.push(i);
      }
    }

    hexes.push({
      id: i,
      q,
      r,
      cx,
      cy,
      terrain,
      numberToken,
      vertexIds: hexVertexIds,
      edgeIds: hexEdgeIds,
    });
  }

  // Place 9 official harbors evenly around the 30 coastal perimeter edges
  const coastalEdges = edges
    .filter((e) => e.hexIds.length === 1)
    .map((e) => {
      const va = vertices[e.v1];
      const vb = vertices[e.v2];
      const mx = (va.x + vb.x) / 2;
      const my = (va.y + vb.y) / 2;
      return { edge: e, mx, my, angle: Math.atan2(my, mx) };
    })
    .sort((a, b) => a.angle - b.angle);

  // Classic alternating 3-step / 4-step spacing around 30 coastal edges -> 9 non-overlapping harbor edges
  const harborIndices = [0, 3, 6, 10, 13, 16, 20, 23, 26];
  const harbors: CatanHarbor[] = [];

  harborIndices.forEach((coastIdx, hIdx) => {
    const item = coastalEdges[coastIdx % coastalEdges.length];
    const kind = harborKinds[hIdx % harborKinds.length];
    const hHex = hexes[item.edge.hexIds[0]];
    // Push harbor badge outward away from its adjacent hex center
    const dx = item.mx - hHex.cx;
    const dy = item.my - hHex.cy;
    const len = Math.hypot(dx, dy) || 1;
    const hx = item.mx + (dx / len) * 0.62;
    const hy = item.my + (dy / len) * 0.62;

    vertices[item.edge.v1].harbor = kind;
    vertices[item.edge.v2].harbor = kind;

    harbors.push({
      id: hIdx,
      edgeId: item.edge.id,
      v1: item.edge.v1,
      v2: item.edge.v2,
      kind,
      x: hx,
      y: hy,
    });
  });

  return { hexes, vertices, edges, harbors, robberHexId };
}

/** Exact Longest Road calculation via DFS, respecting opponent settlement/city splits */
export function computeLongestRoadForOwner(
  edges: readonly CatanEdge[],
  vertices: readonly CatanVertex[],
  owner: CatanOwnerId
): number {
  const ownedEdges = edges.filter((e) => e.roadOwner === owner);
  if (ownedEdges.length === 0) return 0;

  // Map vertex -> owned edges incident to it
  const adj = new Map<number, CatanEdge[]>();
  for (const e of ownedEdges) {
    if (!adj.has(e.v1)) adj.set(e.v1, []);
    if (!adj.has(e.v2)) adj.set(e.v2, []);
    adj.get(e.v1)!.push(e);
    adj.get(e.v2)!.push(e);
  }

  let best = 0;
  const used = new Set<number>();

  const dfs = (curVertex: number, depth: number) => {
    if (depth > best) best = depth;
    const bld = vertices[curVertex]?.building;
    // If we arrived at a vertex occupied by an opponent's building, road chain cannot pass through it
    if (depth > 0 && bld && bld.owner !== owner) {
      return;
    }
    const nextEdges = adj.get(curVertex) ?? [];
    for (const e of nextEdges) {
      if (used.has(e.id)) continue;
      used.add(e.id);
      const nextV = e.v1 === curVertex ? e.v2 : e.v1;
      dfs(nextV, depth + 1);
      used.delete(e.id);
    }
  };

  for (const startV of adj.keys()) {
    dfs(startV, 0);
  }
  return best;
}
