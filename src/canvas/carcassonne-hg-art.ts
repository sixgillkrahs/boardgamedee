import { drawRoundedRect } from "@/canvas/engine";
import {
  HG_COLOR_META,
  HG_TILE_MAP,
  type CarcassonneHgColor,
  type HgFeatureKind,
  type HgPieceType,
} from "@/cartridges/carcassonne-hg";

let hgTilesImg: HTMLImageElement | null = null;
let hgBackRegularImg: HTMLImageElement | null = null;
let hgBackMenhirImg: HTMLImageElement | null = null;
let hgMeeplesImg: HTMLImageElement | null = null;
let hgLobbyBgImg: HTMLImageElement | null = null;
let hgSlotImg: HTMLImageElement | null = null;

function loadCachedImg(
  ref: HTMLImageElement | null,
  setter: (img: HTMLImageElement) => void,
  src: string
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (!ref) {
    const img = new Image();
    img.src = src;
    setter(img);
    ref = img;
  }
  return ref.complete && ref.naturalWidth > 0 ? ref : null;
}

export function getHgLobbyBgImage(): HTMLImageElement | null {
  return loadCachedImg(
    hgLobbyBgImg,
    (img) => {
      hgLobbyBgImg = img;
    },
    "/sprites/carcassonne-hg-lobby-bg.webp"
  );
}

export function getHgTilesImage(): HTMLImageElement | null {
  return loadCachedImg(
    hgTilesImg,
    (img) => {
      hgTilesImg = img;
    },
    "/sprites/carcassonne-hg-tiles.webp"
  );
}

export function getHgTileBackImage(isMenhir = false): HTMLImageElement | null {
  if (isMenhir) {
    return loadCachedImg(
      hgBackMenhirImg,
      (img) => {
        hgBackMenhirImg = img;
      },
      "/sprites/carcassonne-hg-back-menhir.png"
    );
  }
  return loadCachedImg(
    hgBackRegularImg,
    (img) => {
      hgBackRegularImg = img;
    },
    "/sprites/carcassonne-hg-back.png"
  );
}

export function getHgMeeplesImage(): HTMLImageElement | null {
  return loadCachedImg(
    hgMeeplesImg,
    (img) => {
      hgMeeplesImg = img;
    },
    "/sprites/carcassonne-hg-meeples.png"
  );
}

export function getHgSlotImage(): HTMLImageElement | null {
  return loadCachedImg(
    hgSlotImg,
    (img) => {
      hgSlotImg = img;
    },
    "/sprites/carcassonne-hg-slot.png"
  );
}

/** Exact column mapping matching /sprites/carcassonne-hg-meeples.png (5 cols x 3 rows) */
const HG_MEEPLE_SPRITE_COL: Record<CarcassonneHgColor, number> = {
  blue: 0,
  green: 1,
  indigo: 2,
  red: 3,
  yellow: 4,
};

/** Warm prehistoric oak tabletop backdrop with parallax wood grain & soft ember vignette. */
export function drawHgTableBackdrop2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  camX: number,
  camY: number,
  tileSize: number
): void {
  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.44,
    Math.min(w, h) * 0.12,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.85
  );
  grad.addColorStop(0, "#3b2618");
  grad.addColorStop(0.55, "#26180f");
  grad.addColorStop(1, "#140b06");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal oak wood plank seams tied to camera pan
  const plankH = Math.max(44, Math.round(tileSize * 0.92));
  const offsetY = Math.round((((-camY * tileSize) % plankH) + plankH) % plankH);
  ctx.save();
  ctx.strokeStyle = "rgba(10, 5, 2, 0.34)";
  ctx.lineWidth = 1.5;
  for (let py = offsetY - plankH; py < h + plankH; py += plankH) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();

    // Vertical end joint staggered per plank row
    const rowIdx = Math.floor((py + camY * tileSize) / plankH);
    const jointStep = plankH * 3.4;
    const jointShift = ((rowIdx * 173) % jointStep + jointStep) % jointStep;
    const jxBase = (((-camX * tileSize + jointShift) % jointStep) + jointStep) % jointStep;
    for (let jx = jxBase; jx < w; jx += jointStep) {
      ctx.beginPath();
      ctx.moveTo(jx, py);
      ctx.lineTo(jx, py + plankH);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawHgTileShadow2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const ds = Math.round(size);
  const radius = Math.max(3, Math.round(ds * 0.065));

  ctx.save();
  ctx.fillStyle = "rgba(8, 5, 2, 0.42)";
  drawRoundedRect(ctx, dx + 2, dy + 3.5, ds, ds, radius);
  ctx.fill();
  ctx.restore();
}

