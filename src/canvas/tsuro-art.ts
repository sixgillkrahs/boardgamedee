/**
 * Tsuro tile art: the 35 carved path tiles live on one 9x4 sheet
 * (public/sprites/tsuro-tiles.webp). Tile "ts-01" .. "ts-35" maps to sheet
 * cells 0..34 in row-major order; cell 35 is the dragon emblem and is unused.
 */

const SHEET_COLS = 9;
const SHEET_ROWS = 4;
const SHEET_W = 1600;
const SHEET_H = 711;

let tileSheetImg: HTMLImageElement | null = null;

export function getTsuroTileSheetImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (!tileSheetImg) {
    const img = new Image();
    img.src = "/sprites/tsuro-tiles.webp";
    tileSheetImg = img;
  }
  return tileSheetImg;
}

export function isTsuroTileSheetReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0;
}

/** Sheet cell index (0..34) for a tile id such as "ts-07". Returns -1 if unknown. */
export function tsuroTileSheetIndex(tileId: string): number {
  const n = Number(tileId.replace(/^ts-/, ""));
  if (!Number.isFinite(n)) return -1;
  const idx = Math.trunc(n) - 1;
  if (idx < 0 || idx >= 35) return -1;
  return idx;
}

/**
 * Draws one tile sprite centered on (cx, cy) with the given size, rotated
 * clockwise by rotation * 90 degrees. Returns false while the sheet loads.
 */
export function drawTsuroTileSprite2D(
  ctx: CanvasRenderingContext2D,
  tileId: string,
  cx: number,
  cy: number,
  size: number,
  rotation: number
): boolean {
  const img = getTsuroTileSheetImage();
  if (!isTsuroTileSheetReady(img)) return false;
  const idx = tsuroTileSheetIndex(tileId);
  if (idx < 0) return false;

  const cellW = SHEET_W / SHEET_COLS;
  const cellH = SHEET_H / SHEET_ROWS;
  const col = idx % SHEET_COLS;
  const row = Math.floor(idx / SHEET_COLS);
  // Trim a hair off each edge so grid seams from the sheet never show
  const insetX = cellW * 0.012;
  const insetY = cellH * 0.012;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((((Math.trunc(rotation) % 4) + 4) % 4) * (Math.PI / 2));
  ctx.drawImage(
    img,
    col * cellW + insetX,
    row * cellH + insetY,
    cellW - insetX * 2,
    cellH - insetY * 2,
    -size / 2,
    -size / 2,
    size,
    size
  );
  ctx.restore();
  return true;
}

/**
 * Draws the tile back (the dragon emblem in the sheet's last cell, index 35)
 * centered on (cx, cy). Used for the draw pile. Returns false while loading.
 */
export function drawTsuroTileBack2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): boolean {
  const img = getTsuroTileSheetImage();
  if (!isTsuroTileSheetReady(img)) return false;
  const cellW = SHEET_W / SHEET_COLS;
  const cellH = SHEET_H / SHEET_ROWS;
  const col = SHEET_COLS - 1;
  const row = SHEET_ROWS - 1;
  ctx.drawImage(
    img,
    col * cellW,
    row * cellH,
    cellW,
    cellH,
    cx - size / 2,
    cy - size / 2,
    size,
    size
  );
  return true;
}
