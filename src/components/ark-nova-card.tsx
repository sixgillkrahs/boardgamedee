"use client";

import React from "react";
import type {
  ArkAnimalCard,
  ArkIconTag,
  ArkSponsorCard,
  ArkZooCard,
} from "@/cartridges/ark-nova";
import { getArkSpriteBgStyle } from "@/canvas/ark-nova-atlas";
import {
  ArkCardBonusTab,
  ArkTokenIcon,
  getArkCardBgStyle,
  getArkProjectPhotoStyle,
  type ArkCardBgPanel,
} from "@/canvas/ark-nova-tokens";

const ICON_BADGE_STYLE: Record<
  ArkIconTag,
  { bg: string; label: string; glyph: string }
> = {
  herbivore: { bg: "#1E8449", label: "Thú Ăn Cỏ", glyph: "🦌" },
  predator: { bg: "#C0392B", label: "Thú Ăn Thịt", glyph: "🐾" },
  bird: { bg: "#2E86C1", label: "Chim", glyph: "🦅" },
  reptile: { bg: "#5B2C6F", label: "Bò Sát", glyph: "🦎" },
  primate: { bg: "#D4AC0D", label: "Linh Trưởng", glyph: "🐒" },
  bear: { bg: "#5D4037", label: "Gấu", glyph: "🐻" },
  petting: { bg: "#F4F6F7", label: "Thú Cưng", glyph: "🐐" },
  africa: { bg: "#F1C40F", label: "Châu Phi", glyph: "🌍" },
  americas: { bg: "#E67E22", label: "Châu Mỹ", glyph: "🌎" },
  asia: { bg: "#27AE60", label: "Châu Á", glyph: "🌏" },
  australia: { bg: "#E74C3C", label: "Châu Úc", glyph: "🦘" },
  europe: { bg: "#3498DB", label: "Châu Âu", glyph: "🌐" },
  science: { bg: "#2471A3", label: "Khoa Học", glyph: "🔬" },
  water: { bg: "#2980B9", label: "Nước", glyph: "💧" },
  rock: { bg: "#6E5A4F", label: "Đá", glyph: "🪨" },
};

/** Crisp circular official Ark Nova category/continent icon (with real antelope silhouette for Herbivore!) */
export function ArkCategoryCircle({
  icon,
  size = 20,
}: {
  icon: ArkIconTag;
  size?: number;
}) {
  const meta = ICON_BADGE_STYLE[icon];
  if (icon === "herbivore") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        className="shrink-0 drop-shadow-sm"
        aria-label={meta.label}
      >
        <title>{meta.label}</title>
        <circle
          cx={16}
          cy={16}
          r={14.5}
          fill="#1B7E43"
          stroke="#FFFFFF"
          strokeWidth={2}
        />
        {/* Crisp white grazing antelope/herbivore silhouette matching #235 */}
        <path
          d="M8,22 L9.5,14.5 L6.5,11.5 L8.5,8.5 L10,11.5 L12.5,12.5 L20.5,12.2 C23.5,12.2 25,14 25.5,16.5 L26,22 L24.2,22 L23.5,17 L21.5,17.2 L21.8,22 L20,22 L19.4,17 L13.5,17 L12.6,22 L10.8,22 L11.4,16.5 L9.8,17.2 L9.4,22 Z"
          fill="#FFFFFF"
        />
        <path
          d="M9.5,11.5 L7.2,7.2 M11,11.5 L9.2,7"
          stroke="#FFFFFF"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <span
      title={meta.label}
      style={{
        width: size,
        height: size,
        backgroundColor: meta.bg,
        fontSize: Math.max(9, Math.round(size * 0.56)),
      }}
      className="inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-white shadow-sm leading-none select-none"
    >
      {meta.glyph}
    </span>
  );
}

