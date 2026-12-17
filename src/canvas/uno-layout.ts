import type { UnoCard, UnoColor } from "@/cartridges/uno";

export type UnoViewportMode = "desktop" | "portrait" | "landscape";

export interface UnoRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface UnoOppSeatRect extends UnoRect {
  row: number;
}

export interface UnoTableLayout {
  mode: UnoViewportMode;
  isCompact: boolean;
  isLandscape: boolean;
  isPortrait: boolean;
  oppRects: UnoOppSeatRect[];
  oppAreaBottom: number;
  dockY: number;
  dockH: number;
  dockHeaderH: number;
  tableTop: number;
  tableBot: number;
  tableH: number;
  centerX: number;
  centerY: number;
  matRx: number;
  matRy: number;
  pileW: number;
  pileH: number;
  pileGap: number;
  drawPile: UnoRect;
  discardPile: UnoRect;
  medR: number;
  showBanner: boolean;
  bannerY: number;
}

export interface UnoHandLayout {
  cardW: number;
  cardH: number;
  stepX: number;
  startX: number;
  baseY: number;
  maxScroll: number;
  scrollOffset: number;
  canScrollLeft: boolean;
  canScrollRight: boolean;
  clipX: number;
  clipW: number;
}

export const UNO_COLOR_ORDER: Record<string, number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  pink: 4,
  teal: 5,
  orange: 6,
  purple: 7,
  wild: 8,
};

export const UNO_VALUE_ORDER: Record<string, number> = {
  "0": 0,
  "1": 1,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  draw1: 10,
  skip: 11,
  skip_everyone: 12,
  reverse: 13,
  draw2: 14,
  draw5: 15,
  flip: 16,
  wild: 17,
  wild_draw2: 18,
  wild_draw4: 19,
  wild_draw_color: 20,
};

export function getUnoViewportMode(w: number, h: number): UnoViewportMode {
  if (h <= 500 && w > h) return "landscape";
  if (w < 640 && h >= w) return "portrait";
  return "desktop";
}

export function sortUnoHand(
  hand: readonly UnoCard[],
  enabled: boolean
): UnoCard[] {
  if (!enabled) return [...hand];
  return [...hand].sort((a, b) => {
    const cd =
      (UNO_COLOR_ORDER[a.color] ?? 9) - (UNO_COLOR_ORDER[b.color] ?? 9);
    if (cd !== 0) return cd;
    return (UNO_VALUE_ORDER[a.value] ?? 99) - (UNO_VALUE_ORDER[b.value] ?? 99);
  });
}

export function countUnoHandColors(
  hand: readonly UnoCard[],
  colors: readonly UnoColor[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const col of colors) counts[col] = 0;
  for (const card of hand) {
    if (card.color !== "wild" && counts[card.color] !== undefined) {
      counts[card.color] += 1;
    }
  }
  return counts;
}

