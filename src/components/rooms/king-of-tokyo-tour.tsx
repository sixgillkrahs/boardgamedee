"use client";

import React, { useEffect, useId, useState } from "react";
import type { KotTourAnchors, KotTourRect } from "@/components/king-of-tokyo-canvas";

export interface KotTourStepDef {
  id: string;
  badge: string;
  title: string;
  body: string;
  tips: string[];
  anchorKey?: keyof KotTourAnchors;
  domSelector?: string;
}

export const KOT_LOBBY_TOUR_STEPS: readonly KotTourStepDef[] = [
  {
    id: "kot-lobby-seats",
    badge: "Sảnh chờ • Bước 1",
    title: "Tập hợp 2–6 Quái thú & thêm Bot AI",
    body: "King of Tokyo hỗ trợ từ 2 đến 6 người chơi. Khi chơi từ 5–6 người, đấu trường sẽ tự động mở thêm vịnh Tokyo Bay song song với Tokyo City.",
    tips: [
      "Bạn có thể bấm Thêm Bot để đấu cùng Bot AI chiến thuật bất cứ lúc nào.",
      "Ngay khi bấm Bắt Đầu, mỗi người chơi sẽ tự chọn 1 trong 6 Kaiju yêu thích không trùng nhau.",
    ],
    domSelector: '[data-tour="kot-lobby-sidebar"]',
  },
  {
    id: "kot-lobby-config",
    badge: "Sảnh chờ • Bước 2",
    title: "Tùy chỉnh mục tiêu 20★ / 15★ & hẹn giờ phản ứng",
    body: "Chủ phòng mở biểu tượng Cấu hình trên thanh tiêu đề để chọn mức điểm thắng (20★ chuẩn hoặc 15★ đánh nhanh) và thời gian cửa sổ phản ứng (15s / 30s / Tắt).",
    tips: [
      "Cửa sổ phản ứng chỉ tự bật khi có người cần chọn Ở lại/Rút Tokyo hoặc đang giữ thẻ phản ứng hợp lệ.",
    ],
  },
];

export const KOT_MATCH_TOUR_STEPS: readonly KotTourStepDef[] = [
  {
    id: "kot-goal",
    badge: "Cơ bản • 2 Cách Thắng",
    title: "Mục tiêu trở thành Vua Tokyo",
    body: "Chiến thắng ngay khi bạn đạt đủ 20★ (hoặc 15★ ở chế độ nhanh) mà vẫn còn sống, HOẶC trở thành quái thú duy nhất sống sót trên đấu trường.",
    tips: [
      "Mỗi lượt gồm 3 bước gọn: Tung & giữ xúc xắc (tối đa 3 lần) -> Giải quyết điểm/sát thương/Tokyo -> Mua thẻ Power bằng Năng lượng.",
    ],
  },
  {
    id: "kot-arena",
    badge: "Đấu trường Tokyo",
    title: "Chiếm giữ Tokyo City & Tokyo Bay",
    body: "Đứng trong Tokyo giúp bạn kiếm sao cực nhanh (+1★ khi tiến vào, +2★ mỗi đầu lượt còn trụ lại), nhưng bạn KHÔNG thể hồi máu bằng mặt Tim khi đang ở trong Tokyo.",
    tips: [
      "Người trong Tokyo tung Vuốt đánh TẤT CẢ mọi đối thủ bên ngoài; người ngoài Tokyo tung Vuốt đánh người trong Tokyo.",
      "Khi bị đánh trong Tokyo, bạn được quyền chọn Ở lại cố thủ hoặc Rút khỏi Tokyo nhường chỗ cho kẻ tấn công.",
    ],
    anchorKey: "tokyoArena",
  },
  {
    id: "kot-dice",
    badge: "6–8 Xúc Xắc",
    title: "Chạm giữ xúc xắc & tung lại tối đa 3 lần",
    body: "Chạm trực tiếp vào từng viên xúc xắc để khóa (GIỮ) hoặc mở khóa trước khi bấm Tung lại:",
    tips: [
      "Bộ ba số giống nhau (1-1-1, 2-2-2, 3-3-3) cho 1★ / 2★ / 3★ (+1★ cho mỗi viên cùng số dư thêm).",
      "Vuốt: gây 1 sát thương | Tim: hồi +1 Máu (ngoài Tokyo) hoặc giải Độc/Thu nhỏ | Sét: nhận +1 Năng lượng.",
    ],
    anchorKey: "diceTray",
  },
  {
    id: "kot-shop",
    badge: "66 Thẻ Power Cards",
    title: "Chợ 3 thẻ Power & nút Quét Chợ (2⚡)",
    body: "Dùng Năng lượng (⚡) trong pha Mua để sở hữu thẻ Giữ (Keep — hiệu ứng vĩnh viễn) hoặc thẻ Bỏ (Discard — kích hoạt ngay). Bạn có thể trả 2⚡ để thay toàn bộ 3 thẻ mới.",
    tips: [
      "Chạm vào bất kỳ thẻ nào trên Chợ hoặc trên tay đối thủ để đọc đầy đủ hiệu ứng tiếng Việt.",
      "Chú ý các thẻ đặc biệt như Đôi Cánh, Ngụy Trang, Hồi Phục Siêu Tốc, Kẻ Cơ Hội và Nó Có Con Nhỏ!",
    ],
    domSelector: '[data-tour="kot-shop"]',
  },
  {
    id: "kot-players",
    badge: "Bảng Quái Thú",
    title: "Theo dõi Máu, Điểm ★, Năng lượng & Token trạng thái",
    body: "Thanh quái thú hiển thị đầy đủ chỉ số, thẻ Keep đang giữ và các token Độc (-1 HP cuối lượt), Thu nhỏ (-1 xúc xắc), Khói (+1 tung lại) của từng người chơi.",
    tips: [
      "Khi bạn sở hữu Xúc Tu Ký Sinh, Mimic hoặc Tia Trị Thương, hãy chạm trực tiếp vào thẻ/quái thú đối thủ ngay trên thanh này.",
    ],
    domSelector: '[data-tour="kot-players"]',
  },
  {
    id: "kot-actions",
    badge: "Thanh Hành Động",
    title: "Tung lại, Chốt xúc xắc & Phản ứng nhanh",
    body: "Mọi nút thao tác hợp lệ cho bước hiện tại (Tung lại, Chốt, Ở lại/Rút Tokyo, kích hoạt Đôi Cánh/Ngụy Trang, Kết thúc lượt) đều nằm gọn tại thanh điều khiển này.",
    tips: [
      "Nếu không ai có thẻ phản ứng, lượt chơi sẽ tự trôi mượt mà không cần chờ bấm thừa.",
    ],
    domSelector: '[data-tour="kot-actions"]',
  },
];

