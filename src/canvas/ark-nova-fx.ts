export interface ArkFloatingTextFx {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  startMs: number;
  durationMs: number;
}

export interface ArkParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ArkBannerFx {
  text: string;
  subtext?: string;
  color: string;
  startMs: number;
  durationMs: number;
}

export class ArkNovaFxEngine {
  private nextId = 1;
  floatingTexts: ArkFloatingTextFx[] = [];
  particles: ArkParticleFx[] = [];
  activeBanner: ArkBannerFx | null = null;

  spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color = "#fde047",
    now = performance.now()
  ) {
    this.floatingTexts.push({
      id: this.nextId++,
      x,
      y,
      text,
      color,
      startMs: now,
      durationMs: 1350,
    });
  }

  spawnBurst(
    x: number,
    y: number,
    colors: string[],
    count = 16
  ) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 45 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 3 + Math.floor(Math.random() * 4),
        color: colors[i % colors.length] ?? "#4ade80",
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
      });
    }
  }

  triggerBanner(
    text: string,
    subtext?: string,
    color = "#10b981",
    now = performance.now()
  ) {
    this.activeBanner = {
      text,
      subtext,
      color,
      startMs: now,
      durationMs: 2200,
    };
  }

  update(dt: number, now: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
    }

    this.floatingTexts = this.floatingTexts.filter(
      (f) => now - f.startMs < f.durationMs
    );

    if (
      this.activeBanner &&
      now - this.activeBanner.startMs >= this.activeBanner.durationMs
    ) {
      this.activeBanner = null;
    }
  }

  renderWorld(ctx: CanvasRenderingContext2D, now: number) {
    // Pixel-square particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      ctx.restore();
    }

    // Floating score / money / bonus popups
    for (const f of this.floatingTexts) {
      const t = Math.min(1, (now - f.startMs) / f.durationMs);
      const yOff = -44 * (1 - Math.pow(1 - t, 2));
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = "900 15px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeText(f.text, f.x, f.y + yOff);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y + yOff);
      ctx.restore();
    }
  }

  renderScreenOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    now: number
  ) {
    if (!this.activeBanner) return;
    const b = this.activeBanner;
    const t = Math.min(1, (now - b.startMs) / b.durationMs);
    const alpha = t < 0.12 ? t / 0.12 : t > 0.8 ? (1 - t) / 0.2 : 1;

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const boxW = Math.min(width - 32, 420);
    const boxH = b.subtext ? 64 : 46;
    const bx = (width - boxW) * 0.5;
    const by = Math.max(54, height * 0.14);

    ctx.fillStyle = "rgba(9, 15, 28, 0.92)";
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 15px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(b.text, width * 0.5, by + (b.subtext ? 22 : boxH * 0.5), boxW - 24);

    if (b.subtext) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 11.5px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(b.subtext, width * 0.5, by + 44, boxW - 24);
    }
    ctx.restore();
  }
}
