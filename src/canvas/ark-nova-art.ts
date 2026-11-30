import {
  ARK_MAPS,
  BUILDING_SPECS,
  getZooCard,
  hexKey,
  type ArkBuildingKind,
  type ArkMapHex,
  type ArkMapId,
  type HexBonusType,
  type HexCoord,
  type PlacedBuilding,
} from "@/cartridges/ark-nova";
import { getArkNovaPixelAtlas, getArkSpriteRect } from "./ark-nova-atlas";
import {
  ARK_TOKEN_RECTS,
  getArkTokensSheetImage,
  type ArkTokenId,
} from "./ark-nova-tokens";

export const SQRT3 = Math.sqrt(3);
export const ARK_MAP_BG_URL = "/sprites/ark-nova-map-bg.webp";
export const ARK_MAP_BORDER_URL = "/sprites/ark-nova-map-border.webp";
export const ARK_BUILDINGS_SHEET_URL = "/sprites/ark-nova-buildings.webp";
export const ARK_TABLE_BG_URL = "/sprites/ark-nova-table-bg.webp";

let cachedMapBorderImg: HTMLImageElement | null = null;
let mapBorderLoaded = false;

export function getArkMapBorderImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (mapBorderLoaded && cachedMapBorderImg) return cachedMapBorderImg;
  if (!cachedMapBorderImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      mapBorderLoaded = true;
    };
    img.src = ARK_MAP_BORDER_URL;
    cachedMapBorderImg = img;
  }
  return mapBorderLoaded ? cachedMapBorderImg : null;
}

let cachedTableBgImg: HTMLImageElement | null = null;
let tableBgLoaded = false;

export function getArkTableBgImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (tableBgLoaded && cachedTableBgImg) return cachedTableBgImg;
  if (!cachedTableBgImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      tableBgLoaded = true;
    };
    img.src = ARK_TABLE_BG_URL;
    cachedTableBgImg = img;
  }
  return tableBgLoaded ? cachedTableBgImg : null;
}

let cachedMapBgImg: HTMLImageElement | null = null;
let mapBgLoaded = false;

export function getArkMapBgImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (mapBgLoaded && cachedMapBgImg) return cachedMapBgImg;
  if (!cachedMapBgImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      mapBgLoaded = true;
    };
    img.src = ARK_MAP_BG_URL;
    cachedMapBgImg = img;
  }
  return mapBgLoaded ? cachedMapBgImg : null;
}

let cachedBuildingsImg: HTMLImageElement | null = null;
let buildingsLoaded = false;

export function getArkBuildingsSheetImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (buildingsLoaded && cachedBuildingsImg) return cachedBuildingsImg;
  if (!cachedBuildingsImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      buildingsLoaded = true;
    };
    img.src = ARK_BUILDINGS_SHEET_URL;
    cachedBuildingsImg = img;
  }
  return buildingsLoaded ? cachedBuildingsImg : null;
}

// Exact flat-top hex grid parameters for public/sprites/ark-nova-buildings.webp (1024x862, 12 cols x 9 rows)
const BLD_SHEET_R = 1024 / 18.5; // 55.35135 px
const BLD_SHEET_DX = 1.5 * BLD_SHEET_R;
const BLD_SHEET_DY = SQRT3 * BLD_SHEET_R;

interface BuildingSpriteMap {
  baseRotSteps: number;
  emptyCells: readonly (readonly [number, number])[];
  occupiedCells: readonly (readonly [number, number])[];
}

