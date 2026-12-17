import { getSakugaFX } from "@/components/sakuga-vfx";

export type CoupSfxKind =
  | "click"
  | "coin"
  | "tax"
  | "steal"
  | "coup"
  | "assassinate"
  | "challenge"
  | "block"
  | "exchange"
  | "lose"
  | "win";

export type CoupSakugaEventKind =
  | "coup"
  | "assassinate"
  | "challenge"
  | "block"
  | "coin"
  | "exchange"
  | "lose"
  | "win";

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  offset: number,
  dur: number,
  type: OscillatorType,
  peak: number,
  endFreq?: number
) {
  const t0 = ctx.currentTime + offset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peak, t0 + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playCoupSfx(kind: CoupSfxKind, enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    switch (kind) {
      case "click":
        tone(ctx, 520, 0, 0.055, "triangle", 0.055, 700);
        break;
      case "coin":
        tone(ctx, 1046, 0, 0.08, "sine", 0.08);
        tone(ctx, 1396, 0.05, 0.12, "sine", 0.08);
        break;
      case "tax":
        tone(ctx, 784, 0, 0.08, "triangle", 0.08);
        tone(ctx, 1046, 0.06, 0.1, "triangle", 0.08);
        tone(ctx, 1318, 0.12, 0.15, "sine", 0.085);
        break;
      case "steal":
        tone(ctx, 440, 0, 0.09, "triangle", 0.075, 660);
        tone(ctx, 880, 0.08, 0.13, "sine", 0.08, 520);
        break;
      case "coup":
        tone(ctx, 130, 0, 0.24, "sawtooth", 0.11, 58);
        tone(ctx, 220, 0.05, 0.22, "square", 0.08, 110);
        break;
      case "assassinate":
        tone(ctx, 640, 0, 0.12, "sawtooth", 0.09, 140);
        tone(ctx, 180, 0.08, 0.18, "triangle", 0.09, 75);
        break;
      case "challenge":
        tone(ctx, 370, 0, 0.12, "square", 0.08, 554);
        tone(ctx, 554, 0.1, 0.16, "square", 0.08, 740);
        break;
      case "block":
        tone(ctx, 310, 0, 0.11, "triangle", 0.09, 220);
        tone(ctx, 240, 0.07, 0.16, "triangle", 0.085, 190);
        break;
      case "exchange":
        tone(ctx, 440, 0, 0.09, "sine", 0.065, 620);
        tone(ctx, 620, 0.07, 0.11, "sine", 0.065, 480);
        break;
      case "lose":
        tone(ctx, 280, 0, 0.18, "sawtooth", 0.09, 110);
        break;
      case "win":
        [523, 659, 784, 1046].forEach((f, idx) =>
          tone(ctx, f, idx * 0.08, 0.36, "triangle", 0.1)
        );
        break;
    }
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Fires restrained anime-comic SakugaFX cuts (max 1 manga word per hit)
 * timed cleanly to Coup tabletop state changes.
 */
export function fireCoupSakugaAnim(
  kind: CoupSakugaEventKind,
  canvasEl: HTMLCanvasElement | null,
  localPt: { x: number; y: number }
) {
  const fx = getSakugaFX();
  if (!fx || fx.calm || !canvasEl) return;

  const rect = canvasEl.getBoundingClientRect();
  const px = rect.left + window.scrollX + localPt.x;
  const py = rect.top + window.scrollY + localPt.y;
  const sfxY = py - window.scrollY < 90 ? py + 44 : py - 52;

  switch (kind) {
    case "coup":
      fx.burst(px, py, { r: 68, spikes: 13, life: 0.48 });
      fx.shards(px, py, { n: 8, speed: 175, size: 5.5, life: 0.72 });
      fx.sfx("don", px, sfxY, { size: 96, col: "#fde047", edge: "#0f172a", life: 1.05 });
      break;
    case "assassinate":
      fx.slash(px, py, { len: 120, ang: -0.5, thick: 12, life: 0.42, col: "#ef4444" });
      fx.sfx("zuza", px, sfxY, { size: 86, col: "#fca5a5", edge: "#0f172a", life: 0.95 });
      break;
    case "challenge":
      fx.burst(px, py, { r: 54, spikes: 11, life: 0.42 });
      fx.sfx("don", px, sfxY, { size: 84, col: "#fb7185", edge: "#0f172a", life: 0.95 });
      break;
    case "block":
      fx.ring(px, py, { rx: 46, ry: 46, life: 0.48, w: 3.5 });
      fx.sfx("kachi", px, sfxY, { size: 78, col: "#38bdf8", edge: "#0f172a", life: 0.9 });
      break;
    case "exchange":
      fx.ring(px, py, { rx: 44, ry: 34, life: 0.5, w: 3 });
      fx.sfx("shu", px, sfxY, { size: 76, col: "#b5db18", edge: "#0f172a", life: 0.85 });
      break;
    case "coin":
      fx.kira(px, py - 14, { r: 7, life: 0.45, col: "#fde047" });
      fx.ticks(px, py - 14, { dir: -Math.PI / 2, n: 4, r: 14, len: 8, fan: 0.5, life: 0.36 });
      break;
    case "lose":
      fx.slash(px, py, { len: 96, ang: 0.42, thick: 10, life: 0.38, col: "#ef4444" });
      fx.puff(px, py + 12, { size: 8, n: 3, vx: 0, vy: -10, life: 0.45 });
      break;
    case "win":
      fx.burst(px, py, { r: 84, spikes: 14, life: 0.55 });
      fx.shards(px, py, { n: 10, speed: 195, size: 6, life: 0.88 });
      fx.sfx("don", px, sfxY, { size: 110, col: "#fde047", edge: "#0f172a", life: 1.25 });
      break;
  }
}
