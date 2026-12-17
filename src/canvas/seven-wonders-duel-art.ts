/**
 * 2D Cel-Shaded Canvas Art Library for 7 Wonders Duel.
 * Renders all 73 official buildings, 3 Age backs, 12 Wonders, 10 Progress Tokens,
 * the horizontal Conflict Board, Military Pawn, Penalty Tokens (-2/-5), Coins & Resources
 * from our 5 lightweight 2D cel-shaded WebP atlases with crisp Vietnamese overlays.
 */

import {
  ALL_CARDS_BY_ID,
  ALL_DIVINITIES_BY_ID,
  ALL_PROGRESS_TOKENS_BY_ID,
  ALL_WONDERS_BY_ID,
  CARD_COLOR_META,
  CHAIN_META,
  MYTHOLOGY_META,
  RESOURCE_META,
  SCIENCE_META,
  quoteDivinityActivation,
  type ChainSymbol,
  type DivinityId,
  type MythologyType,
  type ProgressTokenId,
  type ResourceType,
  type ScienceSymbol,
  type SwdCardDef,
  type SwdCostQuote,
  type SwdDivinityQuote,
  type SwdPlayerState,
  type SwdPlayerView,
  type SwdWonderSlot,
} from "@/cartridges/seven-wonders-duel";
import {
  SWD_SPRITE_RECTS,
  getAgeCardBackRect,
  getBuildingCardRect,
  getDivinityRect,
  getMythologyBackRect,
  getProgressTokenRect,
  getSwdAtlasImage,
  getWonderRect,
} from "./seven-wonders-duel-atlas";

export const CEL_INK = "#14121c";
export const CEL_CREAM = "#f7eedb";
export const CEL_GOLD = "#f5be3b";

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Rich 2D cel-shaded sunlit Mediterranean temple courtyard tabletop backdrop.
 * Uses our logo-free 2D cel-shaded temple painting with `cover` framing and a
 * balanced atmospheric vignette so cards & Conflict Board pop crisply in match mode.
 */
