import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import type { RoomPingKind } from "@/platform/event-bus";

export interface CarcassonnePingPreset {
  kind: RoomPingKind;
  symbol: string;
  shortVi: string;
  phraseVi: string;
  color: string;
  light: string;
  darkBg: string;
}

export const CARCASSONNE_PING_PRESETS: CarcassonnePingPreset[] = [
  {
    kind: "question",
    symbol: "?",
    shortVi: "Ủa gì vậy?!",
    phraseVi: "Ủa đánh gì vậy?!",
    color: "#facc15",
    light: "#fef08a",
    darkBg: "#2b2106",
  },
  {
    kind: "hurry",
    symbol: "⏰",
    shortVi: "Nhanh lên!",
    phraseVi: "Lẹ cái tay lên nào!",
    color: "#fb923c",
    light: "#fed7aa",
    darkBg: "#2c1607",
  },
  {
    kind: "smirk",
    symbol: "😏",
    shortVi: "Cay chưa?",
    phraseVi: "Xin lỗi nha~ Cay chưa?",
    color: "#c084fc",
    light: "#e9d5ff",
    darkBg: "#221033",
  },
  {
    kind: "skull",
    symbol: "💀",
    shortVi: "Toang rồi!",
    phraseVi: "Toang rồi ông giáo ơi!",
    color: "#f43f5e",
    light: "#fecdd3",
    darkBg: "#2b0c16",
  },
  {
    kind: "target",
    symbol: "🎯",
    shortVi: "Nhìn đây!",
    phraseVi: "Nhìn chỗ này nè!",
    color: "#38bdf8",
    light: "#bae6fd",
    darkBg: "#0a2233",
  },
  {
    kind: "clown",
    symbol: "🤡",
    shortVi: "Ảo thật đấy!",
    phraseVi: "Ảo ma Canada thật đấy!",
    color: "#4ade80",
    light: "#bbf7d0",
    darkBg: "#0c2618",
  },
];

export const CARCASSONNE_PING_MAP: Record<RoomPingKind, CarcassonnePingPreset> =
  Object.fromEntries(
    CARCASSONNE_PING_PRESETS.map((p) => [p.kind, p])
  ) as Record<RoomPingKind, CarcassonnePingPreset>;

/** Five crisp map-wheel presets (for Alt+Click / Map Ping radial picker). */
export const MAP_PING_WHEEL_KINDS: RoomPingKind[] = [
  "question",
  "hurry",
  "smirk",
  "skull",
  "target",
];

let sharedPingAudioCtx: AudioContext | null = null;

function getPingAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedPingAudioCtx) {
    try {
      sharedPingAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedPingAudioCtx.state === "suspended") {
    void sharedPingAudioCtx.resume().catch(() => {});
  }
  return sharedPingAudioCtx;
}

/**
 * Playful, crisp Web Audio ping SFX ("gây cay nhẹ") — respects soundEnabled & mutePing.
 */
export function playCarcassonnePingSfx(
  kind: RoomPingKind,
  enabled: boolean
): void {
  if (!enabled) return;
  const ctx = getPingAudioCtx();
  if (!ctx) return;

  try {
    const t0 = ctx.currentTime;
    const tone = (
      type: OscillatorType,
      f0: number,
      f1: number,
      offset: number,
      dur: number,
      vol: number
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0 + offset);
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(30, f1),
          t0 + offset + dur
        );
      }
      gain.gain.setValueAtTime(0.0001, t0 + offset);
      gain.gain.linearRampToValueAtTime(vol, t0 + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + dur + 0.025);
    };

    switch (kind) {
      case "question":
        // Iconic sharp LoL-style rising "BING?!" chime
        tone("triangle", 660, 990, 0, 0.13, 0.11);
        tone("sine", 990, 1480, 0.075, 0.24, 0.1);
        break;
      case "hurry":
        // Urgent double tick-tock + impatient beep
        tone("square", 920, 920, 0, 0.055, 0.06);
        tone("square", 690, 690, 0.09, 0.055, 0.06);
        tone("triangle", 1180, 1340, 0.18, 0.14, 0.09);
        break;
      case "smirk":
        // Cheeky "He-he-he!" staccato giggle
        tone("triangle", 580, 660, 0, 0.07, 0.09);
        tone("triangle", 520, 600, 0.09, 0.07, 0.09);
        tone("triangle", 460, 560, 0.18, 0.11, 0.09);
        break;
      case "skull":
        // Classic comical descending "Womp-womp-woooomp"
        tone("sawtooth", 310, 275, 0, 0.16, 0.07);
        tone("sawtooth", 275, 215, 0.17, 0.28, 0.08);
        break;
      case "target":
        // Clean resonant sonar ping
        tone("sine", 880, 880, 0, 0.26, 0.1);
        tone("sine", 1760, 1760, 0.02, 0.22, 0.05);
        break;
      case "clown":
        // Playful double honk-honk!
        tone("sawtooth", 390, 440, 0, 0.1, 0.075);
        tone("sawtooth", 350, 480, 0.13, 0.15, 0.08);
        break;
    }
  } catch {
    // ignore Web Audio failure
  }
}

