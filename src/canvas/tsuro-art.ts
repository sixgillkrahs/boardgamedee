import { getTsuroTile, rotatedPartner } from "@/cartridges/tsuro";

/**
 * Tsuro tile art:
 * - Path tiles are rendered in crisp HiDPI 2D vector directly from TSURO_TILE_PAIRS
 *   so every path is razor-sharp and 100% aligned with pawn movement.
 * - The dragon tile back (cell 35) is read from public/sprites/tsuro-tiles.webp.
 */

const SHEET_COLS = 9;
const SHEET_ROWS = 4;
const SHEET_W = 1600;
const SHEET_H = 711;

let tileSheetImg: HTMLImageElement | null = null;
let boardImg: HTMLImageElement | null = null;

export function getTsuroBoardImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (!boardImg) {
    const img = new Image();
    img.src = "/sprites/tsuro-board.webp";
    boardImg = img;
  }
  return boardImg;
}

/**
 * Outer frame padding ratio relative to inner 6x6 grid size
 * (tsuro-board.webp is 751x751 with 47px frame and 656px inner 6x6 grid).
 */
export const TSURO_BOARD_FRAME_RATIO = 47 / 656;

/**
 * Draws the official 6x6 Tsuro board image aligned pixel-for-pixel with the
 * inner 6x6 tile grid (boardX, boardY, boardSize). Returns false while loading.
 */
export function drawTsuroBoard2D(
  ctx: CanvasRenderingContext2D,
  boardX: number,
  boardY: number,
  boardSize: number
): boolean {
  const img = getTsuroBoardImage();
  if (!isTsuroTileSheetReady(img)) return false;
  const pad = boardSize * TSURO_BOARD_FRAME_RATIO;
  const outer = boardSize + pad * 2;
  ctx.drawImage(img, boardX - pad, boardY - pad, outer, outer);
  return true;
}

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

/** Coordinates of physical port `port` (0..7) on a tile box (x, y, size). */
export function tsuroPortPoint(x: number, y: number, s: number, port: number) {
  const a = 0.32;
  const b = 0.68;
  switch (port) {
    case 0:
      return { x: x + a * s, y };
    case 1:
      return { x: x + b * s, y };
    case 2:
      return { x: x + s, y: y + a * s };
    case 3:
      return { x: x + s, y: y + b * s };
    case 4:
      return { x: x + b * s, y: y + s };
    case 5:
      return { x: x + a * s, y: y + s };
    case 6:
      return { x, y: y + b * s };
    default:
      return { x, y: y + a * s };
  }
}

/**
 * Renders one Tsuro tile in crisp HiDPI vector art using the exact
 * geometric port pairings from TSURO_TILES (100% aligned with pawn traces).
 */
export function drawTsuroTileVector2D(
  ctx: CanvasRenderingContext2D,
  tileId: string,
  x: number,
  y: number,
  s: number,
  rotation: number,
  dim = false
) {
  const tile = getTsuroTile(tileId);
  const cx = x + s / 2;
  const cy = y + s / 2;

  // Rich warm carved-wood lacquer background
  const grad = ctx.createLinearGradient(x, y, x + s, y + s);
  if (dim) {
    grad.addColorStop(0, "#4b2e1b");
    grad.addColorStop(1, "#2a190e");
  } else {
    grad.addColorStop(0, "#7b3d16");
    grad.addColorStop(0.5, "#5d2b0d");
    grad.addColorStop(1, "#3d1a06");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, s, s);

  // Subtle radial glow in tile center for carved depth
  if (!dim) {
    const glow = ctx.createRadialGradient(cx, cy, s * 0.05, cx, cy, s * 0.72);
    glow.addColorStop(0, "rgba(251, 191, 36, 0.14)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0.22)");
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, s, s);
  }

  // Draw each of the 4 carved paths sequentially so crossings show crisp over/under depth
  const casingW = Math.max(2.6, s * 0.128);
  const pathW = Math.max(1.6, s * 0.082);
  const highlightW = Math.max(0.7, s * 0.022);

  ctx.lineCap = "butt";
  ctx.lineJoin = "round";

  for (let p = 0; p < 8; p++) {
    const q = rotatedPartner(tile, rotation, p);
    if (p >= q) continue;
    const a = tsuroPortPoint(x, y, s, p);
    const b = tsuroPortPoint(x, y, s, q);
    const c1x = a.x + (cx - a.x) * 0.62;
    const c1y = a.y + (cy - a.y) * 0.62;
    const c2x = b.x + (cx - b.x) * 0.62;
    const c2y = b.y + (cy - b.y) * 0.62;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, b.x, b.y);

    // 1. Dark carved ink casing (creates over/under bridge separation at crossings)
    ctx.strokeStyle = "#190c04";
    ctx.lineWidth = casingW;
    ctx.stroke();

    // 2. Crisp ivory-stone path fill
    ctx.strokeStyle = dim ? "#b5afa2" : "#faf3e3";
    ctx.lineWidth = pathW;
    ctx.stroke();

    // 3. Subtle inner highlight
    if (!dim) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = highlightW;
      ctx.stroke();
    }
  }
}

export interface TsuroPawnPalette {
  base: string;
  light: string;
  dark: string;
  vein: string;
  ink: string;
  badgeText: string;
}

