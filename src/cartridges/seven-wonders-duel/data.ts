/**
 * Official 7 Wonders Duel card, Wonder, and Progress Token database.
 * Faithfully implements the complete Repos Production base game:
 *  - 23 Age I cards (20 used per match)
 *  - 23 Age II cards (20 used per match)
 *  - 20 Age III cards (17 used) + 7 Guilds (3 used) = 20 used per match
 *  - 12 Wonders (8 drafted per match; max 7 built total)
 *  - 10 Progress Tokens (5 placed on board; 3 of remaining 5 available via Great Library)
 */

export type RawResource = "wood" | "clay" | "stone";
export type ManufacturedResource = "glass" | "papyrus";
export type ResourceType = RawResource | ManufacturedResource;

export type CardColor =
  | "brown"
  | "grey"
  | "blue"
  | "green"
  | "yellow"
  | "red"
  | "purple";

export type ScienceSymbol =
  | "wheel"
  | "quill"
  | "mortar"
  | "sundial"
  | "globe"
  | "tablet"
  | "scales"; // scales is granted exclusively by the Law progress token

export type ChainSymbol =
  | "horseshoe"
  | "sword"
  | "tower"
  | "target"
  | "helmet"
  | "book"
  | "gear"
  | "harp"
  | "lamp"
  | "mask"
  | "pillar"
  | "moon"
  | "sun"
  | "drop"
  | "temple"
  | "amphora"
  | "barrel";

export interface ResourceCost {
  coins?: number;
  wood?: number;
  clay?: number;
  stone?: number;
  glass?: number;
  papyrus?: number;
}

export type CardEffect =
  | { kind: "produce"; resource: ResourceType; amount: number }
  | { kind: "produce_choice"; resources: ResourceType[] }
  | { kind: "trade_discount"; resources: ResourceType[] }
  | { kind: "coins"; amount: number }
  | { kind: "coins_per_color"; color: CardColor; amount: number }
  | { kind: "coins_per_wonder"; amount: number }
  | {
      kind: "guild_coins_and_vp";
      /** Colors counted in whichever city has MORE of them */
      colors: CardColor[];
      coinsPerCard: number;
      vpPerCard: number;
    }
  | { kind: "guild_builders" } // 2 VP per Wonder in city with most Wonders
  | { kind: "guild_moneylenders" }; // 1 VP per 3 coins in richest city

export interface SwdCardDef {
  id: string;
  age: 1 | 2 | 3;
  name: string;
  nameVi: string;
  color: CardColor;
  cost: ResourceCost;
  /** Chain icon printed in top-left: grants free build if player already owns this symbol */
  chainFrom?: ChainSymbol;
  /** Chain icon provided to unlock future Age II/III buildings for free */
  chainTo?: ChainSymbol;
  vp?: number;
  shields?: number;
  science?: Exclude<ScienceSymbol, "scales">;
  effects?: CardEffect[];
  /** Pantheon Grand Temple mythology token allowing FREE build */
  grandTempleMythology?: MythologyType;
}

export type WonderSpecial =
  | "play_again"
  | "destroy_brown"
  | "destroy_grey"
  | "draw_progress_library"
  | "build_from_discard"
  | "opponent_loses_3_coins"
  | "produce_raw_choice"
  | "produce_mfg_choice"
  | "divinity_discount_2"
  | "divine_theater";

export interface SwdWonderDef {
  id: string;
  name: string;
  nameVi: string;
  cost: ResourceCost;
  vp: number;
  coins?: number;
  shields?: number;
  specials: WonderSpecial[];
  summaryVi: string;
  expansion?: "pantheon";
}

export type ProgressTokenId =
  | "agriculture"
  | "architecture"
  | "economy"
  | "law"
  | "masonry"
  | "mathematics"
  | "philosophy"
  | "strategy"
  | "theology"
  | "urbanism"
  | "mysticism"
  | "poliorcetics"
  | "engineering";

export type MythologyType =
  | "mesopotamia"
  | "phoenicia"
  | "greece"
  | "egypt"
  | "rome";

export type DivinityId =
  | "div_enki"
  | "div_ishtar"
  | "div_nisaba"
  | "div_astarte"
  | "div_baal"
  | "div_tanit"
  | "div_aphrodite"
  | "div_hades"
  | "div_zeus"
  | "div_anubis"
  | "div_isis"
  | "div_ra"
  | "div_mars"
  | "div_minerva"
  | "div_neptune"
  | "div_gate";

export interface SwdDivinityDef {
  id: DivinityId;
  mythology: MythologyType | "gate";
  name: string;
  nameVi: string;
  summaryVi: string;
}

export interface SwdProgressTokenDef {
  id: ProgressTokenId;
  name: string;
  nameVi: string;
  summaryVi: string;
  immediateCoins?: number;
  vp?: number;
  expansion?: "pantheon";
}

export const RESOURCE_META: Record<
  ResourceType,
  { nameVi: string; shortVi: string; color: string; isRaw: boolean }
> = {
  wood: { nameVi: "Gỗ", shortVi: "Gỗ", color: "#92572b", isRaw: true },
  clay: { nameVi: "Đất Sét", shortVi: "Đất", color: "#c25934", isRaw: true },
  stone: { nameVi: "Đá", shortVi: "Đá", color: "#78716c", isRaw: true },
  glass: { nameVi: "Thủy Tinh", shortVi: "Kính", color: "#38bdf8", isRaw: false },
  papyrus: { nameVi: "Giấy Cói", shortVi: "Giấy", color: "#d6b87c", isRaw: false },
};

export const SCIENCE_META: Record<
  ScienceSymbol,
  { nameVi: string; glyph: string }
