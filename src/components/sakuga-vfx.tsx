"use client";

import React, { useEffect, useRef } from "react";

// ================= TYPED BINDINGS FOR /scripts/sakuga-core.js =================

export type SakugaWord = "don" | "kachi" | "shu" | "pon" | "zuza" | "gogo";

export interface SakugaSpring {
  x: number;
  v: number;
  to: number;
  k: number;
  d: number;
  step(dt: number): number;
}

export interface SakugaSquashHandle {
  s: SakugaSpring;
  pop: SakugaSpring;
  tilt: SakugaSpring;
  step(dt: number): void;
  destroy?(): void;
}

export interface SakugaPersistHandle {
  dead?: boolean;
}

export interface SakugaPoint {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SakugaFXApi {
  version: number;
  paused: boolean;
  readonly P: {
    fill: string;
    shade: string;
    line: string;
    accent: string;
    ink: string;
    sfx: [string, string];
  };
  readonly calm: boolean;
  readonly now: number;
  Spring: new (x?: number, k?: number, d?: number) => SakugaSpring;
  advance(dt: number): void;
  later(ms: number, fn: () => void): void;
  persist(
    draw: (k: number, t: number, dt: number) => void,
    layer?: unknown
  ): SakugaPersistHandle;
  puff(
    x: number,
    y: number,
    opts?: {
      n?: number;
      size?: number;
      vx?: number;
      vy?: number;
      life?: number;
      spread?: number;
    }
  ): void;
  burst(
    x: number,
    y: number,
    opts?: { r?: number; spikes?: number; life?: number; layer?: unknown }
  ): void;
  shards(
    x: number,
    y: number,
    opts?: {
      n?: number;
      speed?: number;
      size?: number;
      life?: number;
      dir?: number;
      arc?: number;
      grav?: number;
    }
  ): void;
  ring(
    x: number,
    y: number,
    opts?: { rx?: number; ry?: number; life?: number; w?: number }
  ): void;
  splash(
    x: number,
    y: number,
    opts?: { w?: number; h?: number; life?: number }
  ): void;
  slash(
    x: number,
    y: number,
    opts?: {
      len?: number;
      ang?: number;
      life?: number;
      thick?: number;
      col?: string;
    }
  ): void;
  lines(
    x: number,
    y: number,
    opts?: {
      n?: number;
      dir?: number;
      len?: number;
      spread?: number;
      life?: number;
    }
  ): void;
  ticks(
    x: number,
    y: number,
    opts?: {
      n?: number;
      r?: number;
      len?: number;
      dir?: number;
      life?: number;
      fan?: number;
    }
  ): void;
  donut(
    x: number,
    y: number,
    opts?: {
      r?: number;
      vx?: number;
      vy?: number;
      life?: number;
      tilt?: number;
    }
  ): void;
  wob(
    x: number,
    y: number,
    opts?: { dir?: number; r?: number; life?: number }
  ): void;
  kira(
    x: number,
    y: number,
    opts?: { r?: number; life?: number; col?: string }
  ): void;
  sfx(
    name: SakugaWord,
    x: number,
    y: number,
    opts?: {
      size?: number;
      rot?: number;
      life?: number;
      col?: string;
      edge?: string;
      dots?: boolean;
    }
  ): void;
  hollow(): { col: string; edge: string };
  dotted(): { dots: boolean; edge: string };
  at(el: Element, fx?: number, fy?: number): SakugaPoint;
  squashy(
    el: HTMLElement,
    opts?: { low?: number; k?: number; d?: number; wide?: number }
  ): SakugaSquashHandle;
}

declare global {
  interface Window {
    SakugaFX?: SakugaFXApi;
  }
}

export interface SakugaPalette {
  fill: string;
  shade: string;
  line: string;
  accent: string;
  ink: string;
  sfx: [string, string];
}

export const DEFAULT_SAKUGA_PALETTE: SakugaPalette = {
  fill: "#ffffff",
  shade: "#b8b3ff",
  line: "#5a4fd8",
  accent: "#ff5fa8",
  ink: "#1d1a4a",
  sfx: ["#1d1a4a", "#ffffff"],
};

/**
 * King of Tokyo: Duel Kaiju Comic Palette:
 * Two flat tones + crisp manga ink outline (no gradients/blur) tuned for midnight Tokyo neon.
 */
export const KOT_SAKUGA_PALETTE: SakugaPalette = {
  fill: "#fff6cc",
  shade: "#f59e0b",
  line: "#140b18",
  accent: "#ff2e4c",
  ink: "#140b18",
  sfx: ["#fde047", "#140b18"],
};

/**
 * UNO Classic Arcade Comic Palette:
 * Crisp cream-white highlight + Mattel sporty yellow shadow + jet-black ink + UNO crimson accent.
 */
export const UNO_SAKUGA_PALETTE: SakugaPalette = {
  fill: "#fffdf2",
  shade: "#ecd407",
  line: "#14141a",
  accent: "#d72600",
  ink: "#14141a",
  sfx: ["#f8e334", "#14141a"],
};

/**
 * Dead Man's Draw Pirate Parchment & Brass Palette:
 * Two flat tones + crisp comic ink outline (no gradients/blur) for high-seas action.
 */
export const DMD_SAKUGA_PALETTE: SakugaPalette = {
  fill: "#fff8e1",
  shade: "#f59e0b",
  line: "#1a110b",
  accent: "#ff3366",
  ink: "#1a110b",
  sfx: ["#fde047", "#1a110b"],
};

/**
 * Friday Desert Island Survival Palette:
 * Two flat tones + crisp ink outline (emerald foliage, warm sun gold, crimson danger).
 */
export const FRIDAY_SAKUGA_PALETTE: SakugaPalette = {
  fill: "#fff9e6",
  shade: "#22c55e",
  line: "#1a140d",
  accent: "#ff3b5c",
  ink: "#1a140d",
  sfx: ["#fde047", "#1a140d"],
};

/**
 * 7 Wonders Duel Ancient Marble & Gold Palette:
 * Two flat tones + crisp ink outline tuned for classical wonders and Pantheon mythologies.
 */
export const SWD_SAKUGA_PALETTE: SakugaPalette = {
  fill: "#fef9e7",
  shade: "#f5be3b",
  line: "#14121c",
  accent: "#c084fc",
  ink: "#14121c",
  sfx: ["#fde047", "#14121c"],
};

/**
 * Coup Cyber-Senate Neo-Baroque Palette:
 * Royal purple, imperial gold & laser crimson over crisp dark-slate ink.
 */
export const COUP_SAKUGA_PALETTE: SakugaPalette = {
  fill: "#fef3c7",
  shade: "#c084fc",
  line: "#0f172a",
  accent: "#ef4444",
  ink: "#0f172a",
  sfx: ["#fde047", "#0f172a"],
};

export function getSakugaFX(): SakugaFXApi | null {
  if (typeof window === "undefined") return null;
  return window.SakugaFX ?? null;
}

export function applySakugaPalette(palette: SakugaPalette) {
  const fx = getSakugaFX();
  if (!fx) return false;
  fx.P.fill = palette.fill;
  fx.P.shade = palette.shade;
  fx.P.line = palette.line;
  fx.P.accent = palette.accent;
  fx.P.ink = palette.ink;
  fx.P.sfx = [palette.sfx[0], palette.sfx[1]];
  return true;
}

/**
 * Scopes SakugaFX's live effects palette (`window.SakugaFX.P`) to a specific game room
 * and restores the default homepage palette on unmount.
 */
export function useSakugaTheme(palette: SakugaPalette) {
  useEffect(() => {
    let pollId: number | null = null;
    let cancelled = false;

    const sync = () => {
      if (cancelled) return;
      if (!applySakugaPalette(palette)) {
        pollId = window.setTimeout(sync, 80);
      }
    };
    sync();

    return () => {
      cancelled = true;
      if (pollId !== null) window.clearTimeout(pollId);
      applySakugaPalette(DEFAULT_SAKUGA_PALETTE);
    };
  }, [palette]);
}

/**
 * Attaches SakugaFX volume-preserving spring squash/overshoot to a real HTML element,
 * stepped on SakugaFX's own shared clock (`persist`) so it stays 100% synced with
 * canvas effects and `prefers-reduced-motion`.
 */
export function useSakugaSquash(
  ref: React.RefObject<HTMLElement | null>,
  opts?: { low?: number; k?: number; d?: number; wide?: number }
) {
  const handleRef = useRef<SakugaSquashHandle | null>(null);
  const low = opts?.low ?? 0.84;
  const k = opts?.k ?? 520;
  const d = opts?.d ?? 15;
  const wide = opts?.wide ?? 0.45;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let persistHandle: SakugaPersistHandle | null = null;
    let pollId: number | null = null;
    let cancelled = false;

    const attach = () => {
      if (cancelled) return;
      const fx = getSakugaFX();
      if (!fx) {
        pollId = window.setTimeout(attach, 80);
        return;
      }
      const sq = fx.squashy(el, { low, k, d, wide });
      handleRef.current = sq;
      persistHandle = fx.persist((_k, _t, dt) => {
        sq.step(dt);
      });
    };

    attach();

    return () => {
      cancelled = true;
      if (pollId !== null) window.clearTimeout(pollId);
      if (persistHandle) persistHandle.dead = true;
      handleRef.current?.destroy?.();
      handleRef.current = null;
      el.style.transform = "";
    };
  }, [ref, low, k, d, wide]);

  return handleRef;
}

