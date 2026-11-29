import type {
  SplendorCardTier,
  SplendorDevCard,
  SplendorGemColor,
  SplendorNobleTile,
  SplendorTokenColor,
} from "@/cartridges/splendor";

// 16-bit Pixel Art Sprite Atlas for Official Splendor Development Cards & Deck Backs
// Grid: 5 columns x 6 rows, 96x134 px per tile (480x804 total lossless WebP)
// Rows 0..4: Blue (Sapphire), Black (Onyx), Red (Ruby), Green (Emerald), White (Diamond)
//   Cols 0..4: Mine -> Early Transport/Artisan -> Artisan/Caravan -> Guild Shop -> Grand Palace
// Row 5: Official Splendor Card Backs (Col 0 = Tier 1 Green, Col 1 = Tier 2 Gold, Col 2 = Tier 3 Blue)
export const SPLENDOR_CARD_ATLAS_URL = "/sprites/splendor-cards-pixel.webp";
export const SPLENDOR_CARD_TILE_W = 96;
export const SPLENDOR_CARD_TILE_H = 134;

export interface SplendorAtlasRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const BONUS_TO_ATLAS_ROW: Record<SplendorGemColor, number> = {
  blue: 0,
  black: 1,
  red: 2,
  green: 3,
  white: 4,
};

// Authentic progression per tier across the 5 columns (0: Mine, 1-2: Transport/Artisan, 3: Shop, 4: Palace)
const TIER_ART_COLUMNS: Record<SplendorCardTier, readonly number[]> = {
  1: [0, 1, 0, 2, 1, 0, 2, 1],
  2: [1, 2, 3, 2, 3, 1],
  3: [3, 4, 3, 4],
};

function parseCardIndex(card: SplendorDevCard): number {
  const dashIdx = card.id.lastIndexOf("-");
  if (dashIdx >= 0) {
    const parsed = Number.parseInt(card.id.slice(dashIdx + 1), 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return Math.max(0, card.artVariant);
}

export function getSplendorCardArtRect(card: SplendorDevCard): SplendorAtlasRect {
  const row = BONUS_TO_ATLAS_ROW[card.bonus];
  const cols = TIER_ART_COLUMNS[card.tier];
  const col = cols[parseCardIndex(card) % cols.length] ?? 0;
  return {
    sx: col * SPLENDOR_CARD_TILE_W,
    sy: row * SPLENDOR_CARD_TILE_H,
    sw: SPLENDOR_CARD_TILE_W,
    sh: SPLENDOR_CARD_TILE_H,
  };
}

export function getSplendorDeckBackRect(tier: SplendorCardTier): SplendorAtlasRect {
  const col = tier - 1; // Tier 1 -> col 0, Tier 2 -> col 1, Tier 3 -> col 2
  return {
    sx: col * SPLENDOR_CARD_TILE_W,
    sy: 5 * SPLENDOR_CARD_TILE_H,
    sw: SPLENDOR_CARD_TILE_W,
    sh: SPLENDOR_CARD_TILE_H,
  };
}

let cachedSplendorAtlasImg: HTMLImageElement | null = null;
let splendorAtlasLoaded = false;
const splendorAtlasListeners = new Set<() => void>();

export function getSplendorCardPixelAtlas(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (splendorAtlasLoaded && cachedSplendorAtlasImg) {
    return cachedSplendorAtlasImg;
  }
  if (onLoad) {
    splendorAtlasListeners.add(onLoad);
  }
  if (!cachedSplendorAtlasImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      splendorAtlasLoaded = true;
      splendorAtlasListeners.forEach((fn) => fn());
      splendorAtlasListeners.clear();
    };
    img.src = SPLENDOR_CARD_ATLAS_URL;
    cachedSplendorAtlasImg = img;
  }
  return splendorAtlasLoaded ? cachedSplendorAtlasImg : null;
}

// 16-bit Pixel Art Sprite Atlas for all 10 Official Splendor Nobles
// Grid: 5 columns x 2 rows, 96x96 px per square portrait (480x192 total lossless WebP)
export const SPLENDOR_NOBLE_ATLAS_URL = "/sprites/splendor-nobles-pixel.webp";
export const SPLENDOR_NOBLE_TILE_SIZE = 96;

// Exact historical 1-to-1 portrait mapping (col, row)
const NOBLE_ID_TO_GRID: Record<string, readonly [number, number]> = {
  "noble-isabella": [3, 0], // Isabella I of Castile
  "noble-medici": [2, 0], // Florentine Medici / Machiavelli
  "noble-charles": [2, 1], // Emperor Charles V in plate armor
  "noble-suleiman": [1, 0], // Suleiman the Magnificent
  "noble-francis": [1, 1], // King Francis I with Fleur-de-lis
  "noble-mary": [0, 1], // Mary Stuart in Scottish Highlands
  "noble-henry": [4, 0], // King Henry VIII
  "noble-catherine": [3, 1], // Catherine de' Medici
  "noble-borgia": [0, 0], // Crimson Tudor / Renaissance Noble
  "noble-anne": [4, 1], // Anne of Brittany
};

export function getSplendorNobleArtRect(
  noble: SplendorNobleTile
): SplendorAtlasRect {
  const mapped = NOBLE_ID_TO_GRID[noble.id];
  const col = mapped ? mapped[0] : Math.abs(noble.portraitVariant) % 5;
  const row = mapped ? mapped[1] : Math.floor((Math.abs(noble.portraitVariant) % 10) / 5);
  return {
    sx: col * SPLENDOR_NOBLE_TILE_SIZE,
    sy: row * SPLENDOR_NOBLE_TILE_SIZE,
    sw: SPLENDOR_NOBLE_TILE_SIZE,
    sh: SPLENDOR_NOBLE_TILE_SIZE,
  };
}

let cachedNobleAtlasImg: HTMLImageElement | null = null;
let nobleAtlasLoaded = false;
const nobleAtlasListeners = new Set<() => void>();

export function getSplendorNoblePixelAtlas(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (nobleAtlasLoaded && cachedNobleAtlasImg) {
    return cachedNobleAtlasImg;
  }
  if (onLoad) {
    nobleAtlasListeners.add(onLoad);
  }
  if (!cachedNobleAtlasImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      nobleAtlasLoaded = true;
      nobleAtlasListeners.forEach((fn) => fn());
      nobleAtlasListeners.clear();
    };
    img.src = SPLENDOR_NOBLE_ATLAS_URL;
    cachedNobleAtlasImg = img;
  }
  return nobleAtlasLoaded ? cachedNobleAtlasImg : null;
}

