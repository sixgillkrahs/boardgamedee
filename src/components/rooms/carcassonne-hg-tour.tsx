"use client";

import React, { useEffect, useId, useState } from "react";
import type { HgTourAnchors, HgTourRect } from "@/components/carcassonne-hg-canvas";

export interface HgTourStepDef {
  id: string;
  badge: string;
  title: string;
  body: string;
  tips: string[];
  anchorKey?: keyof HgTourAnchors;
}

export const HG_LOBBY_TOUR_STEPS: readonly HgTourStepDef[] = [
  {
    id: "lobby-tribes",
    badge: "Sảnh Chờ • Bước 1",
    title: "Chọn Bộ Lạc (2–5 người chơi)",
    body: "Mỗi người chơi điều khiển 1 bộ lạc gồm 6 Thành viên đứng (đặt vào Rừng, Sông hoặc nằm làm Thợ Săn trên Đồng cỏ) và 3 Chòi Cá (đặt vào Hệ thống sông).",
    tips: [
      "Mảnh khởi đầu có sẵn Rừng Đá Dựng và Hồ Cá ở giữa bàn.",
      "Bạn có thể bấm Thêm Bot để tập chơi hoặc ghép cùng bạn bè tối đa 5 người.",
    ],
    anchorKey: "lobbySeats",
  },
  {
    id: "lobby-config",
    badge: "Sảnh Chờ • Bước 2",
    title: "Mảnh Menhir Đặc Biệt & Bắt Đầu",
    body: "Khi hoàn thành một khu Rừng có tảng Đá Dựng (Menhir), bạn được thưởng rút thêm ngay 1 trong 16 mảnh Menhir đặc biệt (Bè gỗ, Lửa rừng, Bẫy thú, Thầy Pháp...).",
    tips: [
      "Bấm biểu tượng Cấu hình trên thanh tiêu đề nếu muốn bật/tắt module Menhir, Chòi Cá hoặc Thợ Săn.",
      "Nhấn Bắt Đầu Chơi để khai cuộc săn bắt hái lượm!",
    ],
  },
];

export const HG_MATCH_TOUR_STEPS: readonly HgTourStepDef[] = [
  {
    id: "match-flow",
    badge: "Nhịp Lượt Chơi",
    title: "3 Bước Mỗi Lượt: Rút → Đặt Mảnh → Đặt Quân",
    body: "Đến lượt mình, bạn rút 1 mảnh đất, xoay khớp mép (Rừng-Rừng, Sông-Sông, Cỏ-Cỏ) rồi chọn đặt Thành viên hoặc Chòi Cá lên chính mảnh vừa đặt.",
    tips: [
      "Rừng hoàn chỉnh: +2đ/mảnh (+3đ nếu có Nấm). Rừng có Đá Dựng giúp rút thêm 1 mảnh Menhir!",
      "Đoạn Sông hoàn chỉnh giữa 2 Hồ: +1đ/mảnh + 1đ mỗi con Cá ở 2 đầu Hồ.",
    ],
  },
  {
    id: "match-scoreboard",
    badge: "Bảng Điểm Bộ Lạc",
    title: "Theo dõi Điểm số, Thành viên (♟) & Chòi Cá (⛺)",
    body: "Mỗi bảng tên hiển thị điểm hiện tại, số Thành viên (tối đa 6) và số Chòi Cá (tối đa 3) còn lại trong tay. Viền vàng báo hiệu người đang tới lượt.",
    tips: [
      "Thành viên đặt vào Rừng/Sông sẽ quay về tay ngay khi khu đó hoàn thành.",
      "Thợ Săn (nằm ở Đồng cỏ) và Chòi Cá (ở Sông/Hồ) ở lại tới cuối trận!",
    ],
    anchorKey: "scoreboard",
  },
  {
    id: "match-drawpile",
    badge: "Chồng Mảnh Đất",
    title: "Chồng Mảnh Chính & Mảnh Menhir Thưởng",
    body: "Góc bảng thao tác hiển thị mảnh vừa rút hoặc chồng mảnh còn lại. Khi bạn kích hoạt phần thưởng Đá Dựng (Menhir), chồng mảnh chuyển sang mặt vàng sáng để rút mảnh Menhir!",
    tips: [
      "Bấm Rút Mảnh Đất (hoặc phím Space trên máy tính) để rút nhanh.",
      "Một số mảnh Menhir kích hoạt hiệu ứng tức thì: Thuyền độc mộc (+2đ/hồ), Lửa rừng (đuổi toàn bộ Hổ), Thầy Pháp (thu hồi 1 quân).",
    ],
    anchorKey: "drawPile",
  },
  {
    id: "match-board",
    badge: "Thảo Nguyên & Sông Hồ",
    title: "Cách ăn điểm Cuối Trận: Chòi Cá & Thợ Săn",
    body: "Khi hết chồng mảnh chính, ván đấu tổng kết điểm trên từng Hệ thống sông (nhiều Chòi Cá nhất ăn toàn bộ Cá trong hệ thống) và từng Đồng cỏ liên thông:",
    tips: [
      "Thợ Săn Đồng cỏ: Ma Mút +3đ, Bò Rừng +2đ, Hươu +1đ — mỗi con Hổ cắn mất 1 con Hươu!",
      "Lửa rừng (Wildfire) xua toàn bộ Hổ trên đồng cỏ đó; Bẫy Hố (Pit Trap) nhân đôi 2x điểm thú của 8 ô xung quanh.",
    ],
    anchorKey: "boardCenter",
  },
  {
    id: "match-controls",
    badge: "Bảng Thao Tác & Bản Đồ",
    title: "Xoay, Đặt, Thu Hồi Shaman & Ping Đồng Đội",
    body: "Chạm vào ô sáng trên bàn để đặt thử mảnh, bấm Xoay ↻ (hoặc R) để chỉnh hướng và bấm Đặt ✓. Nếu vừa đặt mảnh có biểu tượng 🔮 Pháp sư, bạn có thể bấm vào vòng tím quanh quân mình để thu hồi!",
    tips: [
      "Dùng nút 📍 Ping bản đồ (hoặc giữ Alt+Click) để chỉ vị trí và trêu bạn chơi.",
      "Kéo thả để di chuyển bàn cờ, chụm 2 ngón tay hoặc lăn chuột để phóng to/thu nhỏ.",
    ],
    anchorKey: "actionPanel",
  },
];

