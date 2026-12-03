"use client";

import React, { useCallback, useEffect, useId, useState } from "react";
import { getIkCardSpriteBgStyle } from "@/canvas/imploding-kittens-art";
import type {
  IkTourAnchors,
  IkTourRect,
} from "@/components/imploding-kittens-canvas";
import { IK_CARD_META, type IkCardType } from "@/cartridges/imploding-kittens";

type MatchSpotlightTarget =
  | "none"
  | "opponents"
  | "drawPile"
  | "discardPile"
  | "handDock"
  | "actionBarZone";

type LobbySpotlightTarget =
  | "none"
  | "ik-lobby-expansions"
  | "ik-lobby-bombs"
  | "ik-lobby-players"
  | "ik-lobby-start";

interface TourStepDef {
  id: string;
  badge: string;
  title: string;
  body: string;
  tips: string[];
  target: MatchSpotlightTarget | LobbySpotlightTarget;
  beaconLabel?: string;
  sampleCards?: IkCardType[];
}

const MATCH_TOUR_STEPS: readonly TourStepDef[] = [
  {
    id: "turn-loop",
    badge: "Cơ bản • Chơi theo lượt",
    title: "Mục tiêu & Nhịp một lượt chơi Mèo Nổ",
    body: "Người sống sót cuối cùng trên bàn sẽ chiến thắng! Mỗi khi tới lượt bạn, hãy nhớ đúng 2 bước cực đơn giản:",
    tips: [
      "Bước 1 (Tùy chọn): Đánh bao nhiêu lá Hành Động hoặc Combo tùy thích từ bài trên tay.",
      "Bước 2 (Bắt buộc): Rút 1 lá ở Chồng Bài Rút để kết thúc lượt — trừ khi bạn đánh lá né lượt (Skip, Attack, Reverse…).",
      "Nếu rút phải Mèo Nổ 💣 mà không có Gỡ Bom (Defuse), bạn sẽ phát nổ và bị loại!",
    ],
    target: "none",
    sampleCards: ["exploding_kitten", "defuse", "skip", "attack"],
  },
  {
    id: "opponents",
    badge: "Khu vực Đối Thủ",
    title: "Theo dõi đối thủ & Bấm chọn mục tiêu",
    body: "Hàng ghế phía trên hiển thị tên, số lá bài và trạng thái (đang sống, đã nổ, lượt đang đánh) của từng đối thủ.",
    tips: [
      "Bấm trực tiếp vào khung một đối thủ để đánh dấu làm MỤC TIÊU (viền vàng sáng).",
      "Rất cần thiết trước khi đánh lá Favor (xin bài), Targeted Attack (chỉ định tấn công) hay Combo 2/3 lá!",
    ],
    target: "opponents",
    beaconLabel: "Bấm ghế đối thủ để chọn mục tiêu",
  },
  {
    id: "draw-pile",
    badge: "Chồng Bài Rút",
    title: "Bấm rút bài kết thúc lượt & Theo dõi % Bom",
    body: "Đây là Chồng Bài Rút ở giữa bàn. Khi tới lượt, bạn chỉ cần bấm trực tiếp vào chồng bài này để rút 1 lá và qua lượt.",
    tips: [
      "Huy hiệu trên chồng bài báo số lá còn lại, số bom đang ẩn và tỉ lệ % rút trúng Mèo Nổ!",
      "Nếu đang bị dính Attack (x2/x3 lượt), số lượt phải rút liên tiếp sẽ hiện rõ ngay trên bàn.",
    ],
    target: "drawPile",
    beaconLabel: "Bấm vào đây để rút bài",
  },
  {
    id: "discard-pile",
    badge: "Chồng Bài Bỏ (Mộ Bài)",
    title: "Theo dõi bài đã đánh & Bới mộ với Combo 5 lá",
    body: "Mọi lá bài vừa được đánh ra đều rơi vào Chồng Bài Bỏ ngay bên cạnh.",
    tips: [
      "Nhìn lá trên cùng để biết ai vừa dùng chiêu gì và còn bao nhiêu Gỡ Bom / Nope đã tiêu hao.",
      "Đánh Combo 5 lá khác loại cho phép bạn nhặt lại bất kỳ 1 lá quý nào trong Chồng Bài Bỏ!",
    ],
    target: "discardPile",
    beaconLabel: "Mọi lá bài đã đánh nằm ở đây",
  },
  {
    id: "hand-dock",
    badge: "Bài Trên Tay",
    title: "Chạm chọn lá, đọc tác dụng & Kéo để xếp bài",
    body: "Toàn bộ bài bí mật của bạn nằm gọn ở khay dưới cùng màn hình.",
    tips: [
      "Chạm 1 lá để chọn đánh lẻ; chạm tiếp lá thứ 2, 3 hoặc 5 để ghép Combo.",
      "Di chuột (hoặc chạm giữ trên điện thoại) vào bất kỳ lá nào để xem thẻ phóng to + giải thích chi tiết tiếng Việt.",
      "Nhấn giữ và kéo lá bài sang trái/phải để tự sắp xếp bộ bài theo ý thích!",
    ],
    target: "handDock",
    beaconLabel: "Chạm chọn lá hoặc kéo sắp xếp",
  },
  {
    id: "action-bar",
    badge: "Thanh Nút Hành Động",
    title: "Các nút Đánh Bài, Ghép Combo & Rút Bài",
    body: "Khi tới lượt bạn, thanh nút nổi sẽ tự hiện ngay phía trên khay bài với đúng thao tác hợp lệ theo lá bạn đang chọn:",
    tips: [
      "Chọn 1 lá hành động → hiện nút [Đánh lá].",
      "Chọn 2 lá giống nhau → hiện [Combo 2 Lá] cướp ngẫu nhiên 1 lá của mục tiêu.",
      "Chọn 3 lá giống nhau → hiện [Combo 3 Lá] chọn tên lá muốn đòi đích danh.",
      "Chọn 5 lá khác nhau → hiện [Combo 5 Lá] trục vớt 1 lá bất kỳ từ Chồng Bài Bỏ.",
      "Không muốn đánh thêm? Bấm [Rút Bài Kết Thúc Lượt] màu xanh lục.",
    ],
    target: "actionBarZone",
    beaconLabel: "Thanh nút đánh bài & Combo",
  },
  {
    id: "defuse-and-nope",
    badge: "Sinh tồn & Phản đòn",
    title: "Gỡ Bom (Defuse) & Cửa sổ chặn chiêu NOPE!",
    body: "Hai cơ chế tạo nên độ căng não kinh điển của Mèo Nổ:",
    tips: [
      "Gỡ Bom (Defuse): Rút trúng Mèo Nổ sẽ tự kích hoạt Gỡ Bom nếu bạn có trên tay — sau đó bạn được chọn vị trí nhét quả bom lại vào chồng bài (đặt ngay Đỉnh để bẫy người kế tiếp!).",
      "Phản đòn NOPE!: Khi có người đánh lá hành động hoặc Combo, thanh đếm ngược 4 giây sẽ bật lên — ai có lá Nope / Super Nope đều có thể bấm chặn hủy chiêu tức thì (chỉ trừ Mèo Nổ & Gỡ Bom).",
    ],
    target: "none",
    sampleCards: ["defuse", "nope", "super_nope", "see_future_3"],
  },
  {
    id: "expansions",
    badge: "Mở rộng nâng cao",
    title: "Các lá đặc biệt từ 6 Gói Mở Rộng",
    body: "Tùy phòng chủ bật gói mở rộng nào, bộ bài sẽ thêm nhiều lá cực mạnh cần lưu ý:",
    tips: [
      "Hố Đen (Imploding Kitten): Lần 1 rút lên sẽ lật ngửa đặt lại vào chồng bài; lần 2 ai rút trúng sẽ NỔ NGAY, không thể gỡ bằng Defuse!",
      "Mèo Thần (Godcat): Hóa thân thành gần như mọi lá bài trong game.",
      "Zombie Kitten: Thay thế Defuse và giúp bạn (hoặc người đã nổ) hồi sinh!",
      "Streaking Kitten: Cho phép bí mật ôm 1 quả Mèo Nổ ngay trên tay mà không nổ.",
    ],
    target: "none",
    sampleCards: [
      "imploding_kitten",
      "godcat",
      "zombie_kitten",
      "streaking_kitten",
    ],
  },
];

