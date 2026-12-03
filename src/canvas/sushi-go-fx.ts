import type { SushiCardType } from "@/cartridges/sushi-go";
import { drawSushiCard, drawSushiCardBack } from "./sushi-go-art";

export interface SushiAnchor {
  x: number;
  y: number;
}

interface FlyingSushiCard {
  kind: "reveal" | "pass";
  cardType?: SushiCardType;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startMs: number;
  durationMs: number;
  w: number;
  h: number;
  wasabiGlow?: boolean;
}

interface FloatingBanner {
  text: string;
  color: string;
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

class SushiAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playPick(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.08);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playReveal(hasSpecial: boolean): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Japanese pentatonic wooden clapper + chime!
    const notes = hasSpecial ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      const st = t + i * 0.055;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.09, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  playRoundComplete(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [523.25, 587.33, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const st = t + i * 0.08;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.11, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.37);
    });
  }
}

export const sushiAudio = new SushiAudio();

export class SushiFxEngine {
  private flights: FlyingSushiCard[] = [];
  private banners: FloatingBanner[] = [];
  private particles: SparkleParticle[] = [];

  spawnRevealBurst(
    from: SushiAnchor,
    to: SushiAnchor,
    cardTypes: SushiCardType[],
    usedChopsticks: boolean,
    wasabiTriggered: boolean,
    nowMs: number
  ): void {
    cardTypes.forEach((cardType, idx) => {
      this.flights.push({
        kind: "reveal",
        cardType,
        fromX: from.x + (idx - (cardTypes.length - 1) / 2) * 24,
        fromY: from.y,
        toX: to.x + (idx - (cardTypes.length - 1) / 2) * 28,
        toY: to.y,
        startMs: nowMs + idx * 80,
        durationMs: 420,
        w: 56,
        h: 76,
        wasabiGlow: wasabiTriggered,
      });
    });

    if (usedChopsticks) {
      this.banners.push({
        text: "🥢 SUSHI GO! ×2",
        color: "#38bdf8",
        x: to.x,
        y: to.y - 16,
        startMs: nowMs,
        durationMs: 1250,
      });
    }
    if (wasabiTriggered) {
      this.banners.push({
        text: "🔥 WASABI ×3!",
        color: "#a3e635",
        x: to.x,
        y: to.y - 36,
        startMs: nowMs + 80,
        durationMs: 1300,
      });
    }

    const burstColor = wasabiTriggered
      ? "#a3e635"
      : usedChopsticks
        ? "#38bdf8"
        : "#fbbf24";
    for (let i = 0; i < (wasabiTriggered || usedChopsticks ? 16 : 8); i++) {
      const ang = (Math.PI * 2 * i) / (wasabiTriggered || usedChopsticks ? 16 : 8);
      const spd = 1.4 + Math.random() * 2.4;
      this.particles.push({
        x: to.x,
        y: to.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        color: i % 2 === 0 ? burstColor : "#fffbeb",
        size: 3 + Math.random() * 2.5,
        life: 0,
        maxLife: 34 + Math.random() * 14,
      });
    }
  }

  spawnConveyorPass(
    anchors: SushiAnchor[],
    nowMs: number
  ): void {
    const n = anchors.length;
    if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const from = anchors[i];
      const to = anchors[(i + 1) % n];
      this.flights.push({
        kind: "pass",
        fromX: from.x,
        fromY: from.y,
        toX: to.x,
        toY: to.y,
        startMs: nowMs + 280,
        durationMs: 440,
        w: 44,
        h: 60,
      });
    }
  }

  render(ctx: CanvasRenderingContext2D, nowMs: number): void {
    // 1. Flying cards
    this.flights = this.flights.filter((f) => nowMs <= f.startMs + f.durationMs + 40);
    for (const f of this.flights) {
      if (nowMs < f.startMs) continue;
      const rawT = Math.min(1, Math.max(0, (nowMs - f.startMs) / f.durationMs));
      const t = 1 - Math.pow(1 - rawT, 3); // easeOutCubic
      const arcY = Math.sin(rawT * Math.PI) * -32;
      const x = f.fromX + (f.toX - f.fromX) * t - f.w / 2;
      const y = f.fromY + (f.toY - f.fromY) * t + arcY - f.h / 2;

      ctx.save();
      ctx.globalAlpha = rawT > 0.88 ? (1 - rawT) / 0.12 : 1;
      if (f.kind === "reveal" && f.cardType) {
        drawSushiCard(ctx, f.cardType, x, y, f.w, f.h, {
          compact: true,
          wasabiBoosted: f.wasabiGlow,
        });
      } else {
        drawSushiCardBack(ctx, x, y, f.w, f.h);
      }
      ctx.restore();
    }

    // 2. Sparkles
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.06;
      p.life += 1;
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Floating banners
    this.banners = this.banners.filter((b) => nowMs <= b.startMs + b.durationMs);
    for (const b of this.banners) {
      if (nowMs < b.startMs) continue;
      const t = (nowMs - b.startMs) / b.durationMs;
      const y = b.y - t * 34;
      const alpha = t < 0.18 ? t / 0.18 : t > 0.72 ? (1 - t) / 0.28 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font = '900 15px "Nunito", "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#2d160c";
      ctx.strokeText(b.text, b.x, y);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, b.x, y);
      ctx.restore();
    }
  }
}
