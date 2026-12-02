import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import {
  getRouteSlots,
  TTR_MAP_H,
  TTR_MAP_W,
  TTR_PLAYER_COLOR_HEX,
  type TtrCardColor,
  type TtrCityDef,
  type TtrPlayerColor,
  type TtrRouteColor,
  type TtrRouteDef,
} from "@/cartridges/ticket-to-ride";

export { TTR_MAP_H, TTR_MAP_W };

export const TTR_CARD_PALETTE: Record<
  TtrCardColor | "gray",
  {
    fill: string;
    dark: string;
    light: string;
    text: string;
  }
> = {
  pink: { fill: "#EC4899", dark: "#9D174D", light: "#FBCFE8", text: "#FFFFFF" },
  white: { fill: "#F8FAFC", dark: "#64748B", light: "#FFFFFF", text: "#0F172A" },
  blue: { fill: "#2563EB", dark: "#1E3A8A", light: "#BFDBFE", text: "#FFFFFF" },
  yellow: { fill: "#FACC15", dark: "#A16207", light: "#FEF9C3", text: "#1E293B" },
  orange: { fill: "#F97316", dark: "#9A3412", light: "#FFEDD5", text: "#FFFFFF" },
  black: { fill: "#1E293B", dark: "#020617", light: "#64748B", text: "#F8FAFC" },
  red: { fill: "#DC2626", dark: "#7F1D1D", light: "#FECACA", text: "#FFFFFF" },
  green: { fill: "#16A34A", dark: "#14532D", light: "#BBF7D0", text: "#FFFFFF" },
  wild: { fill: "#7C3AED", dark: "#1E1B4B", light: "#FEF08A", text: "#FFFFFF" },
  gray: { fill: "#94A3B8", dark: "#475569", light: "#E2E8F0", text: "#0F172A" },
};

/** Exact card column order in /sprites/ttr-cards.webp (2250x161 = 9 x 250x161) */
const CARD_SPRITE_COL: Record<TtrCardColor, number> = {
  wild: 0,
  pink: 1,
  white: 2,
  blue: 3,
  yellow: 4,
  orange: 5,
  black: 6,
  red: 7,
  green: 8,
};

/** Exact icon column order in /sprites/ttr-train-icons.webp (460x92 = 5 x 92x92) */
const PLAYER_ICON_COL: Record<TtrPlayerColor, number> = {
  red: 0,
  blue: 1,
  green: 2,
  yellow: 3,
  black: 4,
};

interface TtrSpritePack {
  map: HTMLImageElement | null;
  cards: HTMLImageElement | null;
  deckTrain: HTMLImageElement | null;
  deckTicket: HTMLImageElement | null;
  cityBeacons: HTMLImageElement | null;
  trainIcons: HTMLImageElement | null;
  wagons: Record<TtrPlayerColor, HTMLImageElement | null>;
}

const spritePack: TtrSpritePack = {
  map: null,
  cards: null,
  deckTrain: null,
  deckTicket: null,
  cityBeacons: null,
  trainIcons: null,
  wagons: {
    red: null,
    blue: null,
    green: null,
    yellow: null,
    black: null,
  },
};

let spritesInitialized = false;

function loadImg(url: string, onReady: (img: HTMLImageElement) => void) {
  if (typeof window === "undefined") return;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => onReady(img);
  img.src = url;
}

export function ensureTtrSpritesLoaded(): TtrSpritePack {
  if (!spritesInitialized && typeof window !== "undefined") {
    spritesInitialized = true;
    loadImg("/sprites/ttr-map.webp", (img) => {
      spritePack.map = img;
    });
    loadImg("/sprites/ttr-cards.webp", (img) => {
      spritePack.cards = img;
    });
    loadImg("/sprites/ttr-deck-train.webp", (img) => {
      spritePack.deckTrain = img;
    });
    loadImg("/sprites/ttr-deck-ticket.webp", (img) => {
      spritePack.deckTicket = img;
    });
    loadImg("/sprites/ttr-city-beacons.webp", (img) => {
      spritePack.cityBeacons = img;
    });
    loadImg("/sprites/ttr-train-icons.webp", (img) => {
      spritePack.trainIcons = img;
    });
    const colors: TtrPlayerColor[] = ["red", "blue", "green", "yellow", "black"];
    for (const c of colors) {
      loadImg(`/sprites/ttr-wagons-${c}.webp`, (img) => {
        spritePack.wagons[c] = img;
      });
    }
  }
  return spritePack;
}

function isImgReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

/**
 * Draws the illustrated North America railway board inside `(x, y, w, h)`.
 * Renders the crisp vintage USA map sprite with ornate brass border (and clean parchment fallback while loading).
 */
export function drawTtrMapBackdrop2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const sprites = ensureTtrSpritesLoaded();
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.clip();

  if (isImgReady(sprites.map)) {
    ctx.drawImage(sprites.map, x, y, w, h);
    // Subtle antique vignette around map edges
    const vig = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.5,
      Math.min(w, h) * 0.38,
      x + w * 0.5,
      y + h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(42, 24, 12, 0.22)");
    ctx.fillStyle = vig;
    ctx.fillRect(x, y, w, h);
  } else {
    // Graceful parchment fallback while map image streams in
    const sea = ctx.createLinearGradient(x, y, x, y + h);
    sea.addColorStop(0, "#B8D6DE");
    sea.addColorStop(1, "#8EB6C6");
    ctx.fillStyle = sea;
    ctx.fillRect(x, y, w, h);
  }

  ctx.restore();

  // Ornate brass & espresso frame border around board
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.strokeStyle = "#4A2B13";
  ctx.lineWidth = 4;
  ctx.stroke();

  drawRoundedRect(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 11.5);
  ctx.strokeStyle = "rgba(251, 191, 36, 0.72)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

export interface TtrRouteSegmentGeom {
  cx: number;
  cy: number;
  angle: number;
  segLen: number;
  segThick: number;
}

/**
 * Computes exact screen coordinates of every curved or straight railway car slot along `route`.
 * Calibrated directly to /sprites/ttr-map.webp (1000 x 645) for both rendering and hit-testing.
 */
export function computeRouteSegments(
  _fromCity: TtrCityDef,
  _toCity: TtrCityDef,
  route: TtrRouteDef,
  mapRect: { x: number; y: number; w: number; h: number }
): TtrRouteSegmentGeom[] {
  const sx = mapRect.w / TTR_MAP_W;
  const sy = mapRect.h / TTR_MAP_H;
  const scale = Math.min(sx, sy);

  const slots = getRouteSlots(route);
  const segThick = Math.max(6, Math.min(14, 10.5 * scale));

  return slots.map((slot) => ({
    cx: mapRect.x + slot.x * sx,
    cy: mapRect.y + slot.y * sy,
    angle: slot.angle,
    segLen: Math.max(8, slot.segLen * scale),
    segThick,
  }));
}

/**
 * Draws a single route's railway overlay:
 * - Unclaimed: transparent over the painted vintage map tracks, with golden pulse if claimable,
 *   radiant highlight when hovered/selected, or dark lock crosshatch if double-route blocked.
 * - Claimed: draws angle-matched 3D molded plastic train wagon sprites directly onto each slot!
 */
