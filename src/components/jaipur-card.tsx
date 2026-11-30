"use client";

import React from "react";
import {
  JAIPUR_GOOD_META,
  type JaipurCardType,
} from "@/cartridges/jaipur";
import {
  JAIPUR_CARD_SHEET_CELL,
  JAIPUR_CUSTOM_ART,
} from "@/canvas/jaipur-art";

const CARD_UI_META: Record<
  JaipurCardType,
  {
    nameVi: string;
    code: string;
    bgClass: string;
    borderClass: string;
    minSell?: number;
  }
> = {
  diamond: {
    nameVi: "Kim Cương",
    code: "KC",
    bgClass: "from-[#C81E3A] via-[#9F1239] to-[#630B23]",
    borderClass: "border-rose-200/80",
    minSell: 2,
  },
  gold: {
    nameVi: "Vàng",
    code: "VG",
    bgClass: "from-[#EAB308] via-[#B45309] to-[#713F12]",
    borderClass: "border-amber-200/85",
    minSell: 2,
  },
  silver: {
    nameVi: "Bạc",
    code: "BC",
    bgClass: "from-[#64748B] via-[#334155] to-[#0F172A]",
    borderClass: "border-slate-200/80",
    minSell: 2,
  },
  cloth: {
    nameVi: "Vải Lụa",
    code: "VL",
    bgClass: "from-[#9333EA] via-[#6B21A8] to-[#3B0764]",
    borderClass: "border-purple-200/80",
  },
  spice: {
    nameVi: "Gia Vị",
    code: "GV",
    bgClass: "from-[#16A34A] via-[#15803D] to-[#14532D]",
    borderClass: "border-emerald-200/80",
  },
  leather: {
    nameVi: "Da Thuộc",
    code: "DT",
    bgClass: "from-[#B4692E] via-[#854719] to-[#4A250A]",
    borderClass: "border-orange-200/80",
  },
  camel: {
    nameVi: "Lạc Đà",
    code: "LĐ",
    bgClass: "from-[#F59E0B] via-[#B45309] to-[#78350F]",
    borderClass: "border-amber-200/85",
  },
};

export function JaipurCardTile({
  type,
  selected = false,
  disabled = false,
  badge,
  size = "md",
  onClick,
}: {
  type: JaipurCardType;
  selected?: boolean;
  disabled?: boolean;
  badge?: string;
  size?: "sm" | "md";
  onClick?: () => void;
}) {
  const meta = CARD_UI_META[type];
  const customUrl = JAIPUR_CUSTOM_ART.cards[type];
  const sheetUrl = JAIPUR_CUSTOM_ART.cardsSheetUrl;
  const sheetCell = JAIPUR_CARD_SHEET_CELL[type];
  const hasRealArt = Boolean(customUrl || sheetUrl);
  const goodMeta = type === "camel" ? null : JAIPUR_GOOD_META[type];

  const dims =
    size === "sm"
      ? "w-[56px] h-[80px] rounded-lg"
      : "w-[74px] sm:w-[86px] h-[106px] sm:h-[122px] rounded-xl";

  const artStyle: React.CSSProperties | undefined = customUrl
    ? {
        backgroundImage: `url(${customUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : sheetUrl
      ? {
          backgroundImage: `url(${sheetUrl})`,
          backgroundSize: "400% 200%",
          backgroundPosition: `${(sheetCell.col / 3) * 100}% ${sheetCell.row * 100}%`,
          backgroundRepeat: "no-repeat",
        }
      : undefined;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={
        goodMeta
          ? `${goodMeta.nameVi}${goodMeta.minSell === 2 ? " (Bán tối thiểu 2 lá)" : ""}`
          : "Lạc Đà (Dùng để đổi hàng hoặc ăn thưởng đàn +5 Rupee)"
      }
      className={`relative shrink-0 overflow-hidden border-2 transition-all duration-150 select-none flex flex-col justify-between shadow-lg ${dims} ${
        hasRealArt ? "bg-slate-900" : `bg-gradient-to-b ${meta.bgClass}`
      } ${
        selected
          ? "border-amber-300 ring-2 ring-amber-300/90 -translate-y-2.5 shadow-amber-400/40"
          : `${meta.borderClass} hover:-translate-y-1 hover:border-amber-200`
      } ${disabled ? "opacity-45 cursor-not-allowed hover:translate-y-0" : "cursor-pointer"}`}
      style={artStyle}
    >
      {badge && (
        <span className="absolute top-1 left-1 z-20 rounded-full bg-amber-300 px-1.5 py-0.5 text-[9px] font-black text-amber-950 shadow">
          {badge}
        </span>
      )}

      {/* Min-sell pill for precious goods (always visible even over real card art) */}
      {meta.minSell === 2 && (
        <span className="absolute top-1 right-1 z-10 rounded bg-slate-950/85 px-1 py-0.5 text-[9px] font-mono font-black text-amber-200 border border-amber-300/50 shadow">
          2+
        </span>
      )}

      {!hasRealArt && (
        <>
          {/* Inner Mughal decorative border */}
          <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-amber-100/25 bg-black/15" />

          {/* Center emblem */}
          <div className="relative z-10 flex-1 flex items-center justify-center pt-1">
            <span
              className={
                size === "sm"
                  ? "text-sm font-black tracking-wider text-amber-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
                  : "text-xl font-black tracking-wider text-amber-100 drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
              }
            >
              {meta.code}
            </span>
          </div>

          {/* Bottom label */}
          <div className="relative z-10 mx-1 mb-1 rounded-md bg-black/65 px-1 py-0.5 text-center">
            <span
              className={`block truncate font-black tracking-wide text-amber-50 uppercase ${
                size === "sm" ? "text-[8px]" : "text-[9.5px] sm:text-[10px]"
              }`}
            >
              {meta.nameVi}
            </span>
          </div>
        </>
      )}
    </button>
  );
}