const LOBBY_TOUR_STEPS: readonly TourStepDef[] = [
  {
    id: "lobby-expansions",
    badge: "Sảnh chờ • Bước 1",
    title: "Bật / tắt 6 Gói Mở Rộng Mèo Nổ",
    body: "Chủ phòng bấm trực tiếp vào từng thẻ gói mở rộng để bật hoặc tắt trước khi chia bài.",
    tips: [
      "Bản gốc đã đầy đủ luật chuẩn; bật thêm Imploding, Streaking, Barking, Zombie, Good vs Evil hoặc Pokepri để tăng độ lầy!",
      "Mỗi gói sẽ tự nạp sẵn bộ bài & hiệu ứng tương ứng.",
    ],
    target: "ik-lobby-expansions",
    beaconLabel: "Chọn gói mở rộng tại đây",
  },
  {
    id: "lobby-bombs",
    badge: "Sảnh chờ • Bước 2",
    title: "Tùy chỉnh Số Lá Mèo Nổ (Bom)",
    body: "Mặc định hệ thống đặt số lá Mèo Nổ = Số người chơi − 1 chuẩn luật gốc.",
    tips: [
      "Chủ phòng có thể bấm nút [−] / [+] để tăng nhiều bom hơn cho ván đấu siêu nhanh, hoặc bấm [Tự động] để về chuẩn.",
    ],
    target: "ik-lobby-bombs",
    beaconLabel: "Chỉnh số quả bom tại đây",
  },
  {
    id: "lobby-players",
    badge: "Sảnh chờ • Bước 3",
    title: "Mời bạn bè hoặc thêm Bot AI luyện tập",
    body: "Phòng hỗ trợ từ 2 đến 6 người chơi. Gửi mã phòng ở thanh trên cùng cho bạn bè tham gia.",
    tips: [
      "Muốn chơi thử ngay? Bấm [+ Thêm Bot] để thêm máy AI biết né bom, dùng Nope và ghép Combo.",
      "Chủ phòng có thể bấm dấu [✕] cạnh tên Bot để gỡ bất cứ lúc nào.",
    ],
    target: "ik-lobby-players",
    beaconLabel: "Quản lý ghế ngồi & Bot AI",
  },
  {
    id: "lobby-start",
    badge: "Sảnh chờ • Bước 4",
    title: "Bắt đầu ván & Mở lại Tour trong bàn chơi",
    body: "Khi đủ từ 2 người trở lên, bấm [BẮT ĐẦU VÁN ĐẤU] để chia bài ngay!",
    tips: [
      "Vào trong trận, bạn có thể bấm nút [🎓 Hướng dẫn] ở góc trên bàn để xem tour chỉ từng nút Rút bài, Ghép Combo, Gỡ Bom và Phản đòn Nope!",
    ],
    target: "ik-lobby-start",
    beaconLabel: "Bấm để bắt đầu chia bài",
  },
];

