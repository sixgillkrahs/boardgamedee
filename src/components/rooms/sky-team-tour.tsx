"use client";

import React, { useEffect, useId, useState } from "react";
import type {
  SkyTeamTourAnchors,
  SkyTeamTourRect,
} from "@/components/sky-team-canvas";

export interface SkyTeamTourStepDef {
  id: string;
  badge: string;
  title: string;
  body: string;
  tips: string[];
  anchorKey?: keyof SkyTeamTourAnchors;
  domSelector?: string;
}

export const SKY_TEAM_LOBBY_TOUR_STEPS: readonly SkyTeamTourStepDef[] = [
  {
    id: "lobby-roles",
    badge: "Sảnh chờ • Bước 1",
    title: "Chọn vai Cơ trưởng (Xanh) & Cơ phó (Cam)",
    body: "Sky Team là game hợp tác 2 người — hai bạn cùng thắng hoặc cùng thua. Cơ trưởng điều khiển Càng Hạ Cánh, Phanh và 1 ô Radio; Cơ phó điều khiển Cánh Tà và 2 ô Radio.",
    tips: [
      "Chủ phòng có thể bấm trực tiếp vào thẻ phi hành đoàn hoặc nút Đổi Vai Trò để hoán đổi ghế.",
      "Cần đúng 2 phi công (hoặc thêm 1 Bot làm đồng đội) để cất cánh.",
    ],
    anchorKey: "lobbyRoles",
  },
  {
    id: "lobby-controls",
    badge: "Sảnh chờ • Bước 2",
    title: "Chọn sân bay, độ khó & bắt đầu chuyến bay",
    body: "Mở phần Cấu hình ở thanh trên để chọn 1 trong 13 sân bay (từ Montréal cơ bản tới Düsseldorf Chuyên gia) và bật/tắt module Gió, Nhiên liệu, Thực tập sinh.",
    tips: [
      "Nếu mới làm quen, hãy giữ sân bay mặc định Montréal (YUL) 7 ô.",
      "Bấm Thêm Bot nếu bạn muốn luyện tập 1 mình trước khi rủ bạn bè.",
    ],
    domSelector: '[data-tour="st-lobby-sidebar"]',
  },
];

