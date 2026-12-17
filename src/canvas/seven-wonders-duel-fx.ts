/**
 * 2D Cel-Shaded Animation, Particle FX, Shockwaves, Flying Sprites & Procedural WebAudio SFX
 * for 7 Wonders Duel (+ Pantheon Expansion).
 */

import type {
  DivinityId,
  MythologyType,
  ProgressTokenId,
  SwdLastAnim,
} from "@/cartridges/seven-wonders-duel";
import { getSakugaFX } from "@/components/sakuga-vfx";
import {
  SWD_SPRITE_RECTS,
  getBuildingCardRect,
  getDivinityRect,
  getProgressTokenRect,
  getSwdAtlasImage,
  getWonderRect,
} from "./seven-wonders-duel-atlas";
import { CEL_INK, roundRectPath } from "./seven-wonders-duel-art";

export type SwdSfxType =
  | "build"
  | "coin"
  | "military"
  | "science"
  | "wonder"
  | "destroy"
  | "age"
  | "victory"
  | "flip"
  | "divinity"
  | "click";

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  endFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSwdSfx(kind: SwdSfxType, enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  if (kind === "click") {
    playTone(ctx, 520, 0, 0.06, "triangle", 0.06, 680);
  } else if (kind === "flip") {
    playTone(ctx, 320, 0, 0.09, "triangle", 0.07, 640);
  } else if (kind === "build") {
    playTone(ctx, 180, 0, 0.1, "triangle", 0.14, 95);
    playTone(ctx, 440, 0.03, 0.14, "sine", 0.08, 554);
  } else if (kind === "coin") {
    playTone(ctx, 1180, 0, 0.08, "sine", 0.09);
    playTone(ctx, 1568, 0.06, 0.14, "sine", 0.09);
  } else if (kind === "military") {
    playTone(ctx, 146, 0, 0.18, "sawtooth", 0.1, 110);
    playTone(ctx, 220, 0.05, 0.22, "sawtooth", 0.09, 293);
  } else if (kind === "science") {
    playTone(ctx, 523, 0, 0.12, "sine", 0.09);
    playTone(ctx, 659, 0.07, 0.14, "sine", 0.09);
    playTone(ctx, 784, 0.14, 0.22, "triangle", 0.1);
  } else if (kind === "divinity") {
    const notes = [440, 554, 659, 880, 1108];
    notes.forEach((n, i) => playTone(ctx, n, i * 0.06, 0.34, "sine", 0.085));
  } else if (kind === "wonder") {
    const notes = [392, 494, 587, 784, 987];
    notes.forEach((n, i) => playTone(ctx, n, i * 0.065, 0.3, "triangle", 0.09));
  } else if (kind === "destroy") {
    playTone(ctx, 260, 0, 0.16, "sawtooth", 0.11, 82);
    playTone(ctx, 140, 0.08, 0.22, "square", 0.08, 65);
  } else if (kind === "age") {
    const notes = [330, 440, 554, 659];
    notes.forEach((n, i) => playTone(ctx, n, i * 0.08, 0.34, "triangle", 0.1));
  } else if (kind === "victory") {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => playTone(ctx, n, i * 0.1, 0.45, "triangle", 0.12));
  }
}

// ============================================================================
// EASING HELPERS
// ============================================================================

export function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

export function easeOutBack(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function easeInOutQuad(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

// ============================================================================
// ANIMATION PRIMITIVES (PARTICLES, SHOCKWAVES, FLYING SPRITES, TOASTS, SHAKE)
// ============================================================================

interface SwdParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  bornMs: number;
  lifeMs: number;
  gravity: number;
  shape: "circle" | "spark" | "diamond";
}

interface SwdShockwave {
  x: number;
  y: number;
  maxR: number;
  color: string;
  bornMs: number;
  lifeMs: number;
  lineWidth: number;
}

interface SwdCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  bornMs: number;
  lifeMs: number;
  fontSize: number;
}

export interface SwdFlyingSprite {
  kind: "card" | "divinity" | "token" | "wonder" | "coin" | "myth_orb";
  cardId?: string;
  divinityId?: DivinityId;
  tokenId?: ProgressTokenId;
  wonderId?: string;
  mythology?: MythologyType;
  orbColor?: string;
  orbLabel?: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  w: number;
  h: number;
  arcHeight: number;
  spinRad: number;
  bornMs: number;
  durationMs: number;
  /** Optional showcase pause in center before flying to destination (great for Pantheon Divinities!) */
  holdCenterMs?: number;
  fadeEnd?: boolean;
}

