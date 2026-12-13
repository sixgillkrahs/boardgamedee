import { lerp } from "@/canvas/engine";
import { drawFridayFightingCard2D } from "@/canvas/friday-art";
import type { FridayFightingCard } from "@/cartridges/friday";

export type FridayFxParticleKind = "spark" | "leaf" | "ember" | "chip";

export interface FridayFxParticle {
  kind: FridayFxParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  fill: string;
  shade: string;
  ink: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
}

export interface FridayFlyingCardFx {
  card: FridayFightingCard;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startMs: number;
  durationMs: number;
  w: number;
  h: number;
  flipFromBack?: boolean;
}

export interface FridaySlashFx {
  x: number;
  y: number;
  ang: number;
  len: number;
  thick: number;
  col: string;
  startMs: number;
  durationMs: number;
}

export interface FridayFloatingPill {
  x: number;
  y: number;
  text: string;
  fill: string;
  textColor: string;
  startMs: number;
  durationMs: number;
}

/**
 * Sakuga-disciplined Canvas 2D effects engine for Friday:
 * - Two flat tones + crisp dark ink outline (no gradients or blur).
 * - Effects leave by shrinking / thinning rather than fading alpha.
 * - Honors prefers-reduced-motion cleanly.
 */
export class FridayFxEngine {
  particles: FridayFxParticle[] = [];
  flyingCards: FridayFlyingCardFx[] = [];
  slashes: FridaySlashFx[] = [];
  pills: FridayFloatingPill[] = [];
  shake = { endMs: 0, durationMs: 1, intensity: 0 };
  reducedMotion = false;

  setReducedMotion(val: boolean): void {
    this.reducedMotion = val;
    if (val) {
      this.particles = [];
      this.flyingCards = [];
      this.slashes = [];
      this.shake = { endMs: 0, durationMs: 1, intensity: 0 };
    }
  }

  triggerShake(nowMs: number, intensity: number, durationMs: number): void {
    if (this.reducedMotion) return;
    if (intensity >= this.shake.intensity || nowMs >= this.shake.endMs) {
      this.shake = {
        endMs: nowMs + durationMs,
        durationMs,
        intensity,
      };
    }
  }

  getShakeOffset(nowMs: number): { dx: number; dy: number } {
    if (this.reducedMotion || nowMs >= this.shake.endMs) {
      return { dx: 0, dy: 0 };
    }
    const rem = (this.shake.endMs - nowMs) / this.shake.durationMs;
    const mag = this.shake.intensity * rem * rem;
    return {
      dx: (Math.random() - 0.5) * 2 * mag,
      dy: (Math.random() - 0.5) * 2 * mag,
    };
  }