> = {
  wheel: { nameVi: "Bánh Xe", glyph: "W" },
  quill: { nameVi: "Lông Ngỗng", glyph: "Q" },
  mortar: { nameVi: "Cối Giã", glyph: "M" },
  sundial: { nameVi: "Đồng Hồ Nắng", glyph: "D" },
  globe: { nameVi: "Thiên Cầu", glyph: "G" },
  tablet: { nameVi: "Bia Chữ", glyph: "T" },
  scales: { nameVi: "Cán Cân Luật", glyph: "L" },
};

export const CHAIN_META: Record<ChainSymbol, { nameVi: string; code: string }> = {
  horseshoe: { nameVi: "Móng Ngựa", code: "MN" },
  sword: { nameVi: "Kiếm", code: "KM" },
  tower: { nameVi: "Tháp", code: "TH" },
  target: { nameVi: "Bia Bắn", code: "BB" },
  helmet: { nameVi: "Mũ Giáp", code: "MG" },
  book: { nameVi: "Sách", code: "SA" },
  gear: { nameVi: "Bánh Răng", code: "BR" },
  harp: { nameVi: "Đàn Hạc", code: "DH" },
  lamp: { nameVi: "Đèn Dầu", code: "DD" },
  mask: { nameVi: "Mặt Nạ", code: "MT" },
  pillar: { nameVi: "Cột Đá", code: "CD" },
  moon: { nameVi: "Trăng Khuyết", code: "TK" },
  sun: { nameVi: "Mặt Trời", code: "MR" },
  drop: { nameVi: "Giọt Nước", code: "GN" },
  temple: { nameVi: "Đền Thờ", code: "DT" },
  amphora: { nameVi: "Bình Gốm", code: "BG" },
  barrel: { nameVi: "Thùng Gỗ", code: "TG" },
};

export const CARD_COLOR_META: Record<
  CardColor,
  {
    nameVi: string;
    fill: string;
    dark: string;
    accent: string;
    text: string;
  }
> = {
  brown: {
    nameVi: "Nguyên Liệu Thô",
    fill: "#8b522a",
    dark: "#522d14",
    accent: "#d99252",
    text: "#fef3c7",
  },
  grey: {
    nameVi: "Hàng Thủ Công",
    fill: "#64748b",
    dark: "#334155",
    accent: "#cbd5e1",
    text: "#f8fafc",
  },
  blue: {
    nameVi: "Công Trình Dân Sự",
    fill: "#1d63b8",
    dark: "#103970",
    accent: "#60a5fa",
    text: "#eff6ff",
  },
  green: {
    nameVi: "Khoa Học",
    fill: "#15803d",
    dark: "#0d4a23",
    accent: "#4ade80",
    text: "#f0fdf4",
  },
  yellow: {
    nameVi: "Thương Mại",
    fill: "#ca8a04",
    dark: "#784c04",
    accent: "#fde047",
    text: "#fefce8",
  },
  red: {
    nameVi: "Quân Sự",
    fill: "#b91c1c",
    dark: "#691010",
    accent: "#f87171",
    text: "#fef2f2",
  },
  purple: {
    nameVi: "Hội Phường (Guild)",
    fill: "#7e22ce",
    dark: "#461175",
    accent: "#c084fc",
    text: "#faf5ff",
  },
};

