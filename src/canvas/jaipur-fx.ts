import type {
  JaipurBonusTier,
  JaipurCardType,
  JaipurGoodType,
} from "@/cartridges/jaipur";
import {
  drawJaipurBonusToken,
  drawJaipurCard,
  drawJaipurCardBack,
  drawJaipurGoodsToken,
  drawRoundedRectPath,
} from "./jaipur-art";

export type JaipurSfxKind =
  | "take_single"
  | "take_camels"
  | "exchange"
  | "sell"
  | "bonus"
  | "round_win"
  | "match_win";

let audioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  offsetSec: number,
  durSec: number,
  wave: OscillatorType,
  peakGain: number,
  slideToFreq?: number
) {
  const t0 = ctx.currentTime + offsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideToFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(slideToFreq, t0 + durSec);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peakGain, t0 + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + durSec + 0.02);
}

/** Synthesizes warm royal Jaipur bazaar card, camel drum, rupee coin & fanfare SFX via WebAudio. */
export function playJaipurSfx(
  kind: JaipurSfxKind,
  enabled: boolean,
  intensity = 1
): void {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  try {
    switch (kind) {
      case "take_single": {
        playTone(ctx, 320, 0, 0.12, "triangle", 0.055, 520);
        playTone(ctx, 640, 0.07, 0.16, "sine", 0.045);
        break;
      }
      case "take_camels": {
        const beats = Math.min(5, Math.max(1, intensity));
        for (let i = 0; i < beats; i++) {
          playTone(ctx, 210 + i * 38, i * 0.11, 0.16, "triangle", 0.075, 165 + i * 28);
        }
        break;
      }
      case "exchange": {
        playTone(ctx, 360, 0, 0.13, "triangle", 0.05, 520);
        playTone(ctx, 520, 0.16, 0.13, "triangle", 0.05, 340);
        playTone(ctx, 680, 0.34, 0.18, "sine", 0.045);
        break;
      }
      case "sell": {
        const coins = Math.min(6, Math.max(1, intensity));
        const scale = [784, 880, 987.77, 1174.66, 1318.51, 1567.98];
        for (let i = 0; i < coins; i++) {
          playTone(ctx, scale[i % scale.length], 0.28 + i * 0.1, 0.26, "sine", 0.06);
          playTone(ctx, scale[i % scale.length] * 2, 0.29 + i * 0.1, 0.15, "triangle", 0.025);
        }
        break;
      }
      case "bonus": {
        const chime = [659.25, 830.61, 987.77, 1318.51];
        chime.forEach((f, idx) =>
          playTone(ctx, f, 0.56 + idx * 0.08, 0.42, "triangle", 0.06)
        );
        break;
      }
      case "round_win": {
        const chord = [440, 554.37, 659.25, 880];
        chord.forEach((f, idx) =>
          playTone(ctx, f, idx * 0.075, 0.52, "triangle", 0.065)
        );
        break;
      }
      case "match_win": {
        const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        fanfare.forEach((f, idx) =>
          playTone(ctx, f, idx * 0.085, 0.65, "triangle", 0.075)
        );
        break;
      }
    }
  } catch {
    // ignore WebAudio restrictions
  }
}

export interface FlyingCardFx {
  cardType: JaipurCardType | "back";
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  w: number;
  h: number;
  arcHeight: number;
  rotationEnd: number;
  elapsed: number;
  duration: number;
  delay: number;
  /** Card ID in viewer's hand kept hidden until this flying card lands. */
  revealHandCardId?: string;
  /** Destination zone for pre-arrival visual count staging. */
  destZone?: "me_hand" | "opp_hand" | "me_camels" | "opp_camels" | "market" | "discard";
  /** Source zone so origin counts stay intact while delay > 0. */
  sourceZone?: "deck" | "me_hand" | "opp_hand" | "me_camels" | "opp_camels" | "market";
  /** Render the card stationary at (fromX, fromY) while waiting for delay > 0. */
  showWhileDelayed?: boolean;
}

export interface MarketFlipFx {
  marketIndex: number;
  elapsed: number;
  duration: number;
  delay: number;
  /** "flip" does a back-to-front 3D card flip; "settle" gently pops a face-up exchanged card into place. */
  mode?: "flip" | "settle";
}

