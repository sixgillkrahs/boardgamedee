import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import {
  PATCHWORK_BOARD_SIZE,
  PATCHWORK_BUTTON_MARKERS,
  PATCHWORK_THEME_META,
  PATCHWORK_TRACK_LAST,
  type PatchworkFabricId,
  type PatchworkGrid,
  type PatchworkPlayerView,
  type PatchworkProjectedSeat,
  type PatchworkThemeId,
} from "@/cartridges/patchwork";

export const PATCHWORK_MATCH_BG_URL = "/sprites/patchwork-match-bg.webp";
export const PATCHWORK_TIMEBOARD_URLS: Record<PatchworkThemeId, string> = {
  classic: "/sprites/patchwork-timeboard.webp",
  americana: "/sprites/patchwork-timeboard-americana.webp",
  halloween: "/sprites/patchwork-timeboard-halloween.webp",
};
export const PATCHWORK_QUILTBOARD_URL = "/sprites/patchwork-quiltboard.webp";
export const PATCHWORK_PRICE_TAG_URL = "/sprites/patchwork-price-tag.webp";
export const PATCHWORK_SPRITES_URL = "/sprites/patchwork-sprites-pixel.webp";
export const QUILT_BOARD_GRID_INSET_FRAC = 0.038;

const THEME_ROW: Record<PatchworkThemeId, number> = {
  classic: 0,
  americana: 1,
  halloween: 2,
};

export type PatchworkIconKind =
  | "button"
  | "button5"
  | "hourglass"
  | "pawn"
  | "token_p1"
  | "token_p2"
  | "leather"
  | "bonus7";

const ICON_COL: Record<PatchworkIconKind, number> = {
  button: 0,
  button5: 1,
  hourglass: 2,
  pawn: 3,
  token_p1: 4,
  token_p2: 5,
  leather: 6,
  bonus7: 7,
};

const FABRIC_COL: Record<PatchworkFabricId, number> = {
  plaid_red: 0,
  gingham_teal: 1,
  polka_gold: 2,
  calico_rose: 3,
  stripe_navy: 4,
  denim_sky: 5,
  tartan_emerald: 6,
  star_indigo: 7,
  honey_amber: 8,
  argyle_plum: 9,
  floral_mint: 10,
  brocade_coral: 11,
  leather: 12,
};

const FABRIC_FALLBACK_HEX: Record<PatchworkFabricId, string> = {
  plaid_red: "#dc2626",
  gingham_teal: "#14b8a6",
  polka_gold: "#eab308",
  calico_rose: "#9f1239",
  stripe_navy: "#1e3a8a",
  denim_sky: "#3b82f6",
  tartan_emerald: "#16a34a",
  star_indigo: "#4338ca",
  honey_amber: "#f59e0b",
  argyle_plum: "#9333ea",
  floral_mint: "#10b981",
  brocade_coral: "#f97316",
  leather: "#78350f",
};

let cachedBgImg: HTMLImageElement | null = null;
let bgLoaded = false;
const bgListeners = new Set<() => void>();

export function getPatchworkMatchBg(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (bgLoaded && cachedBgImg) return cachedBgImg;
  if (onLoad) bgListeners.add(onLoad);
  if (!cachedBgImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      bgLoaded = true;
      bgListeners.forEach((fn) => fn());
      bgListeners.clear();
    };
    img.src = PATCHWORK_MATCH_BG_URL;
    cachedBgImg = img;
  }
  return bgLoaded ? cachedBgImg : null;
}

const cachedTimeBoardImgs = new Map<PatchworkThemeId, HTMLImageElement>();
const loadedTimeBoards = new Set<PatchworkThemeId>();
const timeBoardListeners = new Map<PatchworkThemeId, Set<() => void>>();

export function getPatchworkTimeBoardImg(
  theme: PatchworkThemeId = "classic",
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (loadedTimeBoards.has(theme)) {
    return cachedTimeBoardImgs.get(theme) ?? null;
  }
  if (onLoad) {
    let set = timeBoardListeners.get(theme);
    if (!set) {
      set = new Set();
      timeBoardListeners.set(theme, set);
    }
    set.add(onLoad);
  }
  if (!cachedTimeBoardImgs.has(theme)) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      loadedTimeBoards.add(theme);
      const set = timeBoardListeners.get(theme);
      if (set) {
        set.forEach((fn) => fn());
        set.clear();
      }
    };
    img.src = PATCHWORK_TIMEBOARD_URLS[theme] ?? PATCHWORK_TIMEBOARD_URLS.classic;
    cachedTimeBoardImgs.set(theme, img);
  }
  return loadedTimeBoards.has(theme)
    ? (cachedTimeBoardImgs.get(theme) ?? null)
    : null;
}

let cachedQuiltBoardImg: HTMLImageElement | null = null;
let quiltBoardLoaded = false;
const quiltBoardListeners = new Set<() => void>();

export function getPatchworkQuiltBoardImg(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (quiltBoardLoaded && cachedQuiltBoardImg) return cachedQuiltBoardImg;
  if (onLoad) quiltBoardListeners.add(onLoad);
  if (!cachedQuiltBoardImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      quiltBoardLoaded = true;
      quiltBoardListeners.forEach((fn) => fn());
      quiltBoardListeners.clear();
    };
    img.src = PATCHWORK_QUILTBOARD_URL;
    cachedQuiltBoardImg = img;
  }
  return quiltBoardLoaded ? cachedQuiltBoardImg : null;
}

let cachedPriceTagImg: HTMLImageElement | null = null;
let priceTagLoaded = false;
const priceTagListeners = new Set<() => void>();

export function getPatchworkPriceTagImg(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (priceTagLoaded && cachedPriceTagImg) return cachedPriceTagImg;
  if (onLoad) priceTagListeners.add(onLoad);
  if (!cachedPriceTagImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      priceTagLoaded = true;
      priceTagListeners.forEach((fn) => fn());
      priceTagListeners.clear();
    };
    img.src = PATCHWORK_PRICE_TAG_URL;
    cachedPriceTagImg = img;
  }
  return priceTagLoaded ? cachedPriceTagImg : null;
}

let cachedSpritesImg: HTMLImageElement | null = null;
let spritesLoaded = false;
const spritesListeners = new Set<() => void>();