// ============================================================================
// AGE I — 23 Official Cards (3 removed randomly, 20 placed in Pyramid)
// ============================================================================
export const AGE_1_CARDS: SwdCardDef[] = [
  // Brown (6)
  {
    id: "a1_lumber_yard",
    age: 1,
    name: "Lumber Yard",
    nameVi: "Xưởng Gỗ",
    color: "brown",
    cost: {},
    effects: [{ kind: "produce", resource: "wood", amount: 1 }],
  },
  {
    id: "a1_logging_camp",
    age: 1,
    name: "Logging Camp",
    nameVi: "Trại Đốn Củi",
    color: "brown",
    cost: { coins: 1 },
    effects: [{ kind: "produce", resource: "wood", amount: 1 }],
  },
  {
    id: "a1_clay_pool",
    age: 1,
    name: "Clay Pool",
    nameVi: "Hố Đất Sét",
    color: "brown",
    cost: {},
    effects: [{ kind: "produce", resource: "clay", amount: 1 }],
  },
  {
    id: "a1_clay_pit",
    age: 1,
    name: "Clay Pit",
    nameVi: "Mỏ Đất Sét",
    color: "brown",
    cost: { coins: 1 },
    effects: [{ kind: "produce", resource: "clay", amount: 1 }],
  },
  {
    id: "a1_quarry",
    age: 1,
    name: "Quarry",
    nameVi: "Bãi Đá",
    color: "brown",
    cost: {},
    effects: [{ kind: "produce", resource: "stone", amount: 1 }],
  },
  {
    id: "a1_stone_pit",
    age: 1,
    name: "Stone Pit",
    nameVi: "Hầm Khai Đá",
    color: "brown",
    cost: { coins: 1 },
    effects: [{ kind: "produce", resource: "stone", amount: 1 }],
  },
  // Grey (2)
  {
    id: "a1_glassworks",
    age: 1,
    name: "Glassworks",
    nameVi: "Lò Thủy Tinh",
    color: "grey",
    cost: { coins: 1 },
    effects: [{ kind: "produce", resource: "glass", amount: 1 }],
  },
  {
    id: "a1_press",
    age: 1,
    name: "Press",
    nameVi: "Xưởng Giấy Cói",
    color: "grey",
    cost: { coins: 1 },
    effects: [{ kind: "produce", resource: "papyrus", amount: 1 }],
  },
  // Red (4)
  {
    id: "a1_guard_tower",
    age: 1,
    name: "Guard Tower",
    nameVi: "Tháp Canh",
    color: "red",
    cost: {},
    shields: 1,
  },
  {
    id: "a1_stable",
    age: 1,
    name: "Stable",
    nameVi: "Chuồng Ngựa",
    color: "red",
    cost: { wood: 1 },
    shields: 1,
    chainTo: "horseshoe",
  },
  {
    id: "a1_garrison",
    age: 1,
    name: "Garrison",
    nameVi: "Đồn Trú",
    color: "red",
    cost: { clay: 1 },
    shields: 1,
    chainTo: "sword",
  },
  {
    id: "a1_palisade",
    age: 1,
    name: "Palisade",
    nameVi: "Hàng Rào Gỗ",
    color: "red",
    cost: { coins: 2 },
    shields: 1,
    chainTo: "tower",
  },
  // Green (4)
  {
    id: "a1_workshop",
    age: 1,
    name: "Workshop",
    nameVi: "Xưởng Sáng Chế",
    color: "green",
    cost: { papyrus: 1 },
    vp: 1,
    science: "sundial",
  },
  {
    id: "a1_apothecary",
    age: 1,
    name: "Apothecary",
    nameVi: "Hiệu Bào Chế",
    color: "green",
    cost: { glass: 1 },
    vp: 1,
    science: "wheel",
  },
  {
    id: "a1_scriptorium",
    age: 1,
    name: "Scriptorium",
    nameVi: "Thư Phòng",
    color: "green",
    cost: { coins: 2 },
    science: "quill",
    chainTo: "book",
  },
  {
    id: "a1_pharmacist",
    age: 1,
    name: "Pharmacist",
    nameVi: "Nhà Dược Sĩ",
    color: "green",
    cost: { coins: 2 },
    science: "mortar",
    chainTo: "gear",
  },
  // Yellow (4)
  {
    id: "a1_stone_reserve",
    age: 1,
    name: "Stone Reserve",
    nameVi: "Kho Đá Thương Mại",
    color: "yellow",
    cost: { coins: 3 },
    effects: [{ kind: "trade_discount", resources: ["stone"] }],
  },
  {
    id: "a1_clay_reserve",
    age: 1,
    name: "Clay Reserve",
    nameVi: "Kho Đất Thương Mại",
    color: "yellow",
    cost: { coins: 3 },
    effects: [{ kind: "trade_discount", resources: ["clay"] }],
  },
  {
    id: "a1_wood_reserve",
    age: 1,
    name: "Wood Reserve",
    nameVi: "Kho Gỗ Thương Mại",
    color: "yellow",
    cost: { coins: 3 },
    effects: [{ kind: "trade_discount", resources: ["wood"] }],
  },
  {
    id: "a1_tavern",
    age: 1,
    name: "Tavern",
    nameVi: "Quán Rượu",
    color: "yellow",
    cost: {},
    effects: [{ kind: "coins", amount: 4 }],
    chainTo: "amphora",
  },
  // Blue (3)
  {
    id: "a1_theater",
    age: 1,
    name: "Theater",
    nameVi: "Nhà Hát",
    color: "blue",
    cost: {},
    vp: 3,
    chainTo: "mask",
  },
  {
    id: "a1_altar",
    age: 1,
    name: "Altar",
    nameVi: "Bàn Thờ",
    color: "blue",
    cost: {},
    vp: 3,
    chainTo: "moon",
  },
  {
    id: "a1_baths",
    age: 1,
    name: "Baths",
    nameVi: "Nhà Tắm Công Cộng",
    color: "blue",
    cost: { stone: 1 },
    vp: 3,
    chainTo: "drop",
  },
];

