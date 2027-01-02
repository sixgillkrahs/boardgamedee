"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  type HitRegion,
} from "@/canvas/engine";
import {
  SSP_SUBTYPE_COLOR,
  type SSPCard,
  type SSPPlayerView,
} from "@/cartridges/sea-salt-paper";

type SSPHitData =
  | { type: "hand"; index: number }
  | { type: "discard"; pile: 0 | 1 };

interface HandLiftMap {
  [key: string]: number;
}

const PHASE_VI: Record<SSPPlayerView["phase"], string> = {
  drawing: "RÚT BÀI",
  playing: "CHẠI ĐỘ",
  last_chance_turns: "LẦU CUỐI",
  round_over: "KẾT THÚC VÁN",
  match_over: "KẾT THÚC TRẬN",
};

const SUBTYPE_VI: Record<string, string> = {
  crab: "Còng",
  boat: "Tàu",
  fish: "Cá",
  swimmer_shark: "Ngư Sư & Cá Mập",
  shell: "Vỏ",
  octopus: "Bạch Tuộc",
  penguin: "Chim Penguin",
  sailor: "Thuyền Viên",
  lighthouse: "Hải Lan",
  school_of_fish: "Cá Vành",
  penguin_colony: "Đoàn Penguin",
  captain: "Đô Đốc",
  mermaid: "Nàng Thiên Nga",
};

const COLOR_PALETTE: Record<string, { fill: string; stroke: string; ink: string }> = {
  red: { fill: "#FCA5A5", stroke: "#B91C1C", ink: "#7F1D1D" },
  blue: { fill: "#93C5FD", stroke: "#1D4ED8", ink: "#1E3A8A" },
  teal: { fill: "#5EEAD4", stroke: "#0F766E", ink: "#134E4A" },
  purple: { fill: "#C4B5FD", stroke: "#6D28D9", ink: "#4C1D95" },
  pink: { fill: "#FBCFE8", stroke: "#BE185D", ink: "#831843" },
  orange: { fill: "#FDBA74", stroke: "#C2410C", ink: "#7C2D12" },
  yellow: { fill: "#FDE68A", stroke: "#A16207", ink: "#713F12" },
  white: { fill: "#F8FAFC", stroke: "#475569", ink: "#0F172A" },
};

