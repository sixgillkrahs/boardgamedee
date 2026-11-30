import {
  JAIPUR_GOOD_META,
  type JaipurBonusTier,
  type JaipurCardType,
  type JaipurGoodType,
} from "@/cartridges/jaipur";

/**
 * Plug-in image hook for real Jaipur artwork!
 * When the user supplies real Jaipur card/token/tabletop images, simply drop
 * the `.webp` files in `public/sprites/` and register their paths below —
 * both the 2D Canvas and React hand cards will automatically render them.
 */
export interface JaipurCustomArtMap {
  tableBg?: string;
  cardBack?: string;
  /** 4×2 cel-shaded portrait cards atlas (1024×720, 256×360 per card) */
  cardsSheetUrl?: string;
  /** 4×3 cel-shaded circular tokens atlas (1024×768, 256×256 per cell, RGBA transparent) */
  tokensSheetUrl?: string;
  /** 3×3 cel-shaded revealed bonus coin tokens atlas (768×768, 256×256 per cell: 1,2,3,4,5,6,8,9,10) */
  bonusValuesSheetUrl?: string;
  /** 3-frame discard pile card-stack underlay (423×184 RGBA, 141×184 per frame) */
  discardUnderUrl?: string;
  cards: Partial<Record<JaipurCardType, string>>;
  goodsTokens: Partial<Record<JaipurGoodType, string>>;
  bonusTokens: Partial<Record<JaipurBonusTier, string>>;
  camelBonusToken?: string;
  sealToken?: string;
}

export const JAIPUR_CUSTOM_ART: JaipurCustomArtMap = {
  tableBg: "/sprites/jaipur-board-cel.webp",
  cardsSheetUrl: "/sprites/jaipur-cards-cel.webp",
  tokensSheetUrl: "/sprites/jaipur-tokens-cel.webp?v=3",
  bonusValuesSheetUrl: "/sprites/jaipur-bonus-values-cel.webp?v=2",
  discardUnderUrl: "/sprites/jaipur-discard-under.webp",
  cards: {},
  goodsTokens: {},
  bonusTokens: {},
};

export const JAIPUR_BONUS_VALUE_CELL: Record<number, { col: number; row: number }> = {
  1: { col: 0, row: 0 },
  2: { col: 1, row: 0 },
  3: { col: 2, row: 0 },
  4: { col: 0, row: 1 },
  5: { col: 1, row: 1 },
  6: { col: 2, row: 1 },
  8: { col: 0, row: 2 },
  9: { col: 1, row: 2 },
  10: { col: 2, row: 2 },
};

function drawJaipurBonusValueSprite(
  ctx: CanvasRenderingContext2D,
  value: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const sheet = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.bonusValuesSheetUrl);
  const cell = JAIPUR_BONUS_VALUE_CELL[value];
  if (!sheet || !cell) return false;
  const cellW = sheet.naturalWidth / 3;
  const cellH = sheet.naturalHeight / 3;
  ctx.drawImage(
    sheet,
    cell.col * cellW,
    cell.row * cellH,
    cellW,
    cellH,
    cx - radius,
    cy - radius,
    radius * 2,
    radius * 2
  );
  return true;
}

export const JAIPUR_CARD_SHEET_CELL: Record<
  JaipurCardType | "back",
  { col: number; row: number }
> = {
  back: { col: 0, row: 0 },
  diamond: { col: 1, row: 0 },
  leather: { col: 2, row: 0 },
  gold: { col: 3, row: 0 },
  spice: { col: 0, row: 1 },
  silver: { col: 1, row: 1 },
  cloth: { col: 2, row: 1 },
  camel: { col: 3, row: 1 },
};

function drawJaipurCardSheetCell(
  ctx: CanvasRenderingContext2D,
  key: JaipurCardType | "back",
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  const sheet = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.cardsSheetUrl);
  if (!sheet) return false;
  const cell = JAIPUR_CARD_SHEET_CELL[key];
  const cellW = sheet.naturalWidth / 4;
  const cellH = sheet.naturalHeight / 2;
  ctx.drawImage(
    sheet,
    cell.col * cellW,
    cell.row * cellH,
    cellW,
    cellH,
    x,
    y,
    w,
    h
  );
  return true;
}

const JAIPUR_TOKEN_CELL: Record<
  | JaipurGoodType
  | "seal"
  | "camel_bonus"
  | "bonus_3"
  | "bonus_4"
  | "bonus_5"
  | "coins",
  { col: number; row: number }