// ============================================================================
// AGE II — 23 Official Cards (3 removed randomly, 20 placed in Inverted Pyramid)
// ============================================================================
export const AGE_2_CARDS: SwdCardDef[] = [
  // Brown (3)
  {
    id: "a2_sawmill",
    age: 2,
    name: "Sawmill",
    nameVi: "Xưởng Cưa Lớn",
    color: "brown",
    cost: { coins: 2 },
    effects: [{ kind: "produce", resource: "wood", amount: 2 }],
  },
  {
    id: "a2_brickyard",
    age: 2,
    name: "Brickyard",
    nameVi: "Lò Gạch Lớn",
    color: "brown",
    cost: { coins: 2 },
    effects: [{ kind: "produce", resource: "clay", amount: 2 }],
  },
  {
    id: "a2_shelf_quarry",
    age: 2,
    name: "Shelf Quarry",
    nameVi: "Mỏ Đá Bậc Thang",
    color: "brown",
    cost: { coins: 2 },
    effects: [{ kind: "produce", resource: "stone", amount: 2 }],
  },
  // Grey (2)
  {
    id: "a2_glassblower",
    age: 2,
    name: "Glassblower",
    nameVi: "Lò Thổi Kính",
    color: "grey",
    cost: {},
    effects: [{ kind: "produce", resource: "glass", amount: 1 }],
  },
  {
    id: "a2_drying_room",
    age: 2,
    name: "Drying Room",
    nameVi: "Phòng Phơi Giấy",
    color: "grey",
    cost: {},
    effects: [{ kind: "produce", resource: "papyrus", amount: 1 }],
  },
  // Red (5)
  {
    id: "a2_walls",
    age: 2,
    name: "Walls",
    nameVi: "Tường Thành",
    color: "red",
    cost: { stone: 2 },
    shields: 2,
  },
  {
    id: "a2_horse_breeders",
    age: 2,
    name: "Horse Breeders",
    nameVi: "Trại Chiến Mã",
    color: "red",
    cost: { clay: 1, wood: 1 },
    shields: 1,
    chainFrom: "horseshoe",
  },
  {
    id: "a2_barracks",
    age: 2,
    name: "Barracks",
    nameVi: "Doanh Trại",
    color: "red",
    cost: { coins: 3 },
    shields: 1,
    chainFrom: "sword",
  },
  {
    id: "a2_archery_range",
    age: 2,
    name: "Archery Range",
    nameVi: "Trường Bắn Cung",
    color: "red",
    cost: { stone: 1, wood: 1, papyrus: 1 },
    shields: 2,
    chainTo: "target",
  },
  {
    id: "a2_parade_ground",
    age: 2,
    name: "Parade Ground",
    nameVi: "Quảng Trường Duyệt Binh",
    color: "red",
    cost: { clay: 2, glass: 1 },
    shields: 2,
    chainTo: "helmet",
  },
  // Green (4)
  {
    id: "a2_library",
    age: 2,
    name: "Library",
    nameVi: "Thư Viện",
    color: "green",
    cost: { stone: 1, wood: 1, glass: 1 },
    vp: 2,
    science: "quill",
    chainFrom: "book",
  },
  {
    id: "a2_dispensary",
    age: 2,
    name: "Dispensary",
    nameVi: "Trạm Y Tế",
    color: "green",
    cost: { clay: 2, stone: 1 },
    vp: 2,
    science: "mortar",
    chainFrom: "gear",
  },
  {
    id: "a2_school",
    age: 2,
    name: "School",
    nameVi: "Học Đường",
    color: "green",
    cost: { wood: 1, papyrus: 2 },
    vp: 1,
    science: "wheel",
    chainTo: "harp",
  },
  {
    id: "a2_laboratory",
    age: 2,
    name: "Laboratory",
    nameVi: "Phòng Thí Nghiệm",
    color: "green",
    cost: { wood: 1, glass: 2 },
    vp: 1,
    science: "sundial",
    chainTo: "lamp",
  },
  // Yellow (4)
  {
    id: "a2_forum",
    age: 2,
    name: "Forum",
    nameVi: "Quảng Trường Chợ",
    color: "yellow",
    cost: { coins: 3, clay: 1 },
    effects: [{ kind: "produce_choice", resources: ["glass", "papyrus"] }],
  },
  {
    id: "a2_caravansery",
    age: 2,
    name: "Caravansery",
    nameVi: "Trạm Lữ Hành",
    color: "yellow",
    cost: { coins: 2, glass: 1, papyrus: 1 },
    effects: [{ kind: "produce_choice", resources: ["wood", "clay", "stone"] }],
  },
  {
    id: "a2_customs_house",
    age: 2,
    name: "Customs House",
    nameVi: "Trạm Thuế Quan",
    color: "yellow",
    cost: { coins: 4 },
    effects: [{ kind: "trade_discount", resources: ["glass", "papyrus"] }],
  },
  {
    id: "a2_brewery",
    age: 2,
    name: "Brewery",
    nameVi: "Xưởng Ủ Bia",
    color: "yellow",
    cost: {},
    effects: [{ kind: "coins", amount: 6 }],
    chainTo: "barrel",
  },
  // Blue (5)
  {
    id: "a2_tribunal",
    age: 2,
    name: "Tribunal",
    nameVi: "Tòa Án",
    color: "blue",
    cost: { wood: 2, glass: 1 },
    vp: 5,
  },
  {
    id: "a2_statue",
    age: 2,
    name: "Statue",
    nameVi: "Tượng Đài",
    color: "blue",
    cost: { clay: 2 },
    vp: 4,
    chainFrom: "mask",
    chainTo: "pillar",
  },
  {
    id: "a2_temple",
    age: 2,
    name: "Temple",
    nameVi: "Đền Thờ",
    color: "blue",
    cost: { wood: 1, papyrus: 1 },
    vp: 4,
    chainFrom: "moon",
    chainTo: "sun",
  },
  {
    id: "a2_aqueduct",
    age: 2,
    name: "Aqueduct",
    nameVi: "Cầu Dẫn Nước",
    color: "blue",
    cost: { stone: 3 },
    vp: 5,
    chainFrom: "drop",
  },
  {
    id: "a2_rostrum",
    age: 2,
    name: "Rostrum",
    nameVi: "Diễn Đàn Diễn Thuyết",
    color: "blue",
    cost: { stone: 1, wood: 1 },
    vp: 4,
    chainTo: "temple",
  },
];