function hashSeed(seed: string | undefined): number {
  let h = 2166136261;
  const s = seed ?? "";
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) {
    t = t.slice(0, -1);
  }
  return `${t}…`;
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  card: SSPCard,
  cx: number,
  cy: number,
  s: number,
  ink: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(1, s * 0.1);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const sub = card.subtype;

  if (sub === "crab") {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * s * 0.42, -s * 0.1, s * 0.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * s * 0.55, s * 0.05);
      ctx.lineTo(side * s * 0.95, -s * 0.2);
      ctx.moveTo(side * s * 0.55, s * 0.18);
      ctx.lineTo(side * s * 0.95, s * 0.3);
      ctx.stroke();
    }
  } else if (sub === "boat") {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.25);
    ctx.lineTo(0, -s * 0.45);
    ctx.lineTo(s * 0.5, s * 0.25);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.45);
    ctx.lineTo(0, s * 0.25);
    ctx.moveTo(-s * 0.18, -s * 0.12);
    ctx.lineTo(0, -s * 0.4);
    ctx.lineTo(s * 0.18, -s * 0.12);
    ctx.stroke();
  } else if (sub === "fish") {
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.48, s * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.44, 0);
    ctx.lineTo(s * 0.82, -s * 0.3);
    ctx.lineTo(s * 0.82, s * 0.3);
    ctx.closePath();
    ctx.stroke();
  } else if (sub === "swimmer_shark") {
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.5, s * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.46, 0);
    ctx.lineTo(s * 0.85, -s * 0.35);
    ctx.lineTo(s * 0.7, 0);
    ctx.lineTo(s * 0.85, s * 0.35);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.2);
    ctx.lineTo(-s * 0.25, -s * 0.5);
    ctx.stroke();
  } else if (sub === "shell") {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, s * (0.2 + i * 0.14), -0.8, 1.2);
      ctx.stroke();
    }
  } else if (sub === "octopus") {
    ctx.beginPath();
    ctx.arc(0, -s * 0.1, s * 0.3, Math.PI, 0);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = -0.6 + i * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * s * 0.28, s * 0.1);
      ctx.quadraticCurveTo(
        Math.sin(a) * s * 0.6,
        s * 0.45,
        Math.sin(a) * s * 0.8,
        s * 0.62
      );
      ctx.stroke();
    }
  } else if (sub === "penguin") {
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.34, s * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -s * 0.34, s * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 0.3);
    ctx.lineTo(s * 0.08, -s * 0.3);
    ctx.lineTo(0, -s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.42);
    ctx.lineTo(-s * 0.14, s * 0.42);
    ctx.moveTo(s * 0.14, s * 0.42);
    ctx.lineTo(s * 0.3, s * 0.42);
    ctx.stroke();
  } else if (sub === "sailor") {
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -s * 0.15);
    ctx.lineTo(s * 0.45, -s * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.18, s * 0.05);
    ctx.lineTo(0, s * 0.35);
    ctx.lineTo(s * 0.18, s * 0.05);
    ctx.stroke();
  } else if (sub === "lighthouse") {
    ctx.beginPath();
    ctx.moveTo(-s * 0.22, s * 0.45);
    ctx.lineTo(-s * 0.12, -s * 0.35);
    ctx.lineTo(s * 0.12, -s * 0.35);
    ctx.lineTo(s * 0.22, s * 0.45);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.35);
    ctx.lineTo(0, -s * 0.55);
    ctx.lineTo(s * 0.3, -s * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -s * 0.45, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (sub === "school_of_fish") {
    for (let i = -1; i <= 1; i++) {
      const x = i * s * 0.38;
      ctx.beginPath();
      ctx.ellipse(x, 0, s * 0.2, s * 0.11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + s * 0.17, 0);
      ctx.lineTo(x + s * 0.34, -s * 0.14);
      ctx.lineTo(x + s * 0.34, s * 0.14);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (sub === "penguin_colony") {
    for (let i = -1; i <= 1; i++) {
      const x = i * s * 0.36;
      ctx.beginPath();
      ctx.ellipse(x, s * 0.18, s * 0.16, s * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, -s * 0.08, s * 0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (sub === "captain") {
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -s * 0.2);
    ctx.lineTo(s * 0.45, -s * 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.2);
    ctx.lineTo(0, -s * 0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.15);
    ctx.lineTo(0, -s * 0.45);
    ctx.lineTo(s * 0.3, -s * 0.15);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, s * 0.2, s * 0.2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s * 0.42 : s * 0.18;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSSPCard(
  ctx: CanvasRenderingContext2D,
  card: SSPCard,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    selected?: boolean;
    hovered?: boolean;
    dimmed?: boolean;
    mini?: boolean;
    lift?: number;
  } = {}
): void {
  const radius = Math.max(3, Math.min(w, h) * 0.1);
  const palette = COLOR_PALETTE[card.color] ?? COLOR_PALETTE.white;
  const fonts = getCanvasFontFamilies();
  const lift = opts.lift ?? 0;

  ctx.save();
  if (opts.dimmed) ctx.globalAlpha = 0.45;

  ctx.translate(x + w / 2, y + h / 2 - lift);
  ctx.rotate(opts.selected ? -0.035 : opts.hovered ? 0.014 : 0);

  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, radius);
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.lineWidth = opts.selected
    ? Math.max(2.5, w * 0.065)
    : Math.max(1, w * 0.035);
  ctx.strokeStyle = opts.selected ? "#FACC15" : palette.stroke;
  ctx.stroke();

  if (opts.selected) {
    ctx.save();
    ctx.shadowColor = "rgba(250, 204, 21, 0.9)";
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();
  }

  drawRoundedRect(
    ctx,
    -w / 2 + Math.max(1.5, w * 0.045),
    -h / 2 + Math.max(1.5, h * 0.045),
    w * 0.91,
    h * 0.91,
    Math.max(1.5, radius * 0.78)
  );
  ctx.strokeStyle = "rgba(15, 23, 42, 0.32)";
  ctx.lineWidth = Math.max(0.7, w * 0.018);
  ctx.stroke();

  const bandH = Math.max(7, h * (opts.mini ? 0.13 : 0.19));
  drawRoundedRect(
    ctx,
    -w / 2 + 2,
    -h / 2 + 2,
    w - 4,
    bandH,
    Math.max(2, radius * 0.5)
  );
  ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.mini ? "#E2E8F0" : "#FEF3C7";
  ctx.font = `900 ${Math.round(
    opts.mini ? Math.max(6, w * 0.105) : Math.max(7, w * 0.135)
  )}px ${fonts.sans}`;
  const typeLabel =
    card.type === "duo" ? "DUO" : card.type === "collector" ? "THU" : card.type === "multiplier" ? "NS" : "NM";
  ctx.fillText(typeLabel, 0, -h / 2 + 2 + bandH / 2);

  const subSize = opts.mini
    ? Math.max(6, w * 0.12)
    : Math.max(8, w * 0.155);
  ctx.font = `900 ${Math.round(subSize)}px ${fonts.sans}`;
  ctx.fillStyle = palette.ink;
  const maxW = w - 2 * Math.max(4, w * 0.1);
  let label = (SUBTYPE_VI[card.subtype] ?? card.subtype).toUpperCase();
  while (ctx.measureText(label).width > maxW && label.length > 2) {
    label = label.slice(0, -1);
  }
  ctx.fillText(label, 0, h * 0.12);

  drawMotif(
    ctx,
    card,
    0,
    h * 0.38,
    Math.min(w, h) * (opts.mini ? 0.24 : 0.32),
    palette.ink
  );

  if (!opts.mini) {
    ctx.font = `800 ${Math.round(Math.max(7, w * 0.105))}px ${fonts.mono}`;
    ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
    const hint =
      card.type === "duo"
        ? "2 LÁ = 1 DUO"
        : card.type === "collector"
          ? "THU THẬP"
          : card.type === "multiplier"
            ? "NHÂN SỐ"
            : "THẮNG NHANH";
    ctx.fillText(hint, 0, h * 0.64);
  }

  ctx.restore();
}

function drawSeatPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  player: { displayName: string; avatarSeed?: string; handCount: number; playedDuosCount: number; totalScore: number; roundPoints: number },
  opts: { isMe: boolean; active: boolean; compact: boolean },
  fonts: Record<string, string>
): void {
  const r = Math.max(5, Math.min(w, h) * 0.16);
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = opts.isMe
    ? "rgba(13, 148, 136, 0.3)"
    : "rgba(15, 23, 42, 0.72)";
  ctx.fill();
  ctx.lineWidth = opts.active ? 2.4 : 1;
  ctx.strokeStyle = opts.active
    ? "#FACC15"
    : opts.isMe
      ? "#2DD4BF"
      : "rgba(148, 163, 184, 0.35)";
  ctx.stroke();

  if (opts.active) {
    ctx.save();
    ctx.shadowColor = "rgba(250, 204, 21, 0.65)";
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();
  }

  const avatarR = Math.min(h * 0.34, opts.compact ? 13 : 19);
  const ax = x + avatarR + 5;
  const ay = y + h / 2;
  const hue = opts.isMe ? 172 : hashSeed(player.avatarSeed) % 360;
  ctx.beginPath();
  ctx.arc(ax, ay, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = `hsl(${hue} 62% 26%)`;
  ctx.fill();
  ctx.strokeStyle = opts.active ? "#FDE68A" : "rgba(226, 232, 240, 0.5)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = "#E2E8F0";
  ctx.font = `900 ${Math.round(avatarR * 0.92)}px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(getInitials(player.displayName), ax, ay + 0.5);

  const tx = x + avatarR * 2 + 10;
  const nameMax = Math.max(24, w - (tx - x) - 8);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.active ? "#FDE68A" : "#F1F5F9";
  ctx.font = `900 ${opts.compact ? 8.5 : 10.5}px ${fonts.sans}`;
  ctx.fillText(fitText(ctx, player.displayName, nameMax), tx, y + h * 0.3);

  const stats1 = `Tay ${player.handCount} • Đuo ${player.playedDuosCount}`;
  const stats2 = `${player.totalScore}₹ • V ${player.roundPoints}`;
  ctx.font = `800 ${opts.compact ? 7.5 : 8.5}px ${fonts.mono}`;
  ctx.fillStyle = "rgba(226, 232, 240, 0.86)";
  ctx.fillText(fitText(ctx, stats1, nameMax), tx, y + h * 0.62);
  ctx.fillText(fitText(ctx, stats2, nameMax), tx, y + h * 0.82);

  if (opts.active) {
    const tagW = 48;
    const tagH = 12;
    drawRoundedRect(ctx, x + w - tagW - 5, y + 4, tagW, tagH, 4);
    ctx.fillStyle = "#FACC15";
    ctx.fill();
    ctx.fillStyle = "#0F172A";
    ctx.font = `900 ${opts.compact ? 7 : 8}px ${fonts.sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ĐANG ĐI", x + w - tagW / 2 - 5, y + 10);
  }
}

function drawDeck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  fonts: Record<string, string>
): void {
  const r = Math.max(3, w * 0.09);
  const layers = Math.min(6, Math.max(1, Math.ceil(count / 6)));
  for (let i = layers - 1; i >= 1; i--) {
    drawRoundedRect(ctx, x + i * 1.6, y + i * 2.2, w, h, r);
    ctx.fillStyle = i % 2 === 0 ? "#CBD5E1" : "#94A3B8";
    ctx.fill();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = "#0F172A";
  ctx.fill();
  ctx.strokeStyle = "#FACC15";
  ctx.lineWidth = Math.max(1.5, w * 0.045);
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(1.5, r - 1));
  ctx.clip();
  ctx.strokeStyle = "rgba(45, 212, 191, 0.75)";
  ctx.lineWidth = Math.max(1, w * 0.035);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.16, y + h * 0.64);
  ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.42, x + w * 0.84, y + h * 0.64);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w * 0.24, y + h * 0.8);
  ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.62, x + w * 0.76, y + h * 0.8);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FEF3C7";
  ctx.font = `900 ${Math.round(Math.max(9, Math.min(20, w * 0.26)))}px ${fonts.mono}`;
  ctx.fillText(String(count), x + w / 2, y + h * 0.58);
  ctx.font = `800 ${Math.round(Math.max(6.5, Math.min(10, w * 0.13)))}px ${fonts.sans}`;
  ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
  ctx.fillText("BÀI RÚT", x + w / 2, y + h * 0.86);
}

