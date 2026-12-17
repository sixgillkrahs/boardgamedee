import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import {
  drawPatchworkIcon2D,
  drawPatchworkPolyomino2D,
  type PatchworkIconKind,
} from "@/canvas/patchwork-art";
import type {
  PatchworkFabricId,
  PatchworkThemeId,
} from "@/cartridges/patchwork";

interface PatchworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: "spark" | "button" | "thread";
  theme?: PatchworkThemeId;
  delay: number;
  rot: number;
  vrot: number;
}

interface PatchworkComicStamp {
  title: string;
  subtitle?: string;
  color: string;
  bgHex: string;
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
}

interface FlyingPatchAnim {
  seatNo?: number;
  boardCells?: readonly (readonly [number, number])[];
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  fromCellS: number;
  toCellS: number;
  cells: readonly (readonly [number, number])[];
  fabric: PatchworkFabricId;
  income: number;
  theme: PatchworkThemeId;
  startMs: number;
  durationMs: number;
}

interface FlyingIconAnim {
  kind: PatchworkIconKind;
  theme: PatchworkThemeId;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  arcHeight: number;
  size: number;
  startMs: number;
  durationMs: number;
}

interface CellPulseAnim {
  rects: { x: number; y: number; size: number }[];
  color: string;
  startMs: number;
  durationMs: number;
}

interface PathTrailAnim {
  points: { x: number; y: number }[];
  color: string;
  lineWidth: number;
  startMs: number;
  durationMs: number;
}

interface RippleAnim {
  x: number;
  y: number;
  startR: number;
  endR: number;
  color: string;
  startMs: number;
  durationMs: number;
}

interface FloatingTextAnim {
  text: string;
  color: string;
  bgHex: string;
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
}

function easeOutCubic(t: number): number {
  const k = 1 - Math.max(0, Math.min(1, t));
  return 1 - k * k * k;
}

