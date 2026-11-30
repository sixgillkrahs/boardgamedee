import type {
  ArkBuildingKind,
  ArkMapDefinition,
  ArkMapHex,
  ArkMapId,
  HexBonusType,
  HexCoord,
  HexTerrain,
  PlacedBuilding,
} from "./types";

export const HEX_DIRS: readonly HexCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export function hexKey(c: HexCoord): string {
  return `${c.q},${c.r}`;
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -a.q - a.r - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
}

export function hexNeighbors(c: HexCoord): HexCoord[] {
  return HEX_DIRS.map((d) => ({ q: c.q + d.q, r: c.r + d.r }));
}

export function rotateHexCW(c: HexCoord, steps: number): HexCoord {
  const n = ((steps % 6) + 6) % 6;
  let q = c.q;
  let r = c.r;
  for (let i = 0; i < n; i++) {
    const nextQ = -r;
    const nextR = q + r;
    q = nextQ;
    r = nextR;
  }
  return { q, r };
}

export function flipHex(c: HexCoord): HexCoord {
  return { q: -c.q - c.r, r: c.r };
}

export interface BuildingShapeSpec {
  kind: ArkBuildingKind;
  nameVi: string;
  nameEn: string;
  size: number;
  cost: number;
  requiresUpgrade?: boolean;
  maxCapacity: number;
  /** Multiple canonical polyhex variants (each is list of relative HexCoord offsets from anchor 0,0) */
  variants: HexCoord[][];
}

export const BUILDING_SPECS: Record<ArkBuildingKind, BuildingShapeSpec> = {
  enclosure_1: {
    kind: "enclosure_1",
    nameVi: "Chuồng Cỡ 1",
    nameEn: "Size 1 Enclosure",
    size: 1,
    cost: 2,
    maxCapacity: 1,
    variants: [[{ q: 0, r: 0 }]],
  },
  enclosure_2: {
    kind: "enclosure_2",
    nameVi: "Chuồng Cỡ 2",
    nameEn: "Size 2 Enclosure",
    size: 2,
    cost: 4,
    maxCapacity: 1,
    variants: [
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
      ],
    ],
  },
  enclosure_3: {
    kind: "enclosure_3",
    nameVi: "Chuồng Cỡ 3",
    nameEn: "Size 3 Enclosure",
    size: 3,
    cost: 6,
    maxCapacity: 1,
    variants: [
      // Triangle
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 0, r: 1 },
      ],
      // Straight line
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 2, r: 0 },
      ],
      // Bent
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 1, r: -1 },
      ],
    ],
  },
  enclosure_4: {
    kind: "enclosure_4",
    nameVi: "Chuồng Cỡ 4",
    nameEn: "Size 4 Enclosure",
    size: 4,
    cost: 8,
    maxCapacity: 1,
    variants: [
      // Official Diamond (matches buildings-help)
      [
        { q: 0, r: 0 },
        { q: 1, r: -1 },
        { q: 1, r: 0 },
        { q: 2, r: -1 },
      ],
      // C-curve
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 2, r: 0 },
        { q: 0, r: 1 },
      ],
      // Straight 4
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 2, r: 0 },
        { q: 3, r: 0 },
      ],
    ],
  },
  enclosure_5: {
    kind: "enclosure_5",
    nameVi: "Chuồng Cỡ 5",
    nameEn: "Size 5 Enclosure",
    size: 5,
    cost: 10,
    maxCapacity: 1,
    variants: [
      // Official 5-hex cluster (matches buildings-help)
      [
        { q: 0, r: 0 },
        { q: 1, r: -1 },
        { q: 1, r: 0 },
        { q: 2, r: -1 },
        { q: 2, r: 0 },
      ],
      // Wide arc
      [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 2, r: 0 },
        { q: 0, r: 1 },
        { q: 1, r: 1 },
      ],
    ],
  },
  kiosk: {
    kind: "kiosk",
    nameVi: "Quầy Hàng (Kiosk)",
    nameEn: "Kiosk",
    size: 1,
    cost: 2,
    maxCapacity: 0,
    variants: [[{ q: 0, r: 0 }]],
  },
  pavilion: {
    kind: "pavilion",
    nameVi: "Vọng Lâu (Pavilion)",
    nameEn: "Pavilion",
    size: 1,
    cost: 2,
    maxCapacity: 0,
    variants: [[{ q: 0, r: 0 }]],
  },
  petting_zoo: {
    kind: "petting_zoo",
    nameVi: "Vườn Thú Cưng",
    nameEn: "Petting Zoo",
    size: 3,
    cost: 6,
    maxCapacity: 3,
    variants: [
      // Official 3-hex arch (matches buildings-help)
      [
        { q: 0, r: 0 },
        { q: 1, r: -1 },
        { q: 2, r: -1 },
      ],
    ],
  },
  reptile_house: {
    kind: "reptile_house",
    nameVi: "Nhà Bò Sát",
    nameEn: "Reptile House",
    size: 5,
    cost: 10,
    requiresUpgrade: true,
    maxCapacity: 5,
    variants: [
      // Official 5-hex H-shape (matches buildings-help)
      [
        { q: 0, r: 0 },
        { q: 0, r: 1 },
        { q: 1, r: 0 },
        { q: 2, r: -1 },
        { q: 2, r: 0 },
      ],
    ],
  },
  large_bird_aviary: {
    kind: "large_bird_aviary",
    nameVi: "Vườn Chim Lớn",
    nameEn: "Large Bird Aviary",
    size: 5,
    cost: 10,
    requiresUpgrade: true,
    maxCapacity: 5,
    variants: [
      // Official 5-hex shape (matches buildings-help)
      [
        { q: 0, r: 0 },
        { q: 0, r: 1 },
        { q: 1, r: 0 },
        { q: 1, r: 1 },
        { q: 2, r: -1 },
      ],
    ],
  },
};

