// Web Audio API synthesized island survival SFX for Friday (zero external audio files needed)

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

export type FridaySfxType =
  | "draw"
  | "paid_draw"
  | "ability"
  | "win"
  | "lose"
  | "destroy"
  | "aging"
  | "phase_up"
  | "pirate_win"
  | "victory"
  | "defeat";

/** Synthesizes tactile Web Audio SFX for Friday actions when sound is enabled. */
export function playFridaySfx(type: FridaySfxType, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (
    freq: number,
    endFreq: number,
    dur: number,
    oscType: OscillatorType = "sine",
    gainPeak = 0.075,
    delay = 0
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(24, endFreq),
        now + delay + dur
      );
    }
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  switch (type) {
    case "draw":
      tone(320, 610, 0.065, "triangle", 0.055, 0);
      break;
    case "paid_draw":
      tone(240, 150, 0.1, "sawtooth", 0.055, 0);
      tone(440, 620, 0.07, "triangle", 0.05, 0.05);
      break;
    case "ability":
      tone(587.33, 880, 0.09, "triangle", 0.06, 0);
      tone(987.77, 1318.5, 0.12, "sine", 0.05, 0.06);
      break;
    case "win":
      tone(523.25, 523.25, 0.08, "triangle", 0.06, 0);
      tone(659.25, 659.25, 0.09, "triangle", 0.065, 0.07);
      tone(783.99, 783.99, 0.14, "sine", 0.065, 0.14);
      break;
    case "lose":
      tone(220, 110, 0.22, "sawtooth", 0.07, 0);
      tone(145, 78, 0.24, "triangle", 0.06, 0.08);
      break;
    case "destroy":
      tone(980, 220, 0.12, "sawtooth", 0.06, 0);
      tone(310, 90, 0.14, "square", 0.04, 0.04);
      break;
    case "aging":
      tone(196, 130, 0.22, "triangle", 0.075, 0);
      tone(164.81, 98, 0.26, "sine", 0.065, 0.11);
      break;
    case "phase_up":
      tone(440, 440, 0.09, "triangle", 0.065, 0);
      tone(554.37, 554.37, 0.09, "triangle", 0.065, 0.08);
      tone(880, 880, 0.18, "sine", 0.07, 0.16);
      break;
    case "pirate_win":
      tone(523.25, 523.25, 0.1, "triangle", 0.075, 0);
      tone(783.99, 783.99, 0.12, "triangle", 0.075, 0.1);
      tone(1046.5, 1046.5, 0.22, "sine", 0.08, 0.2);
      break;
    case "victory":
      tone(523.25, 523.25, 0.11, "triangle", 0.08, 0);
      tone(659.25, 659.25, 0.11, "triangle", 0.08, 0.1);
      tone(783.99, 783.99, 0.12, "triangle", 0.08, 0.2);
      tone(1046.5, 1046.5, 0.28, "sine", 0.085, 0.32);
      break;
    case "defeat":
      tone(293.66, 220, 0.2, "sawtooth", 0.065, 0);
      tone(220, 146.83, 0.26, "sawtooth", 0.06, 0.16);
      tone(146.83, 65.41, 0.36, "triangle", 0.07, 0.34);
      break;
  }
}
