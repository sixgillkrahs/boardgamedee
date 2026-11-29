/**
 * 2D Cel-Shaded Sprite Atlas Loader & Exact Coordinate Maps for 7 Wonders Duel + Pantheon.
 * Maps all 78 buildings (73 base + 5 Grand Temples), 14 Wonders, 13 Progress Tokens,
 * 16 Pantheon Divinities + 6 mythology backs, Conflict Board, Pawns, and Tabletop Background.
 */

import type { CSSProperties } from "react";
import type {
  DivinityId,
  MythologyType,
  ProgressTokenId,
  ResourceType,
} from "@/cartridges/seven-wonders-duel";

export const SWD_ATLAS_URLS = {
  bg: "/sprites/swd-match-bg.webp",
  buildings: "/sprites/swd-buildings-cel.webp",
  wonders: "/sprites/swd-wonders-cel.webp",
  tokens: "/sprites/swd-tokens-cel.webp",
  board: "/sprites/swd-board-cel.webp",
  sprites: "/sprites/swd-sprites-cel.webp",
  pantheon: "/sprites/swd-pantheon-cel.webp",
} as const;

export type SwdAtlasKey = keyof typeof SWD_ATLAS_URLS;

export interface AtlasRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

// 1. Buildings Atlas (from buildings_v3.jpg): 12 cols x 8 rows, each card 144 x 222 (1728 x 1776)
export const SWD_CARD_W = 144;
export const SWD_CARD_H = 222;

const BUILDING_GRID: Record<string, [number, number]> = {
  // Row 0 — Age I Brown, Grey, Red
  a1_lumber_yard: [0, 0],
  a1_stone_pit: [0, 1],
  a1_clay_pool: [0, 2],
  a1_logging_camp: [0, 3],
  a1_quarry: [0, 4],
  a1_clay_pit: [0, 5],
  a1_glassworks: [0, 6],
  a1_press: [0, 7],
  a1_stable: [0, 8],
  a1_garrison: [0, 9],
  a1_palisade: [0, 10],
  a1_guard_tower: [0, 11],

  // Row 1 — Age I Green, Yellow, Blue + Age II Sawmill
  a1_scriptorium: [1, 0],
  a1_workshop: [1, 1],
  a1_pharmacist: [1, 2],
  a1_apothecary: [1, 3],
  a1_tavern: [1, 4],
  a1_stone_reserve: [1, 5],
  a1_clay_reserve: [1, 6],
  a1_wood_reserve: [1, 7],
  a1_theater: [1, 8],
  a1_altar: [1, 9],
  a1_baths: [1, 10],
  a2_sawmill: [1, 11],

  // Row 2 — Age II Brown, Grey, Red, Green
  a2_shelf_quarry: [2, 0],
  a2_brickyard: [2, 1],
  a2_glassblower: [2, 2],
  a2_drying_room: [2, 3],
  a2_horse_breeders: [2, 4],
  a2_barracks: [2, 5],
  a2_walls: [2, 6],
  a2_archery_range: [2, 7],
  a2_parade_ground: [2, 8],
  a2_school: [2, 9],
  a2_laboratory: [2, 10],
  a2_dispensary: [2, 11],

  // Row 3 — Age II Green, Yellow, Blue + Age III Circus & Arsenal
  a2_library: [3, 0],
  a2_brewery: [3, 1],
  a2_forum: [3, 2],
  a2_caravansery: [3, 3],
  a2_customs_house: [3, 4],
  a2_temple: [3, 5],
  a2_statue: [3, 6],
  a2_tribunal: [3, 7],
  a2_aqueduct: [3, 8],
  a2_rostrum: [3, 9],
  a3_circus: [3, 10],
  a3_arsenal: [3, 11],

  // Row 4 — Age III Red, Green, Yellow
  a3_siege_workshop: [4, 0],
  a3_fortifications: [4, 1],
  a3_pretorium: [4, 2],
  a3_academy: [4, 3],
  a3_university: [4, 4],
  a3_study: [4, 5],
  a3_observatory: [4, 6],
  a3_arena: [4, 7],
  a3_chamber_of_commerce: [4, 8],
  a3_port: [4, 9],
  a3_lighthouse: [4, 10],
  a3_armory: [4, 11],

  // Row 5 — Age III Blue + 6 Guilds
  a3_palace: [5, 0],
  a3_gardens: [5, 1],
  a3_pantheon: [5, 2],
  a3_town_hall: [5, 3],
  a3_senate: [5, 4],
  a3_obelisk: [5, 5],
  g_merchants: [5, 6],
  g_shipowners: [5, 7],
  g_builders: [5, 8],
  g_magistrates: [5, 9],
  g_scientists: [5, 10],
  g_moneylenders: [5, 11],

  // Row 6 — 7th Guild + 5 Pantheon Grand Temples
  g_tacticians: [6, 0],
  gt_mesopotamia: [6, 5],
  gt_phoenicia: [6, 6],
  gt_greece: [6, 7],
  gt_egypt: [6, 8],
  gt_rome: [6, 9],
};