// ============================================================================
// AGE III — 20 Official Cards (17 used) + 7 Guilds (3 used)
// ============================================================================
export const AGE_3_CARDS: SwdCardDef[] = [
  // Red (5)
  {
    id: "a3_arsenal",
    age: 3,
    name: "Arsenal",
    nameVi: "Kho Vũ Khí",
    color: "red",
    cost: { clay: 3, wood: 2 },
    shields: 3,
  },
  {
    id: "a3_pretorium",
    age: 3,
    name: "Pretorium",
    nameVi: "Cấm Vệ Quân",
    color: "red",
    cost: { coins: 8 },
    shields: 3,
  },
  {
    id: "a3_fortifications",
    age: 3,
    name: "Fortifications",
    nameVi: "Pháo Đài Kiên Cố",
    color: "red",
    cost: { stone: 2, clay: 1, papyrus: 1 },
    shields: 2,
    chainFrom: "tower",
  },
  {
    id: "a3_siege_workshop",
    age: 3,
    name: "Siege Workshop",
    nameVi: "Xưởng Công Thành",
    color: "red",
    cost: { wood: 3, glass: 1 },
    shields: 2,
    chainFrom: "target",
  },
  {
    id: "a3_circus",
    age: 3,
    name: "Circus",
    nameVi: "Đấu Trường Đua Ngựa",
    color: "red",
    cost: { clay: 2, stone: 2 },
    shields: 2,
    chainFrom: "helmet",
  },
  // Green (4)
  {
    id: "a3_academy",
    age: 3,
    name: "Academy",
    nameVi: "Học Viện",
    color: "green",
    cost: { stone: 1, wood: 1, glass: 2 },
    vp: 3,
    science: "tablet",
  },
  {
    id: "a3_study",
    age: 3,
    name: "Study",
    nameVi: "Viện Nghiên Cứu",
    color: "green",
    cost: { wood: 2, glass: 1, papyrus: 1 },
    vp: 3,
    science: "tablet",
  },
  {
    id: "a3_university",
    age: 3,
    name: "University",
    nameVi: "Đại Học Hoàng Gia",
    color: "green",
    cost: { clay: 1, glass: 1, papyrus: 1 },
    vp: 2,
    science: "globe",
    chainFrom: "harp",
  },
  {
    id: "a3_observatory",
    age: 3,
    name: "Observatory",
    nameVi: "Đài Thiên Văn",
    color: "green",
    cost: { stone: 1, papyrus: 2 },
    vp: 2,
    science: "globe",
    chainFrom: "lamp",
  },
  // Yellow (5)
  {
    id: "a3_chamber_of_commerce",
    age: 3,
    name: "Chamber of Commerce",
    nameVi: "Phòng Thương Mại",
    color: "yellow",
    cost: { papyrus: 2 },
    vp: 3,
    effects: [{ kind: "coins_per_color", color: "grey", amount: 3 }],
  },
  {
    id: "a3_port",
    age: 3,
    name: "Port",
    nameVi: "Hải Cảng",
    color: "yellow",
    cost: { wood: 1, glass: 1, papyrus: 1 },
    vp: 3,
    effects: [{ kind: "coins_per_color", color: "brown", amount: 2 }],
  },
  {
    id: "a3_armory",
    age: 3,
    name: "Armory",
    nameVi: "Xưởng Quân Nhu",
    color: "yellow",
    cost: { stone: 2, glass: 1 },
    vp: 3,
    effects: [{ kind: "coins_per_color", color: "red", amount: 1 }],
  },
  {
    id: "a3_lighthouse",
    age: 3,
    name: "Lighthouse",
    nameVi: "Hải Đăng",
    color: "yellow",
    cost: { clay: 2, glass: 1 },
    vp: 3,
    chainFrom: "amphora",
    effects: [{ kind: "coins_per_color", color: "yellow", amount: 1 }],
  },
  {
    id: "a3_arena",
    age: 3,
    name: "Arena",
    nameVi: "Đấu Trường",
    color: "yellow",
    cost: { clay: 1, stone: 1, wood: 1 },
    vp: 3,
    chainFrom: "barrel",
    effects: [{ kind: "coins_per_wonder", amount: 2 }],
  },
  // Blue (6)
  {
    id: "a3_palace",
    age: 3,
    name: "Palace",
    nameVi: "Cung Điện",
    color: "blue",
    cost: { clay: 1, stone: 1, wood: 1, glass: 2 },
    vp: 7,
  },
  {
    id: "a3_town_hall",
    age: 3,
    name: "Town Hall",
    nameVi: "Tòa Thị Chính",
    color: "blue",
    cost: { stone: 3, wood: 2 },
    vp: 7,
  },
  {
    id: "a3_obelisk",
    age: 3,
    name: "Obelisk",
    nameVi: "Đài Tưởng Niệm",
    color: "blue",
    cost: { stone: 2, glass: 1 },
    vp: 5,
  },
  {
    id: "a3_gardens",
    age: 3,
    name: "Gardens",
    nameVi: "Hoa Viên Hoàng Gia",
    color: "blue",
    cost: { clay: 2, wood: 2 },
    vp: 6,
    chainFrom: "pillar",
  },
  {
    id: "a3_pantheon",
    age: 3,
    name: "Pantheon",
    nameVi: "Đền Pantheon",
    color: "blue",
    cost: { clay: 1, wood: 1, papyrus: 2 },
    vp: 6,
    chainFrom: "sun",
  },
  {
    id: "a3_senate",
    age: 3,
    name: "Senate",
    nameVi: "Viện Nguyên Lão",
    color: "blue",
    cost: { clay: 2, stone: 1, papyrus: 1 },
    vp: 5,
    chainFrom: "temple",
  },
];

export const GUILD_CARDS: SwdCardDef[] = [
  {
    id: "g_merchants",
    age: 3,
    name: "Merchants Guild",
    nameVi: "Hội Thương Nhân",
    color: "purple",
    cost: { clay: 1, wood: 1, glass: 1, papyrus: 1 },
    effects: [
      {
        kind: "guild_coins_and_vp",
        colors: ["yellow"],
        coinsPerCard: 1,
        vpPerCard: 1,
      },
    ],
  },
  {
    id: "g_shipowners",
    age: 3,
    name: "Shipowners Guild",
    nameVi: "Hội Chủ Tàu",
    color: "purple",
    cost: { clay: 1, stone: 1, glass: 1, papyrus: 1 },
    effects: [
      {
        kind: "guild_coins_and_vp",
        colors: ["brown", "grey"],
        coinsPerCard: 1,
        vpPerCard: 1,
      },
    ],
  },
  {
    id: "g_builders",
    age: 3,
    name: "Builders Guild",
    nameVi: "Hội Kiến Trúc Sư",
    color: "purple",
    cost: { stone: 2, clay: 1, wood: 1, glass: 1 },
    effects: [{ kind: "guild_builders" }],
  },
  {
    id: "g_magistrates",
    age: 3,
    name: "Magistrates Guild",
    nameVi: "Hội Quan Tòa",
    color: "purple",
    cost: { wood: 2, clay: 1, papyrus: 1 },
    effects: [
      {
        kind: "guild_coins_and_vp",
        colors: ["blue"],
        coinsPerCard: 1,
        vpPerCard: 1,
      },
    ],
  },
  {
    id: "g_scientists",
    age: 3,
    name: "Scientists Guild",
    nameVi: "Hội Học Giả",
    color: "purple",
    cost: { clay: 2, wood: 2 },
    effects: [
      {
        kind: "guild_coins_and_vp",
        colors: ["green"],
        coinsPerCard: 1,
        vpPerCard: 1,
      },
    ],
  },
  {
    id: "g_moneylenders",
    age: 3,
    name: "Moneylenders Guild",
    nameVi: "Hội Chủ Ngân Hàng",
    color: "purple",
    cost: { stone: 2, wood: 2 },
    effects: [{ kind: "guild_moneylenders" }],
  },
  {
    id: "g_tacticians",
    age: 3,
    name: "Tacticians Guild",
    nameVi: "Hội Quân Sư",
    color: "purple",
    cost: { stone: 2, clay: 1, papyrus: 1 },
    effects: [
      {
        kind: "guild_coins_and_vp",
        colors: ["red"],
        coinsPerCard: 1,
        vpPerCard: 1,
      },
    ],
  },
];