export function getPatchworkSpritesAtlas(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (spritesLoaded && cachedSpritesImg) return cachedSpritesImg;
  if (onLoad) spritesListeners.add(onLoad);
  if (!cachedSpritesImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      spritesLoaded = true;
      spritesListeners.forEach((fn) => fn());
      spritesListeners.clear();
    };
    img.src = PATCHWORK_SPRITES_URL;
    cachedSpritesImg = img;
  }
  return spritesLoaded ? cachedSpritesImg : null;
}

let staticBgCacheCanvas: HTMLCanvasElement | null = null;
let staticBgCacheKey = "";

/**
 * Draws the illustrated comic-painted Artisan Tailor Workbench background
 * using an offscreen cached layer rebuilt only on resize or image decode.
 */
export function drawPatchworkBackground2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  const rw = Math.max(1, Math.round(width));
  const rh = Math.max(1, Math.round(height));
  const bg = getPatchworkMatchBg();
  const hasImg = Boolean(bg && bg.naturalWidth > 0 && bg.naturalHeight > 0);
  const key = `${rw}x${rh}:${hasImg ? 1 : 0}`;

  if (typeof document !== "undefined") {
    if (!staticBgCacheCanvas) {
      staticBgCacheCanvas = document.createElement("canvas");
      staticBgCacheKey = "";
    }
    if (staticBgCacheKey !== key) {
      staticBgCacheCanvas.width = rw;
      staticBgCacheCanvas.height = rh;
      const bctx = staticBgCacheCanvas.getContext("2d");
      if (bctx) {
        if (hasImg && bg) {
          bctx.imageSmoothingEnabled = true;
          bctx.imageSmoothingQuality = "high";
          const imgRatio = bg.naturalWidth / bg.naturalHeight;
          const canvasRatio = rw / Math.max(1, rh);
          let dw = rw;
          let dh = rh;
          let dx = 0;
          let dy = 0;
          if (canvasRatio > imgRatio) {
            dw = rw;
            dh = rw / imgRatio;
            dy = (rh - dh) * 0.5;
          } else {
            dh = rh;
            dw = rh * imgRatio;
            dx = (rw - dw) * 0.5;
          }
          bctx.drawImage(bg, dx, dy, dw, dh);

          const vig = bctx.createRadialGradient(
            rw * 0.5,
            rh * 0.48,
            Math.min(rw, rh) * 0.22,
            rw * 0.5,
            rh * 0.5,
            Math.max(rw, rh) * 0.78
          );
          vig.addColorStop(0, "rgba(10, 16, 28, 0.14)");
          vig.addColorStop(0.7, "rgba(10, 16, 28, 0.28)");
          vig.addColorStop(1, "rgba(6, 10, 20, 0.54)");
          bctx.fillStyle = vig;
          bctx.fillRect(0, 0, rw, rh);
        } else {
          const grad = bctx.createLinearGradient(0, 0, 0, rh);
          grad.addColorStop(0, "#1e1b38");
          grad.addColorStop(0.5, "#152238");
          grad.addColorStop(1, "#0f172a");
          bctx.fillStyle = grad;
          bctx.fillRect(0, 0, rw, rh);
        }
        staticBgCacheKey = key;
      }
    }
    if (staticBgCacheKey === key) {
      ctx.drawImage(staticBgCacheCanvas, 0, 0, width, height);
      return;
    }
  }

  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#1e1b38");
  grad.addColorStop(0.5, "#152238");
  grad.addColorStop(1, "#0f172a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * Draws a crisp 16-bit cel-shaded dark-outlined icon from `patchwork-sprites-pixel.webp`
 * using the active theme row (0 = classic, 1 = americana, 2 = halloween).
 */
export function drawPatchworkIcon2D(
  ctx: CanvasRenderingContext2D,
  kind: PatchworkIconKind,
  cx: number,
  cy: number,
  size: number,
  theme: PatchworkThemeId = "classic"
) {
  const atlas = getPatchworkSpritesAtlas();
  const s = Math.max(8, Math.round(size));
  const row = THEME_ROW[theme] ?? 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (atlas) {
    const col = ICON_COL[kind];
    ctx.drawImage(
      atlas,
      col * 64,
      row * 64,
      64,
      64,
      Math.round(cx - s / 2),
      Math.round(cy - s / 2),
      s,
      s
    );
  } else {
    ctx.fillStyle =
      kind === "button"
        ? "#3b82f6"
        : kind === "token_p1"
          ? "#14b8a6"
          : kind === "token_p2"
            ? "#f97316"
            : kind === "leather"
              ? "#92400e"
              : "#facc15";
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a single stitched 16-bit woven fabric cell, seamlessly fusing edges where
 * `edgesMask` indicates an adjacent cell belonging to the same patch
 * (bit 1=top, 2=right, 4=bottom, 8=left).
 */
export function drawPatchworkFabricCell2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cellSize: number,
  fabric: PatchworkFabricId,
  edgesMask: number,
  options?: {
    hasButton?: boolean;
    alpha?: number;
    tintOverlay?: string;
    isLeather?: boolean;
    theme?: PatchworkThemeId;
  }
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const s = Math.round(cellSize);
  const atlas = getPatchworkSpritesAtlas();
  const theme = options?.theme ?? "classic";
  const themeRow = THEME_ROW[theme] ?? 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (options?.alpha !== undefined) {
    ctx.globalAlpha = options.alpha;
  }

  // 1. Base 16-bit woven fabric tile (y=192 in 3-theme atlas) or themed 1x1 special patch sprite
  if (atlas && (options?.isLeather || fabric === "leather")) {
    ctx.drawImage(atlas, 6 * 64, themeRow * 64, 64, 64, rx, ry, s, s);
  } else if (atlas) {
    const col = FABRIC_COL[fabric] ?? 0;
    ctx.drawImage(atlas, col * 32, 192, 32, 32, rx, ry, s, s);
  } else {
    ctx.fillStyle = FABRIC_FALLBACK_HEX[fabric] ?? "#3b82f6";
    ctx.fillRect(rx, ry, s, s);
  }

  // Optional ghost/preview tint overlay
  if (options?.tintOverlay) {
    ctx.fillStyle = options.tintOverlay;
    ctx.fillRect(rx, ry, s, s);
  }

  // 2. Exterior comic dark outlines + 3D cel bevels + white running-stitch dashed seams
  const hasTop = (edgesMask & 1) !== 0;
  const hasRight = (edgesMask & 2) !== 0;
  const hasBottom = (edgesMask & 4) !== 0;
  const hasLeft = (edgesMask & 8) !== 0;

  // Soft 3D cel highlight on exposed top/left edges & shadow on bottom/right
  ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
  if (!hasTop) ctx.fillRect(rx, ry + 1, s, 2);
  if (!hasLeft) ctx.fillRect(rx + 1, ry, 2, s);

  ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
  if (!hasBottom) ctx.fillRect(rx, ry + s - 3, s, 2);
  if (!hasRight) ctx.fillRect(rx + s - 3, ry, 2, s);

  // Dashed white sewing stitch inset along exterior perimeter
  if (fabric !== "leather" && s >= 14) {
    const inset = Math.max(2, Math.round(s * 0.14));
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    if (!hasTop) {
      ctx.moveTo(rx + (hasLeft ? 0 : inset), ry + inset);
      ctx.lineTo(rx + s - (hasRight ? 0 : inset), ry + inset);
    }
    if (!hasBottom) {
      ctx.moveTo(rx + (hasLeft ? 0 : inset), ry + s - inset);
      ctx.lineTo(rx + s - (hasRight ? 0 : inset), ry + s - inset);
    }
    if (!hasLeft) {
      ctx.moveTo(rx + inset, ry + (hasTop ? 0 : inset));
      ctx.lineTo(rx + inset, ry + s - (hasBottom ? 0 : inset));
    }
    if (!hasRight) {
      ctx.moveTo(rx + s - inset, ry + (hasTop ? 0 : inset));
      ctx.lineTo(rx + s - inset, ry + s - (hasBottom ? 0 : inset));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Bold King-of-Tokyo style dark exterior contour (`2px`)
  ctx.fillStyle = "#090d16";
  if (!hasTop) ctx.fillRect(rx, ry, s, 2);
  if (!hasBottom) ctx.fillRect(rx, ry + s - 2, s, 2);
  if (!hasLeft) ctx.fillRect(rx, ry, 2, s);
  if (!hasRight) ctx.fillRect(rx + s - 2, ry, 2, s);

  // 3. Sewn-on themed currency button/eyeball sprite for income-producing cells
  if (options?.hasButton && s >= 12) {
    drawPatchworkIcon2D(ctx, "button", rx + s * 0.5, ry + s * 0.5, s * 0.64, theme);
  }

  ctx.restore();
}

/**
 * Draws a full polyomino patch (market ring, hover preview, or ghost preview).
 */
export function drawPatchworkPolyomino2D(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  cellSize: number,
  cells: readonly (readonly [number, number])[],
  fabric: PatchworkFabricId,
  incomeButtons: number,
  options?: {
    alpha?: number;
    tintOverlay?: string;
    shadow?: boolean;
    glowColor?: string;
    theme?: PatchworkThemeId;
  }
) {
  const cellSet = new Set(cells.map(([r, c]) => `${r},${c}`));

  if (options?.glowColor) {
    ctx.save();
    ctx.shadowColor = options.glowColor;
    ctx.shadowBlur = 14;
    ctx.fillStyle = options.glowColor;
    for (const [r, c] of cells) {
      ctx.fillRect(
        Math.round(originX + c * cellSize - 1),
        Math.round(originY + r * cellSize - 1),
        Math.round(cellSize + 2),
        Math.round(cellSize + 2)
      );
    }
    ctx.restore();
  }

  if (options?.shadow) {
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    for (const [r, c] of cells) {
      ctx.fillRect(
        Math.round(originX + c * cellSize + 3),
        Math.round(originY + r * cellSize + 4),
        Math.round(cellSize),
        Math.round(cellSize)
      );
    }
    ctx.restore();
  }

  cells.forEach(([r, c], idx) => {
    let edges = 0;
    if (cellSet.has(`${r - 1},${c}`)) edges |= 1;
    if (cellSet.has(`${r},${c + 1}`)) edges |= 2;
    if (cellSet.has(`${r + 1},${c}`)) edges |= 4;
    if (cellSet.has(`${r},${c - 1}`)) edges |= 8;

    drawPatchworkFabricCell2D(
      ctx,
      originX + c * cellSize,
      originY + r * cellSize,
      cellSize,
      fabric,
      edges,
      {
        hasButton: idx < incomeButtons,
        alpha: options?.alpha,
        tintOverlay: options?.tintOverlay,
        theme: options?.theme,
      }
    );
  });
}

/**
 * Draws the official themed Patchwork Price Tag (`patchwork-price-tag.webp`, 3 stacked rows:
 * Classic cream tag, Americana pale-blue tag, Halloween cracked stone tag).
 */
export function drawPatchworkPriceTag2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tagW: number,
  cost: number,
  time: number,
  options?: {
    unaffordable?: boolean;
    alpha?: number;
    theme?: PatchworkThemeId;
  }
) {
  const fonts = getCanvasFontFamilies();
  const theme = options?.theme ?? "classic";
  const row = THEME_ROW[theme] ?? 0;
  const tw = Math.max(38, Math.round(tagW));
  const th = Math.max(16, Math.round(tw * (52 / 128)));
  const x = Math.round(cx - tw / 2);
  const y = Math.round(cy - th / 2);
  const tagImg = getPatchworkPriceTagImg();

  ctx.save();
  if (options?.alpha !== undefined) {
    ctx.globalAlpha = options.alpha;
  }

  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  drawRoundedRect(ctx, x + 1.5, y + 2.5, tw, th, 3);
  ctx.fill();

  if (tagImg && tagImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tagImg, 0, row * 52, 128, 52, x, y, tw, th);
  } else {
    drawRoundedRect(ctx, x, y, tw, th, 3);
    ctx.fillStyle = theme === "halloween" ? "#cbd5e1" : "#fef3c7";
    ctx.fill();
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  const fontSize = Math.max(8, Math.min(14, Math.round(th * 0.56)));
  ctx.font = `900 ${fontSize}px ${fonts.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const drawNum = (text: string, nx: number, ny: number, fillHex: string) => {
    ctx.lineWidth = 2.2;
    ctx.strokeStyle =
      theme === "halloween"
        ? "rgba(241, 245, 249, 0.95)"
        : "rgba(255, 251, 235, 0.92)";
    ctx.strokeText(text, nx, ny);
    ctx.fillStyle = fillHex;
    ctx.fillText(text, nx, ny);
  };

  // Tune digit coordinates gently per tag style so numbers sit cleanly beside icons
  const costXFrac = theme === "halloween" ? 0.17 : 0.2;
  const timeXFrac = theme === "halloween" ? 0.58 : 0.61;
  const costYFrac = theme === "americana" ? 0.54 : 0.53;
  const timeYFrac = theme === "halloween" ? 0.52 : 0.48;

  drawNum(
    String(cost),
    x + tw * costXFrac,
    y + th * costYFrac,
    options?.unaffordable ? "#dc2626" : "#0f172a"
  );
  drawNum(
    String(time),
    x + tw * timeXFrac,
    y + th * timeYFrac,
    theme === "americana" ? "#1e3a8a" : theme === "halloween" ? "#1e1b4b" : "#451a03"
  );

  // Tiny metallic tack/pin dot on the left tag eyelet so it looks pinned onto the fabric
  ctx.fillStyle = theme === "halloween" ? "#94a3b8" : "#f59e0b";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + Math.max(3, tw * 0.06), y + th * 0.52, Math.max(1.6, th * 0.09), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Exact 54 clockwise spiral space coordinates `(col, row)` in `[0..7, 0..7]` on the
 * official Patchwork 8x8 Spiral Time Board (`patchwork-timeboard.webp`),
 * matching all 9 printed blue buttons (5,11,17,23,29,35,41,47,53) and 5 leather spaces (26,32,38,44,50).
 */
export const PATCHWORK_SPIRAL_CELLS: readonly (readonly [number, number])[] = [
  [0, 6.2], // 0: Orange START rectangle (col 0, rows 5..7)
  [0, 4], [0, 3], [0, 2], [0, 1], [0, 0], // 1..5 (Blue button before 5)
  [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], // 6..12 (Blue button before 11)
  [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7], // 13..19 (Blue button before 17)
  [6, 7], [5, 7], [4, 7], [3, 7], [2, 7], [1, 7], // 20..25 (Blue button before 23)
  // Leather #1 at (1, 6) between 25 & 26
  [1, 5], [1, 4], [1, 3], [1, 2], [1, 1], // 26..30 (Blue button before 29)
  [2, 1], // 31
  // Leather #2 at (3, 1) between 31 & 32
  [4, 1], [5, 1], [6, 1], [6, 2], // 32..35 (Blue button before 35)
  [6, 3], [6, 4], // 36..37
  // Leather #3 at (6, 5) between 37 & 38
  [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], // 38..42 (Blue button before 41)
  [2, 5], // 43
  // Leather #4 at (2, 4) between 43 & 44
  [2, 3], [2, 2], [3, 2], [4, 2], [5, 2], // 44..48 (Blue button before 47)
  [5, 3], // 49
  // Leather #5 at (5, 4) between 49 & 50
  [5, 5], [4, 5], [3, 5], // 50..52
  [3.5, 3.5], // 53: Center 2x2 Orange FINISH square (Blue button before 53)
];

export const PATCHWORK_LEATHER_CELLS: Record<number, readonly [number, number]> = {
  26: [1, 6],
  32: [3, 1],
  38: [6, 5],
  44: [2, 4],
  50: [5, 4],
};

/**
 * Exact 54 clockwise spiral space coordinates `(col, row)` for the Americana & Halloween boards
 * (`8x7` main grid inside x: 8.2%..91.8%, y: 7.8%..81.2% + bottom-left START tail at col=0, row=7.75).
 * Matches all 9 Silver Buttons / Eyeballs (5,11,17,23,29,35,41,47,53) and 5 Stars / Pumpkins (26,32,38,44,50)!
 */
export const PATCHWORK_SPIRAL_CELLS_ALT: readonly (readonly [number, number])[] = [
  [0, 7.75], // 0: START tail at bottom-left
  [0, 6], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0], // 1..7 (Button before 5)
  [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], // 8..14 (Button before 11)
  [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], // 15..20 (Button before 17)
  [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], // 21..26 (Button before 23, Star/Pumpkin #1 on 26)
  [1, 5], [1, 4], [1, 3], [1, 2], [1, 1], // 27..31 (Button before 29)
  [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [6, 2], // 32..37 (Star/Pumpkin #2 on 32, Button before 35)
  [6, 3], [6, 4], [6, 5], [5, 5], [4, 5], [3, 5], // 38..43 (Star/Pumpkin #3 on 38, Button before 41)
  [2, 5], [2, 4], [2, 3], [2, 2], [3, 2], [4, 2], // 44..49 (Star/Pumpkin #4 on 44, Button before 47)
  [5, 2], [5, 3], [5, 4], // 50..52 (Star/Pumpkin #5 on 50)
  [3.5, 3.5], // 53: Center 2x2 FINISH square (Button before 53)
];

export const PATCHWORK_LEATHER_CELLS_ALT: Record<
  number,
  readonly [number, number]
> = {
  26: [1, 6],
  32: [2, 1],
  38: [6, 3],
  44: [2, 5],
  50: [5, 2],
};

function getTimeBoardCellCenter(
  bx: number,
  by: number,
  s: number,
  framePad: number,
  col: number,
  row: number,
  theme: PatchworkThemeId
): { cx: number; cy: number; cellS: number } {
  const imgS = s - framePad * 2;
  if (theme === "americana" || theme === "halloween") {
    const ox = bx + framePad + imgS * 0.082;
    const oy = by + framePad + imgS * 0.078;
    const cellW = (imgS * 0.836) / 8;
    const cellH = (imgS * 0.734) / 7;
    return {
      cx: ox + (col + 0.5) * cellW,
      cy: oy + (row + 0.5) * cellH,
      cellS: Math.min(cellW, cellH),
    };
  }
  const quiltInset = imgS * 0.024;
  const gridS = imgS - quiltInset * 2;
  const cellS = gridS / 8;
  return {
    cx: bx + framePad + quiltInset + (col + 0.5) * cellS,
    cy: by + framePad + quiltInset + (row + 0.5) * cellS,
    cellS,
  };
}

/**
 * Computes the screen coordinates of space `i` (`0..53`) on the active Patchwork Spiral Time Board.
 */
export function getTimeBoardSpaceRect(
  boardX: number,
  boardY: number,
  boardW: number,
  boardH: number,
  spaceIdx: number,
  theme: PatchworkThemeId = "classic"
): { x: number; y: number; w: number; h: number; cx: number; cy: number } {
  const s = Math.min(boardW, boardH);
  const bx = boardX + (boardW - s) * 0.5;
  const by = boardY + (boardH - s) * 0.5;
  const framePad = Math.max(4, Math.round(s * 0.025));

  const clamped = Math.max(0, Math.min(PATCHWORK_TRACK_LAST, spaceIdx));
  const table =
    theme === "classic" ? PATCHWORK_SPIRAL_CELLS : PATCHWORK_SPIRAL_CELLS_ALT;
  const [col, row] = table[clamped] ?? table[0];
  const { cx, cy, cellS } = getTimeBoardCellCenter(
    bx,
    by,
    s,
    framePad,
    col,
    row,
    theme
  );

  return {
    x: cx - cellS / 2,
    y: cy - cellS / 2,
    w: cellS,
    h: cellS,
    cx,
    cy,
  };
}

export interface PatchworkTimeBoardPreview {
  actorColorIndex: 0 | 1;
  fromPos: number;
  toPos: number;
  gainsExtraTurn: boolean;
  crossedIncomes: number;
  crossedLeathers: number;
  kind: "buy" | "advance";
}

/**
 * Draws the active themed Spiral Time Board (`classic`, `americana`, or `halloween`),
 * highlighting unclaimed 1x1 special patches and animating both themed Time Tokens clockwise to the center.
 */
export function drawPatchworkTimeBoard2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pv: PatchworkPlayerView,
  nowMs: number,
  animatedPos?: { p0: number; p1: number },
  preview?: PatchworkTimeBoardPreview | null
) {
  const theme: PatchworkThemeId = pv.config?.theme ?? "classic";
  const fonts = getCanvasFontFamilies();
  const s = Math.round(Math.min(w, h));
  const rx = Math.round(x + (w - s) * 0.5);
  const ry = Math.round(y + (h - s) * 0.5);
  const framePad = Math.max(4, Math.round(s * 0.025));
  const imgS = s - framePad * 2;

  ctx.save();
  // Comic outer drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  drawRoundedRect(ctx, rx + 4, ry + 5, s, s, 14);
  ctx.fill();

  // Themed comic border frame
  const frameGrad = ctx.createLinearGradient(rx, ry, rx + s, ry + s);
  if (theme === "halloween") {
    frameGrad.addColorStop(0, "#581c87");
    frameGrad.addColorStop(0.5, "#9333ea");
    frameGrad.addColorStop(1, "#3b0764");
  } else if (theme === "americana") {
    frameGrad.addColorStop(0, "#1e3a8a");
    frameGrad.addColorStop(0.5, "#991b1b");
    frameGrad.addColorStop(1, "#172554");
  } else {
    frameGrad.addColorStop(0, "#78350f");
    frameGrad.addColorStop(0.5, "#b45309");
    frameGrad.addColorStop(1, "#451a03");
  }
  drawRoundedRect(ctx, rx, ry, s, s, 14);
  ctx.fillStyle = frameGrad;
  ctx.fill();
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Official Spiral Time Board artwork clipped cleanly inside frame
  const tbImg = getPatchworkTimeBoardImg(theme);
  ctx.save();
  drawRoundedRect(ctx, rx + framePad, ry + framePad, imgS, imgS, 9);
  ctx.clip();
  if (tbImg && tbImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(tbImg, rx + framePad, ry + framePad, imgS, imgS);
  } else {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(rx + framePad, ry + framePad, imgS, imgS);
  }
  ctx.restore();

  // Crisp inner border
  drawRoundedRect(ctx, rx + framePad, ry + framePad, imgS, imgS, 9);
  ctx.strokeStyle =
    theme === "halloween"
      ? "rgba(251, 146, 60, 0.65)"
      : "rgba(253, 224, 71, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Render live status of all 5 Special 1x1 Patches on their exact printed positions!
  const remainingSet = new Set(pv.remainingLeathers);
  const leatherCellsMap =
    theme === "classic" ? PATCHWORK_LEATHER_CELLS : PATCHWORK_LEATHER_CELLS_ALT;

  for (const [markerStr, [lCol, lRow]] of Object.entries(leatherCellsMap)) {
    const marker = Number(markerStr);
    const { cx: lcx, cy: lcy, cellS } = getTimeBoardCellCenter(
      rx,
      ry,
      s,
      framePad,
      lCol,
      lRow,
      theme
    );
    if (remainingSet.has(marker)) {
      const pulse = 1 + Math.sin(nowMs * 0.003 + marker) * 0.07;
      ctx.save();
      ctx.strokeStyle =
        theme === "halloween"
          ? "rgba(251, 146, 60, 0.9)"
          : "rgba(253, 224, 71, 0.85)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(lcx, lcy, cellS * 0.48 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawPatchworkIcon2D(ctx, "leather", lcx, lcy, cellS * 0.84 * pulse, theme);
    } else {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.62)";
      drawRoundedRect(
        ctx,
        lcx - cellS * 0.36,
        lcy - cellS * 0.36,
        cellS * 0.72,
        cellS * 0.72,
        4
      );
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      ctx.font = `900 ${Math.max(9, Math.round(cellS * 0.38))}px ${fonts.mono}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✓", lcx, lcy + 0.5);
      ctx.restore();
    }
  }

  // Tactical Time Board Preview Path & Landing Reticle (hover/selected patch or ADVANCE)
  if (preview && preview.toPos >= preview.fromPos) {
    const previewCol = preview.gainsExtraTurn
      ? "#4ade80"
      : preview.kind === "advance"
        ? "#38bdf8"
        : "#fde047";
    const endSp = getTimeBoardSpaceRect(rx, ry, s, s, preview.toPos, theme);

    ctx.save();
    if (preview.toPos > preview.fromPos) {
      ctx.strokeStyle = previewCol;
      ctx.lineWidth = Math.max(2, Math.round(s * 0.012));
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -(nowMs * 0.012);
      ctx.beginPath();
      for (let step = preview.fromPos; step <= preview.toPos; step++) {
        const sp = getTimeBoardSpaceRect(rx, ry, s, s, step, theme);
        if (step === preview.fromPos) ctx.moveTo(sp.cx, sp.cy);
        else ctx.lineTo(sp.cx, sp.cy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Highlight crossed Button Income markers
      for (const m of PATCHWORK_BUTTON_MARKERS) {
        if (preview.fromPos < m && preview.toPos >= m) {
          const mSp = getTimeBoardSpaceRect(rx, ry, s, s, m, theme);
          ctx.fillStyle = "rgba(96, 165, 250, 0.35)";
          ctx.strokeStyle = "#93c5fd";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(mSp.cx, mSp.cy, mSp.w * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Pulsing target landing ring
    const pulse = 1 + Math.sin(nowMs * 0.0045) * 0.14;
    ctx.fillStyle = preview.gainsExtraTurn
      ? "rgba(74, 222, 128, 0.32)"
      : preview.kind === "advance"
        ? "rgba(56, 189, 248, 0.28)"
        : "rgba(250, 204, 21, 0.28)";
    ctx.strokeStyle = previewCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(endSp.cx, endSp.cy, endSp.w * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Draw Animated Player 1 and Player 2 Official Themed Time Tokens
  const p0Float = animatedPos?.p0 ?? pv.seats[0].timePos;
  const p1Float = animatedPos?.p1 ?? pv.seats[1].timePos;

  const samplePos = (posFloat: number) => {
    const lo = Math.max(0, Math.min(PATCHWORK_TRACK_LAST, Math.floor(posFloat)));
    const hi = Math.max(0, Math.min(PATCHWORK_TRACK_LAST, Math.ceil(posFloat)));
    const frac = posFloat - lo;
    const r0 = getTimeBoardSpaceRect(rx, ry, s, s, lo, theme);
    const r1 = getTimeBoardSpaceRect(rx, ry, s, s, hi, theme);
    return {
      x: r0.cx + (r1.cx - r0.cx) * frac,
      y: r0.cy + (r1.cy - r0.cy) * frac - Math.sin(frac * Math.PI) * 7,
      size: Math.max(18, Math.round(r0.w * 0.94)),
    };
  };

  const pos0 = samplePos(p0Float);
  const pos1 = samplePos(p1Float);
  const sameSpace = Math.abs(p0Float - p1Float) < 0.15;

  const drawOrder =
    pv.topSeatNo === pv.seats[0].seatNo ? [1, 0] : [0, 1];

  for (const idx of drawOrder) {
    const seat = pv.seats[idx];
    const p = idx === 0 ? pos0 : pos1;
    const isTop = sameSpace && pv.topSeatNo === seat.seatNo;
    const isActive = pv.activeSeatNo === seat.seatNo && pv.step !== "Finished";
    const oy = sameSpace ? (isTop ? -5 : 4) : 0;
    const ox = sameSpace ? (isTop ? 2 : -2) : 0;

    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
    ctx.beginPath();
    ctx.ellipse(
      p.x + ox + 1.5,
      p.y + oy + p.size * 0.34,
      p.size * 0.44,
      p.size * 0.24,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    if (isActive) {
      const pulse = 1 + Math.sin(nowMs * 0.0045) * 0.1;
      ctx.save();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x + ox, p.y + oy, p.size * 0.56 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawPatchworkIcon2D(
      ctx,
      idx === 0 ? "token_p1" : "token_p2",
      p.x + ox,
      p.y + oy,
      p.size,
      theme
    );
  }

  ctx.restore();
}

export interface PatchRingSlotRect {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  edge: "top" | "right" | "bottom" | "left";
}

/**
 * Computes a clean clockwise rectangular perimeter ring of patch tile slots
 * surrounding a central rectangular inner arena (holding the 8x8 Spiral Time Board).
 */
export function getPatchRingLayout(
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number,
  cols: number,
  rows: number,
  gap = 4
): {
  slots: PatchRingSlotRect[];
  inner: { x: number; y: number; w: number; h: number };
  slotW: number;
  slotH: number;
} {
  const slotW = (areaW - gap * (cols - 1)) / cols;
  const slotH = (areaH - gap * (rows - 1)) / rows;
  const slots: PatchRingSlotRect[] = [];

  const pushCell = (c: number, r: number, edge: PatchRingSlotRect["edge"]) => {
    slots.push({
      index: slots.length,
      x: areaX + c * (slotW + gap),
      y: areaY + r * (slotH + gap),
      w: slotW,
      h: slotH,
      edge,
    });
  };

  // Clockwise perimeter: Top (L->R), Right (T->B), Bottom (R->L), Left (B->T)
  for (let c = 0; c < cols; c++) pushCell(c, 0, "top");
  for (let r = 1; r < rows; r++) pushCell(cols - 1, r, "right");
  for (let c = cols - 2; c >= 0; c--) pushCell(c, rows - 1, "bottom");
  for (let r = rows - 2; r >= 1; r--) pushCell(0, r, "left");

  const innerPad = gap + 4;
  const inner = {
    x: areaX + slotW + innerPad,
    y: areaY + slotH + innerPad,
    w: Math.max(80, areaW - (slotW + innerPad) * 2),
    h: Math.max(80, areaH - (slotH + innerPad) * 2),
  };

  return { slots, inner, slotW, slotH };
}

export interface FixedPatchRingSlot {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  /** True for outer lane, false for inner lane */
  outer: boolean;
}

/**
 * Computes a fixed 34-slot staggered clockwise ring around the central Spiral Time Board:
 * - Slots `0..32` hold all 33 Patchwork tiles permanently in fixed positions (never shifting!).
 * - Slot `33` is the dedicated starting spot of the Neutral Pawn right before Slot `0`.
 * Alternating outer/inner lanes inside the rim give every tile generous ~85-96px clearance
 * so all 33 tiles stay large, readable, and non-overlapping at once.
 */
export function getFixedPatchRingLayout(
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number,
  slotCount = 34
): {
  slots: FixedPatchRingSlot[];
  inner: { x: number; y: number; w: number; h: number };
  slotW: number;
  slotH: number;
} {
  const rimX = Math.max(46, Math.min(230, Math.round(areaW * 0.255)));
  const rimY = Math.max(44, Math.min(210, Math.round(areaH * 0.24)));

  const innerPad = Math.max(2, Math.min(6, Math.round(Math.min(areaW, areaH) * 0.008)));
  const inner = {
    x: areaX + rimX + innerPad,
    y: areaY + rimY + innerPad,
    w: Math.max(84, areaW - (rimX + innerPad) * 2),
    h: Math.max(84, areaH - (rimY + innerPad) * 2),
  };

  const cx0 = areaX + rimX * 0.5;
  const cy0 = areaY + rimY * 0.5;
  const cw = Math.max(60, areaW - rimX);
  const ch = Math.max(60, areaH - rimY);
  const cr = Math.min(cw * 0.16, ch * 0.16, 72);

  const topLen = Math.max(1, cw - 2 * cr);
  const rightLen = Math.max(1, ch - 2 * cr);
  const botLen = topLen;
  const leftLen = rightLen;
  const arcLen = (Math.PI / 2) * cr;
  const totalPerim = topLen + rightLen + botLen + leftLen + 4 * arcLen;

  const rOffX = rimX * 0.22;
  const rOffY = rimY * 0.22;
  const stepDist = totalPerim / slotCount;
  const slotW = Math.max(
    34,
    Math.min(126, Math.round(Math.min(rimX * 0.58, stepDist * 1.7)))
  );
  const slotH = Math.max(
    32,
    Math.min(124, Math.round(Math.min(rimY * 0.58, stepDist * 1.7)))
  );

  const sampleLoop = (dist: number): { bx: number; by: number; nx: number; ny: number } => {
    let d = ((dist % totalPerim) + totalPerim) % totalPerim;
    if (d < topLen) {
      return { bx: cx0 + cr + d, by: cy0, nx: 0, ny: -1 };
    }
    d -= topLen;
    if (d < arcLen) {
      const a = -Math.PI / 2 + d / cr;
      return {
        bx: cx0 + cw - cr + Math.cos(a) * cr,
        by: cy0 + cr + Math.sin(a) * cr,
        nx: Math.cos(a),
        ny: Math.sin(a),
      };
    }
    d -= arcLen;
    if (d < rightLen) {
      return { bx: cx0 + cw, by: cy0 + cr + d, nx: 1, ny: 0 };
    }
    d -= rightLen;
    if (d < arcLen) {
      const a = d / cr;
      return {
        bx: cx0 + cw - cr + Math.cos(a) * cr,
        by: cy0 + ch - cr + Math.sin(a) * cr,
        nx: Math.cos(a),
        ny: Math.sin(a),
      };
    }
    d -= arcLen;
    if (d < botLen) {
      return { bx: cx0 + cw - cr - d, by: cy0 + ch, nx: 0, ny: 1 };
    }
    d -= botLen;
    if (d < arcLen) {
      const a = Math.PI / 2 + d / cr;
      return {
        bx: cx0 + cr + Math.cos(a) * cr,
        by: cy0 + ch - cr + Math.sin(a) * cr,
        nx: Math.cos(a),
        ny: Math.sin(a),
      };
    }
    d -= arcLen;
    if (d < leftLen) {
      return { bx: cx0, by: cy0 + ch - cr - d, nx: -1, ny: 0 };
    }
    d -= leftLen;
    const a = Math.PI + d / cr;
    return {
      bx: cx0 + cr + Math.cos(a) * cr,
      by: cy0 + cr + Math.sin(a) * cr,
      nx: Math.cos(a),
      ny: Math.sin(a),
    };
  };

  const slots: FixedPatchRingSlot[] = [];
  for (let i = 0; i < slotCount; i++) {
    const outer = i % 2 === 0;
    const lane = outer ? 1 : -1;
    const { bx, by, nx, ny } = sampleLoop(i * stepDist);
    const rawCx = bx + nx * rOffX * lane;
    const rawCy = by + ny * rOffY * lane;
    const cx = Math.max(
      areaX + slotW / 2 + 2,
      Math.min(areaX + areaW - slotW / 2 - 2, rawCx)
    );
    const cy = Math.max(
      areaY + slotH / 2 + 2,
      Math.min(areaY + areaH - slotH / 2 - 2, rawCy)
    );
    slots.push({
      index: i,
      x: cx - slotW / 2,
      y: cy - slotH / 2,
      w: slotW,
      h: slotH,
      cx,
      cy,
      outer,
    });
  }

  return { slots, inner, slotW, slotH };
}

/**
 * Exact shared inner 9x9 grid metrics for both rendering and hit-testing on the official linen quilt board.
 */
export function getQuiltBoardInnerMetrics(
  x: number,
  y: number,
  boardSize: number
): {
  rx: number;
  ry: number;
  bs: number;
  framePad: number;
  imgSize: number;
  gx: number;
  gy: number;
  innerSize: number;
  cellSize: number;
} {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const bs = Math.round(boardSize);
  const framePad = Math.max(4, Math.round(bs * 0.024));
  const imgSize = bs - framePad * 2;
  const gridInset = imgSize * QUILT_BOARD_GRID_INSET_FRAC;
  const innerSize = imgSize - gridInset * 2;
  const gx = rx + framePad + gridInset;
  const gy = ry + framePad + gridInset;
  const cellSize = innerSize / PATCHWORK_BOARD_SIZE;
  return { rx, ry, bs, framePad, imgSize, gx, gy, innerSize, cellSize };
}

/**
 * Draws a player's 9x9 Official Linen Quilt Board (`patchwork-quiltboard.webp`)
 * inside a player-colored oak frame with sewn fabric patches & interactive placement ghost preview.
 */
export function drawPatchworkQuiltBoard2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  boardSize: number,
  seat: PatchworkProjectedSeat,
  options?: {
    isViewer?: boolean;
    isActive?: boolean;
    nowMs?: number;
    leatherMode?: boolean;
    theme?: PatchworkThemeId;
    hiddenCells?: ReadonlySet<string> | null;
    ghost?: {
      cells: readonly (readonly [number, number])[];
      anchorRow: number;
      anchorCol: number;
      fabric: PatchworkFabricId;
      income: number;
      valid: boolean;
    } | null;
  }
) {
  const { rx, ry, bs, framePad, imgSize, gx, gy, innerSize, cellSize: cellS } =
    getQuiltBoardInnerMetrics(x, y, boardSize);
  const theme = options?.theme ?? "classic";
  const themeMeta = PATCHWORK_THEME_META[theme];
  const accentCol = seat.colorIndex === 0 ? themeMeta.p1Accent : themeMeta.p2Accent;
  const now = options?.nowMs ?? 0;

  ctx.save();

  // Comic drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  drawRoundedRect(ctx, rx + 4, ry + 5, bs, bs, 12);
  ctx.fill();

  // Outer carved oak/themed embroidery frame tinted with player color accent
  const frameGrad = ctx.createLinearGradient(rx, ry, rx + bs, ry + bs);
  if (theme === "halloween") {
    frameGrad.addColorStop(0, seat.colorIndex === 0 ? "#c2410c" : "#6b21a8");
    frameGrad.addColorStop(0.5, "#3b0764");
    frameGrad.addColorStop(1, seat.colorIndex === 0 ? "#9a3412" : "#581c87");
  } else if (theme === "americana") {
    frameGrad.addColorStop(0, seat.colorIndex === 0 ? "#9f1239" : "#0369a1");
    frameGrad.addColorStop(0.5, "#1e3a8a");
    frameGrad.addColorStop(1, seat.colorIndex === 0 ? "#881337" : "#075985");
  } else {
    frameGrad.addColorStop(0, seat.colorIndex === 0 ? "#166534" : "#a16207");
    frameGrad.addColorStop(0.5, "#78350f");
    frameGrad.addColorStop(1, seat.colorIndex === 0 ? "#14532d" : "#854d0e");
  }
  drawRoundedRect(ctx, rx, ry, bs, bs, 12);
  ctx.fillStyle = frameGrad;
  ctx.fill();

  ctx.strokeStyle = options?.isActive ? "#fde047" : "#090d16";
  ctx.lineWidth = options?.isActive ? 3.2 : 2.4;
  ctx.stroke();

  // Official 9x9 Warm Parchment Linen Quilt Board artwork
  const qbImg = getPatchworkQuiltBoardImg();
  ctx.save();
  drawRoundedRect(ctx, rx + framePad, ry + framePad, imgSize, imgSize, 7);
  ctx.clip();
  if (qbImg && qbImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(qbImg, rx + framePad, ry + framePad, imgSize, imgSize);
  } else {
    ctx.fillStyle = "#dfd09e";
    ctx.fillRect(rx + framePad, ry + framePad, imgSize, imgSize);
    ctx.strokeStyle = "rgba(92, 68, 36, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= PATCHWORK_BOARD_SIZE; i++) {
      const px = Math.round(gx + i * cellS) + 0.5;
      const py = Math.round(gy + i * cellS) + 0.5;
      ctx.moveTo(px, gy);
      ctx.lineTo(px, gy + innerSize);
      ctx.moveTo(gx, py);
      ctx.lineTo(gx + innerSize, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Pulsing golden hint over all empty squares during PlaceLeatherStep
  if (options?.leatherMode && options.isViewer && options.isActive) {
    const pulseAlpha = 0.22 + Math.sin(now * 0.0042) * 0.12;
    ctx.fillStyle = `rgba(245, 158, 11, ${pulseAlpha})`;
    for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
      for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
        if (seat.grid[r][c] === null) {
          ctx.fillRect(
            Math.round(gx + c * cellS + 1),
            Math.round(gy + r * cellS + 1),
            Math.max(2, Math.floor(cellS - 2)),
            Math.max(2, Math.floor(cellS - 2))
          );
        }
      }
    }
  }

  // Draw all sewn fabric patches on the 9x9 quilt
  const grid: PatchworkGrid = seat.grid;
  const hiddenCells = options?.hiddenCells;
  for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
    for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
      const cell = grid[r][c];
      if (!cell || hiddenCells?.has(`${r},${c}`)) continue;
      drawPatchworkFabricCell2D(
        ctx,
        gx + c * cellS,
        gy + r * cellS,
        cellS,
        cell.fabric,
        cell.edges,
        {
          hasButton: cell.hasButton,
          isLeather: cell.fabric === "leather",
          theme,
        }
      );
    }
  }

  // Interactive Ghost Placement Preview (emerald = valid, crimson = blocked)
  if (options?.ghost) {
    const g = options.ghost;
    const placedCells = g.cells.map(
      ([dr, dc]) => [g.anchorRow + dr, g.anchorCol + dc] as const
    );
    const inBoundsCells = placedCells.filter(
      ([r, c]) =>
        r >= 0 &&
        r < PATCHWORK_BOARD_SIZE &&
        c >= 0 &&
        c < PATCHWORK_BOARD_SIZE
    );
    const cellSet = new Set(inBoundsCells.map(([r, c]) => `${r},${c}`));
    const tint = g.valid
      ? "rgba(34, 197, 94, 0.34)"
      : "rgba(239, 68, 68, 0.52)";

    inBoundsCells.forEach(([r, c], idx) => {
      let edges = 0;
      if (cellSet.has(`${r - 1},${c}`)) edges |= 1;
      if (cellSet.has(`${r},${c + 1}`)) edges |= 2;
      if (cellSet.has(`${r + 1},${c}`)) edges |= 4;
      if (cellSet.has(`${r},${c - 1}`)) edges |= 8;

      drawPatchworkFabricCell2D(
        ctx,
        gx + c * cellS,
        gy + r * cellS,
        cellS,
        g.fabric,
        edges,
        {
          hasButton: idx < g.income,
          alpha: 0.88,
          tintOverlay: tint,
          isLeather: g.fabric === "leather",
          theme,
        }
      );

      // Bold glowing cell outline
      ctx.strokeStyle = g.valid ? "#16a34a" : "#dc2626";
      ctx.lineWidth = 2.2;
      ctx.strokeRect(
        Math.round(gx + c * cellS + 1),
        Math.round(gy + r * cellS + 1),
        Math.max(2, Math.round(cellS - 2)),
        Math.max(2, Math.round(cellS - 2))
      );
    });
  }

  // Inner player accent trim
  drawRoundedRect(ctx, rx + framePad, ry + framePad, imgSize, imgSize, 7);
  ctx.strokeStyle = accentCol;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Official 7x7 Special Bonus Tile badge in top-right corner if player earned the 7x7 bonus!
  if (seat.hasSevenBySevenBonus) {
    drawPatchworkIcon2D(
      ctx,
      "bonus7",
      rx + bs - 16,
      ry + 16,
      Math.max(24, Math.round(bs * 0.13)),
      theme
    );
  }

  ctx.restore();
}
