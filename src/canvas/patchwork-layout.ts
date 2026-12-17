import {
  canFitPatchAnywhere,
  canPlaceCellsOnQuilt,
  getPatchBoundingBox,
  getUniquePatchOrientations,
  PATCHWORK_BOARD_SIZE,
  PATCHWORK_BUTTON_MARKERS,
  PATCHWORK_PATCH_MAP,
  PATCHWORK_TRACK_LAST,
  transformPatchCells,
  type PatchworkGrid,
  type PatchworkPatchDef,
  type PatchworkPlayerView,
  type PatchworkProjectedSeat,
} from "@/cartridges/patchwork";

export type PatchworkViewportMode =
  | "wide3col"
  | "desktop2col"
  | "landscape"
  | "portrait";

export interface PatchworkBoardRect {
  x: number;
  y: number;
  size: number;
}

export interface PatchworkBoardLayout {
  mode: PatchworkViewportMode;
  isCompact: boolean;
  pad: number;
  hudH: number;
  ringArea: { x: number; y: number; w: number; h: number };
  myBoard: PatchworkBoardRect;
  oppBoard: PatchworkBoardRect;
  toolbarY: number;
  toolbarH: number;
}

export interface PatchworkSelectionLike {
  ringOffset: 0 | 1 | 2;
  rotation: 0 | 1 | 2 | 3;
  flipped: boolean;
  anchorRow: number | null;
  anchorCol: number | null;
}

export interface PatchworkBuyableStatus {
  ringOffset: 0 | 1 | 2;
  patchId: string;
  canAfford: boolean;
  canFit: boolean;
  playable: boolean;
  blockedReasonVi: string | null;
  landingPos: number;
  gainsExtraTurn: boolean;
  crossedIncomes: number;
  crossedLeathers: number;
}

export interface PatchworkAdvancePreview {
  targetPos: number;
  stepsMoved: number;
  incomeGained: number;
  totalButtonsGained: number;
  leathersClaimed: number;
}