export function drawSwdTabletopBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeMs: number,
  mode: "lobby" | "match" = "match"
) {
  const bgImg = getSwdAtlasImage("bg");
  if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
    const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
    const viewAspect = w / h;
    let drawW = w;
    let drawH = h;
    let dx = 0;
    let dy = 0;
    if (viewAspect > imgAspect) {
      drawW = w;
      drawH = w / imgAspect;
      // Anchor slightly upper-center so temple pediment + twin sphinxes stay framed nicely
      dy = (h - drawH) * 0.42;
    } else {
      drawH = h;
      drawW = h * imgAspect;
      dx = (w - drawW) * 0.5;
    }
    ctx.drawImage(bgImg, dx, dy, drawW, drawH);

    // Atmospheric radial scrim: brighter scenic glow in Lobby, deeper contrast in Match
    const scrim = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.12,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    if (mode === "lobby") {
      scrim.addColorStop(0, "rgba(18, 14, 10, 0.14)");
      scrim.addColorStop(0.65, "rgba(15, 16, 24, 0.30)");
      scrim.addColorStop(1, "rgba(10, 12, 20, 0.58)");
    } else {
      scrim.addColorStop(0, "rgba(14, 18, 28, 0.48)");
      scrim.addColorStop(0.62, "rgba(12, 16, 26, 0.60)");
      scrim.addColorStop(1, "rgba(8, 11, 20, 0.78)");
    }
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      Math.min(w, h) * 0.08,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    grad.addColorStop(0, "#233349");
    grad.addColorStop(0.58, "#162233");
    grad.addColorStop(1, "#0b111d");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.save();
  // Outer antique bronze frame
  const pad = 5;
  ctx.strokeStyle = "rgba(245, 190, 59, 0.34)";
  ctx.lineWidth = 2;
  roundRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, 14);
  ctx.stroke();

  // Subtle drifting golden dust motes
  const t = timeMs * 0.00024;
  for (let i = 0; i < 14; i++) {
    const px = ((Math.sin(i * 12.7 + t * (0.6 + (i % 3) * 0.2)) + 1) * 0.5) * w;
    const py = ((Math.cos(i * 9.3 + t * 0.5) + 1) * 0.5) * h;
    const alpha = 0.08 + 0.06 * Math.sin(timeMs * 0.0018 + i * 2.1);
    ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.8 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// CEL-SHADED ICON PRIMITIVES (USING OFFICIAL SPRITE ATLAS WITH FALLBACK)
// ============================================================================

export function drawSwdCoinIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  amount?: number | string
) {
  ctx.save();
  const sprites = getSwdAtlasImage("sprites");
  if (sprites) {
    const sr = SWD_SPRITE_RECTS.coinGold;
    ctx.drawImage(sprites, sr.sx, sr.sy, sr.sw, sr.sh, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = "#f5be3b";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  if (amount !== undefined) {
    ctx.font = `900 ${Math.round(r * 1.15)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#1c1204";
    ctx.strokeText(String(amount), cx, cy + 0.5);
    ctx.fillStyle = "#fef9c3";
    ctx.fillText(String(amount), cx, cy + 0.5);
  }
  ctx.restore();
}

export function drawSwdResourceIcon(
  ctx: CanvasRenderingContext2D,
  resource: ResourceType,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  const sprites = getSwdAtlasImage("sprites");
  if (sprites) {
    const sr = SWD_SPRITE_RECTS.resources[resource];
    ctx.drawImage(sprites, sr.sx, sr.sy, sr.sw, sr.sh, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    return;
  }
  ctx.fillStyle = RESOURCE_META[resource].color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CEL_INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function drawSwdVpBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  vp: number
) {
  ctx.save();
  const sprites = getSwdAtlasImage("sprites");
  if (sprites) {
    const sr = SWD_SPRITE_RECTS.vpLaurel;
    const drawW = r * 2.2;
    const drawH = r * 2.05;
    ctx.drawImage(
      sprites,
      sr.sx,
      sr.sy,
      sr.sw,
      sr.sh,
      cx - drawW / 2,
      cy - drawH / 2,
      drawW,
      drawH
    );
  } else {
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `900 ${Math.round(r * 1.15)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.strokeStyle = CEL_INK;
  ctx.strokeText(String(vp), cx, cy + 0.5);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(String(vp), cx, cy + 0.5);
  ctx.restore();
}

/**
 * Draws a crisp vector icon for any of the 7 official 7 Wonders Duel Science symbols
 * inside a circular emerald/gold medallion.
 */
export function drawSwdScienceIcon(
  ctx: CanvasRenderingContext2D,
  symbol: ScienceSymbol,
  cx: number,
  cy: number,
  r: number,
  count: number
) {
  ctx.save();
  const owned = count > 0;
  const paired = count >= 2;

  ctx.globalAlpha = owned ? 1 : 0.28;

  // Circular medallion base
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = paired ? "#065f46" : owned ? "#15803d" : "#1e293b";
  ctx.fill();
  ctx.strokeStyle = paired ? "#fde047" : owned ? "#86efac" : "#475569";
  ctx.lineWidth = paired ? 1.8 : 1.2;
  ctx.stroke();

  // Vector glyph scaled to radius
  const s = r * 0.56;
  ctx.strokeStyle = owned ? "#f8fafc" : "#94a3b8";
  ctx.fillStyle = owned ? "#f8fafc" : "#94a3b8";
  ctx.lineWidth = Math.max(1.1, r * 0.14);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (symbol) {
    case "wheel": {
      ctx.beginPath();
      ctx.arc(cx, cy, s, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
        ctx.stroke();
      }
      break;
    }
    case "quill": {
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.85, cy + s * 0.85);
      ctx.quadraticCurveTo(cx - s * 0.1, cy - s * 0.6, cx + s * 0.85, cy - s * 0.85);
      ctx.quadraticCurveTo(cx + s * 0.55, cy + s * 0.25, cx - s * 0.35, cy + s * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.85, cy + s * 0.85);
      ctx.lineTo(cx + s * 0.65, cy - s * 0.65);
      ctx.stroke();
      break;
    }
    case "mortar": {
      // Bowl
      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.15, s * 0.78, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      // Pestle stick
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.1);
      ctx.lineTo(cx + s * 0.65, cy - s * 0.78);
      ctx.stroke();
      break;
    }
    case "sundial": {
      // A-frame triangle with plumb line
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.9);
      ctx.lineTo(cx - s * 0.82, cy + s * 0.8);
      ctx.moveTo(cx, cy - s * 0.9);
      ctx.lineTo(cx + s * 0.82, cy + s * 0.8);
      ctx.moveTo(cx - s * 0.5, cy + s * 0.2);
      ctx.lineTo(cx + s * 0.5, cy + s * 0.2);
      ctx.moveTo(cx, cy - s * 0.75);
      ctx.lineTo(cx, cy + s * 0.65);
      ctx.stroke();
      break;
    }
    case "globe": {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 0.88, s * 0.34, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 0.34, s * 0.88, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "tablet": {
      // Arched stele with text lines
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.65, cy + s * 0.82);
      ctx.lineTo(cx - s * 0.65, cy - s * 0.2);
      ctx.arc(cx, cy - s * 0.2, s * 0.65, Math.PI, 0);
      ctx.lineTo(cx + s * 0.65, cy + s * 0.82);
      ctx.closePath();
      ctx.stroke();
      for (const dy of [-0.15, 0.22, 0.55]) {
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.35, cy + s * dy);
        ctx.lineTo(cx + s * 0.35, cy + s * dy);
        ctx.stroke();
      }
      break;
    }
    case "scales": {
      // Law balance scales
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.82);
      ctx.lineTo(cx, cy + s * 0.78);
      ctx.moveTo(cx - s * 0.45, cy + s * 0.78);
      ctx.lineTo(cx + s * 0.45, cy + s * 0.78);
      ctx.moveTo(cx - s * 0.78, cy - s * 0.45);
      ctx.lineTo(cx + s * 0.78, cy - s * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - s * 0.68, cy + s * 0.08, s * 0.28, 0, Math.PI);
      ctx.arc(cx + s * 0.68, cy + s * 0.08, s * 0.28, 0, Math.PI);
      ctx.stroke();
      break;
    }
  }

  ctx.globalAlpha = 1;
  // Golden "2" badge if paired!
  if (paired) {
    const br = Math.max(4.5, r * 0.44);
    const bx = cx + r * 0.68;
    const by = cy - r * 0.68;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#1c1917";
    ctx.font = `900 ${Math.max(6.5, Math.round(br * 1.45))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(count), bx, by + 0.5);
  }

  ctx.restore();
}

// ============================================================================
// 2D CEL-SHADED CARD RENDERERS (USING OFFICIAL BUILDING ATLAS)
// ============================================================================

export function drawSwdCardBack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  age: 1 | 2 | 3
) {
  ctx.save();
  // Crisp cel drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
  roundRectPath(ctx, x + 2.5, y + 3.5, w, h, 8);
  ctx.fill();

  const atlas = getSwdAtlasImage("buildings");
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.save();
  ctx.clip();

  if (atlas) {
    const rect = getAgeCardBackRect(age);
    ctx.drawImage(
      atlas,
      rect.sx + 2,
      rect.sy + 2,
      rect.sw - 4,
      rect.sh - 4,
      x,
      y,
      w,
      h
    );
  } else {
    ctx.fillStyle = age === 1 ? "#784421" : age === 2 ? "#1e4b7a" : "#5b216b";
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  roundRectPath(ctx, x, y, w, h, 8);
  ctx.strokeStyle = CEL_INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

export function drawSwdCardFace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  card: SwdCardDef,
  opts: {
    accessible: boolean;
    hovered?: boolean;
    selected?: boolean;
    quote?: SwdCostQuote | null;
    ownedChains?: Set<ChainSymbol>;
    sciencePairMatch?: boolean;
  }
) {
  ctx.save();
  const lift = opts.selected ? -5 : opts.hovered && opts.accessible ? -3 : 0;
  const cy0 = y + lift;

  // Drop shadow / selection glow
  ctx.fillStyle = opts.selected
    ? "rgba(250, 204, 21, 0.42)"
    : "rgba(0, 0, 0, 0.5)";
  roundRectPath(ctx, x + 2.5, cy0 + 4, w, h, 8);
  ctx.fill();

  const atlas = getSwdAtlasImage("buildings");
  const rect = getBuildingCardRect(card.id);

  roundRectPath(ctx, x, cy0, w, h, 8);
  ctx.save();
  ctx.clip();

  if (atlas && rect) {
    ctx.drawImage(
      atlas,
      rect.sx + 1,
      rect.sy + 1,
      rect.sw - 2,
      rect.sh - 2,
      x,
      cy0,
      w,
      h
    );
  } else {
    ctx.fillStyle = CARD_COLOR_META[card.color].fill;
    ctx.fillRect(x, cy0, w, h);
  }

  // Stamp clean Vietnamese name centered optically inside the official blank bottom nameplate bar (y ~ 92.2% of card height)
  const nameY = cy0 + h * 0.928;
  const fontSize = Math.max(7.5, Math.min(9.5, Math.round(w * 0.102)));
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1c1917";
  const maxChars = Math.max(10, Math.floor((w * 0.86) / (fontSize * 0.56)));
  const label =
    card.nameVi.length > maxChars
      ? `${card.nameVi.slice(0, maxChars - 1)}…`
      : card.nameVi;
  ctx.fillText(label, x + w / 2, nameY);

  // Subtle shading on covered cards so accessible cards pop immediately
  if (!opts.accessible) {
    ctx.fillStyle = "rgba(8, 12, 22, 0.32)";
    ctx.fillRect(x, cy0, w, h);
  }

  ctx.restore(); // end clip

  // Crisp cel outer border
  roundRectPath(ctx, x, cy0, w, h, 8);
  if (opts.selected) {
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (opts.hovered && opts.accessible) {
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.8;
    ctx.stroke();
  } else {
    ctx.strokeStyle = opts.accessible ? "#f5be3b" : CEL_INK;
    ctx.lineWidth = opts.accessible ? 1.9 : 2.1;
    ctx.stroke();
  }

  // Glowing "GHÉP CẶP" indicator if this green card matches a Science symbol viewer already owns (1 -> pair!)
  if (opts.sciencePairMatch && card.science) {
    const compactCard = w < 54;
    const pw = Math.min(w - 4, compactCard ? 40 : 52);
    const ph = compactCard ? 10 : 13;
    const px = x + w - pw - 2;
    const py = cy0 - (compactCard ? 4 : 5);
    roundRectPath(ctx, px, py, pw, ph, compactCard ? 5 : 6);
    ctx.fillStyle = "#10b981";
    ctx.fill();
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#022c22";
    ctx.font = `900 ${compactCard ? 6.5 : 7.5}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(compactCard ? "CẶP!" : "GHÉP CẶP", px + pw / 2, py + ph / 2 + 0.5);
  }

  // Accessible affordability pill right at bottom edge
  if (opts.accessible && opts.quote) {
    const q = opts.quote;
    const compactCard = w < 54;
    const pillText = q.viaChain
      ? compactCard
        ? "FREE★"
        : "LINK FREE"
      : q.totalCoins === 0
        ? compactCard
          ? "FREE"
          : "MIỄN PHÍ"
        : q.affordable
          ? `${q.totalCoins}xu`
          : compactCard
            ? `(${q.totalCoins})`
            : `Thiếu (${q.totalCoins})`;
    const pillBg = q.viaChain
      ? "#eab308"
      : q.affordable
        ? q.totalCoins === 0
          ? "#16a34a"
          : "#0284c7"
        : "#be123c";
    const pillFg = q.viaChain ? "#1c1917" : "#ffffff";

    const pw = Math.min(
      w - 4,
      Math.max(compactCard ? 28 : 44, pillText.length * (compactCard ? 4.6 : 5.5) + 8)
    );
    const ph = compactCard ? 11 : 14;
    const px = x + (w - pw) / 2;
    const py = cy0 + h - ph * 0.25;
    roundRectPath(ctx, px, py, pw, ph, compactCard ? 5 : 7);
    ctx.fillStyle = pillBg;
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = compactCard ? 1.1 : 1.4;
    ctx.stroke();

    ctx.fillStyle = pillFg;
    ctx.font = `900 ${compactCard ? 7 : 8.5}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pillText, x + w / 2, py + ph / 2 + 0.5, pw - 4);
  }

  ctx.restore();
}

// ============================================================================
// PROGRESS TOKEN CIRCULAR MEDALLION (OFFICIAL CEL-SHADED ATLAS)
// ============================================================================

export function drawSwdProgressTokenDisc(
  ctx: CanvasRenderingContext2D,
  tokenId: ProgressTokenId,
  cx: number,
  cy: number,
  r: number,
  highlighted = false
) {
  ctx.save();
  // Soft drop shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.arc(cx + 1.5, cy + 2, r, 0, Math.PI * 2);
  ctx.fill();

  const atlas = getSwdAtlasImage("tokens");
  if (atlas) {
    const rect = getProgressTokenRect(tokenId);
    ctx.drawImage(
      atlas,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      cx - r,
      cy - r,
      r * 2,
      r * 2
    );
  } else {
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp highlight / ink rim
  ctx.strokeStyle = highlighted ? "#fde047" : CEL_INK;
  ctx.lineWidth = highlighted ? 2.6 : 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// OFFICIAL HORIZONTAL CONFLICT BOARD + 5 PROGRESS TOKENS + PAWN + PENALTIES
// ============================================================================

export interface SwdHitTarget {
  kind: "pyramid" | "progress" | "wonder" | "discard" | "pantheon" | "science";
  x: number;
  y: number;
  w: number;
  h: number;
  slotIndex?: number;
  tokenId?: ProgressTokenId;
  wonderId?: string;
  seatNo?: number;
  divinityId?: DivinityId | null;
  scienceSymbol?: ScienceSymbol;
  scienceCount?: number;
}

/** Draw hexagonal Mythology Token or circular Offering Token resting on a face-down pyramid card */
export function drawSwdPyramidOverlayToken(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  mythology: MythologyType | null,
  offering: number | null
) {
  ctx.save();
  if (mythology) {
    const meta = MYTHOLOGY_META[mythology];
    // Hexagon token
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = meta.color;
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${Math.max(7, Math.round(r * 0.56))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const shortTag: Record<MythologyType, string> = {
      mesopotamia: "LH",
      phoenicia: "PH",
      greece: "HL",
      egypt: "AC",
      rome: "LM",
    };
    ctx.fillText(shortTag[mythology], cx, cy + 0.5);
  } else if (offering !== null) {
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fffbeb";
    ctx.font = `900 ${Math.max(8, Math.round(r * 0.8))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`-${offering}`, cx, cy + 0.5);
  }
  ctx.restore();
}