function easeInOutQuad(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export class PatchworkFxEngine {
  private particles: PatchworkParticle[] = [];
  private stamps: PatchworkComicStamp[] = [];
  private flyingPatches: FlyingPatchAnim[] = [];
  private flyingIcons: FlyingIconAnim[] = [];
  private cellPulses: CellPulseAnim[] = [];
  private pathTrails: PathTrailAnim[] = [];
  private ripples: RippleAnim[] = [];
  private floatingTexts: FloatingTextAnim[] = [];
  private shakeStartMs = 0;
  private shakeUntilMs = 0;
  private shakeStrength = 0;

  reset() {
    this.particles = [];
    this.stamps = [];
    this.flyingPatches = [];
    this.flyingIcons = [];
    this.cellPulses = [];
    this.pathTrails = [];
    this.ripples = [];
    this.floatingTexts = [];
    this.shakeStartMs = 0;
    this.shakeUntilMs = 0;
    this.shakeStrength = 0;
  }

  triggerShake(startMs: number, strength = 6, durationMs = 360) {
    if (
      this.shakeUntilMs <= startMs ||
      this.shakeStartMs === 0 ||
      startMs < this.shakeStartMs
    ) {
      this.shakeStartMs = startMs;
    }
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeUntilMs = Math.max(this.shakeUntilMs, startMs + durationMs);
  }

  getShakeOffset(nowMs: number): { dx: number; dy: number } {
    if (
      nowMs < this.shakeStartMs ||
      nowMs >= this.shakeUntilMs ||
      this.shakeStrength <= 0
    ) {
      return { dx: 0, dy: 0 };
    }
    const rem = Math.min(1, (this.shakeUntilMs - nowMs) / 360);
    const amp = this.shakeStrength * rem;
    return {
      dx: (Math.random() - 0.5) * 2 * amp,
      dy: (Math.random() - 0.5) * 2 * amp,
    };
  }

  spawnSewSparks(
    points: { x: number; y: number }[],
    palette = ["#fde047", "#38bdf8", "#fb7185", "#ffffff"],
    delayMs = 0
  ) {
    const delaySec = Math.max(0, delayMs) / 1000;
    for (const pt of points) {
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 26 + Math.random() * 82;
        this.particles.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          size: 3 + Math.random() * 3,
          color: palette[i % palette.length],
          life: 0.72 + Math.random() * 0.55,
          maxLife: 1.27,
          kind: i % 2 === 0 ? "spark" : "thread",
          delay: delaySec,
          rot: ang,
          vrot: (Math.random() - 0.5) * 6,
        });
      }
    }
  }

  spawnButtonShower(
    x: number,
    y: number,
    count = 10,
    theme: PatchworkThemeId = "classic"
  ) {
    const n = Math.min(16, Math.max(4, count));
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const spd = 58 + Math.random() * 105;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 28,
        size: 15 + Math.random() * 7,
        color: "#60a5fa",
        life: 1.18 + Math.random() * 0.65,
        maxLife: 1.83,
        kind: "button",
        theme,
        delay: 0,
        rot: (Math.random() - 0.5) * 0.5,
        vrot: (Math.random() - 0.5) * 3.6,
      });
    }
  }

  spawnFlyingPatch(anim: {
    seatNo?: number;
    boardCells?: readonly (readonly [number, number])[];
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    fromCellS: number;
    toCellS: number;
    cells: readonly (readonly [number, number])[];
    fabric: PatchworkFabricId;
    income: number;
    theme: PatchworkThemeId;
    startMs: number;
    durationMs?: number;
  }) {
    this.flyingPatches.push({
      ...anim,
      durationMs: anim.durationMs ?? 920,
    });
  }

  getHiddenBoardCells(seatNo: number, nowMs: number): Set<string> | null {
    let hidden: Set<string> | null = null;
    for (const fp of this.flyingPatches) {
      if (
        fp.seatNo === seatNo &&
        fp.boardCells &&
        nowMs < fp.startMs + fp.durationMs
      ) {
        if (!hidden) hidden = new Set<string>();
        for (const [r, c] of fp.boardCells) {
          hidden.add(`${r},${c}`);
        }
      }
    }
    return hidden;
  }

  spawnFlyingIcons(options: {
    kind: PatchworkIconKind;
    theme: PatchworkThemeId;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    count: number;
    startMs: number;
    size?: number;
    staggerMs?: number;
    durationMs?: number;
    arcHeight?: number;
  }) {
    const n = Math.max(1, Math.min(8, options.count));
    const stagger = options.staggerMs ?? 95;
    const dur = options.durationMs ?? 980;
    const baseArc = options.arcHeight ?? 58;
    for (let i = 0; i < n; i++) {
      const jitterX = (Math.random() - 0.5) * 14;
      const jitterY = (Math.random() - 0.5) * 10;
      this.flyingIcons.push({
        kind: options.kind,
        theme: options.theme,
        fromX: options.fromX + jitterX,
        fromY: options.fromY + jitterY,
        toX: options.toX + jitterX * 0.5,
        toY: options.toY,
        arcHeight: baseArc + (i % 3) * 14,
        size: options.size ?? 18,
        startMs: options.startMs + i * stagger,
        durationMs: dur,
      });
    }
  }

  spawnCellPulse(
    rects: { x: number; y: number; size: number }[],
    color: string,
    startMs: number,
    durationMs = 1900
  ) {
    if (rects.length === 0) return;
    this.cellPulses.push({ rects, color, startMs, durationMs });
  }

  spawnPathTrail(
    points: { x: number; y: number }[],
    color: string,
    startMs: number,
    options?: { lineWidth?: number; durationMs?: number }
  ) {
    if (points.length < 2) return;
    this.pathTrails.push({
      points,
      color,
      lineWidth: options?.lineWidth ?? 4,
      startMs,
      durationMs: options?.durationMs ?? 1650,
    });
  }

  spawnRipple(
    x: number,
    y: number,
    color: string,
    startMs: number,
    options?: { startR?: number; endR?: number; durationMs?: number }
  ) {
    this.ripples.push({
      x,
      y,
      startR: options?.startR ?? 6,
      endR: options?.endR ?? 36,
      color,
      startMs,
      durationMs: options?.durationMs ?? 1050,
    });
  }

  spawnFloatingText(
    nowMs: number,
    text: string,
    color: string,
    x: number,
    y: number,
    options?: { bgHex?: string; delayMs?: number; durationMs?: number }
  ) {
    this.floatingTexts.push({
      text,
      color,
      bgHex: options?.bgHex ?? "rgba(15, 23, 42, 0.92)",
      x,
      y,
      startMs: nowMs + (options?.delayMs ?? 0),
      durationMs: options?.durationMs ?? 2150,
    });
  }

  spawnStamp(
    nowMs: number,
    title: string,
    color: string,
    x: number,
    y: number,
    options?: { subtitle?: string; bgHex?: string; durationMs?: number }
  ) {
    if (this.stamps.length >= 2) this.stamps.shift();
    this.stamps.push({
      title,
      subtitle: options?.subtitle,
      color,
      bgHex: options?.bgHex ?? "rgba(15, 23, 42, 0.94)",
      x,
      y,
      startMs: nowMs,
      durationMs: options?.durationMs ?? 2700,
    });
  }

  update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      let stepDt = dt;
      if (p.delay > 0) {
        if (stepDt <= p.delay) {
          p.delay -= stepDt;
          continue;
        }
        stepDt -= p.delay;
        p.delay = 0;
      }
      p.life -= stepDt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      p.vx *= 0.97;
      p.vy += (p.kind === "button" ? 175 : 85) * stepDt;
      p.rot += p.vrot * stepDt;
    }
  }

  draw(ctx: CanvasRenderingContext2D, nowMs: number) {
    const fonts = getCanvasFontFamilies();

    // 1. Animated luminous movement trails (Spiral Time Track steps & Neutral Pawn glide)
    this.pathTrails = this.pathTrails.filter((tr) => {
      const p = (nowMs - tr.startMs) / tr.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;

      const drawProgress = Math.min(1, p / 0.58);
      const fadeAlpha = p > 0.65 ? (1 - p) / 0.35 : 1;
      const totalSegs = tr.points.length - 1;
      const exactIdx = drawProgress * totalSegs;
      const fullSegs = Math.floor(exactIdx);
      const frac = exactIdx - fullSegs;

      ctx.save();
      ctx.globalAlpha = fadeAlpha * 0.9;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = tr.lineWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = tr.color;
      ctx.shadowBlur = 10;

      ctx.beginPath();
      ctx.moveTo(tr.points[0].x, tr.points[0].y);
      let headX = tr.points[0].x;
      let headY = tr.points[0].y;
      for (let i = 1; i <= fullSegs && i < tr.points.length; i++) {
        headX = tr.points[i].x;
        headY = tr.points[i].y;
        ctx.lineTo(headX, headY);
      }
      if (fullSegs < totalSegs) {
        const a = tr.points[fullSegs];
        const b = tr.points[fullSegs + 1];
        headX = a.x + (b.x - a.x) * frac;
        headY = a.y + (b.y - a.y) * frac;
        ctx.lineTo(headX, headY);
      }
      ctx.stroke();

      // Bright comet spark at the leading edge while drawing
      if (p < 0.65) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(headX, headY, tr.lineWidth * 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return true;
    });

    // 2. Expanding ripple rings (milestone triggers, pawn landings, sew impacts)
    this.ripples = this.ripples.filter((rp) => {
      const p = (nowMs - rp.startMs) / rp.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const e = easeOutCubic(p);
      const r = rp.startR + (rp.endR - rp.startR) * e;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = Math.max(1.2, 3.5 * (1 - p));
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return true;
    });

    // 3. Newly sewn quilt cell glow highlight (shows exact cells just added!)
    this.cellPulses = this.cellPulses.filter((cp) => {
      const p = (nowMs - cp.startMs) / cp.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const wave = 0.55 + Math.sin(p * Math.PI * 3) * 0.45;
      const alpha = (1 - p) * (0.45 + 0.55 * wave);
      ctx.save();
      ctx.strokeStyle = cp.color;
      ctx.fillStyle = cp.color;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = cp.color;
      ctx.shadowBlur = 10;
      for (const rect of cp.rects) {
        ctx.globalAlpha = alpha * 0.24;
        ctx.fillRect(rect.x, rect.y, rect.size, rect.size);
        ctx.globalAlpha = alpha;
        ctx.strokeRect(
          rect.x + 1,
          rect.y + 1,
          Math.max(2, rect.size - 2),
          Math.max(2, rect.size - 2)
        );
      }
      ctx.restore();
      return true;
    });

    // 4. Parabolic Flying Patch Animation (Ring Slot -> Buyer's 9x9 Quilt!)
    this.flyingPatches = this.flyingPatches.filter((fp) => {
      const p = (nowMs - fp.startMs) / fp.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;

      const e = easeInOutQuad(p);
      const lift = Math.sin(p * Math.PI) * 58;
      const cx = fp.fromX + (fp.toX - fp.fromX) * e;
      const cy = fp.fromY + (fp.toY - fp.fromY) * e - lift;
      const scalePop = 1 + Math.sin(p * Math.PI) * 0.16;
      const cellS = (fp.fromCellS + (fp.toCellS - fp.fromCellS) * e) * scalePop;

      let maxR = 0;
      let maxC = 0;
      for (const [r, c] of fp.cells) {
        if (r > maxR) maxR = r;
        if (c > maxC) maxC = c;
      }
      const w = (maxC + 1) * cellS;
      const h = (maxR + 1) * cellS;

      ctx.save();
      ctx.globalAlpha = 1;
      drawPatchworkPolyomino2D(
        ctx,
        cx - w / 2,
        cy - h / 2,
        cellS,
        fp.cells,
        fp.fabric,
        fp.income,
        {
          shadow: true,
          glowColor: "#fde047",
          theme: fp.theme,
        }
      );
      ctx.restore();
      return true;
    });

    // 5. Flying Currencies & 1x1 Special Patches (Time Board <-> Player HUD / Quilt)
    this.flyingIcons = this.flyingIcons.filter((fi) => {
      const p = (nowMs - fi.startMs) / fi.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;

      const e = easeInOutQuad(p);
      const arc = Math.sin(p * Math.PI) * fi.arcHeight;
      const x = fi.fromX + (fi.toX - fi.fromX) * e;
      const y = fi.fromY + (fi.toY - fi.fromY) * e - arc;
      const scale = 0.8 + Math.sin(p * Math.PI) * 0.45;
      const alpha = p > 0.85 ? (1 - p) / 0.15 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(p * Math.PI * 0.9);
      ctx.scale(scale, scale);
      drawPatchworkIcon2D(ctx, fi.kind, 0, 0, fi.size, fi.theme);
      ctx.restore();
      return true;
    });

    // 6. Particles (sew sparks, thread bits, celebration buttons)
    for (const p of this.particles) {
      if (p.delay > 0) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === "button") {
        drawPatchworkIcon2D(ctx, "button", 0, 0, p.size, p.theme ?? "classic");
      } else if (p.kind === "thread") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(p.size, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }

    // 7. Crisp Contextual Floating Delta Callouts (`-4 nút`, `+6 nút`, `+3 tg`)
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      const p = (nowMs - ft.startMs) / ft.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;

      const e = easeOutCubic(p);
      const y = ft.y - e * 34;
      const alpha = p < 0.14 ? p / 0.14 : p > 0.72 ? (1 - p) / 0.28 : 1;
      const scale = p < 0.16 ? 0.72 + (p / 0.16) * 0.36 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, y);
      ctx.scale(scale, scale);

      ctx.font = `900 12px ${fonts.mono}`;
      const tw = ctx.measureText(ft.text).width;
      const bw = tw + 18;
      const bh = 23;

      drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 999);
      ctx.fillStyle = ft.bgHex;
      ctx.fill();
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0.5);
      ctx.restore();
      return true;
    });

    // 8. King-of-Tokyo style Punchy Comic Banner Stamps
    this.stamps = this.stamps.filter((st) => {
      const p = (nowMs - st.startMs) / st.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;

      const scale =
        p < 0.15
          ? 0.5 + (p / 0.15) * 0.62
          : p < 0.25
            ? 1.12 - ((p - 0.15) / 0.1) * 0.12
            : 1;
      const alpha = p > 0.8 ? (1 - p) / 0.2 : 1;
      const riseY = p * 18;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(st.x, st.y - riseY);
      ctx.scale(scale, scale);

      ctx.font = `900 15px ${fonts.mono}`;
      const tw = ctx.measureText(st.title).width;
      const subW = st.subtitle
        ? ((ctx.font = `bold 11px ${fonts.sans}`),
          ctx.measureText(st.subtitle).width)
        : 0;
      const boxW = Math.max(170, Math.max(tw, subW) + 36);
      const boxH = st.subtitle ? 50 : 34;

      // Bold comic drop shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      drawRoundedRect(ctx, -boxW / 2 + 3, -boxH / 2 + 4, boxW, boxH, 12);
      ctx.fill();

      drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 12);
      ctx.fillStyle = st.bgHex;
      ctx.fill();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = st.color;
      ctx.font = `900 14.5px ${fonts.mono}`;
      ctx.fillText(st.title, 0, st.subtitle ? -8 : 0);

      if (st.subtitle) {
        ctx.fillStyle = "#f8fafc";
        ctx.font = `bold 11px ${fonts.sans}`;
        ctx.fillText(st.subtitle, 0, 12);
      }

      ctx.restore();
      return true;
    });
  }
}