  spawnBurst(
    x: number,
    y: number,
    kind: FridayFxParticleKind,
    fill: string,
    shade: string,
    count = 12
  ): void {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = 70 + Math.random() * 145;
      this.particles.push({
        kind,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        gravity: kind === "leaf" ? 120 : 280,
        drag: 0.94,
        size: kind === "spark" ? 5 + Math.random() * 4 : 6 + Math.random() * 5,
        fill,
        shade,
        ink: "#1a140d",
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        life: 0.42 + Math.random() * 0.22,
        maxLife: 0.64,
      });
    }
    if (this.particles.length > 140) {
      this.particles = this.particles.slice(-140);
    }
  }

  spawnSlash(x: number, y: number, nowMs: number, col = "#ff3b5c"): void {
    if (this.reducedMotion) return;
    this.slashes.push({
      x,
      y,
      ang: -0.55 + (Math.random() - 0.5) * 0.4,
      len: 76,
      thick: 14,
      col,
      startMs: nowMs,
      durationMs: 260,
    });
  }

  spawnPill(
    x: number,
    y: number,
    text: string,
    nowMs: number,
    fill = "#fde047",
    textColor = "#1a140d"
  ): void {
    this.pills.push({
      x,
      y,
      text,
      fill,
      textColor,
      startMs: nowMs,
      durationMs: 1150,
    });
    if (this.pills.length > 8) {
      this.pills = this.pills.slice(-8);
    }
  }

  spawnFlyingCard(fx: FridayFlyingCardFx): void {
    if (this.reducedMotion) return;
    this.flyingCards.push(fx);
    if (this.flyingCards.length > 8) {
      this.flyingCards = this.flyingCards.slice(-8);
    }
  }

  stepAndRender(
    ctx: CanvasRenderingContext2D,
    dtSeconds: number,
    nowMs: number
  ): void {
    const dt = Math.min(0.05, Math.max(0.001, dtSeconds));

    // 1. Flying cards with overshoot arc & flip
    const activeFlights: FridayFlyingCardFx[] = [];
    for (const fc of this.flyingCards) {
      const t = (nowMs - fc.startMs) / fc.durationMs;
      if (t >= 1) continue;
      activeFlights.push(fc);

      const clamped = Math.max(0, t);
      const easeOut = 1 - Math.pow(1 - clamped, 3);
      const cx = lerp(fc.fromX, fc.toX, easeOut);
      const arcY = Math.sin(clamped * Math.PI) * 38;
      const cy = lerp(fc.fromY, fc.toY, easeOut) - arcY;
      const flipScale = fc.flipFromBack ? Math.abs(Math.cos(clamped * Math.PI)) : 1;
      const stretch = 1 + Math.sin(clamped * Math.PI) * 0.12;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(Math.max(0.12, flipScale) * stretch, stretch);
      if (fc.flipFromBack && clamped < 0.5) {
        ctx.fillStyle = "#3f2e18";
        ctx.strokeStyle = "#1a140d";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-fc.w / 2, -fc.h / 2, fc.w, fc.h, 8);
        ctx.fill();
        ctx.stroke();
      } else {
        drawFridayFightingCard2D(ctx, fc.card, -fc.w / 2, -fc.h / 2, fc.w, fc.h, {
          shadow: true,
        });
      }
      ctx.restore();
    }
    this.flyingCards = activeFlights;

    // 2. Two-tone ink-outlined particles (leave by shrinking, never opacity fade)
    const nextParticles: FridayFxParticle[] = [];
    for (const p of this.particles) {
      const rem = p.life - dt;
      if (rem <= 0) continue;
      p.life = rem;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      nextParticles.push(p);

      const scale = Math.max(0.05, p.life / p.maxLife);
      const s = p.size * scale;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.lineWidth = Math.max(1, s * 0.22);
      ctx.strokeStyle = p.ink;
      if (p.kind === "spark") {
        ctx.beginPath();
        ctx.moveTo(-s * 1.4, 0);
        ctx.lineTo(0, -s * 0.45);
        ctx.lineTo(s * 1.4, 0);
        ctx.lineTo(0, s * 0.45);
        ctx.closePath();
        ctx.fillStyle = p.fill;
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === "leaf") {
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 1.2, s * 0.58, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.fill;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.6);
        ctx.lineTo(s * 0.9, -s * 0.3);
        ctx.lineTo(s * 0.4, s);
        ctx.lineTo(-s * 0.8, s * 0.5);
        ctx.closePath();
        ctx.fillStyle = p.fill;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    this.particles = nextParticles;

    // 3. Sakuga crescent slashes (thinning to 0 width)
    const activeSlashes: FridaySlashFx[] = [];
    for (const sl of this.slashes) {
      const k = (nowMs - sl.startMs) / sl.durationMs;
      if (k >= 1) continue;
      activeSlashes.push(sl);
      const w = sl.thick * (1 - k);
      const len = sl.len * (0.6 + 0.4 * Math.sin(k * Math.PI));

      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.rotate(sl.ang);
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(0, -w * 1.6, len, 0);
      ctx.quadraticCurveTo(0, -w * 0.25, -len, 0);
      ctx.closePath();
      ctx.fillStyle = sl.col;
      ctx.fill();
      ctx.lineWidth = Math.max(1, 2.2 * (1 - k));
      ctx.strokeStyle = "#1a140d";
      ctx.stroke();
      ctx.restore();
    }
    this.slashes = activeSlashes;

    // 4. Crisp comic ink floating delta pills
    const activePills: FridayFloatingPill[] = [];
    for (const pill of this.pills) {
      const k = (nowMs - pill.startMs) / pill.durationMs;
      if (k >= 1) continue;
      activePills.push(pill);

      const scale = k < 0.16 ? 0.5 + (k / 0.16) * 0.65 : k > 0.78 ? (1 - k) / 0.22 : 1;
      const py = pill.y - k * 34;

      ctx.save();
      ctx.translate(pill.x, py);
      ctx.scale(Math.max(0.05, scale), Math.max(0.05, scale));
      ctx.font = "900 12px system-ui, sans-serif";
      const tw = ctx.measureText(pill.text).width + 18;
      const th = 24;
      ctx.fillStyle = "#1a140d";
      ctx.beginPath();
      ctx.roundRect(-tw / 2 + 2, -th / 2 + 3, tw, th, 8);
      ctx.fill();

      ctx.fillStyle = pill.fill;
      ctx.strokeStyle = "#1a140d";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -th / 2, tw, th, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pill.textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pill.text, 0, 0.5);
      ctx.restore();
    }
    this.pills = activePills;
  }
}