export interface ImplodingKittensTourOverlayProps {
  open: boolean;
  mode: "lobby" | "match";
  containerRef: React.RefObject<HTMLDivElement | null>;
  canvasAnchorsRef: React.RefObject<IkTourAnchors | null>;
  onClose: () => void;
}

export function ImplodingKittensTourOverlay({
  open,
  mode,
  containerRef,
  canvasAnchorsRef,
  onClose,
}: ImplodingKittensTourOverlayProps) {
  const maskId = useId().replace(/:/g, "");
  const steps = mode === "lobby" ? LOBBY_TOUR_STEPS : MATCH_TOUR_STEPS;
  const [stepIdx, setStepIdx] = useState(0);
  const [boxSize, setBoxSize] = useState({ w: 1000, h: 700 });
  const [spotRect, setSpotRect] = useState<IkTourRect | null>(null);

  // Reset to step 0 whenever tour opens or switches between lobby and match
  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open, mode]);

  const currentStep = steps[Math.min(stepIdx, steps.length - 1)] ?? steps[0];

  const recomputeSpotlight = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const w = Math.max(300, Math.round(cRect.width));
    const h = Math.max(300, Math.round(cRect.height));
    setBoxSize({ w, h });

    const target = currentStep.target;
    if (target === "none") {
      setSpotRect(null);
      return;
    }

    if (mode === "lobby") {
      const el = container.querySelector<HTMLElement>(`[data-tour="${target}"]`);
      if (!el) {
        setSpotRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 6;
      const rx = Math.max(4, Math.round(r.left - cRect.left - pad));
      const ry = Math.max(4, Math.round(r.top - cRect.top - pad));
      const rw = Math.min(w - rx - 4, Math.round(r.width + pad * 2));
      const rh = Math.min(h - ry - 4, Math.round(r.height + pad * 2));
      setSpotRect({ x: rx, y: ry, w: Math.max(32, rw), h: Math.max(28, rh) });
      return;
    }

    // Match mode: read live pixel-accurate canvas zone rect from canvasAnchorsRef!
    const anchors = canvasAnchorsRef.current;
    if (!anchors) {
      setSpotRect(null);
      return;
    }
    const raw = anchors[target as keyof Omit<IkTourAnchors, "width" | "height">];
    if (!raw) {
      setSpotRect(null);
      return;
    }
    // Scale cleanly if container resized slightly relative to canvas logical dims
    const sx = anchors.width > 0 ? w / anchors.width : 1;
    const sy = anchors.height > 0 ? h / anchors.height : 1;
    const x = Math.max(4, Math.round(raw.x * sx));
    const y = Math.max(4, Math.round(raw.y * sy));
    const rw = Math.min(w - x - 4, Math.round(raw.w * sx));
    const rh = Math.min(h - y - 4, Math.round(raw.h * sy));
    setSpotRect({ x, y, w: Math.max(40, rw), h: Math.max(32, rh) });
  }, [containerRef, canvasAnchorsRef, currentStep.target, mode]);

  useEffect(() => {
    if (!open) return;
    recomputeSpotlight();
    const timer = window.setTimeout(recomputeSpotlight, 80);
    window.addEventListener("resize", recomputeSpotlight);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", recomputeSpotlight);
    };
  }, [open, stepIdx, recomputeSpotlight]);

  // Keyboard navigation (ArrowLeft / ArrowRight / Escape)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        setStepIdx((cur) => {
          if (cur >= steps.length - 1) {
            onClose();
            return cur;
          }
          return cur + 1;
        });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIdx((cur) => Math.max(0, cur - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, steps.length, onClose]);

  if (!open) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx >= steps.length - 1;

  // Smart tooltip card placement so it NEVER covers the spotlighted region!
  let cardAnchorStyle: React.CSSProperties;
  if (!spotRect) {
    cardAnchorStyle = {
      left: "50%",
      top: "50%",
      transform: "translate(-50%, -50%)",
    };
  } else {
    const spotMidY = spotRect.y + spotRect.h / 2;
    const spaceBelow = boxSize.h - (spotRect.y + spotRect.h);
    const spaceAbove = spotRect.y;

    // Prefer placing below if spotlight is in top half & has room; otherwise above!
    const placeBelow =
      spaceBelow >= spaceAbove && (spotMidY < boxSize.h * 0.55 || spaceAbove < 170);

    if (placeBelow) {
      const topPx = Math.min(
        boxSize.h - 210,
        Math.max(12, spotRect.y + spotRect.h + 14)
      );
      cardAnchorStyle = {
        left: "50%",
        top: `${topPx}px`,
        transform: "translateX(-50%)",
      };
    } else {
      const bottomPx = Math.min(
        boxSize.h - 210,
        Math.max(12, boxSize.h - spotRect.y + 14)
      );
      cardAnchorStyle = {
        left: "50%",
        bottom: `${bottomPx}px`,
        transform: "translateX(-50%)",
      };
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tour hướng dẫn chơi Mèo Nổ"
      className="absolute inset-0 z-40 overflow-hidden select-none"
    >
      {/* 1. Dimmed Backdrop with crisp SVG Cutout Spotlight Window */}
      <svg
        className="absolute inset-0 h-full w-full pointer-events-auto"
        width={boxSize.w}
        height={boxSize.h}
        viewBox={`0 0 ${boxSize.w} ${boxSize.h}`}
        preserveAspectRatio="none"
        onClick={onClose}
      >
        <defs>
          <mask id={`ik-tour-mask-${maskId}`}>
            <rect x="0" y="0" width={boxSize.w} height={boxSize.h} fill="white" />
            {spotRect && (
              <rect
                x={spotRect.x}
                y={spotRect.y}
                width={spotRect.w}
                height={spotRect.h}
                rx={14}
                ry={14}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={boxSize.w}
          height={boxSize.h}
          fill="rgba(2, 6, 23, 0.78)"
          mask={`url(#ik-tour-mask-${maskId})`}
        />
      </svg>

      {/* 2. Pulsing Golden Beacon Highlight Border around the Spotlighted Region */}
      {spotRect && (
        <div
          className="pointer-events-none absolute rounded-[14px] border-[3px] border-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.28),0_0_28px_rgba(251,191,36,0.55)] transition-all duration-300"
          style={{
            left: `${spotRect.x}px`,
            top: `${spotRect.y}px`,
            width: `${spotRect.w}px`,
            height: `${spotRect.h}px`,
          }}
        >
          {currentStep.beaconLabel && (
            <span
              className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-300 bg-amber-400 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950 shadow-lg ${
                spotRect.y > 32 ? "-top-3.5" : "-bottom-3.5"
              }`}
            >
              👆 {currentStep.beaconLabel}
            </span>
          )}
        </div>
      )}

      {/* 3. Interactive Guided Tour Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={cardAnchorStyle}
        className="pointer-events-auto absolute w-[min(94%,460px)] max-h-[64%] overflow-y-auto rounded-2xl border-2 border-amber-400/90 bg-slate-950/96 backdrop-blur-md p-3.5 sm:p-4 shadow-[0_18px_48px_rgba(0,0,0,0.82)] space-y-2.5 transition-all duration-200"
      >
        {/* Top Meta Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="shrink-0 rounded-md bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
              🎓 {stepIdx + 1}/{steps.length}
            </span>
            <span className="truncate text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              {currentStep.badge}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-300 cursor-pointer"
          >
            Bỏ qua ✕
          </button>
        </div>

        {/* Title & Summary */}
        <div className="space-y-1">
          <h3 className="text-sm sm:text-base font-black text-white leading-snug">
            {currentStep.title}
          </h3>
          <p className="text-xs text-slate-200 leading-relaxed">
            {currentStep.body}
          </p>
        </div>

        {/* Bullet Tips */}
        <ul className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-[11.5px] text-slate-200 leading-relaxed">
          {currentStep.tips.map((tip, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0 text-amber-400 font-black">
                ▸
              </span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        {/* Real Exploding Kittens Miniature Card Previews for key steps */}
        {currentStep.sampleCards && currentStep.sampleCards.length > 0 && (
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {currentStep.sampleCards.map((cardType) => {
              const meta = IK_CARD_META[cardType];
              const spriteStyle = getIkCardSpriteBgStyle(
                cardType,
                `tour-${cardType}`
              );
              return (
                <div
                  key={cardType}
                  className="flex flex-col items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1"
                >
                  <div
                    className="w-full aspect-[2.5/3.5] rounded-md border border-white/15 bg-slate-800 shadow"
                    style={spriteStyle ?? undefined}
                  />
                  <span className="w-full truncate text-center text-[9.5px] font-extrabold text-amber-200">
                    {meta.shortVi}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Step Progress Dots + Prev / Next Footer */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
          <div className="flex items-center gap-1">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Tới bước ${idx + 1}: ${s.title}`}
                onClick={() => setStepIdx(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIdx
                    ? "w-5 bg-amber-400"
                    : idx < stepIdx
                      ? "w-2 bg-amber-400/50 hover:bg-amber-300"
                      : "w-2 bg-slate-700 hover:bg-slate-500"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((c) => Math.max(0, c - 1))}
                className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-extrabold text-slate-200 transition cursor-pointer"
              >
                ← Trước
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setStepIdx((c) => Math.min(steps.length - 1, c + 1));
              }}
              className="rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-md transition cursor-pointer"
            >
              {isLast ? "Hiểu rồi • Chơi ngay ✓" : "Tiếp theo →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