export interface KingOfTokyoSpotlightTourProps {
  open: boolean;
  steps: readonly KotTourStepDef[];
  anchorsRef: React.MutableRefObject<KotTourAnchors>;
  onClose: () => void;
}

export function KingOfTokyoSpotlightTour({
  open,
  steps,
  anchorsRef,
  onClose,
}: KingOfTokyoSpotlightTourProps) {
  const maskId = useId();
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<KotTourRect | null>(null);
  const [vp, setVp] = useState<{ w: number; h: number }>({ w: 1024, h: 768 });

  const safeIdx = Math.max(0, Math.min(steps.length - 1, stepIdx));
  const step = steps[safeIdx];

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

    const t0 = window.setTimeout(measure, 0);
    const interval = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(interval);
      window.removeEventListener("resize", measure);
    };
  }, [open, step, anchorsRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "Enter") {
        if (safeIdx < steps.length - 1) setStepIdx(safeIdx + 1);
        else onClose();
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
  const estCardH = isShortLandscape ? Math.min(235, vp.h - 20) : 245;

  let cardTop = Math.max(10, Math.round((vp.h - estCardH) / 2));
  let cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));

  if (targetRect) {
    const spaceRight = vp.w - (rx + rw);
    const spaceLeft = rx;
    const spaceBelow = vp.h - (ry + rh);
    const spaceAbove = ry;

    if (isShortLandscape) {
      if (spaceRight >= cardW + 14) {
        cardLeft = rx + rw + 10;
      } else if (spaceLeft >= cardW + 14) {
        cardLeft = Math.max(10, rx - cardW - 10);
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
    }
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      <svg
        width={vp.w}
        height={vp.h}
        className="fixed inset-0 w-full h-full pointer-events-auto"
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
            stroke="#fb7185"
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
        className="fixed z-50 overflow-y-auto rounded-2xl border-2 border-rose-400/80 bg-slate-950/95 p-3.5 sm:p-4 shadow-2xl text-slate-100 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 rounded-full bg-rose-500/20 border border-rose-400/50 px-2 py-0.5 text-[10px] font-black text-rose-300">
              {safeIdx + 1}/{steps.length}
            </span>
            <span className="truncate text-[10.5px] font-extrabold uppercase tracking-wide text-amber-300">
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
          <ul className="space-y-1 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-[11.5px] text-slate-200 leading-relaxed">
            {step.tips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-rose-400 font-black mt-0.5">-</span>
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
                    ? "w-5 bg-rose-400"
                    : "w-2 bg-slate-600 hover:bg-slate-500"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (safeIdx < steps.length - 1) setStepIdx(safeIdx + 1);
              else onClose();
            }}
            className="rounded-xl bg-rose-500 hover:bg-rose-400 px-3.5 py-1.5 text-xs font-black text-white cursor-pointer"
          >
            {safeIdx < steps.length - 1 ? "Tiếp theo" : "Đã hiểu"}
          </button>
        </div>
      </div>
    </div>
  );
}
