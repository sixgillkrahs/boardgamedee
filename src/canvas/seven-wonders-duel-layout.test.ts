import { describe, expect, it } from "vitest";
import {
  sevenWondersDuelCartridge,
  type SwdPlayerView,
} from "@/cartridges/seven-wonders-duel";
import {
  clampSwdTooltipPosition,
  computeSwdRenderCache,
  computeSwdTableLayout,
  detectSwdLayoutMode,
  type SwdRect,
} from "./seven-wonders-duel-layout";

function overlaps(a: SwdRect, b: SwdRect, tol = 0.5): boolean {
  return (
    a.x < b.x + b.w - tol &&
    a.x + a.w > b.x + tol &&
    a.y < b.y + b.h - tol &&
    a.y + a.h > b.y + tol
  );
}

function insideViewport(r: SwdRect, w: number, h: number, tol = 1): boolean {
  return (
    r.x >= -tol &&
    r.y >= -tol &&
    r.x + r.w <= w + tol &&
    r.y + r.h <= h + tol
  );
}

describe("seven-wonders-duel-layout", () => {
  it("detects desktop, portrait, and landscape modes strictly", () => {
    expect(detectSwdLayoutMode(1440, 900)).toBe("desktop");
    expect(detectSwdLayoutMode(1280, 800)).toBe("desktop");
    expect(detectSwdLayoutMode(390, 844)).toBe("portrait");
    expect(detectSwdLayoutMode(360, 640)).toBe("portrait");
    expect(detectSwdLayoutMode(768, 1024)).toBe("portrait");
    expect(detectSwdLayoutMode(844, 390)).toBe("landscape");
    expect(detectSwdLayoutMode(667, 375)).toBe("landscape");
    expect(detectSwdLayoutMode(932, 430)).toBe("landscape");
  });

  const viewports: Array<{ name: string; w: number; h: number }> = [
    { name: "desktop-1440", w: 1440, h: 900 },
    { name: "desktop-1024", w: 1024, h: 700 },
    { name: "portrait-390", w: 390, h: 844 },
    { name: "portrait-360", w: 360, h: 640 },
    { name: "landscape-844", w: 844, h: 390 },
    { name: "landscape-667", w: 667, h: 375 },
  ];

  for (const vp of viewports) {
    for (const hasPantheon of [true, false]) {
      for (const age of [1, 3] as const) {
        for (const hasSelection of [false, true]) {
          it(`produces non-overlapping bounded layout for ${vp.name} (pantheon=${hasPantheon}, age=${age}, sel=${hasSelection})`, () => {
            const layout = computeSwdTableLayout({
              width: vp.w,
              height: vp.h,
              age,
              maxRow: 4,
              hasPantheon,
              hasSelection,
              viewerWonderCount: 4,
              oppWonderCount: 4,
            });

            const zones: SwdRect[] = [
              layout.viewerHud,
              layout.opponentHud,
              layout.board,
              layout.stage,
              ...layout.viewerWonders,
              ...layout.opponentWonders,
            ];
            if (layout.pantheonBar) {
              zones.push(layout.pantheonBar);
            }

            for (const z of zones) {
              expect(z.w).toBeGreaterThan(0);
              expect(z.h).toBeGreaterThan(0);
              expect(insideViewport(z, vp.w, vp.h)).toBe(true);
            }

            // Ensure core zones never overlap each other
            for (let i = 0; i < zones.length; i++) {
              for (let j = i + 1; j < zones.length; j++) {
                expect(overlaps(zones[i], zones[j])).toBe(false);
              }
            }

            // Pyramid height must stay inside stage bounds
            const pyramidBottom = layout.originY + 4 * layout.rowStepY + layout.cardH;
            expect(pyramidBottom).toBeLessThanOrEqual(layout.stage.y + layout.stage.h + 1.5);
            expect(layout.cardW).toBeGreaterThanOrEqual(24);
          });
        }
      }
    }
  }

  it("computes per-snapshot SwdRenderCache cleanly with precomputed quotes", () => {
    const initial = sevenWondersDuelCartridge.createInitialState({
      config: {
        draftMode: "random",
        pantheon: true,
        timers: { turnSeconds: 90, draftSeconds: 45 },
      },
      seats: [
        { seatNo: 1, actorId: "a1", displayName: "P1", connected: true },
        { seatNo: 2, actorId: "a2", displayName: "P2", connected: true },
      ],
      nowMs: 1000,
    });
    const view = sevenWondersDuelCartridge.projectView({
      state: initial.state,
      viewerSeatNo: 1,
    }) as SwdPlayerView;

    const cache = computeSwdRenderCache(view, true);
    expect(cache.viewerPlayer.seatNo).toBe(1);
    expect(cache.opponentPlayer.seatNo).toBe(2);
    expect(cache.sortedSlots.length).toBe(view.pyramid.length);
    // Accessible slots in row 4 should have cached quotes
    const accessibleSlots = view.pyramid.filter((s) => s.accessible && !s.taken);
    expect(cache.cardQuotes.size).toBe(accessibleSlots.length);
    expect(cache.wonderQuotes.size).toBe(view.players[0].wonders.length);
  });

  it("clamps inspect tooltip inside viewport in all modes", () => {
    for (const mode of ["desktop", "portrait", "landscape"] as const) {
      const w = mode === "portrait" ? 390 : 844;
      const h = mode === "landscape" ? 390 : 844;
      const topLeft = clampSwdTooltipPosition({
        x: 0,
        y: 0,
        containerW: w,
        containerH: h,
        tooltipW: 250,
        tooltipH: 105,
        mode,
      });
      expect(topLeft.left).toBeGreaterThanOrEqual(8);
      expect(topLeft.top).toBeGreaterThanOrEqual(8);

      const botRight = clampSwdTooltipPosition({
        x: w,
        y: h,
        containerW: w,
        containerH: h,
        tooltipW: 250,
        tooltipH: 105,
        mode,
      });
      expect(botRight.left + 250).toBeLessThanOrEqual(w - 8);
      expect(botRight.top + 105).toBeLessThanOrEqual(h - 8);
    }
  });
});