// Age I/II/III card backs in buildings_v3.jpg (12x8)
const AGE_BACK_GRID: Record<1 | 2 | 3, [number, number]> = {
  1: [6, 10],
  2: [6, 11],
  3: [7, 0],
};

export function getBuildingCardRect(cardId: string): AtlasRect | null {
  const pos = BUILDING_GRID[cardId];
  if (!pos) return null;
  return {
    sx: pos[1] * SWD_CARD_W,
    sy: pos[0] * SWD_CARD_H,
    sw: SWD_CARD_W,
    sh: SWD_CARD_H,
  };
}

export function getAgeCardBackRect(age: 1 | 2 | 3): AtlasRect {
  const [r, c] = AGE_BACK_GRID[age];
  return {
    sx: c * SWD_CARD_W,
    sy: r * SWD_CARD_H,
    sw: SWD_CARD_W,
    sh: SWD_CARD_H,
  };
}

// 2. Wonders Atlas: 5 cols x 3 rows, each wonder 320 x 208 (1600 x 624)
export const SWD_WONDER_W = 320;
export const SWD_WONDER_H = 208;

const WONDER_GRID: Record<string, [number, number]> = {
  w_pyramids: [0, 0],
  w_colossus: [0, 1],
  w_great_lighthouse: [0, 2],
  w_temple_of_artemis: [0, 3],
  w_mausoleum: [0, 4],
  w_great_library: [1, 0],
  w_piraeus: [1, 1],
  w_hanging_gardens: [1, 2],
  w_statue_of_zeus: [1, 3],
  w_sphinx: [1, 4],
  w_appian_way: [2, 0],
  w_circus_maximus: [2, 1],
  w_sanctuary: [2, 2],
  w_divine_theater: [2, 3],
};

export function getWonderRect(wonderId: string): AtlasRect | null {
  const pos = WONDER_GRID[wonderId];
  if (!pos) return null;
  return {
    sx: pos[1] * SWD_WONDER_W,
    sy: pos[0] * SWD_WONDER_H,
    sw: SWD_WONDER_W,
    sh: SWD_WONDER_H,
  };
}

export function getWonderBackRect(): AtlasRect {
  return {
    sx: 4 * SWD_WONDER_W,
    sy: 2 * SWD_WONDER_H,
    sw: SWD_WONDER_W,
    sh: SWD_WONDER_H,
  };
}

// 3. Progress Tokens Atlas: 4 cols x 4 rows, each circular transparent token 144 x 144 (576 x 576)
export const SWD_TOKEN_SIZE = 144;

const TOKEN_GRID: Record<ProgressTokenId, [number, number]> = {
  agriculture: [0, 0],
  architecture: [0, 1],
  economy: [0, 2],
  law: [0, 3],
  masonry: [1, 0],
  mathematics: [1, 1],
  philosophy: [1, 2],
  strategy: [1, 3],
  theology: [2, 0],
  urbanism: [2, 1],
  mysticism: [3, 0],
  poliorcetics: [3, 1],
  engineering: [3, 2],
};

export function getProgressTokenRect(tokenId: ProgressTokenId): AtlasRect {
  const [r, c] = TOKEN_GRID[tokenId];
  return {
    sx: c * SWD_TOKEN_SIZE,
    sy: r * SWD_TOKEN_SIZE,
    sw: SWD_TOKEN_SIZE,
    sh: SWD_TOKEN_SIZE,
  };
}

export function getProgressTokenBackRect(): AtlasRect {
  return {
    sx: 3 * SWD_TOKEN_SIZE,
    sy: 3 * SWD_TOKEN_SIZE,
    sw: SWD_TOKEN_SIZE,
    sh: SWD_TOKEN_SIZE,
  };
}

// 4. Pantheon Divinities Atlas: 6 cols x 4 rows, each card 144 x 256 (864 x 1024)
export const SWD_DIV_W = 144;
export const SWD_DIV_H = 256;

const DIVINITY_GRID: Record<DivinityId, [number, number]> = {
  div_enki: [0, 0],
  div_ishtar: [0, 1],
  div_nisaba: [0, 2],
  div_astarte: [0, 3],
  div_baal: [0, 4],
  div_tanit: [0, 5],
  div_aphrodite: [1, 0],
  div_hades: [1, 1],
  div_zeus: [1, 2],
  div_anubis: [1, 3],
  div_isis: [1, 4],
  div_ra: [1, 5],
  div_mars: [2, 0],
  div_minerva: [2, 1],
  div_neptune: [2, 2],
  div_gate: [2, 3],
};

const MYTHOLOGY_BACK_GRID: Record<MythologyType | "gate", [number, number]> = {
  mesopotamia: [2, 4],
  phoenicia: [2, 5],
  greece: [3, 0],
  egypt: [3, 1],
  rome: [3, 2],
  gate: [3, 3],
};

export function getDivinityRect(divinityId: DivinityId): AtlasRect {
  const [r, c] = DIVINITY_GRID[divinityId];
  return {
    sx: c * SWD_DIV_W,
    sy: r * SWD_DIV_H,
    sw: SWD_DIV_W,
    sh: SWD_DIV_H,
  };
}