export function drawHgTileFace2D(
  ctx: CanvasRenderingContext2D,
  templateCode: string,
  rotation: number,
  x: number,
  y: number,
  size: number,
  opts: {
    alpha?: number;
    shadow?: boolean;
    outlineColor?: string;
    outlineWidth?: number;
    isGhost?: boolean;
  } = {}
): void {
  const tpl = HG_TILE_MAP[templateCode];
  if (!tpl) return;

  const {
    alpha = 1,
    shadow = true,
    outlineColor = "#29180d",
    outlineWidth = 1.5,
    isGhost = false,
  } = opts;

  const dx = Math.round(x);
  const dy = Math.round(y);
  const ds = Math.round(size);
  const radius = Math.max(3, Math.round(ds * 0.065));

  ctx.save();
  ctx.globalAlpha = alpha;

  if (shadow && !isGhost) {
    ctx.fillStyle = "rgba(8, 5, 2, 0.42)";
    drawRoundedRect(ctx, dx + 2, dy + 3.5, ds, ds, radius);
    ctx.fill();
  }

  ctx.beginPath();
  drawRoundedRect(ctx, dx, dy, ds, ds, radius);
  ctx.clip();

  ctx.translate(dx + ds / 2, dy + ds / 2);
  ctx.rotate((rotation % 4) * (Math.PI / 2));

  const atlas = getHgTilesImage();
  if (atlas) {
    const cellW = atlas.naturalWidth / 10;
    const cellH = atlas.naturalHeight / 10;
    const sx = tpl.atlasCol * cellW + 0.75;
    const sy = tpl.atlasRow * cellH + 0.75;
    const sw = cellW - 1.5;
    const sh = cellH - 1.5;
    ctx.drawImage(atlas, sx, sy, sw, sh, -ds / 2, -ds / 2, ds, ds);
  } else {
    // Crisp fallback cel-shaded fill while /sprites/carcassonne-hg-tiles.webp loads
    ctx.fillStyle = "#6ca832";
    ctx.fillRect(-ds / 2, -ds / 2, ds, ds);
    ctx.fillStyle = "#2b6cb0";
    for (const r of tpl.rivers) {
      if (r.edges.includes(0) || r.edges.includes(2)) {
        ctx.fillRect(-ds * 0.1, -ds / 2, ds * 0.2, ds);
      }
      if (r.edges.includes(1) || r.edges.includes(3)) {
        ctx.fillRect(-ds / 2, -ds * 0.1, ds, ds * 0.2);
      }
    }
    ctx.fillStyle = "#245724";
    for (const f of tpl.forests) {
      for (const e of f.edges) {
        if (e === 0) ctx.fillRect(-ds / 2, -ds / 2, ds, ds * 0.28);
        if (e === 1) ctx.fillRect(ds * 0.22, -ds / 2, ds * 0.28, ds);
        if (e === 2) ctx.fillRect(-ds / 2, ds * 0.22, ds, ds * 0.28);
        if (e === 3) ctx.fillRect(-ds / 2, -ds / 2, ds * 0.28, ds);
      }
    }
  }

  ctx.restore();

  // Crisp frame outline + top-left sunlight bevel
  ctx.save();
  ctx.globalAlpha = alpha;
  drawRoundedRect(ctx, dx + 0.5, dy + 0.5, ds - 1, ds - 1, radius);
  ctx.lineWidth = outlineWidth;
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  if (!isGhost && ds >= 36) {
    ctx.strokeStyle = "rgba(255, 248, 225, 0.22)";
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, dx + 1, dy + 1, ds - 2, ds - 2, Math.max(2, radius - 1));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHgPlacementSlot2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  now: number,
  isSelected: boolean,
  isHovered: boolean
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const ds = Math.round(size);
  const radius = Math.max(4, Math.round(ds * 0.08));
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);

  ctx.save();
  const slotImg = getHgSlotImage();
  if (slotImg) {
    ctx.globalAlpha = isSelected ? 0.92 : isHovered ? 0.85 : 0.45 + 0.18 * pulse;
    ctx.drawImage(slotImg, dx + 2, dy + 2, ds - 4, ds - 4);
  } else {
    drawRoundedRect(ctx, dx + 3, dy + 3, ds - 6, ds - 6, radius);
    ctx.fillStyle = isSelected
      ? "rgba(250, 204, 21, 0.22)"
      : isHovered
        ? "rgba(74, 222, 128, 0.25)"
        : `rgba(254, 243, 199, ${(0.1 + 0.08 * pulse).toFixed(3)})`;
    ctx.fill();
  }

  drawRoundedRect(ctx, dx + 2, dy + 2, ds - 4, ds - 4, radius);
  ctx.lineWidth = isSelected ? 2.8 : isHovered ? 2.4 : 1.5;
  ctx.strokeStyle = isSelected
    ? "#facc15"
    : isHovered
      ? "#4ade80"
      : `rgba(253, 224, 71, ${(0.42 + 0.28 * pulse).toFixed(3)})`;
  ctx.stroke();
  ctx.restore();
}