export type SakugaButtonPreset = "impact" | "click" | "pop" | "swish" | "quiet";
export type SakugaButtonTone =
  | "primary"
  | "accent"
  | "paper"
  | "ink"
  | "kaiju-gold"
  | "kaiju-cyan"
  | "kaiju-crimson"
  | "kaiju-ink"
  | "uno-red"
  | "uno-yellow"
  | "uno-blue"
  | "uno-green"
  | "uno-dark"
  | "pirate-gold"
  | "pirate-emerald"
  | "pirate-crimson"
  | "pirate-ink"
  | "friday-leaf"
  | "friday-sun"
  | "friday-ember"
  | "friday-ink";

export interface SakugaButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  preset?: SakugaButtonPreset;
  tone?: SakugaButtonTone;
  sfxWord?: SakugaWord | null;
  sfxStyle?: { col?: string; edge?: string; dots?: boolean };
}

const TONE_CLASSES: Record<SakugaButtonTone, string> = {
  primary:
    "bg-[#8f8df7] text-[#1d1a4a] border-[#1d1a4a] shadow-[4px_5px_0_#1d1a4a] hover:bg-[#a19ffa] active:shadow-[1px_2px_0_#1d1a4a]",
  accent:
    "bg-[#ff5fa8] text-white border-[#1d1a4a] shadow-[4px_5px_0_#1d1a4a] hover:bg-[#ff73b3] active:shadow-[1px_2px_0_#1d1a4a]",
  paper:
    "bg-white text-[#1d1a4a] border-[#1d1a4a] shadow-[4px_5px_0_#b8b3ff] hover:bg-[#f6f4ff] active:shadow-[1px_2px_0_#b8b3ff]",
  ink:
    "bg-[#1d1a4a] text-white border-[#1d1a4a] shadow-[4px_5px_0_#b8b3ff] hover:bg-[#2a2668] active:shadow-[1px_2px_0_#b8b3ff]",
  "kaiju-gold":
    "bg-[#facc15] text-[#140b18] border-[#140b18] shadow-[4px_5px_0_#ff2e4c] hover:bg-[#fde047] active:shadow-[1px_2px_0_#ff2e4c]",
  "kaiju-cyan":
    "bg-[#10253f] text-[#7dd3fc] border-[#38bdf8] shadow-[4px_5px_0_#090d1c] hover:bg-[#163459] active:shadow-[1px_2px_0_#090d1c]",
  "kaiju-crimson":
    "bg-[#ff2e4c] text-[#fff6cc] border-[#140b18] shadow-[3px_4px_0_#140b18] hover:bg-[#ff4d67] active:shadow-[1px_2px_0_#140b18]",
  "kaiju-ink":
    "bg-[#1b1629] text-[#fde68a] border-[#f59e0b] shadow-[3px_4px_0_#090d1c] hover:bg-[#27203b] active:shadow-[1px_2px_0_#090d1c]",
  "uno-red":
    "bg-[#D72600] text-white border-[#14141A] shadow-[4px_5px_0_#14141A] hover:bg-[#EE3811] active:shadow-[1px_2px_0_#14141A]",
  "uno-yellow":
    "bg-[#ECD407] text-[#14141A] border-[#14141A] shadow-[4px_5px_0_#D72600] hover:bg-[#F8E334] active:shadow-[1px_2px_0_#D72600]",
  "uno-blue":
    "bg-[#0956BF] text-white border-[#14141A] shadow-[4px_5px_0_#14141A] hover:bg-[#1A6EE0] active:shadow-[1px_2px_0_#14141A]",
  "uno-green":
    "bg-[#379711] text-white border-[#14141A] shadow-[4px_5px_0_#14141A] hover:bg-[#46B31B] active:shadow-[1px_2px_0_#14141A]",
  "uno-dark":
    "bg-[#1D1B2A] text-[#FFF8DC] border-[#ECD407] shadow-[3px_4px_0_#0B0A12] hover:bg-[#2A273D] active:shadow-[1px_2px_0_#0B0A12]",
  "pirate-gold":
    "bg-[#f59e0b] text-[#1a110b] border-[#1a110b] shadow-[4px_5px_0_#1a110b] hover:bg-[#fbbf24] active:shadow-[1px_2px_0_#1a110b]",
  "pirate-emerald":
    "bg-[#10b981] text-[#052e16] border-[#1a110b] shadow-[4px_5px_0_#1a110b] hover:bg-[#34d399] active:shadow-[1px_2px_0_#1a110b]",
  "pirate-crimson":
    "bg-[#ef4444] text-[#fff8e1] border-[#1a110b] shadow-[4px_5px_0_#1a110b] hover:bg-[#f87171] active:shadow-[1px_2px_0_#1a110b]",
  "pirate-ink":
    "bg-[#1f1610] text-[#fde68a] border-[#d97706] shadow-[3px_4px_0_#0c0806] hover:bg-[#2c2017] active:shadow-[1px_2px_0_#0c0806]",
  "friday-leaf":
    "bg-[#22c55e] text-[#052e16] border-[#1a140d] shadow-[4px_5px_0_#1a140d] hover:bg-[#4ade80] active:shadow-[1px_2px_0_#1a140d]",
  "friday-sun":
    "bg-[#facc15] text-[#1a140d] border-[#1a140d] shadow-[4px_5px_0_#1a140d] hover:bg-[#fde047] active:shadow-[1px_2px_0_#1a140d]",
  "friday-ember":
    "bg-[#ff3b5c] text-[#fff9e6] border-[#1a140d] shadow-[4px_5px_0_#1a140d] hover:bg-[#fb5672] active:shadow-[1px_2px_0_#1a140d]",
  "friday-ink":
    "bg-[#1c1610] text-[#fef3c7] border-[#eab308] shadow-[3px_4px_0_#0d0a07] hover:bg-[#2a2118] active:shadow-[1px_2px_0_#0d0a07]",
};

