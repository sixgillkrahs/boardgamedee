import { afterEach, describe, expect, it, vi } from "vitest";
import { PatchworkFxEngine } from "./patchwork-fx";

describe("PatchworkFxEngine flight masking and delayed landing FX", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hides newly bought board cells only while the flying patch is in transit", () => {
    const fx = new PatchworkFxEngine();
    const t0 = 1000;

    fx.spawnFlyingPatch({
      seatNo: 0,
      boardCells: [
        [2, 3],
        [2, 4],
        [3, 3],
      ],
      fromX: 120,
      fromY: 160,
      toX: 500,
      toY: 320,
      fromCellS: 18,
      toCellS: 28,
      cells: [
        [0, 0],
        [0, 1],
        [1, 0],
      ],
      fabric: "denim_sky",
      income: 1,
      theme: "classic",
      startMs: t0,
      durationMs: 920,
    });

    const hiddenMidFlight = fx.getHiddenBoardCells(0, t0 + 450);
    expect(hiddenMidFlight).not.toBeNull();
    expect(Array.from(hiddenMidFlight!)).toEqual(["2,3", "2,4", "3,3"]);

    // Unrelated seat has no hidden cells
    expect(fx.getHiddenBoardCells(1, t0 + 450)).toBeNull();

    // Right at landing time, static quilt cells become visible
    expect(fx.getHiddenBoardCells(0, t0 + 920)).toBeNull();
    expect(fx.getHiddenBoardCells(0, t0 + 1500)).toBeNull();
  });

  it("delays screen shake until the patch lands on the quilt board", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const fx = new PatchworkFxEngine();
    const t0 = 5000;

    fx.triggerShake(t0 + 920, 6, 340);

    // Zero shake while the patch is still flying
    expect(fx.getShakeOffset(t0 + 500)).toEqual({ dx: 0, dy: 0 });
    expect(fx.getShakeOffset(t0 + 919)).toEqual({ dx: 0, dy: 0 });

    // Active window [t0 + 920, t0 + 1260) shakes
    const atLanding = fx.getShakeOffset(t0 + 950);
    expect(atLanding.dx).toBeGreaterThan(0);
    expect(atLanding.dy).toBeGreaterThan(0);

    // Ends after duration
    expect(fx.getShakeOffset(t0 + 1260)).toEqual({ dx: 0, dy: 0 });
  });

  it("delays sew sparks until the flying patch arrives", () => {
    const fx = new PatchworkFxEngine();
    fx.spawnSewSparks([{ x: 100, y: 200 }], ["#fde047"], 920);

    // After 500ms (< 920ms), sparks are still waiting and unmoved
    fx.update(0.5);
    const internal = fx as unknown as {
      particles: { delay: number; x: number; y: number }[];
    };
    expect(internal.particles.length).toBe(6);
    expect(internal.particles.every((p) => p.delay > 0.4)).toBe(true);
    expect(internal.particles.every((p) => p.x === 100 && p.y === 200)).toBe(
      true
    );

    // After another 600ms (total 1100ms > 920ms), sparks burst outward
    fx.update(0.6);
    expect(internal.particles.every((p) => p.delay === 0)).toBe(true);
    expect(internal.particles.some((p) => p.x !== 100 || p.y !== 200)).toBe(
      true
    );
  });
});