const BUILDING_SHEET_MAP: Record<ArkBuildingKind, BuildingSpriteMap> = {
  enclosure_1: {
    baseRotSteps: 0,
    emptyCells: [[0, 0]],
    occupiedCells: [[0, 3]],
  },
  enclosure_2: {
    baseRotSteps: 2,
    emptyCells: [
      [0, 2],
      [0, 1],
    ],
    occupiedCells: [
      [0, 5],
      [0, 4],
    ],
  },
  enclosure_3: {
    baseRotSteps: 0,
    emptyCells: [
      [1, 0],
      [2, 1],
      [1, 1],
    ],
    occupiedCells: [
      [1, 2],
      [2, 3],
      [1, 3],
    ],
  },
  enclosure_4: {
    baseRotSteps: 2,
    emptyCells: [
      [4, 2],
      [3, 1],
      [4, 1],
      [3, 0],
    ],
    occupiedCells: [
      [4, 4],
      [3, 3],
      [4, 3],
      [3, 2],
    ],
  },
  enclosure_5: {
    baseRotSteps: 2,
    emptyCells: [
      [6, 2],
      [5, 1],
      [6, 1],
      [5, 0],
      [6, 0],
    ],
    occupiedCells: [
      [6, 5],
      [5, 4],
      [6, 4],
      [5, 3],
      [6, 3],
    ],
  },
  kiosk: {
    baseRotSteps: 0,
    emptyCells: [[2, 2]],
    occupiedCells: [[2, 2]],
  },
  pavilion: {
    baseRotSteps: 0,
    emptyCells: [[5, 2]],
    occupiedCells: [[5, 2]],
  },
  petting_zoo: {
    baseRotSteps: 1,
    emptyCells: [
      [1, 5],
      [1, 4],
      [2, 4],
    ],
    occupiedCells: [
      [1, 5],
      [1, 4],
      [2, 4],
    ],
  },
  reptile_house: {
    baseRotSteps: 0,
    emptyCells: [
      [0, 6],
      [0, 7],
      [1, 6],
      [2, 6],
      [2, 7],
    ],
    occupiedCells: [
      [0, 6],
      [0, 7],
      [1, 6],
      [2, 6],
      [2, 7],
    ],
  },
  large_bird_aviary: {
    baseRotSteps: 0,
    emptyCells: [
      [3, 5],
      [3, 6],
      [4, 6],
      [4, 7],
      [5, 5],
    ],
    occupiedCells: [
      [3, 5],
      [3, 6],
      [4, 6],
      [4, 7],
      [5, 5],
    ],
  },
};

function getSheetHexCenter(col: number, row: number): { cx: number; cy: number } {
  return {
    cx: BLD_SHEET_R + col * BLD_SHEET_DX,
    cy: BLD_SHEET_DY * 0.5 + row * BLD_SHEET_DY + (col % 2 === 1 ? BLD_SHEET_DY * 0.5 : 0),
  };
}

// FLAT-TOP Hex Geometry matching official Ark Nova board (9 cols x 6/7 staggered rows)
export function axialToPixel(
  q: number,
  r: number,
  hexRadius: number
): { x: number; y: number } {
  return {
    x: hexRadius * 1.5 * q,
    y: hexRadius * SQRT3 * (r + q / 2),
  };
}

export function pixelToAxial(
  x: number,
  y: number,
  hexRadius: number
): HexCoord {
  const qf = ((2 / 3) * x) / hexRadius;
  const rf = ((-1 / 3) * x + (SQRT3 / 3) * y) / hexRadius;
  return cubeRound(qf, rf);
}

function cubeRound(qf: number, rf: number): HexCoord {
  const sf = -qf - rf;
  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);
  const qDiff = Math.abs(q - qf);
  const rDiff = Math.abs(r - rf);
  const sDiff = Math.abs(s - sf);
  if (qDiff > rDiff && qDiff > sDiff) {
    q = -r - s;
  } else if (rDiff > sDiff) {
    r = -q - s;
  }
  return { q, r };
}

export function traceFlatHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i);
    const px = cx + radius * Math.cos(angle);
    const py = cy + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

const BONUS_META: Record<
  HexBonusType,
  { label: string; bg: string; fg: string; tokenId?: ArkTokenId } | null