export function getTransformedBuildingCells(
  kind: ArkBuildingKind,
  variantIndex: number,
  rotation: number,
  flipped: boolean,
  anchor: HexCoord
): HexCoord[] {
  const spec = BUILDING_SPECS[kind];
  const base = spec.variants[variantIndex % spec.variants.length] ?? spec.variants[0];
  return base.map((offset) => {
    const f = flipped ? flipHex(offset) : offset;
    const rot = rotateHexCW(f, rotation);
    return {
      q: anchor.q + rot.q,
      r: anchor.r + rot.r,
    };
  });
}

// Convert official Ark Nova 9-col x (6/7)-row flat-top grid (odd columns shifted up by 0.5 hex) to axial (q, r)
export function offsetToAxial(col: number, row: number): HexCoord {
  return {
    q: col,
    r: row - Math.ceil(col / 2),
  };
}

export function axialToOffset(c: HexCoord): { col: number; row: number } {
  return {
    col: c.q,
    row: c.r + Math.ceil(c.q / 2),
  };
}

export function getColRowCount(col: number): number {
  return col % 2 === 1 ? 7 : 6;
}

function buildOfficialArkMapGrid(
  overrides: Record<
    string,
    { terrain?: HexTerrain; bonus?: HexBonusType; requiresUpgrade?: boolean }
  >
): ArkMapHex[] {
  const hexes: ArkMapHex[] = [];
  for (let col = 0; col < 9; col++) {
    const rowsInCol = getColRowCount(col);
    for (let row = 0; row < rowsInCol; row++) {
      const { q, r } = offsetToAxial(col, row);
      const ov = overrides[`${col},${row}`];
      hexes.push({
        q,
        r,
        terrain: ov?.terrain ?? "grass",
        bonus: ov?.bonus ?? "none",
        requiresUpgrade: ov?.requiresUpgrade,
      });
    }
  }
  return hexes;
}

// Exact water & rock coordinates matching public/sprites/ark-nova-map-bg.webp (1024x890)
const BASE_BOARD_TERRAIN: Record<string, { terrain: HexTerrain }> = {
  "0,0": { terrain: "water" },
  "0,1": { terrain: "water" },
  "1,0": { terrain: "water" },
  "1,5": { terrain: "water" },
  "2,3": { terrain: "water" },
  "3,0": { terrain: "water" },
  "5,2": { terrain: "water" },
  "7,6": { terrain: "water" },
  "8,4": { terrain: "water" },
  "8,5": { terrain: "water" },
  "0,5": { terrain: "rock" },
  "1,6": { terrain: "rock" },
  "2,0": { terrain: "rock" },
  "3,1": { terrain: "rock" },
  "5,4": { terrain: "rock" },
  "5,6": { terrain: "rock" },
  "6,1": { terrain: "rock" },
  "6,4": { terrain: "rock" },
  "6,5": { terrain: "rock" },
};

