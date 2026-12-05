"use client";

import React, { useEffect, useState } from "react";
import type { CdTourAnchors, CdTourRect } from "@/components/citadels-duel-canvas";

export interface CdTourStep {
  id: string;
  title: string;
  body: string;
  domTarget?: string;
  canvasAnchor?: keyof CdTourAnchors;
}

export const CD_LOBBY_TOUR_STEPS: CdTourStep[] = [
  {
    id: "lobby-board",
    title: "Citadels Duel — Hoa Hồng Trắng vs Hoa Hồng Đen",
    body: "Hai kiến trúc sư đối đầu trên cùng một thành phố chung 4×4 và tranh giành quyền lực trên Bàn Hội đồng 9 ghế. Trận đấu kết thúc ngay khi ô công trình thứ 16 được xây dựng.",
    domTarget: "cd-lobby-preview",
  },
  {
    id: "lobby-sidebar",
    title: "Bắt đầu ván đấu 1v1",
    body: "Mời 1 người chơi khác hoặc thêm Bot AI, sau đó bấm Bắt đầu. Bạn có thể chỉnh vàng khởi đầu (3 hoặc 4 vàng) trong mục Cài đặt.",
    domTarget: "cd-lobby-sidebar",
  },
];

export const CD_MATCH_TOUR_STEPS: CdTourStep[] = [
  {
    id: "hud",
    title: "1. Chỉ số 2 phe & Điểm trực tiếp",
    body: "Theo dõi vàng trong kho cá nhân, số ghế Hội đồng và tổng điểm hiện tại của Hoa Hồng Trắng và Hoa Hồng Đen. Cuối trận: Điểm = Giá gốc các ô bạn sở hữu + Vàng trên ô + 1 điểm mỗi 2 ghế Hội đồng.",
    domTarget: "cd-hud",
  },
  {
    id: "city-grid",
    title: "2. Thành phố chung 4×4 & Thưởng kề màu",
    body: "Mọi công trình mới phải đặt kề cạnh ô đã có. Mỗi ô kề cùng màu thưởng ngay +1 vàng từ kho đặt trực tiếp lên ô vừa xây (hoặc +2 vàng nếu bạn sở hữu Thư Viện). Ô có tượng Cận Vệ Hoàng gia và 4 ô kề cạnh sẽ có viền vàng bảo vệ.",
    canvasAnchor: "cityGrid",
  },
  {
    id: "council-board",
    title: "3. Bàn Hội đồng 9 ghế",
    body: "Cuối mỗi vòng là Pha Mở Rộng: phe chiếm đa số ghế Hội đồng lập tức nhận +3 vàng và được xây 1 công trình; phe còn lại chọn nhận +2 vàng hoặc xây 1 công trình.",
    canvasAnchor: "councilBoard",
  },
  {
    id: "market",
    title: "4. Chợ 4 Công trình & 10 Công trình Tím",
    body: "Chạm 1 ô công trình trên Chợ rồi chạm ô trống phát sáng (+) trên thành phố để xây. Các công trình màu Tím có năng lực đặc biệt kích hoạt ngay khi xây hoặc bị động suốt trận.",
    domTarget: "cd-market",
  },
  {
    id: "characters",
    title: "5. Tuyển chọn & Kích hoạt 9 Nhân vật",
    body: "Mỗi vòng rút 8/9 nhân vật (1 lá úp bí mật). Mỗi người giữ 2 chuyền 2, rồi úp bỏ 1 để giữ 3 nhân vật thi đấu theo thứ tự 1 → 9 (Sát Thủ, Đạo Chích, Đức Vua, Viện Trưởng, Thương Gia, Kiến Trúc Sư, Nhà Ngoại Giao, Lãnh Chúa, Hoàng Hậu).",
    domTarget: "cd-characters",
  },
  {
    id: "actions",
    title: "6. Thanh điều khiển theo lượt",
    body: "Mọi hành động khả dụng ở bước hiện tại (gọi tên mục tiêu, dời Cận Vệ, chiếm ô, kết thúc xây dựng...) đều hiện gọn tại đây.",
    domTarget: "cd-actions",
  },
];

