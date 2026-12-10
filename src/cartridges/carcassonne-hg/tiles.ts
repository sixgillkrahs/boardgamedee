export type HgEdgeType = "meadow" | "forest" | "river";

export type HgFeatureKind = "forest" | "river" | "meadow" | "hut_spot";

export type HgBonusEffect =
  | "mushrooms"
  | "logboat"
  | "hunting_trap"
  | "pit_trap"
  | "wildfire"
  | "raft"
  | "shaman";

export interface HgForestDef {
  id: string;
  edges: number[];
  menhirs: number;
  mushrooms: number;
  anchor: [number, number];
}

export interface HgRiverDef {
  id: string;
  edges: number[];
  fish: number;
  /** True if this river segment terminates inside this tile (at a Lake or Spring). */
  capped: boolean;
  /** ID of Lake on this tile that caps/connects this river edge (if any). */
  lakeId?: string;
  anchor: [number, number];
}

export interface HgLakeDef {
  id: string;
  fish: number;
  /** Cardinal edges on this tile whose rivers empty into this lake. */
  riverEdges: number[];
  anchor: [number, number];
}

export interface HgMeadowDef {
  id: string;
  /** Perimeter sub-corners 0..7 clockwise: 0=N_L,1=N_R,2=E_L,3=E_R,4=S_L,5=S_R,6=W_L,7=W_R */
  fieldCorners: number[];
  deer: number;
  aurochs: number;
  mammoth: number;
  tiger: number;
  anchor: [number, number];
}

export interface HgTileTemplate {
  code: string;
  nameVi: string;
  atlasRow: number;
  atlasCol: number;
  /** [N, E, S, W] unrotated edges */
  edges: [HgEdgeType, HgEdgeType, HgEdgeType, HgEdgeType];
  forests: HgForestDef[];
  rivers: HgRiverDef[];
  lakes: HgLakeDef[];
  meadows: HgMeadowDef[];
  isStart?: boolean;
  isMenhir?: boolean;
  special?: HgBonusEffect;
}

export interface HgDeckCard {
  templateCode: string;
  isMenhir: boolean;
}

const fF = (
  id: string,
  edges: number[],
  anchor: [number, number],
  menhirs = 0,
  mushrooms = 0
): HgForestDef => ({ id, edges, menhirs, mushrooms, anchor });

const fR = (
  id: string,
  edges: number[],
  anchor: [number, number],
  capped = false,
  fish = 0,
  lakeId?: string
): HgRiverDef => ({ id, edges, fish, capped, lakeId, anchor });

const fL = (
  id: string,
  riverEdges: number[],
  fish: number,
  anchor: [number, number]
): HgLakeDef => ({ id, riverEdges, fish, anchor });

const fM = (
  id: string,
  fieldCorners: number[],
  anchor: [number, number],
  animals: { deer?: number; aurochs?: number; mammoth?: number; tiger?: number } = {}
): HgMeadowDef => ({
  id,
  fieldCorners,
  deer: animals.deer ?? 0,
  aurochs: animals.aurochs ?? 0,
  mammoth: animals.mammoth ?? 0,
  tiger: animals.tiger ?? 0,
  anchor,
});

/** Helper for Lake tiles where each river edge terminates independently at the central lake. */
function lakeRivers(
  lakeId: string,
  riverEdges: number[],
  fish: number,
  lakeAnchor: [number, number] = [0.5, 0.5]
): { lakes: HgLakeDef[]; rivers: HgRiverDef[] } {
  const edgeAnchors: Record<number, [number, number]> = {
    0: [0.5, 0.16],
    1: [0.84, 0.5],
    2: [0.5, 0.84],
    3: [0.16, 0.5],
  };
  return {
    lakes: [fL(lakeId, riverEdges, fish, lakeAnchor)],
    rivers: riverEdges.map((e, idx) =>
      fR(`r${idx}`, [e], edgeAnchors[e], true, 0, lakeId)
    ),
  };
}

/**
 * All 95 playable tiles from the Carcassonne: Hunters & Gatherers 2nd Edition
 * 10x10 sprite atlas (/sprites/carcassonne-hg-tiles.webp):
 * - 78 Regular Land Tiles: (0,0)..(7,7)
 * - 1 Start Tile: (7,9)
 * - 16 Menhir Bonus Tiles: (8,1)..(9,6)
 */
