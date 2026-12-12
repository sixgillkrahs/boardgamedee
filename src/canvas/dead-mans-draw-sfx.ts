// Web Audio API synthesized pirate tabletop SFX for Dead Man's Draw (zero external audio files needed)

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type DmdSfxType =
  | "draw_flip"
  | "bank_coins"
  | "chest_key"
  | "bust_boom"
  | "cannon_fire"
  | "sword_slash"
  | "hook_clink"
  | "kraken_roar"
  | "oracle_chime"
  | "anchor_splash"
  | "map_rustle"
  | "victory";

/** Synthesizes crisp Web Audio SFX for Dead Man's Draw actions when sound is enabled. */
export function playDmdSfx(type: DmdSfxType, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (
    freq: number,
    endFreq: number,
    dur: number,
    oscType: OscillatorType = "sine",
    gainPeak = 0.08,
    delay = 0
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + delay + dur
      );
    }
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  switch (type) {
    case "draw_flip":
      tone(290, 560, 0.07, "triangle", 0.06, 0);
      tone(620, 440, 0.06, "sine", 0.045, 0.055);
      break;
    case "bank_coins":
      tone(987.77, 987.77, 0.07, "triangle", 0.06, 0);
      tone(1318.5, 1318.5, 0.09, "triangle", 0.065, 0.06);
      tone(1567.98, 1567.98, 0.14, "sine", 0.06, 0.13);
      break;
    case "chest_key":
      tone(587.33, 880, 0.08, "triangle", 0.07, 0);
      tone(1174.66, 1760, 0.14, "triangle", 0.075, 0.07);
      tone(2093, 2093, 0.22, "sine", 0.05, 0.16);
      break;
    case "bust_boom":
      tone(190, 48, 0.34, "sawtooth", 0.09, 0);
      tone(125, 38, 0.4, "square", 0.065, 0.04);
      break;
    case "cannon_fire":
      tone(240, 55, 0.28, "sawtooth", 0.09, 0);
      tone(95, 42, 0.32, "triangle", 0.08, 0.18);
      break;
    case "sword_slash":
      tone(1320, 420, 0.11, "sawtooth", 0.045, 0);
      tone(1850, 920, 0.09, "triangle", 0.05, 0.04);
      break;
    case "hook_clink":
      tone(1100, 1480, 0.06, "square", 0.04, 0);
      tone(1620, 1240, 0.08, "triangle", 0.055, 0.06);
      break;
    case "kraken_roar":
      tone(140, 72, 0.32, "sawtooth", 0.075, 0);
      tone(210, 96, 0.26, "triangle", 0.06, 0.1);
      break;
    case "oracle_chime":
      tone(880, 1320, 0.15, "sine", 0.055, 0);
      tone(1318.5, 1760, 0.2, "sine", 0.045, 0.09);
      break;
    case "anchor_splash":
      tone(280, 110, 0.16, "triangle", 0.07, 0);
      tone(540, 320, 0.12, "sine", 0.04, 0.07);
      break;
    case "map_rustle":
      tone(420, 640, 0.06, "triangle", 0.045, 0);
      tone(560, 480, 0.07, "sine", 0.04, 0.06);
      break;
    case "victory":
      tone(523.25, 523.25, 0.12, "triangle", 0.075, 0);
      tone(659.25, 659.25, 0.12, "triangle", 0.075, 0.11);
      tone(783.99, 783.99, 0.16, "triangle", 0.08, 0.22);
      tone(1046.5, 1046.5, 0.34, "triangle", 0.085, 0.35);
      break;
  }
}