export interface PatchworkToolbarButtonSpec {
  id: string;
  label: string;
  bg: string;
  border: string;
  text: string;
  action: "rotate" | "flip" | "suggest" | "confirm-sew" | "cancel";
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getPatchworkViewportMode(
  width: number,
  height: number
): PatchworkViewportMode {
  if (width > height && height <= 500) return "landscape";
  if (width >= 1040 && width / Math.max(1, height) >= 1.5) return "wide3col";
  if (width < 720 || height > width * 1.06) return "portrait";
  return "desktop2col";
}

export function computePatchworkBoardLayout(
  width: number,
  height: number
): PatchworkBoardLayout {
  const mode = getPatchworkViewportMode(width, height);
  const isCompact = mode === "portrait" || mode === "landscape";
  const pad = mode === "landscape" ? 4 : mode === "portrait" ? 5 : 10;
  const hudH = mode === "landscape" ? 19 : mode === "portrait" ? 21 : 26;
  const toolbarH = 28;
  const toolbarGap = isCompact ? 4 : 6;
  const toolbarReserve = toolbarGap + toolbarH;

  if (mode === "wide3col") {
    const zoneGap = 12;
    const fullH = Math.max(180, height - pad * 2);
    const usableW = Math.max(400, width - pad * 2 - zoneGap * 2);
    const maxSideByW = Math.floor(usableW * 0.255);
    const maxSideByH = Math.max(120, fullH - hudH - 6 - toolbarReserve);
    const sideBoardSize = Math.max(150, Math.min(maxSideByW, maxSideByH));
    const sideColW = sideBoardSize;

    const myBoardY =
      pad +
      hudH +
      4 +
      Math.max(
        0,
        Math.floor((fullH - hudH - 4 - toolbarReserve - sideBoardSize) / 2)
      );

    const ringAreaX = pad + sideColW + zoneGap;
    const ringAreaW = Math.max(320, usableW - sideColW * 2);

    return {
      mode,
      isCompact,
      pad,
      hudH,
      ringArea: { x: ringAreaX, y: pad, w: ringAreaW, h: fullH },
      myBoard: { x: pad, y: myBoardY, size: sideBoardSize },
      oppBoard: {
        x: ringAreaX + ringAreaW + zoneGap,
        y: myBoardY,
        size: sideBoardSize,
      },
      toolbarY: myBoardY + sideBoardSize + toolbarGap,
      toolbarH,
    };
  }

  if (mode === "landscape") {
    const zoneGap = 6;
    const fullH = Math.max(160, height - pad * 2);
    const leftW = Math.floor((width - pad * 2 - zoneGap) * 0.56);
    const rightW = Math.max(140, width - pad * 2 - zoneGap - leftW);
    const rightX = pad + leftW + zoneGap;
    const bGap = 6;
    const availRW = rightW - bGap;
    const maxMyH = Math.max(76, fullH - hudH - 4 - toolbarReserve);
    const maxOppH = Math.max(72, fullH - hudH - 4);
    const myBoardSize = Math.max(
      76,
      Math.min(maxMyH, Math.floor(availRW * 0.55))
    );
    const oppBoardSize = Math.max(
      72,
      Math.min(maxOppH, availRW - myBoardSize)
    );
    const totalBW = myBoardSize + bGap + oppBoardSize;
    const myBoardX = rightX + Math.max(0, Math.floor((rightW - totalBW) / 2));
    const myBoardY =
      pad +
      hudH +
      3 +
      Math.max(
        0,
        Math.floor((fullH - hudH - 3 - toolbarReserve - myBoardSize) / 2)
      );

    return {
      mode,
      isCompact,
      pad,
      hudH,
      ringArea: { x: pad, y: pad, w: leftW, h: fullH },
      myBoard: {
        x: myBoardX,
        y: myBoardY,
        size: myBoardSize,
      },
      oppBoard: {
        x: myBoardX + myBoardSize + bGap,
        y:
          pad +
          hudH +
          3 +
          Math.max(0, Math.floor((fullH - hudH - 3 - oppBoardSize) / 2)),
        size: oppBoardSize,
      },
      toolbarY: myBoardY + myBoardSize + toolbarGap,
      toolbarH,
    };
  }

  if (mode === "desktop2col") {
    const zoneGap = 10;
    const fullH = Math.max(200, height - pad * 2);
    const leftW = Math.floor((width - pad * 2 - zoneGap) * 0.63);
    const rightW = Math.max(160, width - pad * 2 - zoneGap - leftW);
    const rightX = pad + leftW + zoneGap;
    const vGap = 10;
    const myZoneH = Math.floor((fullH - vGap) * 0.58);
    const oppZoneH = fullH - vGap - myZoneH;

    const myBoardSize = Math.max(
      106,
      Math.min(rightW, myZoneH - hudH - 4 - toolbarReserve)
    );
    const oppBoardSize = Math.max(
      92,
      Math.min(rightW, oppZoneH - hudH - 4)
    );
    const myBoardY =
      pad +
      hudH +
      4 +
      Math.max(
        0,
        Math.floor((myZoneH - hudH - 4 - toolbarReserve - myBoardSize) / 2)
      );

    return {
      mode,
      isCompact,
      pad,
      hudH,
      ringArea: { x: pad, y: pad, w: leftW, h: fullH },
      myBoard: {
        x: rightX + Math.floor((rightW - myBoardSize) / 2),
        y: myBoardY,
        size: myBoardSize,
      },
      oppBoard: {
        x: rightX + Math.floor((rightW - oppBoardSize) / 2),
        y:
          pad +
          myZoneH +
          vGap +
          hudH +
          4 +
          Math.max(0, Math.floor((oppZoneH - hudH - 4 - oppBoardSize) / 2)),
        size: oppBoardSize,
      },
      toolbarY: myBoardY + myBoardSize + toolbarGap,
      toolbarH,
    };
  }

  // Portrait Mobile / Tablet
  const vGap = 6;
  const fullH = Math.max(240, height - pad * 2);
  const topH = Math.floor((fullH - vGap) * 0.49);
  const botH = fullH - vGap - topH;
  const botY = pad + topH + vGap;
  const bGap = 6;
  const availW = Math.max(160, width - pad * 2 - bGap);
  const maxMyH = Math.max(84, botH - hudH - 3 - toolbarReserve);
  const maxOppH = Math.max(76, botH - hudH - 3);
  const myBoardSize = Math.max(
    96,
    Math.min(maxMyH, Math.floor(availW * 0.62))
  );
  const oppBoardSize = Math.max(
    76,
    Math.min(maxOppH, availW - myBoardSize)
  );
  const totalBW = myBoardSize + bGap + oppBoardSize;
  const myBoardX = pad + Math.max(0, Math.floor((width - pad * 2 - totalBW) / 2));
  const myBoardY =
    botY +
    hudH +
    3 +
    Math.max(
      0,
      Math.floor((botH - hudH - 3 - toolbarReserve - myBoardSize) / 2)
    );

  return {
    mode,
    isCompact,
    pad,
    hudH,
    ringArea: { x: pad, y: pad, w: width - pad * 2, h: topH },
    myBoard: {
      x: myBoardX,
      y: myBoardY,
      size: myBoardSize,
    },
    oppBoard: {
      x: myBoardX + myBoardSize + bGap,
      y:
        botY +
        hudH +
        3 +
        Math.max(0, Math.floor((botH - hudH - 3 - oppBoardSize) / 2)),
      size: oppBoardSize,
    },
    toolbarY: myBoardY + myBoardSize + toolbarGap,
    toolbarH,
  };
}

function countCrossedMarkers(
  markers: readonly number[],
  fromPos: number,
  toPos: number
): number {
  let count = 0;
  for (const m of markers) {
    if (fromPos < m && toPos >= m) count++;
  }
  return count;
}

export function computeAdvancePreview(
  mySeat: Pick<PatchworkProjectedSeat, "timePos" | "income">,
  oppSeat: Pick<PatchworkProjectedSeat, "timePos">,
  remainingLeathers: readonly number[]
): PatchworkAdvancePreview {
  const targetPos = Math.min(PATCHWORK_TRACK_LAST, oppSeat.timePos + 1);
  const stepsMoved = Math.max(0, targetPos - mySeat.timePos);
  const incomeCount = countCrossedMarkers(
    PATCHWORK_BUTTON_MARKERS,
    mySeat.timePos,
    targetPos
  );
  const incomeGained = incomeCount * mySeat.income;
  const leathersClaimed = countCrossedMarkers(
    remainingLeathers,
    mySeat.timePos,
    targetPos
  );

  return {
    targetPos,
    stepsMoved,
    incomeGained,
    totalButtonsGained: stepsMoved + incomeGained,
    leathersClaimed,
  };
}

export function computeBuyablePatchStatuses(
  pv: PatchworkPlayerView,
  viewerSeatNo: number | null
): PatchworkBuyableStatus[] {
  const primaryIdx =
    viewerSeatNo !== null && pv.seats[1].seatNo === viewerSeatNo ? 1 : 0;
  const mySeat = pv.seats[primaryIdx];
  const oppSeat = pv.seats[primaryIdx === 0 ? 1 : 0];
  const isViewer = viewerSeatNo === mySeat.seatNo;
  const isMyTurn =
    isViewer && pv.step === "ChooseActionStep" && pv.activeSeatNo === mySeat.seatNo;

  return pv.buyablePatchIds.map((patchId, idx) => {
    const ringOffset = idx as 0 | 1 | 2;
    const patch = PATCHWORK_PATCH_MAP[patchId];
    if (!patch) {
      return {
        ringOffset,
        patchId,
        canAfford: false,
        canFit: false,
        playable: false,
        blockedReasonVi: "Mảnh vải không hợp lệ",
        landingPos: mySeat.timePos,
        gainsExtraTurn: false,
        crossedIncomes: 0,
        crossedLeathers: 0,
      };
    }

    const canAfford = mySeat.buttons >= patch.cost;
    const canFit = canFitPatchAnywhere(mySeat.grid, patch);
    const playable = isMyTurn && canAfford && canFit;

    let blockedReasonVi: string | null = null;
    if (pv.step === "Finished") {
      blockedReasonVi = "Ván đấu đã kết thúc";
    } else if (!isViewer || pv.activeSeatNo !== mySeat.seatNo) {
      blockedReasonVi = "Chưa đến lượt của bạn";
    } else if (pv.step === "PlaceLeatherStep") {
      blockedReasonVi = "Hãy đặt miếng thưởng 1×1 trước";
    } else if (!canAfford && !canFit) {
      blockedReasonVi = `Thiếu ${patch.cost - mySeat.buttons} nút & hết chỗ trên chăn`;
    } else if (!canAfford) {
      blockedReasonVi = `Thiếu ${patch.cost - mySeat.buttons} nút để mua`;
    } else if (!canFit) {
      blockedReasonVi = "Không vừa chỗ trống nào trên chăn 9×9";
    }

    const landingPos = Math.min(PATCHWORK_TRACK_LAST, mySeat.timePos + patch.time);
    const gainsExtraTurn =
      landingPos < PATCHWORK_TRACK_LAST && landingPos <= oppSeat.timePos;
    const crossedIncomes = countCrossedMarkers(
      PATCHWORK_BUTTON_MARKERS,
      mySeat.timePos,
      landingPos
    );
    const crossedLeathers = countCrossedMarkers(
      pv.remainingLeathers,
      mySeat.timePos,
      landingPos
    );

    return {
      ringOffset,
      patchId,
      canAfford,
      canFit,
      playable,
      blockedReasonVi,
      landingPos,
      gainsExtraTurn,
      crossedIncomes,
      crossedLeathers,
    };
  });
}

export function clampPatchAnchor(
  cells: readonly (readonly [number, number])[],
  anchorRow: number,
  anchorCol: number
): { row: number; col: number } {
  const bb = getPatchBoundingBox(cells);
  return {
    row: Math.max(0, Math.min(PATCHWORK_BOARD_SIZE - bb.rows, anchorRow)),
    col: Math.max(0, Math.min(PATCHWORK_BOARD_SIZE - bb.cols, anchorCol)),
  };
}

export function rotateOrFlipSelection<T extends PatchworkSelectionLike>(
  selection: T,
  patch: Pick<PatchworkPatchDef, "cells"> | null | undefined,
  op: "rotate" | "flip"
): T {
  const nextRotation =
    op === "rotate"
      ? (((selection.rotation + 1) % 4) as 0 | 1 | 2 | 3)
      : selection.rotation;
  const nextFlipped = op === "flip" ? !selection.flipped : selection.flipped;

  if (
    !patch ||
    selection.anchorRow === null ||
    selection.anchorCol === null
  ) {
    return {
      ...selection,
      rotation: nextRotation,
      flipped: nextFlipped,
    };
  }

  const oldCells = transformPatchCells(
    patch.cells,
    selection.rotation,
    selection.flipped
  );
  const oldBb = getPatchBoundingBox(oldCells);
  const centerR = selection.anchorRow + oldBb.rows * 0.5;
  const centerC = selection.anchorCol + oldBb.cols * 0.5;

  const nextCells = transformPatchCells(patch.cells, nextRotation, nextFlipped);
  const nextBb = getPatchBoundingBox(nextCells);
  const clamped = clampPatchAnchor(
    nextCells,
    Math.round(centerR - nextBb.rows * 0.5),
    Math.round(centerC - nextBb.cols * 0.5)
  );

  return {
    ...selection,
    rotation: nextRotation,
    flipped: nextFlipped,
    anchorRow: clamped.row,
    anchorCol: clamped.col,
  };
}

/**
 * Finds the cleanest valid placement for `patch` on `grid` (preferring positions
 * close to `preferred`, otherwise preferring tight border/neighbor packing).
 */
export function findSuggestedPlacement(
  grid: PatchworkGrid,
  patch: Pick<PatchworkPatchDef, "id" | "cells">,
  preferred?: { row: number; col: number } | null
): {
  row: number;
  col: number;
  rotation: 0 | 1 | 2 | 3;
  flipped: boolean;
} | null {
  const orientations = getUniquePatchOrientations(patch);
  let best: {
    row: number;
    col: number;
    rotation: 0 | 1 | 2 | 3;
    flipped: boolean;
    score: number;
  } | null = null;

  for (const ori of orientations) {
    for (let r = 0; r <= PATCHWORK_BOARD_SIZE - ori.rows; r++) {
      for (let c = 0; c <= PATCHWORK_BOARD_SIZE - ori.cols; c++) {
        if (!canPlaceCellsOnQuilt(grid, ori.cells, r, c)) continue;

        let adj = 0;
        for (const [dr, dc] of ori.cells) {
          const pr = r + dr;
          const pc = c + dc;
          if (pr === 0 || pr === PATCHWORK_BOARD_SIZE - 1) adj += 0.9;
          if (pc === 0 || pc === PATCHWORK_BOARD_SIZE - 1) adj += 0.9;
          if (pr > 0 && grid[pr - 1][pc] !== null) adj += 1.4;
          if (pr < PATCHWORK_BOARD_SIZE - 1 && grid[pr + 1][pc] !== null) adj += 1.4;
          if (pc > 0 && grid[pr][pc - 1] !== null) adj += 1.4;
          if (pc < PATCHWORK_BOARD_SIZE - 1 && grid[pr][pc + 1] !== null) adj += 1.4;
        }

        let score = adj - (r + c) * 0.08;
        if (preferred) {
          const dist = Math.hypot(
            r + ori.rows * 0.5 - preferred.row,
            c + ori.cols * 0.5 - preferred.col
          );
          score -= dist * 1.1;
        }

        if (!best || score > best.score) {
          best = {
            row: r,
            col: c,
            rotation: ori.rotation,
            flipped: ori.flipped,
            score,
          };
        }
      }
    }
  }

  return best
    ? {
        row: best.row,
        col: best.col,
        rotation: best.rotation,
        flipped: best.flipped,
      }
    : null;
}

/** Picks the cleanest 1×1 empty cell for special leather patch placement. */
export function findSuggestedLeatherCell(
  grid: PatchworkGrid,
  avoid?: { row: number; col: number } | null
): { row: number; col: number } | null {
  let best: { row: number; col: number; score: number } | null = null;
  for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
    for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
      if (grid[r][c] !== null) continue;
      let walled = 0;
      if (r === 0 || grid[r - 1][c] !== null) walled++;
      if (r === PATCHWORK_BOARD_SIZE - 1 || grid[r + 1][c] !== null) walled++;
      if (c === 0 || grid[r][c - 1] !== null) walled++;
      if (c === PATCHWORK_BOARD_SIZE - 1 || grid[r][c + 1] !== null) walled++;

      let score = walled * 10 + (r >= 1 && r <= 7 && c >= 1 && c <= 7 ? 3 : 0);
      if (avoid && avoid.row === r && avoid.col === c) {
        score -= 100;
      }

      if (!best || score > best.score) {
        best = { row: r, col: c, score };
      }
    }
  }
  return best ? { row: best.row, col: best.col } : null;
}

