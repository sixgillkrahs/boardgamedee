import {
  drawDixitCard,
  drawDixitCardBack,
  drawVoteChip,
  roundedRectPath,
} from "./dixit-art";

export type DixitSfxType =
  | "clue"
  | "card_slide"
  | "card_flip"
  | "vote"
  | "reveal"
  | "rabbit_hop"
  | "win";

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Synthesizes gentle fairytale celesta/harp & wooden board game SFX via WebAudio.
 */
export function playDixitSfx(type: DixitSfxType, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  try {
    switch (type) {
      case "clue": {
        // Dreamy harp arpeggio C5-E5-G5-B5-D6
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
        notes.forEach((f, idx) =>
          playTone(ctx, f, idx * 0.065, 0.42, "triangle", 0.065)
        );
        break;
      }
      case "card_slide": {
        playTone(ctx, 290, 0, 0.09, "sine", 0.05);
        playTone(ctx, 410, 0.03, 0.08, "triangle", 0.04);
        break;
      }
      case "card_flip": {
        playTone(ctx, 587.33, 0, 0.14, "triangle", 0.06);
        playTone(ctx, 880, 0.045, 0.18, "sine", 0.05);
        break;
      }
      case "vote": {
        // Warm wooden token tap
        playTone(ctx, 360, 0, 0.07, "triangle", 0.085);
        playTone(ctx, 540, 0.025, 0.09, "sine", 0.05);
        break;
      }
      case "reveal": {
        // Enchanted swell chord
        const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
        chord.forEach((f, idx) =>
          playTone(ctx, f, idx * 0.05, 0.58, "sine", 0.055)
        );
        break;
      }
      case "rabbit_hop": {
        playTone(ctx, 460, 0, 0.075, "sine", 0.065);
        playTone(ctx, 640, 0.055, 0.09, "triangle", 0.055);
        break;
      }
      case "win": {
        const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        fanfare.forEach((f, idx) =>
          playTone(ctx, f, idx * 0.085, 0.65, "triangle", 0.07)
        );
        break;
      }
    }
  } catch {
    // ignore WebAudio restrictions
  }
}

export interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  radius: number;
}

export interface FlyingCardFx {
  cardId: string | null; // null => card back
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  w: number;
  h: number;
  elapsed: number;
  duration: number;
  delay: number;
}

export interface CardFlipFx {
  slotNo: number;
  elapsed: number;
  duration: number;
  delay: number;
}

export interface FlyingVoteChipFx {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  colorHex: string;
  lightHex: string;
  label: string;
  elapsed: number;
  duration: number;
  delay: number;
}

export interface RabbitHopAnim {
  seatNo: number;
  fromStep: number;
  toStep: number;
  currentStep: number;
  hopProgress: number; // 0..1 within current 1-step hop
  stepDuration: number;
  delay: number;
}

export interface FloatingScoreText {
  x: number;
  y: number;
  text: string;
  color: string;
  elapsed: number;
  duration: number;
}

export interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  elapsed: number;
  duration: number;
}

export interface BannerToastFx {
  text: string;
  accentColor: string;
  elapsed: number;
  duration: number;
}

export interface DixitFxEngine {
  fireflies: Firefly[];
  flyingCards: FlyingCardFx[];
  cardFlips: Map<number, CardFlipFx>;
  flyingVotes: FlyingVoteChipFx[];
  rabbitHops: Map<number, RabbitHopAnim>;
  floatingTexts: FloatingScoreText[];
  sparkles: SparkleParticle[];
  bannerToast: BannerToastFx | null;
}

export function createDixitFxEngine(w = 960, h = 600): DixitFxEngine {
  const fireflies: Firefly[] = [];
  for (let i = 0; i < 22; i++) {
    fireflies.push({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 10,
      phase: Math.random() * Math.PI * 2,
      radius: 1.4 + Math.random() * 1.9,
    });
  }
  return {
    fireflies,
    flyingCards: [],
    cardFlips: new Map(),
    flyingVotes: [],
    rabbitHops: new Map(),
    floatingTexts: [],
    sparkles: [],
    bannerToast: null,
  };
}

export function spawnSparkleBurst(
  fx: DixitFxEngine,
  x: number,
  y: number,
  color: string,
  count = 18
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = 42 + Math.random() * 95;
    fx.sparkles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      color,
      size: 2 + Math.random() * 2.8,
      elapsed: 0,
      duration: 0.55 + Math.random() * 0.45,
    });
  }
}

export function spawnConfettiShower(
  fx: DixitFxEngine,
  w: number,
  count = 52
) {
  const colors = ["#fde047", "#f43f5e", "#38bdf8", "#a855f7", "#34d399", "#fb923c"];
  for (let i = 0; i < count; i++) {
    fx.sparkles.push({
      x: Math.random() * w,
      y: -10 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 65,
      vy: 75 + Math.random() * 95,
      color: colors[i % colors.length],
      size: 3 + Math.random() * 3.5,
      elapsed: 0,
      duration: 2.2 + Math.random() * 1.4,
    });
  }
}

export function triggerBannerToast(
  fx: DixitFxEngine,
  text: string,
  accentColor = "#fbbf24",
  duration = 2.6
) {
  fx.bannerToast = {
    text,
    accentColor,
    elapsed: 0,
    duration,
  };
}