> = {
  seal: { col: 0, row: 0 },
  leather: { col: 1, row: 0 },
  spice: { col: 2, row: 0 },
  cloth: { col: 3, row: 0 },
  silver: { col: 0, row: 1 },
  gold: { col: 1, row: 1 },
  diamond: { col: 2, row: 1 },
  camel_bonus: { col: 3, row: 1 },
  bonus_3: { col: 0, row: 2 },
  bonus_4: { col: 1, row: 2 },
  bonus_5: { col: 2, row: 2 },
  coins: { col: 3, row: 2 },
};

function drawJaipurTokenSpriteCell(
  ctx: CanvasRenderingContext2D,
  key: keyof typeof JAIPUR_TOKEN_CELL,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const sheet = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.tokensSheetUrl);
  if (!sheet) return false;
  const cell = JAIPUR_TOKEN_CELL[key];
  const cellW = sheet.naturalWidth / 4;
  const cellH = sheet.naturalHeight / 3;
  ctx.drawImage(
    sheet,
    cell.col * cellW,
    cell.row * cellH,
    cellW,
    cellH,
    cx - radius,
    cy - radius,
    radius * 2,
    radius * 2
  );
  return true;
}

const imageCache = new Map<string, HTMLImageElement | null>();

export function getJaipurLoadedImage(url?: string): HTMLImageElement | null {
  if (!url || typeof window === "undefined") return null;
  if (imageCache.has(url)) {
    const cached = imageCache.get(url);
    return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  imageCache.set(url, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function drawRoundedRectPath(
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

/** Rich Rajasthani crimson-saffron Mughal carpet tabletop background */
export function drawJaipurBazaarTable(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
) {
  const customBg = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.tableBg);
  if (customBg) {
    // Draw full framed board edge-to-edge so the ornamental gold border & JAIPUR logo stay visible
    ctx.drawImage(customBg, 0, 0, w, h);
    return;
  }

  // Deep royal Jaipur sandstone & crimson silk radial gradient
  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.46,
    Math.min(w, h) * 0.08,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.78
  );
  grad.addColorStop(0, "#7C2420");
  grad.addColorStop(0.52, "#4B1517");
  grad.addColorStop(1, "#210A0D");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven Mughal diamond lattice pattern
  ctx.save();
  ctx.strokeStyle = "rgba(245, 198, 102, 0.065)";
  ctx.lineWidth = 1;
  const step = 44;
  for (let x = -h; x < w + h; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + h, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  ctx.restore();

  // Ornate gold double carpet border
  const pad = Math.max(10, Math.min(w, h) * 0.02);
  ctx.save();
  drawRoundedRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, 18);
  ctx.strokeStyle = "rgba(245, 198, 102, 0.34)";
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRectPath(ctx, pad + 6, pad + 6, w - (pad + 6) * 2, h - (pad + 6) * 2, 14);
  ctx.strokeStyle = "rgba(245, 198, 102, 0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Warm ambient palace lantern shimmer at top center
  const pulse = 0.09 + 0.03 * Math.sin(timeSec * 1.4);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, w * 0.42);
  glow.addColorStop(0, `rgba(251, 191, 36, ${pulse.toFixed(3)})`);
  glow.addColorStop(1, "rgba(251, 191, 36, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function getCardPalette(type: JaipurCardType): {
  top: string;
  bottom: string;
  rim: string;
  glow: string;
  labelVi: string;
} {
  if (type === "camel") {
    return {
      top: "#F59E0B",
      bottom: "#92400E",
      rim: "#FEF3C7",
      glow: "#FBBF24",
      labelVi: "LẠC ĐÀ",
    };
  }
  const m = JAIPUR_GOOD_META[type];
  return {
    top: m.primaryHex,
    bottom: m.secondaryHex,
    rim: m.accentHex,
    glow: m.primaryHex,
    labelVi: m.shortVi.toUpperCase(),
  };
}

function drawCardCenterEmblem(
  ctx: CanvasRenderingContext2D,
  type: JaipurCardType,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  if (type === "diamond") {
    // Brilliant cut diamond gem
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.85);
    ctx.lineTo(radius * 0.82, -radius * 0.18);
    ctx.lineTo(0, radius * 0.92);
    ctx.lineTo(-radius * 0.82, -radius * 0.18);
    ctx.closePath();
    const g = ctx.createLinearGradient(-radius, -radius, radius, radius);
    g.addColorStop(0, "#FFE4E6");
    g.addColorStop(0.42, "#FB7185");
    g.addColorStop(1, "#9F1239");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "#FFF1F2";
    ctx.lineWidth = Math.max(1.2, radius * 0.08);
    ctx.stroke();

    // Inner facets
    ctx.beginPath();
    ctx.moveTo(-radius * 0.82, -radius * 0.18);
    ctx.lineTo(radius * 0.82, -radius * 0.18);
    ctx.moveTo(0, -radius * 0.85);
    ctx.lineTo(-radius * 0.34, -radius * 0.18);
    ctx.lineTo(0, radius * 0.92);
    ctx.lineTo(radius * 0.34, -radius * 0.18);
    ctx.closePath();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = Math.max(0.9, radius * 0.05);
    ctx.stroke();
  } else if (type === "gold") {
    // 3 stacked gold bullion bars
    const drawBar = (bx: number, by: number, bw: number, bh: number) => {
      ctx.beginPath();
      ctx.moveTo(bx - bw * 0.42, by - bh * 0.5);
      ctx.lineTo(bx + bw * 0.42, by - bh * 0.5);
      ctx.lineTo(bx + bw * 0.54, by + bh * 0.5);
      ctx.lineTo(bx - bw * 0.54, by + bh * 0.5);
      ctx.closePath();
      const g = ctx.createLinearGradient(bx, by - bh, bx, by + bh);
      g.addColorStop(0, "#FEF9C3");
      g.addColorStop(0.45, "#FACC15");
      g.addColorStop(1, "#B45309");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "#FEF3C7";
      ctx.lineWidth = Math.max(1, radius * 0.06);
      ctx.stroke();
    };
    drawBar(-radius * 0.36, radius * 0.25, radius * 0.72, radius * 0.44);
    drawBar(radius * 0.36, radius * 0.25, radius * 0.72, radius * 0.44);
    drawBar(0, -radius * 0.22, radius * 0.78, radius * 0.46);
  } else if (type === "silver") {
    // Ornate silver coin + gleaming bullion bars
    const g = ctx.createLinearGradient(-radius, -radius, radius, radius);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(0.5, "#CBD5E1");
    g.addColorStop(1, "#475569");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = Math.max(1.2, radius * 0.07);

    drawRoundedRectPath(ctx, -radius * 0.78, -radius * 0.26, radius * 1.56, radius * 0.52, radius * 0.14);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -radius * 0.24, radius * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "#E2E8F0";
    ctx.fill();
    ctx.stroke();
  } else if (type === "cloth") {
    // Royal purple silk bolt & flowing sash
    const g = ctx.createLinearGradient(-radius, -radius, radius, radius);
    g.addColorStop(0, "#F5D0FE");
    g.addColorStop(0.5, "#C026D3");
    g.addColorStop(1, "#581C87");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#FAE8FF";
    ctx.lineWidth = Math.max(1.1, radius * 0.07);

    drawRoundedRectPath(ctx, -radius * 0.72, -radius * 0.52, radius * 1.44, radius * 0.68, radius * 0.3);
    ctx.fill();
    ctx.stroke();

    // Draped fabric waves below
    ctx.beginPath();
    ctx.moveTo(-radius * 0.56, radius * 0.16);
    ctx.quadraticCurveTo(0, radius * 0.92, radius * 0.58, radius * 0.16);
    ctx.lineTo(radius * 0.42, radius * 0.62);
    ctx.quadraticCurveTo(0, radius * 0.95, -radius * 0.42, radius * 0.62);
    ctx.closePath();
    ctx.fillStyle = "#E879F9";
    ctx.fill();
    ctx.stroke();
  } else if (type === "spice") {
    // Brass bazaar bowl overflowing with vibrant green & saffron spices
    ctx.beginPath();
    ctx.moveTo(-radius * 0.78, radius * 0.02);
    ctx.quadraticCurveTo(0, -radius * 1.05, radius * 0.78, radius * 0.02);
    ctx.closePath();
    const spiceG = ctx.createLinearGradient(0, -radius * 0.9, 0, radius * 0.1);
    spiceG.addColorStop(0, "#86EFAC");
    spiceG.addColorStop(0.55, "#22C55E");
    spiceG.addColorStop(1, "#14532D");
    ctx.fillStyle = spiceG;
    ctx.fill();

    // Brass bowl
    ctx.beginPath();
    ctx.moveTo(-radius * 0.85, 0);
    ctx.lineTo(radius * 0.85, 0);
    ctx.quadraticCurveTo(radius * 0.65, radius * 0.76, 0, radius * 0.76);
    ctx.quadraticCurveTo(-radius * 0.65, radius * 0.76, -radius * 0.85, 0);
    ctx.closePath();
    ctx.fillStyle = "#D97706";
    ctx.fill();
    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = Math.max(1.1, radius * 0.07);
    ctx.stroke();
  } else if (type === "leather") {
    // Stitched leather hide emblem
    ctx.beginPath();
    ctx.moveTo(-radius * 0.58, -radius * 0.72);
    ctx.quadraticCurveTo(0, -radius * 0.48, radius * 0.58, -radius * 0.72);
    ctx.quadraticCurveTo(radius * 0.76, 0, radius * 0.64, radius * 0.68);
    ctx.quadraticCurveTo(0, radius * 0.52, -radius * 0.64, radius * 0.68);
    ctx.quadraticCurveTo(-radius * 0.76, 0, -radius * 0.58, -radius * 0.72);
    ctx.closePath();
    const g = ctx.createLinearGradient(-radius, -radius, radius, radius);
    g.addColorStop(0, "#FDBA74");
    g.addColorStop(0.5, "#C26D2C");
    g.addColorStop(1, "#6C340E");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "#FFEDD5";
    ctx.lineWidth = Math.max(1.1, radius * 0.07);
    ctx.stroke();

    // Inner diamond stitch
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.34);
    ctx.lineTo(radius * 0.34, 0);
    ctx.lineTo(0, radius * 0.34);
    ctx.lineTo(-radius * 0.34, 0);
    ctx.closePath();
    ctx.strokeStyle = "rgba(255,237,213,0.65)";
    ctx.stroke();
  } else {
    // Royal Jaipur Camel silhouette + crimson saddle blanket
    ctx.fillStyle = "#FEF3C7";
    ctx.strokeStyle = "#78350F";
    ctx.lineWidth = Math.max(1.2, radius * 0.07);

    // Body + hump + neck + head
    ctx.beginPath();
    ctx.moveTo(-radius * 0.62, radius * 0.16);
    ctx.quadraticCurveTo(-radius * 0.38, -radius * 0.56, 0, -radius * 0.52);
    ctx.quadraticCurveTo(radius * 0.25, -radius * 0.48, radius * 0.36, -radius * 0.14);
    ctx.quadraticCurveTo(radius * 0.52, -radius * 0.68, radius * 0.72, -radius * 0.62);
    ctx.lineTo(radius * 0.86, -radius * 0.46);
    ctx.lineTo(radius * 0.68, -radius * 0.36);
    ctx.quadraticCurveTo(radius * 0.58, 0.08 * radius, radius * 0.46, radius * 0.24);
    ctx.lineTo(radius * 0.52, radius * 0.74);
    ctx.lineTo(radius * 0.34, radius * 0.74);
    ctx.lineTo(radius * 0.24, radius * 0.28);
    ctx.lineTo(-radius * 0.22, radius * 0.28);
    ctx.lineTo(-radius * 0.34, radius * 0.74);
    ctx.lineTo(-radius * 0.52, radius * 0.74);
    ctx.lineTo(-radius * 0.48, radius * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson jeweled saddle blanket
    ctx.beginPath();
    ctx.moveTo(-radius * 0.34, -radius * 0.34);
    ctx.quadraticCurveTo(-radius * 0.1, -radius * 0.54, radius * 0.18, -radius * 0.32);
    ctx.lineTo(radius * 0.16, radius * 0.16);
    ctx.lineTo(-radius * 0.34, radius * 0.16);
    ctx.closePath();
    ctx.fillStyle = "#DC2626";
    ctx.fill();
    ctx.strokeStyle = "#FDE047";
    ctx.stroke();
  }

  ctx.restore();
}

export function drawJaipurCardBack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, Math.max(6, w * 0.1));
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const customBack = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.cardBack);
  if (customBack) {
    ctx.fillStyle = "#9D174D";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.clip();
    ctx.drawImage(customBack, x, y, w, h);
    ctx.restore();
    return;
  }

  const cardsSheet = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.cardsSheetUrl);
  if (cardsSheet) {
    ctx.fillStyle = "#9D174D";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, Math.max(6, w * 0.1));
    ctx.clip();
    drawJaipurCardSheetCell(ctx, "back", x, y, w, h);
    ctx.restore();
    drawRoundedRectPath(ctx, x, y, w, h, Math.max(6, w * 0.1));
    ctx.strokeStyle = "rgba(254, 243, 199, 0.75)";
    ctx.lineWidth = Math.max(1.2, w * 0.024);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, "#115E59");
  grad.addColorStop(0.5, "#0F766E");
  grad.addColorStop(1, "#134E4A");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = "#F5C666";
  ctx.lineWidth = Math.max(1.5, w * 0.032);
  ctx.stroke();

  // Inner mandala frame
  const pad = Math.max(4, w * 0.09);
  drawRoundedRectPath(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, Math.max(4, w * 0.06));
  ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Central golden Jaipur lotus rosette
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.24;
  ctx.translate(cx, cy);
  ctx.fillStyle = "rgba(245, 198, 102, 0.24)";
  ctx.strokeStyle = "#FDE68A";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.26, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = "#DC2626";
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawJaipurCard(
  ctx: CanvasRenderingContext2D,
  type: JaipurCardType,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: {
    selected?: boolean;
    hovered?: boolean;
    dimmed?: boolean;
    badgeText?: string;
  }
) {
  const pal = getCardPalette(type);
  const radius = Math.max(7, w * 0.11);

  ctx.save();
  if (opts?.dimmed) ctx.globalAlpha = 0.45;

  // Card drop shadow / golden selection halo
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  if (opts?.selected) {
    ctx.shadowColor = "rgba(251, 191, 36, 0.92)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 0;
  } else if (opts?.hovered) {
    ctx.shadowColor = "rgba(253, 224, 71, 0.55)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
  } else {
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
  }

  // Check if user provided a custom card image or 4×2 cel-shaded sheet
  const customImg = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.cards[type]);
  const hasSheet = Boolean(getJaipurLoadedImage(JAIPUR_CUSTOM_ART.cardsSheetUrl));
  if (customImg || hasSheet) {
    ctx.fillStyle = pal.bottom;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
    if (customImg) {
      ctx.drawImage(customImg, x, y, w, h);
    } else {
      drawJaipurCardSheetCell(ctx, type, x, y, w, h);
    }
    ctx.restore();

    // Keep crisp 2+ badge on Diamond/Gold/Silver so players never forget min-sell rule
    if (type !== "camel" && JAIPUR_GOOD_META[type].minSell === 2) {
      const pillW = Math.max(20, w * 0.31);
      const pillH = Math.max(13, h * 0.115);
      drawRoundedRectPath(ctx, x + w - pillW - 5, y + 5, pillW, pillH, 4);
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.fill();
      ctx.strokeStyle = "rgba(253, 230, 138, 0.7)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#FDE68A";
      ctx.font = `900 ${Math.max(8, Math.round(w * 0.105))}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("2+", x + w - pillW / 2 - 5, y + 5 + pillH / 2 + 0.5);
    }
  } else {
    // Rich hand-crafted Mughal card face
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, pal.top);
    bg.addColorStop(1, pal.bottom);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Inner parchment/arch framing
    const inset = Math.max(4, w * 0.075);
    drawRoundedRectPath(
      ctx,
      x + inset,
      y + inset,
      w - inset * 2,
      h - inset * 2,
      Math.max(5, radius * 0.68)
    );
    ctx.fillStyle = "rgba(18, 9, 8, 0.24)";
    ctx.fill();
    ctx.strokeStyle = "rgba(254, 243, 199, 0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle Mughal arch accent behind emblem
    const archW = w * 0.68;
    const archH = h * 0.54;
    const archX = x + (w - archW) / 2;
    const archY = y + h * 0.15;
    ctx.beginPath();
    ctx.moveTo(archX, archY + archH);
    ctx.lineTo(archX, archY + archH * 0.45);
    ctx.quadraticCurveTo(archX, archY + archH * 0.14, x + w / 2, archY);
    ctx.quadraticCurveTo(archX + archW, archY + archH * 0.14, archX + archW, archY + archH * 0.45);
    ctx.lineTo(archX + archW, archY + archH);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 248, 225, 0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(254, 243, 199, 0.28)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Center emblem
    drawCardCenterEmblem(ctx, type, x + w / 2, y + h * 0.45, Math.min(w, h) * 0.28);

    // Bottom nameplate ribbon
    const barH = Math.max(16, h * 0.19);
    const barY = y + h - barH - inset * 0.65;
    drawRoundedRectPath(ctx, x + inset * 1.1, barY, w - inset * 2.2, barH, 5);
    ctx.fillStyle = "rgba(15, 7, 6, 0.72)";
    ctx.fill();

    ctx.fillStyle = "#FEF3C7";
    ctx.font = `800 ${Math.max(9, Math.round(w * 0.135))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pal.labelVi, x + w / 2, barY + barH / 2 + 0.5);

    // Min-sell tag for precious goods (Diamond / Gold / Silver)
    if (type !== "camel" && JAIPUR_GOOD_META[type].minSell === 2) {
      const pillW = Math.max(22, w * 0.34);
      const pillH = Math.max(13, h * 0.12);
      drawRoundedRectPath(ctx, x + w - pillW - 5, y + 5, pillW, pillH, 4);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fill();
      ctx.fillStyle = "#FDE68A";
      ctx.font = `900 ${Math.max(8, Math.round(w * 0.105))}px ui-monospace, monospace`;
      ctx.fillText("2+", x + w - pillW / 2 - 5, y + 5 + pillH / 2 + 0.5);
    }
  }

  // Outer card rim
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = opts?.selected
    ? "#FDE047"
    : opts?.hovered
      ? "#FEF08A"
      : "rgba(254, 243, 199, 0.68)";
  ctx.lineWidth = opts?.selected ? 3 : opts?.hovered ? 2.2 : 1.4;
  ctx.stroke();

  if (opts?.badgeText) {
    const bw = Math.max(24, w * 0.44);
    const bh = Math.max(15, h * 0.14);
    drawRoundedRectPath(ctx, x + (w - bw) / 2, y - bh * 0.35, bw, bh, 999);
    ctx.fillStyle = "#FACC15";
    ctx.fill();
    ctx.strokeStyle = "#451A03";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#451A03";
    ctx.font = `900 ${Math.max(8, Math.round(w * 0.11))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.badgeText, x + w / 2, y - bh * 0.35 + bh / 2 + 0.5);
  }

  ctx.restore();
}

export function drawJaipurGoodsToken(
  ctx: CanvasRenderingContext2D,
  good: JaipurGoodType,
  value: number,
  cx: number,
  cy: number,
  radius: number,
  highlighted = false
) {
  const meta = JAIPUR_GOOD_META[good];
  ctx.save();

  ctx.shadowColor = highlighted
    ? "rgba(253, 224, 71, 0.9)"
    : "rgba(0, 0, 0, 0.5)";
  ctx.shadowBlur = highlighted ? 12 : 6;
  ctx.shadowOffsetY = 2;

  const drewSprite = drawJaipurTokenSpriteCell(ctx, good, cx, cy, radius);
  ctx.shadowColor = "transparent";

  if (drewSprite) {
    if (highlighted) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = "#FDE047";
      ctx.lineWidth = Math.max(2, radius * 0.12);
      ctx.stroke();
    }
    // Official Jaipur 4-way radially rotated crisp white numerals centered on the wide colored outer rim
    const rimDist = radius * 0.798;
    const fontPx = Math.max(7.5, Math.round(radius * 0.36));
    ctx.font = `900 ${fontPx}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    for (const ang of angles) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.lineWidth = Math.max(1.8, fontPx * 0.24);
      ctx.strokeStyle = "rgba(24, 12, 6, 0.86)";
      ctx.lineJoin = "round";
      ctx.strokeText(String(value), 0, -rimDist);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(String(value), 0, -rimDist);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.3,
    radius * 0.1,
    cx,
    cy,
    radius
  );
  g.addColorStop(0, meta.primaryHex);
  g.addColorStop(1, meta.secondaryHex);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = highlighted ? "#FDE047" : "#F5D08A";
  ctx.lineWidth = Math.max(1.6, radius * 0.14);
  ctx.stroke();

  // Inner brass ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(254, 243, 199, 0.42)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Value text
  ctx.fillStyle = "#FFFBEB";
  ctx.font = `900 ${Math.max(10, Math.round(radius * 1.02))}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), cx, cy + 0.5);

  ctx.restore();
}

export function drawJaipurBonusToken(
  ctx: CanvasRenderingContext2D,
  tier: JaipurBonusTier,
  cx: number,
  cy: number,
  radius: number,
  revealedValue?: number | null,
  remainingCount?: number
) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.48)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2;

  // When revealed (self view or round/match end), draw the official numbered gold-coin bonus back!
  if (revealedValue !== undefined && revealedValue !== null) {
    const drewVal = drawJaipurBonusValueSprite(
      ctx,
      revealedValue,
      cx,
      cy,
      radius
    );
    ctx.shadowColor = "transparent";
    if (drewVal) {
      ctx.restore();
      return;
    }
  }

  const spriteKey =
    tier === 3 ? "bonus_3" : tier === 4 ? "bonus_4" : "bonus_5";
  const drewSprite = drawJaipurTokenSpriteCell(ctx, spriteKey, cx, cy, radius);
  ctx.shadowColor = "transparent";

  if (drewSprite) {
    if (revealedValue !== undefined && revealedValue !== null) {
      const badgeR = Math.max(8, radius * 0.52);
      ctx.beginPath();
      ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(180, 83, 9, 0.94)";
      ctx.fill();
      ctx.strokeStyle = "#FEF9C3";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#FFFBEB";
      ctx.font = `900 ${Math.max(9, Math.round(badgeR * 1.05))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`+${revealedValue}`, cx, cy + 0.5);
    } else if (remainingCount !== undefined) {
      const pillW = Math.max(20, radius * 1.05);
      const pillH = Math.max(12, radius * 0.52);
      drawRoundedRectPath(
        ctx,
        cx - pillW / 2,
        cy + radius * 0.42,
        pillW,
        pillH,
        999
      );
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fill();
      ctx.strokeStyle = "#FDE68A";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#FDE68A";
      ctx.font = `800 ${Math.max(8, Math.round(pillH * 0.72))}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`×${remainingCount}`, cx, cy + radius * 0.42 + pillH / 2 + 0.5);
    }
    ctx.restore();
    return;
  }

  const colors: Record<JaipurBonusTier, { a: string; b: string; rim: string }> = {
    3: { a: "#B45309", b: "#78350F", rim: "#FDE68A" },
    4: { a: "#94A3B8", b: "#334155", rim: "#F8FAFC" },
    5: { a: "#EAB308", b: "#854D0E", rim: "#FEF9C3" },
  };
  const c = colors[tier];

  // Octagonal Jaipur bonus seal fallback
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (Math.PI / 4) * i + Math.PI / 8;
    const px = cx + Math.cos(ang) * radius;
    const py = cy + Math.sin(ang) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const g = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  g.addColorStop(0, c.a);
  g.addColorStop(1, c.b);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = c.rim;
  ctx.lineWidth = Math.max(1.5, radius * 0.12);
  ctx.stroke();

  ctx.fillStyle = "#FFFBEB";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (revealedValue !== undefined && revealedValue !== null) {
    ctx.font = `900 ${Math.max(10, Math.round(radius * 0.92))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(`+${revealedValue}`, cx, cy + 0.5);
  } else {
    ctx.font = `900 ${Math.max(9, Math.round(radius * 0.72))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(`${tier}★`, cx, cy - radius * 0.1);
    if (remainingCount !== undefined) {
      ctx.fillStyle = "#FDE68A";
      ctx.font = `800 ${Math.max(8, Math.round(radius * 0.45))}px ui-monospace, monospace`;
      ctx.fillText(`×${remainingCount}`, cx, cy + radius * 0.44);
    }
  }

  ctx.restore();
}

export function drawJaipurCamelBonusToken(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.48)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2;
  const drewSprite = drawJaipurTokenSpriteCell(
    ctx,
    "camel_bonus",
    cx,
    cy,
    radius
  );
  ctx.shadowColor = "transparent";

  if (drewSprite) {
    // Official Jaipur Camel Bonus Token: crisp white '5' centered in the bottom sky-blue rim slot
    const fontPx = Math.max(8, Math.round(radius * 0.36));
    const by = cy + radius * 0.815;
    ctx.font = `900 ${fontPx}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(1.8, fontPx * 0.25);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.92)";
    ctx.lineJoin = "round";
    ctx.strokeText("5", cx, by);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("5", cx, by);
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  const cg = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.3,
    2,
    cx,
    cy,
    radius
  );
  cg.addColorStop(0, "#FDE68A");
  cg.addColorStop(0.55, "#D97706");
  cg.addColorStop(1, "#78350F");
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = "#FEF9C3";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = "#451A03";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.max(10, Math.round(radius * 0.72))}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillText("🐪+5", cx, cy + 1);
  ctx.restore();
}