// 16-bit Pixel Art Gem Icons (Row 0) & Luxury Poker Chip Tokens (Row 1) for Splendor
// Grid: 6 columns x 2 rows, 48x48 px per tile (288x96 total lossless WebP)
export const SPLENDOR_GEM_ATLAS_URL = "/sprites/splendor-gems-pixel.webp";
export const SPLENDOR_GEM_TILE_SIZE = 48;

export const SPLENDOR_GEM_ICON_RECTS: Record<
  SplendorTokenColor,
  SplendorAtlasRect
> = {
  white: { sx: 0, sy: 0, sw: 48, sh: 48 },
  blue: { sx: 48, sy: 0, sw: 48, sh: 48 },
  green: { sx: 96, sy: 0, sw: 48, sh: 48 },
  red: { sx: 144, sy: 0, sw: 48, sh: 48 },
  black: { sx: 192, sy: 0, sw: 48, sh: 48 },
  gold: { sx: 240, sy: 0, sw: 48, sh: 48 },
};

export const SPLENDOR_GEM_CHIP_RECTS: Record<
  SplendorTokenColor,
  SplendorAtlasRect
> = {
  white: { sx: 0, sy: 48, sw: 48, sh: 48 },
  blue: { sx: 48, sy: 48, sw: 48, sh: 48 },
  green: { sx: 96, sy: 48, sw: 48, sh: 48 },
  red: { sx: 144, sy: 48, sw: 48, sh: 48 },
  black: { sx: 192, sy: 48, sw: 48, sh: 48 },
  gold: { sx: 240, sy: 48, sw: 48, sh: 48 },
};

let cachedGemAtlasImg: HTMLImageElement | null = null;
let gemAtlasLoaded = false;
const gemAtlasListeners = new Set<() => void>();

