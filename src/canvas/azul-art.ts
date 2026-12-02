import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import type { AzulColor, AzulFloorItem } from "@/cartridges/azul";

/**
 * 2D Cel-Shaded Azul Art Module.
 * Uses high-DPI transparent WebP sprites illustrated faithfully from the user's
 * reference kit (tiles, circular factory coaster, drawstring bag, baroque crest,
 * pastel Azulejo backdrop) with automatic clean vector fallback if still loading.
 */
export const AZUL_COLOR_HEX: Record<AzulColor, string> = {
  blue: "#0083AD",
  yellow: "#F5B800",
  red: "#E62E3D",
  black: "#151D26",
  teal: "#19C4CE",
};

const TILE_ATLAS_INDEX: Record<AzulFloorItem, number> = {
  blue: 0,
  yellow: 1,
  red: 2,
  black: 3,
  teal: 4,
  first_player: 5,
};

export interface AzulSpriteSheetSet {
  bg: HTMLImageElement | null;
  factory: HTMLImageElement | null;
  bag: HTMLImageElement | null;
  crest: HTMLImageElement | null;
  tiles: HTMLImageElement | null;
}

const SPRITE_URLS = {
  bg: "/sprites/azul-bg-cel.webp",
  factory: "/sprites/azul-factory-cel.webp",
  bag: "/sprites/azul-bag-cel.webp",
  crest: "/sprites/azul-crest-cel.webp",
  tiles: "/sprites/azul-tiles-cel.webp",
} as const;

let spriteCache: AzulSpriteSheetSet | null = null;
let bgPatternCache: CanvasPattern | null = null;
let bgPatternSource: HTMLImageElement | null = null;

function loadImageOnce(src: string): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img;
}

function isImageReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

export function getAzulSprites(): AzulSpriteSheetSet {
  if (!spriteCache) {
    spriteCache = {
      bg: loadImageOnce(SPRITE_URLS.bg),
      factory: loadImageOnce(SPRITE_URLS.factory),
      bag: loadImageOnce(SPRITE_URLS.bag),
      crest: loadImageOnce(SPRITE_URLS.crest),
      tiles: loadImageOnce(SPRITE_URLS.tiles),
    };
  }
  return spriteCache;
}

export interface AzulTileDrawOpts {
  alpha?: number;
  ghost?: boolean;
  selected?: boolean;
  hovered?: boolean;
  shadow?: boolean;
  rotation?: number;
  scale?: number;
}

/**
 * Draws a single 2D Cel-Shaded ceramic Azulejo tile centered at `(cx, cy)`.
 * Renders directly from the 6×1 atlas `/sprites/azul-tiles-cel.webp` (256×256 per tile).
 */