export function drawTtrRoute2D(
  ctx: CanvasRenderingContext2D,
  segments: TtrRouteSegmentGeom[],
  routeColor: TtrRouteColor,
  opts: {
    ownerColor?: TtrPlayerColor | null;
    claimable?: boolean;
    hovered?: boolean;
    selected?: boolean;
    blockedDouble?: boolean;
    pulse?: number;
    claimedVisibleCount?: number;
  } = {}
) {
  const sprites = ensureTtrSpritesLoaded();
  const mapReady = isImgReady(sprites.map);
  const pal = TTR_CARD_PALETTE[routeColor];
  const isClaimed = Boolean(opts.ownerColor);

  ctx.save();
  segments.forEach((seg, idx) => {
    const showAsClaimed =
      isClaimed &&
      (opts.claimedVisibleCount === undefined || idx < opts.claimedVisibleCount);

    const hw = seg.segLen / 2;
    const hh = seg.segThick / 2;

    if (showAsClaimed && opts.ownerColor) {
      const wagonSheet = sprites.wagons[opts.ownerColor];
      if (isImgReady(wagonSheet)) {
        // Pick exact 5-degree rotation cell from 6x6 spritesheet (120x120 cells)
        const deg = (((-seg.angle * 180) / Math.PI) % 180 + 180) % 180;
        const frame = Math.round(deg / 5) % 36;
        const col = frame % 6;
        const row = Math.floor(frame / 6);
        const cellW = wagonSheet.naturalWidth / 6;
        const cellH = wagonSheet.naturalHeight / 6;

        // Size calibrated so wagon fits crisply inside the painted track slot with subtle 3D relief
        const drawSize = seg.segLen * 1.44;
        ctx.save();
        ctx.shadowColor = "rgba(15, 23, 42, 0.48)";
        ctx.shadowBlur = Math.max(2, seg.segThick * 0.35);
        ctx.shadowOffsetX = 1.2;
        ctx.shadowOffsetY = 2.2;
        ctx.drawImage(
          wagonSheet,
          col * cellW,
          row * cellH,
          cellW,
          cellH,
          seg.cx - drawSize / 2,
          seg.cy - drawSize / 2 - seg.segThick * 0.14,
          drawSize,
          drawSize
        );
        ctx.restore();
      } else {
        // Clean vector fallback while wagon sprite loads
        ctx.save();
        ctx.translate(seg.cx, seg.cy);
        ctx.rotate(seg.angle);
        const carHex = TTR_PLAYER_COLOR_HEX[opts.ownerColor];
        ctx.fillStyle = "rgba(10, 15, 30, 0.42)";
        drawRoundedRect(ctx, -hw + 1, -hh + 2, seg.segLen, seg.segThick + 1.5, 3);
        ctx.fill();
        drawRoundedRect(ctx, -hw, -hh - 0.8, seg.segLen, seg.segThick + 1.6, 3);
        ctx.fillStyle = carHex;
        ctx.fill();
        ctx.strokeStyle = opts.ownerColor === "black" ? "#E2E8F0" : "#0F172A";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // Unclaimed slot
    ctx.save();
    ctx.translate(seg.cx, seg.cy);
    ctx.rotate(seg.angle);

    if (opts.blockedDouble) {
      // Dimmed locked overlay for blocked parallel twin track in 2-3P games
      drawRoundedRect(ctx, -hw, -hh, seg.segLen, seg.segThick, 2.5);
      ctx.fillStyle = "rgba(15, 23, 42, 0.52)";
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (opts.selected || opts.hovered) {
      ctx.save();
      ctx.shadowColor = "#FACC15";
      ctx.shadowBlur = 12;
      drawRoundedRect(
        ctx,
        -hw - 1.6,
        -hh - 1.6,
        seg.segLen + 3.2,
        seg.segThick + 3.2,
        3.5
      );
      ctx.fillStyle = "rgba(254, 240, 138, 0.34)";
      ctx.fill();
      ctx.strokeStyle = "#FEF08A";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    } else if (opts.claimable) {
      const glowA = 0.48 + (opts.pulse ?? 0) * 0.44;
      drawRoundedRect(
        ctx,
        -hw - 1.1,
        -hh - 1.1,
        seg.segLen + 2.2,
        seg.segThick + 2.2,
        3
      );
      ctx.fillStyle = `rgba(254, 240, 138, ${(0.12 + (opts.pulse ?? 0) * 0.14).toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(250, 204, 21, ${glowA.toFixed(2)})`;
      ctx.lineWidth = 1.9;
      ctx.stroke();
    } else if (!mapReady) {
      // Fallback track fill only if map sprite hasn't loaded yet
      drawRoundedRect(ctx, -hw, -hh, seg.segLen, seg.segThick, 2.5);
      ctx.fillStyle = pal.fill;
      ctx.fill();
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.restore();
  });
  ctx.restore();
}

/**
 * Draws a glowing faceted city beacon jewel on highlighted ticket cities
 * (and graceful fallback city labels only while ttr-map.webp is loading).
 */
export function drawTtrCityNode2D(
  ctx: CanvasRenderingContext2D,
  city: TtrCityDef,
  mapRect: { x: number; y: number; w: number; h: number },
  opts: {
    highlighted?: boolean;
    completed?: boolean;
    compact?: boolean;
    pulse?: number;
  } = {}
) {
  const sprites = ensureTtrSpritesLoaded();
  const mapReady = isImgReady(sprites.map);

  const sx = mapRect.w / TTR_MAP_W;
  const sy = mapRect.h / TTR_MAP_H;
  const scale = Math.min(sx, sy);
  const cx = mapRect.x + city.x * sx;
  const cy = mapRect.y + city.y * sy;

  // When the painted map is visible and this city isn't highlighted, let the vintage map artwork shine!
  if (mapReady && !opts.highlighted) {
    return;
  }

  ctx.save();
  if (opts.highlighted) {
    const pulse = opts.pulse ?? 0;
    if (isImgReady(sprites.cityBeacons)) {
      // cityBeacons has 6 square cells (91x91): 0=blue, 1=blue-burst, 2=green, 3=green-burst, 4=red, 5=red-burst
      const cell = sprites.cityBeacons.naturalHeight;
      const slotIdx = opts.completed ? 3 : 5;
      const beaconSize = Math.max(26, Math.min(54, (36 + pulse * 8) * scale));
      ctx.save();
      ctx.shadowColor = opts.completed ? "#10B981" : "#F59E0B";
      ctx.shadowBlur = 14;
      ctx.drawImage(
        sprites.cityBeacons,
        slotIdx * cell,
        0,
        cell,
        cell,
        cx - beaconSize / 2,
        cy - beaconSize / 2,
        beaconSize,
        beaconSize
      );
      ctx.restore();
    } else {
      const r = Math.max(5.5, 7 * scale);
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5 + pulse * 5, 0, Math.PI * 2);
      ctx.fillStyle = opts.completed
        ? "rgba(16, 185, 129, 0.28)"
        : "rgba(250, 204, 21, 0.36)";
      ctx.fill();
      ctx.strokeStyle = opts.completed ? "#10B981" : "#F59E0B";
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // Crisp highlighted city pill banner so target cities pop unmistakably
    const { sans } = getCanvasFontFamilies();
    const fontSize = Math.max(9.5, Math.min(13, Math.round(11.5 * scale)));
    ctx.font = `900 ${fontSize}px ${sans}`;
    const labelW = ctx.measureText(city.name).width + 12;
    const labelH = fontSize + 7;
    const ly = cy - Math.max(18, 22 * scale);
    const lx = Math.max(
      mapRect.x + labelW / 2 + 4,
      Math.min(mapRect.x + mapRect.w - labelW / 2 - 4, cx)
    );
    drawRoundedRect(ctx, lx - labelW / 2, ly - labelH / 2, labelW, labelH, 6);
    ctx.fillStyle = opts.completed
      ? "rgba(6, 78, 59, 0.94)"
      : "rgba(120, 53, 15, 0.94)";
    ctx.fill();
    ctx.strokeStyle = opts.completed ? "#34D399" : "#FDE047";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#FFFBEB";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(city.name, lx, ly + 0.5);
  } else {
    // Fallback dot + name while ttr-map.webp is still loading
    const r = Math.max(4.5, 6 * scale);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFBEB";
    ctx.fill();
    ctx.strokeStyle = "#3E2723";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a crisp illustrated Train Car Card (8 colors + Rainbow Locomotive "wild", or blueprint deck back).
 */
export function drawTtrTrainCard2D(
  ctx: CanvasRenderingContext2D,
  color: TtrCardColor | "back",
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    hovered?: boolean;
    disabled?: boolean;
    badgeCount?: number;
  } = {}
) {
  const sprites = ensureTtrSpritesLoaded();
  const { sans } = getCanvasFontFamilies();
  ctx.save();
  if (opts.disabled) ctx.globalAlpha = 0.42;

  // Card drop shadow
  ctx.fillStyle = "rgba(10, 18, 36, 0.38)";
  drawRoundedRect(ctx, x + 1.5, y + 2.5, w, h, 7);
  ctx.fill();

  if (color === "back") {
    if (isImgReady(sprites.deckTrain)) {
      ctx.drawImage(sprites.deckTrain, x - 1, y - 1, w + 3, h + 3);
      if (opts.hovered) {
        drawRoundedRect(ctx, x, y, w, h, 7);
        ctx.strokeStyle = "#FDE047";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    } else {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, "#1E3A5F");
      grad.addColorStop(1, "#0F2038");
      drawRoundedRect(ctx, x, y, w, h, 7);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = opts.hovered ? "#FDE047" : "#D9A53E";
      ctx.lineWidth = opts.hovered ? 2.4 : 1.6;
      ctx.stroke();
    }

    // Compact bottom-center caption pill so players instantly know it's the blind draw pile
    const pillH = Math.max(12, Math.min(16, Math.round(h * 0.3)));
    const pillW = Math.min(w - 6, Math.max(40, w * 0.72));
    drawRoundedRect(ctx, x + (w - pillW) / 2, y + h - pillH - 2, pillW, pillH, 4);
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.fill();
    ctx.font = `900 ${Math.max(8, Math.round(pillH * 0.62))}px ${sans}`;
    ctx.fillStyle = "#FEF3C7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RÚT ÚP", x + w / 2, y + h - pillH / 2 - 1.5);
    ctx.restore();
    return;
  }

  if (isImgReady(sprites.cards)) {
    const colIdx = CARD_SPRITE_COL[color];
    const cellW = sprites.cards.naturalWidth / 9;
    const cellH = sprites.cards.naturalHeight;

    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 7);
    ctx.clip();
    ctx.drawImage(
      sprites.cards,
      colIdx * cellW + 1,
      1,
      cellW - 2,
      cellH - 2,
      x,
      y,
      w,
      h
    );
    ctx.restore();

    drawRoundedRect(ctx, x, y, w, h, 7);
    ctx.strokeStyle = opts.hovered ? "#FEF08A" : "rgba(15, 23, 42, 0.65)";
    ctx.lineWidth = opts.hovered ? 2.8 : 1.3;
    ctx.stroke();
  } else {
    // Graceful vector fallback while card atlas streams in
    const pal = TTR_CARD_PALETTE[color];
    drawRoundedRect(ctx, x, y, w, h, 7);
    ctx.fillStyle = color === "wild" ? "#7C3AED" : pal.fill;
    ctx.fill();
    ctx.strokeStyle = opts.hovered ? "#FEF08A" : "#1E1B4B";
    ctx.lineWidth = opts.hovered ? 2.6 : 1.6;
    ctx.stroke();
  }

  // Stack count badge (player's hand bar)
  if (opts.badgeCount !== undefined && opts.badgeCount > 0) {
    const br = Math.max(9.5, Math.min(12.5, w * 0.18));
    const bx = x + w - br * 0.65;
    const by = y + br * 0.65;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = "#0F172A";
    ctx.fill();
    ctx.strokeStyle = "#FDE047";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = `900 ${Math.max(9.5, Math.round(br * 0.96))}px ${sans}`;
    ctx.fillStyle = "#FEF08A";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(opts.badgeCount), bx, by + 0.5);
  }

  ctx.restore();
}

/**
 * Draws the vintage sepia perforated Destination Ticket Deck stack button.
 */
export function drawTtrTicketDeck2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    count: number;
    hovered?: boolean;
    disabled?: boolean;
  }
) {
  const sprites = ensureTtrSpritesLoaded();
  const { sans } = getCanvasFontFamilies();
  ctx.save();
  if (opts.disabled) ctx.globalAlpha = 0.45;

  if (isImgReady(sprites.deckTicket)) {
    ctx.drawImage(sprites.deckTicket, x - 1, y - 1, w + 3, h + 3);
    if (opts.hovered) {
      drawRoundedRect(ctx, x, y, w, h, 7);
      ctx.strokeStyle = "#FEF08A";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  } else {
    drawRoundedRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = opts.hovered ? "#92400E" : "#78350F";
    ctx.fill();
    ctx.strokeStyle = opts.hovered ? "#FEF08A" : "#D97706";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Crisp readable pill showing remaining destination tickets
  const pillH = Math.max(13, Math.min(17, Math.round(h * 0.34)));
  const pillW = Math.max(28, Math.min(w - 4, w * 0.88));
  drawRoundedRect(ctx, x + (w - pillW) / 2, y + h - pillH - 2, pillW, pillH, 4);
  ctx.fillStyle = "rgba(42, 20, 8, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const label = w < 66 ? `🎫 ${opts.count}` : `🎫 VÉ (${opts.count})`;
  ctx.font = `900 ${Math.max(8, Math.round(pillH * 0.62))}px ${sans}`;
  ctx.fillStyle = "#FEF3C7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h - pillH / 2 - 1.5);

  ctx.restore();
}

/**
 * Draws a 3D plastic molded player train icon from /sprites/ttr-train-icons.webp.
 */
export function drawTtrPlayerTrainIcon2D(
  ctx: CanvasRenderingContext2D,
  playerColor: TtrPlayerColor,
  x: number,
  y: number,
  size: number
) {
  const sprites = ensureTtrSpritesLoaded();
  if (isImgReady(sprites.trainIcons)) {
    const col = PLAYER_ICON_COL[playerColor];
    const cellW = sprites.trainIcons.naturalWidth / 5;
    const cellH = sprites.trainIcons.naturalHeight;
    ctx.drawImage(
      sprites.trainIcons,
      col * cellW,
      0,
      cellW,
      cellH,
      x,
      y,
      size,
      size
    );
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = TTR_PLAYER_COLOR_HEX[playerColor];
    ctx.fill();
    ctx.strokeStyle = "#FFFBEB";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
}