> = {
  none: null,
  money_5: { label: "+5$", bg: "#334155", fg: "#fef08a" },
  silver_lake_2: { label: "+2$", bg: "#0284c7", fg: "#e0f2fe" },
  x_token: { label: "+X", bg: "#18181b", fg: "#ffffff", tokenId: "x_token" },
  reputation_1: {
    label: "1",
    bg: "#5A9B8E",
    fg: "#fef3c7",
    tokenId: "reputation_cap",
  },
  appeal_2: {
    label: "+2",
    bg: "#d97706",
    fg: "#fffbeb",
    tokenId: "appeal_ticket",
  },
  tower_appeal_2: {
    label: "+2",
    bg: "#ea580c",
    fg: "#ffedd5",
    tokenId: "tower",
  },
  card_snap: {
    label: "",
    bg: "#1e40af",
    fg: "#dbeafe",
    tokenId: "hand_cards",
  },
  conservation_1: {
    label: "+1",
    bg: "#166534",
    fg: "#dcfce7",
    tokenId: "conservation_shield",
  },
};

const BUILDING_COLORS: Record<
  ArkBuildingKind,
  { fill: string; stroke: string; badge: string }
> = {
  enclosure_1: { fill: "rgba(133, 77, 14, 0.88)", stroke: "#fde047", badge: "1" },
  enclosure_2: { fill: "rgba(161, 98, 7, 0.88)", stroke: "#fde047", badge: "2" },
  enclosure_3: { fill: "rgba(180, 83, 9, 0.88)", stroke: "#fbbf24", badge: "3" },
  enclosure_4: { fill: "rgba(194, 65, 12, 0.88)", stroke: "#fb923c", badge: "4" },
  enclosure_5: { fill: "rgba(154, 52, 18, 0.88)", stroke: "#fdba74", badge: "5" },
  kiosk: { fill: "rgba(3, 105, 161, 0.90)", stroke: "#38bdf8", badge: "K" },
  pavilion: { fill: "rgba(126, 34, 206, 0.90)", stroke: "#e879f9", badge: "P" },
  petting_zoo: { fill: "rgba(190, 24, 93, 0.88)", stroke: "#f472b6", badge: "🐾" },
  reptile_house: { fill: "rgba(22, 101, 52, 0.90)", stroke: "#4ade80", badge: "🦎" },
  large_bird_aviary: { fill: "rgba(15, 118, 110, 0.90)", stroke: "#2dd4bf", badge: "🦅" },
};

export function drawArkBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  _now: number
): void {
  const wood = getArkTableBgImage();
  if (wood && wood.naturalWidth > 0 && wood.naturalHeight > 0) {
    // Tile the warm walnut tabletop seamlessly across the canvas
    const pattern = ctx.createPattern(wood, "repeat");
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.drawImage(wood, 0, 0, width, height);
    }
    // Gentle warm tabletop edge vignette so the Hex Map & UI pop cleanly
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      Math.min(width, height) * 0.25,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0.04)");
    vig.addColorStop(1, "rgba(18, 10, 4, 0.45)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    30,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  grad.addColorStop(0, "#6E4B32");
  grad.addColorStop(0.6, "#4E3320");
  grad.addColorStop(1, "#331F12");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

/** Draw the official hand-painted Ark Nova Zoo Map board image aligned pixel-perfectly behind the 58 flat-top hexes */
export function drawArkMapBackgroundImage(
  ctx: CanvasRenderingContext2D,
  mapId: ArkMapId,
  hexRadius: number
): boolean {
  const img = getArkMapBgImage();
  const bounds = computeMapWorldBounds(mapId, hexRadius);

  // Outer lush grassy board pad shadow
  const padX = hexRadius * 0.28;
  const padY = hexRadius * 0.26;
  const bx = bounds.minX - padX;
  const by = bounds.minY - padY;
  const bw = bounds.width + padX * 2;
  const bh = bounds.height + padY * 2;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#5B8429";
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 18);
  ctx.fill();
  ctx.restore();

  if (!img) return false;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 8);
  ctx.clip();
  ctx.drawImage(img, bx, by, bw, bh);
  ctx.restore();

  // Official 9-slice olive-moss Ark Nova map border frame (168x168, corner slice = 42)
  const borderImg = getArkMapBorderImage();
  if (borderImg && borderImg.naturalWidth > 0) {
    const s = 42;
    const sw = borderImg.naturalWidth;
    const sh = borderImg.naturalHeight;
    const midSw = sw - s * 2;
    const midSh = sh - s * 2;
    const outPad = 7;
    const fx = bx - outPad;
    const fy = by - outPad;
    const fw = bw + outPad * 2;
    const fh = bh + outPad * 2;
    const d = 24;
    const midDw = Math.max(1, fw - d * 2);
    const midDh = Math.max(1, fh - d * 2);

    ctx.save();
    // 4 corners
    ctx.drawImage(borderImg, 0, 0, s, s, fx, fy, d, d);
    ctx.drawImage(borderImg, sw - s, 0, s, s, fx + fw - d, fy, d, d);
    ctx.drawImage(borderImg, 0, sh - s, s, s, fx, fy + fh - d, d, d);
    ctx.drawImage(borderImg, sw - s, sh - s, s, s, fx + fw - d, fy + fh - d, d, d);
    // 4 stretched edges
    ctx.drawImage(borderImg, s, 0, midSw, s, fx + d, fy, midDw, d);
    ctx.drawImage(borderImg, s, sh - s, midSw, s, fx + d, fy + fh - d, midDw, d);
    ctx.drawImage(borderImg, 0, s, s, midSh, fx, fy + d, d, midDh);
    ctx.drawImage(borderImg, sw - s, s, s, midSh, fx + fw - d, fy + d, d, midDh);
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = "rgba(234, 217, 170, 0.55)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 8);
    ctx.stroke();
    ctx.restore();
  }

  return true;
}

