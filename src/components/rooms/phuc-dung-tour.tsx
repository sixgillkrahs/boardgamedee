"use client";

import React, { useEffect, useId, useState } from "react";
import type {
  PhucDungTourAnchors,
  PhucDungTourRect,
} from "@/components/phuc-dung-canvas";

export interface PhucDungTourStepDef {
  id: string;
  badge: string;
  title: string;
  body: string;
  tips: string[];
  anchorKey?: keyof PhucDungTourAnchors;
}

export const PHUC_DUNG_LOBBY_TOUR_STEPS: readonly PhucDungTourStepDef[] = [
  {
    id: "lobby-seats",
    badge: "Sảnh Chờ • Bước 1",
    title: "Chọn Đơn Vị Thi Công (2–4 người)",
    body: "Mỗi người bắt đầu với 3 Nhân công sẵn sàng (thêm 2 Nhân công mở khóa trên Khu Vực Phát Triển) và 2 Thẻ Quản Lý bí mật trên tay.",
    tips: [
      "Bấm Thêm Bot để luyện chiến thuật solo hoặc đấu cùng 2–4 người chơi.",
      "Mỗi ván kéo dài 3 vòng lịch sử: 2019–2020, 2021–2022 và 2023–2024.",
    ],
    anchorKey: "lobbySeats",
  },
  {
    id: "lobby-setup",
    badge: "Sảnh Chờ • Bước 2",
    title: "Bố Cục Chuẩn & Biến Đổi",
    body: "Chủ phòng có thể chọn Bố cục Chuẩn hoặc Bố cục Biến đổi (xoay và đảo vị trí 4 Xưởng Gốm phụ B/C/D/E quanh Xưởng Gốm chính A).",
    tips: [
      "Bấm biểu tượng Cấu hình trên thanh tiêu đề để đổi chế độ Xưởng Gốm.",
      "Nhấn Bắt Đầu Ván Đấu để khởi công trùng tu Điện Kiến Trung!",
    ],
  },
];

export const PHUC_DUNG_MATCH_TOUR_STEPS: readonly PhucDungTourStepDef[] = [
  {
    id: "match-flow",
    badge: "Nhịp 1 Vòng Chơi",
    title: "3 Vòng Lớn & Thẻ Sự Kiện",
    body: "Đầu mỗi vòng, lật 1 Thẻ Sự Kiện quy định số bước di chuyển Token Sản Xuất (X2 hoặc X3) và giới hạn Thẻ Quản Lý (X0/X1/X2) mỗi lượt.",
    tips: [
      "Trong lượt, bạn đặt 1 Nhân công (hoặc Nghệ Nhân) rồi đi tuần tự từng bước.",
      "Bấm vào nút Sự Kiện ở thanh trên cùng bất kỳ lúc nào để xem chi tiết.",
    ],
  },
  {
    id: "match-workshops",
    badge: "Xưởng Gốm & Hợp Tác",
    title: "6 Cổng Giao Điểm & Hợp Tác Thi Công",
    body: "Đặt quân vào 1 trong 6 cổng giữa 5 Xưởng Gốm (tối đa 5 quân/cổng). Quân cũ đứng ở cổng sẽ bị đẩy vào khu Hợp Tác Thi Công.",
    tips: [
      "Mỗi bước trong lượt, chạm vào 1 trong 2 Xưởng Gốm kề cổng để đẩy Token Sản Xuất +1 ô.",
      "Cuối lượt, chủ sở hữu từng Nhân công ở khu Hợp Tác (trừ Nghệ Nhân) được chọn đi 1 bước xưởng hoặc nhận +1 Danh tiếng!",
    ],
    anchorKey: "workshops",
  },
  {
    id: "match-constructions",
    badge: "Thẻ Công Trình",
    title: "4 Ô Gốm Màu, Đột Phá & Gốm Cổ",
    body: "Dừng ở ô Đỏ/Lam/Lục/Trắng để khởi công hoặc đẩy tiếp Thẻ Công Trình khớp màu. Biểu tượng Đột Phá cho phép bỏ qua màu gốm, kể cả ô Gốm Cổ kim cương!",
    tips: [
      "Chạm trực tiếp vào Thẻ Công Trình để xem mặt hoàn thiện hoặc thực hiện thi công.",
      "Hoàn thành ô đỏ trên cùng để ghi 7–13 AP và nhận 1 Token Nâng Cấp gắn vào cột Thành Tựu.",
    ],
    anchorKey: "constructions",
  },
  {
    id: "match-admin",
    badge: "Bảng Quản Trị",
    title: "Khu Vực Phát Triển & Thanh Danh Tiếng",
    body: "Mái Điện ↑ giúp bạn leo 9 bậc Khu Vực Phát Triển (mở khóa Nhân công thứ 4 và 5 ở bậc 3 & 7, chạm đỉnh lấy 7/4/2/1 AP).",
    tips: [
      "Thanh Danh Tiếng dùng để trả lương Nghệ Nhân (1/quân), giữ quân cuối vòng, thu hồi quân từ công trình đối thủ và nhân điểm Cột C.",
    ],
    anchorKey: "adminBoard",
  },
  {
    id: "match-mat",
    badge: "Bảng Cá Nhân & Kết Trận",
    title: "Ban Điều Hành, Thẻ Quản Lý & 6 Dòng Điểm",
    body: "Mở Bảng Cá Nhân để đặt quân vào Ban Điều Hành (lựa chọn riêng an toàn), kích hoạt Thẻ Quản Lý (hoặc lấy +1 Di chuyển) và gắn Token Nâng Cấp vào 5 cột A–E.",
    tips: [
      "Cuối mỗi vòng: chấm ảnh hưởng xưởng lấy Nghệ Nhân (hòa không ai nhận!) & Token Đi Đầu (3 AP), trả lương Danh tiếng rồi thu hồi quân.",
      "Cuối Vòng 3 tổng kết 6 dòng Điểm Thành Tựu để tìm đơn vị phục dựng xuất sắc nhất!",
    ],
  },
];