export function getSplendorGemPixelAtlas(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (gemAtlasLoaded && cachedGemAtlasImg) {
    return cachedGemAtlasImg;
  }
  if (onLoad) {
    gemAtlasListeners.add(onLoad);
  }
  if (!cachedGemAtlasImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      gemAtlasLoaded = true;
      gemAtlasListeners.forEach((fn) => fn());
      gemAtlasListeners.clear();
    };
    img.src = SPLENDOR_GEM_ATLAS_URL;
    cachedGemAtlasImg = img;
  }
  return gemAtlasLoaded ? cachedGemAtlasImg : null;
}

// 16-bit Pixel Art UI Badges & Numerals for Official Splendor Cards & Nobles
// Grid: 10 columns x 3 rows, 36x36 px per tile (360x108 total lossless WebP)
// Row 0 (cols 0..4): Rectangular glowing bonus badges [white, blue, green, red, black]
// Row 1 (cols 0..4): Glossy spherical cost orbs [white, blue, green, red, black]
// Row 2 (cols 0..9): Calligraphic outlined Splendor numerals [1..9, 10+]
export const SPLENDOR_UI_ATLAS_URL = "/sprites/splendor-ui-pixel.webp";
export const SPLENDOR_UI_TILE_SIZE = 36;

export const SPLENDOR_BONUS_RECT_SPRITES: Record<
  SplendorGemColor,
  SplendorAtlasRect
> = {
  white: { sx: 0, sy: 0, sw: 36, sh: 36 },
  blue: { sx: 36, sy: 0, sw: 36, sh: 36 },
  green: { sx: 72, sy: 0, sw: 36, sh: 36 },
  red: { sx: 108, sy: 0, sw: 36, sh: 36 },
  black: { sx: 144, sy: 0, sw: 36, sh: 36 },
};

export const SPLENDOR_COST_ORB_SPRITES: Record<
  SplendorGemColor,
  SplendorAtlasRect
> = {
  white: { sx: 0, sy: 36, sw: 36, sh: 36 },
  blue: { sx: 36, sy: 36, sw: 36, sh: 36 },
  green: { sx: 72, sy: 36, sw: 36, sh: 36 },
  red: { sx: 108, sy: 36, sw: 36, sh: 36 },
  black: { sx: 144, sy: 36, sw: 36, sh: 36 },
};

export function getSplendorDigitRect(value: number): SplendorAtlasRect | null {
  if (!Number.isFinite(value) || value < 1) return null;
  const col = value >= 10 ? 9 : Math.floor(value) - 1;
  return {
    sx: col * SPLENDOR_UI_TILE_SIZE,
    sy: 2 * SPLENDOR_UI_TILE_SIZE,
    sw: SPLENDOR_UI_TILE_SIZE,
    sh: SPLENDOR_UI_TILE_SIZE,
  };
}

let cachedUiAtlasImg: HTMLImageElement | null = null;
let uiAtlasLoaded = false;
const uiAtlasListeners = new Set<() => void>();

export function getSplendorUiPixelAtlas(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (uiAtlasLoaded && cachedUiAtlasImg) {
    return cachedUiAtlasImg;
  }
  if (onLoad) {
    uiAtlasListeners.add(onLoad);
  }
  if (!cachedUiAtlasImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      uiAtlasLoaded = true;
      uiAtlasListeners.forEach((fn) => fn());
      uiAtlasListeners.clear();
    };
    img.src = SPLENDOR_UI_ATLAS_URL;
    cachedUiAtlasImg = img;
  }
  return uiAtlasLoaded ? cachedUiAtlasImg : null;
}

// Official Splendor Renaissance Jeweler Tabletop Background (879x1024 WebP)
export const SPLENDOR_BG_URL = "/sprites/splendor-bg.webp";

let cachedBgImg: HTMLImageElement | null = null;
let bgLoaded = false;
const bgListeners = new Set<() => void>();

export function getSplendorBackgroundImage(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (bgLoaded && cachedBgImg) {
    return cachedBgImg;
  }
  if (onLoad) {
    bgListeners.add(onLoad);
  }
  if (!cachedBgImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      bgLoaded = true;
      bgListeners.forEach((fn) => fn());
      bgListeners.clear();
    };
    img.src = SPLENDOR_BG_URL;
    cachedBgImg = img;
  }
  return bgLoaded ? cachedBgImg : null;
}
