import {
  CATAN_RESOURCE_COLORS,
  CATAN_RESOURCE_LABELS_VI,
  numberPips,
  type CatanDevCardKind,
  type CatanHarborKind,
  type CatanOwnerId,
  type CatanResource,
  type CatanTerrain,
} from "@/cartridges/catan";

/**
 * Official Catan sprite URLs (processed from images\catan\ into public/sprites & public/covers).
 */
export const CATAN_ART_URLS = {
  cover: "/covers/catan-cover.webp?v=3",
  /** 1024x576 full-bleed sunset Catan lobby background */
  lobbyBg: "/sprites/catan-lobby-bg.webp",
  /** 7 cols x 4 rows (1792x1184, cell 256x296): col0=water, col1=desert, col2=wood, col3=brick, col4=sheep, col5=ore, col6=wheat */
  hexes: "/sprites/catan-hexes.webp",
  /** 7 cols x 1 row (700x100, cell 100x100): sheep, wheat, brick, wood, ore, 3:1, 4:1 */
  harbors: "/sprites/catan-harbors.png",
  /** 10 cols x 1 row (600x60, cell 60x60): 2, 3, 4, 5, 6, 8, 9, 10, 11, 12 */
  numbers: "/sprites/catan-numbers.png",
  /** 145x236 transparent official wooden robber pawn */
  robber: "/sprites/catan-robber.png",
  /** 6 cols x 7 rows (900x1050, cell 150x150): row0=res circles, row1=res cutouts, row2=emblems, rows3..6=3D wooden pieces (8 colors) */
  icons: "/sprites/catan-icons.webp",
  /** 5 cols x 4 rows (1200x1520, cell 240x380): Vietnamese-localized resource & development cards + backs */
  cardsVi: "/sprites/catan-cards-vi.webp",
  /** 900x1146 HD Vietnamese-localized official Building Costs parchment card */
  summaryVi: "/sprites/catan-summary-vi.webp?v=4",
  /** 128x128 white trade exchange icon */
  tradeIcon: "/sprites/catan-trade-icon.png",
} as const;

export const CATAN_RES_ICON_COL: Record<CatanResource, number> = {
  wood: 0,
  brick: 1,
  sheep: 2,
  wheat: 3,
  ore: 4,
};

export const CATAN_HARBOR_SHIP_COL: Record<CatanHarborKind | "bank", number> = {
  sheep: 0,
  wheat: 1,
  brick: 2,
  wood: 3,
  ore: 4,
  generic: 5,
  bank: 6,
};

/** Exact (col, row) inside catan-cards-vi.webp (5 cols x 4 rows) */
export const CATAN_RESOURCE_CARD_POS: Record<CatanResource, { col: number; row: number }> = {
  wheat: { col: 0, row: 0 },
  brick: { col: 1, row: 0 },
  wood: { col: 2, row: 0 },
  ore: { col: 3, row: 0 },
  sheep: { col: 4, row: 0 },
};

const VP_CARD_POSITIONS: Array<{ col: number; row: number; titleVi: string }> = [
  { col: 3, row: 1, titleVi: "Dinh Thống Đốc" },
  { col: 4, row: 1, titleVi: "Thư Viện" },
  { col: 0, row: 2, titleVi: "Đại Học" },
  { col: 2, row: 2, titleVi: "Nhà Thờ" },
  { col: 3, row: 2, titleVi: "Chợ Phiên" },
];

export function getCatanDevCardSprite(
  kind: CatanDevCardKind,
  variantIndex = 0
): { col: number; row: number; titleVi: string } {
  switch (kind) {
    case "road_building":
      return { col: 0, row: 1, titleVi: "Xây Đường" };
    case "knight":
      return { col: 1, row: 1, titleVi: "Hiệp Sĩ" };
    case "year_of_plenty":
      return { col: 2, row: 1, titleVi: "Năm Được Mùa" };
    case "monopoly":
      return { col: 1, row: 2, titleVi: "Độc Quyền" };
    case "vp":
      return VP_CARD_POSITIONS[Math.abs(variantIndex) % VP_CARD_POSITIONS.length];
  }
}

export const CATAN_DEV_BACK_POS = { col: 4, row: 2 };
export const CATAN_RES_BACK_POS = { col: 0, row: 3 };

const HEX_COL_BY_TERRAIN: Record<CatanTerrain, number> = {
  desert: 1,
  wood: 2,
  brick: 3,
  sheep: 4,
  ore: 5,
  wheat: 6,
};