export function SakugaButton({
  preset = "click",
  tone = "paper",
  sfxWord,
  sfxStyle,
  className = "",
  onClick,
  disabled,
  children,
  ...rest
}: SakugaButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const sqRef = useSakugaSquash(btnRef, { low: 0.84, wide: 0.42 });
  const isThemedDarkTone =
    tone.startsWith("kaiju-") ||
    tone.startsWith("uno-") ||
    tone.startsWith("pirate-") ||
    tone.startsWith("friday-");

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    try {
      const el = btnRef.current;
      const fx = getSakugaFX();
      if (el && fx && !disabled) {
        const c = fx.at(el);
        const sq = sqRef.current;
        if (sq) {
          sq.pop.x = preset === "quiet" ? 0.94 : 1.1;
          sq.tilt.v = preset === "impact" ? -110 : 65;
        }

        const sfxY = (aboveFactor: number) =>
          c.y < 90 ? c.y + c.h * 1.1 : c.y - c.h * aboveFactor;

        const resolvedSfxStyle =
          sfxStyle ??
          (isThemedDarkTone
            ? { col: fx.P.sfx[0], edge: fx.P.sfx[1] }
            : fx.hollow());

        if (preset === "quiet") {
          fx.puff(c.x, c.y, { size: 8, n: 3, life: 0.38 });
        } else if (preset === "click") {
          fx.ticks(c.x, c.y < 90 ? c.y + c.h * 0.25 : c.y - c.h * 0.25, {
            dir: c.y < 90 ? Math.PI / 2 : -Math.PI / 2,
            n: 5,
            r: Math.max(18, c.h * 0.45),
            len: 12,
            fan: 0.55,
            life: 0.4,
          });
          fx.kira(c.x + c.w * 0.42, c.y - c.h * 0.35, { r: 8, life: 0.48 });
          if (sfxWord !== null) {
            fx.sfx(sfxWord ?? "kachi", c.x + c.w * 0.28, sfxY(0.95), {
              size: 62,
              ...resolvedSfxStyle,
            });
          }
        } else if (preset === "pop") {
          fx.ring(c.x, c.y, { rx: c.w * 0.48, ry: c.h * 0.42, life: 0.42, w: 4 });
          fx.kira(c.x - c.w * 0.42, c.y - c.h * 0.35, { r: 9, life: 0.52 });
          fx.kira(c.x + c.w * 0.44, c.y + c.h * 0.2, { r: 7, life: 0.45 });
          if (sfxWord !== null) {
            fx.sfx(sfxWord ?? "pon", c.x + c.w * 0.22, sfxY(0.95), {
              size: 66,
              ...resolvedSfxStyle,
            });
          }
        } else if (preset === "swish") {
          fx.slash(c.x, c.y, {
            len: Math.max(85, c.w * 0.9),
            ang: -0.25,
            thick: 13,
            life: 0.36,
          });
          fx.lines(c.x - c.w * 0.35, c.y, {
            n: 7,
            dir: Math.PI,
            len: 44,
            spread: c.h * 0.45,
            life: 0.3,
          });
          if (sfxWord !== null) {
            fx.sfx(sfxWord ?? "shu", c.x + c.w * 0.25, sfxY(0.95), {
              size: 76,
              ...resolvedSfxStyle,
            });
          }
        } else if (preset === "impact") {
          fx.burst(c.x, c.y, { r: Math.max(40, c.h * 0.95), spikes: 12, life: 0.34 });
          fx.lines(c.x + c.w * 0.38, c.y, {
            n: 6,
            dir: 0,
            len: 42,
            spread: c.h * 0.5,
            life: 0.28,
          });
          fx.later(85, () => {
            fx.puff(c.x - c.w * 0.36, c.y + c.h * 0.25, {
              size: 9,
              n: 3,
              vx: -20,
              vy: -14,
              life: 0.52,
            });
          });
          if (sfxWord !== null) {
            fx.sfx(sfxWord ?? "don", c.x + c.w * 0.18, sfxY(1.05), {
              size: 82,
              ...resolvedSfxStyle,
            });
          }
        }
      }
    } catch {
      // never block user action
    }
    onClick?.(e);
  };

  const focusOutline = isThemedDarkTone
    ? "focus-visible:outline-[#ffd43b]"
    : "focus-visible:outline-[#ff5fa8]";

  return (
    <button
      ref={btnRef}
      disabled={disabled}
      onClick={handleClick}
      className={`rounded-[13px] border-[2.6px] font-extrabold tracking-wide cursor-pointer select-none focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px] ${focusOutline} disabled:opacity-45 disabled:cursor-not-allowed ${TONE_CLASSES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface SakugaFilterPillProps {
  active: boolean;
  label: string;
  count: number;
  variant?: "category" | "players";
  isReset?: boolean;
  onClick: () => void;
}

export function SakugaFilterPill({
  active,
  label,
  count,
  variant = "category",
  isReset = false,
  onClick,
}: SakugaFilterPillProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const sqRef = useSakugaSquash(btnRef, { low: 0.85, wide: 0.35 });

  const handleClick = () => {
    try {
      const el = btnRef.current;
      const fx = getSakugaFX();
      if (el && fx && !active) {
        const c = fx.at(el);
        if (sqRef.current) {
          sqRef.current.pop.x = 1.1;
        }
        if (isReset) {
          fx.puff(c.x, c.y, { size: 7, n: 3, life: 0.36 });
        } else {
          fx.ticks(c.x, c.y - c.h * 0.3, {
            dir: -Math.PI / 2,
            n: 4,
            r: 14,
            len: 10,
            fan: 0.52,
            life: 0.36,
          });
          fx.kira(c.x + c.w * 0.42, c.y - c.h * 0.25, { r: 7, life: 0.45 });
          fx.sfx("kachi", c.x + 16, c.y - 34, { size: 52, ...fx.hollow() });
        }
      }
    } catch {
      // never block filter selection
    }
    onClick();
  };

  const activeStyle =
    variant === "category"
      ? "bg-[#1d1a4a] text-white border-[#1d1a4a] shadow-[3px_4px_0_#ff5fa8]"
      : "bg-[#8f8df7] text-[#1d1a4a] border-[#1d1a4a] shadow-[3px_4px_0_#1d1a4a]";

  const idleStyle =
    "bg-white text-[#1d1a4a] border-[#1d1a4a]/80 shadow-[2px_3px_0_#d7d3ff] hover:border-[#1d1a4a] hover:bg-[#f6f4ff]";

  return (
    <button
      ref={btnRef}
      type="button"
      aria-pressed={active}
      onClick={handleClick}
      className={`rounded-xl border-[2.4px] px-3 py-1.5 text-xs font-extrabold cursor-pointer select-none inline-flex items-center gap-1.5 focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px] focus-visible:outline-[#ff5fa8] ${
        active ? activeStyle : idleStyle
      }`}
    >
      <span>{label}</span>
      <span
        className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-black ${
          active
            ? variant === "category"
              ? "bg-[#ff5fa8] text-white"
              : "bg-[#1d1a4a] text-white"
            : "bg-[#eceaff] text-[#5a4fd8]"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

export interface SakugaGameCardProps {
  title: string;
  genreVi: string;
  seatsLabel: string;
  badgeVi?: string;
  coverImage?: string;
  available: boolean;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}

export function SakugaGameCard({
  title,
  genreVi,
  seatsLabel,
  badgeVi,
  coverImage,
  available,
  selected,
  disabled,
  onSelect,
}: SakugaGameCardProps) {
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const sqRef = useSakugaSquash(cardRef, { low: 0.93, k: 480, d: 15, wide: 0.2 });

  const handleClick = () => {
    if (!available || disabled) return;
    try {
      const el = cardRef.current;
      const fx = getSakugaFX();
      if (el && fx) {
        const c = fx.at(el, 0.5, 0.42);
        if (sqRef.current) {
          sqRef.current.pop.x = 1.06;
          sqRef.current.tilt.v = -65;
        }
        // Beat 1 — Hit: impact star + diagonal slash + manga "DON!"
        fx.burst(c.x, c.y, { r: 58, spikes: 13, life: 0.36 });
        fx.slash(c.x, c.y, { len: 128, ang: -0.48, thick: 15, life: 0.38 });
        fx.sfx("don", c.x + 24, c.y - 52, { size: 96, ...fx.hollow() });
        // Beat 2 — Follow-through on shared clock: flying crystal shards + smoke puff + glint
        fx.later(85, () => {
          fx.shards(c.x, c.y, { n: 7, speed: 210, size: 5.5, life: 0.62 });
          fx.puff(c.x - 28, c.y + 22, {
            size: 11,
            n: 4,
            vx: -18,
            vy: -16,
            life: 0.56,
          });
          fx.kira(c.x + 42, c.y - 24, { r: 10, life: 0.5 });
        });
      }
    } catch {
      // never block room creation
    }
    onSelect();
  };

  return (
    <button
      ref={cardRef}
      type="button"
      disabled={!available || disabled}
      onClick={handleClick}
      className={`group text-left w-full rounded-[16px] border-[3px] border-[#1d1a4a] bg-white overflow-hidden flex flex-col justify-between select-none focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#ff5fa8] ${
        coverImage ? "p-0" : "p-5 gap-3"
      } ${
        available
          ? selected
            ? "shadow-[6px_7px_0_#ff5fa8] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            : "shadow-[6px_7px_0_#b8b3ff] hover:shadow-[8px_9px_0_#ff5fa8] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
          : "opacity-55 shadow-[4px_5px_0_#c9cbe0] cursor-not-allowed"
      }`}
    >
      {coverImage && (
        <div className="relative w-full aspect-[3/4] overflow-hidden bg-[#1d1a4a] border-b-[3px] border-[#1d1a4a]">
          <img
            src={coverImage}
            alt={title}
            className="w-full h-full object-cover"
            style={
              coverImage.includes("-pixel.")
                ? { imageRendering: "pixelated" }
                : undefined
            }
          />
          {badgeVi && (
            <span className="absolute top-2.5 left-2.5 rounded-lg border-[2px] border-[#1d1a4a] bg-white px-2 py-0.5 text-[10px] font-black text-[#1d1a4a] shadow-[2px_3px_0_#1d1a4a]">
              {badgeVi.replace("Đang mở • ", "")}
            </span>
          )}
        </div>
      )}

      <div
        className={
          coverImage ? "p-3.5 flex flex-col justify-between gap-2.5 w-full" : "contents"
        }
      >
        <div className="space-y-1">
          <h4 className="text-base font-black text-[#1d1a4a] leading-tight">
            {title}
          </h4>
          <p className="text-xs font-bold text-[#5a4fd8]">{genreVi}</p>
        </div>

        <div className="pt-2 border-t-[2px] border-[#e6e3ff] flex items-center justify-between gap-2 text-xs text-[#4b467a] font-bold">
          <span>👥 {seatsLabel}</span>
          {available && (
            <span className="rounded-md bg-[#ff5fa8] text-white border-[2px] border-[#1d1a4a] px-2 py-0.5 text-[10px] font-black shadow-[2px_2px_0_#1d1a4a]">
              CHƠI →
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/** Fires a quick anime glint + ticks burst when the 6-char room code is complete. */
export function fireSakugaCodeReady(el: HTMLElement | null) {
  const fx = getSakugaFX();
  if (!el || !fx) return;
  const c = fx.at(el);
  fx.ticks(c.x + c.w * 0.45, c.y, {
    dir: 0,
    n: 4,
    r: 12,
    len: 10,
    fan: 0.45,
    life: 0.38,
  });
  fx.kira(c.x + c.w * 0.48, c.y - c.h * 0.35, { r: 9, life: 0.5 });
  fx.wob(c.x - c.w * 0.52, c.y, { dir: -1, r: 12, life: 0.4 });
}