function drawDiscard(
  ctx: CanvasRenderingContext2D,
  card: SSPCard | null,
  count: number,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { selected: boolean; hovered: boolean; label: string; fonts: Record<string, string> }
): void {
  const r = Math.max(3, w * 0.09);
  const lift = opts.hovered ? 2 : 0;

  ctx.save();
  ctx.globalAlpha = 0.4;
  drawRoundedRect(ctx, x + 2, y + 4 + lift, w, h, r);
  ctx.fillStyle = "#020617";
  ctx.fill();
  ctx.restore();

  if (card) {
    drawSSPCard(ctx, card, x, y, w, h, {
      mini: true,
      selected: opts.selected,
      hovered: opts.hovered,
      lift,
    });
  } else {
    drawRoundedRect(ctx, x, y + lift, w, h, r);
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = "rgba(252, 165, 165, 0.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#FECACA";
    ctx.font = `800 ${Math.max(7, Math.round(w * 0.14))}px ${getCanvasFontFamilies().sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RỖNG", x + w / 2, y + h / 2 + lift);
  }

  if (count > 0) {
    const bw = Math.max(16, w * 0.3);
    const bh = Math.max(12, h * 0.18);
    drawRoundedRect(ctx, x + w - bw - 3, y + h - bh - 3, bw, bh, Math.max(2, r * 0.5));
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fill();
    ctx.strokeStyle = opts.selected ? "#FACC15" : "rgba(226, 232, 240, 0.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#FEF3C7";
    ctx.font = `900 ${Math.round(Math.max(7, bh * 0.7))}px ${getCanvasFontFamilies().mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(count), x + w / 2, y + h - bh / 2 - 3 + lift);
  }

  const labelY = y + h + 3;
  ctx.font = `800 ${Math.max(7, Math.round(w * 0.13))}px ${getCanvasFontFamilies().sans}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.selected ? "#FDE68A" : "rgba(226, 232, 240, 0.8)";
  ctx.fillText(opts.label, x + w / 2, labelY + 5);

  if (opts.selected) {
    const tagW = Math.min(w, 78);
    const tagH = 12;
    drawRoundedRect(
      ctx,
      x + w / 2 - tagW / 2,
      labelY + 13,
      tagW,
      tagH,
      4
    );
    ctx.fillStyle = "#FACC15";
    ctx.fill();
    ctx.fillStyle = "#0F172A";
    ctx.font = `900 ${Math.max(7, Math.round(tagH * 0.62))}px ${getCanvasFontFamilies().sans}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ĐANG CHỌN", x + w / 2, labelY + 13 + tagH / 2);
  }
  ctx.restore();
}

