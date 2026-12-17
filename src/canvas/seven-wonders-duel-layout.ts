import {
  ALL_CARDS_BY_ID,
  ALL_WONDERS_BY_ID,
  countDistinctScience,
  getFixedBrownGreyProduction,
  getPlayerChainSymbols,
  getPlayerScienceCounts,
  quoteCardBuild,
  quoteDivinityActivation,
  quoteWonderBuild,
  type CardColor,
  type ChainSymbol,
  type ResourceType,
  type ScienceSymbol,
  type SwdCostQuote,
  type SwdDivinityQuote,
  type SwdPlayerState,
  type SwdPlayerView,
  type SwdScoreBreakdown,
} from "@/cartridges/seven-wonders-duel";

export type SwdLayoutMode = "desktop" | "portrait" | "landscape";

export interface SwdRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SwdProgressRowSpec {
  x: number;
  y: number;
  r: number;
  step: number;
}

export interface SwdTableLayout {
  mode: SwdLayoutMode;
  pad: number;
  compactHud: boolean;
  viewerHud: SwdRect;
  opponentHud: SwdRect;
  board: SwdRect;
  boardDraw: SwdRect;
  pantheonBar: SwdRect | null;
  statusY: number;
  statusCenterX: number;
  statusMaxW: number;
  statusFontSize: number;
  viewerWondersHeader: { x: number; y: number } | null;
  opponentWondersHeader: { x: number; y: number } | null;
  viewerWonders: SwdRect[];
  opponentWonders: SwdRect[];
  viewerProgressRow: SwdProgressRowSpec | null;
  opponentProgressRow: SwdProgressRowSpec | null;
  stage: SwdRect;
  cardW: number;
  cardH: number;
  colStepX: number;
  rowStepY: number;
  originX: number;
  originY: number;
}

export interface SwdTableLayoutInput {
  width: number;
  height: number;
  age: 1 | 2 | 3;
  maxRow: number;
  hasPantheon: boolean;
  hasSelection: boolean;
  viewerWonderCount: number;
  oppWonderCount: number;
}

export interface SwdRenderCache {
  viewRef: SwdPlayerView;
  viewerIsSeat0: boolean;
  viewerPlayer: SwdPlayerState;
  opponentPlayer: SwdPlayerState;
  viewerScore: SwdScoreBreakdown;
  oppScore: SwdScoreBreakdown;
  viewerChains: Set<ChainSymbol>;
  viewerSci: Record<ScienceSymbol, number>;
  oppSci: Record<ScienceSymbol, number>;
  viewerDistinctSci: number;
  oppDistinctSci: number;
  viewerProd: Record<ResourceType, number>;
  oppProd: Record<ResourceType, number>;
  viewerColorCounts: Record<CardColor, number>;
  oppColorCounts: Record<CardColor, number>;
  sortedSlots: SwdPlayerView["pyramid"];
  cardQuotes: Map<number, SwdCostQuote>;
  wonderQuotes: Map<string, SwdCostQuote>;
  pantheonQuotes: Map<number, SwdDivinityQuote>;
}

const CITY_COLORS: readonly CardColor[] = [
  "brown",
  "grey",
  "blue",
  "green",
  "yellow",
  "red",
  "purple",
];

const SWD_BOARD_ASPECT = 949 / 268;
const SWD_CARD_ASPECT = 222 / 144;
const SWD_WONDER_ASPECT = 208 / 320;

export function detectSwdLayoutMode(
  width: number,
  height: number
): SwdLayoutMode {
  if (height <= 500 && width > height) return "landscape";
  if (width < 880) return "portrait";
  return "desktop";
}

function fitBoardAspect(box: SwdRect): SwdRect {
  let drawW = box.w;
  let drawH = drawW / SWD_BOARD_ASPECT;
  if (drawH > box.h) {
    drawH = box.h;
    drawW = drawH * SWD_BOARD_ASPECT;
  }
  return {
    x: box.x + (box.w - drawW) / 2,
    y: box.y + (box.h - drawH) / 2,
    w: drawW,
    h: drawH,
  };
}