export function drawHgTileBack2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  isMenhir = false
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const ds = Math.round(size);
  const radius = Math.max(4, Math.round(ds * 0.08));
  const img = getHgTileBackImage(isMenhir);

  ctx.save();
  drawRoundedRect(ctx, dx, dy, ds, ds, radius);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, dx, dy, ds, ds);
  } else {
    ctx.fillStyle = isMenhir ? "#d6b88e" : "#8c4a1d";
    ctx.fillRect(dx, dy, ds, ds);
    ctx.fillStyle = isMenhir ? "#451a03" : "#fde68a";
    ctx.font = `900 ${Math.round(ds * 0.56)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("C", dx + ds / 2, dy + ds / 2 + 1);
  }
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, dx, dy, ds, ds, radius);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = isMenhir ? "#fde68a" : "#451a03";
  ctx.stroke();
  ctx.restore();
}

export function drawHgDrawPile2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  normalRemaining: number,
  menhirRemaining: number,
  pendingMenhir: boolean,
  canDrawNow: boolean,
  hovered: boolean,
  pulse: number
): void {
  const activeCount = pendingMenhir ? menhirRemaining : normalRemaining;
  const layers =
    activeCount <= 0
      ? 0
      : Math.max(1, Math.min(4, Math.ceil(activeCount / 18)));

  ctx.save();
  if (activeCount <= 0) {
    drawRoundedRect(ctx, x, y, tileSize, tileSize, 8);
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Hết mảnh", x + tileSize / 2, y + tileSize / 2);
    ctx.restore();
    return;
  }

  for (let i = layers - 1; i >= 1; i--) {
    const ox = x - i * 2.5;
    const oy = y + i * 2.5;
    drawRoundedRect(ctx, ox, oy, tileSize, tileSize, 7);
    ctx.fillStyle = pendingMenhir ? "#a18a66" : "#5c2f10";
    ctx.fill();
    ctx.strokeStyle = "#1c0f06";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  const liftY = canDrawNow ? (hovered ? -4 : -2.5 * pulse) : 0;

  if (canDrawNow) {
    ctx.save();
    ctx.globalAlpha = 0.2 + 0.35 * pulse;
    ctx.strokeStyle = pendingMenhir ? "#fde047" : "#4ade80";
    ctx.lineWidth = 2;
    drawRoundedRect(
      ctx,
      x - 4 - 2 * pulse,
      y + liftY - 4 - 2 * pulse,
      tileSize + 8 + 4 * pulse,
      tileSize + 8 + 4 * pulse,
      10
    );
    ctx.stroke();
    ctx.restore();

    ctx.shadowColor = pendingMenhir
      ? `rgba(250, 204, 21, ${(0.45 + 0.45 * pulse).toFixed(2)})`
      : `rgba(253, 224, 71, ${(0.45 + 0.45 * pulse).toFixed(2)})`;
    ctx.shadowBlur = hovered ? 26 : 14 + 10 * pulse;
  }

  drawHgTileBack2D(ctx, x, y + liftY, tileSize, pendingMenhir);
  ctx.shadowBlur = 0;

  if (canDrawNow) {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.lineWidth = hovered ? 3 : 2.2 + 1.2 * pulse;
    ctx.strokeStyle = pendingMenhir ? "#fef08a" : "#fde047";
    drawRoundedRect(ctx, x - 1, y + liftY - 1, tileSize + 2, tileSize + 2, 8);
    ctx.stroke();
    ctx.restore();
  }

  // Count badge in top-right corner
  const badgeR = Math.max(11, Math.round(tileSize * 0.2));
  const bx = x + tileSize - badgeR * 0.65;
  const by = y + liftY + badgeR * 0.65;
  ctx.beginPath();
  ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
  ctx.fillStyle = pendingMenhir ? "#b45309" : "#0f172a";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = pendingMenhir ? "#fef08a" : "#f59e0b";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.max(10, Math.round(badgeR * 0.92))}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(activeCount), bx, by + 0.5);

  ctx.restore();
}

/**
 * Draws a Tribe Member (row 0 standing), Hunter (row 1 already horizontal),
 * or conical Fishing Hut (row 2) from /sprites/carcassonne-hg-meeples.png.
 */
export function drawHgPiece2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: CarcassonneHgColor,
  pieceType: HgPieceType,
  featureKind: HgFeatureKind,
  opts: { isNew?: boolean; highlight?: boolean; noShadow?: boolean } = {}
): void {
  const row = pieceType === "hut" ? 2 : featureKind === "meadow" ? 1 : 0;
  const col = HG_MEEPLE_SPRITE_COL[color] ?? 0;
  const sheet = getHgMeeplesImage();

  ctx.save();
  ctx.translate(cx, cy);

  if (!opts.noShadow) {
    // Soft grounded ellipse shadow
    ctx.fillStyle = "rgba(10, 6, 2, 0.44)";
    ctx.beginPath();
    ctx.ellipse(
      size * 0.04,
      size * (row === 1 ? 0.34 : 0.42),
      size * (row === 1 ? 0.46 : 0.34),
      size * 0.14,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  if (opts.highlight) {
    ctx.shadowColor = HG_COLOR_META[color].light;
    ctx.shadowBlur = 12;
  }

  if (sheet) {
    const cellW = sheet.naturalWidth / 5;
    const cellH = sheet.naturalHeight / 3;
    const drawS = row === 1 ? size * 1.12 : size * 1.06;
    ctx.drawImage(
      sheet,
      col * cellW + 1,
      row * cellH + 1,
      cellW - 2,
      cellH - 2,
      -drawS / 2,
      -drawS / 2,
      drawS,
      drawS
    );
  } else {
    const pal = HG_COLOR_META[color];
    ctx.fillStyle = pal.fill;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = Math.max(1.5, size * 0.08);
    if (pieceType === "hut") {
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.45);
      ctx.lineTo(size * 0.38, size * 0.32);
      ctx.lineTo(-size * 0.38, size * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (row === 1) {
      drawRoundedRect(ctx, -size * 0.42, -size * 0.2, size * 0.84, size * 0.4, 5);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, -size * 0.24, size * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -size * 0.24, -size * 0.04, size * 0.48, size * 0.42, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}