// ============================================================================
// 12 OFFICIAL WONDERS
// ============================================================================
export const ALL_WONDERS: SwdWonderDef[] = [
  {
    id: "w_appian_way",
    name: "The Appian Way",
    nameVi: "Con Đường Appian",
    cost: { papyrus: 1, clay: 2, stone: 2 },
    vp: 3,
    coins: 3,
    specials: ["opponent_loses_3_coins", "play_again"],
    summaryVi: "+3 xu, đối thủ mất 3 xu, đi thêm 1 lượt, 3 ĐV",
  },
  {
    id: "w_circus_maximus",
    name: "Circus Maximus",
    nameVi: "Đấu Trường Circus Maximus",
    cost: { glass: 1, wood: 1, stone: 2 },
    vp: 3,
    shields: 1,
    specials: ["destroy_grey"],
    summaryVi: "Phá 1 thẻ Xám đối thủ, +1 Khiên, 3 ĐV",
  },
  {
    id: "w_colossus",
    name: "The Colossus",
    nameVi: "Tượng Thần Mặt Trời Rhodes",
    cost: { glass: 1, clay: 3 },
    vp: 3,
    shields: 2,
    specials: [],
    summaryVi: "+2 Khiên quân sự, 3 ĐV",
  },
  {
    id: "w_great_library",
    name: "The Great Library",
    nameVi: "Đại Thư Viện Alexandria",
    cost: { papyrus: 1, glass: 1, wood: 3 },
    vp: 4,
    specials: ["draw_progress_library"],
    summaryVi: "Bốc 3 Token Tiến Bộ ngoài bàn, chọn 1, 4 ĐV",
  },
  {
    id: "w_great_lighthouse",
    name: "The Great Lighthouse",
    nameVi: "Hải Đăng Alexandria",
    cost: { papyrus: 2, stone: 1, wood: 1 },
    vp: 4,
    specials: ["produce_raw_choice"],
    summaryVi: "Mỗi lượt sản xuất 1 Gỗ / Đất / Đá tùy chọn, 4 ĐV",
  },
  {
    id: "w_hanging_gardens",
    name: "The Hanging Gardens",
    nameVi: "Vườn Treo Babylon",
    cost: { papyrus: 1, glass: 1, wood: 2 },
    vp: 3,
    coins: 6,
    specials: ["play_again"],
    summaryVi: "+6 xu, đi thêm 1 lượt, 3 ĐV",
  },
  {
    id: "w_mausoleum",
    name: "The Mausoleum",
    nameVi: "Lăng Mộ Halicarnassus",
    cost: { papyrus: 1, glass: 2, clay: 2 },
    vp: 2,
    specials: ["build_from_discard"],
    summaryVi: "Xây miễn phí 1 thẻ từ chồng bài bỏ, 2 ĐV",
  },
  {
    id: "w_piraeus",
    name: "Piraeus",
    nameVi: "Thương Cảng Piraeus",
    cost: { clay: 1, stone: 1, wood: 2 },
    vp: 2,
    specials: ["produce_mfg_choice", "play_again"],
    summaryVi: "Sản xuất 1 Kính / Giấy tùy chọn, đi thêm 1 lượt, 2 ĐV",
  },
  {
    id: "w_pyramids",
    name: "The Pyramids",
    nameVi: "Đại Kim Tự Tháp Giza",
    cost: { papyrus: 1, stone: 3 },
    vp: 9,
    specials: [],
    summaryVi: "9 Điểm Vinh Quang thuần túy",
  },
  {
    id: "w_sphinx",
    name: "The Sphinx",
    nameVi: "Tượng Nhân Sư Sphinx",
    cost: { glass: 2, clay: 1, stone: 1 },
    vp: 6,
    specials: ["play_again"],
    summaryVi: "Đi thêm 1 lượt, 6 ĐV",
  },
  {
    id: "w_statue_of_zeus",
    name: "The Statue of Zeus",
    nameVi: "Tượng Thần Zeus",
    cost: { papyrus: 2, clay: 1, wood: 1, stone: 1 },
    vp: 3,
    shields: 1,
    specials: ["destroy_brown"],
    summaryVi: "Phá 1 thẻ Nâu đối thủ, +1 Khiên, 3 ĐV",
  },
  {
    id: "w_temple_of_artemis",
    name: "The Temple of Artemis",
    nameVi: "Đền Thờ Nữ Thần Artemis",
    cost: { papyrus: 1, glass: 1, stone: 1, wood: 1 },
    vp: 0,
    coins: 12,
    specials: ["play_again"],
    summaryVi: "+12 xu tức thì, đi thêm 1 lượt",
  },
  // Pantheon Expansion Wonders (2)
  {
    id: "w_sanctuary",
    name: "The Sanctuary",
    nameVi: "Thánh Điện Pantheon",
    cost: { papyrus: 1, glass: 1, stone: 2 },
    vp: 0,
    specials: ["divinity_discount_2", "play_again"],
    summaryVi: "Giảm 2 xu khi triệu hồi mọi Thần Linh, đi thêm 1 lượt",
    expansion: "pantheon",
  },
  {
    id: "w_divine_theater",
    name: "The Divine Theater",
    nameVi: "Nhà Hát Thần Linh",
    cost: { papyrus: 2, glass: 1, wood: 2 },
    vp: 2,
    specials: ["divine_theater"],
    summaryVi: "Chọn 1 bộ Thần Thoại bất kỳ và triệu hồi miễn phí 1 vị Thần, 2 ĐV",
    expansion: "pantheon",
  },
];