function fitPyramid(
  stage: SwdRect,
  age: 1 | 2 | 3,
  maxRow: number,
  minCardW: number,
  maxCardW: number
) {
  const safeMaxRow = Math.max(1, maxRow);
  const maxCols = age === 3 ? 4 : 6;
  const overlapFactor = age === 3 ? 0.44 : 0.48;
  const cardWByWidth = Math.max(20, (stage.w - 12) / (maxCols * 1.1));
  const cardHByHeight =
    Math.max(28, stage.h - 8) / (1 + safeMaxRow * overlapFactor);
  const maxAllowedW = Math.min(maxCardW, cardWByWidth, cardHByHeight / SWD_CARD_ASPECT);
  const cardW = Math.max(Math.min(minCardW, maxAllowedW), maxAllowedW);
  const cardH = cardW * SWD_CARD_ASPECT;
  const colStepX = cardW * 1.09;
  const rowStepY = cardH * overlapFactor;
  const totalPyramidH = cardH + maxRow * rowStepY;
  const originX = stage.x + stage.w / 2;
  const originY = stage.y + Math.max(2, (stage.h - totalPyramidH) / 2);

  return { cardW, cardH, colStepX, rowStepY, originX, originY };
}

export function computeSwdTableLayout(
  input: SwdTableLayoutInput
): SwdTableLayout {
  const width = Math.max(300, input.width);
  const height = Math.max(260, input.height);
  const mode = detectSwdLayoutMode(width, height);

  if (mode === "desktop") {
    const pad = 10;
    const sideColW = Math.min(208, Math.max(166, Math.round(width * 0.175)));
    const topH = Math.min(118, Math.max(94, Math.round(height * 0.175)));

    const viewerHud: SwdRect = { x: pad, y: pad, w: sideColW, h: topH };
    const opponentHud: SwdRect = {
      x: width - pad - sideColW,
      y: pad,
      w: sideColW,
      h: topH,
    };
    const board: SwdRect = {
      x: pad + sideColW + 12,
      y: pad,
      w: Math.max(160, width - (pad + sideColW + 12) * 2),
      h: topH,
    };
    const boardDraw = fitBoardAspect(board);

    const wondersTopY = pad + topH + 18;
    const wondersAvailH = Math.max(160, height - wondersTopY - 52);
    const maxWonders = Math.max(4, input.viewerWonderCount, input.oppWonderCount);
    const wGap = 7;
    const wCardH = Math.min(
      Math.round(sideColW * SWD_WONDER_ASPECT),
      Math.max(44, (wondersAvailH - 36 - wGap * (maxWonders - 1)) / maxWonders)
    );

    const viewerWonders: SwdRect[] = [];
    for (let i = 0; i < input.viewerWonderCount; i++) {
      viewerWonders.push({
        x: pad,
        y: wondersTopY + 4 + i * (wCardH + wGap),
        w: sideColW,
        h: wCardH,
      });
    }

    const rightX = width - pad - sideColW;
    const opponentWonders: SwdRect[] = [];
    for (let i = 0; i < input.oppWonderCount; i++) {
      opponentWonders.push({
        x: rightX,
        y: wondersTopY + 4 + i * (wCardH + wGap),
        w: sideColW,
        h: wCardH,
      });
    }

    const pty = wondersTopY + 18 + Math.max(4, input.viewerWonderCount) * (wCardH + wGap);
    const oppPty = wondersTopY + 18 + Math.max(4, input.oppWonderCount) * (wCardH + wGap);
    const viewerProgressRow: SwdProgressRowSpec = {
      x: pad + 18,
      y: Math.min(height - 22, pty),
      r: 14,
      step: 32,
    };
    const opponentProgressRow: SwdProgressRowSpec = {
      x: rightX + 18,
      y: Math.min(height - 22, oppPty),
      r: 14,
      step: 32,
    };

    const stageX = pad + sideColW + 14;
    const stageW = Math.max(200, width - (pad + sideColW + 14) * 2);
    const pantheonH = input.hasPantheon
      ? Math.min(78, Math.max(58, Math.round(height * 0.11)))
      : 0;
    const pantheonBar: SwdRect | null = input.hasPantheon
      ? {
          x: stageX + Math.max(0, (stageW - 520) / 2),
          y: pad + topH + 6,
          w: Math.min(520, stageW),
          h: pantheonH,
        }
      : null;

    const statusY = pantheonBar
      ? pantheonBar.y + pantheonBar.h + 11
      : pad + topH + 14;
    const stageTopY = statusY + 11;
    const bottomReserve = input.hasSelection ? 94 : 36;
    const stage: SwdRect = {
      x: stageX,
      y: stageTopY,
      w: stageW,
      h: Math.max(120, height - stageTopY - bottomReserve),
    };
    const pyr = fitPyramid(stage, input.age, input.maxRow, 46, 104);

    return {
      mode,
      pad,
      compactHud: false,
      viewerHud,
      opponentHud,
      board,
      boardDraw,
      pantheonBar,
      statusY,
      statusCenterX: stageX + stageW / 2,
      statusMaxW: stageW - 12,
      statusFontSize: 11,
      viewerWondersHeader: { x: pad + 2, y: wondersTopY - 4 },
      opponentWondersHeader: { x: rightX + 2, y: wondersTopY - 4 },
      viewerWonders,
      opponentWonders,
      viewerProgressRow,
      opponentProgressRow,
      stage,
      ...pyr,
    };
  }

  if (mode === "landscape") {
    const pad = 6;
    const gap = 6;
    const sideColW = Math.min(182, Math.max(130, Math.round(width * 0.215)));
    const hudH = Math.min(54, Math.max(46, Math.round(height * 0.142)));

    const viewerHud: SwdRect = { x: pad, y: pad, w: sideColW, h: hudH };
    const rightX = width - pad - sideColW;
    const opponentHud: SwdRect = { x: rightX, y: pad, w: sideColW, h: hudH };

    const centerX = pad + sideColW + gap;
    const centerW = Math.max(200, width - (pad + sideColW + gap) * 2);
    const boardH = Math.min(58, Math.max(46, Math.round(height * 0.15)));
    const board: SwdRect = { x: centerX, y: pad, w: centerW, h: boardH };
    const boardDraw = fitBoardAspect(board);

    const wStartY = pad + hudH + 15;
    const wGridGap = 4;
    const cellW = (sideColW - wGridGap) / 2;
    const maxRows = Math.max(
      2,
      Math.ceil(Math.max(input.viewerWonderCount, input.oppWonderCount, 4) / 2)
    );
    const availColH = Math.max(70, height - wStartY - 30);
    const maxCellH = Math.floor(availColH / maxRows) - wGridGap;
    const cellH = Math.min(Math.round(cellW * SWD_WONDER_ASPECT), Math.max(28, maxCellH));

    const viewerWonders: SwdRect[] = [];
    for (let i = 0; i < input.viewerWonderCount; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      viewerWonders.push({
        x: pad + col * (cellW + wGridGap),
        y: wStartY + row * (cellH + wGridGap),
        w: cellW,
        h: cellH,
      });
    }

    const opponentWonders: SwdRect[] = [];
    for (let i = 0; i < input.oppWonderCount; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      opponentWonders.push({
        x: rightX + col * (cellW + wGridGap),
        y: wStartY + row * (cellH + wGridGap),
        w: cellW,
        h: cellH,
      });
    }

    const vRows = Math.max(1, Math.ceil(input.viewerWonderCount / 2));
    const oRows = Math.max(1, Math.ceil(input.oppWonderCount / 2));
    const viewerProgressRow: SwdProgressRowSpec = {
      x: pad + 12,
      y: Math.min(height - 14, wStartY + vRows * (cellH + wGridGap) + 12),
      r: 10,
      step: 23,
    };
    const opponentProgressRow: SwdProgressRowSpec = {
      x: rightX + 12,
      y: Math.min(height - 14, wStartY + oRows * (cellH + wGridGap) + 12),
      r: 10,
      step: 23,
    };

    const pantheonH = input.hasPantheon
      ? Math.min(44, Math.max(34, Math.round(height * 0.105)))
      : 0;
    const pantheonBar: SwdRect | null = input.hasPantheon
      ? {
          x: centerX + Math.max(0, (centerW - 360) / 2),
          y: pad + boardH + 4,
          w: Math.min(360, centerW),
          h: pantheonH,
        }
      : null;

    const statusY = pantheonBar
      ? pantheonBar.y + pantheonBar.h + 8
      : pad + boardH + 9;
    const stageTopY = statusY + 8;
    const bottomReserve = input.hasSelection ? 56 : 6;
    const stage: SwdRect = {
      x: centerX,
      y: stageTopY,
      w: centerW,
      h: Math.max(76, height - stageTopY - bottomReserve),
    };
    const pyr = fitPyramid(stage, input.age, input.maxRow, 28, 72);

    return {
      mode,
      pad,
      compactHud: true,
      viewerHud,
      opponentHud,
      board,
      boardDraw,
      pantheonBar,
      statusY,
      statusCenterX: centerX + centerW / 2,
      statusMaxW: centerW - 8,
      statusFontSize: 9.5,
      viewerWondersHeader: { x: pad + 1, y: pad + hudH + 7 },
      opponentWondersHeader: { x: rightX + 1, y: pad + hudH + 7 },
      viewerWonders,
      opponentWonders,
      viewerProgressRow,
      opponentProgressRow,
      stage,
      ...pyr,
    };
  }

  // Portrait mode (width < 880 && height > 500)
  const pad = 8;
  const gap = 6;
  const hudH = 62;
  const halfW = (width - pad * 2 - gap) / 2;

  const viewerHud: SwdRect = { x: pad, y: pad, w: halfW, h: hudH };
  const opponentHud: SwdRect = {
    x: pad + halfW + gap,
    y: pad,
    w: halfW,
    h: hudH,
  };

  const boardY = pad + hudH + 6;
  const boardH = Math.min(
    84,
    Math.max(58, Math.round((width - pad * 2) / SWD_BOARD_ASPECT))
  );
  const board: SwdRect = { x: pad, y: boardY, w: width - pad * 2, h: boardH };
  const boardDraw = fitBoardAspect(board);

  const pantheonH = input.hasPantheon
    ? Math.min(54, Math.max(44, Math.round(height * 0.064)))
    : 0;
  const pantheonBar: SwdRect | null = input.hasPantheon
    ? {
        x: pad,
        y: boardY + boardH + 5,
        w: width - pad * 2,
        h: pantheonH,
      }
    : null;

  const statusY = pantheonBar
    ? pantheonBar.y + pantheonBar.h + 10
    : boardY + boardH + 10;
  const stageTopY = statusY + 10;

  // Bottom horizontal strip of Viewer Wonders when no card dock is open; leaves bottom 38px for the City button
  const viewerWonders: SwdRect[] = [];
  let viewerWondersHeader: { x: number; y: number } | null = null;
  let stageBottom = height - 96;

  if (!input.hasSelection && input.viewerWonderCount > 0) {
    const wCount = input.viewerWonderCount;
    const wStripGap = 6;
    const wCardW = Math.min(
      104,
      (width - pad * 2 - wStripGap * Math.max(0, wCount - 1)) / wCount
    );
    const wCardH = Math.min(62, Math.round(wCardW * SWD_WONDER_ASPECT));
    const totalStripW = wCount * wCardW + Math.max(0, wCount - 1) * wStripGap;
    const stripStartX = (width - totalStripW) / 2;
    const stripY = height - 38 - wCardH;
    for (let i = 0; i < wCount; i++) {
      viewerWonders.push({
        x: stripStartX + i * (wCardW + wStripGap),
        y: stripY,
        w: wCardW,
        h: wCardH,
      });
    }
    viewerWondersHeader = { x: stripStartX, y: stripY - 8 };
    stageBottom = stripY - 16;
  } else if (!input.hasSelection) {
    stageBottom = height - 42;
  }

  const stage: SwdRect = {
    x: pad,
    y: stageTopY,
    w: width - pad * 2,
    h: Math.max(110, stageBottom - stageTopY),
  };
  const pyr = fitPyramid(stage, input.age, input.maxRow, 34, 92);

  return {
    mode,
    pad,
    compactHud: true,
    viewerHud,
    opponentHud,
    board,
    boardDraw,
    pantheonBar,
    statusY,
    statusCenterX: width / 2,
    statusMaxW: width - pad * 2 - 8,
    statusFontSize: 10,
    viewerWondersHeader,
    opponentWondersHeader: null,
    viewerWonders,
    opponentWonders: [],
    viewerProgressRow: null,
    opponentProgressRow: null,
    stage,
    ...pyr,
  };
}