export const ARK_MAPS: Record<ArkMapId, ArkMapDefinition> = {
  map_a: {
    id: "map_a",
    nameVi: "Bản Đồ A — Nhập Môn",
    nameEn: "Map A (Beginner)",
    subtitleVi: "Bố cục chính chủ Ark Nova giàu nguồn nước & đá cân bằng",
    specialPowerVi:
      "Bắt đầu thuận lợi với nhiều ô thưởng +5 Tiền, +1 X-Token và đường bờ nước rộng dễ xây chuồng lớn.",
    cols: 9,
    rows: 7,
    hexes: buildOfficialArkMapGrid({
      ...BASE_BOARD_TERRAIN,
      // Placement bonuses on buildable grass cells
      "4,0": { bonus: "money_5" },
      "5,0": { bonus: "reputation_1" },
      "7,0": { bonus: "x_token", requiresUpgrade: true },
      "0,3": { bonus: "card_snap" },
      "4,3": { bonus: "appeal_2" },
      "8,2": { bonus: "money_5" },
      "2,5": { bonus: "x_token" },
      "3,6": { bonus: "conservation_1", requiresUpgrade: true },
      "7,4": { bonus: "reputation_1" },
    }),
  },
  map_0: {
    id: "map_0",
    nameVi: "Bản Đồ 0 — Tiêu Chuẩn",
    nameEn: "Map 0 (Standard)",
    subtitleVi: "Bàn chơi tiêu chuẩn cân bằng tuyệt đối",
    specialPowerVi:
      "Bản đồ thi đấu tiêu chuẩn với phân bố Nước, Đá và ô thưởng đồng đều cho mọi chiến thuật.",
    cols: 9,
    rows: 7,
    hexes: buildOfficialArkMapGrid({
      ...BASE_BOARD_TERRAIN,
      "4,0": { bonus: "money_5" },
      "6,0": { bonus: "reputation_1" },
      "8,0": { bonus: "x_token" },
      "0,2": { bonus: "money_5" },
      "4,2": { bonus: "card_snap" },
      "8,3": { bonus: "appeal_2" },
      "2,5": { bonus: "reputation_1", requiresUpgrade: true },
      "3,6": { bonus: "money_5" },
      "7,5": { bonus: "conservation_1", requiresUpgrade: true },
    }),
  },
  map_1: {
    id: "map_1",
    nameVi: "Bản Đồ 1 — Tháp Quan Sát",
    nameEn: "Map 1 (Observation Tower)",
    subtitleVi: "Xây cạnh khu Tháp Quan Sát & vách đá nhận thêm +2 Sức Hút",
    specialPowerVi:
      "Mỗi lần xây công trình chạm vào ô Tháp Quan Sát trung tâm hoặc dải Đá đỉnh đồi nhận ngay +2 Sức Hút (Appeal).",
    cols: 9,
    rows: 7,
    hexes: buildOfficialArkMapGrid({
      ...BASE_BOARD_TERRAIN,
      "4,1": { bonus: "tower_appeal_2" },
      "4,2": { bonus: "tower_appeal_2" },
      "5,3": { bonus: "tower_appeal_2" },
      "4,0": { bonus: "money_5" },
      "7,0": { bonus: "reputation_1" },
      "8,0": { bonus: "x_token", requiresUpgrade: true },
      "0,4": { bonus: "card_snap" },
      "8,2": { bonus: "money_5" },
      "2,5": { bonus: "x_token" },
      "3,6": { bonus: "conservation_1", requiresUpgrade: true },
    }),
  },
  map_3: {
    id: "map_3",
    nameVi: "Bản Đồ 3 — Hồ Bạc",
    nameEn: "Map 3 (Silver Lake)",
    subtitleVi: "Ven hồ nước trung tâm thưởng +2 Tiền trên các ô lấp lánh",
    specialPowerVi:
      "Các ô ven hồ trung tâm & sông Tây Bắc thưởng +2 Tiền ngay khi phủ công trình, dễ đạt điều kiện cạnh Nước.",
    cols: 9,
    rows: 7,
    hexes: buildOfficialArkMapGrid({
      ...BASE_BOARD_TERRAIN,
      "4,2": { bonus: "silver_lake_2" },
      "5,1": { bonus: "silver_lake_2" },
      "5,3": { bonus: "silver_lake_2" },
      "6,2": { bonus: "silver_lake_2" },
      "4,0": { bonus: "reputation_1" },
      "8,0": { bonus: "money_5", requiresUpgrade: true },
      "0,3": { bonus: "x_token" },
      "8,3": { bonus: "card_snap" },
      "2,5": { bonus: "money_5" },
      "3,6": { bonus: "conservation_1", requiresUpgrade: true },
      "7,5": { bonus: "appeal_2" },
    }),
  },
};