export function getMythologyBackRect(mythology: MythologyType | "gate"): AtlasRect {
  const [r, c] = MYTHOLOGY_BACK_GRID[mythology];
  return {
    sx: c * SWD_DIV_W,
    sy: r * SWD_DIV_H,
    sw: SWD_DIV_W,
    sh: SWD_DIV_H,
  };
}

// 5. UI Sprites Atlas (256 x 256 transparent)
export const SWD_SPRITE_RECTS = {
  militaryToken5: { sx: 1, sy: 1, sw: 73, sh: 167 } as AtlasRect,
  militaryToken2: { sx: 75, sy: 1, sw: 61, sh: 141 } as AtlasRect,
  conflictPawn: { sx: 122, sy: 213, sw: 82, sh: 32 } as AtlasRect,
  coinGold: { sx: 91, sy: 214, sw: 31, sh: 31 } as AtlasRect,
  coinBronze: { sx: 219, sy: 169, sw: 33, sh: 33 } as AtlasRect,
  vpLaurel: { sx: 132, sy: 169, sw: 45, sh: 42 } as AtlasRect,
  shieldEmblem: { sx: 91, sy: 169, sw: 40, sh: 44 } as AtlasRect,
  wonderPyramid: { sx: 177, sy: 170, sw: 42, sh: 36 } as AtlasRect,
  resources: {
    glass: { sx: 166, sy: 1, sw: 45, sh: 45 } as AtlasRect,
    stone: { sx: 137, sy: 47, sw: 45, sh: 45 } as AtlasRect,
    wood: { sx: 183, sy: 47, sw: 45, sh: 45 } as AtlasRect,
    clay: { sx: 137, sy: 93, sw: 45, sh: 45 } as AtlasRect,
    papyrus: { sx: 46, sy: 169, sw: 44, sh: 44 } as AtlasRect,
  } as Record<ResourceType, AtlasRect>,
};

// ============================================================================
// BROWSER IMAGE CACHE & PRELOADER
// ============================================================================

const imageCache: Partial<Record<SwdAtlasKey, HTMLImageElement>> = {};
const loadedFlags: Partial<Record<SwdAtlasKey, boolean>> = {};

export function getSwdAtlasImage(key: SwdAtlasKey): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  let img = imageCache[key];
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.onload = () => {
      loadedFlags[key] = true;
    };
    img.src = SWD_ATLAS_URLS[key];
    imageCache[key] = img;
  }
  if (img.complete && img.naturalWidth > 0) {
    loadedFlags[key] = true;
    return img;
  }
  return loadedFlags[key] ? img : null;
}

export function preloadAllSwdAtlases(): void {
  (Object.keys(SWD_ATLAS_URLS) as SwdAtlasKey[]).forEach((k) => {
    void getSwdAtlasImage(k);
  });
}

// ============================================================================
// CSS SPRITE STYLES FOR HTML MODALS
// ============================================================================

export function getWonderCssStyle(wonderId: string): CSSProperties | null {
  const pos = WONDER_GRID[wonderId];
  if (!pos) return null;
  const [row, col] = pos;
  return {
    backgroundImage: `url(${SWD_ATLAS_URLS.wonders})`,
    backgroundSize: "500% 300%",
    backgroundPosition: `${(col / 4) * 100}% ${(row / 2) * 100}%`,
    backgroundRepeat: "no-repeat",
  };
}

export function getProgressTokenCssStyle(
  tokenId: ProgressTokenId
): CSSProperties {
  const [row, col] = TOKEN_GRID[tokenId];
  return {
    backgroundImage: `url(${SWD_ATLAS_URLS.tokens})`,
    backgroundSize: "400% 400%",
    backgroundPosition: `${(col / 3) * 100}% ${(row / 3) * 100}%`,
    backgroundRepeat: "no-repeat",
  };
}

export function getBuildingCardCssStyle(
  cardId: string
): CSSProperties | null {
  const pos = BUILDING_GRID[cardId];
  if (!pos) return null;
  const [row, col] = pos;
  return {
    backgroundImage: `url(${SWD_ATLAS_URLS.buildings})`,
    backgroundSize: "1200% 800%",
    backgroundPosition: `${(col / 11) * 100}% ${(row / 7) * 100}%`,
    backgroundRepeat: "no-repeat",
  };
}

export function getDivinityCssStyle(divinityId: DivinityId): CSSProperties {
  const [row, col] = DIVINITY_GRID[divinityId];
  return {
    backgroundImage: `url(${SWD_ATLAS_URLS.pantheon})`,
    backgroundSize: "600% 400%",
    backgroundPosition: `${(col / 5) * 100}% ${(row / 3) * 100}%`,
    backgroundRepeat: "no-repeat",
  };
}

export function getMythologyBackCssStyle(
  mythology: MythologyType | "gate"
): CSSProperties {
  const [row, col] = MYTHOLOGY_BACK_GRID[mythology];
  return {
    backgroundImage: `url(${SWD_ATLAS_URLS.pantheon})`,
    backgroundSize: "600% 400%",
    backgroundPosition: `${(col / 5) * 100}% ${(row / 3) * 100}%`,
    backgroundRepeat: "no-repeat",
  };
}