export function CitadelsDuelSpotlightTour({
  open,
  steps,
  anchorsRef,
  onClose,
}: {
  open: boolean;
  steps: CdTourStep[];
  anchorsRef: React.MutableRefObject<CdTourAnchors>;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<CdTourRect | null>(null);
  const [vp, setVp] = useState({ w: 1200, h: 800 });

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
      const cur = steps[stepIdx];
      if (!cur) return;

      if (cur.domTarget) {
        const el = document.querySelector(`[data-tour="${cur.domTarget}"]`);
        if (el) {
          const r = el.getBoundingClientRect();
          setRect({ x: r.left, y: r.top, w: r.width, h: r.height });
          return;
        }
      }
      if (cur.canvasAnchor) {
        const canvasEl = document.querySelector("[data-tour='cd-canvas'] canvas");
        const anchor = anchorsRef.current[cur.canvasAnchor];
        if (canvasEl && anchor) {
          const cr = canvasEl.getBoundingClientRect();
          setRect({
            x: cr.left + anchor.x,
            y: cr.top + anchor.y,
            w: anchor.w,
            h: anchor.h,
          });
          return;
        }
      }
      setRect(null);
    };

    measure();
    const id = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", measure);
    };
  }, [open, stepIdx, steps, anchorsRef]);

  if (!open) return null;
  const step = steps[stepIdx] ?? steps[0];
  if (!step) return null;

  const isShortLandscape = vp.h <= 500 && vp.w > vp.h;
  const tipW = Math.min(340, vp.w - 24);
  const tipH = isShortLandscape ? 168 : 196;

  let tipX = (vp.w - tipW) / 2;
  let tipY = (vp.h - tipH) / 2;

  if (rect) {
    if (isShortLandscape) {
      // Place beside target in short landscape so target & tooltip never overlap
      if (rect.x + rect.w + 14 + tipW <= vp.w - 8) {
        tipX = rect.x + rect.w + 14;
      } else if (rect.x - 14 - tipW >= 8) {
        tipX = rect.x - 14 - tipW;
      } else {
        tipX = Math.max(8, Math.min(vp.w - tipW - 8, rect.x));
      }
      tipY = Math.max(8, Math.min(vp.h - tipH - 8, rect.y + (rect.h - tipH) / 2));
    } else {
      tipX = Math.max(
        12,
        Math.min(vp.w - tipW - 12, rect.x + rect.w / 2 - tipW / 2)
      );
      if (rect.y + rect.h + 14 + tipH <= vp.h - 10) {
        tipY = rect.y + rect.h + 14;
      } else if (rect.y - 14 - tipH >= 10) {
        tipY = rect.y - 14 - tipH;
      } else {
        tipY = Math.max(12, vp.h - tipH - 12);
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      {/* Dark backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/75"
        onClick={onClose}
      />

      {/* Highlight cutout frame */}
      {rect && (
        <div
          className="fixed rounded-2xl border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.62)] pointer-events-none transition-all duration-200"
          style={{
            left: Math.max(4, rect.x - 4),
            top: Math.max(4, rect.y - 4),
            width: Math.min(vp.w - 8, rect.w + 8),
            height: Math.min(vp.h - 8, rect.h + 8),
          }}
        />
      )}

      {/* Tooltip card */}
      <div
        className="fixed z-10 rounded-2xl border-2 border-amber-400/80 bg-slate-900/98 p-3.5 shadow-2xl space-y-2.5 max-h-[90dvh] overflow-y-auto"
        style={{ left: tipX, top: tipY, width: tipW }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-black text-amber-300">
            Bước {stepIdx + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-bold text-slate-400 hover:text-white cursor-pointer"
          >
            Đóng
          </button>
        </div>
        <h4 className="text-sm font-black text-amber-200 leading-snug">
          {step.title}
        </h4>
        <p className="text-xs text-slate-200 leading-relaxed">{step.body}</p>
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
          >
            Trước
          </button>
          {stepIdx < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-black text-slate-950 cursor-pointer"
            >
              Tiếp theo
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-emerald-400 hover:bg-emerald-300 px-3 py-1 text-xs font-black text-slate-950 cursor-pointer"
            >
              Hoàn tất
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