/**
 * 6-Slot Pantheon Divinity Strip rendered right beneath the Conflict Board when Pantheon is enabled.
 */
export function drawSwdPantheonBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  view: SwdPlayerView,
  viewerPlayer: SwdPlayerState,
  viewerIsSeat0: boolean,
  hoveredPantheonSlot: number | null,
  selectedPantheonSlot: number | null,
  hitTargets: SwdHitTarget[],
  precomputedQuotes?: Map<number, SwdDivinityQuote>
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = "rgba(24, 18, 34, 0.84)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 190, 59, 0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const atlas = getSwdAtlasImage("pantheon");
  const compactBar = h < 52;
  const slotGap = compactBar ? 5 : 8;
  const padX = compactBar ? 8 : 12;
  const maxCardW = Math.min(72, (w - padX * 2 - slotGap * 5) / 6);
  const cardH = Math.min(h - (compactBar ? 6 : 10), maxCardW * (256 / 144));
  const cardW = cardH * (144 / 256);
  const totalW = cardW * 6 + slotGap * 5;
  const startX = x + (w - totalW) / 2;
  const cardY = y + (h - cardH) / 2;

  for (let i = 0; i < 6; i++) {
    const ps = view.pantheonSlots[i];
    const sx = startX + i * (cardW + slotGap);
    const baseCost = viewerIsSeat0 ? 3 + i : 8 - i;
    const isHov = hoveredPantheonSlot === i;
    const isSel = selectedPantheonSlot === i;

    if (!ps || (!ps.divinityId && !ps.mythology)) {
      // Empty niche
      roundRectPath(ctx, sx, cardY, cardW, cardH, 6);
      ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
      ctx.fill();
      ctx.strokeStyle = "rgba(245, 190, 59, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = "rgba(253, 224, 71, 0.55)";
      ctx.font = "800 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${baseCost}xu`, sx + cardW / 2, cardY + cardH / 2);
      continue;
    }

    const lift = isSel ? -3 : isHov && view.age >= 2 ? -2 : 0;
    const cy0 = cardY + lift;

    roundRectPath(ctx, sx, cy0, cardW, cardH, 6);
    ctx.save();
    ctx.clip();
    if (atlas) {
      const rect =
        ps.revealed && ps.divinityId
          ? getDivinityRect(ps.divinityId)
          : getMythologyBackRect(ps.mythology ?? "gate");
      ctx.drawImage(
        atlas,
        rect.sx + 1,
        rect.sy + 1,
        rect.sw - 2,
        rect.sh - 2,
        sx,
        cy0,
        cardW,
        cardH
      );
    } else {
      ctx.fillStyle = "#4c1d95";
      ctx.fillRect(sx, cy0, cardW, cardH);
    }

    // Stamp short Vietnamese divinity name in blank bar if revealed
    if (ps.revealed && ps.divinityId) {
      const def = ALL_DIVINITIES_BY_ID[ps.divinityId];
      ctx.fillStyle = "#1c1917";
      ctx.font = `900 ${Math.max(6.5, Math.round(cardW * 0.14))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const nm = def.name.length > 9 ? `${def.name.slice(0, 8)}…` : def.name;
      ctx.fillText(nm, sx + cardW / 2, cy0 + cardH * 0.746);
    }
    ctx.restore();

    // Border
    roundRectPath(ctx, sx, cy0, cardW, cardH, 6);
    ctx.strokeStyle = isSel
      ? "#fde047"
      : isHov && view.age >= 2
        ? "#facc15"
        : CEL_INK;
    ctx.lineWidth = isSel || isHov ? 2.4 : 1.7;
    ctx.stroke();

    // Cost pill on top-right
    const effCost =
      ps.revealed && ps.divinityId
        ? (
            precomputedQuotes?.get(i) ??
            quoteDivinityActivation({
              player: viewerPlayer,
              playerIsSeat0: viewerIsSeat0,
              slotIndex: i,
              divinityId: ps.divinityId,
            })
          ).totalCoins
        : baseCost;
    const pw = Math.min(cardW - 3, compactBar ? 18 : 24);
    const ph = compactBar ? 10 : 12;
    roundRectPath(ctx, sx + cardW - pw - 1.5, cy0 + 1.5, pw, ph, 4);
    ctx.fillStyle =
      view.age >= 2 && ps.revealed && viewerPlayer.coins + viewerPlayer.astarteCoins >= effCost
        ? "#16a34a"
        : "#1e293b";
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#fef9c3";
    ctx.font = `900 ${compactBar ? 7 : 8}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${effCost}`, sx + cardW - pw / 2 - 1.5, cy0 + 1.5 + ph / 2);

    hitTargets.push({
      kind: "pantheon",
      slotIndex: i,
      divinityId: ps.revealed ? ps.divinityId : null,
      x: sx,
      y: cy0,
      w: cardW,
      h: cardH,
    });
  }

  ctx.restore();
}

function drawRotatedMilitaryPenaltyToken(
  ctx: CanvasRenderingContext2D,
  kind: "2" | "5",
  cx: number,
  cy: number,
  targetW: number,
  targetH: number
) {
  const sprites = getSwdAtlasImage("sprites");
  if (!sprites) return;
  const sr =
    kind === "5"
      ? SWD_SPRITE_RECTS.militaryToken5
      : SWD_SPRITE_RECTS.militaryToken2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(
    sprites,
    sr.sx,
    sr.sy,
    sr.sw,
    sr.sh,
    -targetH / 2,
    -targetW / 2,
    targetH,
    targetW
  );
  ctx.restore();
}

export function drawSwdMilitaryAndProgressBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  view: SwdPlayerView,
  viewerIsSeat0: boolean,
  animatedConflictPos: number,
  hoveredTokenId: ProgressTokenId | null,
  hitTargets: SwdHitTarget[]
) {
  ctx.save();

  // Preserve exact official board aspect ratio (949 / 268 = 3.541) centered inside (x, y, w, h)
  const boardAspect = 949 / 268;
  let drawW = w;
  let drawH = drawW / boardAspect;
  if (drawH > h) {
    drawH = h;
    drawW = drawH * boardAspect;
  }
  const bx = x + (w - drawW) / 2;
  const by = y + (h - drawH) / 2;

  const boardImg = getSwdAtlasImage("board");
  if (boardImg) {
    ctx.drawImage(boardImg, bx, by, drawW, drawH);
  } else {
    roundRectPath(ctx, bx, by, drawW, drawH, 12);
    ctx.fillStyle = "rgba(18, 26, 40, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "#d4a44a";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---- 5 OFFICIAL PROGRESS TOKENS IN THE TOP GREEN BAY ----
  const tokenSlotsX = [0.286, 0.393, 0.5, 0.607, 0.714];
  const tokenCy = by + drawH * 0.198;
  const tokenR = drawH * 0.165;

  view.boardProgressTokens.forEach((tid, idx) => {
    const slotX = tokenSlotsX[idx] ?? 0.5;
    const tcx = bx + drawW * slotX;
    const isHov = hoveredTokenId === tid;
    drawSwdProgressTokenDisc(ctx, tid, tcx, tokenCy, tokenR, isHov);
    hitTargets.push({
      kind: "progress",
      tokenId: tid,
      x: tcx - tokenR,
      y: tokenCy - tokenR,
      w: tokenR * 2,
      h: tokenR * 2,
    });
  });

  // ---- 4 MILITARY PENALTY TOKENS (-5, -2 LEFT & -2, -5 RIGHT) ----
  // Left side = Viewer's capital (-9 loses viewer); Right side = Opponent's capital (+9 wins viewer)
  const leftLose5Used = viewerIsSeat0
    ? view.militaryTokens.s1Lose5Used
    : view.militaryTokens.s2Lose5Used;
  const leftLose2Used = viewerIsSeat0
    ? view.militaryTokens.s1Lose2Used
    : view.militaryTokens.s2Lose2Used;
  const rightLose2Used = viewerIsSeat0
    ? view.militaryTokens.s2Lose2Used
    : view.militaryTokens.s1Lose2Used;
  const rightLose5Used = viewerIsSeat0
    ? view.militaryTokens.s2Lose5Used
    : view.militaryTokens.s1Lose5Used;

  const penY = by + drawH * 0.81;
  const penH = drawH * 0.21;
  if (!leftLose5Used) {
    drawRotatedMilitaryPenaltyToken(ctx, "5", bx + drawW * 0.16, penY, drawW * 0.115, penH);
  }
  if (!leftLose2Used) {
    drawRotatedMilitaryPenaltyToken(ctx, "2", bx + drawW * 0.305, penY, drawW * 0.095, penH);
  }
  if (!rightLose2Used) {
    drawRotatedMilitaryPenaltyToken(ctx, "2", bx + drawW * 0.695, penY, drawW * 0.095, penH);
  }
  if (!rightLose5Used) {
    drawRotatedMilitaryPenaltyToken(ctx, "5", bx + drawW * 0.84, penY, drawW * 0.115, penH);
  }

  // ---- MINERVA SHIELD PAWN (IF ACTIVE ON CONFLICT TRACK) ----
  if (view.minervaPos !== null) {
    const mSigned = viewerIsSeat0 ? view.minervaPos : -view.minervaPos;
    const mx = bx + drawW * (0.5 + (Math.max(-9, Math.min(9, mSigned)) / 9) * 0.436);
    const my = by + drawH * 0.562;
    ctx.save();
    ctx.fillStyle = "rgba(220, 38, 38, 0.88)";
    ctx.beginPath();
    ctx.arc(mx, my - drawH * 0.14, drawH * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${Math.max(8, Math.round(drawH * 0.09))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("M", mx, my - drawH * 0.135);
    ctx.restore();
  }

  // ---- ANIMATED OFFICIAL RED CONFLICT SHIELD PAWN ON THE 19 OVALS ----
  const signedPos = viewerIsSeat0 ? animatedConflictPos : -animatedConflictPos;
  const clamped = Math.max(-9, Math.min(9, signedPos));
  const pawnX = bx + drawW * (0.5 + (clamped / 9) * 0.436);
  const pawnY = by + drawH * 0.562;

  const sprites = getSwdAtlasImage("sprites");
  if (sprites) {
    const sr = SWD_SPRITE_RECTS.conflictPawn;
    const pw = drawH * 0.46;
    const ph = pw * (sr.sh / sr.sw);
    // Drop shadow
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.ellipse(pawnX + 1.5, pawnY + ph * 0.35, pw * 0.42, ph * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    // Draw pawn rotated vertically across the oval track just like the physical red shield marker
    ctx.translate(pawnX, pawnY);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(sprites, sr.sx, sr.sy, sr.sw, sr.sh, -pw / 2, -ph / 2, pw, ph);
    ctx.restore();
  } else {
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(pawnX, pawnY, drawH * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// WONDER CARD (OFFICIAL 2D CEL-SHADED WONDER ATLAS)
// ============================================================================

export function drawSwdWonderCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  slot: SwdWonderSlot,
  opts: {
    hovered?: boolean;
    quote?: SwdCostQuote | null;
    isOwn: boolean;
  }
) {
  const def = ALL_WONDERS_BY_ID[slot.wonderId];
  if (!def) return;

  ctx.save();
  // Tucked Age card peeking underneath when built!
  if (slot.built) {
    roundRectPath(ctx, x - 5, y + 7, w, h - 14, 6);
    ctx.fillStyle = "#a86434";
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
  roundRectPath(ctx, x + 2, y + 3, w, h, 8);
  ctx.fill();

  const atlas = getSwdAtlasImage("wonders");
  const rect = getWonderRect(slot.wonderId);

  roundRectPath(ctx, x, y, w, h, 8);
  ctx.save();
  ctx.clip();

  if (atlas && rect) {
    ctx.drawImage(
      atlas,
      rect.sx + 1,
      rect.sy + 1,
      rect.sw - 2,
      rect.sh - 2,
      x,
      y,
      w,
      h
    );
  } else {
    ctx.fillStyle = "#422006";
    ctx.fillRect(x, y, w, h);
  }

  // Stamp Vietnamese Wonder name centered optically inside the official blank white bottom pill (y ~ 90.1% of wonder height)
  const nameY = y + h * 0.908;
  const fontSize = Math.max(8, Math.min(10.5, Math.round(h * 0.115)));
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1c1917";
  const maxChars = Math.max(14, Math.floor((w * 0.66) / (fontSize * 0.56)));
  const shortName =
    def.nameVi.length > maxChars
      ? `${def.nameVi.slice(0, maxChars - 1)}…`
      : def.nameVi;
  ctx.fillText(shortName, x + w * 0.47, nameY);

  // Visual overlays for Built / Discarded-by-7-Wonder-Limit
  const compactWonder = w < 105;
  if (slot.discardedByLimit) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#fca5a5";
    ctx.font = `900 ${compactWonder ? 8 : 10}px system-ui, sans-serif`;
    ctx.fillText(compactWonder ? "LOẠI" : "LOẠI (ĐỦ 7 KQ)", x + w / 2, y + h * 0.45);
  } else if (slot.built) {
    // Crisp golden "ĐÃ XÂY" ribbon at top-left
    const rw = compactWonder ? Math.min(w - 6, 38) : 52;
    const rh = compactWonder ? 11 : 15;
    roundRectPath(ctx, x + 3, y + 3, rw, rh, 4);
    ctx.fillStyle = "rgba(234, 179, 8, 0.94)";
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = "#1c1917";
    ctx.font = `900 ${compactWonder ? 7 : 8.5}px system-ui, sans-serif`;
    ctx.fillText("ĐÃ XÂY", x + 3 + rw / 2, y + 3 + rh / 2 + 0.5);
  }

  ctx.restore(); // end clip

  // Outer crisp border
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.strokeStyle = opts.hovered
    ? "#fde047"
    : slot.built
      ? "#f5be3b"
      : CEL_INK;
  ctx.lineWidth = opts.hovered || slot.built ? 2.4 : 2;
  ctx.stroke();

  // Affordability pill for viewer's unbuilt wonders
  if (opts.isOwn && !slot.built && !slot.discardedByLimit && opts.quote) {
    const badgeText = opts.quote.affordable
      ? opts.quote.totalCoins === 0
        ? "FREE"
        : `${opts.quote.totalCoins}xu`
      : compactWonder
        ? `(${opts.quote.totalCoins})`
        : `Thiếu (${opts.quote.totalCoins})`;
    const bg = opts.quote.affordable ? "#16a34a" : "#9f1239";
    const bw = Math.min(
      w - 6,
      Math.max(compactWonder ? 26 : 38, badgeText.length * (compactWonder ? 4.4 : 5.2) + 8)
    );
    const bh = compactWonder ? 11 : 14;
    roundRectPath(ctx, x + 3, y + 3, bw, bh, 5);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${compactWonder ? 7 : 8}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, x + 3 + bw / 2, y + 3 + bh / 2 + 0.5);
  }

  ctx.restore();
}

export function describeCardEffectVi(card: SwdCardDef): string {
  const parts: string[] = [];
  if (card.vp) parts.push(`+${card.vp} ĐV`);
  if (card.shields) parts.push(`+${card.shields} Khiên quân sự`);
  if (card.science) parts.push(`Khoa học: ${SCIENCE_META[card.science].nameVi}`);
  for (const eff of card.effects ?? []) {
    if (eff.kind === "produce") {
      parts.push(`Sản xuất +${eff.amount} ${RESOURCE_META[eff.resource].nameVi}`);
    } else if (eff.kind === "produce_choice") {
      parts.push(
        `Chọn 1: ${eff.resources.map((r) => RESOURCE_META[r].nameVi).join(" / ")}`
      );
    } else if (eff.kind === "trade_discount") {
      parts.push(
        `Mua ${eff.resources.map((r) => RESOURCE_META[r].nameVi).join(" / ")} chỉ tốn 1 xu`
      );
    } else if (eff.kind === "coins") {
      parts.push(`Nhận ngay +${eff.amount} xu`);
    } else if (eff.kind === "coins_per_color") {
      parts.push(
        `+${eff.amount} xu cho mỗi thẻ ${CARD_COLOR_META[eff.color].nameVi} của bạn`
      );
    } else if (eff.kind === "coins_per_wonder") {
      parts.push(`+${eff.amount} xu cho mỗi Kỳ Quan bạn đã xây`);
    } else if (eff.kind === "guild_coins_and_vp") {
      const names = eff.colors.map((c) => CARD_COLOR_META[c].nameVi).join(" & ");
      parts.push(
        `+${eff.coinsPerCard} xu ngay & +${eff.vpPerCard} ĐV cuối trận theo thành phố nhiều thẻ ${names} hơn`
      );
    } else if (eff.kind === "guild_builders") {
      parts.push("+2 ĐV cuối trận cho mỗi Kỳ Quan ở thành phố nhiều Kỳ Quan hơn");
    } else if (eff.kind === "guild_moneylenders") {
      parts.push("+1 ĐV cuối trận cho mỗi 3 xu ở thành phố giàu xu hơn");
    }
  }
  if (card.chainFrom) {
    parts.push(`Miễn phí nếu đã có Liên Kết [${CHAIN_META[card.chainFrom].nameVi}]`);
  }
  if (card.chainTo) {
    parts.push(`Mở khóa Liên Kết [${CHAIN_META[card.chainTo].nameVi}]`);
  }
  return parts.join(" • ") || "Công trình cổ đại";
}

export function getCardByIdSafe(cardId: string | null): SwdCardDef | null {
  if (!cardId) return null;
  return ALL_CARDS_BY_ID[cardId] ?? null;
}

export function getProgressTokenDefSafe(tokenId: ProgressTokenId) {
  return ALL_PROGRESS_TOKENS_BY_ID[tokenId];
}