/** 8 official marbled Dragon Stone pawn palettes matching the physical Tsuro set */
export const TSURO_PAWN_PALETTES: readonly TsuroPawnPalette[] = [
  { base: "#dc2626", light: "#fca5a5", dark: "#7f1d1d", vein: "rgba(254,202,202,0.36)", ink: "#450a0a", badgeText: "#ffffff" }, // 1. Red
  { base: "#f97316", light: "#fdba74", dark: "#9a3412", vein: "rgba(255,237,213,0.38)", ink: "#431407", badgeText: "#ffffff" }, // 2. Orange
  { base: "#eab308", light: "#fef08a", dark: "#854d0e", vein: "rgba(254,249,195,0.42)", ink: "#422006", badgeText: "#1c1917" }, // 3. Gold
  { base: "#10b981", light: "#6ee7b7", dark: "#065f46", vein: "rgba(209,250,229,0.38)", ink: "#022c22", badgeText: "#ffffff" }, // 4. Jade Green
  { base: "#2563eb", light: "#93c5fd", dark: "#1e3a8a", vein: "rgba(219,234,254,0.38)", ink: "#172554", badgeText: "#ffffff" }, // 5. Cobalt Blue
  { base: "#9333ea", light: "#d8b4fe", dark: "#581c87", vein: "rgba(243,232,255,0.38)", ink: "#2e1065", badgeText: "#ffffff" }, // 6. Amethyst Purple
  { base: "#cbd5e1", light: "#f8fafc", dark: "#475569", vein: "rgba(100,116,139,0.34)", ink: "#1e293b", badgeText: "#0f172a" }, // 7. Pearl White
  { base: "#ec4899", light: "#f9a8d4", dark: "#831843", vein: "rgba(252,231,243,0.38)", ink: "#500724", badgeText: "#ffffff" }, // 8. Rose Pink
];

function stonePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.bezierCurveTo(cx + rx * 0.95, cy - ry, cx + rx * 1.02, cy - ry * 0.1, cx + rx * 0.78, cy + ry * 0.72);
  ctx.quadraticCurveTo(cx + rx * 0.62, cy + ry * 0.98, cx, cy + ry * 0.98);
  ctx.quadraticCurveTo(cx - rx * 0.62, cy + ry * 0.98, cx - rx * 0.78, cy + ry * 0.72);
  ctx.bezierCurveTo(cx - rx * 1.02, cy - ry * 0.1, cx - rx * 0.95, cy - ry, cx, cy - ry);
  ctx.closePath();
}

/**
 * Draws a carved marbled Dragon Stone pawn inspired by the physical Tsuro stones.
 */
export function drawTsuroDragonPawn2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cellSize: number,
  seatIndex: number,
  label: string,
  active: boolean
) {
  const pal = TSURO_PAWN_PALETTES[seatIndex % TSURO_PAWN_PALETTES.length];
  const r = Math.max(7, cellSize * 0.155);
  const rx = r * 0.92;
  const ry = r * 1.12;

  ctx.save();
  // Active turn golden aura
  if (active) {
    ctx.beginPath();
    ctx.arc(x, y, r * 1.48, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(251, 191, 36, 0.34)";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
    ctx.stroke();
  }

  // Drop shadow beneath the stone
  ctx.save();
  ctx.translate(1.5, 2.2);
  stonePath(ctx, x, y, rx, ry);
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fill();
  ctx.restore();

  // Main marbled stone body
  stonePath(ctx, x, y, rx, ry);
  const bodyGrad = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, r * 0.1, x, y, r * 1.4);
  bodyGrad.addColorStop(0, pal.light);
  bodyGrad.addColorStop(0.45, pal.base);
  bodyGrad.addColorStop(1, pal.dark);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clipped marbled veins + carved dragon relief + glossy specular
  ctx.save();
  stonePath(ctx, x, y, rx, ry);
  ctx.clip();

  // Marbled resin swirls
  ctx.strokeStyle = pal.vein;
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.85, y - ry * 0.25);
  ctx.bezierCurveTo(x - rx * 0.2, y - ry * 0.65, x + rx * 0.25, y + ry * 0.15, x + rx * 0.9, y - ry * 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.7, y + ry * 0.45);
  ctx.bezierCurveTo(x - rx * 0.1, y + ry * 0.1, x + rx * 0.35, y + ry * 0.75, x + rx * 0.8, y + ry * 0.35);
  ctx.stroke();

  // Carved Dragon motif embossed on stone face
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.58;
  ctx.lineWidth = Math.max(1, r * 0.11);
  ctx.lineJoin = "round";
  // S-curved dragon body + head crest
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.32, y - ry * 0.48);
  ctx.quadraticCurveTo(x + rx * 0.12, y - ry * 0.62, x + rx * 0.36, y - ry * 0.28);
  ctx.bezierCurveTo(x + rx * 0.55, y + ry * 0.05, x - rx * 0.45, y + ry * 0.08, x - rx * 0.28, y + ry * 0.45);
  ctx.quadraticCurveTo(x - rx * 0.1, y + ry * 0.68, x + rx * 0.38, y + ry * 0.56);
  ctx.stroke();
  // Dragon eye / snout accent
  ctx.beginPath();
  ctx.arc(x - rx * 0.2, y - ry * 0.36, Math.max(0.9, r * 0.08), 0, Math.PI * 2);
  ctx.fillStyle = pal.ink;
  ctx.fill();

  // Specular dome sheen
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.28, y - ry * 0.42, rx * 0.38, ry * 0.2, -0.45, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Crisp outer stone rim
  stonePath(ctx, x, y, rx, ry);
  ctx.lineWidth = active ? 2 : 1.5;
  ctx.strokeStyle = active ? "#fde047" : "#ffffff";
  ctx.stroke();

  // Compact seat number pill at bottom-right so players can always match #1..#8
  const br = Math.max(4.5, r * 0.44);
  const bx = x + rx * 0.68;
  const by = y + ry * 0.66;
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = pal.light;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.font = `900 ${Math.max(6.5, Math.round(br * 1.4))}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, bx, by + 0.5);

  ctx.restore();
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