function countColors(cards: readonly string[]): Record<CardColor, number> {
  const counts: Record<CardColor, number> = {
    brown: 0,
    grey: 0,
    blue: 0,
    green: 0,
    yellow: 0,
    red: 0,
    purple: 0,
  };
  for (const cid of cards) {
    const col = ALL_CARDS_BY_ID[cid]?.color;
    if (col) counts[col] += 1;
  }
  return counts;
}

export function computeSwdRenderCache(
  view: SwdPlayerView,
  viewerIsSeat0: boolean
): SwdRenderCache {
  const viewerPlayer = viewerIsSeat0 ? view.players[0] : view.players[1];
  const opponentPlayer = viewerIsSeat0 ? view.players[1] : view.players[0];
  const viewerScore = viewerIsSeat0 ? view.liveScores[0] : view.liveScores[1];
  const oppScore = viewerIsSeat0 ? view.liveScores[1] : view.liveScores[0];

  const viewerChains = getPlayerChainSymbols(viewerPlayer);
  const viewerSci = getPlayerScienceCounts(viewerPlayer);
  const oppSci = getPlayerScienceCounts(opponentPlayer);
  const viewerDistinctSci = countDistinctScience(viewerPlayer);
  const oppDistinctSci = countDistinctScience(opponentPlayer);
  const viewerProd = getFixedBrownGreyProduction(viewerPlayer);
  const oppProd = getFixedBrownGreyProduction(opponentPlayer);
  const viewerColorCounts = countColors(viewerPlayer.cards);
  const oppColorCounts = countColors(opponentPlayer.cards);

  const sortedSlots = [...view.pyramid].sort((a, b) =>
    a.row !== b.row ? a.row - b.row : a.slotIndex - b.slotIndex
  );

  const cardQuotes = new Map<number, SwdCostQuote>();
  for (const slot of sortedSlots) {
    if (slot.taken || !slot.faceUp || !slot.accessible || !slot.cardId) continue;
    const card = ALL_CARDS_BY_ID[slot.cardId];
    if (card) {
      cardQuotes.set(
        slot.slotIndex,
        quoteCardBuild(viewerPlayer, opponentPlayer, card)
      );
    }
  }

  const wonderQuotes = new Map<string, SwdCostQuote>();
  for (const ws of viewerPlayer.wonders) {
    if (ws.built || ws.discardedByLimit) continue;
    const wDef = ALL_WONDERS_BY_ID[ws.wonderId];
    if (wDef) {
      wonderQuotes.set(
        ws.wonderId,
        quoteWonderBuild(viewerPlayer, opponentPlayer, wDef)
      );
    }
  }

  const pantheonQuotes = new Map<number, SwdDivinityQuote>();
  for (let i = 0; i < view.pantheonSlots.length; i++) {
    const ps = view.pantheonSlots[i];
    if (ps?.revealed && ps.divinityId) {
      pantheonQuotes.set(
        i,
        quoteDivinityActivation({
          player: viewerPlayer,
          playerIsSeat0: viewerIsSeat0,
          slotIndex: i,
          divinityId: ps.divinityId,
        })
      );
    }
  }

  return {
    viewRef: view,
    viewerIsSeat0,
    viewerPlayer,
    opponentPlayer,
    viewerScore,
    oppScore,
    viewerChains,
    viewerSci,
    oppSci,
    viewerDistinctSci,
    oppDistinctSci,
    viewerProd,
    oppProd,
    viewerColorCounts,
    oppColorCounts,
    sortedSlots,
    cardQuotes,
    wonderQuotes,
    pantheonQuotes,
  };
}

export function clampSwdTooltipPosition(input: {
  x: number;
  y: number;
  containerW: number;
  containerH: number;
  tooltipW: number;
  tooltipH: number;
  mode: SwdLayoutMode;
}): { left: number; top: number } {
  const { x, y, containerW, containerH, tooltipW, tooltipH, mode } = input;
  const pad = 8;
  let left: number;
  let top: number;

  if (mode === "landscape") {
    const preferRight = x + 16 + tooltipW <= containerW - pad;
    left = preferRight ? x + 16 : x - tooltipW - 16;
    top = y - tooltipH * 0.4;
  } else {
    left = x + 14;
    if (left + tooltipW > containerW - pad) {
      left = x - tooltipW - 12;
    }
    top = y > containerH * 0.62 ? y - tooltipH - 14 : y + 16;
  }

  return {
    left: Math.max(pad, Math.min(Math.max(pad, containerW - tooltipW - pad), left)),
    top: Math.max(pad, Math.min(Math.max(pad, containerH - tooltipH - pad), top)),
  };
}
