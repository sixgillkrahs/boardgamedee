import { describe, expect, it } from "vitest";
import {
  canPlaceCellsOnQuilt,
  computePatchworkScore,
  createEmptyQuiltGrid,
  getUniquePatchOrientations,
  hasSevenBySevenSquare,
  hasSevenBySevenWithOverlay,
  PATCHWORK_LEATHER_MARKERS,
  PATCHWORK_PATCH_DEFS,
  PATCHWORK_PATCH_MAP,
  PATCHWORK_TRACK_LAST,
  patchworkCartridge,
  transformPatchCells,
} from "./index";

const TWO_SEATS = [
  { seatNo: 0, actorId: "p1", displayName: "Minh" },
  { seatNo: 1, actorId: "p2", displayName: "Lan" },
];

describe("Patchwork Cartridge", () => {
  it("initializes 33 official patches with p00 behind neutral token, 5 buttons, and 5 leather patches", () => {
    const cfg = patchworkCartridge.defaultConfig(2);
    const res = patchworkCartridge.createInitialState({
      config: cfg,
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: () => 0.25,
    });

    expect(res.events).toEqual([]);
    expect(PATCHWORK_PATCH_DEFS.length).toBe(33);
    expect(res.state.ring.length).toBe(33);
    expect(res.state.ring[res.state.ring.length - 1]).toBe("p00");
    expect(res.state.neutralIndex).toBe(0);
    expect(res.state.remainingLeathers).toEqual([...PATCHWORK_LEATHER_MARKERS]);
    expect(res.state.seats[0].buttons).toBe(5);
    expect(res.state.seats[1].buttons).toBe(5);
    expect(res.state.seats[0].timePos).toBe(0);
    expect(res.state.seats[1].timePos).toBe(0);
    expect(res.state.sevenBySevenAvailable).toBe(true);
  });

  it("rotates and flips polyominoes cleanly and blocks out-of-bounds or overlapping placement", () => {
    const lShape = PATCHWORK_PATCH_MAP["p05"].cells; // 2x2 L-tromino
    const r90 = transformPatchCells(lShape, 1, false);
    const flipped = transformPatchCells(lShape, 0, true);
    expect(r90.length).toBe(3);
    expect(flipped.length).toBe(3);

    const grid = createEmptyQuiltGrid();
    expect(canPlaceCellsOnQuilt(grid, r90, 0, 0)).toBe(true);
    expect(canPlaceCellsOnQuilt(grid, r90, 8, 8)).toBe(false);

    grid[0][0] = { patchId: "x", fabric: "plaid_red", edges: 0 };
    expect(canPlaceCellsOnQuilt(grid, lShape, 0, 0)).toBe(false);
  });

  it("supports ADVANCE (+1 button/space), BUY_PATCH with stack-on-top extra turn, and Button Income", () => {
    const cfg = patchworkCartridge.defaultConfig(2);
    const init = patchworkCartridge.createInitialState({
      config: cfg,
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: () => 0.1, // starter is seat 0
    });

    // Force affordable income patch p02 (1x4, cost 3, time 3, income 1) at ring[0]
    const orderedRing = ["p02", ...init.state.ring.filter((id) => id !== "p02")];
    const state = {
      ...init.state,
      ring: orderedRing,
      fixedRing: [...orderedRing],
      neutralIndex: 0,
      neutralSlot: orderedRing.length,
    };

    // Seat 0 buys p02: buttons 5 -> 2, income 0 -> 1, timePos 0 -> 3 -> turn goes to Seat 1 (behind at 0)
    const afterBuy = patchworkCartridge.reduce({
      state,
      command: {
        type: "BUY_PATCH",
        ringOffset: 0,
        row: 0,
        col: 0,
        rotation: 0,
        flipped: false,
      },
      actorSeatNo: 0,
      nowMs: 2000,
    });
    expect(afterBuy.state.seats[0].buttons).toBe(2);
    expect(afterBuy.state.seats[0].income).toBe(1);
    expect(afterBuy.state.seats[0].timePos).toBe(3);
    expect(afterBuy.state.activeSeatNo).toBe(1);
    // Fixed ring keeps every other tile in its exact original index; only slot 0 becomes null & neutralSlot moves to 0!
    expect(afterBuy.state.fixedRing[0]).toBeNull();
    expect(afterBuy.state.fixedRing[1]).toBe(orderedRing[1]);
    expect(afterBuy.state.fixedRing[2]).toBe(orderedRing[2]);
    expect(afterBuy.state.neutralSlot).toBe(0);

    // Seat 1 advances past Seat 0 (0 -> 4): gains +4 buttons -> 9 buttons, turn returns to Seat 0 (behind at 3)
    const afterAdv = patchworkCartridge.reduce({
      state: afterBuy.state,
      command: { type: "ADVANCE" },
      actorSeatNo: 1,
      nowMs: 3000,
    });
    expect(afterAdv.state.seats[1].timePos).toBe(4);
    expect(afterAdv.state.seats[1].buttons).toBe(9);
    expect(afterAdv.state.activeSeatNo).toBe(0);

    // Seat 0 advances from 3 -> 5: gains +2 movement buttons AND crosses Button Income marker 5 (+1 income) -> 2 + 2 + 1 = 5!
    const afterIncome = patchworkCartridge.reduce({
      state: afterAdv.state,
      command: { type: "ADVANCE" },
      actorSeatNo: 0,
      nowMs: 4000,
    });
    expect(afterIncome.state.seats[0].timePos).toBe(5);
    expect(afterIncome.state.seats[0].buttons).toBe(5);
    expect(afterIncome.state.lastEffect?.incomeTriggered).toBe(1);
  });

  it("claims 1x1 Special Leather Patch on crossing space 26 and detects 7x7 bonus square", () => {
    const cfg = patchworkCartridge.defaultConfig(2);
    const init = patchworkCartridge.createInitialState({
      config: cfg,
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: () => 0.1,
    });

    // Position seat 0 at 24 and seat 1 at 26 (with leather still at 26)
    const s = { ...init.state };
    s.seats[0].timePos = 24;
    s.seats[1].timePos = 26;
    s.activeSeatNo = 0;

    // Seat 0 advances 24 -> 27, crossing leather patch at 26 -> enters PlaceLeatherStep!
    const claimed = patchworkCartridge.reduce({
      state: s,
      command: { type: "ADVANCE" },
      actorSeatNo: 0,
      nowMs: 2000,
    });
    expect(claimed.state.step).toBe("PlaceLeatherStep");
    expect(claimed.state.pendingLeatherCount).toBe(1);
    expect(claimed.state.remainingLeathers.includes(26)).toBe(false);

    // Fill 48 of 49 cells of the top-left 7x7 square, leaving (6, 6) empty for the leather patch!
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (r === 6 && c === 6) continue;
        claimed.state.seats[0].grid[r][c] = {
          patchId: "fill",
          fabric: "denim_sky",
          edges: 0,
        };
      }
    }
    expect(hasSevenBySevenSquare(claimed.state.seats[0].grid)).toBe(false);

    const placed = patchworkCartridge.reduce({
      state: claimed.state,
      command: { type: "PLACE_LEATHER", row: 6, col: 6 },
      actorSeatNo: 0,
      nowMs: 3000,
    });
    expect(placed.state.step).toBe("ChooseActionStep");
    expect(placed.state.seats[0].hasSevenBySevenBonus).toBe(true);
    expect(placed.state.sevenBySevenAvailable).toBe(false);
    expect(placed.state.lastEffect?.sevenBySevenEarned).toBe(true);
  });

  it("simulates a complete Bot vs Bot match from start to Finished with valid scoring", () => {
    const cfg = patchworkCartridge.defaultConfig(2);
    let current = patchworkCartridge.createInitialState({
      config: cfg,
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: () => 0.42,
    });

    let safety = 0;
    while (!patchworkCartridge.isMatchOver(current.state) && safety < 200) {
      safety++;
      current = patchworkCartridge.autoActBots!({
        current,
        botSeatNos: [0, 1],
        nowMs: 1000 + safety * 1000,
      });
    }

    expect(current.state.step).toBe("Finished");
    expect(current.state.seats[0].timePos).toBe(PATCHWORK_TRACK_LAST);
    expect(current.state.seats[1].timePos).toBe(PATCHWORK_TRACK_LAST);
    expect(current.state.winnerSeatNos.length).toBe(1);
    expect(current.state.seats[0].placedPatchCount).toBeGreaterThan(2);
    expect(current.state.seats[1].placedPatchCount).toBeGreaterThan(2);

    const view = patchworkCartridge.projectView({
      state: current.state,
      viewerSeatNo: 0,
    });
    expect(view.seats[0].projectedScore).toBe(
      computePatchworkScore(current.state.seats[0])
    );
  });

  it("memoizes unique patch orientations and detects 7x7 completion via zero-clone overlay", () => {
    const p00 = PATCHWORK_PATCH_MAP["p00"]; // 1x2 -> 2 unique orientations (H and V)
    const oriA = getUniquePatchOrientations(p00);
    const oriB = getUniquePatchOrientations(p00);
    expect(oriA).toBe(oriB);
    expect(oriA.length).toBe(2);

    const grid = createEmptyQuiltGrid();
    for (let r = 1; r < 8; r++) {
      for (let c = 1; c < 8; c++) {
        if (r === 7 && (c === 6 || c === 7)) continue;
        grid[r][c] = { patchId: "fill", fabric: "plaid_red", edges: 0 };
      }
    }
    expect(hasSevenBySevenSquare(grid)).toBe(false);
    expect(
      hasSevenBySevenWithOverlay(grid, [
        [7, 6],
        [7, 7],
      ])
    ).toBe(true);
    // Original grid remains untouched
    expect(hasSevenBySevenSquare(grid)).toBe(false);
  });
});
