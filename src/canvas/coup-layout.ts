import { computeRadialSeatPosition } from "@/canvas/engine";

export type CoupLayoutMode = "desktop" | "portrait" | "landscape";

export interface CoupRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CoupSeatSlotLayout {
  seatIndex: number;
  x: number;
  y: number;
  cardW: number;
  cardH: number;
  stationW: number;
  stationH: number;
  isViewerSeat: boolean;
}

export interface CoupCornerHandDockLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  cardW: number;
  cardH: number;
  pad: number;
  headerH: number;
}

export interface CoupTableLayout {
  mode: CoupLayoutMode;
  uiScale: number;
  banner: { x: number; y: number; w: number; h: number; fontSize: number } | null;
  centerX: number;
  centerY: number;
  tableRx: number;
  tableRy: number;
  timerR: number;
  deckOrigin: { x: number; y: number };
  treasuryOrigin: { x: number; y: number };
  cardW: number;
  cardH: number;
  coinR: number;
  plateH: number;
  bottomDockReserve: number;
  seats: CoupSeatSlotLayout[];
  cornerHandDock: CoupCornerHandDockLayout | null;
}

export interface CoupTableLayoutInput {
  width: number;
  height: number;
  seatCount: number;
  viewerIndex: number;
  hasBanner: boolean;
  isMatch: boolean;
  hasBottomDock?: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function detectCoupLayoutMode(
  width: number,
  height: number
): CoupLayoutMode {
  if (height <= 500 && width > height) return "landscape";
  if (width < 680) return "portrait";
  return "desktop";
}

export function computeCoupTableLayout(
  input: CoupTableLayoutInput
): CoupTableLayout {
  const width = Math.max(300, input.width);
  const height = Math.max(240, input.height);
  const seatCount = Math.max(1, input.seatCount);
  const mode = detectCoupLayoutMode(width, height);

  const bannerH = mode === "desktop" ? 32 : 25;
  const bannerY = mode === "landscape" ? 6 : 10;
  const bannerW = Math.min(width - 16, mode === "desktop" ? 580 : width - 16);
  const banner = input.hasBanner
    ? {
        x: (width - bannerW) / 2,
        y: bannerY,
        w: bannerW,
        h: bannerH,
        fontSize: mode === "desktop" ? 12 : 10.5,
      }
    : null;

  const topSafe = input.hasBanner ? bannerY + bannerH + 8 : 10;
  const bottomDockReserve = input.hasBottomDock
    ? mode === "desktop"
      ? 124
      : mode === "portrait"
        ? 250
        : 108
    : mode === "landscape"
      ? 8
      : 12;

  let uiScale: number;
  let cardW: number;
  let cardH: number;
  let coinR: number;
  let plateH: number;

  if (mode === "desktop") {
    uiScale = clamp(Math.min(width / 960, (height - bottomDockReserve) / 620), 0.68, 1.05);
    cardW = Math.round(62 * uiScale);
    cardH = Math.round(86 * uiScale);
    coinR = Math.max(8, Math.round(11 * uiScale));
    plateH = 20;
  } else if (mode === "portrait") {
    uiScale = clamp(Math.min(width / 440, (height - bottomDockReserve) / 480), 0.54, 0.84);
    cardW = Math.round(38 * uiScale);
    cardH = Math.round(54 * uiScale);
    coinR = Math.max(6.5, Math.round(8 * uiScale));
    plateH = 16;
  } else {
    const availH = Math.max(180, height - bottomDockReserve);
    uiScale = clamp(Math.min(width / 700, availH / 345), 0.46, 0.74);
    cardW = Math.round(36 * uiScale);
    cardH = Math.round(50 * uiScale);
    coinR = Math.max(6, Math.round(7.5 * uiScale));
    plateH = 15;
  }

  const viewerMult = mode === "desktop" ? 1 : 1.15;
  const vCardW = Math.round(cardW * viewerMult);
  const vCardH = Math.round(cardH * viewerMult);

  const seatHalfW =
    mode === "desktop"
      ? Math.max(cardW + Math.round(28 * uiScale), Math.round(58 * uiScale))
      : Math.max(cardW + Math.round(18 * uiScale), 46);
  const seatTopPad = Math.round(cardH / 2 + 12);
  const seatBotPad = Math.round(vCardH / 2 + plateH + 20);

  const bottomLimit = height - bottomDockReserve;
  const minCy = topSafe + seatTopPad;
  const maxCy = Math.max(minCy + 36, bottomLimit - 6 - seatBotPad);
  const centerX = width * 0.5;
  const centerY = (minCy + maxCy) * 0.5;

  const maxRx = Math.max(54, width * 0.5 - seatHalfW - 6);
  const maxRy = Math.max(32, (maxCy - minCy) * 0.5);
  const tableRx = clamp(width * (mode === "desktop" ? 0.37 : 0.38), 54, maxRx);
  const tableRy = clamp((bottomLimit - topSafe) * (mode === "desktop" ? 0.36 : 0.34), 32, maxRy);

  const viewerIdx =
    input.viewerIndex >= 0 && input.viewerIndex < seatCount
      ? input.viewerIndex
      : -1;

  // Place seats evenly on the ellipse, keeping the viewer pinned at the bottom (+PI/2)
  const seats: CoupSeatSlotLayout[] = Array.from(
    { length: seatCount },
    (_, i) => {
      const isViewerSeat = i === viewerIdx;
      const scW = isViewerSeat ? vCardW : cardW;
      const scH = isViewerSeat ? vCardH : cardH;
      const rel =
        viewerIdx >= 0 ? (i - viewerIdx + seatCount) % seatCount : i;
      const raw = computeRadialSeatPosition(
        rel,
        seatCount,
        centerX,
        centerY,
        tableRx,
        tableRy
      );
      // computeRadialSeatPosition starts at -PI/2; flip Y to start at +PI/2 when viewerIdx >= 0
      const targetY =
        viewerIdx >= 0 ? centerY + (centerY - raw.y) : raw.y;
      const sHalfW = Math.max(scW + Math.round(24 * uiScale), 56);
      const sTop = Math.round(scH / 2 + 10);
      const sBot = Math.round(scH / 2 + plateH + 18);
      const x = clamp(raw.x, sHalfW + 6, Math.max(sHalfW + 6, width - sHalfW - 6));
      const y = clamp(targetY, topSafe + sTop, Math.max(topSafe + sTop, bottomLimit - 6 - sBot));
      const stationW = scW * 2 + Math.round(44 * uiScale);
      const stationH = scH + plateH + Math.round(18 * uiScale);
      return {
        seatIndex: i,
        x,
        y,
        cardW: scW,
        cardH: scH,
        stationW,
        stationH,
        isViewerSeat,
      };
    }
  );

  const timerR = clamp(
    Math.round(Math.min(tableRx, tableRy) * (mode === "desktop" ? 0.34 : 0.27)),
    20,
    40
  );
  const deckOffset = Math.min(
    Math.round(tableRx * (mode === "desktop" ? 0.52 : 0.4)),
    Math.round(86 * uiScale)
  );
  const deckOrigin = { x: centerX - deckOffset, y: centerY };
  const treasuryOrigin = { x: centerX + deckOffset, y: centerY };

  let cornerHandDock: CoupCornerHandDockLayout | null = null;
  if (input.isMatch && viewerIdx >= 0 && mode === "desktop" && width >= 1160 && height >= 560) {
    const dockCardW = width >= 1280 ? 78 : 66;
    const dockCardH = Math.round(dockCardW * 1.4);
    const dockPad = 9;
    const dockHeaderH = 24;
    const dockW = dockCardW * 2 + dockPad * 3;
    const dockH = dockCardH + dockHeaderH + dockPad;
    cornerHandDock = {
      x: 12,
      y: height - dockH - 12,
      w: dockW,
      h: dockH,
      cardW: dockCardW,
      cardH: dockCardH,
      pad: dockPad,
      headerH: dockHeaderH,
    };
  }

  return {
    mode,
    uiScale,
    banner,
    centerX,
    centerY,
    tableRx,
    tableRy,
    timerR,
    deckOrigin,
    treasuryOrigin,
    cardW,
    cardH,
    coinR,
    plateH,
    bottomDockReserve,
    seats,
    cornerHandDock,
  };
}

export function computeCoupLoseModal(
  width: number,
  height: number
): {
  modal: CoupRect;
  titleY: number;
  subY: number;
  cards: [CoupRect, CoupRect];
  labelY: number;
  fontSize: number;
} {
  const modalW = Math.min(width - 14, 380);
  const modalH = Math.min(height - 14, 286);
  const mx = (width - modalW) / 2;
  const my = (height - modalH) / 2;
  const compact = modalH < 250 || width < 400;

  const headerH = compact ? 48 : 64;
  const footerH = compact ? 24 : 34;
  const availCardH = Math.max(58, modalH - headerH - footerH - 8);
  const bigW = Math.min(104, Math.floor((modalW - 44) / 2), Math.floor(availCardH / 1.38));
  const bigH = Math.round(bigW * 1.38);
  const gap = Math.min(28, Math.max(10, modalW - bigW * 2 - 24));
  const startX = width / 2 - (bigW * 2 + gap) / 2;
  const cardY = my + headerH + Math.max(0, (availCardH - bigH) / 2);

  return {
    modal: { x: mx, y: my, w: modalW, h: modalH },
    titleY: my + (compact ? 18 : 25),
    subY: my + (compact ? 34 : 44),
    cards: [
      { x: startX, y: cardY, w: bigW, h: bigH },
      { x: startX + bigW + gap, y: cardY, w: bigW, h: bigH },
    ],
    labelY: cardY + bigH + (compact ? 13 : 18),
    fontSize: compact ? 11 : 12.5,
  };
}

export function computeCoupExchangeModal(
  width: number,
  height: number,
  poolSize: number
): {
  modal: CoupRect;
  titleY: number;
  subY: number;
  cards: CoupRect[];
  badgeH: number;
  confirmBtn: CoupRect;
  fontSize: number;
} {
  const n = Math.max(1, poolSize);
  const modalW = Math.min(width - 14, 510);
  const modalH = Math.min(height - 14, 336);
  const mx = (width - modalW) / 2;
  const my = (height - modalH) / 2;
  const compact = modalH < 280 || width < 420;

  const headerH = compact ? 52 : 70;
  const btnH = compact ? 32 : 38;
  const badgeH = compact ? 18 : 21;
  const footerReserve = btnH + badgeH + (compact ? 22 : 30);
  const availCardH = Math.max(54, modalH - headerH - footerReserve);
  const gap = width < 440 ? 7 : 14;
  const maxWByWidth = Math.floor((modalW - 22 - (n - 1) * gap) / n);
  const maxWByHeight = Math.floor(availCardH / 1.4);
  const cW = Math.max(38, Math.min(92, maxWByWidth, maxWByHeight));
  const cH = Math.round(cW * 1.4);

  const totalRowW = n * cW + (n - 1) * gap;
  const startX = width / 2 - totalRowW / 2;
  const baseCardY = my + headerH + Math.max(0, (availCardH - cH) * 0.45);

  const cards: CoupRect[] = [];
  for (let i = 0; i < n; i++) {
    cards.push({ x: startX + i * (cW + gap), y: baseCardY, w: cW, h: cH });
  }

  const btnW = Math.min(modalW - 24, 236);
  const btnX = width / 2 - btnW / 2;
  const btnY = my + modalH - btnH - (compact ? 10 : 14);

  return {
    modal: { x: mx, y: my, w: modalW, h: modalH },
    titleY: my + (compact ? 18 : 24),
    subY: my + (compact ? 35 : 43),
    cards,
    badgeH,
    confirmBtn: { x: btnX, y: btnY, w: btnW, h: btnH },
    fontSize: compact ? 11 : 12.5,
  };
}