export function getMapHexLookup(mapId: ArkMapId): Map<string, ArkMapHex> {
  const def = ARK_MAPS[mapId];
  const m = new Map<string, ArkMapHex>();
  for (const h of def.hexes) {
    m.set(hexKey(h), h);
  }
  return m;
}

export function isBorderHex(mapId: ArkMapId, c: HexCoord): boolean {
  const def = ARK_MAPS[mapId];
  const { col, row } = axialToOffset(c);
  const maxRow = getColRowCount(col) - 1;
  return col === 0 || col === def.cols - 1 || row === 0 || row === maxRow;
}

export interface PlacementValidation {
  valid: boolean;
  reason?: string;
  cells: HexCoord[];
  triggeredBonuses: { key: string; bonus: HexBonusType }[];
  adjacentWater: boolean;
  adjacentRock: boolean;
}

export function validateBuildingPlacement(input: {
  mapId: ArkMapId;
  buildings: PlacedBuilding[];
  claimedBonusKeys: string[];
  kind: ArkBuildingKind;
  variantIndex: number;
  rotation: number;
  flipped: boolean;
  anchor: HexCoord;
  buildUpgraded: boolean;
}): PlacementValidation {
  const spec = BUILDING_SPECS[input.kind];
  const cells = getTransformedBuildingCells(
    input.kind,
    input.variantIndex,
    input.rotation,
    input.flipped,
    input.anchor
  );

  if (spec.requiresUpgrade && !input.buildUpgraded) {
    return {
      valid: false,
      reason: `${spec.nameVi} yêu cầu thẻ Build nâng cấp (Mặt II).`,
      cells,
      triggeredBonuses: [],
      adjacentWater: false,
      adjacentRock: false,
    };
  }

  // Only one Reptile House, one Large Bird Aviary, one Petting Zoo per zoo
  if (
    (input.kind === "reptile_house" ||
      input.kind === "large_bird_aviary" ||
      input.kind === "petting_zoo") &&
    input.buildings.some((b) => b.kind === input.kind)
  ) {
    return {
      valid: false,
      reason: `Mỗi sở thú chỉ được xây tối đa 1 ${spec.nameVi}.`,
      cells,
      triggeredBonuses: [],
      adjacentWater: false,
      adjacentRock: false,
    };
  }

  const hexMap = getMapHexLookup(input.mapId);
  const occupiedKeys = new Set<string>();
  const kioskCells: HexCoord[] = [];
  for (const b of input.buildings) {
    for (const c of b.cells) {
      occupiedKeys.add(hexKey(c));
      if (b.kind === "kiosk") kioskCells.push(c);
    }
  }

  const claimedSet = new Set(input.claimedBonusKeys);
  const triggeredBonuses: { key: string; bonus: HexBonusType }[] = [];
  let touchesBorder = false;
  let touchesExisting = false;
  let adjacentWater = false;
  let adjacentRock = false;

  for (const cell of cells) {
    const key = hexKey(cell);
    const mapHex = hexMap.get(key);
    if (!mapHex || mapHex.terrain === "void") {
      return {
        valid: false,
        reason: "Vị trí vượt ra ngoài ranh giới bản đồ sở thú.",
        cells,
        triggeredBonuses: [],
        adjacentWater: false,
        adjacentRock: false,
      };
    }
    if (mapHex.terrain === "water" || mapHex.terrain === "rock") {
      return {
        valid: false,
        reason: `Không thể đặt công trình đè lên ô ${mapHex.terrain === "water" ? "Nước" : "Đá"}.`,
        cells,
        triggeredBonuses: [],
        adjacentWater: false,
        adjacentRock: false,
      };
    }
    if (mapHex.requiresUpgrade && !input.buildUpgraded) {
      return {
        valid: false,
        reason: "Ô đặc biệt này yêu cầu thẻ Build nâng cấp (Mặt II).",
        cells,
        triggeredBonuses: [],
        adjacentWater: false,
        adjacentRock: false,
      };
    }
    if (occupiedKeys.has(key)) {
      return {
        valid: false,
        reason: "Ô đã có công trình khác chiếm chỗ.",
        cells,
        triggeredBonuses: [],
        adjacentWater: false,
        adjacentRock: false,
      };
    }

    // Kiosk distance rule: at least 2 spaces between kiosks => hexDistance >= 3
    if (input.kind === "kiosk") {
      for (const kc of kioskCells) {
        if (hexDistance(cell, kc) < 3) {
          return {
            valid: false,
            reason: "Hai Quầy Hàng (Kiosk) phải cách nhau ít nhất 2 ô trống.",
            cells,
            triggeredBonuses: [],
            adjacentWater: false,
            adjacentRock: false,
          };
        }
      }
    }

    if (isBorderHex(input.mapId, cell)) touchesBorder = true;

    for (const nb of hexNeighbors(cell)) {
      const nbKey = hexKey(nb);
      if (occupiedKeys.has(nbKey)) touchesExisting = true;
      const nbHex = hexMap.get(nbKey);
      if (nbHex?.terrain === "water") adjacentWater = true;
      if (nbHex?.terrain === "rock") adjacentRock = true;
    }

    if (mapHex.bonus !== "none" && !claimedSet.has(key)) {
      triggeredBonuses.push({ key, bonus: mapHex.bonus });
    }
  }

  if (input.buildings.length === 0) {
    if (!touchesBorder) {
      return {
        valid: false,
        reason: "Công trình đầu tiên phải đặt chạm vào viền bản đồ sở thú.",
        cells,
        triggeredBonuses: [],
        adjacentWater,
        adjacentRock,
      };
    }
  } else if (!touchesExisting) {
    return {
      valid: false,
      reason: "Công trình mới phải đặt liền kề một công trình đã có.",
      cells,
      triggeredBonuses: [],
      adjacentWater,
      adjacentRock,
    };
  }

  return {
    valid: true,
    cells,
    triggeredBonuses,
    adjacentWater,
    adjacentRock,
  };
}

