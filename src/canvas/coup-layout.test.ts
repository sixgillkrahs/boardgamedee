import { describe, expect, it } from "vitest";
import {
  computeCoupExchangeModal,
  computeCoupLoseModal,
  computeCoupTableLayout,
  detectCoupLayoutMode,
} from "./coup-layout";

describe("coup-layout", () => {
  it("detects desktop, portrait, and landscape layout modes accurately", () => {
    expect(detectCoupLayoutMode(1088, 824)).toBe("desktop");
    expect(detectCoupLayoutMode(820, 700)).toBe("desktop");
    expect(detectCoupLayoutMode(380, 440)).toBe("portrait");
    expect(detectCoupLayoutMode(360, 520)).toBe("portrait");
    expect(detectCoupLayoutMode(566, 334)).toBe("landscape");
    expect(detectCoupLayoutMode(640, 340)).toBe("landscape");
  });

  const viewports: Array<{ name: string; w: number; h: number }> = [
    { name: "desktop-large", w: 1428, h: 837 },
    { name: "desktop-compact", w: 960, h: 620 },
    { name: "portrait-390", w: 384, h: 795 },
    { name: "portrait-360", w: 352, h: 580 },
    { name: "landscape-844", w: 830, h: 337 },
    { name: "landscape-667", w: 655, h: 320 },
  ];

  for (const vp of viewports) {
    for (const hasBottomDock of [false, true]) {
      for (const seatCount of [2, 3, 4, 5, 6]) {
        it(`keeps all ${seatCount} seats inside bounds, above bottom dock (${hasBottomDock}), and clear of banner at ${vp.name}`, () => {
          const layout = computeCoupTableLayout({
            width: vp.w,
            height: vp.h,
            seatCount,
            viewerIndex: 0,
            hasBanner: true,
            isMatch: true,
            hasBottomDock,
          });

          expect(layout.seats).toHaveLength(seatCount);
          const bannerBottom = layout.banner ? layout.banner.y + layout.banner.h : 0;
          const bottomCeiling = vp.h - layout.bottomDockReserve;

          for (const s of layout.seats) {
            expect(s.x - s.cardW).toBeGreaterThanOrEqual(0);
            expect(s.x + s.cardW).toBeLessThanOrEqual(vp.w);
            expect(s.y - s.cardH / 2).toBeGreaterThanOrEqual(bannerBottom);
            expect(s.y + s.cardH / 2).toBeLessThanOrEqual(bottomCeiling);
          }

          expect(layout.seats[0].y).toBeGreaterThanOrEqual(layout.centerY);
        });
      }
    }
  }

  it("fits Lose and Exchange modals cleanly without card-to-button overlap across tiny viewports", () => {
    for (const [w, h] of [
      [1088, 824],
      [382, 440],
      [566, 334],
      [420, 260],
    ] as const) {
      const lose = computeCoupLoseModal(w, h);
      expect(lose.modal.x).toBeGreaterThanOrEqual(0);
      expect(lose.modal.y).toBeGreaterThanOrEqual(0);
      expect(lose.modal.x + lose.modal.w).toBeLessThanOrEqual(w);
      expect(lose.modal.y + lose.modal.h).toBeLessThanOrEqual(h);
      for (const c of lose.cards) {
        expect(c.y).toBeGreaterThan(lose.subY);
        expect(c.y + c.h).toBeLessThan(lose.labelY);
        expect(lose.labelY).toBeLessThan(lose.modal.y + lose.modal.h);
      }

      for (const poolSize of [3, 4]) {
        const ex = computeCoupExchangeModal(w, h, poolSize);
        expect(ex.cards).toHaveLength(poolSize);
        expect(ex.modal.x).toBeGreaterThanOrEqual(0);
        expect(ex.modal.y).toBeGreaterThanOrEqual(0);
        expect(ex.modal.x + ex.modal.w).toBeLessThanOrEqual(w);
        expect(ex.modal.y + ex.modal.h).toBeLessThanOrEqual(h);
        for (const c of ex.cards) {
          expect(c.y).toBeGreaterThan(ex.subY);
          expect(c.y + c.h + ex.badgeH).toBeLessThanOrEqual(ex.confirmBtn.y + 1);
        }
        expect(ex.confirmBtn.y + ex.confirmBtn.h).toBeLessThan(
          ex.modal.y + ex.modal.h
        );
      }
    }
  });
});