export interface PhucDungTourProps {
  open: boolean;
  isLobby: boolean;
  anchorsRef: React.MutableRefObject<PhucDungTourAnchors>;
  canvasBoxRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

export function PhucDungTour({
  open,
  isLobby,
  anchorsRef,
  canvasBoxRef,
  onClose,
}: PhucDungTourProps) {
  const steps = isLobby ? PHUC_DUNG_LOBBY_TOUR_STEPS : PHUC_DUNG_MATCH_TOUR_STEPS;
  const [stepIdx, setStepIdx] = useState(0);
  const [vp, setVp] = useState({ w: 1280, h: 720 });
  const [targetRect, setTargetRect] = useState<PhucDungTourRect | null>(null);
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
    const id = window.setInterval(sync, 200);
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
    ? Math.min(355, vp.w - 24)
    : Math.min(380, vp.w - 20);
  const estCardH = isLandscape ? 230 : 270;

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
      if (spaceLeft >= cardW + 14) {
        cardLeft = rx - cardW - 10;
        cardTop = Math.max(8, Math.min(vp.h - estCardH - 8, ry));
      } else if (spaceRight >= cardW + 14) {
        cardLeft = rx + rw + 10;
        cardTop = Math.max(8, Math.min(vp.h - estCardH - 8, ry));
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
    } else if (spaceRight >= cardW + 14) {
      cardLeft = rx + rw + 10;
      cardTop = Math.max(10, Math.min(vp.h - estCardH - 10, ry));
    } else if (spaceLeft >= cardW + 14) {
      cardLeft = Math.max(10, rx - cardW - 10);
      cardTop = Math.max(10, Math.min(vp.h - estCardH - 10, ry));
    } else {
      cardTop = Math.max(10, vp.h - estCardH - 12);
      cardLeft = Math.max(10, Math.round((vp.w - cardW) / 2));
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto"
      role="dialog"
      aria-label="Hướng dẫn Phục Dựng"
    >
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
          fill="rgba(12, 8, 6, 0.78)"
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
          top: `${cardTop}px`,
          left: `${cardLeft}px`,
          width: `${cardW}px`,
        }}
        className="fixed z-50 max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-stone-950/95 p-3.5 [@media(max-height:500px)]:p-2.5 text-amber-50 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="rounded-full bg-amber-500/20 border border-amber-400/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            {step.badge}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] [@media(max-height:500px)]:min-h-[36px] [@media(max-height:500px)]:min-w-[36px] px-2 rounded-lg text-xs font-bold text-stone-400 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
        <h3 className="text-sm font-extrabold text-amber-200 mb-1">
          {step.title}
        </h3>
        <p className="text-xs text-stone-200 leading-relaxed mb-2">
          {step.body}
        </p>
        <ul className="space-y-1 text-[11px] text-amber-100/90 mb-3 list-disc list-inside">
          {step.tips.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-800">
          <span className="text-[11px] font-mono text-stone-400">
            {safeIdx + 1} / {steps.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="min-h-[40px] [@media(max-height:500px)]:min-h-[36px] rounded-xl border border-stone-700 bg-stone-900 px-3 py-1 text-xs font-bold text-stone-200 disabled:opacity-40 cursor-pointer"
            >
              ← Trước
            </button>
            {safeIdx < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="min-h-[40px] [@media(max-height:500px)]:min-h-[36px] rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 py-1 text-xs font-extrabold text-stone-950 cursor-pointer"
              >
                Tiếp →
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] [@media(max-height:500px)]:min-h-[36px] rounded-xl bg-emerald-400 hover:bg-emerald-300 px-3.5 py-1 text-xs font-extrabold text-stone-950 cursor-pointer"
              >
                ✓ Hoàn Tất
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