export function drawJaipurDiscardPile(
  ctx: CanvasRenderingContext2D,
  topCardType: JaipurCardType | null,
  discardCount: number,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const underImg = getJaipurLoadedImage(JAIPUR_CUSTOM_ART.discardUnderUrl);
  const radius = Math.max(7, w * 0.11);

  if (!topCardType || discardCount <= 0) {
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = "rgba(15, 7, 8, 0.34)";
    ctx.fill();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(253, 230, 138, 0.42)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    if (underImg) {
      ctx.globalAlpha = 0.14;
      const fw = underImg.naturalWidth / 3;
      ctx.drawImage(underImg, 0, 0, fw, underImg.naturalHeight, x + 2, y + 2, w - 4, h - 4);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = "rgba(254, 243, 199, 0.65)";
    ctx.font = `800 ${Math.max(8, Math.round(w * 0.13))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ĐÃ BÁN", x + w / 2, y + h * 0.46);
    ctx.fillStyle = "rgba(253, 230, 138, 0.5)";
    ctx.font = `700 ${Math.max(8, Math.round(w * 0.14))}px ui-monospace, monospace`;
    ctx.fillText("0", x + w / 2, y + h * 0.62);
    ctx.restore();
    return;
  }

  // Draw official 3-stage discard-under stacked card silhouette behind the top sold card
  if (underImg && discardCount >= 2) {
    const frameIdx = discardCount >= 7 ? 2 : discardCount >= 4 ? 1 : 0;
    const fw = underImg.naturalWidth / 3;
    const fh = underImg.naturalHeight;
    const uw = w * 1.14;
    const uh = h * 1.09;
    const ux = x + (w - uw) / 2;
    const uy = y + (h - uh) / 2 + 2;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.drawImage(underImg, frameIdx * fw, 0, fw, fh, ux, uy, uw, uh);
    ctx.restore();
  }

  // Draw the top face-up sold card
  drawJaipurCard(ctx, topCardType, x, y, w, h);

  // Crisp discard count pill
  ctx.save();
  const pw = Math.max(24, w * 0.48);
  const ph = Math.max(15, h * 0.16);
  drawRoundedRectPath(
    ctx,
    x + (w - pw) / 2,
    y + h - ph - 5,
    pw,
    ph,
    999
  );
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "#FDE68A";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#FEF3C7";
  ctx.font = `900 ${Math.max(9, Math.round(ph * 0.68))}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`×${discardCount}`, x + w / 2, y + h - ph / 2 - 4.5);
  ctx.restore();
}

export function drawJaipurSealOfExcellence(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  earned: boolean
) {
  ctx.save();
  if (earned) {
    ctx.shadowColor = "rgba(251, 191, 36, 0.85)";
    ctx.shadowBlur = 10;
    const drewSprite = drawJaipurTokenSpriteCell(ctx, "seal", cx, cy, radius);
    ctx.shadowColor = "transparent";
    if (drewSprite) {
      ctx.restore();
      return;
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  if (earned) {
    const g = ctx.createRadialGradient(
      cx - radius * 0.3,
      cy - radius * 0.3,
      radius * 0.1,
      cx,
      cy,
      radius
    );
    g.addColorStop(0, "#FEF08A");
    g.addColorStop(0.55, "#F59E0B");
    g.addColorStop(1, "#92400E");
    ctx.fillStyle = g;
    ctx.shadowColor = "rgba(251, 191, 36, 0.8)";
    ctx.shadowBlur = 10;
  } else {
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  }
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = earned ? "#FEF9C3" : "rgba(245, 198, 102, 0.32)";
  ctx.lineWidth = earned ? 2 : 1.2;
  ctx.stroke();

  ctx.fillStyle = earned ? "#451A03" : "rgba(245, 198, 102, 0.35)";
  ctx.font = `900 ${Math.max(9, Math.round(radius * 0.95))}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("♛", cx, cy + 0.5);
  ctx.restore();
}
