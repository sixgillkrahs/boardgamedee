import { describe, expect, it } from "vitest";
import {
  computeAdvancePreview,
  computeBuyablePatchStatuses,
  computePatchworkBoardLayout,
  computePlacementToolbarLayout,
  findSuggestedLeatherCell,
  findSuggestedPlacement,
  getPatchworkViewportMode,
  isCellInGhost,
  rotateOrFlipSelection,
} from "./patchwork-layout";
import {
  canPlaceCellsOnQuilt,
  createEmptyQuiltGrid,
  PATCHWORK_BOARD_SIZE,
  PATCHWORK_PATCH_MAP,
  patchworkCartridge,
  transformPatchCells,
} from "@/cartridges/patchwork";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

describe("patchwork-layout", () => {
  it("computes non-overlapping, within-bounds zones across Desktop, Mobile Portrait, and Mobile Landscape", () => {
    const cases = [
      { w: 1440, h: 900, expectedMode: "wide3col" },
      { w: 1024, h: 700, expectedMode: "desktop2col" },
      { w: 375, h: 667, expectedMode: "portrait" },
      { w: 430, h: 932, expectedMode: "portrait" },
      { w: 667, h: 375, expectedMode: "landscape" },
      { w: 844, h: 390, expectedMode: "landscape" },
    ] as const;

    for (const c of cases) {
      expect(getPatchworkViewportMode(c.w, c.h)).toBe(c.expectedMode);
      const layout = computePatchworkBoardLayout(c.w, c.h);
      expect(layout.mode).toBe(c.expectedMode);

      const myFull: Rect = {
        x: layout.myBoard.x,
        y: layout.myBoard.y - layout.hudH - 3,
        w: layout.myBoard.size,
        h: layout.myBoard.size + layout.hudH + 3,
      };
      const oppFull: Rect = {
        x: layout.oppBoard.x,
        y: layout.oppBoard.y - layout.hudH - 3,
        w: layout.oppBoard.size,
        h: layout.oppBoard.size + layout.hudH + 3,
      };
      const ringRect: Rect = layout.ringArea;
      const toolbarRect: Rect = {
        x: layout.myBoard.x,
        y: layout.toolbarY,
        w: layout.myBoard.size,
        h: layout.toolbarH,
      };

      expect(layout.toolbarH).toBeGreaterThanOrEqual(24);
      expect(layout.toolbarY).toBeGreaterThanOrEqual(
        layout.myBoard.y + layout.myBoard.size
      );

      for (const r of [myFull, oppFull, ringRect, toolbarRect]) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(c.w);
        expect(r.y + r.h).toBeLessThanOrEqual(c.h);
      }

      expect(overlaps(myFull, oppFull)).toBe(false);
      expect(overlaps(myFull, ringRect)).toBe(false);
      expect(overlaps(oppFull, ringRect)).toBe(false);
      expect(overlaps(toolbarRect, myFull)).toBe(false);
      expect(overlaps(toolbarRect, oppFull)).toBe(false);
      expect(overlaps(toolbarRect, ringRect)).toBe(false);
    }
  });

  it("evaluates buyable patch affordability, 9x9 fit, blocked reasons, extra turns, and ADVANCE preview", () => {
    const cfg = patchworkCartridge.defaultConfig(2);
    const { state } = patchworkCartridge.createInitialState({
      config: cfg,
      seats: [
        { seatNo: 0, actorId: "p1", displayName: "Minh" },
        { seatNo: 1, actorId: "p2", displayName: "Lan" },
      ],
      nowMs: 1000,
      rng: () => 0.3,
    });

    // Give seat 0 active turn at pos 2 with 4 buttons, seat 1 at pos 8
    state.activeSeatNo = 0;
    state.seats[0].timePos = 2;
    state.seats[0].income = 3;
    state.seats[0].buttons = 4;
    state.seats[1].timePos = 8;

    const pv = patchworkCartridge.projectView({ state, viewerSeatNo: 0 });
    const statuses = computeBuyablePatchStatuses(pv, 0);
    expect(statuses.length).toBe(3);

    for (let i = 0; i < statuses.length; i++) {
      const st = statuses[i];
      const patch = PATCHWORK_PATCH_MAP[st.patchId];
      expect(st.canAfford).toBe(4 >= patch.cost);
      if (!st.canAfford) {
        expect(st.playable).toBe(false);
        expect(st.blockedReasonVi).toContain("Thiếu");
      }
      expect(st.gainsExtraTurn).toBe(2 + patch.time <= 8);
    }

    const adv = computeAdvancePreview(
      pv.seats[0],
      pv.seats[1],
      pv.remainingLeathers
    );
    expect(adv.targetPos).toBe(9);
    expect(adv.stepsMoved).toBe(7);
    expect(adv.incomeGained).toBe(3); // crosses marker 5
    expect(adv.totalButtonsGained).toBe(10);
  });

  it("clamps pinned selection cleanly inside 9x9 when rotating or flipping near board edges", () => {
    const lPatch = PATCHWORK_PATCH_MAP["p04"]; // asymmetric 3-4 cell patch
    const rotated = rotateOrFlipSelection(
      {
        ringOffset: 0,
        rotation: 0,
        flipped: false,
        anchorRow: 8,
        anchorCol: 7,
      },
      lPatch,
      "rotate"
    );

    expect(rotated.rotation).toBe(1);
    const cells = transformPatchCells(
      lPatch.cells,
      rotated.rotation,
      rotated.flipped
    );
    const empty = createEmptyQuiltGrid();
    expect(
      canPlaceCellsOnQuilt(
        empty,
        cells,
        rotated.anchorRow!,
        rotated.anchorCol!
      )
    ).toBe(true);

    const flipped = rotateOrFlipSelection(rotated, lPatch, "flip");
    expect(flipped.flipped).toBe(true);
    const fCells = transformPatchCells(
      lPatch.cells,
      flipped.rotation,
      flipped.flipped
    );
    expect(
      canPlaceCellsOnQuilt(empty, fCells, flipped.anchorRow!, flipped.anchorCol!)
    ).toBe(true);
  });

  it("finds a valid placement on partially crowded grids and returns null when completely blocked", () => {
    const grid = createEmptyQuiltGrid();
    const patch = PATCHWORK_PATCH_MAP["p00"]; // 1x2 patch
    for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
      for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
        // Leave only (4, 4) and (5, 4) open vertically
        if (!((r === 4 || r === 5) && c === 4)) {
          grid[r][c] = { patchId: "x", fabric: "denim_sky", edges: 0 };
        }
      }
    }

    const fit = findSuggestedPlacement(grid, patch);
    expect(fit).not.toBeNull();
    const tCells = transformPatchCells(patch.cells, fit!.rotation, fit!.flipped);
    expect(canPlaceCellsOnQuilt(grid, tCells, fit!.row, fit!.col)).toBe(true);

    // Block (5, 4) too so only a single 1x1 hole remains -> cannot fit 1x2!
    grid[5][4] = { patchId: "x", fabric: "denim_sky", edges: 0 };
    expect(findSuggestedPlacement(grid, patch)).toBeNull();
  });

  it("places the action toolbar strictly below the 9x9 quilt board and detects exact cells inside ghost", () => {
    const landscape = computePatchworkBoardLayout(844, 390);
    const confirmBtns = computePlacementToolbarLayout({
      boardX: landscape.myBoard.x,
      boardSize: landscape.myBoard.size,
      toolbarY: landscape.toolbarY,
      toolbarH: landscape.toolbarH,
      canvasW: 844,
      pad: landscape.pad,
      hasConfirm: true,
      showSuggest: false,
      isCompact: landscape.isCompact,
    });
    expect(confirmBtns.map((b) => b.action)).toEqual([
      "rotate",
      "flip",
      "confirm-sew",
      "cancel",
    ]);
    for (const b of confirmBtns) {
      expect(b.y).toBe(landscape.toolbarY);
      expect(b.h).toBe(landscape.toolbarH);
      expect(b.y).toBeGreaterThanOrEqual(
        landscape.myBoard.y + landscape.myBoard.size
      );
      expect(b.y + b.h).toBeLessThanOrEqual(390 - landscape.pad);
    }

    const suggestBtns = computePlacementToolbarLayout({
      boardX: landscape.myBoard.x,
      boardSize: landscape.myBoard.size,
      toolbarY: landscape.toolbarY,
      toolbarH: landscape.toolbarH,
      canvasW: 844,
      pad: landscape.pad,
      hasConfirm: false,
      showSuggest: true,
      isCompact: landscape.isCompact,
    });
    expect(suggestBtns.some((b) => b.action === "suggest")).toBe(true);

    // L-shaped cells: (0,0), (1,0), (1,1) -> (0,1) is in bbox but NOT inside ghost!
    const lCells = [
      [0, 0],
      [1, 0],
      [1, 1],
    ] as const;
    expect(isCellInGhost({ row: 3, col: 4 }, 3, 4, lCells)).toBe(true);
    expect(isCellInGhost({ row: 4, col: 5 }, 3, 4, lCells)).toBe(true);
    expect(isCellInGhost({ row: 3, col: 5 }, 3, 4, lCells)).toBe(false);
    expect(isCellInGhost({ row: 2, col: 4 }, 3, 4, lCells)).toBe(false);
  });

  it("suggests optimal 1x1 leather spots and builds below-board leather toolbar without rotate/cancel", () => {
    const grid = createEmptyQuiltGrid();
    // Surround (4, 4) on all 4 orthogonal sides to form an isolated 1x1 hole
    for (const [r, c] of [
      [3, 4],
      [5, 4],
      [4, 3],
      [4, 5],
    ] as const) {
      grid[r][c] = { patchId: "x", fabric: "denim_sky", edges: 0 };
    }

    const best = findSuggestedLeatherCell(grid);
    expect(best).toEqual({ row: 4, col: 4 });

    // Clicking Gợi ý avoids current (4, 4) when another empty cell is available
    const alt = findSuggestedLeatherCell(grid, { row: 4, col: 4 });
    expect(alt).not.toBeNull();
    expect(alt).not.toEqual({ row: 4, col: 4 });

    // Full grid returns null
    const full = createEmptyQuiltGrid();
    for (let r = 0; r < PATCHWORK_BOARD_SIZE; r++) {
      for (let c = 0; c < PATCHWORK_BOARD_SIZE; c++) {
        full[r][c] = { patchId: "x", fabric: "denim_sky", edges: 0 };
      }
    }
    expect(findSuggestedLeatherCell(full)).toBeNull();

    // Leather toolbar strictly below board with only Gợi ý & Khâu 1×1!
    const landscape = computePatchworkBoardLayout(844, 390);
    const leatherBtns = computePlacementToolbarLayout({
      boardX: landscape.myBoard.x,
      boardSize: landscape.myBoard.size,
      toolbarY: landscape.toolbarY,
      toolbarH: landscape.toolbarH,
      canvasW: 844,
      pad: landscape.pad,
      hasConfirm: true,
      showSuggest: true,
      isCompact: landscape.isCompact,
      mode: "leather",
    });
    expect(leatherBtns.map((b) => b.action)).toEqual(["suggest", "confirm-sew"]);
    for (const b of leatherBtns) {
      expect(b.y).toBe(landscape.toolbarY);
      expect(b.h).toBe(landscape.toolbarH);
      expect(b.y).toBeGreaterThanOrEqual(
        landscape.myBoard.y + landscape.myBoard.size
      );
      expect(b.y + b.h).toBeLessThanOrEqual(390 - landscape.pad);
    }
  });
});