// ============================================================================
// PANTHEON EXPANSION: 5 GRAND TEMPLES (Replace Guilds in Age III)
// ============================================================================
export const MYTHOLOGY_META: Record<
  MythologyType,
  { nameVi: string; color: string; shortVi: string }
> = {
  mesopotamia: { nameVi: "Lưỡng Hà", color: "#16a34a", shortVi: "Lưỡng Hà" },
  phoenicia: { nameVi: "Phoenicia", color: "#ca8a04", shortVi: "Phoenicia" },
  greece: { nameVi: "Hy Lạp", color: "#2563eb", shortVi: "Hy Lạp" },
  egypt: { nameVi: "Ai Cập", color: "#d97706", shortVi: "Ai Cập" },
  rome: { nameVi: "La Mã", color: "#dc2626", shortVi: "La Mã" },
};

export const GRAND_TEMPLE_CARDS: SwdCardDef[] = [
  {
    id: "gt_mesopotamia",
    age: 3,
    name: "Mesopotamian Grand Temple",
    nameVi: "Đại Đền Lưỡng Hà",
    color: "purple",
    cost: { wood: 3, glass: 1, papyrus: 1 },
    grandTempleMythology: "mesopotamia",
  },
  {
    id: "gt_phoenicia",
    age: 3,
    name: "Phoenician Grand Temple",
    nameVi: "Đại Đền Phoenicia",
    color: "purple",
    cost: { wood: 1, stone: 1, glass: 1, papyrus: 2 },
    grandTempleMythology: "phoenicia",
  },
  {
    id: "gt_greece",
    age: 3,
    name: "Greek Grand Temple",
    nameVi: "Đại Đền Hy Lạp",
    color: "purple",
    cost: { stone: 3, glass: 1, papyrus: 1 },
    grandTempleMythology: "greece",
  },
  {
    id: "gt_egypt",
    age: 3,
    name: "Egyptian Grand Temple",
    nameVi: "Đại Đền Ai Cập",
    color: "purple",
    cost: { clay: 3, glass: 1, papyrus: 1 },
    grandTempleMythology: "egypt",
  },
  {
    id: "gt_rome",
    age: 3,
    name: "Roman Grand Temple",
    nameVi: "Đại Đền La Mã",
    color: "purple",
    cost: { clay: 1, stone: 1, glass: 2, papyrus: 1 },
    grandTempleMythology: "rome",
  },
];

// ============================================================================
// PANTHEON EXPANSION: 15 DIVINITIES + THE GATE
// ============================================================================
export const ALL_DIVINITIES: SwdDivinityDef[] = [
  // Mesopotamia (Science)
  {
    id: "div_enki",
    mythology: "mesopotamia",
    name: "Enki",
    nameVi: "Thần Enki",
    summaryVi: "Bốc 2 Token Tiến Bộ ngoài bàn và chọn nhận 1 Token",
  },
  {
    id: "div_ishtar",
    mythology: "mesopotamia",
    name: "Ishtar",
    nameVi: "Nữ Thần Ishtar",
    summaryVi: "Tặng 1 biểu tượng Khoa Học (Cán Cân Luật) — tính cả ghép cặp & thắng Khoa Học",
  },
  {
    id: "div_nisaba",
    mythology: "mesopotamia",
    name: "Nisaba",
    nameVi: "Nữ Thần Nisaba",
    summaryVi: "Sao chép 1 biểu tượng Khoa Học từ công trình Xanh Lá của đối thủ",
  },
  // Phoenicia (Commercial)
  {
    id: "div_astarte",
    mythology: "phoenicia",
    name: "Astarte",
    nameVi: "Nữ Thần Astarte",
    summaryVi: "Nhận 7 xu bảo vệ (không thể bị mất; mỗi xu còn lại cuối trận tính +1 ĐV)",
  },
  {
    id: "div_baal",
    mythology: "phoenicia",
    name: "Baal",
    nameVi: "Thần Baal",
    summaryVi: "Cướp 1 công trình Nâu hoặc Xám từ thành phố đối thủ về thành phố bạn",
  },
  {
    id: "div_tanit",
    mythology: "phoenicia",
    name: "Tanit",
    nameVi: "Nữ Thần Tanit",
    summaryVi: "Nhận ngay +12 xu từ kho bạc",
  },
  // Greece (Civilian)
  {
    id: "div_aphrodite",
    mythology: "greece",
    name: "Aphrodite",
    nameVi: "Nữ Thần Aphrodite",
    summaryVi: "+9 Điểm Vinh Quang thuần túy cuối trận",
  },
  {
    id: "div_hades",
    mythology: "greece",
    name: "Hades",
    nameVi: "Thần Hades",
    summaryVi: "Xây miễn phí 1 công trình bất kỳ từ chồng bài bỏ",
  },
  {
    id: "div_zeus",
    mythology: "greece",
    name: "Zeus",
    nameVi: "Thần Zeus",
    summaryVi: "Loại bỏ ngay 1 lá bài bất kỳ khỏi Kim Tự Tháp hiện tại (kèm token nếu có)",
  },
  // Egypt (Wonders)
  {
    id: "div_anubis",
    mythology: "egypt",
    name: "Anubis",
    nameVi: "Thần Anubis",
    summaryVi: "Hủy 1 Kỳ Quan đã xây (loại lá bài lót để có thể xây lại)",
  },
  {
    id: "div_isis",
    mythology: "egypt",
    name: "Isis",
    nameVi: "Nữ Thần Isis",
    summaryVi: "Dùng 1 lá trong chồng bài bỏ để xây MIỄN PHÍ 1 Kỳ Quan chưa xây của bạn",
  },
  {
    id: "div_ra",
    mythology: "egypt",
    name: "Ra",
    nameVi: "Thần Mặt Trời Ra",
    summaryVi: "Cướp 1 Kỳ Quan CHƯA XÂY của đối thủ về thành phố của bạn",
  },
  // Rome (Military)
  {
    id: "div_mars",
    mythology: "rome",
    name: "Mars",
    nameVi: "Thần Chiến Tranh Mars",
    summaryVi: "Tăng ngay +2 Khiên quân sự đẩy bàn xung đột về phía đối thủ",
  },
  {
    id: "div_minerva",
    mythology: "rome",
    name: "Minerva",
    nameVi: "Nữ Thần Minerva",
    summaryVi: "Đặt Khiên Bảo Hộ Minerva tại vị trí hiện tại — chặn đứng 1 đợt tiến quân của đối thủ",
  },
  {
    id: "div_neptune",
    mythology: "rome",
    name: "Neptune",
    nameVi: "Thần Biển Neptune",
    summaryVi: "Kích hoạt ngay 1 Token phạt quân sự của đối thủ (-2/-5 xu) hoặc gỡ bỏ 1 Token phạt bên mình",
  },
  // The Gate
  {
    id: "div_gate",
    mythology: "gate",
    name: "The Gate",
    nameVi: "Cánh Cổng Thần Giới",
    summaryVi: "Trả gấp đôi giá ô; mở 5 bộ Thần Thoại và triệu hồi miễn phí 1 vị Thần bất kỳ",
  },
];