/** Black Spiral Notebook Number Badge (exact top-left Sponsor level style) */
function CardSpiralLevel({ level, size = "md" }: { level: number; size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "lg"
      ? "w-8 h-9 text-lg"
      : size === "md"
        ? "w-5 h-6 text-xs"
        : "w-4 h-5 text-[10px]";
  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-[3px] bg-slate-950 font-sans font-black text-white shadow ${dims}`}
    >
      {/* Spiral binding teeth on left edge */}
      <span className="absolute -left-[2.5px] inset-y-[3px] flex flex-col justify-between">
        <span className="w-[4px] h-[2px] rounded-full bg-white border border-slate-950/60" />
        <span className="w-[4px] h-[2px] rounded-full bg-white border border-slate-950/60" />
        <span className="w-[4px] h-[2px] rounded-full bg-white border border-slate-950/60" />
        <span className="w-[4px] h-[2px] rounded-full bg-white border border-slate-950/60" />
      </span>
      {level}
    </span>
  );
}

/** Silver-Charcoal Square Money Coin matching Ark Nova cards */
function SilverCoin({ label, size = 22 }: { label: string; size?: number }) {
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.55)) }}
      className="inline-flex shrink-0 items-center justify-center rounded-[5px] border border-white/80 bg-gradient-to-b from-slate-500 via-slate-700 to-slate-900 font-sans font-black text-white shadow"
    >
      {label}
    </span>
  );
}

export interface ArkZooCardViewProps {
  card: ArkZooCard;
  variant?: "hand" | "full";
  selected?: boolean;
  badge?: string;
  onClick?: () => void;
  onInspect?: () => void;
  onClose?: () => void;
}

export function ArkZooCardView({
  card,
  variant = "hand",
  selected = false,
  badge,
  onClick,
  onInspect,
  onClose,
}: ArkZooCardViewProps) {
  const isFull = variant === "full";
  const bgPanel: ArkCardBgPanel =
    card.kind === "animal" ? 4 : card.kind === "sponsor" ? 6 : 5;

  const customArtUrl =
    card.kind === "animal" || card.kind === "sponsor"
      ? card.customArtUrl
      : undefined;

  const artStyle: React.CSSProperties = customArtUrl
    ? {
        backgroundImage: `url(${customArtUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : ((card.kind === "project" ? getArkProjectPhotoStyle(card.id) : null) ??
        getArkSpriteBgStyle(card.spriteKey));

  const bannerGradient =
    card.kind === "sponsor"
      ? "bg-gradient-to-r from-[#2B73A8] via-[#4C94C4] to-[#2B73A8]"
      : card.kind === "animal"
        ? "bg-gradient-to-r from-[#8C5119] via-[#B97228] to-[#8C5119]"
        : "bg-gradient-to-r from-[#1E6A3A] via-[#348F55] to-[#1E6A3A]";

  const sponsorshipTierSpecies: ArkIconTag | null =
    card.kind === "sponsor" &&
    card.passiveKey === "break_money_per_herbivore_tiers"
      ? "herbivore"
      : card.kind === "sponsor" &&
          card.passiveKey === "break_money_per_primate_tiers"
        ? "primate"
        : null;

  const isPinball281 =
    card.kind === "sponsor" && card.passiveKey === "pinball_arcade";
  const isDiversity219 =
    card.kind === "sponsor" && card.passiveKey === "diversity_researcher";

  const sponsorCard = card.kind === "sponsor" ? (card as ArkSponsorCard) : null;
  const animalCard = card.kind === "animal" ? (card as ArkAnimalCard) : null;

  return (
    <div
      onClick={onClick}
      style={getArkCardBgStyle(bgPanel)}
      className={`relative shrink-0 rounded-2xl border-2 overflow-hidden shadow-xl select-none flex flex-col transition ${
        isFull
          ? "w-full max-w-[330px] aspect-[5/7] border-slate-900/80"
          : `w-[132px] sm:w-[148px] aspect-[5/7] cursor-pointer ${
              selected
                ? "border-amber-300 ring-2 ring-amber-300 -translate-y-1"
                : "border-slate-900/65 hover:border-amber-300"
            }`
      }`}
    >
      {badge && (
        <span className="absolute top-1 right-1 z-30 rounded-full bg-amber-400 border border-slate-900 px-1.5 py-0.5 text-[9px] font-black text-slate-950 shadow">
          {badge}
        </span>
      )}

      {/* ================= TOP HALF: FULL-BLEED ARTWORK + OFFICIAL OVERLAY BADGES ================= */}
      <div className="relative h-[53%] w-full bg-slate-900 overflow-hidden shrink-0">
        <div className="w-full h-full" style={artStyle} />

        {/* TOP-LEFT CORNER TAB (Level for Sponsor / Cost+Size for Animal / Shield for Project) */}
        {sponsorCard && (
          <div
            className={`absolute top-0 left-0 z-10 rounded-br-2xl shadow-md flex items-center justify-center ${
              isPinball281 || isDiversity219
                ? "bg-[linear-gradient(90deg,#85AEE0_60%,#8E5B32_60%)]"
                : "bg-[#85AEE0]"
            } ${isFull ? "px-3 py-2.5" : "px-1.5 py-1"}`}
          >
            <CardSpiralLevel
              level={sponsorCard.level}
              size={isFull ? "lg" : "sm"}
            />
          </div>
        )}

        {animalCard && (
          <div
            className={`absolute top-0 left-0 z-10 rounded-br-2xl bg-[#E5B869]/95 border-r border-b border-amber-900/40 shadow-md flex items-center gap-1 ${
              isFull ? "px-2.5 py-1.5" : "px-1.5 py-1"
            }`}
          >
            <SilverCoin
              label={String(animalCard.cost)}
              size={isFull ? 26 : 18}
            />
            <span
              className={`rounded-md bg-[#7A562C] border border-white/80 font-black text-white shadow ${
                isFull ? "px-1.5 py-0.5 text-xs" : "px-1 text-[9px]"
              }`}
            >
              {animalCard.enclosureSize}
            </span>
            {animalCard.needsWaterAdj && (
              <ArkTokenIcon id="water_icon" size={isFull ? 18 : 12} />
            )}
            {animalCard.needsRockAdj && (
              <ArkTokenIcon id="rock_icon" size={isFull ? 18 : 12} />
            )}
          </div>
        )}

        {/* RED REQUIREMENT RIBBON RIGHT UNDER TOP-LEFT TAB (EXACT #235/#219 STYLE!) */}
        {card.kind !== "project" &&
          (card.requirements.length > 0 ||
            (sponsorCard && sponsorCard.requiresUpgradedAction)) && (
            <div
              className={`absolute left-0 z-10 flex items-center gap-1 rounded-r-full bg-[#D95B43] shadow-md ${
                isFull
                  ? "top-[58px] pl-3 pr-1.5 py-1"
                  : "top-[28px] pl-1.5 pr-1 py-0.5"
              }`}
            >
              {sponsorCard?.requiresUpgradedAction && (
                <span
                  title={`Yêu cầu thẻ ${sponsorCard.requiresUpgradedAction.toUpperCase()} cấp II`}
                  className={`inline-flex flex-col items-center justify-center rounded-full border-2 border-white bg-[#C54A96] font-black text-white shadow leading-none ${
                    isFull ? "w-8 h-8 text-[9px]" : "w-4 h-4 text-[6px]"
                  }`}
                >
                  <span>@</span>
                  <span>II</span>
                </span>
              )}
              {card.requirements.map((req, idx) => (
                <span key={idx} className="inline-flex items-center gap-0.5">
                  {req.count > 1 && (
                    <span
                      className={`font-black text-white ${
                        isFull ? "text-xs" : "text-[8.5px]"
                      }`}
                    >
                      {req.count}×
                    </span>
                  )}
                  <ArkCategoryCircle icon={req.icon} size={isFull ? 32 : 16} />
                </span>
              ))}
            </div>
          )}

        {/* TOP-CENTER BLUE ONGOING PASSIVE PILL (#219 DIVERSITY RESEARCHER) */}
        {isDiversity219 && (
          <div
            className={`absolute top-0 z-10 rounded-b-2xl bg-[#4D89B8]/95 border-x border-b border-white/60 shadow-md flex items-center justify-center gap-1 text-white ${
              isFull
                ? "left-[22%] right-[16%] px-2.5 py-1.5"
                : "left-[23%] right-[14%] px-1 py-0.5"
            }`}
            title="Bỏ qua yêu cầu chuồng cạnh Nước & Đá"
          >
            <ArkTokenIcon id="rock_icon" size={isFull ? 18 : 9} />
            <span className={`font-black ${isFull ? "text-xs" : "text-[7px]"}`}>
              ⬡
            </span>
            <ArkTokenIcon id="water_icon" size={isFull ? 18 : 9} />
            <span
              className={`font-black text-rose-200 ${
                isFull ? "text-xs ml-0.5" : "text-[7px]"
              }`}
            >
              ✕💧🪨
            </span>
          </div>
        )}

        {/* TOP-CENTER PINK BREAK INCOME PILL (EXACT #231/#235/#281 SPONSORSHIP STYLE!) */}
        {sponsorCard &&
          (sponsorshipTierSpecies ||
            isPinball281 ||
            sponsorCard.breakIncomeMoney ||
            sponsorCard.breakIncomeAppeal) && (
            <div
              className={`absolute top-0 z-10 rounded-b-2xl bg-[#CFA2C3]/95 border-x border-b border-white/55 shadow-md flex items-center gap-1 text-slate-950 ${
                isFull
                  ? "left-[24%] right-[12%] px-3 py-1.5 justify-center"
                  : "left-[25%] right-[6%] px-1.5 py-0.5 justify-center"
              }`}
            >
              {/* Hand income icon */}
              <svg
                width={isFull ? 28 : 14}
                height={isFull ? 14 : 8}
                viewBox="0 0 36 16"
                className="shrink-0"
              >
                <path
                  d="M1,11 L17,11 C22,11 29,7 35,4 C33,2 26,5 20,7 L10,7 L1,9 Z"
                  fill="#0F172A"
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                />
              </svg>

              {isPinball281 ? (
                <>
                  <span className="relative inline-flex items-center justify-center">
                    <ArkTokenIcon id="appeal_ticket" size={isFull ? 30 : 15} />
                    <span
                      className={`absolute font-black text-slate-950 ${
                        isFull ? "text-xs" : "text-[7px]"
                      }`}
                    >
                      10
                    </span>
                  </span>
                  <span className={`font-black ${isFull ? "text-base" : "text-[9px]"}`}>
                    :
                  </span>
                  <SilverCoin label="1" size={isFull ? 30 : 15} />
                </>
              ) : sponsorshipTierSpecies ? (
                <>
                  <div
                    className={`flex flex-col leading-[0.95] font-black text-white [text-shadow:0_1px_2px_#000,0_0_2px_#000] ${
                      isFull ? "text-[13px]" : "text-[7.5px]"
                    }`}
                  >
                    <span>1</span>
                    <span>3</span>
                    <span>5</span>
                  </div>
                  <ArkCategoryCircle
                    icon={sponsorshipTierSpecies}
                    size={isFull ? 32 : 15}
                  />
                  <span className={`font-black ${isFull ? "text-base" : "text-[9px]"}`}>
                    :
                  </span>
                  <div
                    className={`flex flex-col leading-[0.95] font-black text-white [text-shadow:0_1px_2px_#000,0_0_2px_#000] ${
                      isFull ? "text-[13px]" : "text-[7.5px]"
                    }`}
                  >
                    <span>3</span>
                    <span>6</span>
                    <span>9</span>
                  </div>
                  <SilverCoin label="X" size={isFull ? 30 : 15} />
                </>
              ) : (
                <div className="flex items-center gap-1 font-black">
                  {sponsorCard.breakIncomeMoney && (
                    <SilverCoin
                      label={String(sponsorCard.breakIncomeMoney)}
                      size={isFull ? 26 : 14}
                    />
                  )}
                  {sponsorCard.breakIncomeAppeal && (
                    <span className="inline-flex items-center gap-0.5 text-[10px]">
                      <ArkTokenIcon id="appeal_ticket" size={isFull ? 18 : 11} />
                      +{sponsorCard.breakIncomeAppeal}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

        {/* TOP-RIGHT CONTINENT & SPECIES CIRCULAR ICONS (Animals & Sponsors) */}
        {animalCard && (
          <div
            className={`absolute top-1 right-1 z-10 flex flex-col gap-0.5 ${
              badge ? "mt-5" : ""
            }`}
          >
            {animalCard.continents.map((c) => (
              <ArkCategoryCircle key={c} icon={c} size={isFull ? 28 : 15} />
            ))}
            {animalCard.species.map((s) => (
              <ArkCategoryCircle key={s} icon={s} size={isFull ? 28 : 15} />
            ))}
          </div>
        )}

        {sponsorCard && sponsorCard.icons.length > 0 && (
          <div
            className={`absolute top-1 right-1 z-10 flex flex-col gap-0.5 ${
              badge ? "mt-5" : ""
            }`}
          >
            {sponsorCard.icons.map((ic, idx) => (
              <ArkCategoryCircle
                key={`${ic}-${idx}`}
                icon={ic}
                size={isFull ? 26 : 14}
              />
            ))}
          </div>
        )}

        {/* Info / Close Action Button */}
        {isFull && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-1.5 right-1.5 z-20 w-7 h-7 rounded-full bg-slate-950/80 hover:bg-slate-900 text-white text-xs font-black inline-flex items-center justify-center cursor-pointer shadow"
          >
            ✕
          </button>
        )}
        {!isFull && onInspect && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInspect();
            }}
            className="absolute bottom-1 right-1 z-20 w-5 h-5 rounded-full bg-slate-950/80 hover:bg-slate-900 text-amber-200 text-[10px] font-serif italic font-bold inline-flex items-center justify-center cursor-pointer shadow"
            title="Phóng to xem lá bài"
          >
            i
          </button>
        )}
      </div>

      {/* ================= MIDDLE FULL-WIDTH NAME BANNER + VERTICAL CARD NUMBER ================= */}
      <div
        className={`shrink-0 flex items-center justify-between text-white shadow-sm ${bannerGradient} ${
          isFull ? "px-3 py-1.5" : "px-1.5 py-0.5"
        }`}
      >
        {isPinball281 && (
          <span
            className={`shrink-0 font-black text-white/95 ${
              isFull ? "text-base mr-1" : "text-[9px] mr-0.5"
            }`}
            title="Promo Card"
          >
            ✳
          </span>
        )}
        <div className="min-w-0 flex-1 text-center">
          <div
            className={`font-black uppercase tracking-wide truncate ${
              isFull ? "text-[14px] leading-tight" : "text-[8.5px] leading-tight"
            }`}
          >
            {card.nameVi}
          </div>
          {isFull && (
            <div className="text-[10px] tracking-wider opacity-90 uppercase truncate">
              {card.nameEn}
            </div>
          )}
        </div>
        <span
          className={`shrink-0 font-mono font-black text-slate-950/85 [writing-mode:vertical-rl] ${
            isFull ? "text-[11px] ml-1" : "text-[7px] ml-0.5"
          }`}
        >
          {card.number}
        </span>
      </div>

      {/* ================= BOTTOM HALF: OFFICIAL TEXTURED LINEN BODY + YELLOW TRIGGER PILL ================= */}
      <div
        className={`relative flex-1 min-h-0 flex flex-col justify-between ${
          isFull ? "p-3" : "p-1"
        }`}
      >
        {/* Main rule text (shown clearly on full view or concise on hand view) */}
        <p
          className={`font-semibold text-slate-800 leading-snug ${
            isFull
              ? "text-[11.5px] bg-white/40 rounded-lg px-2 py-1.5"
              : "text-[7.5px] line-clamp-3"
          }`}
        >
          {card.kind === "project" ? card.descriptionVi : card.abilityVi}
        </p>

        {/* Bottom Row: Yellow Immediate Effect Pill (left — exact #235 style!) & Stat Badges (right) */}
        <div className="flex items-end justify-between gap-1 pt-1">
          {/* Bottom-Left Yellow Immediate Effect Box */}
          {isDiversity219 ? (
            <div
              className={`rounded-tr-xl bg-gradient-to-tr from-[#E3CA3E] via-[#EFE066] to-[#EAD752] border-t border-r border-amber-700/40 shadow-sm inline-flex items-center gap-0.5 ${
                isFull ? "-ml-3 -mb-3 px-2.5 py-1.5" : "-ml-1 -mb-1 px-1 py-0.5"
              }`}
              title="Ngay lập tức: +2$ cho mỗi biểu tượng Nước hoặc Đá"
            >
              <span className={`font-black text-slate-950 ${isFull ? "text-lg" : "text-[9px]"}`}>
                ⚡
              </span>
              <ArkTokenIcon id="water_icon" size={isFull ? 18 : 9} />
              <span className={`font-black text-slate-950 ${isFull ? "text-sm" : "text-[8px]"}`}>
                /
              </span>
              <ArkTokenIcon id="rock_icon" size={isFull ? 18 : 9} />
              <span className={`font-black text-slate-950 ${isFull ? "text-sm" : "text-[8px]"}`}>
                :
              </span>
              <SilverCoin label="2" size={isFull ? 24 : 12} />
            </div>
          ) : isPinball281 ? (
            <div
              className={`rounded-tr-xl bg-gradient-to-tr from-[#E3CA3E] via-[#EFE066] to-[#EAD752] border-t border-r border-amber-700/40 shadow-sm inline-flex items-center gap-1 ${
                isFull ? "-ml-3 -mb-3 px-2.5 py-1.5" : "-ml-1 -mb-1 px-1 py-0.5"
              }`}
              title="Đặt ô Phòng Máy Pinball (1 ô)"
            >
              <span className={`font-black text-slate-950 ${isFull ? "text-xl" : "text-[10px]"}`}>
                ⚡
              </span>
              <span
                className={`inline-flex items-center justify-center rounded border border-slate-950 bg-white font-black text-slate-950 ${
                  isFull ? "w-7 h-7 text-xs" : "w-3.5 h-3.5 text-[7px]"
                }`}
              >
                ⬡
              </span>
            </div>
          ) : sponsorshipTierSpecies ? (
            <div
              className={`-ml-1 -mb-1 rounded-tr-xl bg-gradient-to-tr from-[#E3CA3E] via-[#EFE066] to-[#EAD752] border-t border-r border-amber-700/40 shadow-sm inline-flex items-center gap-1 ${
                isFull ? "-ml-3 -mb-3 px-3 py-2" : "px-1.5 py-0.5"
              }`}
            >
              <span className={`font-black text-slate-950 ${isFull ? "text-xl" : "text-[11px]"}`}>
                ⚡
              </span>
              <ArkCategoryCircle
                icon={sponsorshipTierSpecies}
                size={isFull ? 32 : 14}
              />
              <span className={`font-black text-slate-950 ${isFull ? "text-lg" : "text-[9px]"}`}>
                :
              </span>
              <span className="relative inline-flex items-center justify-center">
                <ArkTokenIcon id="appeal_ticket" size={isFull ? 34 : 15} />
                <span
                  className={`absolute font-black text-slate-950 ${
                    isFull ? "text-base" : "text-[8px]"
                  }`}
                >
                  1
                </span>
              </span>
            </div>
          ) : sponsorCard &&
            (sponsorCard.immediateMoney || sponsorCard.immediateXTokens) ? (
            <div
              className={`rounded-tr-xl bg-[#EFE066]/95 border-t border-r border-amber-700/40 shadow-sm inline-flex items-center gap-1 ${
                isFull ? "-ml-3 -mb-3 px-3 py-1.5" : "-ml-1 -mb-1 px-1.5 py-0.5"
              }`}
            >
              <span className={`font-black text-slate-950 ${isFull ? "text-base" : "text-[10px]"}`}>
                ⚡
              </span>
              {sponsorCard.immediateMoney && (
                <SilverCoin
                  label={`+${sponsorCard.immediateMoney}`}
                  size={isFull ? 24 : 14}
                />
              )}
              {sponsorCard.immediateXTokens && (
                <span className="inline-flex items-center gap-0.5 font-black text-slate-950 text-[10px]">
                  +{sponsorCard.immediateXTokens}
                  <ArkTokenIcon id="x_token" size={isFull ? 18 : 11} />
                </span>
              )}
            </div>
          ) : (
            <div />
          )}

          {/* Bottom-Right Official Zoo Card Bonus Tabs (flush with card bottom edge) */}
          <div
            className={`flex items-end ${
              isFull ? "-mb-3 -mr-1.5 gap-1" : "-mb-1 -mr-0.5 gap-0.5"
            }`}
          >
            {card.kind !== "project" && card.reputation > 0 && (
              <ArkCardBonusTab
                kind="reputation"
                value={card.reputation}
                height={isFull ? 54 : 26}
                title={`+${card.reputation} Uy Tín`}
              />
            )}
            {card.kind !== "project" && card.conservation > 0 && (
              <ArkCardBonusTab
                kind="conservation"
                value={card.conservation}
                height={isFull ? 54 : 26}
                title={`+${card.conservation} Điểm Bảo Tồn`}
              />
            )}
            {card.kind !== "project" && card.appeal > 0 && (
              <ArkCardBonusTab
                kind="appeal"
                value={card.appeal}
                height={isFull ? 54 : 26}
                title={`+${card.appeal} Điểm Hấp Dẫn`}
              />
            )}
            {isDiversity219 && (
              <div
                className={`rounded-tl-xl bg-gradient-to-br from-[#A66C3E] to-[#8C5229] border-t border-l border-amber-950/40 text-white shadow-sm flex flex-col items-end justify-center ${
                  isFull ? "px-2.5 py-1.5 -mr-1.5" : "px-1 py-0.5 -mr-0.5"
                }`}
                title="Cuối ván: +2 Sức Hút cho mỗi cặp Nước + Đá (tối đa 3 lần = +6)"
              >
                <span
                  className={`font-black leading-none text-amber-100 ${
                    isFull ? "text-[9px] mb-0.5" : "text-[5.5px]"
                  }`}
                >
                  max. 3×
                </span>
                <div className="flex items-center gap-0.5 leading-none font-black">
                  <span className={isFull ? "text-sm" : "text-[7px]"}>⏳</span>
                  <ArkTokenIcon id="water_icon" size={isFull ? 16 : 8} />
                  <span className={isFull ? "text-xs" : "text-[6px]"}>+</span>
                  <ArkTokenIcon id="rock_icon" size={isFull ? 16 : 8} />
                  <span className={isFull ? "text-xs" : "text-[6px]"}>:</span>
                  <span className="relative inline-flex items-center justify-center">
                    <ArkTokenIcon id="appeal_ticket" size={isFull ? 20 : 10} />
                    <span
                      className={`absolute font-black text-slate-950 ${
                        isFull ? "text-[10px]" : "text-[6px]"
                      }`}
                    >
                      2
                    </span>
                  </span>
                </div>
              </div>
            )}
            {isPinball281 && (
              <div
                className={`rounded-tl-xl bg-gradient-to-br from-[#A66C3E] to-[#8C5229] border-t border-l border-amber-950/40 text-white shadow-sm flex flex-col items-end justify-center ${
                  isFull ? "px-2.5 py-1.5 -mr-1.5" : "px-1 py-0.5 -mr-0.5"
                }`}
                title="Cuối ván: +2 Sức Hút cho mỗi đối thủ có Sức Hút cao hơn bạn (tối đa +4)"
              >
                <div className="flex items-center gap-0.5 leading-none font-black">
                  <span className={isFull ? "text-sm" : "text-[7px]"}>⏳</span>
                  <span className={isFull ? "text-[11px]" : "text-[6.5px]"}>
                    👤&lt;👤:
                  </span>
                  <span className="relative inline-flex items-center justify-center">
                    <ArkTokenIcon id="appeal_ticket" size={isFull ? 20 : 10} />
                    <span
                      className={`absolute font-black text-slate-950 ${
                        isFull ? "text-[10px]" : "text-[6px]"
                      }`}
                    >
                      2
                    </span>
                  </span>
                </div>
                <span
                  className={`font-black leading-none text-amber-100 ${
                    isFull ? "text-[9px] mt-0.5" : "text-[5.5px]"
                  }`}
                >
                  (max 4)
                </span>
              </div>
            )}
            {card.kind === "project" && (
              <span
                className={`inline-flex items-center gap-0.5 rounded bg-emerald-900/90 px-1.5 py-0.5 font-mono font-black text-emerald-100 ${
                  isFull ? "mb-3 mr-1.5 text-[11px]" : "mb-1 mr-0.5 text-[8.5px]"
                }`}
              >
                🌿 {card.tiers.map((t) => t.conservationReward).join("/")}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