export function computeUnoTableLayout(
  width: number,
  height: number,
  opponentCount: number
): UnoTableLayout {
  const mode = getUnoViewportMode(width, height);
  const isLandscape = mode === "landscape";
  const isPortrait = mode === "portrait";
  const isCompact = isLandscape || isPortrait;

  const sideMargin = isLandscape ? 6 : isPortrait ? 8 : 10;
  const oppTop = isLandscape ? 4 : isPortrait ? 6 : 8;
  const oppGap = isLandscape ? 4 : isPortrait ? 5 : 10;
  const oppRowGap = isLandscape ? 4 : isPortrait ? 5 : 6;

  // Determine how many rows of opponents so even 10-player tables fit cleanly without clipping
  const maxPerRow = isLandscape ? 5 : isPortrait ? 3 : 5;
  const oppRows =
    opponentCount <= 0 ? 0 : opponentCount > maxPerRow ? 2 : 1;
  const oppH = isLandscape
    ? oppRows === 2
      ? 32
      : 42
    : isPortrait
      ? oppRows === 2
        ? 46
        : 60
      : oppRows === 2
        ? 58
        : 82;

  const oppRects: UnoOppSeatRect[] = [];
  if (opponentCount > 0) {
    const firstRowCount =
      oppRows === 2 ? Math.ceil(opponentCount / 2) : opponentCount;
    const secondRowCount = oppRows === 2 ? opponentCount - firstRowCount : 0;
    const rowCounts =
      secondRowCount > 0 ? [firstRowCount, secondRowCount] : [firstRowCount];
    const maxOppW = isLandscape ? 168 : isPortrait ? 148 : 184;

    let cursor = 0;
    rowCounts.forEach((cnt, rIdx) => {
      const cols = Math.max(1, cnt);
      const availRowW = Math.max(
        cols * 44,
        width - sideMargin * 2 - (cols - 1) * oppGap
      );
      const oppW = Math.min(maxOppW, Math.floor(availRowW / cols));
      const totalRowW = cols * oppW + (cols - 1) * oppGap;
      const startX = Math.round((width - totalRowW) / 2);
      const sy = oppTop + rIdx * (oppH + oppRowGap);

      for (let i = 0; i < cnt && cursor < opponentCount; i++) {
        oppRects.push({
          x: startX + i * (oppW + oppGap),
          y: sy,
          w: oppW,
          h: oppH,
          row: rIdx,
        });
        cursor++;
      }
    });
  }

  const oppAreaBottom =
    oppRows === 0
      ? oppTop
      : oppTop + oppRows * oppH + (oppRows - 1) * oppRowGap;

  // Hand dock sizing per viewport mode
  const dockH = isLandscape
    ? Math.max(92, Math.min(122, Math.round(height * 0.34)))
    : isPortrait
      ? Math.max(146, Math.min(180, Math.round(height * 0.26)))
      : Math.max(170, Math.min(214, Math.round(height * 0.29)));
  const dockHeaderH = isLandscape ? 22 : isPortrait ? 28 : 30;
  const dockY = height - dockH;

  // Center table bounds strictly between opponent area and hand dock
  const arenaPad = isLandscape ? 4 : 8;
  const tableTop = oppAreaBottom + arenaPad;
  const tableBot = dockY - arenaPad;
  const tableH = Math.max(82, tableBot - tableTop);
  const centerX = width * 0.5;

  // Reserve room for pile count pill underneath Draw/Discard piles
  const labelReserve = isLandscape ? 20 : 24;
  const availForPileH = Math.max(52, tableH - 4 - labelReserve);
  const desiredMaxPileH = isLandscape ? 92 : isPortrait ? 132 : 166;
  const maxPileWByWidth = isLandscape
    ? width * 0.14
    : isPortrait
      ? width * 0.22
      : width * 0.14;
  const pileH = Math.max(
    48,
    Math.min(
      desiredMaxPileH,
      availForPileH,
      Math.round(maxPileWByWidth * 1.54)
    )
  );
  const pileW = Math.round(pileH / 1.54);

  const medR = isLandscape
    ? Math.max(15, Math.min(20, Math.round(pileH * 0.24)))
    : isPortrait
      ? Math.max(19, Math.min(23, Math.round(pileH * 0.2)))
      : Math.max(24, Math.min(28, Math.round(pileH * 0.19)));
  const pileGap = isLandscape
    ? Math.max(medR * 2 + 20, 56)
    : isPortrait
      ? Math.max(medR * 2 + 22, 64)
      : Math.max(medR * 2 + 40, 96);

  const drawY = Math.round(tableTop + 2 + (availForPileH - pileH) / 2);
  const centerY = drawY + pileH * 0.5;
  const drawX = Math.round(centerX - pileGap / 2 - pileW);
  const discardX = Math.round(centerX + pileGap / 2);

  const matRx = Math.min(
    width * 0.45,
    Math.max(pileW + pileGap * 0.5 + 34, isLandscape ? 260 : 420)
  );
  const matRy = Math.max(pileH * 0.5 + 8, Math.min(tableH * 0.47, 175));

  const headroom = drawY - oppAreaBottom;
  const showBanner = headroom >= (isCompact ? 28 : 34);
  const bannerY = Math.round(oppAreaBottom + headroom * 0.5);

  return {
    mode,
    isCompact,
    isLandscape,
    isPortrait,
    oppRects,
    oppAreaBottom,
    dockY,
    dockH,
    dockHeaderH,
    tableTop,
    tableBot,
    tableH,
    centerX,
    centerY,
    matRx,
    matRy,
    pileW,
    pileH,
    pileGap,
    drawPile: { x: drawX, y: drawY, w: pileW, h: pileH },
    discardPile: { x: discardX, y: drawY, w: pileW, h: pileH },
    medR,
    showBanner,
    bannerY,
  };
}

export function computeUnoHandLayout(params: {
  width: number;
  dockY: number;
  dockH: number;
  dockHeaderH: number;
  cardCount: number;
  isLandscape: boolean;
  isCompact: boolean;
  scrollOffset: number;
}): UnoHandLayout {
  const {
    width,
    dockY,
    dockH,
    dockHeaderH,
    cardCount,
    isLandscape,
    isCompact,
    scrollOffset,
  } = params;

  const availH = Math.max(58, dockH - dockHeaderH - 10);
  const cardH = Math.max(
    isLandscape ? 60 : 76,
    Math.min(isLandscape ? 88 : 138, availH - 6)
  );
  const cardW = Math.round(cardH / 1.54);
  const sidePad = isCompact ? 12 : 18;
  const availW = Math.max(cardW, width - sidePad * 2);
  const minStep = isLandscape ? 24 : isCompact ? 24 : 28;

  const baseY =
    dockY +
    dockHeaderH +
    4 +
    Math.max(0, Math.round((availH - cardH) / 2));

  if (cardCount <= 1) {
    const startX = Math.round((width - cardW) / 2);
    return {
      cardW,
      cardH,
      stepX: 0,
      startX,
      baseY,
      maxScroll: 0,
      scrollOffset: 0,
      canScrollLeft: false,
      canScrollRight: false,
      clipX: sidePad,
      clipW: availW,
    };
  }

  const naturalStep = (availW - cardW) / (cardCount - 1);
  if (naturalStep >= minStep) {
    const stepX = Math.min(cardW + 8, naturalStep);
    const rowW = cardW + (cardCount - 1) * stepX;
    const startX = Math.round((width - rowW) / 2);
    return {
      cardW,
      cardH,
      stepX,
      startX,
      baseY,
      maxScroll: 0,
      scrollOffset: 0,
      canScrollLeft: false,
      canScrollRight: false,
      clipX: sidePad,
      clipW: availW,
    };
  }

  // Hand exceeds readable minimum spacing -> enable smooth horizontal scrolling
  const stepX = minStep;
  const contentW = cardW + (cardCount - 1) * stepX;
  const scrollBtnSpace = 26;
  const clipX = sidePad + scrollBtnSpace;
  const clipW = Math.max(cardW, width - clipX * 2);
  const maxScroll = Math.max(0, contentW - clipW);
  const clampedScroll = Math.max(0, Math.min(maxScroll, scrollOffset));
  const startX = Math.round(clipX - clampedScroll);

  return {
    cardW,
    cardH,
    stepX,
    startX,
    baseY,
    maxScroll,
    scrollOffset: clampedScroll,
    canScrollLeft: clampedScroll > 2,
    canScrollRight: clampedScroll < maxScroll - 2,
    clipX,
    clipW,
  };
}