export interface CarcassonneHgTourProps {
  open: boolean;
  isLobby: boolean;
  anchorsRef: React.MutableRefObject<HgTourAnchors>;
  canvasBoxRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

export function CarcassonneHgTour({
  open,
  isLobby,
  anchorsRef,
  canvasBoxRef,
  onClose,
}: CarcassonneHgTourProps) {
  const steps = isLobby ? HG_LOBBY_TOUR_STEPS : HG_MATCH_TOUR_STEPS;
  const [stepIdx, setStepIdx] = useState(0);
  const [vp, setVp] = useState({ w: 1280, h: 720 });
  const [targetRect, setTargetRect] = useState<HgTourRect | null>(null);
  const maskId = useId();

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open, isLobby]);

  useEffect(() => {
    if (!open) return;
    const sync = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
      const curStep = steps[Math.min(stepIdx, steps.length - 1)];
      if (!curStep?.anchorKey) {
        setTargetRect(null);
        return;
      }
      const localRect = anchorsRef.current[curStep.anchorKey];
      const box = canvasBoxRef.current?.getBoundingClientRect();
      if (localRect && box) {
        setTargetRect({
          x: Math.round(box.left + localRect.x),
          y: Math.round(box.top + localRect.y),
          width: Math.round(localRect.width),
          height: Math.round(localRect.height),
        });
      } else {
        setTargetRect(null);
      }
    };
    sync();
    const id = window.setInterval(sync, 180);
    window.addEventListener("resize", sync);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", sync);
    };
  }, [open, stepIdx, steps, anchorsRef, canvasBoxRef]);

  if (!open) return null;

  const safeIdx = Math.min(stepIdx, steps.length - 1);
  const step = steps[safeIdx];
  const isLandscape = vp.h <= 500;
  const cardW = isLandscape
    ? Math.min(360, vp.w - 24)
    : Math.min(370, vp.w - 20);
  const estCardH = isLandscape ? 236 : 265;

  const rx = targetRect ? Math.max(4, targetRect.x - 4) : 0;
  const ry = targetRect ? Math.max(4, targetRect.y - 4) : 0;
  const rw = targetRect
    ? Math.min(vp.w - rx - 4, targetRect.width + 8)
    : 0;
  const rh = targetRect
    ? Math.min(vp.h - ry - 4, targetRect.height + 8)
    : 0;

  let cardTop = Math.max(
    8,
    Math.min(vp.h - estCardH - 10, Math.round((vp.h - estCardH) / 2))
  );
  let cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));

  if (targetRect) {
    const spaceBelow = vp.h - (ry + rh);
    const spaceAbove = ry;
    const spaceRight = vp.w - (rx + rw);
    const spaceLeft = rx;

    if (isLandscape) {
      if (spaceLeft >= cardW + 16) {
        cardLeft = rx - cardW - 12;
        cardTop = Math.max(8, Math.min(vp.h - estCardH - 8, ry));
      } else if (spaceRight >= cardW + 16) {
        cardLeft = rx + rw + 12;
        cardTop = Math.max(8, Math.min(vp.h - estCardH - 8, ry));
      } else if (spaceBelow >= 170) {
        cardTop = ry + rh + 10;
        cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));
      } else {
        cardTop = 8;
        cardLeft = 10;
      }
    } else if (spaceBelow >= estCardH + 16) {
      cardTop = ry + rh + 12;
      cardLeft = Math.max(
        10,
        Math.min(vp.w - cardW - 10, Math.round(rx + rw / 2 - cardW / 2))
      );
    } else if (spaceAbove >= estCardH + 16) {
      cardTop = Math.max(10, ry - estCardH - 12);
      cardLeft = Math.max(
        10,
        Math.min(vp.w - cardW - 10, Math.round(rx + rw / 2 - cardW / 2))
      );
    } else if (spaceRight >= cardW + 16) {
      cardLeft = rx + rw + 12;
      cardTop = Math.max(10, Math.min(vp.h - estCardH - 10, ry));
    } else if (spaceLeft >= cardW + 16) {
      cardLeft = Math.max(10, rx - cardW - 12);
      cardTop = Math.max(10, Math.min(vp.h - estCardH - 10, ry));
    } else {
      cardTop = Math.max(10, vp.h - estCardH - 14);
      cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto" role="dialog" aria-label="Hướng dẫn Carcassonne Thợ Săn & Hái Lượm">
      <svg
        width={vp.w}
        height={vp.h}
        className="fixed inset-0 h-full w-full pointer-events-auto"
        onClick={onClose}
      >
        <defs>
          <mask id={maskId}>
            <rect width={vp.w} height={vp.h} fill="white" />
            {targetRect && (
              <rect
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                rx={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width={vp.w}
          height={vp.h}
          fill="rgba(2, 6, 23, 0.78)"
          mask={`url(#${maskId})`}
        />
        {targetRect && (
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            rx={12}
            fill="none"
            stroke="#facc15"
            strokeWidth={3}
          />
        )}
      </svg>

      <div
        style={{
          top: Math.max(8, Math.min(cardTop, vp.h - (isLandscape ? 250 : 280))),
          left: cardLeft,
          width: cardW,
          maxHeight: Math.max(170, vp.h - 16),
        }}
        onClick={(e) => e.stopPropagation()}
        className={`fixed z-50 overflow-y-auto rounded-2xl border-2 border-amber-400/80 bg-slate-950/95 shadow-2xl text-slate-100 ${
          isLandscape ? "p-3 space-y-1.5" : "p-3.5 sm:p-4 space-y-2.5"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 rounded-full bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-black text-amber-300">
              {safeIdx + 1}/{steps.length}
            </span>
            <span className="truncate text-[10.5px] font-extrabold uppercase tracking-wide text-emerald-300">
              {step.badge}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-xs font-bold text-slate-300 cursor-pointer"
          >
            Đóng
          </button>
        </div>

        <h4 className="text-sm font-black text-white leading-snug">
          {step.title}
        </h4>
        <p className="text-xs text-slate-300 leading-relaxed">{step.body}</p>

        {step.tips.length > 0 && (
          <ul className="space-y-1 rounded-xl border border-slate-800 bg-slate-900/85 p-2.5 text-[11.5px] text-slate-200 leading-relaxed">
            {step.tips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-amber-400 font-black mt-0.5">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="min-h-[36px] rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            ← Trước
          </button>
          <button
            type="button"
            onClick={() => {
              if (safeIdx >= steps.length - 1) onClose();
              else setStepIdx((i) => Math.min(steps.length - 1, i + 1));
            }}
            className="min-h-[36px] rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
          >
            {safeIdx >= steps.length - 1 ? "Hoàn tất ✓" : "Tiếp theo →"}
          </button>
        </div>
      </div>
    </div>
  );
}
