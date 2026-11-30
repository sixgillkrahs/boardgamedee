"use client";

import React from "react";
import {
  BUILDING_SPECS,
  type ArkAssociationBoard,
  type ArkBuildingKind,
  type ArkContinent,
  type ArkPublicPlayerView,
  type ArkUniversityId,
} from "@/cartridges/ark-nova";
import {
  ArkSvgCylinder,
  ArkSvgToken,
  type ArkTokenId,
} from "@/canvas/ark-nova-tokens";

interface ArkReputationTrackProps {
  players: ArkPublicPlayerView[];
  viewerSeatNo: number | null;
  compact?: boolean;
}

const PLAYER_TOKEN_COLORS = [
  { fill: "#10b981", stroke: "#ecfdf5", label: "text-emerald-950" },
  { fill: "#f59e0b", stroke: "#fffbeb", label: "text-amber-950" },
  { fill: "#38bdf8", stroke: "#f0f9ff", label: "text-sky-950" },
  { fill: "#f43f5e", stroke: "#fff1f2", label: "text-rose-950" },
];

// Faithful proportions matching the official Ark Nova Reputation Track:
// Slot 1 is extra wide (with graduation cap), Slots 2-3 medium-wide, Slots 4-15 uniform.
const SLOT_WIDTHS = [
  175, // 1
  94, // 2
  94, // 3
  62, // 4
  62, // 5
  62, // 6
  62, // 7
  62, // 8
  62, // 9
  62, // 10
  62, // 11
  62, // 12
  62, // 13
  62, // 14
  62, // 15
] as const;

const MILESTONE_HINTS: Record<number, { short: string; title: string }> = {
  5: { short: "⬆II", title: "Mốc 5: Nâng cấp 1 thẻ Hành Động lên Mặt II" },
  8: { short: "🃏+1", title: "Mốc 8: Rút ngay 1 lá bài từ chồng úp" },
  10: { short: "🌿+1", title: "Mốc 10: +1 điểm Bảo Tồn" },
  12: { short: "+X", title: "Mốc 12: +1 X-Token" },
  15: { short: "🌿+1", title: "Mốc 15: +1 Bảo Tồn & +1 Sức Hút" },
};