export function playPatchworkSfx(
  kind: "sew" | "advance" | "income" | "leather" | "bonus7" | "rotate"
) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tone = (
      freq: number,
      endFreq: number,
      delay: number,
      dur: number,
      type: OscillatorType,
      vol = 0.14
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + delay + dur
      );
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur + 0.04);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.06);
    };

    if (kind === "rotate") {
      tone(520, 680, 0, 0.07, "triangle", 0.09);
    } else if (kind === "sew") {
      // Zippy two-stitch snap
      tone(340, 520, 0, 0.08, "triangle", 0.14);
      tone(540, 780, 0.07, 0.11, "sine", 0.14);
    } else if (kind === "advance") {
      // Wooden token hop + coin clink
      tone(280, 420, 0, 0.09, "triangle", 0.13);
      tone(660, 880, 0.08, 0.12, "sine", 0.12);
    } else if (kind === "income") {
      // Joyful cascading ceramic button jingle
      tone(587.33, 587.33, 0, 0.11, "sine", 0.14);
      tone(739.99, 739.99, 0.07, 0.11, "sine", 0.14);
      tone(880.0, 880.0, 0.14, 0.16, "sine", 0.15);
      tone(1174.66, 1174.66, 0.21, 0.22, "triangle", 0.14);
    } else if (kind === "leather") {
      tone(220, 140, 0, 0.14, "sawtooth", 0.14);
      tone(440, 620, 0.09, 0.14, "triangle", 0.12);
    } else if (kind === "bonus7") {
      // Triumphant 7x7 fanfare arpeggio!
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        tone(f, f, idx * 0.09, 0.24, "triangle", 0.16);
      });
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore browser autoplay restrictions
  }
}