export function isCellInGhost(
  cell: { row: number; col: number },
  anchorRow: number,
  anchorCol: number,
  cells: readonly (readonly [number, number])[]
): boolean {
  for (const [dr, dc] of cells) {
    if (anchorRow + dr === cell.row && anchorCol + dc === cell.col) {
      return true;
    }
  }
  return false;
}

export function computePlacementToolbarLayout(params: {
  boardX: number;
  boardSize: number;
  toolbarY: number;
  toolbarH: number;
  canvasW: number;
  pad: number;
  hasConfirm: boolean;
  showSuggest: boolean;
  isCompact: boolean;
  mode?: "patch" | "leather";
}): PatchworkToolbarButtonSpec[] {
  const {
    boardX,
    boardSize,
    toolbarY,
    toolbarH,
    canvasW,
    pad,
    hasConfirm,
    showSuggest,
    isCompact,
    mode = "patch",
  } = params;

  const compactBar = boardSize < 250 || isCompact;
  const barH = toolbarH;
  const rawBtns: Omit<PatchworkToolbarButtonSpec, "x" | "y" | "h">[] = [];

  if (mode === "leather") {
    if (showSuggest) {
      rawBtns.push({
        id: "btn-suggest",
        label: "Gợi ý",
        bg: "rgba(14, 116, 144, 0.95)",
        border: "#67e8f9",
        text: "#ecfeff",
        action: "suggest",
        w: compactBar ? 54 : 68,
      });
    }
    if (hasConfirm) {
      rawBtns.push({
        id: "btn-confirm-sew",
        label: compactBar ? "Khâu!" : "Khâu 1×1!",
        bg: "#16a34a",
        border: "#86efac",
        text: "#ffffff",
        action: "confirm-sew",
        w: compactBar ? 74 : 92,
      });
    }
  } else {
    rawBtns.push(
      {
        id: "btn-rotate",
        label: compactBar ? "Xoay" : "Xoay (R)",
        bg: "rgba(15, 23, 42, 0.94)",
        border: "#38bdf8",
        text: "#e0f2fe",
        action: "rotate",
        w: compactBar ? 42 : 64,
      },
      {
        id: "btn-flip",
        label: compactBar ? "Lật" : "Lật (F)",
        bg: "rgba(15, 23, 42, 0.94)",
        border: "#c084fc",
        text: "#f3e8ff",
        action: "flip",
        w: compactBar ? 36 : 54,
      }
    );

    if (showSuggest) {
      rawBtns.push({
        id: "btn-suggest",
        label: "Gợi ý",
        bg: "rgba(14, 116, 144, 0.95)",
        border: "#67e8f9",
        text: "#ecfeff",
        action: "suggest",
        w: compactBar ? 44 : 52,
      });
    }

    if (hasConfirm) {
      rawBtns.push({
        id: "btn-confirm-sew",
        label: "Khâu!",
        bg: "#16a34a",
        border: "#86efac",
        text: "#ffffff",
        action: "confirm-sew",
        w: compactBar ? 48 : 58,
      });
    }

    rawBtns.push({
      id: "btn-cancel-sel",
      label: "Hủy",
      bg: "rgba(69, 10, 10, 0.94)",
      border: "#f87171",
      text: "#fecaca",
      action: "cancel",
      w: compactBar ? 34 : 40,
    });
  }

  if (rawBtns.length === 0) return [];

  const gapB = compactBar ? 4 : 5;
  const totalBw =
    rawBtns.reduce((a, b) => a + b.w, 0) + gapB * (rawBtns.length - 1);
  let bx = Math.max(
    pad,
    Math.min(canvasW - totalBw - pad, boardX + (boardSize - totalBw) / 2)
  );
  const by = toolbarY;

  return rawBtns.map((b) => {
    const out: PatchworkToolbarButtonSpec = {
      ...b,
      x: bx,
      y: by,
      h: barH,
    };
    bx += b.w + gapB;
    return out;
  });
}