export function drawAzulTile2D(
  ctx: CanvasRenderingContext2D,
  item: AzulFloorItem,
  cx: number,
  cy: number,
  size: number,
  opts: AzulTileDrawOpts = {}
) {
  if (size <= 2) return;
  const scale = opts.scale ?? 1;
  const drawSize = size * scale;
  const half = drawSize / 2;

  const sprites = getAzulSprites();
  const tilesImg = sprites.tiles;

  ctx.save();
  ctx.translate(cx, cy);
  if (opts.rotation) ctx.rotate(opts.rotation);

  if (opts.ghost) {
    ctx.globalAlpha = opts.alpha ?? 0.34;
    if (isImageReady(tilesImg)) {
      const idx = TILE_ATLAS_INDEX[item];
      const cellW = tilesImg.naturalWidth / 6;
      ctx.drawImage(
        tilesImg,
        idx * cellW,
        0,
        cellW,
        tilesImg.naturalHeight,
        -half,
        -half,
        drawSize,
        drawSize
      );
    } else {
      drawRoundedRect(ctx, -half, -half, drawSize, drawSize, drawSize * 0.14);
      ctx.fillStyle = item === "first_player" ? "#E2E8F0" : AZUL_COLOR_HEX[item];
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.globalAlpha = opts.alpha ?? 1;

  if (opts.shadow !== false) {
    ctx.save();
    ctx.fillStyle = "rgba(8, 28, 48, 0.34)";
    drawRoundedRect(
      ctx,
      -half + 1.5,
      -half + Math.max(2, drawSize * 0.08),
      drawSize,
      drawSize,
      drawSize * 0.14
    );
    ctx.fill();
    ctx.restore();
  }

  if (isImageReady(tilesImg)) {
    const idx = TILE_ATLAS_INDEX[item];
    const cellW = tilesImg.naturalWidth / 6;
    ctx.drawImage(
      tilesImg,
      idx * cellW,
      0,
      cellW,
      tilesImg.naturalHeight,
      -half,
      -half,
      drawSize,
      drawSize
    );
  } else {
    drawRoundedRect(ctx, -half, -half, drawSize, drawSize, drawSize * 0.14);
    ctx.fillStyle = item === "first_player" ? "#FAF7EE" : AZUL_COLOR_HEX[item];
    ctx.fill();
    ctx.strokeStyle = "#0C2D48";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (opts.selected) {
    ctx.save();
    ctx.shadowColor = "#FACC15";
    ctx.shadowBlur = 14;
    drawRoundedRect(
      ctx,
      -half - 2.5,
      -half - 2.5,
      drawSize + 5,
      drawSize + 5,
      drawSize * 0.16
    );
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = Math.max(2.6, drawSize * 0.085);
    ctx.stroke();
    ctx.restore();
  } else if (opts.hovered) {
    drawRoundedRect(
      ctx,
      -half - 1.5,
      -half - 1.5,
      drawSize + 3,
      drawSize + 3,
      drawSize * 0.16
    );
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the 2D Cel-Shaded circular Portuguese Factory Display coaster
 * from `/sprites/azul-factory-cel.webp`.
 */
export function drawAzulFactoryPlate2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  opts: {
    indexLabel?: number;
    highlighted?: boolean;
    empty?: boolean;
  } = {}
) {
  const sprites = getAzulSprites();
  const img = sprites.factory;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft tabletop drop shadow
  ctx.beginPath();
  ctx.arc(1.5, Math.max(3, radius * 0.09), radius * 1.01, 0, Math.PI * 2);
  ctx.fillStyle = opts.empty
    ? "rgba(15, 42, 68, 0.18)"
    : "rgba(12, 34, 58, 0.34)";
  ctx.fill();

  if (opts.highlighted) {
    ctx.save();
    ctx.shadowColor = "#F59E0B";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3, 0, Math.PI * 2);
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  if (opts.empty) {
    ctx.globalAlpha = 0.48;
  }

  if (isImageReady(img)) {
    ctx.drawImage(img, -radius, -radius, radius * 2, radius * 2);
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#F5EBD6";
    ctx.fill();
    ctx.strokeStyle = "#0E4C6C";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the 2D Cel-Shaded Azulejo cloth drawstring tile bag with remaining tile count.
 */
export function drawAzulTileBag2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  height: number,
  count?: number
) {
  const sprites = getAzulSprites();
  const img = sprites.bag;
  const w = isImageReady(img)
    ? (height * img.naturalWidth) / img.naturalHeight
    : height * 0.92;

  ctx.save();
  ctx.translate(cx, cy);
  if (isImageReady(img)) {
    ctx.shadowColor = "rgba(9, 32, 56, 0.35)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.drawImage(img, -w / 2, -height / 2, w, height);
    ctx.shadowBlur = 0;
  }

  if (count !== undefined) {
    const { sans } = getCanvasFontFamilies();
    const badgeR = Math.max(10, height * 0.24);
    const bx = w * 0.34;
    const by = height * 0.28;
    ctx.beginPath();
    ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = "#0A3556";
    ctx.fill();
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = `900 ${Math.max(9.5, Math.round(badgeR * 0.92))}px ${sans}`;
    ctx.fillStyle = "#FEF08A";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(count), bx, by + 0.5);
  }
  ctx.restore();
}

/**
 * Draws the ornate 2D Cel-Shaded Portuguese Baroque Nameplate Crest
 * (`/sprites/azul-crest-cel.webp`) with player name & optional starter marker inside.
 */
export function drawAzulCrest2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  titleText: string,
  subtitleText?: string
) {
  const sprites = getAzulSprites();
  const img = sprites.crest;
  const { sans } = getCanvasFontFamilies();

  ctx.save();
  if (isImageReady(img)) {
    const aspect = img.naturalWidth / img.naturalHeight;
    let drawW = w;
    let drawH = drawW / aspect;
    if (drawH > h) {
      drawH = h;
      drawW = drawH * aspect;
    }
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);

    // Center text inside the clean cream-ivory plaque
    const maxTextW = drawW * 0.68;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontSize = Math.max(9.5, Math.min(13.5, Math.round(drawH * 0.145)));
    ctx.font = `900 ${fontSize}px ${sans}`;
    ctx.fillStyle = "#0A3352";

    let clipped = titleText;
    while (
      clipped.length > 1 &&
      ctx.measureText(`${clipped}…`).width > maxTextW
    ) {
      clipped = clipped.slice(0, -1);
    }
    if (clipped !== titleText) clipped = `${clipped}…`;

    if (subtitleText) {
      ctx.fillText(clipped, cx, cy - drawH * 0.055);
      ctx.font = `800 ${Math.max(8, Math.round(fontSize * 0.8))}px ${sans}`;
      ctx.fillStyle = "#0E6B8A";
      ctx.fillText(subtitleText, cx, cy + drawH * 0.095);
    } else {
      ctx.fillText(clipped, cx, cy + drawH * 0.015);
    }
  } else {
    drawRoundedRect(ctx, cx - w / 2, cy - h / 2, w, h, 10);
    ctx.fillStyle = "#FAF6EA";
    ctx.fill();
    ctx.strokeStyle = "#0B6E8E";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `900 12px ${sans}`;
    ctx.fillStyle = "#0A3352";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(titleText, cx, cy);
  }
  ctx.restore();
}

/**
 * Draws a single turquoise Moorish-arched Floor Line slot matching `playerboard.png`.
 */
export function drawAzulFloorArch2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  penaltyText: string,
  item: AzulFloorItem | undefined,
  opts: { clickable?: boolean; hovered?: boolean } = {}
) {
  const { sans } = getCanvasFontFamilies();
  const headerH = Math.max(13, Math.round(h * 0.3));
  const archR = w * 0.48;

  ctx.save();
  // Outer turquoise Moorish arch frame
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + headerH * 0.9);
  ctx.quadraticCurveTo(x, y, x + w / 2, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + headerH * 0.9);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();

  ctx.fillStyle = opts.hovered
    ? "#0E8AB0"
    : opts.clickable
      ? "#0A6D8E"
      : "#0B5878";
  ctx.fill();
  ctx.strokeStyle = opts.hovered
    ? "#FDE047"
    : opts.clickable
      ? "#F59E0B"
      : "#07344A";
  ctx.lineWidth = opts.clickable ? 1.8 : 1.2;
  ctx.stroke();

  // Inner warm cream recessed porcelain niche
  const pad = Math.max(2, Math.round(w * 0.07));
  const nicheY = y + headerH;
  const nicheH = Math.max(10, h - headerH - pad);
  drawRoundedRect(ctx, x + pad, nicheY, w - pad * 2, nicheH, 4);
  ctx.fillStyle = opts.hovered ? "#FEF2F2" : "#F8F3E6";
  ctx.fill();
  ctx.strokeStyle = "rgba(181, 146, 86, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Penalty badge nestled in arch crown (-1, -2, -3)
  ctx.font = `900 ${Math.max(8.5, Math.min(11, Math.round(headerH * 0.72)))}px ${sans}`;
  ctx.fillStyle = "#FEF9E7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(penaltyText, x + w / 2, y + headerH * 0.52);

  // Subtle decorative pearl dot at top of arch
  if (archR > 16) {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 2.5, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = "#FDE68A";
    ctx.fill();
  }

  // Tile resting inside the Floor Line niche
  if (item) {
    const tileS = Math.min(w - pad * 2 - 3, nicheH - 3);
    drawAzulTile2D(
      ctx,
      item,
      x + w / 2,
      nicheY + nicheH / 2,
      tileS,
      { shadow: false }
    );
  }
  ctx.restore();
}