export const SKY_TEAM_MATCH_TOUR_STEPS: readonly SkyTeamTourStepDef[] = [
  {
    id: "overview",
    badge: "Cơ bản • 7 Vòng Hạ Cánh",
    title: "Mục tiêu & Nhịp một vòng bay Sky Team",
    body: "Hai bạn điều khiển máy bay hạ độ cao qua 7 vòng (6000 ft xuống 0 ft) để đáp an toàn xuống sân bay. Mỗi vòng có 2 pha:",
    tips: [
      "Pha Thảo luận: chat tự do để thống nhất kế hoạch vòng này (dọn máy bay, mở Càng/Tà, tiến mấy ô).",
      "Pha Đặt xúc xắc (Im lặng vô tuyến): mỗi người tung 4 viên bí mật và kênh chat sẽ bị khóa; hai bạn luân phiên đặt từng viên cho tới khi hết 8 viên.",
    ],
  },
  {
    id: "dice-tray",
    badge: "Khay Xúc Xắc",
    title: "Chạm chọn xúc xắc & đặt vào bảng điều khiển",
    body: "Đây là khay xúc xắc của bạn (đồng đội không thấy số của bạn). Khi tới lượt, chạm 1 viên xúc xắc — mọi ô hợp lệ trên buồng lái sẽ phát sáng xanh lá để bạn chạm đặt.",
    tips: [
      "Nếu còn 2 viên cuối mà chưa đặt Trục Cánh hoặc Động Cơ, game tự khóa các ô phụ để tránh quên ô bắt buộc.",
      "Bạn có thể chạm vào Token Tung Lại khi gặp bộ xúc xắc xấu để chọn tung lại các viên mong muốn.",
    ],
    anchorKey: "myDiceTray",
  },
  {
    id: "approach-track",
    badge: "Đường Tiếp Cận",
    title: "Theo dõi vị trí, mốc R1..R6 & máy bay cản đường",
    body: "Thanh Đường Tiếp Cận hiển thị toàn bộ quãng đường tới sân bay. Ô viền vàng là vị trí hiện tại của bạn, còn huy hiệu đỏ (×1, ×2, ×3) là số máy bay đang chắn ở từng ô.",
    tips: [
      "Không bao giờ được tăng tốc đi vào ô còn máy bay cản đường — va chạm sẽ thua ngay.",
      "Các nhãn R1..R6 chỉ chính xác số xúc xắc cần đặt vào Radio để dọn máy bay ở ô đó.",
    ],
    anchorKey: "approachTrack",
  },
  {
    id: "radio-slots",
    badge: "Radio Không Lưu",
    title: "Dọn máy bay cản đường bằng ô Radio",
    body: "Cơ trưởng có 1 ô Radio (trái trên) và Cơ phó có 2 ô Radio (phải trên). Đặt xúc xắc giá trị V vào Radio sẽ xóa 1 máy bay ở ô cách vị trí hiện tại đúng (V - 1) ô.",
    tips: [
      "Số 1 (R1) = dọn ngay ô đang đứng; số 2 (R2) = ô phía trước 1 bước; ... số 6 (R6) = cách 5 bước.",
      "Mỗi lần dùng Radio xóa 1 chiếc; nếu ô có 2–3 máy bay cần dọn nhiều lần.",
    ],
    anchorKey: "radioSlots",
  },
  {
    id: "axis-engine",
    badge: "2 Ô Bắt Buộc Mỗi Vòng",
    title: "Trục Cánh (cân bằng) & Động Cơ (tiến ô)",
    body: "Mỗi vòng cả hai phi công bắt buộc đặt đủ 1 viên vào Trục Cánh và 1 viên vào Động Cơ:",
    tips: [
      "Trục Cánh: nghiêng theo hiệu số 2 viên xúc xắc. Nếu nghiêng tới ±3 sẽ lật cánh và thua ngay!",
      "Động Cơ: tổng 2 viên ≤ Mốc Xanh tiến 0 ô; từ Mốc Xanh đến Mốc Cam tiến 1 ô; > Mốc Cam tiến 2 ô. Bay vượt quá sân bay (Overshoot) cũng thua ngay.",
    ],
    anchorKey: "axisAndEngine",
  },
  {
    id: "switches-zone",
    badge: "Hệ Thống Hạ Cánh",
    title: "Mở Càng Hạ Cánh, Cánh Tà & Lực Phanh",
    body: "Trước vòng hạ cánh 0 ft, hai bạn cần bật đủ toàn bộ công tắc an toàn hai bên và giữa bảng:",
    tips: [
      "Càng Hạ Cánh (Cơ trưởng, 3 công tắc 1–2 / 3–4 / 5–6): bật thứ tự bất kỳ, mỗi công tắc tăng Mốc Xanh +1.",
      "Cánh Tà (Cơ phó, 4 công tắc 1–2 -> 5–6): bắt buộc bật lần lượt từ trên xuống, mỗi công tắc tăng Mốc Cam +1.",
      "Phanh (Cơ trưởng, 2 -> 4 -> 6): bắt buộc bật theo thứ tự để nâng ngưỡng phanh khi chạm đất.",
    ],
    anchorKey: "switchesZone",
  },
  {
    id: "coffee-zone",
    badge: "Cà Phê (±1) & Độ Cao",
    title: "Tích Cà Phê chỉnh số xúc xắc & theo dõi Độ Cao",
    body: "Ô Cà Phê ở đáy bảng nhận mọi số 1–6 để lấy +1 ly Cà Phê (tối đa 3 ly). Khi đã chọn 1 viên xúc xắc, dùng thanh [-1] / [+1] phía trên khay để chỉnh số cho mọi ô (Trục Cánh, Động Cơ, Radio, Càng, Cánh Tà, Phanh, Nhiên Liệu).",
    tips: [
      "Mỗi khi hết 8 viên, độ cao tự hạ 1000 ft (các mốc có biểu tượng sẽ tặng thêm Token Tung Lại).",
      "Khi thanh Độ Cao chạm 0 ft là vòng hạ cánh cuối cùng!",
    ],
    anchorKey: "coffeeZone",
  },
  {
    id: "victory-checklist",
    badge: "Điều Kiện Chiến Thắng",
    title: "5 tiêu chí bắt buộc khi kết thúc vòng 0 ft",
    body: "Ở vòng cuối 0 ft, Động Cơ không còn đẩy máy bay tiến thêm ô mà dùng để kiểm tra Phanh. Cả hai chiến thắng khi đạt đủ cả 5 điều kiện cơ bản (cùng Thực Tập Sinh 6/6 và Nhiên Liệu ≥ 0 nếu bật module):",
    tips: [
      "1. Đang đứng đúng ô Sân bay và sạch hoàn toàn máy bay cản đường.",
      "2. Trục Cánh cân bằng hoàn hảo ở mức 0°.",
      "3. Đã bật đủ 3/3 Càng Hạ Cánh.",
      "4. Đã bật đủ 4/4 Cánh Tà.",
      "5. Tổng 2 xúc xắc Động Cơ (kèm Gió nếu bật) ≤ Lực Phanh đã mở.",
    ],
    anchorKey: "altitudeTrack",
  },
];

export interface SkyTeamSpotlightTourProps {
  open: boolean;
  steps: readonly SkyTeamTourStepDef[];
  anchorsRef: React.MutableRefObject<SkyTeamTourAnchors>;
  onClose: () => void;
}