interface SwdBannerToast {
  text: string;
  accent: string;
  bornMs: number;
  lifeMs: number;
}

export class SwdFxEngine {
  private particles: SwdParticle[] = [];
  private shockwaves: SwdShockwave[] = [];
  private callouts: SwdCallout[] = [];
  private flyers: SwdFlyingSprite[] = [];
  private banner: SwdBannerToast | null = null;
  private shakeBornMs = 0;
  private shakeDurationMs = 0;
  private shakeAmp = 0;

  /** Map of slotIndex -> flip start timestamp (for 3D horizontal flip animation) */
  public flippingSlots = new Map<number, number>();
  /** Map of `seatNo:wonderId` -> pop-glow start timestamp when a Wonder is completed */
  public wonderPopAnims = new Map<string, number>();
  /** Timestamp when current Age pyramid started dealing in */
  public ageDealStartMs = 0;

  triggerShake(amp = 5, durationMs = 260, nowMs = performance.now()) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeBornMs = nowMs;
    this.shakeDurationMs = durationMs;
  }

  getShakeOffset(nowMs: number): { dx: number; dy: number } {
    const elapsed = nowMs - this.shakeBornMs;
    if (elapsed < 0 || elapsed >= this.shakeDurationMs || this.shakeAmp <= 0) {
      return { dx: 0, dy: 0 };
    }
    const decay = 1 - elapsed / this.shakeDurationMs;
    const amp = this.shakeAmp * decay * decay;
    return {
      dx: Math.sin(elapsed * 0.095) * amp,
      dy: Math.cos(elapsed * 0.13) * amp * 0.7,
    };
  }

  startFlip(slotIndex: number, nowMs = performance.now()) {
    this.flippingSlots.set(slotIndex, nowMs);
  }

  getFlipProgress(slotIndex: number, nowMs: number, durationMs = 420): number | null {
    const start = this.flippingSlots.get(slotIndex);
    if (start === undefined) return null;
    const t = (nowMs - start) / durationMs;
    if (t >= 1) {
      this.flippingSlots.delete(slotIndex);
      return null;
    }
    return Math.max(0, t);
  }

  triggerWonderPop(key: string, nowMs = performance.now()) {
    this.wonderPopAnims.set(key, nowMs);
  }

  getWonderPopScale(key: string, nowMs: number, durationMs = 620): number {
    const start = this.wonderPopAnims.get(key);
    if (start === undefined) return 1;
    const t = (nowMs - start) / durationMs;
    if (t >= 1) {
      this.wonderPopAnims.delete(key);
      return 1;
    }
    // Crisp elastic pop peaking at +14%
    return 1 + Math.sin(t * Math.PI) * 0.14 * (1 - t * 0.35);
  }

  triggerAgeDeal(nowMs = performance.now()) {
    this.ageDealStartMs = nowMs;
  }

  showBanner(text: string, accent = "#f5be3b", nowMs = performance.now()) {
    this.banner = {
      text,
      accent,
      bornMs: nowMs,
      lifeMs: 2800,
    };
  }

  spawnShockwave(
    x: number,
    y: number,
    color: string,
    maxR = 68,
    nowMs = performance.now(),
    lifeMs = 480
  ) {
    this.shockwaves.push({
      x,
      y,
      maxR,
      color,
      bornMs: nowMs,
      lifeMs,
      lineWidth: 4,
    });
  }

  spawnBurst(
    x: number,
    y: number,
    color: string,
    count = 16,
    nowMs = performance.now(),
    shape: "circle" | "spark" | "diamond" = "circle"
  ) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.38;
      const spd = 55 + Math.random() * 130;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        r: 3 + Math.random() * 3.8,
        color,
        bornMs: nowMs,
        lifeMs: 480 + Math.random() * 320,
        gravity: shape === "spark" ? 90 : 175,
        shape,
      });
    }
  }

  spawnConfetti(w: number, nowMs = performance.now()) {
    const colors = ["#fde047", "#f59e0b", "#38bdf8", "#a855f7", "#4ade80", "#f87171"];
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: Math.random() * w,
        y: -10,
        vx: (Math.random() - 0.5) * 60,
        vy: 55 + Math.random() * 75,
        r: 4 + Math.random() * 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        bornMs: nowMs,
        lifeMs: 2200 + Math.random() * 900,
        gravity: 22,
        shape: "diamond",
      });
    }
  }

  spawnCoinStream(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    count: number,
    nowMs = performance.now()
  ) {
    const n = Math.min(6, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      this.flyers.push({
        kind: "coin",
        fromX: fromX + (Math.random() - 0.5) * 26,
        fromY: fromY + (Math.random() - 0.5) * 18,
        toX,
        toY,
        w: 20,
        h: 20,
        arcHeight: 44 + i * 10,
        spinRad: (Math.random() - 0.5) * 1.4,
        bornMs: nowMs + i * 55,
        durationMs: 520,
      });
    }
  }

  spawnFlyer(flyer: SwdFlyingSprite) {
    this.flyers.push(flyer);
  }

  spawnCallout(
    x: number,
    y: number,
    text: string,
    color: string,
    nowMs = performance.now(),
    fontSize = 15
  ) {
    this.callouts.push({
      x,
      y,
      text,
      color,
      bornMs: nowMs,
      lifeMs: 1750,
      fontSize,
    });
  }

  draw(ctx: CanvasRenderingContext2D, nowMs: number, canvasW: number, bannerY = 12) {
    // 1. Expanding cel-shaded shockwaves
    const aliveSw: SwdShockwave[] = [];
    for (const sw of this.shockwaves) {
      const age = nowMs - sw.bornMs;
      if (age < 0) {
        aliveSw.push(sw);
        continue;
      }
      if (age >= sw.lifeMs) continue;
      aliveSw.push(sw);
      const t = easeOutCubic(age / sw.lifeMs);
      const r = 8 + (sw.maxR - 8) * t;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.2, sw.lineWidth * (1 - t * 0.6));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    this.shockwaves = aliveSw;

    // 2. Flying cards, Divinities, Progress Tokens, Coins, & Myth Orbs
    const aliveFlyers: SwdFlyingSprite[] = [];
    for (const f of this.flyers) {
      const age = nowMs - f.bornMs;
      if (age < 0) {
        aliveFlyers.push(f);
        continue;
      }
      const hold = f.holdCenterMs ?? 0;
      const totalDur = f.durationMs + hold;
      if (age >= totalDur) continue;
      aliveFlyers.push(f);

      let px = f.fromX;
      let py = f.fromY;
      let scale = 1;
      let rot = 0;
      let alpha = 1;

      if (hold > 0) {
        // Phase A (0..30%): fly to mid-center showcase; Phase B (hold): hover heroically; Phase C: zip to target
        const leg1 = f.durationMs * 0.42;
        const midX = (f.fromX + f.toX) * 0.5;
        const midY = Math.min(f.fromY, f.toY) + 40;
        if (age < leg1) {
          const t = easeOutBack(age / leg1);
          px = f.fromX + (midX - f.fromX) * t;
          py = f.fromY + (midY - f.fromY) * t;
          scale = 1 + 0.42 * t;
        } else if (age < leg1 + hold) {
          const bob = Math.sin((age - leg1) * 0.012) * 3;
          px = midX;
          py = midY + bob;
          scale = 1.42;
        } else {
          const t = easeInOutQuad((age - leg1 - hold) / (f.durationMs * 0.58));
          px = midX + (f.toX - midX) * t;
          py = midY + (f.toY - midY) * t - Math.sin(t * Math.PI) * 35;
          scale = 1.42 * (1 - t * 0.58);
          alpha = 1 - Math.max(0, (t - 0.72) / 0.28);
        }
      } else {
        const rawT = age / f.durationMs;
        const t = easeInOutQuad(rawT);
        px = f.fromX + (f.toX - f.fromX) * t;
        py =
          f.fromY +
          (f.toY - f.fromY) * t -
          Math.sin(t * Math.PI) * f.arcHeight;
        scale = 1 + Math.sin(t * Math.PI) * 0.16 - t * 0.25;
        rot = Math.sin(t * Math.PI) * f.spinRad;
        if (f.fadeEnd) {
          alpha = 1 - Math.max(0, (rawT - 0.65) / 0.35);
        }
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      const hw = f.w / 2;
      const hh = f.h / 2;

      if (f.kind === "card" && f.cardId) {
        const atlas = getSwdAtlasImage("buildings");
        const rect = getBuildingCardRect(f.cardId);
        // Drop shadow
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        roundRectPath(ctx, -hw + 4, -hh + 6, f.w, f.h, 8);
        ctx.fill();
        roundRectPath(ctx, -hw, -hh, f.w, f.h, 8);
        ctx.save();
        ctx.clip();
        if (atlas && rect) {
          ctx.drawImage(atlas, rect.sx, rect.sy, rect.sw, rect.sh, -hw, -hh, f.w, f.h);
        } else {
          ctx.fillStyle = "#f5be3b";
          ctx.fillRect(-hw, -hh, f.w, f.h);
        }
        ctx.restore();
        roundRectPath(ctx, -hw, -hh, f.w, f.h, 8);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (f.kind === "divinity" && f.divinityId) {
        const atlas = getSwdAtlasImage("pantheon");
        const rect = getDivinityRect(f.divinityId);
        // Radiant cel-shaded aura behind showcased Divinity
        const grad = ctx.createRadialGradient(0, 0, hw * 0.4, 0, 0, hw * 1.9);
        grad.addColorStop(0, "rgba(192, 132, 252, 0.55)");
        grad.addColorStop(1, "rgba(192, 132, 252, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, hw * 1.9, 0, Math.PI * 2);
        ctx.fill();

        roundRectPath(ctx, -hw, -hh, f.w, f.h, 8);
        ctx.save();
        ctx.clip();
        if (atlas) {
          ctx.drawImage(atlas, rect.sx, rect.sy, rect.sw, rect.sh, -hw, -hh, f.w, f.h);
        }
        ctx.restore();
        roundRectPath(ctx, -hw, -hh, f.w, f.h, 8);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.8;
        ctx.stroke();
      } else if (f.kind === "token" && f.tokenId) {
        const atlas = getSwdAtlasImage("tokens");
        const rect = getProgressTokenRect(f.tokenId);
        if (atlas) {
          ctx.drawImage(atlas, rect.sx, rect.sy, rect.sw, rect.sh, -hw, -hh, f.w, f.h);
        }
      } else if (f.kind === "wonder" && f.wonderId) {
        const atlas = getSwdAtlasImage("wonders");
        const rect = getWonderRect(f.wonderId);
        roundRectPath(ctx, -hw, -hh, f.w, f.h, 8);
        ctx.save();
        ctx.clip();
        if (atlas && rect) {
          ctx.drawImage(atlas, rect.sx, rect.sy, rect.sw, rect.sh, -hw, -hh, f.w, f.h);
        }
        ctx.restore();
        roundRectPath(ctx, -hw, -hh, f.w, f.h, 8);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else if (f.kind === "coin") {
        const sprites = getSwdAtlasImage("sprites");
        if (sprites) {
          const sr = SWD_SPRITE_RECTS.coinGold;
          ctx.drawImage(sprites, sr.sx, sr.sy, sr.sw, sr.sh, -hw, -hh, f.w, f.h);
        } else {
          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.arc(0, 0, hw, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (f.kind === "myth_orb") {
        ctx.fillStyle = f.orbColor ?? "#a855f7";
        ctx.beginPath();
        ctx.arc(0, 0, hw, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.stroke();
        if (f.orbLabel) {
          ctx.fillStyle = "#ffffff";
          ctx.font = "900 9px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(f.orbLabel, 0, 0.5);
        }
      }

      ctx.restore();
    }
    this.flyers = aliveFlyers;

    // 3. Cel-shaded particles
    const aliveP: SwdParticle[] = [];
    for (const p of this.particles) {
      const age = nowMs - p.bornMs;
      if (age < 0) {
        aliveP.push(p);
        continue;
      }
      if (age >= p.lifeMs) continue;
      aliveP.push(p);
      const t = age / p.lifeMs;
      const dt = age / 1000;
      const px = p.x + p.vx * dt;
      const py = p.y + p.vy * dt + p.gravity * dt * dt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.fillStyle = p.color;
      if (p.shape === "diamond") {
        ctx.translate(px, py);
        ctx.rotate(age * 0.008);
        const s = p.r * (1 - t * 0.3);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.75, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.75, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = CEL_INK;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else if (p.shape === "spark") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.r * 0.65 * (1 - t));
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - p.vx * 0.045, py - p.vy * 0.045);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1, p.r * (1 - t * 0.4)), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = CEL_INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }
    this.particles = aliveP;

    // 4. Floating callout popups
    const aliveC: SwdCallout[] = [];
    for (const c of this.callouts) {
      const age = nowMs - c.bornMs;
      if (age >= c.lifeMs) continue;
      aliveC.push(c);
      const t = age / c.lifeMs;
      const py = c.y - easeOutCubic(t) * 52;
      const alpha = t < 0.14 ? t / 0.14 : t > 0.72 ? (1 - t) / 0.28 : 1;
      const pop = t < 0.16 ? 0.75 + 0.35 * easeOutBack(t / 0.16) : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(c.x, py);
      ctx.scale(pop, pop);
      ctx.font = `900 ${c.fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = CEL_INK;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }
    this.callouts = aliveC;

    // 5. Sleek Top-Center Floating Action Banner Toast
    if (this.banner) {
      const age = nowMs - this.banner.bornMs;
      if (age >= this.banner.lifeMs) {
        this.banner = null;
      } else {
        const t = age / this.banner.lifeMs;
        const slideIn = Math.min(1, age / 240);
        const fadeOut = t > 0.8 ? (1 - t) / 0.2 : 1;
        const alpha = Math.max(0, Math.min(1, slideIn * fadeOut));
        const yOff = (1 - easeOutCubic(slideIn)) * -18;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "800 11.5px system-ui, -apple-system, sans-serif";
        const textW = ctx.measureText(this.banner.text).width;
        const bw = Math.min(canvasW - 40, textW + 28);
        const bh = 26;
        const bx = (canvasW - bw) / 2;
        const by = bannerY + yOff;

        roundRectPath(ctx, bx, by, bw, bh, 13);
        ctx.fillStyle = "rgba(15, 20, 34, 0.92)";
        ctx.fill();
        ctx.strokeStyle = this.banner.accent;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#fef9c3";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const display =
          this.banner.text.length > 68
            ? `${this.banner.text.slice(0, 67)}…`
            : this.banner.text;
        ctx.fillText(display, canvasW / 2, by + bh / 2 + 0.5);
        ctx.restore();
      }
    }
  }
}

/**
 * Fires synced SakugaFX anime-comic overlay beats (max 1 manga word per hit)
 * timed cleanly to 7 Wonders Duel canvas state transitions.
 */
export function fireSwdSakugaAnim(
  anim: SwdLastAnim,
  canvasEl: HTMLCanvasElement | null,
  targetLocal: { x: number; y: number }
) {
  const fx = getSakugaFX();
  if (!fx || fx.calm || !canvasEl) return;

  const rect = canvasEl.getBoundingClientRect();
  const px = rect.left + window.scrollX + targetLocal.x;
  const py = rect.top + window.scrollY + targetLocal.y;
  const sfxY = py - window.scrollY < 96 ? py + 48 : py - 54;

  switch (anim.action) {
    case "victory":
      fx.burst(px, py, { r: 86, spikes: 14, life: 0.55 });
      fx.shards(px, py, { n: 10, speed: 190, size: 6, life: 0.85 });
      fx.sfx("don", px, sfxY, { size: 112, col: "#fde047", edge: "#14121c", life: 1.25 });
      break;
    case "build_wonder":
      fx.burst(px, py, { r: 64, spikes: 12, life: 0.45 });
      fx.kira(px - 32, py - 24, { r: 9, life: 0.6, col: "#fde047" });
      fx.sfx("don", px, sfxY, { size: 96, col: "#f5be3b", edge: "#14121c", life: 1.05 });
      break;
    case "activate_divinity":
      fx.donut(px, py, { r: 46, vx: 0, vy: -8, life: 0.72, tilt: 0.3 });
      fx.kira(px + 34, py - 28, { r: 10, life: 0.65, col: "#c084fc" });
      fx.sfx("gogo", px, sfxY, { size: 96, col: "#e879f9", edge: "#14121c", life: 1.1 });
      break;
    case "destroy_card":
      fx.slash(px, py, { len: 128, ang: -0.45, thick: 13, life: 0.45, col: "#f87171" });
      fx.shards(px, py, { n: 7, speed: 165, size: 5, life: 0.68 });
      fx.sfx("zuza", px, sfxY, { size: 88, col: "#fca5a5", edge: "#14121c", life: 0.95 });
      break;
    case "age_change":
      fx.ring(px, py, { rx: 68, ry: 44, life: 0.58, w: 3.5 });
      fx.kira(px, py - 28, { r: 9, life: 0.6, col: "#93c5fd" });
      fx.sfx("shu", px, sfxY, { size: 86, col: "#93c5fd", edge: "#14121c", life: 0.95 });
      break;
    case "pick_progress":
      fx.ring(px, py, { rx: 38, ry: 38, life: 0.48, w: 3 });
      fx.kira(px + 18, py - 18, { r: 8, life: 0.55, col: "#4ade80" });
      break;
    case "build_card":
      if ((anim.shieldsDelta ?? 0) > 0) {
        fx.slash(px, py, { len: 96, ang: -0.4, thick: 10, life: 0.38, col: "#ef4444" });
      } else {
        fx.kira(px + 18, py - 18, { r: 7, life: 0.45, col: "#fde047" });
      }
      fx.ticks(px, py - 18, { dir: -Math.PI / 2, n: 4, r: 16, len: 9, fan: 0.5, life: 0.42 });
      break;
    case "discard_card":
      fx.kira(px, py - 10, { r: 6.5, life: 0.42, col: "#f5be3b" });
      break;
  }
}