export const ALL_DIVINITIES_BY_ID: Record<DivinityId, SwdDivinityDef> =
  Object.fromEntries(ALL_DIVINITIES.map((d) => [d.id, d])) as Record<
    DivinityId,
    SwdDivinityDef
  >;

// ============================================================================
// 10 BASE + 3 PANTHEON OFFICIAL PROGRESS TOKENS
// ============================================================================
export const ALL_PROGRESS_TOKENS: SwdProgressTokenDef[] = [
  {
    id: "agriculture",
    name: "Agriculture",
    nameVi: "Nông Nghiệp",
    immediateCoins: 6,
    vp: 4,
    summaryVi: "+6 xu tức thì và +4 ĐV cuối trận",
  },
  {
    id: "architecture",
    name: "Architecture",
    nameVi: "Kiến Trúc",
    summaryVi: "Mọi Kỳ Quan xây sau này được giảm 2 tài nguyên tùy chọn",
  },
  {
    id: "economy",
    name: "Economy",
    nameVi: "Kinh Tế",
    summaryVi: "Nhận toàn bộ số xu đối thủ phải trả khi mua tài nguyên giao thương",
  },
  {
    id: "law",
    name: "Law",
    nameVi: "Luật Pháp",
    summaryVi: "Tặng 1 biểu tượng Khoa Học mới (Cán Cân) để tiến gần thắng Khoa Học",
  },
  {
    id: "masonry",
    name: "Masonry",
    nameVi: "Xây Dựng Đá",
    summaryVi: "Mọi công trình Xanh Dương xây sau này được giảm 2 tài nguyên tùy chọn",
  },
  {
    id: "mathematics",
    name: "Mathematics",
    nameVi: "Toán Học",
    summaryVi: "+3 ĐV cuối trận cho mỗi Token Tiến Bộ bạn sở hữu (tính cả nó)",
  },
  {
    id: "philosophy",
    name: "Philosophy",
    nameVi: "Triết Học",
    vp: 7,
    summaryVi: "+7 Điểm Vinh Quang cuối trận",
  },
  {
    id: "strategy",
    name: "Strategy",
    nameVi: "Chiến Lược",
    summaryVi: "Mọi công trình Đỏ xây sau này được cộng thêm +1 Khiên quân sự",
  },
  {
    id: "theology",
    name: "Theology",
    nameVi: "Thần Học",
    summaryVi: "Mọi Kỳ Quan xây sau này đều tự động cho đi thêm 1 lượt",
  },
  {
    id: "urbanism",
    name: "Urbanism",
    nameVi: "Đô Thị Hóa",
    immediateCoins: 6,
    summaryVi: "+6 xu tức thì; mỗi lần xây miễn phí qua Liên Kết (Chain) nhận thêm +4 xu",
  },
  // Pantheon Expansion Progress Tokens (3)
  {
    id: "mysticism",
    name: "Mysticism",
    nameVi: "Thần Bí Học",
    summaryVi: "+2 ĐV cuối trận cho mỗi Token Thần Thoại & Token Cúng Tế bạn đang giữ",
    expansion: "pantheon",
  },
  {
    id: "poliorcetics",
    name: "Poliorcetics",
    nameVi: "Vây Thành Chiến",
    summaryVi: "Mỗi khi đẩy quân Khiên quân sự tiến N ô, đối thủ lập tức mất N xu",
    expansion: "pantheon",
  },
  {
    id: "engineering",
    name: "Engineering",
    nameVi: "Kỹ Thuật Công Trình",
    summaryVi: "Mọi công trình có biểu tượng Liên Kết (Chain) đều có thể xây chỉ với 1 xu",
    expansion: "pantheon",
  },
];

export const ALL_CARDS_BY_ID: Record<string, SwdCardDef> = Object.fromEntries(
  [
    ...AGE_1_CARDS,
    ...AGE_2_CARDS,
    ...AGE_3_CARDS,
    ...GUILD_CARDS,
    ...GRAND_TEMPLE_CARDS,
  ].map((c) => [c.id, c])
);

export const ALL_WONDERS_BY_ID: Record<string, SwdWonderDef> = Object.fromEntries(
  ALL_WONDERS.map((w) => [w.id, w])
);

export const ALL_PROGRESS_TOKENS_BY_ID: Record<
  ProgressTokenId,
  SwdProgressTokenDef
> = Object.fromEntries(
  ALL_PROGRESS_TOKENS.map((t) => [t.id, t])
) as Record<ProgressTokenId, SwdProgressTokenDef>;