export function getBuildingAdjacencyFlags(
  mapId: ArkMapId,
  building: PlacedBuilding
): { adjacentWater: boolean; adjacentRock: boolean } {
  const hexMap = getMapHexLookup(mapId);
  let adjacentWater = false;
  let adjacentRock = false;
  for (const c of building.cells) {
    for (const nb of hexNeighbors(c)) {
      const h = hexMap.get(hexKey(nb));
      if (h?.terrain === "water") adjacentWater = true;
      if (h?.terrain === "rock") adjacentRock = true;
    }
  }
  return { adjacentWater, adjacentRock };
}

export function countKioskIncome(buildings: PlacedBuilding[]): number {
  let total = 0;
  const kiosks = buildings.filter((b) => b.kind === "kiosk");
  const otherBuildings = buildings.filter((b) => b.kind !== "kiosk");

  for (const k of kiosks) {
    const kCell = k.cells[0];
    if (!kCell) continue;
    const neighborSet = new Set(hexNeighbors(kCell).map(hexKey));
    let adjCount = 0;
    for (const ob of otherBuildings) {
      if (ob.cells.some((c) => neighborSet.has(hexKey(c)))) {
        adjCount++;
      }
    }
    total += adjCount;
  }
  return total;
}

export function findFirstValidPlacement(input: {
  mapId: ArkMapId;
  buildings: PlacedBuilding[];
  claimedBonusKeys: string[];
  kind: ArkBuildingKind;
  buildUpgraded: boolean;
  preferWater?: boolean;
  preferRock?: boolean;
}): {
  variantIndex: number;
  rotation: number;
  flipped: boolean;
  anchor: HexCoord;
  score: number;
} | null {
  const def = ARK_MAPS[input.mapId];
  const spec = BUILDING_SPECS[input.kind];
  let best: {
    variantIndex: number;
    rotation: number;
    flipped: boolean;
    anchor: HexCoord;
    score: number;
  } | null = null;

  for (const h of def.hexes) {
    if (h.terrain !== "grass") continue;
    for (let v = 0; v < spec.variants.length; v++) {
      for (let rot = 0; rot < 6; rot++) {
        for (const flipped of [false, true]) {
          const check = validateBuildingPlacement({
            mapId: input.mapId,
            buildings: input.buildings,
            claimedBonusKeys: input.claimedBonusKeys,
            kind: input.kind,
            variantIndex: v,
            rotation: rot,
            flipped,
            anchor: { q: h.q, r: h.r },
            buildUpgraded: input.buildUpgraded,
          });
          if (!check.valid) continue;
          let score = check.triggeredBonuses.length * 4;
          if (input.preferWater && check.adjacentWater) score += 5;
          if (input.preferRock && check.adjacentRock) score += 5;
          if (check.adjacentWater) score += 1;
          if (check.adjacentRock) score += 1;
          if (!best || score > best.score) {
            best = {
              variantIndex: v,
              rotation: rot,
              flipped,
              anchor: { q: h.q, r: h.r },
              score,
            };
          }
          // Skip redundant flips/rotations for size-1 buildings
          if (spec.size === 1) break;
        }
        if (spec.size === 1) break;
      }
    }
  }
  return best;
}