export function SkyTeamSpotlightTour({
  open,
  steps,
  anchorsRef,
  onClose,
}: SkyTeamSpotlightTourProps) {
  const maskId = useId();
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<SkyTeamTourRect | null>(null);
  const [vp, setVp] = useState<{ w: number; h: number }>({ w: 1024, h: 768 });

  const safeIdx = Math.max(0, Math.min(steps.length - 1, stepIdx));
  const step = steps[safeIdx];

  const handleClose = () => {
    setStepIdx(0);
    onClose();
  };

  useEffect(() => {
    if (!open || !step) return;

    const measure = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });

      if (step.domSelector) {
        const el = document.querySelector(step.domSelector);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width > 4 && r.height > 4) {
            setTargetRect({ x: r.left, y: r.top, w: r.width, h: r.height });
            return;
          }
        }
      }

      if (step.anchorKey) {
        const a = anchorsRef.current[step.anchorKey];
        if (a && a.w > 4 && a.h > 4) {
          setTargetRect(a);
          return;
        }
      }
      setTargetRect(null);
    };

    const initTimer = window.setTimeout(measure, 0);
    const interval = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
      window.removeEventListener("resize", measure);
    };
  }, [open, step, anchorsRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStepIdx(0);
        onClose();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        if (safeIdx < steps.length - 1) setStepIdx(safeIdx + 1);
        else {
          setStepIdx(0);
          onClose();
        }
      } else if (e.key === "ArrowLeft" && safeIdx > 0) {
        setStepIdx(safeIdx - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, safeIdx, steps.length, onClose]);

  if (!open || !step) return null;

  const isShortLandscape = vp.h < 460;
  const pad = 6;
  const rx = targetRect ? Math.max(4, targetRect.x - pad) : 0;
  const ry = targetRect ? Math.max(4, targetRect.y - pad) : 0;
  const rw = targetRect ? Math.min(vp.w - rx - 4, targetRect.w + pad * 2) : 0;
  const rh = targetRect ? Math.min(vp.h - ry - 4, targetRect.h + pad * 2) : 0;

  const cardW = Math.min(isShortLandscape ? 320 : 370, vp.w - 20);
  const estCardH = isShortLandscape ? Math.min(245, vp.h - 20) : 250;

  let cardTop = Math.max(10, Math.round((vp.h - estCardH) / 2));
  let cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));

  if (targetRect) {
    const spaceRight = vp.w - (rx + rw);
    const spaceLeft = rx;
    const spaceBelow = vp.h - (ry + rh);
    const spaceAbove = ry;

    if (isShortLandscape) {
      // On short phone landscape screens, place side-by-side opposite the spotlight so nothing clips!
      if (spaceRight >= cardW + 14) {
        cardLeft = rx + rw + 10;
        cardTop = Math.max(10, Math.round((vp.h - estCardH) / 2));
      } else if (spaceLeft >= cardW + 14) {
        cardLeft = Math.max(10, rx - cardW - 10);
        cardTop = Math.max(10, Math.round((vp.h - estCardH) / 2));
      } else {
        cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));
        cardTop = Math.max(10, Math.round((vp.h - estCardH) / 2));
      }
    } else if (spaceBelow >= estCardH + 16) {
      cardTop = Math.min(vp.h - estCardH - 12, ry + rh + 12);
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
      cardTop = Math.max(10, Math.min(vp.h - estCardH - 12, ry));
    } else if (spaceLeft >= cardW + 16) {
      cardLeft = Math.max(10, rx - cardW - 12);
      cardTop = Math.max(10, Math.min(vp.h - estCardH - 12, ry));
    } else {
      cardTop = Math.max(10, vp.h - estCardH - 14);
      cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      <svg
        width={vp.w}
        height={vp.h}
        className="fixed inset-0 w-full h-full pointer-events-auto"
        onClick={handleClose}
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
            stroke="#38bdf8"
            strokeWidth={3}
          />
        )}
      </svg>

      <div
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardW,
          maxHeight: Math.max(180, vp.h - 20),
        }}
        onClick={(e) => e.stopPropagation()}
        className="fixed z-50 overflow-y-auto rounded-2xl border-2 border-sky-400/80 bg-slate-950/95 p-3.5 sm:p-4 shadow-2xl text-slate-100 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 rounded-full bg-sky-500/20 border border-sky-400/50 px-2 py-0.5 text-[10px] font-black text-sky-300">
              {safeIdx + 1}/{steps.length}
            </span>
            <span className="truncate text-[10.5px] font-extrabold uppercase tracking-wide text-amber-300">
              {step.badge}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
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
          <ul className="space-y-1 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-[11.5px] text-slate-200 leading-relaxed">
            {step.tips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-sky-400 font-black mt-0.5">-</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer disabled:cursor-not-allowed"
          >
            Quay lại
          </button>

          <div className="flex items-center gap-1">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Bước ${idx + 1}`}
                onClick={() => setStepIdx(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === safeIdx
                    ? "w-5 bg-sky-400"
                    : "w-2 bg-slate-600 hover:bg-slate-500"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (safeIdx < steps.length - 1) setStepIdx(safeIdx + 1);
              else handleClose();
            }}
            className="rounded-xl bg-sky-500 hover:bg-sky-400 px-3.5 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
          >
            {safeIdx < steps.length - 1 ? "Tiếp theo" : "Đã hiểu"}
          </button>
        </div>
      </div>
    </div>
  );
}
