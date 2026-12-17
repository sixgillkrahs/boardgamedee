import { describe, expect, it } from "vitest";
import {
  computeUnoHandLayout,
  computeUnoTableLayout,
  countUnoHandColors,
  getUnoViewportMode,
  sortUnoHand,
} from "./uno-layout";
import type { UnoCard } from "@/cartridges/uno";

describe("uno-layout", () => {
  it("computes non-overlapping opponent strip, center piles, and hand dock across Desktop, Portrait, and Landscape", () => {
    const viewports = [
      { w: 1440, h: 900, expectedMode: "desktop" },
      { w: 1024, h: 700, expectedMode: "desktop" },
      { w: 375, h: 667, expectedMode: "portrait" },
      { w: 430, h: 932, expectedMode: "portrait" },
      { w: 667, h: 330, expectedMode: "landscape" },
      { w: 844, h: 345, expectedMode: "landscape" },
    ] as const;

    for (const vp of viewports) {
      expect(getUnoViewportMode(vp.w, vp.h)).toBe(vp.expectedMode);

      for (const oppCount of [1, 3, 9]) {
        const layout = computeUnoTableLayout(vp.w, vp.h, oppCount);
        expect(layout.mode).toBe(vp.expectedMode);
        expect(layout.oppRects).toHaveLength(oppCount);

        // Every opponent seat fits horizontally inside viewport and above tableTop
        for (const r of layout.oppRects) {
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w).toBeLessThanOrEqual(vp.w);
          expect(r.y + r.h).toBeLessThanOrEqual(layout.oppAreaBottom);
        }
        expect(layout.oppAreaBottom).toBeLessThan(layout.tableTop);

        // Center draw & discard piles (+ count labels) stay cleanly inside [tableTop, tableBot]
        for (const pile of [layout.drawPile, layout.discardPile]) {
          expect(pile.x).toBeGreaterThanOrEqual(0);
          expect(pile.x + pile.w).toBeLessThanOrEqual(vp.w);
          expect(pile.y).toBeGreaterThanOrEqual(layout.tableTop);
          expect(pile.y + pile.h + 18).toBeLessThanOrEqual(layout.dockY);
        }

        // Hand dock fits at bottom within viewport bounds
        expect(layout.dockY).toBeGreaterThan(layout.oppAreaBottom);
        expect(layout.dockY + layout.dockH).toBe(vp.h);

        if (layout.showBanner) {
          expect(layout.bannerY).toBeGreaterThan(layout.oppAreaBottom + 10);
          expect(layout.bannerY).toBeLessThan(layout.drawPile.y - 10);
        }
      }
    }
  });

  it("enables horizontal hand scroll smoothly when holding many cards on narrow viewports", () => {
    const portraitTable = computeUnoTableLayout(375, 667, 3);
    const smallHand = computeUnoHandLayout({
      width: 375,
      dockY: portraitTable.dockY,
      dockH: portraitTable.dockH,
      dockHeaderH: portraitTable.dockHeaderH,
      cardCount: 7,
      isLandscape: portraitTable.isLandscape,
      isCompact: portraitTable.isCompact,
      scrollOffset: 0,
    });
    expect(smallHand.maxScroll).toBe(0);
    expect(smallHand.stepX).toBeGreaterThanOrEqual(24);
    expect(smallHand.canScrollLeft).toBe(false);
    expect(smallHand.canScrollRight).toBe(false);

    const bigHand = computeUnoHandLayout({
      width: 375,
      dockY: portraitTable.dockY,
      dockH: portraitTable.dockH,
      dockHeaderH: portraitTable.dockHeaderH,
      cardCount: 20,
      isLandscape: portraitTable.isLandscape,
      isCompact: portraitTable.isCompact,
      scrollOffset: 50,
    });
    expect(bigHand.stepX).toBe(24);
    expect(bigHand.maxScroll).toBeGreaterThan(0);
    expect(bigHand.scrollOffset).toBe(50);
    expect(bigHand.canScrollLeft).toBe(true);
    expect(bigHand.canScrollRight).toBe(true);

    // Clamps overflow scroll cleanly
    const clamped = computeUnoHandLayout({
      width: 375,
      dockY: portraitTable.dockY,
      dockH: portraitTable.dockH,
      dockHeaderH: portraitTable.dockHeaderH,
      cardCount: 20,
      isLandscape: portraitTable.isLandscape,
      isCompact: portraitTable.isCompact,
      scrollOffset: 99999,
    });
    expect(clamped.scrollOffset).toBe(clamped.maxScroll);
    expect(clamped.canScrollRight).toBe(false);
  });

  it("sorts hand canonically by color/value and counts active-side colors for wild selection", () => {
    const hand: UnoCard[] = [
      { id: "1", color: "wild", value: "wild_draw4" },
      { id: "2", color: "blue", value: "7" },
      { id: "3", color: "red", value: "9" },
      { id: "4", color: "red", value: "2" },
      { id: "5", color: "blue", value: "skip" },
    ];

    const sorted = sortUnoHand(hand, true);
    expect(sorted.map((c) => c.id)).toEqual(["4", "3", "2", "5", "1"]);
    expect(sortUnoHand(hand, false).map((c) => c.id)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);

    const counts = countUnoHandColors(hand, ["red", "yellow", "green", "blue"]);
    expect(counts).toEqual({ red: 2, yellow: 0, green: 0, blue: 2 });
  });
});