/**
 * Draws the authentic turquoise End-Game Bonus Legend (+2 row, +7 col, +10 5-color)
 * in the bottom-right corner of the Player Board, matching `playerboard.png`.
 */
export function drawAzulBonusLegend2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const { sans } = getCanvasFontFamilies();
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 8);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "#1796BD");
  grad.addColorStop(1, "#0C6E90");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "#08445E";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Subtle divider lines matching reference panel
  const colSplitX = x + w * 0.73;
  const rowSplitY = y + h * 0.36;
  ctx.strokeStyle = "rgba(8, 52, 74, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(colSplitX, y + 3);
  ctx.lineTo(colSplitX, y + h - 3);
  ctx.moveTo(x + 3, rowSplitY);
  ctx.lineTo(colSplitX, rowSplitY);
  ctx.stroke();

  const mini = Math.max(4.5, Math.min(7, h * 0.125));

  // 1) Top-left: Horizontal row of 5 mini squares + gold "+2" badge
  const rowY = y + (rowSplitY - y) / 2;
  const rowStartX = x + 7;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = "#FBF3DE";
    ctx.fillRect(rowStartX + i * (mini + 1), rowY - mini / 2, mini, mini);
    ctx.strokeStyle = "#08445E";
    ctx.lineWidth = 0.7;
    ctx.strokeRect(rowStartX + i * (mini + 1), rowY - mini / 2, mini, mini);
  }
  const badge2X = rowStartX + 5 * (mini + 1) + 4;
  const badgeW = Math.max(18, Math.min(24, colSplitX - badge2X - 4));
  drawRoundedRect(ctx, badge2X, rowY - 6.5, badgeW, 13, 3);
  ctx.fillStyle = "#F59E0B";
  ctx.fill();
  ctx.strokeStyle = "#451A03";
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.font = `900 8.5px ${sans}`;
  ctx.fillStyle = "#1E293B";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("+2", badge2X + badgeW / 2, rowY + 0.5);

  // 2) Bottom-left: 5-of-a-color "+" cross + gold "+10" badge
  const crossCx = x + (colSplitX - x) / 2;
  const crossCy = rowSplitY + (y + h - rowSplitY) / 2;
  const b10W = 24;
  const b10H = 13;
  drawRoundedRect(ctx, crossCx - b10W / 2, crossCy - b10H / 2, b10W, b10H, 3);
  ctx.fillStyle = "#F59E0B";
  ctx.fill();
  ctx.strokeStyle = "#451A03";
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = "#1E293B";
  ctx.fillText("+10", crossCx, crossCy + 0.5);

  // 4 little matching tiles around "+10"
  const sTile = Math.max(5, mini * 0.9);
  for (const [dx, dy] of [
    [0, -b10H / 2 - sTile / 2 - 2],
    [0, b10H / 2 + sTile / 2 + 2],
    [-b10W / 2 - sTile / 2 - 2.5, 0],
    [b10W / 2 + sTile / 2 + 2.5, 0],
  ]) {
    ctx.fillStyle = "#FBF3DE";
    ctx.fillRect(crossCx + dx - sTile / 2, crossCy + dy - sTile / 2, sTile, sTile);
    ctx.strokeStyle = "#08445E";
    ctx.lineWidth = 0.7;
    ctx.strokeRect(crossCx + dx - sTile / 2, crossCy + dy - sTile / 2, sTile, sTile);
  }

  // 3) Right strip: Vertical column of 5 mini squares + gold "+7" badge
  const colCx = colSplitX + (x + w - colSplitX) / 2;
  const colTop = y + 5;
  const colStep = Math.min(mini + 1, (h - 24) / 5);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = "#FBF3DE";
    ctx.fillRect(colCx - mini / 2, colTop + i * colStep, mini, Math.max(4, colStep - 1));
    ctx.strokeStyle = "#08445E";
    ctx.lineWidth = 0.7;
    ctx.strokeRect(colCx - mini / 2, colTop + i * colStep, mini, Math.max(4, colStep - 1));
  }
  const b7Y = y + h - 16;
  drawRoundedRect(ctx, colCx - 10, b7Y, 20, 12.5, 3);
  ctx.fillStyle = "#F59E0B";
  ctx.fill();
  ctx.strokeStyle = "#451A03";
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = "#1E293B";
  ctx.fillText("+7", colCx, b7Y + 6.5);

  ctx.restore();
}