function drawSeatRow(
  ctx: CanvasRenderingContext2D,
  w: number,
  y: number,
  h: number,
  players: SSPPlayerView["players"],
  viewerSeatNo: number | null,
  activeSeatNo: number,
  compact: boolean,
  fonts: Record<string, string>
): void {
  const seated = players.filter((p) => p.seatNo !== viewerSeatNo);
  const n = seated.length;
  if (n === 0) return;
  const gap = Math.max(5, Math.min(12, w * 0.012));
  const totalGap = gap * (n - 1);
  const pw = Math.max(58, (w - totalGap) / n);
  const startX = Math.max(0, (w - (n * pw + totalGap)) / 2);

  seated.forEach((p, idx) => {
    const x = startX + idx * (pw + gap);
    drawSeatPanel(
      ctx,
      x,
      y,
      pw,
      h,
      p,
      {
        isMe: viewerSeatNo !== null && p.seatNo === viewerSeatNo,
        active: p.seatNo === activeSeatNo,
        compact,
      },
      fonts
    );
  });
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: SSPPlayerView,
  viewerSeatNo: number | null,
  canAct: boolean,
  soundEnabled: boolean,
  fonts: Record<string, string>
): void {
  const pad = Math.max(6, Math.min(12, w * 0.02));
  const isShort = h <= 500 && w > h;
  const bannerH = isShort ? 36 : 52;
  const x = pad;
  const y = pad;
  const bw = w - pad * 2;

  drawRoundedRect(ctx, x, y, bw, bannerH, isShort ? 9 : 12);
  ctx.fillStyle = "rgba(4, 22, 28, 0.82)";
  ctx.fill();
  ctx.strokeStyle = canAct && view.isMyTurn ? "#FACC15" : "rgba(45, 212, 191, 0.55)";
  ctx.lineWidth = canAct && view.isMyTurn ? 2 : 1.2;
  ctx.stroke();

  const innerX = x + 7;
  const innerY = y + 4;
  const innerW = bw - 14;
  const innerH = bannerH - 8;

  const phaseText = PHASE_VI[view.phase];
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const phaseW = Math.min(118, ctx.measureText(phaseText).width + 18);
  drawRoundedRect(ctx, innerX, innerY, phaseW, innerH, 6);
  ctx.fillStyle = view.isMyTurn && canAct
    ? "rgba(250, 204, 21, 0.22)"
    : "rgba(15, 23, 42, 0.72)";
  ctx.fill();
  ctx.strokeStyle = view.isMyTurn && canAct ? "#FACC15" : "rgba(45, 212, 191, 0.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = view.isMyTurn && canAct ? "#FEF3C7" : "#A5F3FC";
  ctx.font = `900 ${Math.round(innerH * 0.56)}px ${fonts.sans}`;
  ctx.textAlign = "center";
  ctx.fillText(phaseText, innerX + phaseW / 2, innerY + innerH / 2 + 0.5);

  let rx = innerX + phaseW + 8;
  ctx.textAlign = "left";
  ctx.font = `800 ${Math.round(innerH * 0.56)}px ${fonts.mono}`;
  ctx.fillStyle = "#E2E8F0";
  const roundText = `V${view.roundNumber} L${view.turnNumber}`;
  ctx.fillText(roundText, rx, innerY + innerH / 2);
  rx += ctx.measureText(roundText).width + 8;

  const active = view.players.find((p) => p.seatNo === view.activeSeatNo);
  const activeText = `Đi: ${active?.displayName ?? "—"}`;
  ctx.fillStyle = "#F1F5F9";
  ctx.fillText(activeText, rx, innerY + innerH / 2);
  rx += ctx.measureText(activeText).width + 8;

  if (!isShort) {
    const lastY = innerY + innerH + 4;
    const tagW = view.isMyTurn && canAct ? 86 : 0;
    const lastMax = innerW - tagW - 8;
    ctx.font = `800 ${Math.round(innerH * 0.5)}px ${fonts.sans}`;
    ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
    ctx.fillText(
      fitText(ctx, view.lastActionLabel ?? "Chờ lượt...", lastMax),
      innerX,
      lastY + 4
    );
    if (view.isMyTurn && canAct) {
      drawRoundedRect(ctx, innerX + innerW - tagW, lastY - 2, tagW, 14, 5);
      ctx.fillStyle = "#FACC15";
      ctx.fill();
      ctx.fillStyle = "#0F172A";
      ctx.font = `900 ${Math.round(14 * 0.58)}px ${fonts.sans}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("LƯỢT BẠN", innerX + innerW - tagW / 2, lastY + 5);
    }
  } else {
    const remaining = innerW - rx - 8;
    ctx.font = `800 ${Math.round(innerH * 0.5)}px ${fonts.sans}`;
    ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
    ctx.fillText(fitText(ctx, view.lastActionLabel ?? "Chờ lượt...", Math.max(20, remaining)), rx, innerY + innerH / 2);
  }

  const soundX = x + bw - 18;
  ctx.textAlign = "right";
  ctx.font = `900 ${Math.round(innerH * 0.62)}px ${fonts.sans}`;
  ctx.fillStyle = soundEnabled ? "#FDE68A" : "rgba(226, 232, 240, 0.5)";
  ctx.fillText(soundEnabled ? "🔊" : "🔇", soundX, innerY + innerH / 2);
}

function drawLobby(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: SSPPlayerView | null,
  viewerSeatNo: number | null,
  t: number,
  fonts: Record<string, string>
): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#FBF6EA");
  bg.addColorStop(0.5, "#EFE2C6");
  bg.addColorStop(1, "#D9C6A1");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#0E7490";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.86);
  for (let x = 0; x <= w; x += 24) {
    ctx.lineTo(x, h * 0.86 + Math.sin((x / w) * Math.PI * 4 + t * 0.0012) * 8);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const cx = w / 2;
  const titleSize = Math.max(22, Math.min(52, Math.round(w * 0.075)));
  const titleY = Math.max(64, h * 0.18);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${titleSize}px ${fonts.sans}`;
  ctx.lineWidth = Math.max(3, titleSize * 0.12);
  ctx.strokeStyle = "#0F172A";
  ctx.strokeText("SÁO, MUỐI & GIẤY", cx, titleY);
  ctx.fillStyle = "#0F172A";
  ctx.fillText("SÁO, MUỐI & GIẤY", cx, titleY);

  ctx.font = `800 ${Math.max(11, Math.min(18, Math.round(w * 0.022)))}px ${fonts.sans}`;
  ctx.fillStyle = "#134E4A";
  ctx.fillText("Sea, Salt & Paper • Bombyx 2022", cx, titleY + titleSize * 0.72);

  ctx.font = `700 ${Math.max(10, Math.min(14, Math.round(w * 0.018)))}px ${fonts.sans}`;
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fillText(
    "Thu thập bộ bài biển • Đặt cặp Duo • Đoán thời điểm dừng ván",
    cx,
    titleY + titleSize * 1.25
  );

  const cardW = Math.max(46, Math.min(84, w * 0.12));
  const cardH = cardW * 1.42;
  const fanY = titleY + titleSize * 1.9;
  const fanCount = 5;
  for (let i = 0; i < fanCount; i++) {
    const off = (i - (fanCount - 1) / 2) * cardW * 0.52;
    const bob = Math.sin(t * 0.0016 + i * 0.8) * 4;
    ctx.save();
    ctx.translate(cx + off, fanY + bob);
    ctx.rotate((i - (fanCount - 1) / 2) * 0.09);
    drawSSPCard(
      ctx,
      {
        id: `lobby-${i}`,
        type: i % 2 === 0 ? "duo" : "collector",
        subtype: i === 0 ? "crab" : i === 1 ? "shell" : i === 2 ? "boat" : i === 3 ? "octopus" : "mermaid",
        color: i % 3 === 0 ? "red" : i % 3 === 1 ? "blue" : "teal",
      },
      -cardW / 2,
      -cardH / 2,
      cardW,
      cardH
    );
    ctx.restore();
  }

  const listY = fanY + cardH + 28;
  const boxW = Math.min(w - 32, 520);
  const boxH = Math.max(86, Math.min(210, h * 0.3));
  const boxX = cx - boxW / 2;
  const boxY = Math.min(listY, h - boxH - 24);

  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 16);
  ctx.fillStyle = "rgba(255, 253, 245, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#134E4A";
  ctx.font = `900 ${Math.max(11, Math.min(16, Math.round(w * 0.021)))}px ${fonts.sans}`;
  ctx.fillText(view ? "BÀN CHƠI" : "CHỜ PHÒNG BẮT ĐẦU", cx, boxY + 20);

  if (view) {
    const perRow = Math.min(4, Math.max(1, view.players.length));
    const chipW = Math.min(132, (boxW - 32) / perRow - 8);
    const chipH = 34;
    const startX = cx - ((perRow * chipW + (perRow - 1) * 8) / 2);
    view.players.forEach((p, idx) => {
      const row = Math.floor(idx / perRow);
      const col = idx % perRow;
      const px = startX + col * (chipW + 8);
      const py = boxY + 44 + row * (chipH + 10);
      drawRoundedRect(ctx, px, py, chipW, chipH, 9);
      ctx.fillStyle = p.seatNo === viewerSeatNo
        ? "rgba(13, 148, 136, 0.18)"
        : "rgba(15, 23, 42, 0.06)";
      ctx.fill();
      ctx.strokeStyle = p.seatNo === viewerSeatNo ? "#0D9488" : "rgba(15, 23, 42, 0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#0F172A";
      ctx.font = `900 ${Math.max(8, Math.min(12, Math.round(chipW * 0.15)))}px ${fonts.sans}`;
      ctx.fillText(`#${p.seatNo} ${p.displayName}`, px + 8, py + chipH / 2 - 4);
      ctx.font = `800 ${Math.max(7, Math.min(10, Math.round(chipW * 0.12)))}px ${fonts.mono}`;
      ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
      ctx.fillText(
        `Tay ${p.handCount} • Đuo ${p.playedDuosCount} • ${p.totalScore}₹`,
        px + 8,
        py + chipH / 2 + 8
      );
    });
  } else {
    const pulse = 0.6 + 0.4 * Math.sin(t * 0.004);
    ctx.fillStyle = `rgba(19, 78, 74, ${pulse})`;
    ctx.font = `900 ${Math.max(14, Math.min(24, Math.round(w * 0.032)))}px ${fonts.sans}`;
    ctx.fillText("Đang chờ phòng...", cx, boxY + boxH / 2 - 6);
    ctx.font = `700 ${Math.max(10, Math.min(14, Math.round(w * 0.019)))}px ${fonts.sans}`;
    ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
    ctx.fillText("Chủ phòng sẽ bắt đầu ván khi đủ người.", cx, boxY + boxH / 2 + 22);
  }
}

export interface SeaSaltPaperCanvasProps {
  mode: "lobby" | "match";
  view: SSPPlayerView | null;
  viewerSeatNo: number | null;
  soundEnabled?: boolean;
  selectedHandIndices: number[];
  selectedPile?: 0 | 1;
  canAct: boolean;
  onHandCardClick: (handIndex: number) => void;
  onDiscardPileClick: (pile: 0 | 1) => void;
  onEndRound: (choice: "stop" | "last_chance") => void;
  onEndTurn: () => void;
  onDraw: (keepIndex: 0 | 1, discardPile: 0 | 1) => void;
  onRescue: (discardPile: 0 | 1) => void;
  onStartNextRound: () => void;
  onOpenRules?: () => void;
}

export function SeaSaltPaperCanvas({
  mode,
  view,
  viewerSeatNo,
  soundEnabled = true,
  selectedHandIndices,
  selectedPile = 0,
  canAct,
  onHandCardClick,
  onDiscardPileClick,
}: SeaSaltPaperCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRectsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const hoverLiftMapRef = useRef<Map<string, number>>(new Map());
  const lastFrameMsRef = useRef<number>(0);

  const propsRef = useRef({
    mode,
    view,
    viewerSeatNo,
    soundEnabled,
    selectedHandIndices,
    selectedPile,
    canAct,
    onHandCardClick,
    onDiscardPileClick,
  });
  propsRef.current = {
    mode,
    view,
    viewerSeatNo,
    soundEnabled,
    selectedHandIndices,
    selectedPile,
    canAct,
    onHandCardClick,
    onDiscardPileClick,
  };

  const executeHit = (pt: { x: number; y: number }) => {
    const hit = findHitRegionAtPoint(hitRectsRef.current, pt.x, pt.y);
    if (!hit?.data) return;
    const d = hit.data as SSPHitData;
    const p = propsRef.current;
    if (d.type === "hand") p.onHandCardClick(d.index);
    else p.onDiscardPileClick(d.pile);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const hit = findHitRegionAtPoint(hitRectsRef.current, pt.x, pt.y);
    hoveredIdRef.current = hit?.id ?? null;
    e.currentTarget.style.cursor = hit?.cursor ?? "default";
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    executeHit({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let alive = true;
    let width = 0;
    let height = 0;
    let lastTs = performance.now();

    const resize = () => {
      const nextW = Math.max(320, Math.floor(container.clientWidth));
      const nextH = Math.max(220, Math.floor(container.clientHeight));
      if (nextW === width && nextH === height) return;
      width = nextW;
      height = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const render = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const p = propsRef.current;
      const curView = p.view;
      const fonts = getCanvasFontFamilies();
      const selectedSet = new Set(p.selectedHandIndices);
      const hovered = hoveredIdRef.current;

      ctx.save();
      try {
        hitRectsRef.current = [];
        if (p.mode === "lobby" || !curView) {
          drawLobby(ctx, width, height, curView, p.viewerSeatNo, now, fonts);
        } else {
          const w = width;
          const h = height;
          const isShortLandscape = h <= 500 && w > h;
          const isPortrait = w < 640 && h >= w;
          const pad = Math.max(7, Math.min(14, w * 0.022));

          const bg = ctx.createRadialGradient(
            w * 0.5,
            h * 0.32,
            20,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.82
          );
          bg.addColorStop(0, "#0E4A52");
          bg.addColorStop(0.52, "#083038");
          bg.addColorStop(1, "#04161C");
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          ctx.save();
          ctx.globalAlpha = 0.09;
          ctx.strokeStyle = "#7DD3FC";
          ctx.lineWidth = 1;
          for (let i = 0; i < 7; i++) {
            const y = h * (0.1 + i * 0.12);
            ctx.beginPath();
            for (let x = 0; x <= w; x += 18) {
              const yy = y + Math.sin((x / w) * Math.PI * 3 + now * 0.00035 + i) * 4;
              if (x === 0) ctx.moveTo(x, yy);
              else ctx.lineTo(x, yy);
            }
            ctx.stroke();
          }
          ctx.restore();

          const vignette = ctx.createRadialGradient(
            w / 2,
            h / 2,
            Math.min(w, h) * 0.2,
            w / 2,
            h / 2,
            Math.max(w, h) * 0.78
          );
          vignette.addColorStop(0, "rgba(255, 255, 255, 0.055)");
          vignette.addColorStop(1, "rgba(0, 0, 0, 0.38)");
          ctx.fillStyle = vignette;
          ctx.fillRect(0, 0, w, h);

          drawRoundedRect(
            ctx,
            pad * 1.4,
            36,
            w - pad * 2.8,
            h - 36 - 36,
            Math.max(14, Math.min(28, w * 0.04))
          );
          ctx.fillStyle = "rgba(226, 232, 240, 0.035)";
          ctx.fill();
          ctx.setLineDash([8, 8]);
          ctx.strokeStyle = "rgba(226, 232, 240, 0.12)";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.setLineDash([]);

          const headerH = isShortLandscape ? 38 : 52;
          const seatH = isShortLandscape ? 50 : Math.max(62, Math.min(92, h * 0.105));
          const dockH = isShortLandscape
            ? Math.min(128, Math.max(112, h * 0.36))
            : Math.max(168, Math.min(244, h * 0.32));

          const seatY = headerH + pad;
          const dockY = h - dockH - pad;
          const centerTop = seatY + seatH + pad * 0.75;
          const centerBottom = dockY - pad * 0.75;

          drawBanner(
            ctx,
            w,
            headerH,
            curView,
            p.viewerSeatNo,
            p.canAct,
            p.soundEnabled,
            fonts
          );

          drawSeatRow(
            ctx,
            w - pad * 2,
            seatY,
            seatH,
            curView.players,
            p.viewerSeatNo,
            curView.activeSeatNo,
            isShortLandscape,
            fonts
          );

          const centerW = Math.min(w - pad * 2, isPortrait ? 560 : 680);
          const centerCX = w / 2;
          const centerCY = (centerTop + centerBottom) / 2;
          const centerH = Math.max(40, centerBottom - centerTop);
          const sideBySide = centerH < 172;
          const gap = Math.max(8, Math.min(20, centerW * 0.035));

          const selectedPile: 0 | 1 = p.selectedPile;

          if (sideBySide) {
            const unitH = Math.max(52, Math.min(122, centerH - 12));
            const unitW = Math.max(38, unitH / 1.4);
            const deckW = unitW;
            const deckH = unitH;
            const deckX = centerCX - deckW / 2;
            const deckY = centerCY - deckH / 2;
            drawDeck(ctx, deckX, deckY, deckW, deckH, curView.deckCount, fonts);

            const pileW = unitW;
            const pileH = unitH;
            const leftX = centerCX - deckW - gap / 2 - pileW;
            const rightX = centerCX + deckW + gap / 2;
            const pile0 = curView.discardPiles[0];
            const pile1 = curView.discardPiles[1];
            drawDiscard(
              ctx,
              pile0[pile0.length - 1] ?? null,
              pile0.length,
              leftX,
              centerCY - pileH / 2,
              pileW,
              pileH,
              {
                selected: selectedPile === 0,
                hovered: hovered === "discard_0",
                label: "KHO BÃI 1",
                fonts,
              }
            );
            drawDiscard(
              ctx,
              pile1[pile1.length - 1] ?? null,
              pile1.length,
              rightX,
              centerCY - pileH / 2,
              pileW,
              pileH,
              {
                selected: selectedPile === 1,
                hovered: hovered === "discard_1",
                label: "KHO BÃI 2",
                fonts,
              }
            );
          } else {
            const deckW = Math.min(112, centerW * 0.26);
            const deckH = deckW * 1.4;
            const pileW = Math.min(96, (centerW - gap * 3) / 2);
            const pileH = pileW * 1.4;
            const blockH = deckH + 30 + pileH;
            const deckX = centerCX - deckW / 2;
            const deckY = centerTop + Math.max(0, (centerH - blockH) / 2);
            drawDeck(ctx, deckX, deckY, deckW, deckH, curView.deckCount, fonts);

            const totalW = pileW * 2 + gap;
            const startX = centerCX - totalW / 2;
            const pileY = deckY + deckH + 30;
            const pile0 = curView.discardPiles[0];
            const pile1 = curView.discardPiles[1];
            drawDiscard(
              ctx,
              pile0[pile0.length - 1] ?? null,
              pile0.length,
              startX,
              pileY,
              pileW,
              pileH,
              {
                selected: selectedPile === 0,
                hovered: hovered === "discard_0",
                label: "KHO BÃI 1",
                fonts,
              }
            );
            drawDiscard(
              ctx,
              pile1[pile1.length - 1] ?? null,
              pile1.length,
              startX + pileW + gap,
              pileY,
              pileW,
              pileH,
              {
                selected: selectedPile === 1,
                hovered: hovered === "discard_1",
                label: "KHO BÃI 2",
                fonts,
              }
            );
          }

          if (sideBySide) {
            const unitH = Math.max(52, Math.min(122, centerH - 12));
            const unitW = Math.max(38, unitH / 1.4);
            hitRectsRef.current.push({
              id: "discard_0",
              shape: "rect",
              x: centerCX - unitW - gap / 2 - unitW,
              y: centerCY - unitH / 2,
              width: unitW,
              height: unitH,
              cursor: "pointer",
              data: { type: "discard", pile: 0 },
            });
            hitRectsRef.current.push({
              id: "discard_1",
              shape: "rect",
              x: centerCX + unitW + gap / 2,
              y: centerCY - unitH / 2,
              width: unitW,
              height: unitH,
              cursor: "pointer",
              data: { type: "discard", pile: 1 },
            });
          } else {
            const pileW = Math.min(96, (centerW - gap * 3) / 2);
            const pileH = pileW * 1.4;
            const totalW = pileW * 2 + gap;
            const startX = centerCX - totalW / 2;
            const deckW = Math.min(112, centerW * 0.26);
            const deckH = deckW * 1.4;
            const blockH = deckH + 30 + pileH;
            const deckY = centerTop + Math.max(0, (centerH - blockH) / 2);
            const pileY = deckY + deckH + 30;
            hitRectsRef.current.push({
              id: "discard_0",
              shape: "rect",
              x: startX - 6,
              y: pileY - 6,
              width: pileW + 12,
              height: pileH + 26,
              cursor: "pointer",
              data: { type: "discard", pile: 0 },
            });
            hitRectsRef.current.push({
              id: "discard_1",
              shape: "rect",
              x: startX + pileW + gap - 6,
              y: pileY - 6,
              width: pileW + 12,
              height: pileH + 26,
              cursor: "pointer",
              data: { type: "discard", pile: 1 },
            });
          }

          const dockPad = isShortLandscape ? 6 : 8;
          const seatHeaderH = isShortLandscape ? 26 : 34;
          const countsH = isShortLandscape ? 16 : 24;
          const handAreaTop = dockY + dockPad + seatHeaderH + 4;
          const handAreaBottom = dockY + dockH - dockPad - countsH - 2;
          const handAreaH = Math.max(28, handAreaBottom - handAreaTop);
          const handAreaW = w - pad * 2;

          drawRoundedRect(
            ctx,
            pad,
            dockY,
            w - pad * 2,
            dockH,
            isShortLandscape ? 11 : 16
          );
          ctx.fillStyle = "rgba(6, 30, 34, 0.86)";
          ctx.fill();
          ctx.strokeStyle = curView.isMyTurn && p.canAct
            ? "#FACC15"
            : "rgba(45, 212, 191, 0.45)";
          ctx.lineWidth = curView.isMyTurn && p.canAct ? 2.2 : 1.2;
          ctx.stroke();

          const me =
            p.viewerSeatNo !== null
              ? curView.players.find((pl) => pl.seatNo === p.viewerSeatNo) ??
                curView.players[0]
              : curView.players[0];

          const avatarR = Math.min(seatHeaderH * 0.5, isShortLandscape ? 11 : 15);
          const ax = pad + dockPad + avatarR;
          const ay = dockY + dockPad + seatHeaderH / 2;
          const hue = hashSeed(me.avatarSeed) % 360;
          ctx.beginPath();
          ctx.arc(ax, ay, avatarR, 0, Math.PI * 2);
          ctx.fillStyle = `hsl(${hue} 62% 30%)`;
          ctx.fill();
          ctx.strokeStyle = curView.isMyTurn && p.canAct ? "#FDE68A" : "rgba(226, 232, 240, 0.5)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#E2E8F0";
          ctx.font = `900 ${Math.round(avatarR * 0.95)}px ${fonts.sans}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(getInitials(me.displayName), ax, ay + 0.5);

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = curView.isMyTurn && p.canAct ? "#FDE68A" : "#F1F5F9";
          ctx.font = `900 ${isShortLandscape ? 10 : 12}px ${fonts.sans}`;
          const nameText = `Bạn • ${me.displayName}`;
          ctx.fillText(fitText(ctx, nameText, w * 0.42), ax + avatarR + 8, ay - 2);

          ctx.font = `800 ${isShortLandscape ? 8 : 9}px ${fonts.mono}`;
          ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
          const statText = `Tay ${curView.myHand.length} • Đuo ${curView.myPlayedDuos.length} • ${me.totalScore}₹ • V ${curView.myRoundPoints}`;
          ctx.fillText(
            fitText(ctx, statText, w * 0.56),
            ax + avatarR + 8,
            ay + (isShortLandscape ? 7 : 9)
          );

          const hand = curView.myHand;
          const count = hand.length;
          const maxCardW = Math.min(
            128,
            Math.max(34, (handAreaW - 16) / Math.max(1, count))
          );
          const maxByHeight = handAreaH / 1.48;
          const cardW = Math.max(30, Math.min(maxCardW, maxByHeight, 132));
          const cardH = cardW * 1.4;
          const stepX =
            count > 1
              ? Math.min(cardW * 1.08, (handAreaW - cardW) / (count - 1))
              : 0;
          const totalW = count > 1 ? count * cardW + (count - 1) * stepX : cardW;
          const startX = pad + (handAreaW - totalW) / 2;
          const baseY = handAreaTop + (handAreaH - cardH) / 2;

          hand.forEach((card, idx) => {
            const key = `hand_${idx}`;
            const targetLift = selectedSet.has(idx) ? 12 : hovered === key ? 6 : 0;
            const prevLift = hoverLiftMapRef.current.get(key) ?? 0;
            const smoothLift = prevLift + (targetLift - prevLift) * Math.min(1, dt * 16);
            hoverLiftMapRef.current.set(key, smoothLift);

            const x = startX + idx * stepX;
            const y = baseY;
            const isSel = selectedSet.has(idx);
            const isHov = hovered === key && p.canAct;
            const dimmed = !p.canAct;

            drawSSPCard(ctx, card, x, y, cardW, cardH, {
              selected: isSel,
              hovered: isHov,
              dimmed,
              lift: smoothLift,
            });

            const hitW = idx === count - 1 ? cardW : Math.max(stepX, 24);
            hitRectsRef.current.push({
              id: key,
              shape: "rect",
              x: x - 2,
              y: baseY - smoothLift - 4,
              width: hitW + 4,
              height: cardH + smoothLift + 12,
              cursor: p.canAct ? "pointer" : "default",
              data: { type: "hand", index: idx },
            });
          });

          const played = curView.myPlayedDuos;
          const rowY = dockY + dockH - dockPad - countsH / 2;
          const miniW = Math.max(16, Math.min(28, countsH * 0.7));
          const miniH = miniW * 1.35;
          const showMinis = !isShortLandscape && played.length > 0;
          const shownMinis = showMinis ? Math.min(6, played.length) : 0;
          const labelFont = `800 ${Math.max(7, Math.round(countsH * 0.5))}px ${fonts.sans}`;
          const countsFont = `800 ${Math.max(6.5, Math.round(countsH * 0.46))}px ${fonts.mono}`;
          ctx.font = labelFont;
          const labelW = ctx.measureText("ĐÃ ĐẶT:").width;
          const minisW =
            shownMinis > 0 ? labelW + 6 + shownMinis * (miniW + 3) + 8 : 0;
          const countsText = isShortLandscape
            ? `Thu thập S${curView.myCollectorCounts.shell} O${curView.myCollectorCounts.octopus} P${curView.myCollectorCounts.penguin} Sail${curView.myCollectorCounts.sailor} • Duo C${curView.myDuoCounts.crab ?? 0} T${curView.myDuoCounts.boat ?? 0} F${curView.myDuoCounts.fish ?? 0} M${curView.myDuoCounts.swimmer_shark ?? 0}`
            : `Thu thập — Shell ${curView.myCollectorCounts.shell} • Octopus ${curView.myCollectorCounts.octopus} • Penguin ${curView.myCollectorCounts.penguin} • Sailor ${curView.myCollectorCounts.sailor} | Duo — Crab ${curView.myDuoCounts.crab ?? 0} • Boat ${curView.myDuoCounts.boat ?? 0} • Fish ${curView.myDuoCounts.fish ?? 0} • Swimmer/Shark ${curView.myDuoCounts.swimmer_shark ?? 0}`;
          ctx.font = countsFont;
          ctx.textBaseline = "middle";
          ctx.fillStyle = "rgba(226, 232, 240, 0.82)";
          ctx.textAlign = "right";
          ctx.fillText(
            fitText(ctx, countsText, Math.max(40, w - pad * 2 - minisW - 12)),
            w - pad - 6,
            rowY
          );

          if (showMinis) {
            let mx = pad + dockPad + 2;
            ctx.textAlign = "left";
            ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
            ctx.font = labelFont;
            ctx.fillText("ĐÃ ĐẶT:", mx, rowY);
            mx += ctx.measureText("ĐÃ ĐẶT:").width + 6;
            played.slice(0, shownMinis).forEach((card) => {
              drawSSPCard(ctx, card, mx, rowY - miniH / 2, miniW, miniH, { mini: true });
              mx += miniW + 3;
            });
            if (played.length > shownMinis) {
              ctx.fillStyle = "rgba(226, 232, 240, 0.8)";
              ctx.font = `900 ${Math.max(7, Math.round(countsH * 0.5))}px ${fonts.mono}`;
              ctx.fillText(`+${played.length - shownMinis}`, mx, rowY);
            }
          } else {
            ctx.textAlign = "left";
            ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
            ctx.font = labelFont;
            ctx.fillText(
              played.length > 0 ? `Đã đặt ${played.length} cặp Duo` : "Chưa đặt Duo",
              pad + dockPad + 2,
              rowY
            );
          }
        }
      } catch {
      } finally {
        ctx.restore();
        if (alive) rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full min-h-0 overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerMove={handleMove}
        onPointerDown={handleDown}
        onPointerLeave={() => {
          hoveredIdRef.current = null;
        }}
        className="absolute inset-0 h-full w-full cursor-default touch-none select-none"
      />
    </div>
  );
}