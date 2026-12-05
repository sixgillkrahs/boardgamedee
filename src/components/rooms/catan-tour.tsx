"use client";

import React, { useEffect, useState } from "react";
import type { CatanTourAnchors, CatanTourRect } from "@/components/catan-canvas";

export interface CatanTourStep {
  id: string;
  title: string;
  body: string;
  domTarget?: string;
  canvasAnchor?: keyof CatanTourAnchors;
}

export const CATAN_LOBBY_TOUR_STEPS: CatanTourStep[] = [
  {
    id: "lobby-island",
    title: "Catan — Khai Hoang Hòn Đảo 19 Ô Lục Giác",
    body: "Xây đường, lập làng, nâng cấp thành phố và thương lượng tài nguyên để trở thành người đầu tiên chạm mốc điểm chiến thắng (mặc định 10 điểm).",
    domTarget: "catan-lobby-preview",
  },
  {
    id: "lobby-sidebar",
    title: "Tạo ván 2–4 người hoặc đấu Bot AI",
    body: "Hỗ trợ 2–4 người chơi (khi chơi 2 người tự động bật biến thể 2P với 2 phe Trung lập). Bạn có thể chọn Bản đồ Tân thủ / Ngẫu nhiên, 8/10/12 điểm, Tên Cướp Thân Thiện và đồng hồ lượt trong Cài đặt.",
    domTarget: "catan-lobby-sidebar",
  },
];

export const CATAN_MATCH_TOUR_STEPS: CatanTourStep[] = [
  {
    id: "players",
    title: "1. Bảng Điểm & Danh Hiệu Đặc Biệt",
    body: "Theo dõi điểm công khai, số bài tài nguyên và 2 danh hiệu +2 điểm: Con Đường Dài Nhất (≥ 5 đường) và Quân Đội Lớn Nhất (≥ 3 Hiệp Sĩ) ngay trên thanh trên cùng của bàn cờ.",
    canvasAnchor: "players",
  },
  {
    id: "island",
    title: "2. Đảo 19 Ô Lục Giác & 9 Cảng Biển",
    body: "Các ô số đỏ 6 và 8 có xác suất ra cao nhất (5 chấm). Khi đến bước xây hoặc dời Cướp, các vị trí hợp lệ trên đảo sẽ phát sáng để bạn chạm đặt trực tiếp. Xây Làng sát Cảng để mở tỉ lệ đổi 3:1 hoặc 2:1.",
    canvasAnchor: "island",
  },
  {
    id: "resources",
    title: "3. 5 Token Tài Nguyên Của Bạn",
    body: "5 token tròn (Gỗ, Gạch, Cừu, Lúa, Quặng) hiển thị số lượng đang giữ và tỷ lệ đổi cảng ngay trong bàn cờ. Khi đổ xúc xắc, tài nguyên thu được sẽ bay thẳng về đúng token tương ứng; chạm vào từng token để xem thẻ chi tiết.",
    canvasAnchor: "resources",
  },
  {
    id: "trade",
    title: "4. Đổi Ngân Hàng / Cảng & Giao Dịch Người Chơi",
    body: "Chạm nút Giao dịch trên thanh bàn cờ để đổi nhanh 4:1 / 3:1 / 2:1 với Ngân hàng & Cảng, hoặc gửi đề nghị đổi bài với đối thủ (có Chấp nhận, Từ chối, Trả giá lại và Bot AI đánh giá kèo).",
    canvasAnchor: "trade",
  },
  {
    id: "actions",
    title: "5. Nút Hành Động Lượt & Xúc Xắc",
    body: "Bấm Tung 2 Xúc Xắc đầu lượt, chọn xây Đường / Làng / Thành phố, mở Thẻ Phát triển hoặc Kết thúc lượt ngay trong bàn cờ. Nếu ra số 7, ai giữ trên 7 lá sẽ bỏ đi một nửa và người đi lượt được dời Tên Cướp.",
    canvasAnchor: "actions",
  },
];

export function CatanSpotlightTour({
  open,
  steps,
  anchorsRef,
  onClose,
}: {
  open: boolean;
  steps: CatanTourStep[];
  anchorsRef: React.MutableRefObject<CatanTourAnchors>;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<CatanTourRect | null>(null);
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
        const canvasEl = document.querySelector("[data-tour='catan-canvas'] canvas");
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
      <div className="absolute inset-0 bg-slate-950/75" onClick={onClose} />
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