export interface FlyingGoodsTokenFx {
  good: JaipurGoodType;
  value: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  radius: number;
  elapsed: number;
  duration: number;
  delay: number;
  /** Receiving seat so displayed goodsPoints only increments as each token arrives. */
  destSeatNo?: number;
  /** Keep token visibly seated at (fromX, fromY) on its pile while delay > 0. */
  showWhileDelayed?: boolean;
}

export interface FlyingBonusTokenFx {
  tier: JaipurBonusTier;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  radius: number;
  elapsed: number;
  duration: number;
  delay: number;
  /** Receiving seat so displayed bonusTokens only updates once landed. */
  destSeatNo?: number;
}

export interface FloatingCalloutFx {
  x: number;
  y: number;
  text: string;
  color: string;
  elapsed: number;
  duration: number;
  delay?: number;
}

export interface ShockwaveFx {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  elapsed: number;
  duration: number;
  delay?: number;
}

export interface SparkleParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  elapsed: number;
  duration: number;
  gravity: number;
}

export interface BannerToastFx {
  text: string;
  accentColor: string;
  elapsed: number;
  duration: number;
}

export interface JaipurFxEngine {
  flyingCards: FlyingCardFx[];
  marketFlips: Map<number, MarketFlipFx>;
  flyingGoodsTokens: FlyingGoodsTokenFx[];
  flyingBonusTokens: FlyingBonusTokenFx[];
  callouts: FloatingCalloutFx[];
  shockwaves: ShockwaveFx[];
  sparkles: SparkleParticleFx[];
  bannerToast: BannerToastFx | null;
  prevDiscard: {
    topType: JaipurCardType | null;
    count: number;
    initialPending: number;
  } | null;
  shakeElapsed: number;
  shakeDuration: number;
  shakeMagnitude: number;
}

export function createJaipurFxEngine(): JaipurFxEngine {
  return {
    flyingCards: [],
    marketFlips: new Map(),
    flyingGoodsTokens: [],
    flyingBonusTokens: [],
    callouts: [],
    shockwaves: [],
    sparkles: [],
    bannerToast: null,
    prevDiscard: null,
    shakeElapsed: 0,
    shakeDuration: 0,
    shakeMagnitude: 0,
  };
}

/** Flushes active flights from an earlier turn so rapid consecutive actions never collide. */
export function clearTransientFlightFx(fx: JaipurFxEngine): void {
  fx.flyingCards.length = 0;
  fx.marketFlips.clear();
  fx.flyingGoodsTokens.length = 0;
  fx.flyingBonusTokens.length = 0;
  fx.prevDiscard = null;
}

export function spawnJaipurSparkles(
  fx: JaipurFxEngine,
  x: number,
  y: number,
  color: string,
  count = 16
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const speed = 42 + Math.random() * 90;
    fx.sparkles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 22,
      color,
      size: 2.4 + Math.random() * 2.6,
      elapsed: 0,
      duration: 0.78 + Math.random() * 0.48,
      gravity: 120,
    });
  }
}

export function spawnJaipurConfetti(fx: JaipurFxEngine, w: number, count = 64) {
  const palette = ["#FDE047", "#F59E0B", "#EF4444", "#A855F7", "#10B981", "#38BDF8"];
  for (let i = 0; i < count; i++) {
    fx.sparkles.push({
      x: Math.random() * w,
      y: -12 - Math.random() * 90,
      vx: (Math.random() - 0.5) * 65,
      vy: 68 + Math.random() * 88,
      color: palette[i % palette.length],
      size: 3.2 + Math.random() * 3.4,
      elapsed: 0,
      duration: 2.8 + Math.random() * 1.8,
      gravity: 78,
    });
  }
}

export function triggerJaipurShake(
  fx: JaipurFxEngine,
  magnitude = 3.5,
  duration = 0.3
) {
  fx.shakeElapsed = 0;
  fx.shakeDuration = duration;
  fx.shakeMagnitude = magnitude;
}

export function triggerJaipurBanner(
  fx: JaipurFxEngine,
  text: string,
  accentColor = "#FACC15",
  duration = 3.8
) {
  fx.bannerToast = {
    text,
    accentColor,
    elapsed: 0,
    duration,
  };
}