export function stepDixitFx(
  fx: DixitFxEngine,
  dt: number,
  w: number,
  h: number,
  soundEnabled: boolean
) {
  // Drift twilight fireflies
  for (const f of fx.fireflies) {
    f.phase += dt * 2.1;
    f.x += (f.vx + Math.sin(f.phase) * 6) * dt;
    f.y += (f.vy + Math.cos(f.phase * 0.8) * 5) * dt;
    if (f.x < -10) f.x = w + 10;
    if (f.x > w + 10) f.x = -10;
    if (f.y < -10) f.y = h + 10;
    if (f.y > h + 10) f.y = -10;
  }

  // Flying cards
  for (let i = fx.flyingCards.length - 1; i >= 0; i--) {
    const c = fx.flyingCards[i];
    if (c.delay > 0) {
      c.delay = Math.max(0, c.delay - dt);
      continue;
    }
    c.elapsed += dt;
    if (c.elapsed >= c.duration) {
      fx.flyingCards.splice(i, 1);
    }
  }

  // 3D card flip reveals
  for (const [slotNo, flip] of fx.cardFlips.entries()) {
    if (flip.delay > 0) {
      flip.delay = Math.max(0, flip.delay - dt);
      continue;
    }
    flip.elapsed += dt;
    if (flip.elapsed >= flip.duration) {
      fx.cardFlips.delete(slotNo);
    }
  }

  // Flying vote chips
  for (let i = fx.flyingVotes.length - 1; i >= 0; i--) {
    const v = fx.flyingVotes[i];
    if (v.delay > 0) {
      v.delay = Math.max(0, v.delay - dt);
      continue;
    }
    v.elapsed += dt;
    if (v.elapsed >= v.duration) {
      fx.flyingVotes.splice(i, 1);
    }
  }

  // Rabbit stone-by-stone hops
  for (const [seatNo, hop] of fx.rabbitHops.entries()) {
    if (hop.delay > 0) {
      hop.delay = Math.max(0, hop.delay - dt);
      continue;
    }
    hop.hopProgress += dt / hop.stepDuration;
    if (hop.hopProgress >= 1) {
      hop.hopProgress -= 1;
      hop.currentStep += hop.toStep >= hop.currentStep ? 1 : -1;
      playDixitSfx("rabbit_hop", soundEnabled);
      if (hop.currentStep === hop.toStep) {
        fx.rabbitHops.delete(seatNo);
      }
    }
  }

  // Floating score popups
  for (let i = fx.floatingTexts.length - 1; i >= 0; i--) {
    const ft = fx.floatingTexts[i];
    ft.elapsed += dt;
    ft.y -= 26 * dt;
    if (ft.elapsed >= ft.duration) {
      fx.floatingTexts.splice(i, 1);
    }
  }

  // Sparkles & confetti
  for (let i = fx.sparkles.length - 1; i >= 0; i--) {
    const s = fx.sparkles[i];
    s.elapsed += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 110 * dt;
    if (s.elapsed >= s.duration) {
      fx.sparkles.splice(i, 1);
    }
  }

  // Banner toast
  if (fx.bannerToast) {
    fx.bannerToast.elapsed += dt;
    if (fx.bannerToast.elapsed >= fx.bannerToast.duration) {
      fx.bannerToast = null;
    }
  }
}

function easeOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - u, 3);
}

export function renderDixitFireflies(
  ctx: CanvasRenderingContext2D,
  fx: DixitFxEngine
) {
  ctx.save();
  for (const f of fx.fireflies) {
    const alpha = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(f.phase * 1.4));
    const g = ctx.createRadialGradient(f.x, f.y, 0.3, f.x, f.y, f.radius * 3.5);
    g.addColorStop(0, `rgba(254, 240, 138, ${alpha})`);
    g.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderDixitForegroundFx(
  ctx: CanvasRenderingContext2D,
  fx: DixitFxEngine,
  w: number
) {
  // Flying cards
  for (const c of fx.flyingCards) {
    if (c.delay > 0) continue;
    const t = easeOutCubic(c.elapsed / c.duration);
    const x = c.fromX + (c.toX - c.fromX) * t;
    const y = c.fromY + (c.toY - c.fromY) * t - Math.sin(t * Math.PI) * 34;
    if (c.cardId) {
      drawDixitCard(ctx, c.cardId, x, y, c.w, c.h);
    } else {
      drawDixitCardBack(ctx, x, y, c.w, c.h);
    }
  }

  // Flying vote chips
  for (const v of fx.flyingVotes) {
    if (v.delay > 0) continue;
    const t = easeOutCubic(v.elapsed / v.duration);
    const x = v.fromX + (v.toX - v.fromX) * t;
    const y = v.fromY + (v.toY - v.fromY) * t - Math.sin(t * Math.PI) * 42;
    drawVoteChip(ctx, x, y, 12, v.colorHex, v.lightHex, v.label);
  }

  // Sparkles & confetti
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

  // Floating score badges (+3, +2, +1)
  ctx.save();
  for (const ft of fx.floatingTexts) {
    const alpha = Math.max(0, 1 - Math.pow(ft.elapsed / ft.duration, 2));
    ctx.globalAlpha = alpha;
    ctx.font = "800 15px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();

  // Top-center banner toast
  if (fx.bannerToast) {
    const bt = fx.bannerToast;
    const fadeIn = Math.min(1, bt.elapsed / 0.22);
    const fadeOut = Math.min(1, (bt.duration - bt.elapsed) / 0.38);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "700 13px system-ui, -apple-system, sans-serif";
    const textW = ctx.measureText(bt.text).width;
    const boxW = Math.min(w - 32, textW + 38);
    const boxH = 34;
    const bx = (w - boxW) * 0.5;
    const by = 14 + (1 - fadeIn) * -10;

    roundedRectPath(ctx, bx, by, boxW, boxH, 17);
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.strokeStyle = bt.accentColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = "#fef9c3";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bt.text, w * 0.5, by + boxH * 0.5 + 0.5, boxW - 22);
    ctx.restore();
  }
}
