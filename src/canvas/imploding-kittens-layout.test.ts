import { describe, expect, it } from "vitest";
import {
  computeIkTableSeatLayout,
  computeIkTurnOrder,
  getIkViewportMode,
  type IkSeatSlot,
} from "./imploding-kittens-layout";

function makeSeats(count: number, deadSeatNos: number[] = []) {
  const dead = new Set(deadSeatNos);
  return Array.from({ length: count }, (_, idx) => ({
    seatNo: idx,
    alive: !dead.has(idx),
  }));
}

function rectsOverlap(a: IkSeatSlot, b: IkSeatSlot): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function computeDockGeometry(width: number, height: number) {
  const mode = getIkViewportMode(width, height);
  const isShort = mode === "landscape" || height <= 500;
  const isPortrait = mode === "portrait";
  const dockMarginBottom = isShort ? 4 : 6;
  const dockH = isShort
    ? Math.max(96, Math.min(130, Math.round(height * 0.34)))
    : isPortrait
      ? Math.max(138, Math.min(182, Math.round(height * 0.24)))
      : Math.max(176, Math.min(220, Math.round(height * 0.28)));
  return { mode, dockH, dockY: height - dockH - dockMarginBottom };
}

describe("computeIkTurnOrder", () => {
  it("orders opponents cyclically clockwise starting after viewerSeatNo across 2, 4, 6, 8 players", () => {
    for (const total of [2, 4, 6, 8]) {
      const seats = makeSeats(total);
      const viewerSeatNo = Math.floor(total / 2);
      const res = computeIkTurnOrder(seats, 0, 1, viewerSeatNo);
      expect(res.viewerSeat.seatNo).toBe(viewerSeatNo);
      const expected = Array.from(
        { length: total - 1 },
        (_, i) => (viewerSeatNo + 1 + i) % total
      );
      expect(res.opponentsClockwise.map((s) => s.seatNo)).toEqual(expected);
    }
  });

  it("computes nextAliveSeatNo and turnRankBySeatNo in clockwise (1) and counter-clockwise (-1) directions", () => {
    const seats = makeSeats(6);

    const cw = computeIkTurnOrder(seats, 4, 1, 0);
    expect(cw.nextAliveSeatNo).toBe(5);
    expect(cw.orderedAliveTurnSeq).toEqual([4, 5, 0, 1, 2, 3]);
    expect(cw.turnRankBySeatNo.get(4)).toBe(1);
    expect(cw.turnRankBySeatNo.get(5)).toBe(2);
    expect(cw.turnRankBySeatNo.get(3)).toBe(6);

    const ccw = computeIkTurnOrder(seats, 1, -1, 0);
    expect(ccw.nextAliveSeatNo).toBe(0);
    expect(ccw.orderedAliveTurnSeq).toEqual([1, 0, 5, 4, 3, 2]);
    expect(ccw.turnRankBySeatNo.get(1)).toBe(1);
    expect(ccw.turnRankBySeatNo.get(0)).toBe(2);
    expect(ccw.turnRankBySeatNo.get(5)).toBe(3);
  });

  it("skips eliminated seats in both directions and excludes dead seats from ranks", () => {
    const seats = makeSeats(8, [2, 3, 7]);

    const cw = computeIkTurnOrder(seats, 1, 1, 0);
    expect(cw.nextAliveSeatNo).toBe(4);
    expect(cw.orderedAliveTurnSeq).toEqual([1, 4, 5, 6, 0]);
    expect(cw.turnRankBySeatNo.has(2)).toBe(false);
    expect(cw.turnRankBySeatNo.has(3)).toBe(false);
    expect(cw.turnRankBySeatNo.get(4)).toBe(2);

    const ccw = computeIkTurnOrder(seats, 0, -1, 4);
    expect(ccw.nextAliveSeatNo).toBe(6);
    expect(ccw.orderedAliveTurnSeq).toEqual([0, 6, 5, 4, 1]);
  });

  it("returns nextAliveSeatNo === null when only one alive player remains", () => {
    const seats = makeSeats(4, [0, 1, 3]);
    const res = computeIkTurnOrder(seats, 2, 1, 0);
    expect(res.nextAliveSeatNo).toBeNull();
    expect(res.orderedAliveTurnSeq).toEqual([2]);
  });
});

describe("computeIkTableSeatLayout", () => {
  const viewports = [
    { name: "Desktop 1280x720", width: 1280, height: 720, expectedMode: "desktop" },
    { name: "Mobile Portrait 375x667", width: 375, height: 667, expectedMode: "portrait" },
    { name: "Mobile Landscape 667x375", width: 667, height: 375, expectedMode: "landscape" },
  ] as const;

  for (const vp of viewports) {
    it(`places 2, 4, 6, and 8 players with zero overlap and full arena clearance on ${vp.name}`, () => {
      const { mode, dockH, dockY } = computeDockGeometry(vp.width, vp.height);
      expect(mode).toBe(vp.expectedMode);

      for (const playerCount of [2, 4, 6, 8]) {
        const seats = makeSeats(playerCount);
        const turnOrder = computeIkTurnOrder(seats, 0, 1, 0);
        const layout = computeIkTableSeatLayout(
          turnOrder.opponentsClockwise,
          vp.width,
          vp.height,
          dockY,
          dockH,
          mode
        );

        expect(layout.slots).toHaveLength(playerCount - 1);
        expect(layout.arenaRight - layout.arenaLeft).toBeGreaterThanOrEqual(240);
        expect(layout.topOppBottom).toBeLessThan(dockY - 90);

        // Bounds check: every slot sits strictly inside [0, width] x [0, dockY]
        for (const slot of layout.slots) {
          expect(slot.x).toBeGreaterThanOrEqual(0);
          expect(slot.y).toBeGreaterThanOrEqual(0);
          expect(slot.x + slot.w).toBeLessThanOrEqual(vp.width);
          expect(slot.y + slot.h).toBeLessThanOrEqual(dockY);
        }

        // Pairwise non-overlap check
        for (let i = 0; i < layout.slots.length; i++) {
          for (let j = i + 1; j < layout.slots.length; j++) {
            expect(rectsOverlap(layout.slots[i], layout.slots[j])).toBe(false);
          }
        }
      }
    });
  }
});