export function drawArkMapHex(
  ctx: CanvasRenderingContext2D,
  hex: ArkMapHex,
  cx: number,
  cy: number,
  radius: number,
  claimed: boolean,
  isHighlightedValid: boolean,
  hasPhotoBg: boolean,
  now: number
): void {
  traceFlatHex(ctx, cx, cy, radius - 0.8);

  if (hasPhotoBg) {
    // When official painted board texture is underneath, keep terrain translucent & crisp!
    if (hex.terrain === "grass") {
      if (isHighlightedValid) {
        const pulse = 0.5 + 0.5 * Math.sin(now / 260);
        ctx.fillStyle = `rgba(34, 197, 94, ${0.18 + pulse * 0.1})`;
        ctx.fill();
        ctx.strokeStyle = "rgba(74, 222, 128, 0.85)";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.strokeStyle = hex.requiresUpgrade
          ? "rgba(250, 204, 21, 0.72)"
          : "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = hex.requiresUpgrade ? 1.8 : 1;
        ctx.stroke();
      }
    } else {
      // Subtle border on water/rock hexes
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 0.9;
      ctx.stroke();
      return;
    }
  } else {
    // Fallback procedural savanna style while image loads
    if (hex.terrain === "water") {
      ctx.fillStyle = "#4DA6D6";
      ctx.fill();
      ctx.strokeStyle = "#BAE6FD";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      return;
    }
    if (hex.terrain === "rock") {
      ctx.fillStyle = "#8C8294";
      ctx.fill();
      ctx.strokeStyle = "#D6D3D1";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      return;
    }
    ctx.fillStyle = isHighlightedValid ? "#6B9F45" : "#C5AE77";
    ctx.fill();
    ctx.strokeStyle = isHighlightedValid
      ? "#4ade80"
      : "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = isHighlightedValid ? 2 : 1.1;
    ctx.stroke();
  }

  // Build II upgrade lock badge on special hexes
  if (hex.requiresUpgrade && !claimed) {
    const tokensImg = getArkTokensSheetImage();
    if (tokensImg) {
      const r = ARK_TOKEN_RECTS.upgrade_ii;
      const sz = Math.round(radius * 0.48);
      ctx.drawImage(
        tokensImg,
        r.x,
        r.y,
        r.w,
        r.h,
        cx - sz * 0.5,
        cy - radius * 0.78,
        sz,
        Math.round((sz * r.h) / r.w)
      );
    } else {
      ctx.fillStyle = "#facc15";
      ctx.font = `900 ${Math.max(9, Math.round(radius * 0.26))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("II", cx, cy - radius * 0.52);
    }
  }

  // Placement Bonus Badge (using official tokens where available!)
  const bm = BONUS_META[hex.bonus];
  if (bm && !claimed) {
    const tokensImg = getArkTokensSheetImage();
    if (tokensImg && bm.tokenId) {
      const tr = ARK_TOKEN_RECTS[bm.tokenId];
      const pillW = Math.max(30, radius * 1.12);
      const pillH = Math.max(20, radius * 0.62);
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.strokeStyle = "rgba(254, 240, 138, 0.85)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 7);
      ctx.fill();
      ctx.stroke();

      const iconSize = Math.round(pillH * 0.78);
      const iw = Math.round((iconSize * tr.w) / Math.max(tr.w, tr.h));
      const ih = Math.round((iconSize * tr.h) / Math.max(tr.w, tr.h));
      const hasLabel = Boolean(bm.label);
      const ix = hasLabel ? cx - pillW * 0.42 : cx - iw * 0.5;
      ctx.drawImage(tokensImg, tr.x, tr.y, tr.w, tr.h, ix, cy - ih * 0.5, iw, ih);

      if (hasLabel) {
        ctx.fillStyle = bm.fg;
        ctx.font = `900 ${Math.max(9.5, Math.round(radius * 0.3))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(bm.label, ix + iw + 3, cy + 0.5);
      }
      ctx.restore();
    } else {
      const pillW = Math.max(28, radius * 1.02);
      const pillH = Math.max(18, radius * 0.56);
      ctx.fillStyle = bm.bg;
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - pillW * 0.5, cy - pillH * 0.5, pillW, pillH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = bm.fg;
      ctx.font = `900 ${Math.max(10, Math.round(radius * 0.32))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bm.label, cx, cy + 0.5);
    }
  }
}

export function drawPlacedBuilding(
  ctx: CanvasRenderingContext2D,
  building: PlacedBuilding,
  hexRadius: number,
  isSelectedEnclosure: boolean,
  isEligibleTarget: boolean,
  now: number
): void {
  const palette = BUILDING_COLORS[building.kind];
  const occupied = building.occupantCardIds.length > 0;
  const atlas = getArkNovaPixelAtlas();
  const bldSheet = getArkBuildingsSheetImage();
  const spriteMap = BUILDING_SHEET_MAP[building.kind];

  let sumX = 0;
  let sumY = 0;
  for (const c of building.cells) {
    const pt = axialToPixel(c.q, c.r, hexRadius);
    sumX += pt.x;
    sumY += pt.y;
  }
  const centerX = sumX / building.cells.length;
  const centerY = sumY / building.cells.length;

  const pulse = isEligibleTarget ? 0.5 + 0.5 * Math.sin(now / 220) : 0;
  const useExactMultiHexArt = Boolean(
    bldSheet && spriteMap && building.variantIndex === 0
  );
  const srcList = occupied ? spriteMap.occupiedCells : spriteMap.emptyCells;

  building.cells.forEach((c, cellIdx) => {
    const pt = axialToPixel(c.q, c.r, hexRadius);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    traceFlatHex(ctx, 0, 0, hexRadius - 0.8);

    if (bldSheet) {
      ctx.save();
      ctx.clip();

      // Match exact flat-top tile orientation (rotation + mirror flip + sheet base rotation)
      if (useExactMultiHexArt) {
        ctx.rotate((building.rotation * Math.PI) / 3);
        if (building.flipped) {
          ctx.rotate((4 * Math.PI) / 3);
          ctx.scale(1, -1);
        }
        ctx.rotate((spriteMap.baseRotSteps * Math.PI) / 3);
      }

      const [sc, sr] = useExactMultiHexArt
        ? (srcList[cellIdx] ?? srcList[0])
        : occupied
          ? [0, 3]
          : [0, 0];
      const { cx: sxCenter, cy: syCenter } = getSheetHexCenter(sc, sr);
      const srcW = BLD_SHEET_R * 2.04;
      const srcH = BLD_SHEET_DY * 1.04;
      const dstW = hexRadius * 2.04;
      const dstH = SQRT3 * hexRadius * 1.04;

      ctx.drawImage(
        bldSheet,
        sxCenter - srcW * 0.5,
        syCenter - srcH * 0.5,
        srcW,
        srcH,
        -dstW * 0.5,
        -dstH * 0.5,
        dstW,
        dstH
      );
      ctx.restore();
    } else {
      ctx.fillStyle = occupied ? "rgba(20, 83, 45, 0.90)" : palette.fill;
      ctx.fill();
    }

    ctx.strokeStyle = isSelectedEnclosure
      ? "#fde047"
      : isEligibleTarget
        ? `rgba(74, 222, 128, ${0.72 + pulse * 0.28})`
        : occupied
          ? "rgba(74, 222, 128, 0.82)"
          : "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = isSelectedEnclosure ? 3.2 : isEligibleTarget ? 2.8 : 1.5;
    ctx.stroke();
    ctx.restore();
  });

  // When an animal is housed in this building, display its crisp pixel portrait badge on top!
  const firstAnimalId = building.occupantCardIds[0];
  const animalCard = firstAnimalId ? getZooCard(firstAnimalId) : null;

  if (atlas && animalCard) {
    const rect = getArkSpriteRect(animalCard.spriteKey);
    const drawSize = Math.round(hexRadius * (building.size >= 3 ? 1.24 : 1.04));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(
      centerX - drawSize * 0.5,
      centerY - drawSize * 0.5,
      drawSize,
      drawSize,
      8
    );
    ctx.clip();
    ctx.drawImage(
      atlas,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      centerX - drawSize * 0.5,
      centerY - drawSize * 0.5,
      drawSize,
      drawSize
    );
    ctx.restore();

    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(
      centerX - drawSize * 0.5,
      centerY - drawSize * 0.5,
      drawSize,
      drawSize,
      8
    );
    ctx.stroke();
  } else if (!bldSheet && building.kind.startsWith("enclosure_")) {
    ctx.fillStyle = "#fef9c3";
    ctx.font = `900 ${Math.max(12, Math.round(hexRadius * 0.42))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeText(`Cỡ ${building.size}`, centerX, centerY);
    ctx.fillText(`Cỡ ${building.size}`, centerX, centerY);
  }

  if (building.maxCapacity > 1) {
    const capText = `${building.usedCapacity}/${building.maxCapacity}`;
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(centerX - 18, centerY + hexRadius * 0.48, 36, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#bbf7d0";
    ctx.font = "800 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(capText, centerX, centerY + hexRadius * 0.48 + 8);
  }
}

export function drawGhostPlacement(
  ctx: CanvasRenderingContext2D,
  cells: HexCoord[],
  valid: boolean,
  hexRadius: number,
  now: number
): void {
  const pulse = 0.55 + 0.35 * Math.sin(now / 180);
  for (const c of cells) {
    const pt = axialToPixel(c.q, c.r, hexRadius);
    traceFlatHex(ctx, pt.x, pt.y, hexRadius - 1.2);
    ctx.fillStyle = valid
      ? `rgba(34, 197, 94, ${0.36 + pulse * 0.16})`
      : `rgba(239, 68, 68, ${0.4 + pulse * 0.16})`;
    ctx.fill();
    ctx.strokeStyle = valid ? "#4ade80" : "#f87171";
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
}

export function computeMapWorldBounds(
  mapId: ArkMapId,
  hexRadius: number
): { minX: number; maxX: number; minY: number; maxY: number; width: number; height: number } {
  const def = ARK_MAPS[mapId];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const halfH = (SQRT3 * 0.5) * hexRadius;
  for (const h of def.hexes) {
    const pt = axialToPixel(h.q, h.r, hexRadius);
    if (pt.x - hexRadius < minX) minX = pt.x - hexRadius;
    if (pt.x + hexRadius > maxX) maxX = pt.x + hexRadius;
    if (pt.y - halfH < minY) minY = pt.y - halfH;
    if (pt.y + halfH > maxY) maxY = pt.y + halfH;
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function getMapBonusLabel(bonus: HexBonusType): string {
  return BONUS_META[bonus]?.label ?? "";
}

export function getBuildingShortName(kind: ArkBuildingKind): string {
  return BUILDING_SPECS[kind].nameVi;
}

export function getHexSetKey(c: HexCoord): string {
  return hexKey(c);
}