export const HG_TILE_TEMPLATES: HgTileTemplate[] = [
  // ==================== ROW 0 (0,0..0,9) ====================
  {
    code: "HG_0_0",
    nameVi: "Sông cong Nam-Tây & Hươu",
    atlasRow: 0,
    atlasCol: 0,
    edges: ["meadow", "meadow", "river", "river"],
    forests: [],
    rivers: [fR("r0", [2, 3], [0.46, 0.45])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 3, 4, 7], [0.76, 0.72], { deer: 1 }),
      fM("f1", [5, 6], [0.2, 0.82]),
    ],
  },
  {
    code: "HG_0_1",
    nameVi: "Sông uốn Đông-Nam & Hươu",
    atlasRow: 0,
    atlasCol: 1,
    edges: ["meadow", "river", "river", "meadow"],
    forests: [],
    rivers: [fR("r0", [1, 2], [0.35, 0.45])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 5, 6, 7], [0.22, 0.24]),
      fM("f1", [3, 4], [0.68, 0.72], { deer: 1 }),
    ],
  },
  {
    code: "HG_0_2",
    nameVi: "Hai khúc sông đối xứng (Hươu & Hổ)",
    atlasRow: 0,
    atlasCol: 2,
    edges: ["river", "river", "river", "river"],
    forests: [],
    rivers: [
      fR("r0", [0, 1], [0.72, 0.28]),
      fR("r1", [2, 3], [0.28, 0.72]),
    ],
    lakes: [],
    meadows: [
      fM("f0", [1, 2], [0.82, 0.18], { deer: 1 }),
      fM("f1", [5, 6], [0.18, 0.82], { tiger: 1 }),
      fM("f2", [0, 3, 4, 7], [0.5, 0.5]),
    ],
  },
  {
    code: "HG_0_3",
    nameVi: "Suối nguồn trong rừng & Hổ răng kiếm",
    atlasRow: 0,
    atlasCol: 3,
    edges: ["river", "forest", "forest", "forest"],
    forests: [fF("fo0", [1, 2, 3], [0.22, 0.8])],
    rivers: [fR("r0", [0], [0.56, 0.24], true)],
    lakes: [],
    meadows: [
      fM("f0", [0], [0.3, 0.16]),
      fM("f1", [1], [0.64, 0.58], { tiger: 1 }),
    ],
  },
  {
    code: "HG_0_4",
    nameVi: "Hồ 2 cá 4 nhánh sông & 2 Hươu",
    atlasRow: 0,
    atlasCol: 4,
    edges: ["river", "river", "river", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 2, 3], 2, [0.5, 0.5]),
    meadows: [
      fM("f0", [0, 7], [0.2, 0.2], { deer: 1 }),
      fM("f1", [1, 2], [0.84, 0.16]),
      fM("f2", [3, 4], [0.84, 0.84]),
      fM("f3", [5, 6], [0.2, 0.8], { deer: 1 }),
    ],
  },
  {
    code: "HG_0_5",
    nameVi: "Hồ cá (1 cá) 3 nhánh sông & Hươu",
    atlasRow: 0,
    atlasCol: 5,
    edges: ["river", "meadow", "river", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 2, 3], 1, [0.58, 0.5]),
    meadows: [
      fM("f0", [1, 2, 3, 4], [0.84, 0.5]),
      fM("f1", [0, 7], [0.18, 0.18]),
      fM("f2", [5, 6], [0.22, 0.82], { deer: 1 }),
    ],
  },
  {
    code: "HG_0_6",
    nameVi: "Rừng Bắc-Tây & Hươu trên đồng",
    atlasRow: 0,
    atlasCol: 6,
    edges: ["forest", "meadow", "meadow", "forest"],
    forests: [fF("fo0", [0, 3], [0.28, 0.28])],
    rivers: [],
    lakes: [],
    meadows: [
      fM("f0", [2, 3], [0.84, 0.5]),
      fM("f1", [4, 5], [0.46, 0.82], { deer: 1 }),
    ],
  },
  {
    code: "HG_0_7",
    nameVi: "Rừng Đá Dựng Bắc-Tây",
    atlasRow: 0,
    atlasCol: 7,
    edges: ["forest", "meadow", "meadow", "forest"],
    forests: [fF("fo0", [0, 3], [0.3, 0.28], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [2, 3, 4, 5], [0.68, 0.72])],
  },
  {
    code: "HG_0_8",
    nameVi: "Sông uốn Đông-Nam & Hổ răng kiếm",
    atlasRow: 0,
    atlasCol: 8,
    edges: ["meadow", "river", "river", "meadow"],
    forests: [],
    rivers: [fR("r0", [1, 2], [0.46, 0.52])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 5, 6, 7], [0.22, 0.2], { tiger: 1 }),
      fM("f1", [3, 4], [0.84, 0.84]),
    ],
  },
  {
    code: "HG_0_9",
    nameVi: "Sông có cá uốn Đông-Nam & Hươu",
    atlasRow: 0,
    atlasCol: 9,
    edges: ["meadow", "river", "river", "meadow"],
    forests: [],
    rivers: [fR("r0", [1, 2], [0.46, 0.5], false, 1)],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 5, 6, 7], [0.82, 0.16], { deer: 1 }),
      fM("f1", [3, 4], [0.84, 0.84]),
    ],
  },

  // ==================== ROW 1 (1,0..1,9) ====================
  {
    code: "HG_1_0",
    nameVi: "Sông có 2 cá Bắc-Đông, Rừng Nam & Bò rừng",
    atlasRow: 1,
    atlasCol: 0,
    edges: ["river", "river", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.5, 0.84])],
    rivers: [fR("r0", [0, 1], [0.54, 0.44], false, 2)],
    lakes: [],
    meadows: [
      fM("f0", [1, 2], [0.84, 0.16]),
      fM("f1", [0, 6, 7], [0.2, 0.46], { aurochs: 1 }),
      fM("f2", [3], [0.9, 0.7]),
    ],
  },
  {
    code: "HG_1_1",
    nameVi: "Hồ cá (1 cá) 3 sông & Rừng Bắc",
    atlasRow: 1,
    atlasCol: 1,
    edges: ["forest", "river", "river", "river"],
    forests: [fF("fo0", [0], [0.5, 0.14])],
    ...lakeRivers("l0", [1, 2, 3], 1, [0.5, 0.56]),
    meadows: [
      fM("f0", [7], [0.16, 0.34]),
      fM("f1", [2], [0.84, 0.34]),
      fM("f2", [3, 4], [0.82, 0.84]),
      fM("f3", [5, 6], [0.18, 0.84]),
    ],
  },
  {
    code: "HG_1_2",
    nameVi: "Hồ cá (1 cá) 3 sông & Hươu",
    atlasRow: 1,
    atlasCol: 2,
    edges: ["river", "river", "meadow", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 3], 1, [0.5, 0.48]),
    meadows: [
      fM("f0", [0, 7], [0.18, 0.18]),
      fM("f1", [1, 2], [0.82, 0.18]),
      fM("f2", [3, 4, 5, 6], [0.76, 0.82], { deer: 1 }),
    ],
  },
  {
    code: "HG_1_3",
    nameVi: "Hồ 2 cá 3 sông",
    atlasRow: 1,
    atlasCol: 3,
    edges: ["river", "river", "river", "meadow"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 2], 2, [0.46, 0.5]),
    meadows: [
      fM("f0", [0, 5, 6, 7], [0.2, 0.5]),
      fM("f1", [1, 2], [0.82, 0.18]),
      fM("f2", [3, 4], [0.82, 0.82]),
    ],
  },
  {
    code: "HG_1_4",
    nameVi: "Rừng Đá Dựng Bắc-Tây & Hổ răng kiếm",
    atlasRow: 1,
    atlasCol: 4,
    edges: ["forest", "meadow", "meadow", "forest"],
    forests: [fF("fo0", [0, 3], [0.3, 0.28], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [2, 3, 4, 5], [0.74, 0.78], { tiger: 1 })],
  },
  {
    code: "HG_1_5",
    nameVi: "Rừng Đá Dựng Nam-Tây & Hươu",
    atlasRow: 1,
    atlasCol: 5,
    edges: ["meadow", "meadow", "forest", "forest"],
    forests: [fF("fo0", [2, 3], [0.3, 0.72], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 2, 3], [0.74, 0.24], { deer: 1 })],
  },
  {
    code: "HG_1_6",
    nameVi: "Sông uốn Đông-Nam & Bò rừng",
    atlasRow: 1,
    atlasCol: 6,
    edges: ["meadow", "river", "river", "meadow"],
    forests: [],
    rivers: [fR("r0", [1, 2], [0.34, 0.48])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 5, 6, 7], [0.24, 0.22]),
      fM("f1", [3, 4], [0.62, 0.6], { aurochs: 1 }),
    ],
  },
  {
    code: "HG_1_7",
    nameVi: "Sông Bắc-Tây, Rừng Nam & Bò rừng",
    atlasRow: 1,
    atlasCol: 7,
    edges: ["river", "meadow", "forest", "river"],
    forests: [fF("fo0", [2], [0.5, 0.84])],
    rivers: [fR("r0", [0, 3], [0.36, 0.38])],
    lakes: [],
    meadows: [
      fM("f0", [0, 7], [0.16, 0.16]),
      fM("f1", [1, 2, 3, 6], [0.76, 0.42], { aurochs: 1 }),
    ],
  },
  {
    code: "HG_1_8",
    nameVi: "Sông Bắc-Đông, Rừng Đá Dựng & Bò rừng",
    atlasRow: 1,
    atlasCol: 8,
    edges: ["river", "river", "forest", "forest"],
    forests: [fF("fo0", [2, 3], [0.22, 0.8], 1)],
    rivers: [fR("r0", [0, 1], [0.68, 0.28])],
    lakes: [],
    meadows: [
      fM("f0", [1, 2], [0.86, 0.16]),
      fM("f1", [0, 3], [0.46, 0.36], { aurochs: 1 }),
    ],
  },
  {
    code: "HG_1_9",
    nameVi: "Hồ cá (1 cá), Ma mút & Hươu",
    atlasRow: 1,
    atlasCol: 9,
    edges: ["river", "river", "meadow", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 3], 1, [0.58, 0.68]),
    meadows: [
      fM("f0", [0, 7], [0.26, 0.54], { mammoth: 1 }),
      fM("f1", [1, 2], [0.8, 0.24], { deer: 1 }),
      fM("f2", [3, 4, 5, 6], [0.45, 0.88]),
    ],
  },

  // ==================== ROW 2 (2,0..2,9) ====================
  {
    code: "HG_2_0",
    nameVi: "Hồ cá (1 cá) 3 sông & Hổ răng kiếm",
    atlasRow: 2,
    atlasCol: 0,
    edges: ["river", "river", "river", "meadow"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 2], 1, [0.46, 0.5]),
    meadows: [
      fM("f0", [0, 5, 6, 7], [0.2, 0.82], { tiger: 1 }),
      fM("f1", [1, 2], [0.84, 0.18]),
      fM("f2", [3, 4], [0.84, 0.84]),
    ],
  },
  {
    code: "HG_2_1",
    nameVi: "Hồ cá (1 cá) 3 sông & Hươu",
    atlasRow: 2,
    atlasCol: 1,
    edges: ["river", "river", "meadow", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 3], 1, [0.5, 0.46]),
    meadows: [
      fM("f0", [0, 7], [0.18, 0.18]),
      fM("f1", [1, 2], [0.84, 0.18]),
      fM("f2", [3, 4, 5, 6], [0.22, 0.84], { deer: 1 }),
    ],
  },
  {
    code: "HG_2_2",
    nameVi: "Rừng Đá Dựng Bắc-Tây & Hổ răng kiếm",
    atlasRow: 2,
    atlasCol: 2,
    edges: ["forest", "meadow", "meadow", "forest"],
    forests: [fF("fo0", [0, 3], [0.3, 0.28], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [2, 3, 4, 5], [0.72, 0.74], { tiger: 1 })],
  },
  {
    code: "HG_2_3",
    nameVi: "Hồ cá (1 cá) Bắc-Tây, Rừng Nam & Bò rừng",
    atlasRow: 2,
    atlasCol: 3,
    edges: ["river", "meadow", "forest", "river"],
    forests: [fF("fo0", [2], [0.46, 0.82])],
    ...lakeRivers("l0", [0, 3], 1, [0.44, 0.34]),
    meadows: [
      fM("f0", [0, 7], [0.16, 0.16]),
      fM("f1", [1, 2, 3], [0.76, 0.42], { aurochs: 1 }),
      fM("f2", [6], [0.14, 0.66]),
    ],
  },
  {
    code: "HG_2_4",
    nameVi: "Sông uốn Bắc-Đông, Rừng Nam & Hươu",
    atlasRow: 2,
    atlasCol: 4,
    edges: ["river", "river", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.5, 0.82])],
    rivers: [fR("r0", [0, 1], [0.54, 0.44])],
    lakes: [],
    meadows: [
      fM("f0", [1, 2], [0.52, 0.16], { deer: 1 }),
      fM("f1", [0, 3, 6, 7], [0.2, 0.45]),
    ],
  },
  {
    code: "HG_2_5",
    nameVi: "Sông Bắc-Tây & Hai rừng Đông-Nam tách biệt",
    atlasRow: 2,
    atlasCol: 5,
    edges: ["river", "forest", "forest", "river"],
    forests: [
      fF("fo0", [1], [0.86, 0.44]),
      fF("fo1", [2], [0.46, 0.86]),
    ],
    rivers: [fR("r0", [0, 3], [0.34, 0.34])],
    lakes: [],
    meadows: [
      fM("f0", [0, 7], [0.16, 0.16]),
      fM("f1", [1, 6], [0.68, 0.28]),
    ],
  },
  {
    code: "HG_2_6",
    nameVi: "Hồ cá (1 cá) 3 sông & Bò rừng",
    atlasRow: 2,
    atlasCol: 6,
    edges: ["meadow", "river", "river", "river"],
    forests: [],
    ...lakeRivers("l0", [1, 2, 3], 1, [0.5, 0.56]),
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.76, 0.18], { aurochs: 1 }),
      fM("f1", [3, 4], [0.84, 0.84]),
      fM("f2", [5, 6], [0.18, 0.84]),
    ],
  },
  {
    code: "HG_2_7",
    nameVi: "Hồ cá (1 cá) Bắc-Nam, Rừng Đông & Hươu",
    atlasRow: 2,
    atlasCol: 7,
    edges: ["river", "forest", "river", "meadow"],
    forests: [fF("fo0", [1], [0.84, 0.5])],
    ...lakeRivers("l0", [0, 2], 1, [0.46, 0.5]),
    meadows: [
      fM("f0", [0, 5, 6, 7], [0.18, 0.5]),
      fM("f1", [1], [0.68, 0.16], { deer: 1 }),
      fM("f2", [4], [0.68, 0.88]),
    ],
  },
  {
    code: "HG_2_8",
    nameVi: "Hồ cá (1 cá) 3 sông",
    atlasRow: 2,
    atlasCol: 8,
    edges: ["river", "river", "meadow", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 3], 1, [0.5, 0.46]),
    meadows: [
      fM("f0", [0, 7], [0.18, 0.18]),
      fM("f1", [1, 2], [0.84, 0.18]),
      fM("f2", [3, 4, 5, 6], [0.5, 0.84]),
    ],
  },
  {
    code: "HG_2_9",
    nameVi: "Sông Đông-Nam, Rừng Tây & Hươu",
    atlasRow: 2,
    atlasCol: 9,
    edges: ["meadow", "river", "river", "forest"],
    forests: [fF("fo0", [3], [0.16, 0.5])],
    rivers: [fR("r0", [1, 2], [0.48, 0.45])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 5], [0.52, 0.18]),
      fM("f1", [3, 4], [0.84, 0.84], { deer: 1 }),
    ],
  },

  // ==================== ROW 3 (3,0..3,9) ====================
  {
    code: "HG_3_0",
    nameVi: "Sông có cá Đông-Nam & Rừng Bắc",
    atlasRow: 3,
    atlasCol: 0,
    edges: ["forest", "river", "river", "meadow"],
    forests: [fF("fo0", [0], [0.5, 0.16])],
    rivers: [fR("r0", [1, 2], [0.66, 0.66], false, 1)],
    lakes: [],
    meadows: [
      fM("f0", [2, 5, 6, 7], [0.22, 0.56]),
      fM("f1", [3, 4], [0.84, 0.84]),
    ],
  },
  {
    code: "HG_3_1",
    nameVi: "Sông Đông-Nam & Rừng Đá Dựng Bắc-Tây",
    atlasRow: 3,
    atlasCol: 1,
    edges: ["forest", "river", "river", "forest"],
    forests: [fF("fo0", [0, 3], [0.28, 0.28], 1)],
    rivers: [fR("r0", [1, 2], [0.68, 0.68])],
    lakes: [],
    meadows: [
      fM("f0", [2, 5], [0.44, 0.62]),
      fM("f1", [3, 4], [0.84, 0.84]),
    ],
  },
  {
    code: "HG_3_2",
    nameVi: "Hồ cá (1 cá) Đông & Rừng Đá Dựng Nam-Tây",
    atlasRow: 3,
    atlasCol: 2,
    edges: ["meadow", "river", "forest", "forest"],
    forests: [fF("fo0", [2, 3], [0.28, 0.72], 1)],
    ...lakeRivers("l0", [1], 1, [0.54, 0.44]),
    meadows: [
      fM("f0", [0, 1, 2], [0.68, 0.18]),
      fM("f1", [3], [0.86, 0.72]),
    ],
  },
  {
    code: "HG_3_3",
    nameVi: "Hồ 3 cá Đông-Tây & Rừng Bắc",
    atlasRow: 3,
    atlasCol: 3,
    edges: ["forest", "river", "meadow", "river"],
    forests: [fF("fo0", [0], [0.5, 0.16])],
    ...lakeRivers("l0", [1, 3], 3, [0.52, 0.56]),
    meadows: [
      fM("f0", [7], [0.16, 0.34]),
      fM("f1", [2], [0.84, 0.34]),
      fM("f2", [3, 4, 5, 6], [0.5, 0.86]),
    ],
  },
  {
    code: "HG_3_4",
    nameVi: "Hồ 2 cá Tây & Rừng Đông-Nam",
    atlasRow: 3,
    atlasCol: 4,
    edges: ["meadow", "forest", "forest", "river"],
    forests: [fF("fo0", [1, 2], [0.72, 0.74])],
    ...lakeRivers("l0", [3], 2, [0.54, 0.46]),
    meadows: [
      fM("f0", [0, 1, 7], [0.52, 0.16]),
      fM("f1", [6], [0.16, 0.74]),
    ],
  },
  {
    code: "HG_3_5",
    nameVi: "Hồ cá (1 cá) Bắc, Rừng Nam & Hổ răng kiếm",
    atlasRow: 3,
    atlasCol: 5,
    edges: ["river", "meadow", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.5, 0.84])],
    ...lakeRivers("l0", [0], 1, [0.52, 0.5]),
    meadows: [
      fM("f0", [0, 6, 7], [0.18, 0.48]),
      fM("f1", [1, 2, 3], [0.8, 0.22], { tiger: 1 }),
    ],
  },
  {
    code: "HG_3_6",
    nameVi: "Hồ cá (1 cá) Nam & Đại Rừng Đá Dựng",
    atlasRow: 3,
    atlasCol: 6,
    edges: ["forest", "forest", "river", "forest"],
    forests: [fF("fo0", [0, 1, 3], [0.52, 0.24], 1)],
    ...lakeRivers("l0", [2], 1, [0.46, 0.58]),
    meadows: [
      fM("f0", [4], [0.7, 0.88]),
      fM("f1", [5], [0.28, 0.88]),
    ],
  },
  {
    code: "HG_3_7",
    nameVi: "Hồ 2 cá Bắc & Đại Rừng Đá Dựng",
    atlasRow: 3,
    atlasCol: 7,
    edges: ["river", "forest", "forest", "forest"],
    forests: [fF("fo0", [1, 2, 3], [0.72, 0.64], 1)],
    ...lakeRivers("l0", [0], 2, [0.5, 0.42]),
    meadows: [
      fM("f0", [0], [0.3, 0.14]),
      fM("f1", [1], [0.72, 0.14]),
    ],
  },
  {
    code: "HG_3_8",
    nameVi: "Sông thẳng có cá & Hai rừng Đông-Tây",
    atlasRow: 3,
    atlasCol: 8,
    edges: ["river", "forest", "river", "forest"],
    forests: [
      fF("fo0", [1], [0.84, 0.5]),
      fF("fo1", [3], [0.16, 0.5]),
    ],
    rivers: [fR("r0", [0, 2], [0.5, 0.5], false, 1)],
    lakes: [],
    meadows: [
      fM("f0", [0, 5], [0.34, 0.5]),
      fM("f1", [1, 4], [0.66, 0.5]),
    ],
  },
  {
    code: "HG_3_9",
    nameVi: "Sông thẳng giữa rừng & Hươu",
    atlasRow: 3,
    atlasCol: 9,
    edges: ["river", "forest", "river", "forest"],
    forests: [
      fF("fo0", [1], [0.84, 0.44]),
      fF("fo1", [3], [0.16, 0.44]),
    ],
    rivers: [fR("r0", [0, 2], [0.5, 0.5])],
    lakes: [],
    meadows: [
      fM("f0", [0, 5], [0.34, 0.5]),
      fM("f1", [1, 4], [0.74, 0.82], { deer: 1 }),
    ],
  },

  // ==================== ROW 4 (4,0..4,9) ====================
  {
    code: "HG_4_0",
    nameVi: "Sông thẳng giữa hai rừng & Hổ răng kiếm",
    atlasRow: 4,
    atlasCol: 0,
    edges: ["river", "forest", "river", "forest"],
    forests: [
      fF("fo0", [1], [0.86, 0.52]),
      fF("fo1", [3], [0.14, 0.52]),
    ],
    rivers: [fR("r0", [0, 2], [0.52, 0.5])],
    lakes: [],
    meadows: [
      fM("f0", [0, 5], [0.28, 0.24], { tiger: 1 }),
      fM("f1", [1, 4], [0.7, 0.24]),
    ],
  },
  {
    code: "HG_4_1",
    nameVi: "Đại Rừng Đá Dựng & Đồng Nam có Hươu",
    atlasRow: 4,
    atlasCol: 1,
    edges: ["forest", "forest", "meadow", "forest"],
    forests: [fF("fo0", [0, 1, 3], [0.5, 0.28], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5], [0.58, 0.78], { deer: 1 })],
  },
  {
    code: "HG_4_2",
    nameVi: "Đại Rừng Đá Dựng 3 mặt & Đồng Tây",
    atlasRow: 4,
    atlasCol: 2,
    edges: ["forest", "forest", "forest", "meadow"],
    forests: [fF("fo0", [0, 1, 2], [0.72, 0.34], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [6, 7], [0.22, 0.52])],
  },
  {
    code: "HG_4_3",
    nameVi: "Rừng Đá Dựng Bắc-Đông & Đồng Nam-Tây",
    atlasRow: 4,
    atlasCol: 3,
    edges: ["forest", "forest", "meadow", "meadow"],
    forests: [fF("fo0", [0, 1], [0.7, 0.28], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5, 6, 7], [0.32, 0.72])],
  },
  {
    code: "HG_4_4",
    nameVi: "Rừng Đá Dựng Đông-Nam & Đồng Bắc-Tây",
    atlasRow: 4,
    atlasCol: 4,
    edges: ["meadow", "forest", "forest", "meadow"],
    forests: [fF("fo0", [1, 2], [0.64, 0.68], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 6, 7], [0.28, 0.28])],
  },
  {
    code: "HG_4_5",
    nameVi: "Rừng Đá Dựng Nam-Tây & Bò rừng",
    atlasRow: 4,
    atlasCol: 5,
    edges: ["meadow", "meadow", "forest", "forest"],
    forests: [fF("fo0", [2, 3], [0.36, 0.68], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 2, 3], [0.76, 0.24], { aurochs: 1 })],
  },
  {
    code: "HG_4_6",
    nameVi: "Rừng Đá Dựng Đông-Nam",
    atlasRow: 4,
    atlasCol: 6,
    edges: ["meadow", "forest", "forest", "meadow"],
    forests: [fF("fo0", [1, 2], [0.68, 0.68], 1)],
    rivers: [],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 6, 7], [0.26, 0.24]),
    ],
  },
  {
    code: "HG_4_7",
    nameVi: "Cầu rừng Đá Dựng Đông-Tây & Hươu",
    atlasRow: 4,
    atlasCol: 7,
    edges: ["meadow", "forest", "meadow", "forest"],
    forests: [fF("fo0", [1, 3], [0.46, 0.48], 1)],
    rivers: [],
    lakes: [],
    meadows: [
      fM("f0", [0, 1], [0.5, 0.16]),
      fM("f1", [4, 5], [0.52, 0.84], { deer: 1 }),
    ],
  },
  {
    code: "HG_4_8",
    nameVi: "Suối Đá Dựng tuôn Tây & Đại rừng",
    atlasRow: 4,
    atlasCol: 8,
    edges: ["forest", "forest", "forest", "river"],
    forests: [fF("fo0", [0, 1, 2], [0.68, 0.48], 1)],
    rivers: [fR("r0", [3], [0.28, 0.62], true)],
    lakes: [],
    meadows: [
      fM("f0", [7], [0.18, 0.34]),
      fM("f1", [6], [0.2, 0.76]),
    ],
  },
  {
    code: "HG_4_9",
    nameVi: "Sông Đông-Nam, Rừng Đá Dựng Bắc-Tây & Hươu",
    atlasRow: 4,
    atlasCol: 9,
    edges: ["forest", "river", "river", "forest"],
    forests: [fF("fo0", [0, 3], [0.3, 0.28], 1)],
    rivers: [fR("r0", [1, 2], [0.54, 0.56])],
    lakes: [],
    meadows: [
      fM("f0", [2, 5], [0.44, 0.68]),
      fM("f1", [3, 4], [0.84, 0.72], { deer: 1 }),
    ],
  },

  // ==================== ROW 5 (5,0..5,9) ====================
  {
    code: "HG_5_0",
    nameVi: "Hồ 2 cá Nam, Suối Bắc & Cầu Rừng Đá Dựng",
    atlasRow: 5,
    atlasCol: 0,
    edges: ["river", "forest", "river", "forest"],
    forests: [fF("fo0", [1, 3], [0.64, 0.36], 1)],
    lakes: [fL("l0", [2], 2, [0.4, 0.72])],
    rivers: [
      fR("r0", [0], [0.52, 0.14], true),
      fR("r1", [2], [0.46, 0.9], true, 0, "l0"),
    ],
    meadows: [
      fM("f0", [0], [0.34, 0.12]),
      fM("f1", [1], [0.7, 0.12]),
      fM("f2", [4], [0.74, 0.86]),
      fM("f3", [5], [0.2, 0.86]),
    ],
  },
  {
    code: "HG_5_1",
    nameVi: "Hai Suối Bắc-Đông & Rừng Đá Dựng Nam-Tây",
    atlasRow: 5,
    atlasCol: 1,
    edges: ["river", "river", "forest", "forest"],
    forests: [fF("fo0", [2, 3], [0.28, 0.7], 1)],
    rivers: [
      fR("r0", [0], [0.46, 0.24], true),
      fR("r1", [1], [0.78, 0.56], true),
    ],
    lakes: [],
    meadows: [
      fM("f0", [0], [0.24, 0.16]),
      fM("f1", [1, 2], [0.76, 0.22]),
      fM("f2", [3], [0.86, 0.72]),
    ],
  },
  {
    code: "HG_5_2",
    nameVi: "Sông Đông-Nam & Rừng Đá Dựng Bắc-Tây",
    atlasRow: 5,
    atlasCol: 2,
    edges: ["forest", "river", "river", "forest"],
    forests: [fF("fo0", [0, 3], [0.28, 0.3], 1)],
    rivers: [fR("r0", [1, 2], [0.56, 0.66])],
    lakes: [],
    meadows: [
      fM("f0", [2, 5], [0.46, 0.64]),
      fM("f1", [3, 4], [0.84, 0.84]),
    ],
  },
  {
    code: "HG_5_3",
    nameVi: "Hai rừng Đông-Tây tách biệt & Hươu",
    atlasRow: 5,
    atlasCol: 3,
    edges: ["meadow", "forest", "meadow", "forest"],
    forests: [
      fF("fo0", [1], [0.84, 0.42]),
      fF("fo1", [3], [0.16, 0.36]),
    ],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 4, 5], [0.5, 0.68], { deer: 1 })],
  },
  {
    code: "HG_5_4",
    nameVi: "Cầu rừng Đá Dựng Đông-Tây",
    atlasRow: 5,
    atlasCol: 4,
    edges: ["meadow", "forest", "meadow", "forest"],
    forests: [fF("fo0", [1, 3], [0.56, 0.32], 1)],
    rivers: [],
    lakes: [],
    meadows: [
      fM("f0", [0, 1], [0.5, 0.14]),
      fM("f1", [4, 5], [0.5, 0.86]),
    ],
  },
  {
    code: "HG_5_5",
    nameVi: "Cầu rừng Đá Dựng Đông-Tây",
    atlasRow: 5,
    atlasCol: 5,
    edges: ["meadow", "forest", "meadow", "forest"],
    forests: [fF("fo0", [1, 3], [0.48, 0.5], 1)],
    rivers: [],
    lakes: [],
    meadows: [
      fM("f0", [0, 1], [0.5, 0.14]),
      fM("f1", [4, 5], [0.5, 0.86]),
    ],
  },
  {
    code: "HG_5_6",
    nameVi: "Rừng Đá Dựng Bắc-Đông & Đồng Nam-Tây có Hươu",
    atlasRow: 5,
    atlasCol: 6,
    edges: ["forest", "forest", "meadow", "meadow"],
    forests: [fF("fo0", [0, 1], [0.72, 0.28], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5, 6, 7], [0.24, 0.72], { deer: 1 })],
  },
  {
    code: "HG_5_7",
    nameVi: "Thảo nguyên Voi Ma Mút",
    atlasRow: 5,
    atlasCol: 7,
    edges: ["meadow", "meadow", "meadow", "meadow"],
    forests: [],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 2, 3, 4, 5, 6, 7], [0.48, 0.5], { mammoth: 1 })],
  },
  {
    code: "HG_5_8",
    nameVi: "Thảo nguyên Hươu",
    atlasRow: 5,
    atlasCol: 8,
    edges: ["meadow", "meadow", "meadow", "meadow"],
    forests: [],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 2, 3, 4, 5, 6, 7], [0.46, 0.42], { deer: 1 })],
  },
  {
    code: "HG_5_9",
    nameVi: "Sông uốn Đông-Tây & Voi Ma Mút",
    atlasRow: 5,
    atlasCol: 9,
    edges: ["meadow", "river", "meadow", "river"],
    forests: [],
    rivers: [fR("r0", [1, 3], [0.5, 0.44])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.5, 0.16]),
      fM("f1", [3, 4, 5, 6], [0.68, 0.78], { mammoth: 1 }),
    ],
  },

  // ==================== ROW 6 (6,0..6,9) ====================
  {
    code: "HG_6_0",
    nameVi: "Sông uốn Đông-Tây & Hươu Bắc",
    atlasRow: 6,
    atlasCol: 0,
    edges: ["meadow", "river", "meadow", "river"],
    forests: [],
    rivers: [fR("r0", [1, 3], [0.5, 0.56])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.52, 0.2], { deer: 1 }),
      fM("f1", [3, 4, 5, 6], [0.5, 0.84]),
    ],
  },
  {
    code: "HG_6_1",
    nameVi: "Sông uốn Đông-Tây & Bò rừng Bắc",
    atlasRow: 6,
    atlasCol: 1,
    edges: ["meadow", "river", "meadow", "river"],
    forests: [],
    rivers: [fR("r0", [1, 3], [0.5, 0.56])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.44, 0.2], { aurochs: 1 }),
      fM("f1", [3, 4, 5, 6], [0.5, 0.84]),
    ],
  },
  {
    code: "HG_6_2",
    nameVi: "Suối nguồn rừng Nam & Sông Bắc",
    atlasRow: 6,
    atlasCol: 2,
    edges: ["river", "meadow", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.5, 0.84])],
    rivers: [fR("r0", [0], [0.44, 0.34], true)],
    lakes: [],
    meadows: [
      fM("f0", [0, 6, 7], [0.22, 0.44]),
      fM("f1", [1, 2, 3], [0.82, 0.46]),
    ],
  },
  {
    code: "HG_6_3",
    nameVi: "Hai rừng Bắc-Đông tách biệt & Đồng có Hươu",
    atlasRow: 6,
    atlasCol: 3,
    edges: ["forest", "forest", "meadow", "meadow"],
    forests: [
      fF("fo0", [0], [0.48, 0.16]),
      fF("fo1", [1], [0.86, 0.52]),
    ],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5, 6, 7], [0.36, 0.68], { deer: 1 })],
  },
  {
    code: "HG_6_4",
    nameVi: "Suối Đá Dựng Bắc-Đông tuôn Nam",
    atlasRow: 6,
    atlasCol: 4,
    edges: ["forest", "forest", "river", "meadow"],
    forests: [fF("fo0", [0, 1], [0.68, 0.28], 1)],
    rivers: [fR("r0", [2], [0.54, 0.72], true)],
    lakes: [],
    meadows: [
      fM("f0", [5, 6, 7], [0.24, 0.62]),
      fM("f1", [4], [0.82, 0.86]),
    ],
  },
  {
    code: "HG_6_5",
    nameVi: "Cầu rừng Đá Dựng Đông-Tây & Hươu",
    atlasRow: 6,
    atlasCol: 5,
    edges: ["meadow", "forest", "meadow", "forest"],
    forests: [fF("fo0", [1, 3], [0.52, 0.48], 1)],
    rivers: [],
    lakes: [],
    meadows: [
      fM("f0", [0, 1], [0.26, 0.16], { deer: 1 }),
      fM("f1", [4, 5], [0.5, 0.86]),
    ],
  },
  {
    code: "HG_6_6",
    nameVi: "Rừng Bắc & Đồng rộng có Hươu",
    atlasRow: 6,
    atlasCol: 6,
    edges: ["forest", "meadow", "meadow", "meadow"],
    forests: [fF("fo0", [0], [0.5, 0.2])],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [2, 3, 4, 5, 6, 7], [0.56, 0.7], { deer: 1 })],
  },
  {
    code: "HG_6_7",
    nameVi: "Rừng Nam & Đồng rộng có Bò rừng",
    atlasRow: 6,
    atlasCol: 7,
    edges: ["meadow", "meadow", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.5, 0.84])],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 2, 3, 6, 7], [0.56, 0.34], { aurochs: 1 })],
  },
  {
    code: "HG_6_8",
    nameVi: "Sông thẳng có cá, hai rừng Đông-Tây & Hươu",
    atlasRow: 6,
    atlasCol: 8,
    edges: ["river", "forest", "river", "forest"],
    forests: [
      fF("fo0", [1], [0.86, 0.4]),
      fF("fo1", [3], [0.16, 0.5]),
    ],
    rivers: [fR("r0", [0, 2], [0.48, 0.5], false, 1)],
    lakes: [],
    meadows: [
      fM("f0", [0, 5], [0.34, 0.5]),
      fM("f1", [1, 4], [0.74, 0.82], { deer: 1 }),
    ],
  },
  {
    code: "HG_6_9",
    nameVi: "Sông uốn Đông-Tây & Rừng Nam",
    atlasRow: 6,
    atlasCol: 9,
    edges: ["meadow", "river", "forest", "river"],
    forests: [fF("fo0", [2], [0.5, 0.84])],
    rivers: [fR("r0", [1, 3], [0.5, 0.44])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.5, 0.16]),
      fM("f1", [3, 6], [0.5, 0.64]),
    ],
  },

  // ==================== ROW 7 (7,0..7,7 + 7,9 START) ====================
  {
    code: "HG_7_0",
    nameVi: "Sông có cá Đông-Tây, Rừng Nam & Hươu",
    atlasRow: 7,
    atlasCol: 0,
    edges: ["meadow", "river", "forest", "river"],
    forests: [fF("fo0", [2], [0.5, 0.84])],
    rivers: [fR("r0", [1, 3], [0.5, 0.42], false, 1)],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.5, 0.14]),
      fM("f1", [3, 6], [0.22, 0.62], { deer: 1 }),
    ],
  },
  {
    code: "HG_7_1",
    nameVi: "Sông thẳng Bắc-Nam & Hươu Tây",
    atlasRow: 7,
    atlasCol: 1,
    edges: ["river", "meadow", "river", "meadow"],
    forests: [],
    rivers: [fR("r0", [0, 2], [0.52, 0.5])],
    lakes: [],
    meadows: [
      fM("f0", [0, 5, 6, 7], [0.24, 0.42], { deer: 1 }),
      fM("f1", [1, 2, 3, 4], [0.8, 0.5]),
    ],
  },
  {
    code: "HG_7_2",
    nameVi: "Sông uốn Đông-Tây (Hươu & Hổ răng kiếm)",
    atlasRow: 7,
    atlasCol: 2,
    edges: ["meadow", "river", "meadow", "river"],
    forests: [],
    rivers: [fR("r0", [1, 3], [0.5, 0.46])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.34, 0.22], { deer: 1 }),
      fM("f1", [3, 4, 5, 6], [0.64, 0.82], { tiger: 1 }),
    ],
  },
  {
    code: "HG_7_3",
    nameVi: "Sông uốn Đông-Tây & Hổ răng kiếm Nam",
    atlasRow: 7,
    atlasCol: 3,
    edges: ["meadow", "river", "meadow", "river"],
    forests: [],
    rivers: [fR("r0", [1, 3], [0.5, 0.56])],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 7], [0.5, 0.2]),
      fM("f1", [3, 4, 5, 6], [0.66, 0.82], { tiger: 1 }),
    ],
  },
  {
    code: "HG_7_4",
    nameVi: "Đại Rừng Đá Dựng & Hổ răng kiếm",
    atlasRow: 7,
    atlasCol: 4,
    edges: ["forest", "forest", "meadow", "forest"],
    forests: [fF("fo0", [0, 1, 3], [0.5, 0.3], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5], [0.36, 0.82], { tiger: 1 })],
  },
  {
    code: "HG_7_5",
    nameVi: "Đại Rừng Đá Dựng 3 mặt",
    atlasRow: 7,
    atlasCol: 5,
    edges: ["forest", "forest", "meadow", "forest"],
    forests: [fF("fo0", [0, 1, 3], [0.5, 0.3], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5], [0.5, 0.82])],
  },
  {
    code: "HG_7_6",
    nameVi: "Đại Rừng Đá Dựng (vòng đá cổ)",
    atlasRow: 7,
    atlasCol: 6,
    edges: ["forest", "forest", "meadow", "forest"],
    forests: [fF("fo0", [0, 1, 3], [0.5, 0.3], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5], [0.5, 0.82])],
  },
  {
    code: "HG_7_7",
    nameVi: "Rừng Đông & Đồng rộng có Voi Ma Mút",
    atlasRow: 7,
    atlasCol: 7,
    edges: ["meadow", "forest", "meadow", "meadow"],
    forests: [fF("fo0", [1], [0.86, 0.5])],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 4, 5, 6, 7], [0.4, 0.68], { mammoth: 1 })],
  },
  // Start Tile (7,9): N=meadow (aurochs), E=forest (menhir), S=forest, W=river -> Lake(1 fish)
  {
    code: "HG_START",
    nameVi: "Mảnh Khởi Đầu (Hồ Cá & Đá Dựng)",
    atlasRow: 7,
    atlasCol: 9,
    isStart: true,
    edges: ["meadow", "forest", "forest", "river"],
    forests: [fF("fo0", [1, 2], [0.76, 0.64], 1)],
    ...lakeRivers("l0", [3], 1, [0.46, 0.56]),
    meadows: [
      fM("f0", [0, 1, 7], [0.34, 0.16], { aurochs: 1 }),
      fM("f1", [6], [0.14, 0.74]),
    ],
  },

  // ==================== MENHIR BONUS TILES (16 tiles: 8,1..9,6) ====================
  {
    code: "HG_M_RAFT",
    nameVi: "Bè Gỗ Menhir (+1đ mỗi Hồ sông cuối trận)",
    atlasRow: 8,
    atlasCol: 1,
    isMenhir: true,
    special: "raft",
    edges: ["river", "river", "meadow", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 3], 1, [0.48, 0.5]),
    meadows: [
      fM("f0", [0, 7], [0.18, 0.18]),
      fM("f1", [1, 2], [0.82, 0.18]),
      fM("f2", [3, 4, 5, 6], [0.5, 0.84]),
    ],
  },
  {
    code: "HG_M_HUNT_TRAP",
    nameVi: "Bẫy Thú Menhir (Ăn ngay thú 8 ô xung quanh)",
    atlasRow: 8,
    atlasCol: 2,
    isMenhir: true,
    special: "hunting_trap",
    edges: ["forest", "meadow", "meadow", "meadow"],
    forests: [fF("fo0", [0], [0.5, 0.16])],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [2, 3, 4, 5, 6, 7], [0.5, 0.64])],
  },
  {
    code: "HG_M_8_3",
    nameVi: "Rừng Đá Dựng Nam-Đông, Ma Mút & Hổ",
    atlasRow: 8,
    atlasCol: 3,
    isMenhir: true,
    edges: ["meadow", "forest", "forest", "meadow"],
    forests: [fF("fo0", [1, 2], [0.68, 0.68], 1)],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 6, 7], [0.34, 0.24], { mammoth: 1, tiger: 1 })],
  },
  {
    code: "HG_M_MUSH_FOREST",
    nameVi: "Rừng Nấm Menhir (+3đ nấm khi hoàn thành rừng)",
    atlasRow: 8,
    atlasCol: 4,
    isMenhir: true,
    special: "mushrooms",
    edges: ["forest", "forest", "river", "forest"],
    forests: [fF("fo0", [0, 1, 3], [0.48, 0.42], 0, 1)],
    rivers: [fR("r0", [2], [0.5, 0.84], true)],
    lakes: [],
    meadows: [
      fM("f0", [4], [0.7, 0.88]),
      fM("f1", [5], [0.3, 0.88]),
    ],
  },
  {
    code: "HG_M_8_5",
    nameVi: "Sông Bắc-Đông, Rừng Nam & Voi Ma Mút",
    atlasRow: 8,
    atlasCol: 5,
    isMenhir: true,
    edges: ["river", "river", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.45, 0.84])],
    rivers: [fR("r0", [0, 1], [0.34, 0.56])],
    lakes: [],
    meadows: [
      fM("f0", [1, 2], [0.76, 0.26], { mammoth: 1 }),
      fM("f1", [0, 3, 6, 7], [0.18, 0.44]),
    ],
  },
  {
    code: "HG_M_WILDFIRE",
    nameVi: "Lửa Rừng Menhir (Xua tan toàn bộ Hổ trên đồng)",
    atlasRow: 8,
    atlasCol: 6,
    isMenhir: true,
    special: "wildfire",
    edges: ["meadow", "meadow", "meadow", "meadow"],
    forests: [],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [0, 1, 2, 3, 4, 5, 6, 7], [0.5, 0.72])],
  },
  {
    code: "HG_M_8_7",
    nameVi: "Hồ cá (1 cá) 3 sông, Bò rừng & Hổ",
    atlasRow: 8,
    atlasCol: 7,
    isMenhir: true,
    edges: ["river", "river", "river", "meadow"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 2], 1, [0.54, 0.5]),
    meadows: [
      fM("f0", [0, 5, 6, 7], [0.22, 0.78], { aurochs: 1 }),
      fM("f1", [1, 2], [0.84, 0.18]),
      fM("f2", [3, 4], [0.84, 0.84], { tiger: 1 }),
    ],
  },
  {
    code: "HG_M_8_8",
    nameVi: "Rừng Nam, Voi Ma Mút & Bò rừng",
    atlasRow: 8,
    atlasCol: 8,
    isMenhir: true,
    edges: ["meadow", "meadow", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.52, 0.84])],
    rivers: [],
    lakes: [],
    meadows: [
      fM("f0", [0, 1, 2, 3, 6, 7], [0.5, 0.34], { mammoth: 1, aurochs: 1 }),
    ],
  },
  {
    code: "HG_M_8_9",
    nameVi: "Hồ 3 cá Bắc-Tây & Rừng Đông-Nam",
    atlasRow: 8,
    atlasCol: 9,
    isMenhir: true,
    edges: ["river", "forest", "forest", "river"],
    forests: [fF("fo0", [1, 2], [0.76, 0.76])],
    ...lakeRivers("l0", [0, 3], 3, [0.46, 0.5]),
    meadows: [
      fM("f0", [0, 7], [0.16, 0.16]),
      fM("f1", [1], [0.7, 0.16]),
      fM("f2", [6], [0.18, 0.82]),
    ],
  },
  {
    code: "HG_M_PIT_TRAP",
    nameVi: "Hố Bẫy Menhir (Nhân đôi điểm thú 8 ô lân cận cuối trận)",
    atlasRow: 9,
    atlasCol: 0,
    isMenhir: true,
    special: "pit_trap",
    edges: ["forest", "forest", "meadow", "meadow"],
    forests: [fF("fo0", [0, 1], [0.7, 0.3])],
    rivers: [],
    lakes: [],
    meadows: [fM("f0", [4, 5, 6, 7], [0.28, 0.76])],
  },
  {
    code: "HG_M_LOGBOAT",
    nameVi: "Thuyền Độc Mộc Menhir (+2đ ngay mỗi Hồ trong hệ sông)",
    atlasRow: 9,
    atlasCol: 1,
    isMenhir: true,
    special: "logboat",
    edges: ["river", "river", "meadow", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 1, 3], 1, [0.5, 0.48]),
    meadows: [
      fM("f0", [0, 7], [0.18, 0.18]),
      fM("f1", [1, 2], [0.84, 0.18]),
      fM("f2", [3, 4, 5, 6], [0.5, 0.84]),
    ],
  },
  {
    code: "HG_M_9_2",
    nameVi: "Hai Hồ Sông 4 cá & 2 Hươu",
    atlasRow: 9,
    atlasCol: 2,
    isMenhir: true,
    edges: ["river", "river", "river", "river"],
    forests: [],
    lakes: [
      fL("l0", [0, 1], 2, [0.72, 0.28]),
      fL("l1", [2, 3], 2, [0.28, 0.72]),
    ],
    rivers: [
      fR("r0", [0], [0.5, 0.12], true, 0, "l0"),
      fR("r1", [1], [0.88, 0.5], true, 0, "l0"),
      fR("r2", [2], [0.5, 0.88], true, 0, "l1"),
      fR("r3", [3], [0.12, 0.5], true, 0, "l1"),
    ],
    meadows: [
      fM("f0", [1, 2], [0.84, 0.16]),
      fM("f1", [5, 6], [0.16, 0.84]),
      fM("f2", [0, 3, 4, 7], [0.5, 0.5], { deer: 2 }),
    ],
  },
  {
    code: "HG_M_9_3",
    nameVi: "Hồ 2 cá Bắc, Rừng Tây & Hươu",
    atlasRow: 9,
    atlasCol: 3,
    isMenhir: true,
    edges: ["river", "meadow", "meadow", "forest"],
    forests: [fF("fo0", [3], [0.16, 0.5])],
    ...lakeRivers("l0", [0], 2, [0.5, 0.56]),
    meadows: [
      fM("f0", [0], [0.34, 0.14]),
      fM("f1", [1, 2, 3, 4, 5], [0.78, 0.78], { deer: 1 }),
    ],
  },
  {
    code: "HG_M_9_4",
    nameVi: "Hồ cá (1 cá) Bắc-Tây, Voi Ma Mút & Bò rừng",
    atlasRow: 9,
    atlasCol: 4,
    isMenhir: true,
    edges: ["river", "meadow", "meadow", "river"],
    forests: [],
    ...lakeRivers("l0", [0, 3], 1, [0.52, 0.44]),
    meadows: [
      fM("f0", [0, 7], [0.18, 0.18]),
      fM("f1", [1, 2, 3, 4, 5, 6], [0.52, 0.8], { aurochs: 1, mammoth: 1 }),
    ],
  },
  {
    code: "HG_M_MUSH_LAKE",
    nameVi: "Hồ 2 cá & Rừng Nấm Menhir (+3đ nấm)",
    atlasRow: 9,
    atlasCol: 5,
    isMenhir: true,
    special: "mushrooms",
    edges: ["meadow", "forest", "forest", "river"],
    forests: [fF("fo0", [1, 2], [0.7, 0.74], 0, 1)],
    ...lakeRivers("l0", [3], 2, [0.48, 0.44]),
    meadows: [
      fM("f0", [0, 1, 7], [0.5, 0.16]),
      fM("f1", [6], [0.16, 0.74]),
    ],
  },
  {
    code: "HG_M_SHAMAN",
    nameVi: "Pháp Sư Menhir (Thu hồi 1 quân bất kỳ về tay)",
    atlasRow: 9,
    atlasCol: 6,
    isMenhir: true,
    special: "shaman",
    edges: ["river", "river", "forest", "meadow"],
    forests: [fF("fo0", [2], [0.34, 0.84])],
    rivers: [fR("r0", [0, 1], [0.68, 0.58], false, 1)],
    lakes: [],
    meadows: [
      fM("f0", [1, 2], [0.84, 0.16]),
      fM("f1", [0, 3, 6, 7], [0.28, 0.46]),
    ],
  },
];