export function ArkReputationTrack({
  players,
  viewerSeatNo,
  compact = false,
}: ArkReputationTrackProps) {
  const gap = 5;
  const arrowTip = 10;
  const trackTop = compact ? 5 : 6;
  const trackH = compact ? 34 : 40;
  const ticketW = 30;
  const padX = 6;
  const milestoneRowH = compact ? 0 : 16;

  // Precompute x start/end for all 15 chevron slots
  const slots: {
    rep: number;
    x: number;
    w: number;
    cx: number;
    isPlum: boolean;
  }[] = [];

  let cursorX = padX;
  for (let i = 0; i < 15; i++) {
    const w = SLOT_WIDTHS[i];
    const rep = i + 1;
    slots.push({
      rep,
      x: cursorX,
      w,
      cx: cursorX + w * 0.5 + (rep === 1 ? 10 : 2),
      isPlum: rep >= 10,
    });
    cursorX += w + gap;
  }

  const ticketX = cursorX + 2;
  const totalW = ticketX + ticketW + padX + 2;
  const totalH = trackTop * 2 + trackH + milestoneRowH;

  // Group players by their clamped reputation (1..15)
  const playersByRep = new Map<number, { player: ArkPublicPlayerView; colorIdx: number }[]>();
  players.forEach((p, idx) => {
    const rep = Math.max(1, Math.min(15, p.reputation));
    const list = playersByRep.get(rep) ?? [];
    list.push({ player: p, colorIdx: idx % PLAYER_TOKEN_COLORS.length });
    playersByRep.set(rep, list);
  });

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-amber-700/50 bg-[#EAD9AA] shadow-inner">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        className={`w-full block select-none ${
          compact ? "min-w-[540px] h-[30px] sm:h-[36px]" : "min-w-[640px] h-[48px] sm:h-[56px]"
        }`}
        role="img"
        aria-label="Thanh Danh Tiếng Ark Nova (1 đến 15)"
      >
        {/* Warm parchment cream background */}
        <rect x={0} y={0} width={totalW} height={totalH} fill="#EAD9AA" />

        {/* Subtle inner top/bottom parchment highlight */}
        <line
          x1={0}
          y1={1}
          x2={totalW}
          y2={1}
          stroke="#F5E9C8"
          strokeWidth={1.5}
        />
        <line
          x1={0}
          y1={totalH - 1}
          x2={totalW}
          y2={totalH - 1}
          stroke="#C8B27C"
          strokeWidth={1.5}
        />

        {/* 15 Interlocking Chevron Segments */}
        {slots.map((s) => {
          const y0 = trackTop;
          const ym = trackTop + trackH * 0.5;
          const y1 = trackTop + trackH;
          const x0 = s.x;
          const x1 = s.x + s.w;

          // Slot 1 has a flat left edge; Slots 2..15 have an indented chevron left edge
          const points =
            s.rep === 1
              ? `${x0},${y0} ${x1 - arrowTip},${y0} ${x1},${ym} ${x1 - arrowTip},${y1} ${x0},${y1}`
              : `${x0},${y0} ${x1 - arrowTip},${y0} ${x1},${ym} ${x1 - arrowTip},${y1} ${x0},${y1} ${x0 + arrowTip},${ym}`;

          const fill = s.isPlum ? "#A45B72" : "#5A9B8E";
          const topHighlight = s.isPlum ? "#B86E85" : "#6FB0A3";
          const milestone = MILESTONE_HINTS[s.rep];
          const occupants = playersByRep.get(s.rep) ?? [];

          return (
            <g key={s.rep}>
              <title>
                {`Danh Tiếng ${s.rep}${milestone ? ` — ${milestone.title}` : ""}${
                  occupants.length > 0
                    ? ` | Đang ở đây: ${occupants.map((o) => o.player.displayName).join(", ")}`
                    : ""
                }`}
              </title>

              {/* Main chevron body */}
              <polygon points={points} fill={fill} />

              {/* Subtle crisp top bevel edge */}
              <line
                x1={s.rep === 1 ? x0 + 1 : x0 + 2}
                y1={y0 + 1}
                x2={x1 - arrowTip - 1}
                y2={y0 + 1}
                stroke={topHighlight}
                strokeWidth={1.2}
                opacity={0.75}
              />

              {/* Graduation Cap Icon on Slot 1 */}
              {s.rep === 1 && (
                <g transform={`translate(${x0 + 8}, ${ym - 12})`}>
                  {/* Cap base */}
                  <path
                    d="M8,13 L8,19 C8,22 22,22 22,19 L22,13 Z"
                    fill="#3F4246"
                    stroke="#1F2226"
                    strokeWidth="0.9"
                  />
                  {/* Cap diamond top */}
                  <polygon
                    points="15,2 30,9 15,16 0,9"
                    fill="#1D1F22"
                    stroke="#4B5056"
                    strokeWidth="0.8"
                  />
                  {/* Highlight sheen on cap */}
                  <polygon points="15,4 25,9 15,12 5,9" fill="#32363B" opacity="0.6" />
                  {/* Tassel */}
                  <path
                    d="M15,9 L26,12 L26,18"
                    fill="none"
                    stroke="#1D1F22"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <circle cx="26" cy="19" r="1.8" fill="#1D1F22" />
                </g>
              )}

              {/* Segment Number */}
              <text
                x={s.cx}
                y={ym + 1}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#F7EBC6"
                fontSize={compact ? 17 : 19}
                fontWeight={800}
                fontFamily="ui-sans-serif, system-ui, sans-serif"
                opacity={occupants.length > 0 ? 0.35 : 0.96}
              >
                {s.rep}
              </text>

              {/* Milestone mini-badge underneath in full mode */}
              {!compact && milestone && (
                <text
                  x={s.cx}
                  y={trackTop + trackH + 10.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={s.isPlum ? "#7C2D47" : "#1E5248"}
                  fontSize={9.5}
                  fontWeight={900}
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {milestone.short}
                </text>
              )}

              {/* Live Player Wooden Cylinder Markers sitting on this Reputation Chevron */}
              {occupants.map((occ, oIdx) => {
                const isSelf =
                  viewerSeatNo !== null && occ.player.seatNo === viewerSeatNo;
                const spread =
                  occupants.length > 1
                    ? (oIdx - (occupants.length - 1) / 2) * 16
                    : 0;
                const px = s.cx + spread;
                const py = ym;

                return (
                  <ArkSvgCylinder
                    key={occ.player.seatNo}
                    playerIndex={occ.colorIdx}
                    cx={px}
                    cy={py}
                    size={compact ? 24 : 28}
                    highlightSelf={isSelf}
                    badgeText={occ.player.displayName.slice(0, 1).toUpperCase()}
                  />
                );
              })}
            </g>
          );
        })}

        {/* End Appeal +1 Ticket Icon (faithful notched salmon-orange ticket) */}
        <g transform={`translate(${ticketX}, ${trackTop + 1})`}>
          <title>Đạt cuối thanh Danh Tiếng (15): +1 Sức Hút & +1 Bảo Tồn</title>
          <path
            d={`M0,0 L${ticketW},0 L${ticketW},${trackH * 0.36} A4,4 0 0,0 ${ticketW},${trackH * 0.62} L${ticketW},${trackH - 2} L0,${trackH - 2} L0,${trackH * 0.62} A4,4 0 0,0 0,${trackH * 0.36} Z`}
            fill="#EBA189"
            stroke="#5C3B31"
            strokeWidth="1.2"
          />
          <line
            x1={4}
            y1={7}
            x2={ticketW - 4}
            y2={7}
            stroke="#C96F53"
            strokeWidth="1.3"
          />
          <line
            x1={4}
            y1={trackH - 9}
            x2={ticketW - 4}
            y2={trackH - 9}
            stroke="#C96F53"
            strokeWidth="1.3"
          />
          <text
            x={ticketW * 0.5}
            y={(trackH - 2) * 0.5 + 0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#0F172A"
            fontSize={compact ? 16 : 18}
            fontWeight={900}
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            1
          </text>
        </g>
      </svg>
    </div>
  );
}

interface ArkConservationTrackProps {
  players: ArkPublicPlayerView[];
  viewerSeatNo: number | null;
  compact?: boolean;
}

function ConservationShield({
  cx,
  cy,
  label,
  scale = 1,
}: {
  cx: number;
  cy: number;
  label: string;
  scale?: number;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {/* Outer dark green rim + white border */}
      <path
        d="M0,-16 C6,-15 11,-13 15,-11 C15,1 11,11 0,18 C-11,11 -15,1 -15,-11 C-11,-13 -6,-15 0,-16 Z"
        fill="#FFFFFF"
        stroke="#1F5E34"
        strokeWidth="1.6"
      />
      {/* Left half green fill */}
      <path
        d="M0,-14 C-5,-13 -9.5,-11.5 -12.8,-9.8 C-12.6,0.5 -9.2,9.2 0,15.4 Z"
        fill="#4E9E5C"
      />
      {/* Right half soft cream-white fill */}
      <path
        d="M0,-14 C5,-13 9.5,-11.5 12.8,-9.8 C12.6,0.5 9.2,9.2 0,15.4 Z"
        fill="#F4FBF5"
      />
      {/* Inner shield outline */}
      <path
        d="M0,-14 C5,-13 9.5,-11.5 12.8,-9.8 C12.6,0.5 9.2,9.2 0,15.4 C-9.2,9.2 -12.6,0.5 -12.8,-9.8 C-9.5,-11.5 -5,-13 0,-14 Z"
        fill="none"
        stroke="#276B3E"
        strokeWidth="1.2"
      />
      <text
        x={0}
        y={1}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#0F172A"
        fontSize={label.length >= 2 ? 12.5 : 14}
        fontWeight={900}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    </g>
  );
}

function YellowPentagon({
  cx,
  cy,
  r = 16,
}: {
  cx: number;
  cy: number;
  r?: number;
}) {
  const pts: string[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (-90 + i * 72) * (Math.PI / 180);
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return (
    <polygon
      points={pts.join(" ")}
      fill="#EAEF38"
      stroke="#8FA81B"
      strokeWidth="1.6"
    />
  );
}

export function ArkConservationTrack({
  players,
  viewerSeatNo,
  compact = false,
}: ArkConservationTrackProps) {
  const cols = 11; // 0..10
  const padX = 10;
  const gap = 10;
  const cellW = 74;
  const topY = 6;
  const normalH = 44;
  const deepH = 56;
  const bottomBonusH = compact ? 30 : 44;
  const totalW = padX * 2 + cols * cellW + (cols - 1) * gap;
  const totalH = topY + deepH + bottomBonusH;

  const playersByCons = new Map<
    number,
    { player: ArkPublicPlayerView; colorIdx: number }[]
  >();
  players.forEach((p, idx) => {
    const clamped = Math.max(0, Math.min(10, p.conservation));
    const list = playersByCons.get(clamped) ?? [];
    list.push({ player: p, colorIdx: idx % PLAYER_TOKEN_COLORS.length });
    playersByCons.set(clamped, list);
  });

  const shieldSlots = new Set([0, 2, 5, 8, 10]);

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-amber-900/70 bg-[#472B1A] shadow-inner">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        className={`w-full block select-none ${
          compact ? "min-w-[540px] h-[54px] sm:h-[64px]" : "min-w-[660px] h-[74px] sm:h-[88px]"
        }`}
        role="img"
        aria-label="Thanh Bảo Tồn Ark Nova (0 đến 10)"
      >
        <defs>
          <linearGradient id="ark-wood-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#563522" />
            <stop offset="50%" stopColor="#462A1A" />
            <stop offset="100%" stopColor="#3B2214" />
          </linearGradient>
          <linearGradient id="ark-cons-green" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#54A562" />
            <stop offset="100%" stopColor="#3D854B" />
          </linearGradient>
        </defs>

        {/* Dark wood plank background + subtle grain lines */}
        <rect x={0} y={0} width={totalW} height={totalH} fill="url(#ark-wood-bg)" />
        {[12, 26, 42, 58, 74, 88].map((gy) => (
          <line
            key={gy}
            x1={0}
            y1={gy}
            x2={totalW}
            y2={gy + 1.5}
            stroke="#2B170C"
            strokeWidth={1.2}
            opacity={0.38}
          />
        ))}

        {/* 11 Conservation Shield-Bottomed Spaces (0..10) */}
        {Array.from({ length: cols }, (_, val) => {
          const x = padX + val * (cellW + gap);
          const cx = x + cellW * 0.5;
          const h = val === 0 ? deepH : normalH;
          const yBottom = topY + h;
          const yShoulder = yBottom - 10;
          const r = 5;

          const bannerPath = `
            M ${x + r},${topY}
            L ${x + cellW - r},${topY}
            Q ${x + cellW},${topY} ${x + cellW},${topY + r}
            L ${x + cellW},${yShoulder}
            L ${cx},${yBottom}
            L ${x},${yShoulder}
            L ${x},${topY + r}
            Q ${x},${topY} ${x + r},${topY}
            Z
          `;

          const occupants = playersByCons.get(val) ?? [];
          const hasShield = shieldSlots.has(val);

          return (
            <g key={val}>
              <title>
                {`Bảo Tồn ${val}${
                  val === 2
                    ? " — Mốc thưởng: Nâng cấp Hành Động / +1 Nhân sự / Thưởng Bảo Tồn"
                    : val === 5 || val === 8
                      ? " — Mốc thưởng Bảo Tồn (hoặc +5 Tiền/Break)"
                      : val === 10
                        ? " — Mốc 10: Bỏ 1 lá Tính Điểm Cuối Ván (giữ 1 lá)"
                        : ""
                }${
                  occupants.length > 0
                    ? ` | Người chơi: ${occupants
                        .map((o) => `${o.player.displayName} (${o.player.conservation})`)
                        .join(", ")}`
                    : ""
                }`}
              </title>

              {/* Drop shadow under banner */}
              <path
                d={bannerPath}
                transform="translate(0, 2)"
                fill="rgba(0,0,0,0.35)"
              />
              {/* Green banner cell */}
              <path
                d={bannerPath}
                fill="url(#ark-cons-green)"
                stroke="#B8E0BE"
                strokeWidth="1.4"
              />

              {/* Subtle faint number on plain spaces 1,3,4,6,7,9 */}
              {!hasShield && (
                <text
                  x={cx}
                  y={topY + h * 0.45}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#DDF5E1"
                  fontSize={13}
                  fontWeight={800}
                  opacity={occupants.length > 0 ? 0.25 : 0.42}
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {val}
                </text>
              )}

              {/* Iconic Half-Green / Half-White Shield Emblem on 0, 2, 5, 8, 10 */}
              {hasShield && (
                <ConservationShield
                  cx={cx}
                  cy={val === 0 ? yBottom - 4 : yBottom - 6}
                  label={String(val)}
                  scale={compact ? 0.85 : 0.96}
                />
              )}

              {/* Milestone Bonus Icons under 2, 5, 8, 10 */}
              {val === 2 && (
                <g>
                  {/* Curved white arrows left & right */}
                  <path
                    d={`M ${cx - 17},${yBottom - 8} Q ${cx - 34},${yBottom - 4} ${cx - 38},${yBottom + 9}`}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${cx - 38},${yBottom + 13} ${cx - 42},${yBottom + 6} ${cx - 33},${yBottom + 7}`}
                    fill="#FFFFFF"
                  />
                  <path
                    d={`M ${cx + 17},${yBottom - 8} Q ${cx + 34},${yBottom - 4} ${cx + 38},${yBottom + 9}`}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${cx + 38},${yBottom + 13} ${cx + 33},${yBottom + 7} ${cx + 42},${yBottom + 6}`}
                    fill="#FFFFFF"
                  />

                  {/* Left Yellow Pentagon: Upgrade Action II */}
                  <YellowPentagon cx={cx - 40} cy={yBottom + 27} r={compact ? 14 : 17} />
                  <rect
                    x={cx - 49}
                    y={yBottom + 17}
                    width={15}
                    height={19}
                    rx={2.5}
                    fill="#FFFFFF"
                    stroke="#1E293B"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={cx - 48}
                    y={yBottom + 28}
                    width={13}
                    height={7}
                    fill="#9D174D"
                  />
                  <text
                    x={cx - 41.5}
                    y={yBottom + 32}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#FFFFFF"
                    fontSize={7.5}
                    fontWeight={900}
                  >
                    II
                  </text>
                  <path
                    d={`M ${cx - 35},${yBottom + 21} A 5,5 0 0,1 ${cx - 35},${yBottom + 31}`}
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="1.6"
                  />

                  {/* Right Yellow Pentagon: +1 Association Worker */}
                  <YellowPentagon cx={cx + 40} cy={yBottom + 27} r={compact ? 14 : 17} />
                  <circle cx={cx + 41} cy={yBottom + 21} r={4.5} fill="#0F172A" />
                  <path
                    d={`M ${cx + 32},${yBottom + 35} C ${cx + 32},${yBottom + 27} ${cx + 50},${yBottom + 27} ${cx + 50},${yBottom + 35} Z`}
                    fill="#0F172A"
                  />
                  <text
                    x={cx + 33}
                    y={yBottom + 31}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#FFFFFF"
                    fontSize={10}
                    fontWeight={900}
                  >
                    +
                  </text>
                </g>
              )}

              {(val === 5 || val === 8) && (
                <g>
                  {/* Side arrows + center down arrow */}
                  <path
                    d={`M ${cx - 17},${yBottom - 8} Q ${cx - 28},${yBottom - 3} ${cx - 30},${yBottom + 6}`}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <polygon
                    points={`${cx - 30},${yBottom + 10} ${cx - 34},${yBottom + 4} ${cx - 26},${yBottom + 4}`}
                    fill="#FFFFFF"
                  />
                  <path
                    d={`M ${cx + 17},${yBottom - 8} Q ${cx + 28},${yBottom - 3} ${cx + 30},${yBottom + 6}`}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <polygon
                    points={`${cx + 30},${yBottom + 10} ${cx + 26},${yBottom + 4} ${cx + 34},${yBottom + 4}`}
                    fill="#FFFFFF"
                  />
                  <line
                    x1={cx}
                    y1={yBottom + 8}
                    x2={cx}
                    y2={yBottom + 14}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  {/* Yellow Pentagon + Silver [5] Money Coin */}
                  <YellowPentagon cx={cx} cy={yBottom + 27} r={compact ? 14 : 17} />
                  <rect
                    x={cx - 9}
                    y={yBottom + 18}
                    width={18}
                    height={18}
                    rx={4}
                    fill="#334155"
                    stroke="#CBD5E1"
                    strokeWidth="1.2"
                  />
                  <text
                    x={cx}
                    y={yBottom + 27.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#FFFFFF"
                    fontSize={11.5}
                    fontWeight={900}
                  >
                    5
                  </text>
                </g>
              )}

              {val === 10 && (
                <g>
                  {/* Down arrow between two Final Scoring Hourglass cards (left crossed out) */}
                  <line
                    x1={cx}
                    y1={yBottom + 10}
                    x2={cx}
                    y2={yBottom + 23}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <polygon
                    points={`${cx},${yBottom + 27} ${cx - 4},${yBottom + 21} ${cx + 4},${yBottom + 21}`}
                    fill="#FFFFFF"
                  />
                  {/* Left Red Final Scoring Card (Crossed Out) */}
                  <rect
                    x={cx - 26}
                    y={yBottom + 17}
                    width={17}
                    height={22}
                    rx={2.5}
                    fill="#B94B38"
                    stroke="#FCA5A5"
                    strokeWidth="1"
                  />
                  <line
                    x1={cx - 26}
                    y1={yBottom + 17}
                    x2={cx - 9}
                    y2={yBottom + 39}
                    stroke="#EF4444"
                    strokeWidth="2.4"
                  />
                  <line
                    x1={cx - 9}
                    y1={yBottom + 17}
                    x2={cx - 26}
                    y2={yBottom + 39}
                    stroke="#EF4444"
                    strokeWidth="2.4"
                  />
                  {/* Right Red Final Scoring Card (Kept) */}
                  <rect
                    x={cx + 9}
                    y={yBottom + 17}
                    width={17}
                    height={22}
                    rx={2.5}
                    fill="#B94B38"
                    stroke="#FED7AA"
                    strokeWidth="1"
                  />
                  <polygon
                    points={`${cx + 13},${yBottom + 22} ${cx + 22},${yBottom + 22} ${cx + 17.5},${yBottom + 28}`}
                    fill="#FDE68A"
                  />
                  <polygon
                    points={`${cx + 13},${yBottom + 34} ${cx + 22},${yBottom + 34} ${cx + 17.5},${yBottom + 28}`}
                    fill="#FDE68A"
                  />
                </g>
              )}

              {/* Live Player Conservation Wooden Cylinders */}
              {occupants.map((occ, oIdx) => {
                const isSelf =
                  viewerSeatNo !== null && occ.player.seatNo === viewerSeatNo;
                const spread =
                  occupants.length > 1
                    ? (oIdx - (occupants.length - 1) / 2) * 18
                    : 0;
                const px = cx + spread;
                const py = topY + (val === 0 ? 22 : 18);
                const beyondTen = occ.player.conservation > 10;

                return (
                  <ArkSvgCylinder
                    key={occ.player.seatNo}
                    playerIndex={occ.colorIdx}
                    cx={px}
                    cy={py}
                    size={compact ? 24 : 27}
                    highlightSelf={isSelf}
                    badgeText={
                      beyondTen
                        ? String(occ.player.conservation)
                        : occ.player.displayName.slice(0, 1).toUpperCase()
                    }
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface ArkAssociationBoardGraphicProps {
  association: ArkAssociationBoard;
  players: ArkPublicPlayerView[];
  viewerSeatNo: number | null;
  onSelectTask?: (task: {
    task: "reputation" | "partner_zoo" | "university" | "conservation_project";
    continent?: ArkContinent;
    universityId?: ArkUniversityId;
    donate?: boolean;
  }) => void;
}

function SpiralStrengthBadge({
  x,
  y,
  label,
}: {
  x: number;
  y: number;
  label: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Spiral notebook black tile */}
      <rect x={4} y={0} width={30} height={34} rx={2.5} fill="#18181B" />
      {[6, 13, 20, 27].map((ry) => (
        <rect key={ry} x={0} y={ry} width={7} height={3.5} rx={1.5} fill="#FFFFFF" stroke="#18181B" strokeWidth={0.8} />
      ))}
      <text
        x={19}
        y={18}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#FFFFFF"
        fontSize={22}
        fontWeight={900}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    </g>
  );
}

function DonationCoinShield({
  x,
  y,
  cost,
  claimed,
}: {
  x: number;
  y: number;
  cost: number;
  claimed?: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`} opacity={claimed ? 0.35 : 1}>
      {/* Silver-charcoal square coin */}
      <rect
        x={0}
        y={2}
        width={28}
        height={28}
        rx={6}
        fill="#475569"
        stroke="#1E293B"
        strokeWidth={1.6}
      />
      <rect
        x={3}
        y={4}
        width={22}
        height={11}
        rx={3}
        fill="#94A3B8"
        opacity={0.35}
      />
      <text
        x={14}
        y={16.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#FFFFFF"
        fontSize={cost >= 10 ? 13.5 : 16}
        fontWeight={900}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {cost}
      </text>
      {/* Green/white shield (+1 Conservation) */}
      <ConservationShield cx={40} cy={16} label="1" scale={0.9} />
      {claimed && (
        <line
          x1={-2}
          y1={30}
          x2={52}
          y2={2}
          stroke="#9F1239"
          strokeWidth={3}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

function WorkerSlotBox({
  x,
  y,
  w,
  h,
  workerSeats,
  players,
  viewerSeatNo,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  workerSeats: number[];
  players: ArkPublicPlayerView[];
  viewerSeatNo: number | null;
}) {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={9}
        fill="rgba(255, 255, 255, 0.38)"
        stroke="rgba(255, 255, 255, 0.55)"
        strokeWidth={1.2}
      />
      {/* Faint worker silhouette watermark */}
      <g opacity={workerSeats.length > 0 ? 0.14 : 0.3} transform={`translate(${cx}, ${y + h - 2})`}>
        <circle cx={0} cy={-31} r={9} fill="#64748B" />
        <path
          d="M-16,-4 C-16,-19 16,-19 16,-4 Z"
          fill="#64748B"
        />
      </g>
      {/* Live placed worker wooden cylinders */}
      {workerSeats.map((seatNo, idx) => {
        const pIdx = players.findIndex((p) => p.seatNo === seatNo);
        const p = players[pIdx];
        const isSelf = viewerSeatNo !== null && seatNo === viewerSeatNo;
        const spread =
          workerSeats.length > 1
            ? (idx - (workerSeats.length - 1) / 2) * 26
            : 0;
        const wx = cx + spread;
        const wy = cy;
        return (
          <g key={`${seatNo}-${idx}`}>
            <title>{`Nhân sự của ${p?.displayName ?? `#${seatNo}`}`}</title>
            <ArkSvgCylinder
              playerIndex={Math.max(0, pIdx)}
              cx={wx}
              cy={wy}
              size={28}
              highlightSelf={isSelf}
              badgeText={(p?.displayName ?? `${seatNo}`).slice(0, 1).toUpperCase()}
            />
          </g>
        );
      })}
    </g>
  );
}

const PARTNER_ZOO_LAYOUT: {
  continent: ArkContinent;
  labelVi: string;
  cx: number;
  cy: number;
  fill: string;
  stroke: string;
  globePath: string;
}[] = [
  {
    continent: "americas",
    labelVi: "Châu Mỹ",
    cx: 318,
    cy: 112,
    fill: "#8DB7C0",
    stroke: "#E0F2FE",
    globePath: "M-8,-12 L2,-11 L5,-4 L0,0 L4,9 L-2,14 L-6,5 L-11,-2 Z",
  },
  {
    continent: "europe",
    labelVi: "Châu Âu",
    cx: 432,
    cy: 56,
    fill: "#57B9D4",
    stroke: "#E0F2FE",
    globePath: "M-9,-4 L-2,-11 L9,-9 L11,-1 L3,5 L-5,6 Z",
  },
  {
    continent: "asia",
    labelVi: "Châu Á",
    cx: 546,
    cy: 56,
    fill: "#79CAB8",
    stroke: "#CCFBF1",
    globePath: "M-11,-6 L0,-11 L12,-5 L10,5 L1,10 L-8,3 Z",
  },
  {
    continent: "africa",
    labelVi: "Châu Phi",
    cx: 432,
    cy: 162,
    fill: "#8CD089",
    stroke: "#DCFCE7",
    globePath: "M-8,-10 L5,-10 L10,-1 L3,12 L-3,12 L-6,1 L-10,-3 Z",
  },
  {
    continent: "australia",
    labelVi: "Châu Úc",
    cx: 546,
    cy: 162,
    fill: "#9993C1",
    stroke: "#EDE9FE",
    globePath: "M-9,-5 L2,-8 L11,-1 L8,8 L-3,7 L-10,2 Z",
  },
];

export function ArkAssociationBoardGraphic({
  association,
  players,
  viewerSeatNo,
  onSelectTask,
}: ArkAssociationBoardGraphicProps) {
  const W = 980;
  const H = 285;
  const col0W = 156;
  const col2X = col0W;
  const col2W = 104;
  const col3X = col2X + col2W;
  const col3W = 354;
  const col4X = col3X + col3W;
  const col4W = 262;
  const col5X = col4X + col4W;
  const col5W = W - col5X;

  const donationsDone = association.donationsCount;

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-sky-400/40 bg-[#7BD2EF] shadow-lg">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full min-w-[680px] h-auto block select-none"
        role="img"
        aria-label="Bảng Hiệp Hội Ark Nova (Quyên góp 0, Danh tiếng 2, Sở thú đối tác 3, Đại học 4, Dự án bảo tồn 5)"
      >
        <defs>
          <linearGradient id="ark-assoc-blue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#77D1EE" />
            <stop offset="100%" stopColor="#8FDDF5" />
          </linearGradient>
          <linearGradient id="ark-assoc-pink" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E1A8C5" />
            <stop offset="100%" stopColor="#D799B9" />
          </linearGradient>
        </defs>

        {/* Main sky-blue Association panel */}
        <rect x={0} y={0} width={W} height={H} fill="url(#ark-assoc-blue)" />

        {/* COLUMN 0: DONATIONS (Pink/Rose section) */}
        <g
          className={onSelectTask ? "cursor-pointer" : ""}
          onClick={() =>
            onSelectTask?.({ task: "reputation", donate: true })
          }
        >
          <title>Quyên Góp (Association Mặt II): trả 2 / 5 / 7 / 10 / 12 Tiền để nhận +1 Bảo Tồn</title>
          <rect x={0} y={0} width={col0W} height={H} fill="url(#ark-assoc-pink)" />
          {/* Alternating lighter rose stripes matching original */}
          {[48, 140, 232].map((sy) => (
            <rect
              key={sy}
              x={0}
              y={sy}
              width={col0W}
              height={46}
              fill="#F1D0E1"
              opacity={0.72}
            />
          ))}

          {/* Top-left red ribbon + Association II emblem + Spiral 0 */}
          <path d="M0,6 L42,6 A18,18 0 0,1 42,42 L0,42 Z" fill="#D94E3B" />
          <circle cx={40} cy={24} r={17} fill="#FFFFFF" stroke="#9D174D" strokeWidth={1.6} />
          <circle cx={40} cy={17} r={4.5} fill="#18181B" />
          <path d="M32,26 C32,20 48,20 48,26 Z" fill="#18181B" />
          <rect x={31} y={26} width={18} height={9} rx={2} fill="#9D174D" />
          <text x={40} y={31} textAnchor="middle" dominantBaseline="central" fill="#FFFFFF" fontSize={8} fontWeight={900}>
            II
          </text>
          <SpiralStrengthBadge x={66} y={7} label="0" />

          {/* Row 1: 1x / [Assoc II] + [2] + Shield 1 */}
          <text x={24} y={72} textAnchor="middle" dominantBaseline="central" fill="#18181B" fontSize={16} fontWeight={900}>
            1×/
          </text>
          <rect x={44} y={55} width={22} height={28} rx={3} fill="#FFFFFF" stroke="#18181B" strokeWidth={1.4} />
          <circle cx={55} cy={63} r={3.5} fill="#18181B" />
          <path d="M49,71 C49,66 61,66 61,71 Z" fill="#18181B" />
          <rect x={46} y={71} width={18} height={9} rx={1.5} fill="#9D174D" />
          <text x={55} y={76} textAnchor="middle" dominantBaseline="central" fill="#FFFFFF" fontSize={7.5} fontWeight={900}>
            II
          </text>
          <DonationCoinShield x={86} y={54} cost={2} claimed={donationsDone >= 1} />

          {/* Row 2: [5] 1 | [5] 1 */}
          <DonationCoinShield x={10} y={102} cost={5} claimed={donationsDone >= 2} />
          <DonationCoinShield x={86} y={102} cost={5} claimed={donationsDone >= 3} />

          {/* Row 3: [7] 1 | [7] 1 */}
          <DonationCoinShield x={10} y={148} cost={7} claimed={donationsDone >= 4} />
          <DonationCoinShield x={86} y={148} cost={7} claimed={donationsDone >= 5} />

          {/* Row 4: [10] 1 | [10] 1 */}
          <DonationCoinShield x={10} y={194} cost={10} claimed={donationsDone >= 6} />
          <DonationCoinShield x={86} y={194} cost={10} claimed={donationsDone >= 7} />

          {/* Row 5: ∞ + [12] 1 */}
          <text x={44} y={258} textAnchor="middle" dominantBaseline="central" fill="#18181B" fontSize={32} fontWeight={900}>
            ∞
          </text>
          <DonationCoinShield x={68} y={240} cost={12} />
        </g>

        {/* Vertical dividers */}
        <line x1={col2X} y1={0} x2={col2X} y2={H} stroke="#1E293B" strokeWidth={2.4} />
        <line x1={col3X} y1={6} x2={col3X} y2={H - 6} stroke="#1E293B" strokeWidth={2.2} />
        <line x1={col4X} y1={6} x2={col4X} y2={H - 6} stroke="#1E293B" strokeWidth={2.2} />
        <line x1={col5X} y1={6} x2={col5X} y2={H - 6} stroke="#1E293B" strokeWidth={2.2} />

        {/* COLUMN 2: REPUTATION (+2) */}
        <g
          className={onSelectTask ? "cursor-pointer" : ""}
          onClick={() => onSelectTask?.({ task: "reputation" })}
        >
          <title>Nhiệm vụ Mức 2: Tăng +2 Danh Tiếng (Reputation)</title>
          <SpiralStrengthBadge x={col2X + 8} y={7} label="2" />
          {/* Large Graduation Cap with '2' */}
          <g transform={`translate(${col2X + 20}, 78)`}>
            <path d="M16,26 L16,38 C16,44 48,44 48,38 L48,26 Z" fill="#334155" stroke="#0F172A" strokeWidth={1.4} />
            <polygon points="32,2 64,18 32,34 0,18" fill="#18181B" stroke="#475569" strokeWidth={1.2} />
            <path d="M32,18 L57,24 L57,36" fill="none" stroke="#18181B" strokeWidth={2} />
            <circle cx={57} cy={38} r={2.8} fill="#18181B" />
            <text
              x={32}
              y={18.5}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#FFFFFF"
              fontSize={19}
              fontWeight={900}
            >
              2
            </text>
          </g>
          <WorkerSlotBox
            x={col2X + 10}
            y={162}
            w={col2W - 20}
            h={112}
            workerSeats={association.workerPlacements.reputation}
            players={players}
            viewerSeatNo={viewerSeatNo}
          />
        </g>

        {/* COLUMN 3: PARTNER ZOOS (5 U-shaped Continent Tiles) */}
        <g>
          <SpiralStrengthBadge x={col3X + 8} y={7} label="3" />
          {PARTNER_ZOO_LAYOUT.map((pz) => {
            const owners = players.filter((p) =>
              p.partnerZoos.includes(pz.continent)
            );
            const selfOwns =
              viewerSeatNo !== null &&
              owners.some((o) => o.seatNo === viewerSeatNo);
            return (
              <g
                key={pz.continent}
                transform={`translate(${pz.cx}, ${pz.cy})`}
                className={onSelectTask ? "cursor-pointer" : ""}
                onClick={() =>
                  onSelectTask?.({
                    task: "partner_zoo",
                    continent: pz.continent,
                  })
                }
              >
                <title>
                  {`Sở Thú Đối Tác ${pz.labelVi} (-3$ Động Vật ${pz.labelVi})${
                    owners.length > 0
                      ? ` | Đã liên kết: ${owners.map((o) => o.displayName).join(", ")}`
                      : ""
                  }`}
                </title>
                {/* Official crisp U-shaped Partner Zoo sprite token */}
                <ArkSvgToken
                  id={`partner_${pz.continent}` as ArkTokenId}
                  x={-48}
                  y={-39}
                  width={96}
                  height={78}
                />
                {selfOwns && (
                  <circle
                    cx={0}
                    cy={2}
                    r={38}
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth={2.6}
                    strokeDasharray="6 3"
                  />
                )}

                {/* Short Vietnamese Continent Tag */}
                <rect
                  x={-26}
                  y={26}
                  width={52}
                  height={14}
                  rx={4}
                  fill="rgba(15,23,42,0.78)"
                />
                <text
                  x={0}
                  y={33}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#F8FAFC"
                  fontSize={9}
                  fontWeight={900}
                >
                  {pz.labelVi}
                </text>

                {/* Owner dots on this Partner Zoo */}
                {owners.map((o, oIdx) => {
                  const pIdx = players.findIndex((pl) => pl.seatNo === o.seatNo);
                  const pal =
                    PLAYER_TOKEN_COLORS[Math.max(0, pIdx) % PLAYER_TOKEN_COLORS.length];
                  return (
                    <circle
                      key={o.seatNo}
                      cx={-18 + oIdx * 14}
                      cy={-24}
                      r={6.5}
                      fill={pal.fill}
                      stroke={pal.stroke}
                      strokeWidth={1.5}
                    />
                  );
                })}
              </g>
            );
          })}

          <WorkerSlotBox
            x={col3X + 10}
            y={222}
            w={col3W - 20}
            h={52}
            workerSeats={association.workerPlacements.partnerZoo}
            players={players}
            viewerSeatNo={viewerSeatNo}
          />
        </g>

        {/* COLUMN 4: UNIVERSITIES (3 Temple-Roofed Building Tiles) */}
        <g>
          <SpiralStrengthBadge x={col4X + 8} y={7} label="4" />

          {/* Top University: Hand Limit 5 + Reputation (+2 Rep in our engine) */}
          {(() => {
            const uniId: ArkUniversityId = "reputation_2_hand_5";
            const owners = players.filter((p) => p.universities.includes(uniId));
            const selfOwns =
              viewerSeatNo !== null &&
              owners.some((o) => o.seatNo === viewerSeatNo);
            return (
              <g
                transform={`translate(${col4X + 148}, 56)`}
                className={onSelectTask ? "cursor-pointer" : ""}
                onClick={() =>
                  onSelectTask?.({ task: "university", universityId: uniId })
                }
              >
                <title>Đại Học Truyền Thông: Giới hạn tay 5 lá + 2 Danh Tiếng</title>
                <ArkSvgToken id="uni_hand_5" x={-56} y={-38} width={112} height={78} />
                {selfOwns && (
                  <rect
                    x={-54}
                    y={-36}
                    width={108}
                    height={72}
                    rx={8}
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth={2.6}
                  />
                )}
                {owners.map((o, oIdx) => {
                  const pIdx = players.findIndex((pl) => pl.seatNo === o.seatNo);
                  const pal =
                    PLAYER_TOKEN_COLORS[Math.max(0, pIdx) % PLAYER_TOKEN_COLORS.length];
                  return (
                    <circle key={o.seatNo} cx={-38 + oIdx * 14} cy={-26} r={6} fill={pal.fill} stroke={pal.stroke} strokeWidth={1.4} />
                  );
                })}
              </g>
            );
          })()}

          {/* Bottom-Left University: Science x2 */}
          {(() => {
            const uniId: ArkUniversityId = "science_2";
            const owners = players.filter((p) => p.universities.includes(uniId));
            const selfOwns =
              viewerSeatNo !== null &&
              owners.some((o) => o.seatNo === viewerSeatNo);
            return (
              <g
                transform={`translate(${col4X + 70}, 162)`}
                className={onSelectTask ? "cursor-pointer" : ""}
                onClick={() =>
                  onSelectTask?.({ task: "university", universityId: uniId })
                }
              >
                <title>Đại Học Khoa Học: +2 Biểu tượng Khoa Học</title>
                <ArkSvgToken id="uni_sci_2" x={-58} y={-38} width={116} height={80} />
                {selfOwns && (
                  <rect
                    x={-56}
                    y={-36}
                    width={112}
                    height={74}
                    rx={8}
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth={2.6}
                  />
                )}
                {owners.map((o, oIdx) => {
                  const pIdx = players.findIndex((pl) => pl.seatNo === o.seatNo);
                  const pal =
                    PLAYER_TOKEN_COLORS[Math.max(0, pIdx) % PLAYER_TOKEN_COLORS.length];
                  return (
                    <circle key={o.seatNo} cx={-38 + oIdx * 14} cy={-26} r={6} fill={pal.fill} stroke={pal.stroke} strokeWidth={1.4} />
                  );
                })}
              </g>
            );
          })()}

          {/* Bottom-Right University: Science 1 + Reputation 1 */}
          {(() => {
            const uniId: ArkUniversityId = "science_1_reputation_1";
            const owners = players.filter((p) => p.universities.includes(uniId));
            const selfOwns =
              viewerSeatNo !== null &&
              owners.some((o) => o.seatNo === viewerSeatNo);
            return (
              <g
                transform={`translate(${col4X + 194}, 162)`}
                className={onSelectTask ? "cursor-pointer" : ""}
                onClick={() =>
                  onSelectTask?.({ task: "university", universityId: uniId })
                }
              >
                <title>Đại Học Bảo Tồn: +1 Khoa Học & +1 Danh Tiếng</title>
                <ArkSvgToken id="uni_sci_rep" x={-58} y={-38} width={116} height={80} />
                {selfOwns && (
                  <rect
                    x={-56}
                    y={-36}
                    width={112}
                    height={74}
                    rx={8}
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth={2.6}
                  />
                )}
                {owners.map((o, oIdx) => {
                  const pIdx = players.findIndex((pl) => pl.seatNo === o.seatNo);
                  const pal =
                    PLAYER_TOKEN_COLORS[Math.max(0, pIdx) % PLAYER_TOKEN_COLORS.length];
                  return (
                    <circle key={o.seatNo} cx={-38 + oIdx * 14} cy={-26} r={6} fill={pal.fill} stroke={pal.stroke} strokeWidth={1.4} />
                  );
                })}
              </g>
            );
          })()}

          <WorkerSlotBox
            x={col4X + 10}
            y={222}
            w={col4W - 20}
            h={52}
            workerSeats={association.workerPlacements.university}
            players={players}
            viewerSeatNo={viewerSeatNo}
          />
        </g>

        {/* COLUMN 5: SUPPORT CONSERVATION PROJECT */}
        <g
          className={onSelectTask ? "cursor-pointer" : ""}
          onClick={() => onSelectTask?.({ task: "conservation_project" })}
        >
          <title>Nhiệm vụ Mức 5: Hỗ trợ Dự Án Bảo Tồn trên bảng hoặc từ tay</title>
          <SpiralStrengthBadge x={col5X + 8} y={7} label="5" />
          {/* Green Conservation Card + White Cube Arrow */}
          <g transform={`translate(${col5X + 24}, 56)`}>
            <rect
              x={4}
              y={4}
              width={52}
              height={74}
              rx={7}
              fill="#B7E4B9"
              stroke="#0F172A"
              strokeWidth={2.5}
            />
            <ConservationShield cx={30} cy={42} label="" scale={1.35} />
            {/* Isometric white cube + black curved arrow */}
            <g transform="translate(-8, 4)">
              <polygon points="12,0 24,7 12,14 0,7" fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.5} />
              <polygon points="0,7 12,14 12,27 0,20" fill="#E2E8F0" stroke="#0F172A" strokeWidth={1.5} />
              <polygon points="24,7 12,14 12,27 24,20" fill="#CBD5E1" stroke="#0F172A" strokeWidth={1.5} />
              <path
                d="M22,12 Q36,14 36,30"
                fill="none"
                stroke="#0F172A"
                strokeWidth={3.2}
                strokeLinecap="round"
              />
              <polygon points="36,36 30,26 42,26" fill="#0F172A" />
            </g>
          </g>
          <WorkerSlotBox
            x={col5X + 10}
            y={162}
            w={col5W - 20}
            h={112}
            workerSeats={association.workerPlacements.conservation}
            players={players}
            viewerSeatNo={viewerSeatNo}
          />
        </g>
      </svg>
    </div>
  );
}

interface ArkBuildingsHelpSidebarProps {
  buildUpgraded: boolean;
  maxBuildableSize: number;
  playerMoney: number;
  canInteract: boolean;
  selectedKind: ArkBuildingKind | null;
  alreadyBuiltKinds?: ArkBuildingKind[];
  onPickBuilding?: (kind: ArkBuildingKind) => void;
}

const BUILDINGS_HELP_HOTSPOTS: {
  kind: ArkBuildingKind;
  topPct: number;
  heightPct: number;
  title: string;
}[] = [
  { kind: "reptile_house", topPct: 1, heightPct: 13.5, title: "Nhà Bò Sát (Build II • Cỡ 5 • 10$)" },
  { kind: "large_bird_aviary", topPct: 14.8, heightPct: 13.2, title: "Vườn Chim Lớn (Build II • Cỡ 5 • 10$)" },
  { kind: "enclosure_1", topPct: 33.2, heightPct: 5.5, title: "Chuồng Cỡ 1 (2$)" },
  { kind: "enclosure_2", topPct: 38.7, heightPct: 6.2, title: "Chuồng Cỡ 2 (4$)" },
  { kind: "enclosure_3", topPct: 45, heightPct: 8.6, title: "Chuồng Cỡ 3 (6$)" },
  { kind: "enclosure_4", topPct: 54.2, heightPct: 9.8, title: "Chuồng Cỡ 4 (8$)" },
  { kind: "enclosure_5", topPct: 64.5, heightPct: 10.6, title: "Chuồng Cỡ 5 (10$)" },
  { kind: "petting_zoo", topPct: 75.8, heightPct: 8.8, title: "Vườn Thú Cưng (Cỡ 3 • 6$)" },
  { kind: "pavilion", topPct: 85.2, heightPct: 7.2, title: "Vọng Lâu / Pavilion (Cỡ 1 • 2$ • +1 Sức Hút)" },
  { kind: "kiosk", topPct: 92.6, heightPct: 7.2, title: "Quầy Hàng / Kiosk (Cỡ 1 • 2$ • Thu tiền Break)" },
];

export function ArkBuildingsHelpSidebar({
  buildUpgraded,
  maxBuildableSize,
  playerMoney,
  canInteract,
  selectedKind,
  alreadyBuiltKinds = [],
  onPickBuilding,
}: ArkBuildingsHelpSidebarProps) {
  const isDisabled = (kind: ArkBuildingKind) => {
    const sp = BUILDING_SPECS[kind];
    if (!canInteract) return false;
    if (alreadyBuiltKinds.includes(kind)) return true;
    if (sp.requiresUpgrade && !buildUpgraded) return true;
    if (sp.size > maxBuildableSize) return true;
    if (playerMoney < sp.cost) return true;
    return false;
  };

  return (
    <div className="h-full shrink-0 rounded-xl overflow-hidden border border-sky-400/50 bg-[#76CEEC] shadow-xl flex items-center justify-center">
      <div className="relative h-full aspect-[175/1024] max-w-[92px] min-w-[52px]">
        <img
          src="/sprites/ark-nova-buildings-help.webp"
          alt="Bảng chọn nhanh công trình Ark Nova"
          className="w-full h-full object-fill block select-none pointer-events-none"
        />

        {/* Subtle lock dim on Build-II pink top zone if Build isn't upgraded yet */}
        {!buildUpgraded && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[28.5%] bg-slate-950/35" />
        )}

        {/* Aligned interactive hitboxes over every official building graphic */}
        {BUILDINGS_HELP_HOTSPOTS.map((spot) => {
          const disabled = isDisabled(spot.kind);
          const selected = selectedKind === spot.kind;
          const clickable = canInteract && !disabled;
          return (
            <button
              key={spot.kind}
              type="button"
              disabled={!clickable}
              title={spot.title}
              onClick={() => clickable && onPickBuilding?.(spot.kind)}
              style={{
                top: `${spot.topPct}%`,
                height: `${spot.heightPct}%`,
              }}
              className={`absolute inset-x-0.5 rounded-lg transition ${
                selected
                  ? "ring-2 ring-amber-300 bg-amber-300/25"
                  : clickable
                    ? "hover:bg-white/25 hover:ring-1 hover:ring-white/70 cursor-pointer"
                    : canInteract && disabled
                      ? "bg-slate-950/40 cursor-not-allowed"
                      : "cursor-default"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

interface ArkBreakTrackBarProps {
  breakMax: number;
  breakRemaining: number;
  breakCount: number;
  isSolo: boolean;
  soloTurnsRemaining: number;
  soloBreakSchedule: number[];
  highlightStep1?: boolean;
}

export function ArkBreakTrackBar({
  breakMax,
  breakRemaining,
  breakCount,
  isSolo,
  soloTurnsRemaining,
  soloBreakSchedule,
  highlightStep1 = false,
}: ArkBreakTrackBarProps) {
  const totalSteps = Math.max(1, breakMax);
  const progress = Math.max(0, Math.min(totalSteps, totalSteps - breakRemaining));

  return (
    <div className="rounded-xl border border-amber-700/50 bg-[#D9C4A3]/15 p-2 space-y-2">
      {/* Live Break Countdown Track with Coffee Mug Token */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
          <span>
            {isSolo
              ? `☕ Chu Kỳ Solo (${soloTurnsRemaining}/27 lượt còn lại • Break kế sau ${breakRemaining} lượt)`
              : `☕ Thanh Nghỉ Giải Lao (Break #${breakCount + 1} — còn ${breakRemaining}/${breakMax} bước)`}
          </span>
        </div>
        {isSolo && soloBreakSchedule.length > 0 && (
          <span className="text-[10px] font-mono text-amber-300/90">
            Chu kỳ còn lại: {soloBreakSchedule.join(" → ")}
          </span>
        )}
      </div>

      {/* Step dots + Mug Marker */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {Array.from({ length: totalSteps + 1 }, (_, stepIdx) => {
          const remainingAtNode = totalSteps - stepIdx;
          const isCurrent = stepIdx === progress;
          const isBreakEnd = remainingAtNode === 0;
          return (
            <div
              key={stepIdx}
              className={`relative flex-1 min-w-[22px] h-7 rounded-md border flex items-center justify-center font-mono text-[10px] font-black transition ${
                isBreakEnd
                  ? "border-rose-400 bg-rose-950/80 text-rose-200"
                  : isCurrent
                    ? "border-amber-300 bg-amber-500/35 text-amber-100 ring-2 ring-amber-400/60"
                    : stepIdx < progress
                      ? "border-amber-800/50 bg-amber-950/40 text-amber-400/50"
                      : "border-slate-700 bg-slate-900/90 text-slate-300"
              }`}
              title={
                isBreakEnd
                  ? "Chạm mốc Nghỉ Giải Lao (Break)!"
                  : `Còn ${remainingAtNode} bước tới Break`
              }
            >
              {isCurrent ? (
                <svg viewBox="0 0 24 24" className="w-5 h-5">
                  <ArkSvgToken id="break_mug" x={1} y={1} width={22} height={22} />
                </svg>
              ) : isBreakEnd ? (
                "☕"
              ) : (
                remainingAtNode
              )}
            </div>
          );
        })}
      </div>

      {/* Official 6-Step Break Reference Strip */}
      <div className="relative rounded-lg overflow-hidden border border-amber-800/60 shadow-inner">
        <img
          src="/sprites/ark-nova-break-steps.webp"
          alt="Quy trình 6 bước Nghỉ Giải Lao Ark Nova (1: Giới hạn tay 3/5, 2: Gỡ token x2/Độc/Siết, 3: Thu nhân sự Hiệp Hội, 4: Bỏ ô 1-2 Display, 5: Nhận thu nhập, 6: Đặt lại cốc Break)"
          className="w-full h-auto block select-none"
        />
        {highlightStep1 && (
          <div className="pointer-events-none absolute inset-y-0 left-0 w-[11.5%] border-2 border-amber-300 bg-amber-400/20 animate-pulse" />
        )}
      </div>
    </div>
  );
}

/** Right-edge vertical Partner Zoos (4 slots) & Universities (3 slots) column matching the BGA Zoo Board */
export function ArkZooBoardRightStrip({
  player,
}: {
  player: ArkPublicPlayerView;
}) {
  const assocUpgraded = Boolean(
    player.actionOrder.find((s) => s.id === "association")?.upgraded
  );
  const pzSlots = [3, 2, 1, 0]; // top (4th, pink Assoc II) down to 1st (blue)
  const uniSlots = [2, 1, 0]; // top (3rd) down to 1st

  return (
    <div className="hidden sm:flex h-full w-[44px] md:w-[50px] shrink-0 flex-col gap-1 select-none">
      {/* Partner Zoos Column (top 2 pink Assoc II, bottom 2 sky-blue) */}
      <div className="flex-[4] min-h-0 rounded-lg overflow-hidden border border-slate-900/50 shadow-md flex flex-col">
        {pzSlots.map((slotIdx) => {
          const cont = player.partnerZoos[slotIdx];
          const isPink = slotIdx >= 2;
          return (
            <div
              key={`pz-${slotIdx}`}
              title={
                cont
                  ? `Sở Thú Đối Tác #${slotIdx + 1}: ${cont.toUpperCase()}`
                  : isPink && !assocUpgraded
                    ? `Ô Đối Tác #${slotIdx + 1} (Cần Association Mặt II)`
                    : `Ô Sở Thú Đối Tác #${slotIdx + 1} (Trống)`
              }
              className={`flex-1 flex items-center justify-center border-b last:border-b-0 border-slate-900/20 relative ${
                isPink ? "bg-[#D59AC0]" : "bg-[#76CEEC]"
              } ${isPink && !assocUpgraded && !cont ? "opacity-65" : ""}`}
            >
              {cont ? (
                <svg viewBox="0 0 96 78" className="w-9 h-7 drop-shadow">
                  <ArkSvgToken
                    id={`partner_${cont}` as ArkTokenId}
                    x={0}
                    y={0}
                    width={96}
                    height={78}
                  />
                </svg>
              ) : (
                <span className="text-[9px] font-black text-slate-900/55">
                  {slotIdx + 1}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Universities Column (3 sky-blue slots) */}
      <div className="flex-[3] min-h-0 rounded-lg overflow-hidden border border-slate-900/50 bg-[#76CEEC] shadow-md flex flex-col">
        {uniSlots.map((slotIdx) => {
          const uni = player.universities[slotIdx];
          const tokenId: ArkTokenId | null =
            uni === "reputation_2_hand_5"
              ? "uni_hand_5"
              : uni === "science_2"
                ? "uni_sci_2"
                : uni === "science_1_reputation_1"
                  ? "uni_sci_rep"
                  : null;
          return (
            <div
              key={`uni-${slotIdx}`}
              title={
                uni
                  ? `Trường Đại Học #${slotIdx + 1}: ${uni}`
                  : `Ô Trường Đại Học #${slotIdx + 1} (Trống)`
              }
              className="flex-1 flex items-center justify-center border-b last:border-b-0 border-slate-900/20"
            >
              {tokenId ? (
                <svg viewBox="0 0 64 46" className="w-9 h-6 drop-shadow">
                  <ArkSvgToken id={tokenId} x={0} y={0} width={64} height={46} />
                </svg>
              ) : (
                <span className="text-[9px] font-black text-slate-900/55">
                  🎓{slotIdx + 1}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