export function stepJaipurFx(fx: JaipurFxEngine, dt: number): void {
  for (let i = fx.flyingCards.length - 1; i >= 0; i--) {
    const c = fx.flyingCards[i];
    if (c.delay > 0) {
      c.delay = Math.max(0, c.delay - dt);
      continue;
    }
    c.elapsed += dt;
    if (c.elapsed >= c.duration) fx.flyingCards.splice(i, 1);
  }

  if (
    fx.prevDiscard &&
    !fx.flyingCards.some((c) => c.destZone === "discard")
  ) {
    fx.prevDiscard = null;
  }

  for (const [idx, fl] of fx.marketFlips.entries()) {
    if (fl.delay > 0) {
      fl.delay = Math.max(0, fl.delay - dt);
      continue;
    }
    fl.elapsed += dt;
    if (fl.elapsed >= fl.duration) fx.marketFlips.delete(idx);
  }

  for (let i = fx.flyingGoodsTokens.length - 1; i >= 0; i--) {
    const tok = fx.flyingGoodsTokens[i];
    if (tok.delay > 0) {
      tok.delay = Math.max(0, tok.delay - dt);
      continue;
    }
    tok.elapsed += dt;
    if (tok.elapsed >= tok.duration) fx.flyingGoodsTokens.splice(i, 1);
  }

  for (let i = fx.flyingBonusTokens.length - 1; i >= 0; i--) {
    const b = fx.flyingBonusTokens[i];
    if (b.delay > 0) {
      b.delay = Math.max(0, b.delay - dt);
      continue;
    }
    b.elapsed += dt;
    if (b.elapsed >= b.duration) fx.flyingBonusTokens.splice(i, 1);
  }

  for (let i = fx.callouts.length - 1; i >= 0; i--) {
    const cal = fx.callouts[i];
    if (cal.delay && cal.delay > 0) {
      cal.delay = Math.max(0, cal.delay - dt);
      continue;
    }
    cal.elapsed += dt;
    cal.y -= 18 * dt;
    if (cal.elapsed >= cal.duration) fx.callouts.splice(i, 1);
  }

  for (let i = fx.shockwaves.length - 1; i >= 0; i--) {
    const sw = fx.shockwaves[i];
    if (sw.delay && sw.delay > 0) {
      sw.delay = Math.max(0, sw.delay - dt);
      continue;
    }
    sw.elapsed += dt;
    if (sw.elapsed >= sw.duration) fx.shockwaves.splice(i, 1);
  }

  for (let i = fx.sparkles.length - 1; i >= 0; i--) {
    const s = fx.sparkles[i];
    s.elapsed += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += s.gravity * dt;
    if (s.elapsed >= s.duration) fx.sparkles.splice(i, 1);
  }

  if (fx.bannerToast) {
    fx.bannerToast.elapsed += dt;
    if (fx.bannerToast.elapsed >= fx.bannerToast.duration) {
      fx.bannerToast = null;
    }
  }

  if (fx.shakeDuration > 0) {
    fx.shakeElapsed += dt;
    if (fx.shakeElapsed >= fx.shakeDuration) {
      fx.shakeDuration = 0;
      fx.shakeElapsed = 0;
      fx.shakeMagnitude = 0;
    }
  }
}

export function getJaipurShakeOffset(fx: JaipurFxEngine): { dx: number; dy: number } {
  if (fx.shakeDuration <= 0 || fx.shakeMagnitude <= 0) return { dx: 0, dy: 0 };
  const decay = Math.max(0, 1 - fx.shakeElapsed / fx.shakeDuration);
  const mag = fx.shakeMagnitude * decay;
  return {
    dx: (Math.random() - 0.5) * 2 * mag,
    dy: (Math.random() - 0.5) * 2 * mag,
  };
}

function easeOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - u, 3);
}

function easeInOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function renderJaipurForegroundFx(
  ctx: CanvasRenderingContext2D,
  fx: JaipurFxEngine,
  w: number
): void {
  // Shockwaves
  for (const sw of fx.shockwaves) {
    if (sw.delay && sw.delay > 0) continue;
    const t = easeOutCubic(sw.elapsed / sw.duration);
    const r = Math.max(4, sw.maxRadius * t);
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.72);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(1.2, 4 * (1 - t));
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Parabolic flying cards (smooth easeInOutCubic so the player easily reads every card in flight)
  for (const c of fx.flyingCards) {
    if (c.delay > 0) {
      if (!c.showWhileDelayed) continue;
      if (c.cardType === "back") {
        drawJaipurCardBack(ctx, c.fromX, c.fromY, c.w, c.h);
      } else {
        drawJaipurCard(ctx, c.cardType, c.fromX, c.fromY, c.w, c.h);
      }
      continue;
    }
    const t = easeInOutCubic(c.elapsed / c.duration);
    const x = c.fromX + (c.toX - c.fromX) * t;
    const y = c.fromY + (c.toY - c.fromY) * t - Math.sin(t * Math.PI) * c.arcHeight;
    const rot = c.rotationEnd * Math.sin(t * Math.PI);
    const scale = 1 + Math.sin(t * Math.PI) * 0.11;

    ctx.save();
    ctx.translate(x + c.w / 2, y + c.h / 2);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    if (c.cardType === "back") {
      drawJaipurCardBack(ctx, -c.w / 2, -c.h / 2, c.w, c.h);
    } else {
      drawJaipurCard(ctx, c.cardType, -c.w / 2, -c.h / 2, c.w, c.h);
    }
    ctx.restore();
  }

  // Flying Rupee Goods Tokens
  for (const tok of fx.flyingGoodsTokens) {
    if (tok.delay > 0) {
      if (!tok.showWhileDelayed) continue;
      drawJaipurGoodsToken(ctx, tok.good, tok.value, tok.fromX, tok.fromY, tok.radius, false);
      continue;
    }
    const t = easeInOutCubic(tok.elapsed / tok.duration);
    const x = tok.fromX + (tok.toX - tok.fromX) * t;
    const y = tok.fromY + (tok.toY - tok.fromY) * t - Math.sin(t * Math.PI) * 48;
    const scale = 1 + Math.sin(t * Math.PI) * 0.22;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawJaipurGoodsToken(ctx, tok.good, tok.value, 0, 0, tok.radius, true);
    ctx.restore();
  }

  // Flying Bonus Tokens (3★ / 4★ / 5★)
  for (const b of fx.flyingBonusTokens) {
    if (b.delay > 0) continue;
    const t = easeInOutCubic(b.elapsed / b.duration);
    const x = b.fromX + (b.toX - b.fromX) * t;
    const y = b.fromY + (b.toY - b.fromY) * t - Math.sin(t * Math.PI) * 58;
    const scale = 1 + Math.sin(t * Math.PI) * 0.26;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawJaipurBonusToken(ctx, b.tier, 0, 0, b.radius, null);
    ctx.restore();
  }

  // Sparkles & Confetti
  ctx.save();
  for (const s of fx.sparkles) {
    const alpha = Math.max(0, 1 - s.elapsed / s.duration);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Floating Golden Rupee Callouts
  ctx.save();
  for (const cal of fx.callouts) {
    if (cal.delay && cal.delay > 0) continue;
    const fadeIn = Math.min(1, cal.elapsed / 0.18);
    const fadeOut = Math.max(0, 1 - Math.pow(cal.elapsed / cal.duration, 2.2));
    ctx.globalAlpha = Math.min(fadeIn, fadeOut);
    ctx.font = "900 17px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = "rgba(18, 8, 9, 0.92)";
    ctx.strokeText(cal.text, cal.x, cal.y);
    ctx.fillStyle = cal.color;
    ctx.fillText(cal.text, cal.x, cal.y);
  }
  ctx.restore();

  // Top-center Action Banner Toast
  if (fx.bannerToast) {
    const bt = fx.bannerToast;
    const fadeIn = Math.min(1, bt.elapsed / 0.28);
    const fadeOut = Math.min(1, (bt.duration - bt.elapsed) / 0.5);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "800 12.5px ui-sans-serif, system-ui, sans-serif";
    const textW = ctx.measureText(bt.text).width;
    const boxW = Math.min(w - 32, textW + 36);
    const boxH = 32;
    const bx = (w - boxW) * 0.5;
    const by = 12 + (1 - fadeIn) * -10;
    drawRoundedRectPath(ctx, bx, by, boxW, boxH, 16);
    ctx.fillStyle = "rgba(28, 10, 12, 0.92)";
    ctx.fill();
    ctx.strokeStyle = bt.accentColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#FEF3C7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bt.text, w * 0.5, by + boxH * 0.5 + 0.5, boxW - 20);
    ctx.restore();
  }
}