/**
 * Draws the airy sunlit pastel Azulejo mosaic tabletop background
 * from `/sprites/azul-bg-cel.webp` (matching `images/Azul/background.png`).
 */
export function drawAzulPalaceBackdrop2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  _timeMs: number
) {
  const sprites = getAzulSprites();
  const bgImg = sprites.bg;

  if (isImageReady(bgImg)) {
    if (!bgPatternCache || bgPatternSource !== bgImg) {
      bgPatternCache = ctx.createPattern(bgImg, "repeat");
      bgPatternSource = bgImg;
    }
    if (bgPatternCache) {
      const tileScale = 0.48;
      ctx.save();
      ctx.scale(tileScale, tileScale);
      ctx.fillStyle = bgPatternCache;
      ctx.fillRect(0, 0, w / tileScale + 4, h / tileScale + 4);
      ctx.restore();
    } else {
      ctx.drawImage(bgImg, 0, 0, w, h);
    }

    // Soft sunlit blue-cream edge vignette for crisp depth & focus
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    vig.addColorStop(0, "rgba(255, 255, 255, 0)");
    vig.addColorStop(1, "rgba(12, 52, 84, 0.24)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  // Fallback gradient while sprite loads
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#DCEEF4");
  bg.addColorStop(1, "#C3DFE8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
}