const NUMBER_TOKEN_COL: Record<number, number> = {
  2: 0,
  3: 1,
  4: 2,
  5: 3,
  6: 4,
  8: 5,
  9: 6,
  10: 7,
  11: 8,
  12: 9,
};

const imgCache = new Map<string, HTMLImageElement>();

export function getCatanImage(url?: string): HTMLImageElement | null {
  if (!url || typeof window === "undefined") return null;
  const existing = imgCache.get(url);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.src = url;
  imgCache.set(url, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function drawCatanRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  if (w <= 0 || h <= 0) return;
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function tracePointyHexPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const ang = ((60 * i - 30) * Math.PI) / 180;
    const x = cx + Math.cos(ang) * radius;
    const y = cy + Math.sin(ang) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Draw an official Catan ocean water hex from catan-hexes.webp (col 0, row 0).
 */
export function drawCatanWaterHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  const sheet = getCatanImage(CATAN_ART_URLS.hexes);
  const drawW = Math.sqrt(3) * radius;
  const drawH = 2 * radius;

  ctx.save();
  tracePointyHexPath(ctx, cx, cy, radius + 0.5);
  ctx.clip();

  if (sheet) {
    const cw = sheet.naturalWidth / 7;
    const ch = sheet.naturalHeight / 4;
    ctx.drawImage(
      sheet,
      0,
      0,
      cw,
      ch,
      cx - drawW / 2 - 0.6,
      cy - drawH / 2 - 0.6,
      drawW + 1.2,
      drawH + 1.2
    );
  } else {
    ctx.fillStyle = "#0284c7";
    ctx.fill();
  }
  ctx.restore();
}

const TERRAIN_FALLBACK: Record<CatanTerrain, { c0: string; c1: string }> = {
  wood: { c0: "#22c55e", c1: "#14532d" },
  brick: { c0: "#ea580c", c1: "#7c2d12" },
  sheep: { c0: "#84cc16", c1: "#365314" },
  wheat: { c0: "#facc15", c1: "#854d0e" },
  ore: { c0: "#94a3b8", c1: "#334155" },
  desert: { c0: "#f5d08a", c1: "#a16207" },
};

export function drawCatanTerrainHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  terrain: CatanTerrain,
  numberToken: number | null,
  opts?: {
    variant?: number;
    hasRobber?: boolean;
    highlighted?: boolean;
    hovered?: boolean;
    producingGlow?: number;
    rolledActive?: boolean;
    rolledPulse?: number;
  }
): void {
  const sheet = getCatanImage(CATAN_ART_URLS.hexes);
  const drawW = Math.sqrt(3) * radius;
  const drawH = 2 * radius;
  const rp = opts?.rolledPulse ?? 0.5;

  ctx.save();
  tracePointyHexPath(ctx, cx, cy, radius + 0.4);
  ctx.clip();

  if (sheet) {
    const col = HEX_COL_BY_TERRAIN[terrain];
    const row = terrain === "desert" ? 0 : Math.abs(opts?.variant ?? 0) % 4;
    const cw = sheet.naturalWidth / 7;
    const ch = sheet.naturalHeight / 4;
    ctx.drawImage(
      sheet,
      col * cw,
      row * ch,
      cw,
      ch,
      cx - drawW / 2 - 0.8,
      cy - drawH / 2 - 0.8,
      drawW + 1.6,
      drawH + 1.6
    );
  } else {
    const pal = TERRAIN_FALLBACK[terrain];
    const grad = ctx.createRadialGradient(
      cx - radius * 0.25,
      cy - radius * 0.25,
      radius * 0.08,
      cx,
      cy,
      radius * 1.05
    );
    grad.addColorStop(0, pal.c0);
    grad.addColorStop(1, pal.c1);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Persistent sunlit highlight sheen on hexes matching the rolled dice sum
  if (opts?.rolledActive && !opts.highlighted) {
    ctx.fillStyle = opts.hasRobber
      ? `rgba(244, 63, 94, ${0.22 + rp * 0.14})`
      : `rgba(254, 240, 138, ${0.14 + rp * 0.14})`;
    ctx.fillRect(cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  }

  // Initial bright golden flash right when dice hit this hex
  if (opts?.producingGlow && opts.producingGlow > 0) {
    ctx.fillStyle = opts.hasRobber
      ? `rgba(244, 63, 94, ${opts.producingGlow * 0.4})`
      : `rgba(254, 240, 138, ${opts.producingGlow * 0.45})`;
    ctx.fillRect(cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  }

  // Robber target highlight tint
  if (opts?.highlighted) {
    ctx.fillStyle = opts.hovered
      ? "rgba(253, 224, 71, 0.28)"
      : "rgba(251, 113, 133, 0.22)";
    ctx.fillRect(cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  }

  ctx.restore();

  // Subtle warm sand seam / highlight border
  ctx.save();
  tracePointyHexPath(ctx, cx, cy, radius - 0.4);
  ctx.lineWidth = opts?.highlighted ? 3.2 : 1.4;
  ctx.strokeStyle = opts?.highlighted
    ? opts.hovered
      ? "#fde047"
      : "#fb7185"
    : "rgba(254, 243, 199, 0.45)";
  ctx.stroke();

  // Official Number Chit Sprite from catan-numbers.png
  if (numberToken !== null) {
    const chitR = Math.max(11.5, radius * 0.35);
    const numSheet = getCatanImage(CATAN_ART_URLS.numbers);
    const col = NUMBER_TOKEN_COL[numberToken];

    // Glowing halo ring around the rolled number chit so players immediately spot it
    if (opts?.rolledActive && !opts.highlighted) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, chitR + 2.5 + rp * 2, 0, Math.PI * 2);
      ctx.strokeStyle = opts.hasRobber ? "#fb7185" : "#fde047";
      ctx.lineWidth = 2.6;
      ctx.shadowColor = opts.hasRobber
        ? "rgba(244, 63, 94, 0.9)"
        : "rgba(250, 204, 21, 0.95)";
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();
    }

    ctx.shadowColor = "rgba(0, 0, 0, 0.52)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;

    if (numSheet && col !== undefined) {
      const cw = numSheet.naturalWidth / 10;
      const ch = numSheet.naturalHeight;
      if (opts?.hasRobber) ctx.globalAlpha = 0.68;
      ctx.drawImage(
        numSheet,
        col * cw,
        0,
        cw,
        ch,
        cx - chitR,
        cy - chitR,
        chitR * 2,
        chitR * 2
      );
      ctx.globalAlpha = 1;
    } else {
      const isRed = numberToken === 6 || numberToken === 8;
      ctx.beginPath();
      ctx.arc(cx, cy, chitR, 0, Math.PI * 2);
      ctx.fillStyle = opts?.hasRobber ? "#cbd5e1" : "#fef3c7";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = isRed ? "#dc2626" : "#78350f";
      ctx.stroke();

      ctx.fillStyle = isRed ? "#dc2626" : "#1e293b";
      ctx.font = `900 ${Math.max(10, Math.round(chitR * 0.98))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(numberToken), cx, cy - chitR * 0.14);

      const pips = numberPips(numberToken);
      const pipR = Math.max(1.2, chitR * 0.1);
      const pipGap = pipR * 3.1;
      const startX = cx - ((pips - 1) * pipGap) / 2;
      ctx.fillStyle = isRed ? "#dc2626" : "#475569";
      for (let i = 0; i < pips; i++) {
        ctx.beginPath();
        ctx.arc(startX + i * pipGap, cy + chitR * 0.48, pipR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function drawCatanHarbor(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  v1x: number,
  v1y: number,
  v2x: number,
  v2y: number,
  kind: CatanHarborKind,
  radius: number
): void {
  ctx.save();
  // Two wooden docking piers connecting the harbor ship to its two coastal vertices
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(69, 26, 3, 0.72)";
  ctx.lineWidth = Math.max(3.5, radius * 0.16);
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(v1x, v1y);
  ctx.moveTo(hx, hy);
  ctx.lineTo(v2x, v2y);
  ctx.stroke();

  ctx.strokeStyle = "#d99b52";
  ctx.lineWidth = Math.max(2, radius * 0.095);
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(v1x, v1y);
  ctx.moveTo(hx, hy);
  ctx.lineTo(v2x, v2y);
  ctx.stroke();

  const shipSheet = getCatanImage(CATAN_ART_URLS.harbors);
  const shipCol = CATAN_HARBOR_SHIP_COL[kind];
  if (shipSheet) {
    const cw = shipSheet.naturalWidth / 7;
    const ch = shipSheet.naturalHeight;
    const shipSize = Math.max(30, radius * 1.16);
    ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.drawImage(
      shipSheet,
      shipCol * cw,
      0,
      cw,
      ch,
      hx - shipSize / 2,
      hy - shipSize / 2,
      shipSize,
      shipSize
    );
  } else {
    const isGeneric = kind === "generic";
    const badgeR = Math.max(12, radius * 0.44);
    ctx.beginPath();
    ctx.arc(hx, hy, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = isGeneric ? "#1e293b" : CATAN_RESOURCE_COLORS[kind].bg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isGeneric ? "#fde68a" : CATAN_RESOURCE_COLORS[kind].border;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${Math.max(8, Math.round(badgeR * 0.62))}px ui-monospace, monospace`;
    ctx.fillText(isGeneric ? "3:1" : "2:1", hx, hy - badgeR * 0.16);
    ctx.fillStyle = isGeneric ? "#fde68a" : CATAN_RESOURCE_COLORS[kind].light;
    ctx.font = `800 ${Math.max(6.5, Math.round(badgeR * 0.44))}px system-ui, sans-serif`;
    ctx.fillText(
      isGeneric ? "CẢNG" : CATAN_RESOURCE_LABELS_VI[kind].toUpperCase(),
      hx,
      hy + badgeR * 0.34
    );
  }
  ctx.restore();
}

export function getOwnerColorHex(
  owner: CatanOwnerId,
  playerColors: Map<number, string>
): string {
  if (owner === "neutral_a") return "#16a34a";
  if (owner === "neutral_b") return "#7c2d12";
  return playerColors.get(owner) ?? "#f8fafc";
}

/**
 * Exact (row, settlementCol, cityCol) inside catan-icons.webp (6x7 grid).
 * Row 3: Red (0..2), Orange (3..5)
 * Row 4: White (0..2), Blue (3..5)
 * Row 5: Brown (0..2), Pink (3..5)
 * Row 6: Purple (0..2), Green (3..5)
 */
function getPieceSpriteCell(
  owner: CatanOwnerId | undefined,
  colorHex: string,
  kind: "road" | "settlement" | "city"
): { row: number; col: number } {
  const offset = kind === "road" ? 0 : kind === "settlement" ? 1 : 2;
  if (owner === "neutral_a") return { row: 6, col: 3 + offset }; // Green
  if (owner === "neutral_b") return { row: 5, col: 0 + offset }; // Brown

  const hex = colorHex.toLowerCase();
  if (hex === "#ef4444") return { row: 3, col: 0 + offset }; // Red
  if (hex === "#f97316" || hex === "#f59e0b") return { row: 3, col: 3 + offset }; // Orange
  if (hex === "#f8fafc") return { row: 4, col: 0 + offset }; // White
  if (hex === "#3b82f6") return { row: 4, col: 3 + offset }; // Blue
  if (hex === "#22c55e" || hex === "#16a34a") return { row: 6, col: 3 + offset }; // Green
  return { row: 6, col: 0 + offset }; // Purple fallback
}

const ROAD_SPRITE_INTRINSIC_RAD = (8.04 * Math.PI) / 180;

export function drawCatanRoad(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  colorHex: string,
  thickness: number,
  owner?: CatanOwnerId,
  sweepProgress = 1
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const iconSheet = getCatanImage(CATAN_ART_URLS.icons);
  if (iconSheet) {
    const cell = getPieceSpriteCell(owner, colorHex, "road");
    const cw = iconSheet.naturalWidth / 6;
    const ch = iconSheet.naturalHeight / 7;

    // Normalize edge angle into [-PI/2, PI/2] so the 3D top face of the wooden road always faces up
    let ang = Math.atan2(dy, dx);
    if (ang > Math.PI / 2) ang -= Math.PI;
    else if (ang < -Math.PI / 2) ang += Math.PI;

    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    // Sprite road spans ~97% of cell width; size to ~84% of hex edge so ends nestle cleanly at vertices
    const drawW = len * 0.84;
    const drawH = drawW * (ch / cw);
    const prog = Math.max(0.05, Math.min(1, sweepProgress));

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang - ROAD_SPRITE_INTRINSIC_RAD);

    if (prog < 1) {
      ctx.beginPath();
      ctx.rect(-drawW / 2, -drawH / 2, drawW * prog, drawH);
      ctx.clip();
    }

    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    // Road center sits at y=52.5% inside the 200x200 cell
    ctx.drawImage(
      iconSheet,
      cell.col * cw,
      cell.row * ch,
      cw,
      ch,
      -drawW / 2,
      -drawH * 0.525,
      drawW,
      drawH
    );
    ctx.restore();
    return;
  }

  // Fallback vector road bar if sprite sheet is not yet loaded
  const pad = Math.min(len * 0.14, thickness * 0.7);
  const sx = x1 + (dx / len) * pad;
  const sy = y1 + (dy / len) * pad;
  const ex = x2 - (dx / len) * pad;
  const ey = y2 - (dy / len) * pad;

  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = thickness + 3.4;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.restore();
}

export function drawCatanBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: "settlement" | "city",
  colorHex: string,
  size: number,
  isNeutral = false,
  owner?: CatanOwnerId
): void {
  const iconSheet = getCatanImage(CATAN_ART_URLS.icons);

  ctx.save();
  if (iconSheet) {
    const cell = getPieceSpriteCell(owner, colorHex, kind);
    const cw = iconSheet.naturalWidth / 6;
    const ch = iconSheet.naturalHeight / 7;
    const drawSize = kind === "city" ? size * 1.9 : size * 1.55;

    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.drawImage(
      iconSheet,
      cell.col * cw,
      cell.row * ch,
      cw,
      ch,
      x - drawSize / 2,
      y - drawSize * 0.55,
      drawSize,
      drawSize
    );

    if (isNeutral) {
      ctx.shadowColor = "transparent";
      const badgeR = Math.max(5.5, size * 0.34);
      ctx.beginPath();
      ctx.arc(x + drawSize * 0.24, y - drawSize * 0.24, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.font = `900 ${Math.max(6.5, Math.round(badgeR * 1.25))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("N", x + drawSize * 0.24, y - drawSize * 0.24 + 0.4);
    }
    ctx.restore();
    return;
  }

  // Fallback crisp geometric wooden silhouette
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = colorHex;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;

  if (kind === "settlement") {
    const w = size * 0.9;
    const h = size * 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.62);
    ctx.lineTo(x + w * 0.56, y - h * 0.08);
    ctx.lineTo(x + w * 0.44, y - h * 0.08);
    ctx.lineTo(x + w * 0.44, y + h * 0.52);
    ctx.lineTo(x - w * 0.44, y + h * 0.52);
    ctx.lineTo(x - w * 0.44, y - h * 0.08);
    ctx.lineTo(x - w * 0.56, y - h * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const w = size * 1.15;
    const h = size * 1.1;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.46, y - h * 0.35);
    ctx.lineTo(x - w * 0.16, y - h * 0.68);
    ctx.lineTo(x + w * 0.14, y - h * 0.35);
    ctx.lineTo(x + w * 0.14, y - h * 0.12);
    ctx.lineTo(x + w * 0.5, y - h * 0.12);
    ctx.lineTo(x + w * 0.5, y + h * 0.52);
    ctx.lineTo(x - w * 0.46, y + h * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCatanRobber(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  const img = getCatanImage(CATAN_ART_URLS.robber);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;

  if (img) {
    // robber.png is 145x236 (aspect ~0.614)
    const h = size * 1.22;
    const w = h * (img.naturalWidth / img.naturalHeight);
    ctx.drawImage(img, cx - w / 2, cy - h * 0.56, w, h);
  } else {
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.34, cy + size * 0.44);
    ctx.quadraticCurveTo(cx - size * 0.28, cy - size * 0.1, cx, cy - size * 0.16);
    ctx.quadraticCurveTo(cx + size * 0.28, cy - size * 0.1, cx + size * 0.34, cy + size * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.28, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw an official circular resource token from catan-icons.webp row 0 (for flying yield animations).
 */
export function drawCatanResourceToken(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  resource: CatanResource
): void {
  const iconSheet = getCatanImage(CATAN_ART_URLS.icons);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;

  if (iconSheet) {
    const col = CATAN_RES_ICON_COL[resource];
    const cw = iconSheet.naturalWidth / 6;
    const ch = iconSheet.naturalHeight / 7;
    ctx.drawImage(
      iconSheet,
      col * cw,
      0,
      cw,
      ch,
      cx - radius,
      cy - radius,
      radius * 2,
      radius * 2
    );
  } else {
    const col = CATAN_RESOURCE_COLORS[resource];
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = col.bg;
    ctx.fill();
    ctx.strokeStyle = col.border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCatanDie(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  value: number,
  isAccentRed: boolean
): void {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  drawCatanRoundedRect(ctx, x, y, size, size, Math.max(5, size * 0.2));
  ctx.fillStyle = isAccentRed ? "#dc2626" : "#fef3c7";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = isAccentRed ? "#fecaca" : "#78350f";
  ctx.stroke();

  const pipColor = isAccentRed ? "#fef08a" : "#1e293b";
  const r = Math.max(1.8, size * 0.095);
  const lo = 0.26;
  const mid = 0.5;
  const hi = 0.74;
  const pipMap: Record<number, [number, number][]> = {
    1: [[mid, mid]],
    2: [[lo, lo], [hi, hi]],
    3: [[lo, lo], [mid, mid], [hi, hi]],
    4: [[lo, lo], [hi, lo], [lo, hi], [hi, hi]],
    5: [[lo, lo], [hi, lo], [mid, mid], [lo, hi], [hi, hi]],
    6: [[lo, lo], [hi, lo], [lo, mid], [hi, mid], [lo, hi], [hi, hi]],
  };
  ctx.fillStyle = pipColor;
  for (const [px, py] of pipMap[value] ?? pipMap[1]) {
    ctx.beginPath();
    ctx.arc(x + px * size, y + py * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw an official 3D wooden piece icon (road / settlement / city) in the player's color from catan-icons.webp.
 */
export function drawCatanPieceIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  colorHex: string,
  kind: "road" | "settlement" | "city"
): void {
  const iconSheet = getCatanImage(CATAN_ART_URLS.icons);
  if (!iconSheet) return;

  const offset = kind === "road" ? 0 : kind === "settlement" ? 1 : 2;
  const hex = colorHex.toLowerCase();
  let row = 3;
  let baseCol = 0;
  if (hex === "#ef4444") {
    row = 3;
    baseCol = 0;
  } else if (hex === "#f97316" || hex === "#f59e0b") {
    row = 3;
    baseCol = 3;
  } else if (hex === "#f8fafc") {
    row = 4;
    baseCol = 0;
  } else if (hex === "#3b82f6") {
    row = 4;
    baseCol = 3;
  } else {
    row = 6;
    baseCol = 3;
  }

  const cw = iconSheet.naturalWidth / 6;
  const ch = iconSheet.naturalHeight / 7;
  ctx.drawImage(
    iconSheet,
    (baseCol + offset) * cw,
    row * ch,
    cw,
    ch,
    cx - size / 2,
    cy - size / 2,
    size,
    size
  );
}

/**
 * Draw the official Catan Dev Card back emblem from catan-cards-vi.webp.
 */
export function drawCatanDevBackIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
): void {
  const sheet = getCatanImage(CATAN_ART_URLS.cardsVi);
  if (!sheet) return;
  const cw = sheet.naturalWidth / 5;
  const ch = sheet.naturalHeight / 4;
  ctx.save();
  drawCatanRoundedRect(ctx, cx - w / 2, cy - h / 2, w, h, 3);
  ctx.clip();
  ctx.drawImage(
    sheet,
    CATAN_DEV_BACK_POS.col * cw,
    CATAN_DEV_BACK_POS.row * ch,
    cw,
    ch,
    cx - w / 2,
    cy - h / 2,
    w,
    h
  );
  ctx.restore();
}

/**
 * Draw the official trade arrows icon from catan-trade-icon.png.
 */
export function drawCatanTradeIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  const img = getCatanImage(CATAN_ART_URLS.tradeIcon);
  if (!img) return;
  ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
}

/**
 * Draw the Vietnamese-localized Building Costs guide card (catan-summary-vi.webp).
 */
export function drawCatanSummaryCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hovered = false
): void {
  const img = getCatanImage(CATAN_ART_URLS.summaryVi);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = hovered ? 12 : 7;
  ctx.shadowOffsetY = 3;

  drawCatanRoundedRect(ctx, x, y, w, h, 10);
  if (img) {
    ctx.save();
    ctx.clip();
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = "#fef3c7";
    ctx.fill();
  }

  ctx.shadowColor = "transparent";
  ctx.lineWidth = hovered ? 2.4 : 1.6;
  ctx.strokeStyle = hovered ? "#fde047" : "rgba(245, 158, 11, 0.8)";
  drawCatanRoundedRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.restore();
}