export const HG_TILE_MAP: Record<string, HgTileTemplate> = Object.fromEntries(
  HG_TILE_TEMPLATES.map((t) => [t.code, t])
);

export const HG_START_TILE: HgTileTemplate = HG_TILE_MAP["HG_START"];

export const HG_REGULAR_TILES: HgTileTemplate[] = HG_TILE_TEMPLATES.filter(
  (t) => !t.isStart && !t.isMenhir
);

export const HG_MENHIR_TILES: HgTileTemplate[] = HG_TILE_TEMPLATES.filter(
  (t) => Boolean(t.isMenhir)
);

export function rotateEdge(edge: number, rot: number): number {
  return (edge + (rot & 3)) & 3;
}

export function rotateCorner(corner: number, rot: number): number {
  return (corner + (rot & 3) * 2) & 7;
}

export function rotateAnchor(
  anchor: [number, number],
  rot: number
): [number, number] {
  const [x, y] = anchor;
  switch (rot & 3) {
    case 1:
      return [1 - y, x];
    case 2:
      return [1 - x, 1 - y];
    case 3:
      return [y, 1 - x];
    default:
      return [x, y];
  }
}

export function getRotatedEdges(
  templateCode: string,
  rot: number
): [HgEdgeType, HgEdgeType, HgEdgeType, HgEdgeType] {
  const tpl = HG_TILE_MAP[templateCode];
  if (!tpl) return ["meadow", "meadow", "meadow", "meadow"];
  const r = rot & 3;
  return [
    tpl.edges[(4 - r) & 3],
    tpl.edges[(5 - r) & 3],
    tpl.edges[(6 - r) & 3],
    tpl.edges[(7 - r) & 3],
  ];
}