export interface ActiveMapPing {
  id: string;
  kind: RoomPingKind;
  wx: number;
  wy: number;
  senderName: string;
  startMs: number;
  durMs: number;
}

/**
 * Renders a crisp, non-obstructive world-anchored map ping at screen point (sx, sy).
 * Leaves tile artwork unobstructed: expanding thin rings + compact floating emblem & sender tag.
 */
export function drawCarcassonneMapPing2D(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  ping: ActiveMapPing,
  nowMs: number,
  viewportW: number,
  viewportH: number
): void {
  const age = nowMs - ping.startMs;
  if (age < 0 || age >= ping.durMs) return;

  const p = age / ping.durMs;
  const preset = CARCASSONNE_PING_MAP[ping.kind] ?? CARCASSONNE_PING_PRESETS[0];
  const fonts = getCanvasFontFamilies();

  // If ping is off-screen, draw a tiny directional edge indicator so players still spot it
  const margin = 28;
  const offScreen =
    sx < margin ||
    sx > viewportW - margin ||
    sy < margin ||
    sy > viewportH - margin;

  if (offScreen) {
    const cx = viewportW / 2;
    const cy = viewportH / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const clampedX = Math.max(margin, Math.min(viewportW - margin, sx));
    const clampedY = Math.max(margin + 44, Math.min(viewportH - margin - 44, sy));
    const alpha = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 0.92;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(clampedX, clampedY);

    // Outer circle badge
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fillStyle = preset.darkBg;
    ctx.fill();
    ctx.strokeStyle = preset.color;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Tiny pointer arrow on perimeter
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.lineTo(15, -5);
    ctx.lineTo(15, 5);
    ctx.closePath();
    ctx.fillStyle = preset.color;
    ctx.fill();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 13px ${fonts.sans}`;
    ctx.fillStyle = preset.light;
    ctx.fillText(preset.symbol, 0, 1);
    ctx.restore();
    return;
  }

  ctx.save();

  // 1. Two expanding thin sonar rings (zero fill — 100% transparent interior!)
  for (let wave = 0; wave < 2; wave++) {
    const wp = (p * 1.45 - wave * 0.28);
    if (wp > 0 && wp < 1) {
      const easeOut = 1 - (1 - wp) ** 3;
      const r = 10 + easeOut * 52;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.strokeStyle = preset.color;
      ctx.globalAlpha = Math.max(0, (1 - wp) * 0.78);
      ctx.lineWidth = Math.max(1.2, (1 - wp) * 3.6);
      ctx.stroke();
    }
  }

  // 2. Small crisp crosshair dot at exact target point
  ctx.globalAlpha = p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 0.95;
  ctx.beginPath();
  ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = preset.color;
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 3. Floating comic emblem pin gently bouncing above the ping point
  let sc = 1;
  if (p < 0.14) {
    const t = p / 0.14;
    sc = 0.25 + 0.92 * (1 - (1 - t) ** 3);
  } else if (p < 0.24) {
    sc = 1.17 - 0.17 * ((p - 0.14) / 0.1);
  } else if (p > 0.82) {
    sc = Math.max(0.05, 1 - ((p - 0.82) / 0.18) ** 2);
  }
  const bob = Math.sin(age * 0.011) * 3.2;
  const pinY = sy - 30 + bob;

  ctx.save();
  ctx.translate(sx, pinY);
  ctx.scale(sc, sc);

  // Subtle drop shadow + pin tail
  ctx.beginPath();
  ctx.moveTo(-6, 13);
  ctx.lineTo(0, 22);
  ctx.lineTo(6, 13);
  ctx.closePath();
  ctx.fillStyle = preset.color;
  ctx.fill();

  // Emblem medallion
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = preset.darkBg;
  ctx.fill();
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.strokeStyle = preset.color;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Crisp symbol ("?" rendered extra bold!)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (ping.kind === "question") {
    ctx.font = `italic 900 22px "Arial Black", ${fonts.sans}`;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3.5;
    ctx.strokeText("?", 0, 1);
    ctx.fillStyle = preset.color;
    ctx.fillText("?", 0, 1);
  } else {
    ctx.font = `900 17px ${fonts.sans}`;
    ctx.fillStyle = preset.light;
    ctx.fillText(preset.symbol, 0, 1);
  }

  // Compact sender name pill right above the medallion
  const label = ping.senderName.slice(0, 14);
  ctx.font = `800 9.5px ${fonts.sans}`;
  const tw = ctx.measureText(label).width;
  const pw = Math.max(38, tw + 12);
  const ph = 15;
  drawRoundedRect(ctx, -pw / 2, -35, pw, ph, 999);
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fill();
  ctx.strokeStyle = preset.color;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.fillText(label, 0, -27.2);

  ctx.restore();
  ctx.restore();
}
