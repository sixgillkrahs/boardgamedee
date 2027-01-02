import { drawRoundedRect, getCanvasFontFamilies, lerp } from "@/canvas/engine";
import {
  drawUnoCard2D,
  drawUnoCardBack2D,
  UNO_COLOR_HEX,
  type UnoCardBackVariant,
} from "@/canvas/uno-art";
import type { UnoCard, UnoFlipSide, UnoLastAnim } from "@/cartridges/uno";
import { getSakugaFX } from "@/components/sakuga-vfx";

export type UnoSfxKind =
  | "play"
  | "draw"
  | "pass"
  | "wild"
  | "skip"
  | "reverse"
  | "flip"
  | "penalty"
  | "rotate"
  | "swap"
  | "uno"
  | "win";

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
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

export function playUnoSfx(kind: UnoSfxKind, enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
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
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0 + offset);
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, f1),
          t0 + offset + dur
        );
      }
      g.gain.setValueAtTime(0.0001, t0 + offset);
      g.gain.linearRampToValueAtTime(vol, t0 + offset + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + dur + 0.025);
    };

    switch (kind) {
      case "play":
        tone("triangle", 320, 540, 0, 0.13, 0.08);
        break;
      case "draw":
        tone("sine", 240, 370, 0, 0.11, 0.06);
        break;
      case "pass":
        tone("sine", 340, 260, 0, 0.12, 0.05);
        break;
      case "wild":
        tone("triangle", 360, 540, 0, 0.14, 0.08);
        tone("triangle", 540, 760, 0.11, 0.18, 0.09);
        break;
      case "skip":
        tone("square", 460, 210, 0, 0.18, 0.07);
        break;
      case "reverse":
        tone("triangle", 300, 660, 0, 0.15, 0.08);
        tone("triangle", 660, 320, 0.14, 0.16, 0.07);
        break;
      case "flip":
        tone("triangle", 220, 440, 0, 0.18, 0.08);
        tone("triangle", 440, 880, 0.16, 0.22, 0.09);
        tone("sine", 880, 330, 0.36, 0.28, 0.08);
        break;
      case "penalty":
        tone("sawtooth", 210, 88, 0, 0.25, 0.09);
        tone("triangle", 150, 74, 0.12, 0.22, 0.08);
        break;
      case "rotate":
        tone("triangle", 330, 520, 0, 0.16, 0.08);
        tone("triangle", 440, 660, 0.14, 0.16, 0.08);
        tone("triangle", 550, 880, 0.28, 0.22, 0.09);
        break;
      case "swap":
        tone("triangle", 520, 330, 0, 0.15, 0.08);
        tone("triangle", 330, 680, 0.14, 0.2, 0.09);
        break;
      case "uno":
        tone("triangle", 523.25, 523.25, 0, 0.14, 0.11);
        tone("triangle", 783.99, 1046.5, 0.13, 0.3, 0.12);
        break;
      case "win":
        tone("triangle", 523.25, 523.25, 0, 0.15, 0.1);
        tone("triangle", 659.25, 659.25, 0.14, 0.15, 0.1);
        tone("triangle", 783.99, 783.99, 0.28, 0.18, 0.1);
        tone("triangle", 1046.5, 1046.5, 0.44, 0.46, 0.12);
        break;
    }
  } catch {
    // ignore audio errors
  }
}

export interface UnoTableAnchors {
  width: number;
  height: number;
  center: { x: number; y: number };
  drawPile: { x: number; y: number; w: number; h: number };
  discardPile: { x: number; y: number; w: number; h: number };
  seatPositions: Map<number, { x: number; y: number }>;
  orderedSeatNos: number[];
}

interface FlyingUnoCard {
  card: UnoCard | null;
  side?: UnoFlipSide;
  backVariant?: UnoCardBackVariant;
  bundleCount: number;
  fromX: number;
  fromY: number;
  ctrlX: number;
  ctrlY: number;
  toX: number;
  toY: number;
  w: number;
  h: number;
  startMs: number;
  durationMs: number;
  startRot: number;
  endRot: number;
  trailColor?: string;
  isDiscardLanding?: boolean;
}

interface UnoComicStamp {
  text: string;
  subText?: string;
  color: string;
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
}

interface UnoColorRing {
  x: number;
  y: number;
  r0: number;
  r1: number;
  color: string;
  startMs: number;
  durationMs: number;
  lineW: number;
}

interface UnoRouteArc {
  fromX: number;
  fromY: number;
  ctrlX: number;
  ctrlY: number;
  toX: number;
  toY: number;
  color: string;
  startMs: number;
  durationMs: number;
}

interface UnoSkipEmblem {
  x: number;
  y: number;
  color: string;
  startMs: number;
  durationMs: number;
}

interface UnoReverseSweep {
  x: number;
  y: number;
  radius: number;
  direction: 1 | -1;
  color: string;
  startMs: number;
  durationMs: number;
}

interface UnoSeatPulse {
  seatNo: number;
  color: string;
  startMs: number;
  durationMs: number;
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * Slow, readable step gap between sequentially queued actions so players can
 * clearly follow human + Bot moves one by one without anything zipping past.
 */
function getAnimStepDurationMs(anim: UnoLastAnim): number {
  switch (anim.kind) {
    case "FLIP_SIDE":
      return 1950;
    case "ROTATE_HANDS":
      return 1850;
    case "SWAP_HANDS":
      return 1750;
    case "DRAW_PENALTY":
    case "CATCH_UNO":
    case "WD4_CHALLENGE_RESULT": {
      const cnt = Math.min(6, Math.max(2, anim.count ?? 2));
      return 1250 + cnt * 160;
    }
    case "SKIP":
    case "SKIP_EVERYONE":
    case "REVERSE":
      return 1350;
    case "WILD_COLOR":
      return 1200;
    case "CALL_UNO":
      return 1150;
    case "ROUND_WIN":
    case "MATCH_WIN":
      return 1900;
    case "DRAW_CARD": {
      const cnt = Math.min(4, Math.max(1, anim.count ?? 1));
      return 920 + Math.max(0, cnt - 1) * 180;
    }
    case "PASS_TURN":
      return 850;
    case "JUMP_IN":
      return 1150;
    case "PLAY_CARD":
    default:
      return 980;
  }
}

export class UnoFxEngine {
  private queue: UnoLastAnim[] = [];
  private nextDequeueMs = 0;
  private activeAnim: UnoLastAnim | null = null;
  private activeAnimEndMs = 0;
  private holdDiscardCard: UnoCard | null = null;
  private holdDiscardUntilMs = 0;

  private flyingCards: FlyingUnoCard[] = [];
  private stamps: UnoComicStamp[] = [];
  private rings: UnoColorRing[] = [];
  private arcs: UnoRouteArc[] = [];
  private skipEmblems: UnoSkipEmblem[] = [];
  private reverseSweeps: UnoReverseSweep[] = [];
  private seatPulses: UnoSeatPulse[] = [];

  public screenShakeEndMs = 0;
  public screenShakeMag = 0;
  private orbitBoostEndMs = 0;
  private flipAnimStartMs = 0;
  private flipAnimDurationMs = 0;
  private defaultBackVariant: UnoCardBackVariant = "classic";

  public setBackVariant(variant: UnoCardBackVariant) {
    this.defaultBackVariant = variant;
  }

  /** Returns horizontal 3D flip compression (1 -> 0.06 -> 1) during a slow UNO Flip! transition. */
  public getFlipCardScaleX(nowMs: number): number {
    if (this.flipAnimDurationMs <= 0) return 1;
    const p = (nowMs - this.flipAnimStartMs) / this.flipAnimDurationMs;
    if (p <= 0 || p >= 1) return 1;
    return Math.max(0.06, Math.abs(Math.cos(p * Math.PI)));
  }

  public clear() {
    this.queue = [];
    this.nextDequeueMs = 0;
    this.activeAnim = null;
    this.activeAnimEndMs = 0;
    this.holdDiscardCard = null;
    this.holdDiscardUntilMs = 0;
    this.flyingCards = [];
    this.stamps = [];
    this.rings = [];
    this.arcs = [];
    this.skipEmblems = [];
    this.reverseSweeps = [];
    this.seatPulses = [];
    this.screenShakeEndMs = 0;
    this.orbitBoostEndMs = 0;
    this.flipAnimStartMs = 0;
    this.flipAnimDurationMs = 0;
  }

  public enqueueAnims(anims: UnoLastAnim[]) {
    if (anims.length === 0) return;
    for (const a of anims) {
      if (this.queue.some((q) => q.id === a.id)) continue;
      if (this.activeAnim && this.activeAnim.id === a.id) continue;
      this.queue.push(a);
    }
    // Keep queue bounded if browser tab was hidden for a long time
    if (this.queue.length > 6) {
      this.queue = this.queue.slice(-6);
    }
  }

  public stepQueue(
    nowMs: number,
    anchors: UnoTableAnchors,
    canvasEl: HTMLCanvasElement | null,
    soundEnabled: boolean
  ) {
    // Recover cleanly if the browser clock ever jumped backwards or stalled while backgrounded
    if (this.nextDequeueMs - nowMs > 6000) {
      this.nextDequeueMs = nowMs;
    }
    if (this.activeAnimEndMs - nowMs > 6000) {
      this.activeAnimEndMs = nowMs;
    }
    if (this.holdDiscardUntilMs - nowMs > 6000) {
      this.holdDiscardUntilMs = nowMs;
    }

    if (this.queue.length === 0) {
      if (this.activeAnim && nowMs >= this.activeAnimEndMs) {
        this.activeAnim = null;
      }
      return;
    }

    if (nowMs < this.nextDequeueMs) return;

    const next = this.queue.shift()!;
    const stepDur = getAnimStepDurationMs(next);
    this.activeAnim = next;
    this.activeAnimEndMs = nowMs + stepDur;
    this.nextDequeueMs = nowMs + stepDur;

    this.triggerAnim(next, anchors, nowMs, soundEnabled);
    try {
      fireUnoSakugaAnim(next, anchors, canvasEl);
    } catch {
      // Never allow an overlay VFX error to stall the UNO animation queue
    }
  }

  /**
   * Keeps the Discard Pile visually on the card underneath while a newly played
   * card is still waiting in queue or slowly flying through the air toward it.
   */
  public getVisualTopDiscard(
    nowMs: number,
    realTopDiscard: UnoCard | null
  ): UnoCard | null {
    if (this.holdDiscardCard && nowMs < this.holdDiscardUntilMs) {
      return this.holdDiscardCard;
    }
    // If there are queued card plays waiting to launch, show the card right before the next queued play
    for (const q of this.queue) {
      if (q.card && q.prevDiscardCard) {
        return q.prevDiscardCard;
      }
    }
    return realTopDiscard;
  }

  public getActiveBannerLabel(nowMs: number): string | null {
    if (this.activeAnim && nowMs < this.activeAnimEndMs + 350) {
      return this.activeAnim.labelVi;
    }
    return null;
  }

  public isQueueBusy(nowMs: number): boolean {
    if (this.queue.length > 0) return true;
    if (this.activeAnim && nowMs < this.activeAnimEndMs - 140) return true;
    return false;
  }

  public getSeatHighlightColor(seatNo: number, nowMs: number): string | null {
    for (let i = this.seatPulses.length - 1; i >= 0; i--) {
      const sp = this.seatPulses[i];
      if (
        sp.seatNo === seatNo &&
        nowMs >= sp.startMs &&
        nowMs <= sp.startMs + sp.durationMs
      ) {
        return sp.color;
      }
    }
    return null;
  }

  public getOrbitSpeedMultiplier(nowMs: number): number {
    if (nowMs >= this.orbitBoostEndMs) return 1;
    const rem = Math.max(0, (this.orbitBoostEndMs - nowMs) / 1400);
    return 1 + rem * 2.4;
  }

  public triggerAnim(
    anim: UnoLastAnim,
    anchors: UnoTableAnchors,
    nowMs: number,
    soundEnabled: boolean
  ) {
    const actorPos =
      anchors.seatPositions.get(anim.actorSeatNo) ?? anchors.center;
    const targetPos =
      anim.targetSeatNo !== undefined
        ? anchors.seatPositions.get(anim.targetSeatNo) ?? anchors.center
        : anchors.center;
    const drawCx = anchors.drawPile.x + anchors.drawPile.w * 0.5;
    const drawCy = anchors.drawPile.y + anchors.drawPile.h * 0.5;
    const discardCx = anchors.discardPile.x + anchors.discardPile.w * 0.5;
    const discardCy = anchors.discardPile.y + anchors.discardPile.h * 0.5;
    const cw = anchors.discardPile.w;
    const ch = anchors.discardPile.h;
    const colorEntry = anim.color ? UNO_COLOR_HEX[anim.color] : undefined;
    const accentHex = colorEntry?.light ?? "#F8E334";
    const mainHex = colorEntry?.main ?? "#ECD407";
    const stampY = Math.max(
      anchors.center.y - ch * 0.68 - 22,
      anchors.center.y - 84
    );

    // Highlight the acting seat smoothly
    this.seatPulses.push({
      seatNo: anim.actorSeatNo,
      color: "#F8E334",
      startMs: nowMs,
      durationMs: 950,
    });

    // If this action throws a card onto the Discard Pile, fly it slowly & cleanly!
    const cardFlightDur =
      anim.kind === "ROTATE_HANDS" ||
      anim.kind === "SWAP_HANDS" ||
      anim.kind === "FLIP_SIDE"
        ? 680
        : 800;
    const cardSide: UnoFlipSide =
      anim.kind === "FLIP_SIDE"
        ? anim.side === "dark"
          ? "light"
          : "dark"
        : anim.side ?? "light";
    if (anim.card) {
      if (anim.prevDiscardCard) {
        this.holdDiscardCard = anim.prevDiscardCard;
        this.holdDiscardUntilMs = nowMs + cardFlightDur * 0.9;
      }
      this.flyingCards.push({
        card: anim.card,
        side: cardSide,
        backVariant: this.defaultBackVariant,
        bundleCount: 1,
        fromX: anim.cardFromX ?? actorPos.x,
        fromY: anim.cardFromY ?? actorPos.y,
        ctrlX: (actorPos.x + discardCx) * 0.5 + (actorPos.x < discardCx ? -26 : 26),
        ctrlY: Math.min(actorPos.y, discardCy) - 72,
        toX: discardCx,
        toY: discardCy,
        w: cw,
        h: ch,
        startMs: nowMs,
        durationMs: cardFlightDur,
        startRot: actorPos.x < discardCx ? -0.22 : 0.22,
        endRot: 0.04,
        trailColor: accentHex,
        isDiscardLanding: true,
      });

      // Touchdown ripple ring on Discard Pile when the card lands
      this.rings.push({
        x: discardCx,
        y: discardCy,
        r0: cw * 0.42,
        r1: cw * 1.18,
        color: accentHex,
        startMs: nowMs + cardFlightDur * 0.85,
        durationMs: 720,
        lineW: 5,
      });
    }

    if (anim.kind === "DRAW_CARD") {
      const n = Math.min(4, Math.max(1, anim.count ?? 1));
      for (let i = 0; i < n; i++) {
        this.flyingCards.push({
          card: null,
          bundleCount: 1,
          fromX: drawCx,
          fromY: drawCy,
          ctrlX: (drawCx + actorPos.x) * 0.5 + (i - (n - 1) / 2) * 20,
          ctrlY: Math.min(drawCy, actorPos.y) - 58,
          toX: actorPos.x,
          toY: actorPos.y,
          w: cw * 0.8,
          h: ch * 0.8,
          startMs: nowMs + i * 210,
          durationMs: 780,
          startRot: -0.08,
          endRot: 0.14,
          trailColor: "#38BDF8",
        });
      }
      this.rings.push({
        x: drawCx,
        y: drawCy,
        r0: cw * 0.38,
        r1: cw * 0.95,
        color: "#38BDF8",
        startMs: nowMs,
        durationMs: 680,
        lineW: 4,
      });
      this.pushStamp(anim.labelVi, undefined, "#38BDF8", anchors.center.x, stampY, nowMs + 80, 1450);
      playUnoSfx("draw", soundEnabled);
    } else if (anim.kind === "PASS_TURN") {
      this.rings.push({
        x: actorPos.x,
        y: actorPos.y,
        r0: 20,
        r1: 68,
        color: "#94A3B8",
        startMs: nowMs,
        durationMs: 750,
        lineW: 3.5,
      });
      this.pushStamp(anim.labelVi, undefined, "#CBD5E1", anchors.center.x, stampY, nowMs, 1300);
      playUnoSfx("pass", soundEnabled);
    } else if (anim.kind === "WILD_COLOR") {
      const waveStart = anim.card ? nowMs + cardFlightDur * 0.78 : nowMs + 60;
      this.rings.push({
        x: anchors.center.x,
        y: anchors.center.y,
        r0: 28,
        r1: Math.min(anchors.width * 0.44, 340),
        color: mainHex,
        startMs: waveStart,
        durationMs: 1050,
        lineW: 8,
      });
      this.rings.push({
        x: anchors.center.x,
        y: anchors.center.y,
        r0: 18,
        r1: Math.min(anchors.width * 0.34, 250),
        color: accentHex,
        startMs: waveStart + 140,
        durationMs: 920,
        lineW: 5,
      });
      this.pushStamp(anim.labelVi, undefined, accentHex, anchors.center.x, stampY, nowMs + 140, 1650);
      playUnoSfx("wild", soundEnabled);
    } else if (anim.kind === "DRAW_PENALTY" || anim.kind === "CATCH_UNO") {
      const n = Math.min(6, Math.max(2, anim.count ?? 2));
      const dealStart = anim.card ? nowMs + 360 : nowMs + 120;
      for (let i = 0; i < n; i++) {
        this.flyingCards.push({
          card: null,
          bundleCount: 1,
          fromX: drawCx,
          fromY: drawCy,
          ctrlX: (drawCx + targetPos.x) * 0.5 + (i - (n - 1) / 2) * 24,
          ctrlY: Math.min(drawCy, targetPos.y) - 66,
          toX: targetPos.x,
          toY: targetPos.y,
          w: cw * 0.78,
          h: ch * 0.78,
          startMs: dealStart + i * 210,
          durationMs: 740,
          startRot: -0.18,
          endRot: 0.18,
          trailColor: "#FF5252",
        });
      }
      if (anim.targetSeatNo !== undefined) {
        this.seatPulses.push({
          seatNo: anim.targetSeatNo,
          color: "#FF5252",
          startMs: dealStart,
          durationMs: 1450,
        });
      }
      this.rings.push({
        x: targetPos.x,
        y: targetPos.y,
        r0: 22,
        r1: 88,
        color: "#FF5252",
        startMs: dealStart + 140,
        durationMs: 950,
        lineW: 6,
      });
      this.screenShakeEndMs = nowMs + 420;
      this.screenShakeMag = 6;
      this.pushStamp(anim.labelVi, undefined, "#FF5252", anchors.center.x, stampY, nowMs + 120, 1950);
      playUnoSfx("penalty", soundEnabled);
    } else if (anim.kind === "ROTATE_HANDS") {
      // Rule 0: Slow, unmistakable table-wide orbital rotation of fanned hand bundles!
      const ordered = anchors.orderedSeatNos;
      const dir = anim.direction ?? 1;
      const rotStart = nowMs + 380;
      const rotDur = 1420;
      for (let i = 0; i < ordered.length; i++) {
        const fromSeat = ordered[i];
        const toSeat =
          ordered[
            (((i + dir) % ordered.length) + ordered.length) % ordered.length
          ];
        const pFrom = anchors.seatPositions.get(fromSeat);
        const pTo = anchors.seatPositions.get(toSeat);
        if (!pFrom || !pTo) continue;

        // Curve outward slightly around center so all bundles orbit cleanly
        const midX = (pFrom.x + pTo.x) * 0.5;
        const midY = (pFrom.y + pTo.y) * 0.5;
        const ctrlX = lerp(midX, anchors.center.x, 0.38);
        const ctrlY = lerp(midY, anchors.center.y, 0.38);

        this.arcs.push({
          fromX: pFrom.x,
          fromY: pFrom.y,
          ctrlX,
          ctrlY,
          toX: pTo.x,
          toY: pTo.y,
          color: "#F8E334",
          startMs: rotStart - 80,
          durationMs: rotDur + 260,
        });

        this.flyingCards.push({
          card: null,
          bundleCount: 3,
          fromX: pFrom.x,
          fromY: pFrom.y,
          ctrlX,
          ctrlY,
          toX: pTo.x,
          toY: pTo.y,
          w: cw * 0.78,
          h: ch * 0.78,
          startMs: rotStart,
          durationMs: rotDur,
          startRot: -0.28 * dir,
          endRot: 0.28 * dir,
          trailColor: "#F8E334",
        });

        this.seatPulses.push({
          seatNo: toSeat,
          color: "#F8E334",
          startMs: rotStart + rotDur * 0.65,
          durationMs: 750,
        });
      }
      this.orbitBoostEndMs = rotStart + rotDur;
      this.rings.push({
        x: anchors.center.x,
        y: anchors.center.y,
        r0: 32,
        r1: Math.min(anchors.width * 0.42, 320),
        color: "#F8E334",
        startMs: rotStart,
        durationMs: 1150,
        lineW: 7,
      });
      this.screenShakeEndMs = rotStart + 360;
      this.screenShakeMag = 5.5;
      this.pushStamp(
        anim.labelVi,
        "Mọi người chuyền bài theo chiều bàn!",
        "#F8E334",
        anchors.center.x,
        stampY,
        nowMs + 160,
        2200
      );
      playUnoSfx("rotate", soundEnabled);
    } else if (anim.kind === "SWAP_HANDS") {
      // Rule 7: Slow, unmistakable crisscross hand swap between Actor & Target!
      const swapStart = anim.card ? nowMs + 340 : nowMs + 100;
      const swapDur = 1380;
      const ctrl1X = (actorPos.x + targetPos.x) * 0.5 - 78;
      const ctrl1Y = (actorPos.y + targetPos.y) * 0.5 - 32;
      const ctrl2X = (actorPos.x + targetPos.x) * 0.5 + 78;
      const ctrl2Y = (actorPos.y + targetPos.y) * 0.5 + 32;

      this.arcs.push({
        fromX: actorPos.x,
        fromY: actorPos.y,
        ctrlX: ctrl1X,
        ctrlY: ctrl1Y,
        toX: targetPos.x,
        toY: targetPos.y,
        color: "#38BDF8",
        startMs: swapStart - 60,
        durationMs: swapDur + 260,
      });
      this.arcs.push({
        fromX: targetPos.x,
        fromY: targetPos.y,
        ctrlX: ctrl2X,
        ctrlY: ctrl2Y,
        toX: actorPos.x,
        toY: actorPos.y,
        color: "#F8E334",
        startMs: swapStart - 60,
        durationMs: swapDur + 260,
      });

      this.flyingCards.push({
        card: null,
        bundleCount: 3,
        fromX: actorPos.x,
        fromY: actorPos.y,
        ctrlX: ctrl1X,
        ctrlY: ctrl1Y,
        toX: targetPos.x,
        toY: targetPos.y,
        w: cw * 0.8,
        h: ch * 0.8,
        startMs: swapStart,
        durationMs: swapDur,
        startRot: -0.26,
        endRot: 0.24,
        trailColor: "#38BDF8",
      });
      this.flyingCards.push({
        card: null,
        bundleCount: 3,
        fromX: targetPos.x,
        fromY: targetPos.y,
        ctrlX: ctrl2X,
        ctrlY: ctrl2Y,
        toX: actorPos.x,
        toY: actorPos.y,
        w: cw * 0.8,
        h: ch * 0.8,
        startMs: swapStart,
        durationMs: swapDur,
        startRot: 0.26,
        endRot: -0.24,
        trailColor: "#F8E334",
      });

      if (anim.targetSeatNo !== undefined) {
        this.seatPulses.push({
          seatNo: anim.targetSeatNo,
          color: "#38BDF8",
          startMs: swapStart,
          durationMs: swapDur + 350,
        });
      }
      this.seatPulses.push({
        seatNo: anim.actorSeatNo,
        color: "#F8E334",
        startMs: swapStart,
        durationMs: swapDur + 350,
      });
      this.screenShakeEndMs = swapStart + 320;
      this.screenShakeMag = 5;
      this.pushStamp(
        anim.labelVi,
        anim.actorName && anim.targetName
          ? `${anim.actorName} ⇄ ${anim.targetName}`
          : undefined,
        "#38BDF8",
        anchors.center.x,
        stampY,
        nowMs + 120,
        2150
      );
      playUnoSfx("swap", soundEnabled);
    } else if (anim.kind === "SKIP_EVERYONE") {
      const hitAt = nowMs + 340;
      for (const sNo of anchors.orderedSeatNos) {
        if (sNo === anim.actorSeatNo) continue;
        const pos = anchors.seatPositions.get(sNo);
        if (!pos) continue;
        this.skipEmblems.push({
          x: pos.x,
          y: pos.y,
          color: "#FF66B5",
          startMs: hitAt,
          durationMs: 1400,
        });
        this.seatPulses.push({
          seatNo: sNo,
          color: "#FF66B5",
          startMs: hitAt,
          durationMs: 1400,
        });
      }
      this.rings.push({
        x: anchors.center.x,
        y: anchors.center.y,
        r0: 26,
        r1: Math.min(anchors.width * 0.42, 310),
        color: accentHex,
        startMs: hitAt,
        durationMs: 1050,
        lineW: 7,
      });
      this.pushStamp(
        anim.labelVi,
        "Mọi đối thủ mất lượt!",
        accentHex,
        anchors.center.x,
        stampY,
        nowMs + 140,
        1850
      );
      playUnoSfx("skip", soundEnabled);
    } else if (anim.kind === "FLIP_SIDE") {
      // Dramatic slow full-table flip Light <-> Dark!
      const toDark = anim.side === "dark";
      const flipStart = nowMs + 520;
      const flipDur = 1150;
      this.flipAnimStartMs = flipStart;
      this.flipAnimDurationMs = flipDur;
      this.orbitBoostEndMs = flipStart + flipDur;

      const waveColor1 = toDark ? "#E2298B" : "#F8E334";
      const waveColor2 = toDark ? "#3AE4F2" : "#D72600";
      this.rings.push({
        x: anchors.center.x,
        y: anchors.center.y,
        r0: 28,
        r1: Math.min(anchors.width * 0.48, 390),
        color: waveColor1,
        startMs: flipStart,
        durationMs: 1200,
        lineW: 9,
      });
      this.rings.push({
        x: anchors.center.x,
        y: anchors.center.y,
        r0: 20,
        r1: Math.min(anchors.width * 0.38, 300),
        color: waveColor2,
        startMs: flipStart + 180,
        durationMs: 1050,
        lineW: 6,
      });
      this.screenShakeEndMs = flipStart + 420;
      this.screenShakeMag = 6;
      this.pushStamp(
        anim.labelVi,
        toDark
          ? "Chế độ Mặt Tối: +5 • Cấm Tất Cả • Wild Rút Màu!"
          : "Quay lại Mặt Sáng: +1 • Skip • Wild +2!",
        toDark ? "#3AE4F2" : "#F8E334",
        anchors.center.x,
        stampY,
        nowMs + 160,
        2250
      );
      playUnoSfx("flip", soundEnabled);
    } else if (anim.kind === "SKIP") {
      const hitAt = nowMs + 340;
      this.skipEmblems.push({
        x: targetPos.x,
        y: targetPos.y,
        color: "#FF5252",
        startMs: hitAt,
        durationMs: 1350,
      });
      if (anim.targetSeatNo !== undefined) {
        this.seatPulses.push({
          seatNo: anim.targetSeatNo,
          color: "#FF5252",
          startMs: hitAt,
          durationMs: 1350,
        });
      }
      this.pushStamp(anim.labelVi, undefined, accentHex, anchors.center.x, stampY, nowMs + 160, 1700);
      playUnoSfx("skip", soundEnabled);
    } else if (anim.kind === "REVERSE") {
      const revStart = nowMs + 280;
      this.reverseSweeps.push({
        x: anchors.center.x,
        y: anchors.center.y,
        radius: Math.min(anchors.width * 0.24, 130),
        direction: anim.direction ?? 1,
        color: accentHex,
        startMs: revStart,
        durationMs: 1350,
      });
      this.orbitBoostEndMs = revStart + 1350;
      this.pushStamp(anim.labelVi, undefined, accentHex, anchors.center.x, stampY, nowMs + 140, 1700);
      playUnoSfx("reverse", soundEnabled);
    } else if (anim.kind === "CALL_UNO") {
      this.rings.push({
        x: actorPos.x,
        y: actorPos.y,
        r0: 22,
        r1: 112,
        color: "#F8E334",
        startMs: nowMs,
        durationMs: 1200,
        lineW: 7,
      });
      this.rings.push({
        x: actorPos.x,
        y: actorPos.y,
        r0: 14,
        r1: 86,
        color: "#D72600",
        startMs: nowMs + 160,
        durationMs: 1050,
        lineW: 5,
      });
      this.pushStamp(anim.labelVi, "CHỈ CÒN 1 LÁ BÀI!", "#F8E334", anchors.center.x, stampY, nowMs, 1850);
      playUnoSfx("uno", soundEnabled);
    } else if (anim.kind === "WD4_CHALLENGE_RESULT") {
      const n = Math.min(6, Math.max(4, anim.count ?? 4));
      for (let i = 0; i < n; i++) {
        this.flyingCards.push({
          card: null,
          bundleCount: 1,
          fromX: drawCx,
          fromY: drawCy,
          ctrlX: (drawCx + targetPos.x) * 0.5 + (i - (n - 1) / 2) * 24,
          ctrlY: Math.min(drawCy, targetPos.y) - 68,
          toX: targetPos.x,
          toY: targetPos.y,
          w: cw * 0.76,
          h: ch * 0.76,
          startMs: nowMs + 200 + i * 190,
          durationMs: 740,
          startRot: -0.2,
          endRot: 0.2,
          trailColor: anim.wasGuilty ? "#4ADE80" : "#FF5252",
        });
      }
      if (anim.targetSeatNo !== undefined) {
        this.seatPulses.push({
          seatNo: anim.targetSeatNo,
          color: anim.wasGuilty ? "#4ADE80" : "#FF5252",
          startMs: nowMs,
          durationMs: 1600,
        });
      }
      this.screenShakeEndMs = nowMs + 460;
      this.screenShakeMag = 7;
      this.pushStamp(
        anim.labelVi,
        undefined,
        anim.wasGuilty ? "#4ADE80" : "#FF5252",
        anchors.center.x,
        stampY,
        nowMs + 80,
        2150
      );
      playUnoSfx("penalty", soundEnabled);
    } else if (anim.kind === "ROUND_WIN" || anim.kind === "MATCH_WIN") {
      this.rings.push({
        x: anchors.center.x,
        y: anchors.center.y,
        r0: 30,
        r1: Math.min(anchors.width * 0.46, 360),
        color: "#F8E334",
        startMs: nowMs,
        durationMs: 1500,
        lineW: 8,
      });
      this.pushStamp(anim.labelVi, undefined, "#F8E334", anchors.center.x, stampY, nowMs, 2600);
      playUnoSfx("win", soundEnabled);
    } else if (anim.kind === "JUMP_IN") {
      this.rings.push({
        x: discardCx,
        y: discardCy,
        r0: 26,
        r1: 120,
        color: "#F8E334",
        startMs: nowMs + 220,
        durationMs: 950,
        lineW: 6,
      });
      this.pushStamp(anim.labelVi, undefined, "#F8E334", anchors.center.x, stampY, nowMs + 100, 1650);
      playUnoSfx("play", soundEnabled);
    } else {
      // Standard PLAY_CARD (including Wild +4 pending / Stacking +2 / Lá 7 pick)
      if (anim.card?.value === "wild_draw4") {
        this.rings.push({
          x: anchors.center.x,
          y: anchors.center.y,
          r0: 28,
          r1: Math.min(anchors.width * 0.42, 320),
          color: mainHex,
          startMs: nowMs + cardFlightDur * 0.75,
          durationMs: 1050,
          lineW: 7,
        });
      }
      this.pushStamp(anim.labelVi, undefined, accentHex, anchors.center.x, stampY, nowMs + 100, 1450);
      playUnoSfx(anim.card?.value === "wild_draw4" ? "wild" : "play", soundEnabled);
    }
  }

  private pushStamp(
    text: string,
    subText: string | undefined,
    color: string,
    x: number,
    y: number,
    startMs: number,
    durationMs: number
  ) {
    // Keep only the latest stamp centered so stamps never overlap on screen
    this.stamps = [{ text, subText, color, x, y, startMs, durationMs }];
  }

  public getShakeOffset(nowMs: number): { dx: number; dy: number } {
    if (nowMs >= this.screenShakeEndMs) return { dx: 0, dy: 0 };
    const rem = Math.max(0, (this.screenShakeEndMs - nowMs) / 420);
    const mag = this.screenShakeMag * rem;
    return {
      dx: (Math.random() - 0.5) * 2 * mag,
      dy: (Math.random() - 0.5) * 2 * mag,
    };
  }

  public render(ctx: CanvasRenderingContext2D, nowMs: number, width: number) {
    const fonts = getCanvasFontFamilies();

    // Prune expired seat pulses
    this.seatPulses = this.seatPulses.filter(
      (sp) => nowMs <= sp.startMs + sp.durationMs
    );

    // 1. Expanding Color Wave Rings (leave by thinning stroke width, zero blur!)
    this.rings = this.rings.filter((rg) => {
      const p = (nowMs - rg.startMs) / rg.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const e = easeOutCubic(p);
      const r = lerp(rg.r0, rg.r1, e);
      const lw = Math.max(0.6, rg.lineW * (1 - p) ** 1.15);
      ctx.save();
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = "#14141A";
      ctx.lineWidth = lw + 2.4;
      ctx.stroke();
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.restore();
      return true;
    });

    // 2. Curved Directional Route Arcs (for Rule 0 Rotate & Rule 7 Swap)
    this.arcs = this.arcs.filter((arc) => {
      const p = (nowMs - arc.startMs) / arc.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const lw = p > 0.78 ? Math.max(0.6, 5 * (1 - (p - 0.78) / 0.22)) : 5;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(arc.fromX, arc.fromY);
      ctx.quadraticCurveTo(arc.ctrlX, arc.ctrlY, arc.toX, arc.toY);
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -p * 110;
      ctx.strokeStyle = "#14141A";
      ctx.lineWidth = lw + 3;
      ctx.stroke();
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return true;
    });

    // 3. Reverse Twin Orbital Arrows
    this.reverseSweeps = this.reverseSweeps.filter((rv) => {
      const p = (nowMs - rv.startMs) / rv.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const e = easeInOutCubic(p);
      const baseAngle = e * Math.PI * 1.45 * rv.direction;
      const shrink = p > 0.75 ? Math.max(0.08, 1 - (p - 0.75) / 0.25) : 1;
      const span = 1.15 * shrink;
      ctx.save();
      ctx.translate(rv.x, rv.y);
      for (let k = 0; k < 2; k++) {
        const a0 = baseAngle + k * Math.PI;
        const a1 = a0 + span * rv.direction;
        ctx.beginPath();
        ctx.arc(0, 0, rv.radius, a0, a1, rv.direction === -1);
        ctx.strokeStyle = "#14141A";
        ctx.lineWidth = 11 * shrink;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.strokeStyle = rv.color;
        ctx.lineWidth = 6.5 * shrink;
        ctx.stroke();

        // Arrowhead at tip a1
        const tipX = Math.cos(a1) * rv.radius;
        const tipY = Math.sin(a1) * rv.radius;
        const tang = a1 + (rv.direction === 1 ? Math.PI / 2 : -Math.PI / 2);
        ctx.save();
        ctx.translate(tipX, tipY);
        ctx.rotate(tang);
        ctx.scale(shrink, shrink);
        ctx.beginPath();
        ctx.moveTo(13, 0);
        ctx.lineTo(-7, -9);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-7, 9);
        ctx.closePath();
        ctx.fillStyle = rv.color;
        ctx.strokeStyle = "#14141A";
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return true;
    });

    // 4. Slow Graceful Flying Cards & Fanned Hand Bundles
    this.flyingCards = this.flyingCards.filter((fc) => {
      const p = (nowMs - fc.startMs) / fc.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const e = easeInOutCubic(p);
      const u = 1 - e;
      const x = u * u * fc.fromX + 2 * u * e * fc.ctrlX + e * e * fc.toX;
      const y = u * u * fc.fromY + 2 * u * e * fc.ctrlY + e * e * fc.toY;
      const rot = lerp(fc.startRot, fc.endRot, e);
      const lift = Math.sin(e * Math.PI);
      const sc = fc.isDiscardLanding
        ? 0.94 + lift * 0.28
        : 0.88 + lift * 0.24;

      // Ground drop shadow underneath flying card for 3D table depth!
      ctx.save();
      ctx.translate(x + 6 + lift * 10, y + 10 + lift * 18);
      ctx.rotate(rot);
      ctx.scale(sc * 0.94, sc * 0.94);
      drawRoundedRect(ctx, -fc.w / 2, -fc.h / 2, fc.w, fc.h, Math.max(6, fc.w * 0.095));
      ctx.fillStyle = "rgba(8, 7, 14, 0.45)";
      ctx.fill();
      ctx.restore();

      // Main card or 3-card fanned hand bundle
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      if (fc.card) {
        drawUnoCard2D(ctx, -fc.w / 2, -fc.h / 2, fc.w, fc.h, fc.card, {
          side: fc.side,
          highlighted: lift > 0.2,
          activeGlowColor: fc.trailColor ?? "#F8E334",
        });
      } else if (fc.bundleCount > 1) {
        for (let b = -1; b <= 1; b++) {
          ctx.save();
          ctx.translate(b * 10, Math.abs(b) * 3);
          ctx.rotate(b * 0.17);
          drawUnoCardBack2D(
            ctx,
            -fc.w / 2,
            -fc.h / 2,
            fc.w,
            fc.h,
            fc.backVariant ?? this.defaultBackVariant
          );
          ctx.restore();
        }
      } else {
        drawUnoCardBack2D(
          ctx,
          -fc.w / 2,
          -fc.h / 2,
          fc.w,
          fc.h,
          fc.backVariant ?? this.defaultBackVariant
        );
      }
      ctx.restore();
      return true;
    });

    // 5. Bold Skip Prohibition Emblem over Skipped Player Seat
    this.skipEmblems = this.skipEmblems.filter((sk) => {
      const p = (nowMs - sk.startMs) / sk.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      let sc = 1;
      if (p < 0.18) sc = lerp(0.2, 1.18, easeOutCubic(p / 0.18));
      else if (p < 0.3) sc = lerp(1.18, 1, (p - 0.18) / 0.12);
      else if (p > 0.78) sc = Math.max(0.05, 1 - ((p - 0.78) / 0.22) ** 2);

      const r = 24;
      ctx.save();
      ctx.translate(sk.x, sk.y);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = "#1A1826";
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#14141A";
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = sk.color;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.68, -r * 0.68);
      ctx.lineTo(r * 0.68, r * 0.68);
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#14141A";
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.lineWidth = 4.8;
      ctx.strokeStyle = sk.color;
      ctx.stroke();
      ctx.restore();
      return true;
    });

    // 6. Crisp Cel-Shaded Comic Action Stamps (pop in smoothly, hold, shrink out)
    this.stamps = this.stamps.filter((st) => {
      const p = (nowMs - st.startMs) / st.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      let sc = 1;
      if (p < 0.14) sc = lerp(0.55, 1.08, easeOutCubic(p / 0.14));
      else if (p < 0.24) sc = lerp(1.08, 1, (p - 0.14) / 0.1);
      else if (p > 0.84) sc = Math.max(0.05, 1 - ((p - 0.84) / 0.16) ** 2);

      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(-0.025);
      ctx.scale(sc, sc);
      const fontSize = Math.min(16, Math.max(11.5, Math.round(width * 0.02)));
      ctx.font = `900 ${fontSize}px ${fonts.sans}`;
      const tw = ctx.measureText(st.text).width;
      const subW = st.subText ? ctx.measureText(st.subText).width * 0.78 : 0;
      const bw = Math.min(width - 28, Math.max(tw, subW) + 32);
      const bh = st.subText ? fontSize + 32 : fontSize + 18;

      drawRoundedRect(ctx, -bw / 2 + 4, -bh / 2 + 5, bw, bh, 12);
      ctx.fillStyle = "#14141A";
      ctx.fill();

      drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 12);
      ctx.fillStyle = "#1A1826";
      ctx.fill();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = st.color;
      ctx.fillText(st.text, 0, st.subText ? -6 : 1, bw - 16);

      if (st.subText) {
        ctx.font = `800 ${Math.max(10, fontSize - 4)}px ${fonts.sans}`;
        ctx.fillStyle = "#FFF8DC";
        ctx.fillText(st.subText, 0, 10, bw - 16);
      }
      ctx.restore();
      return true;
    });
  }
}

function toPage(canvasEl: HTMLCanvasElement, cx: number, cy: number) {
  const r = canvasEl.getBoundingClientRect();
  return { x: r.left + window.scrollX + cx, y: r.top + window.scrollY + cy };
}

function clampSfxY(pageY: number, above: number, below: number): number {
  return pageY - window.scrollY < 108 ? pageY + below : pageY - above;
}

/**
 * Fires synced UNO Arcade-Comic SakugaFX cuts timed to the slow action queue
 * (max 1 manga word per hit; gentler, longer durations for easy reading).
 */
export function fireUnoSakugaAnim(
  anim: UnoLastAnim,
  anchors: UnoTableAnchors,
  canvasEl: HTMLCanvasElement | null
) {
  const fx = getSakugaFX();
  if (!fx || fx.calm || !canvasEl) return;

  const center = toPage(canvasEl, anchors.center.x, anchors.center.y);
  const discard = toPage(
    canvasEl,
    anchors.discardPile.x + anchors.discardPile.w * 0.5,
    anchors.discardPile.y + anchors.discardPile.h * 0.5
  );
  const drawPt = toPage(
    canvasEl,
    anchors.drawPile.x + anchors.drawPile.w * 0.5,
    anchors.drawPile.y + anchors.drawPile.h * 0.5
  );
  const actorLocal = anchors.seatPositions.get(anim.actorSeatNo) ?? anchors.center;
  const targetLocal =
    anim.targetSeatNo !== undefined
      ? anchors.seatPositions.get(anim.targetSeatNo) ?? anchors.center
      : anchors.center;
  const actor = toPage(canvasEl, actorLocal.x, actorLocal.y);
  const target = toPage(canvasEl, targetLocal.x, targetLocal.y);
  const colorHex = (anim.color ? UNO_COLOR_HEX[anim.color]?.light : undefined) ?? "#F8E334";

  switch (anim.kind) {
    case "ROTATE_HANDS":
      // Rule 0: Slow dramatic table-wide rotation cut!
      fx.later(360, () => {
        fx.donut(center.x, center.y, { r: 54, vx: 0, vy: -10, life: 0.92, tilt: 0.3 });
        fx.burst(center.x, center.y, { r: 68, spikes: 13, life: 0.58 });
        fx.sfx("gogo", center.x, clampSfxY(center.y, 76, 62), {
          size: 110,
          col: "#F8E334",
          edge: "#14141A",
          life: 1.35,
        });
      });
      fx.later(620, () => {
        fx.kira(center.x - 84, center.y - 26, { r: 10, life: 0.72, col: "#F8E334" });
        fx.kira(center.x + 84, center.y + 20, { r: 10, life: 0.72, col: "#D72600" });
      });
      break;

    case "SWAP_HANDS":
      // Rule 7: Crisscross hand swap cut timed to the crossing bundles!
      fx.later(340, () => {
        fx.slash(center.x, center.y, { len: 160, ang: -0.38, thick: 14, life: 0.58, col: "#1E71E0" });
        fx.slash(center.x, center.y, { len: 160, ang: 0.38, thick: 14, life: 0.58, col: "#F8E334" });
        fx.sfx("shu", center.x, clampSfxY(center.y, 74, 60), {
          size: 98,
          col: "#38BDF8",
          edge: "#14141A",
          life: 1.15,
        });
      });
      fx.later(560, () => {
        fx.shards(center.x, center.y, { n: 7, speed: 170, size: 5.5, life: 0.8 });
      });
      break;

    case "DRAW_PENALTY":
    case "CATCH_UNO":
    case "WD4_CHALLENGE_RESULT":
      fx.later(320, () => {
        fx.burst(target.x, target.y, { r: 62, spikes: 13, life: 0.56 });
        fx.slash(target.x, target.y, { len: 130, ang: -0.45, thick: 14, life: 0.52, col: "#D72600" });
        fx.sfx("don", center.x, clampSfxY(center.y, 74, 60), {
          size: 102,
          col: anim.wasGuilty ? "#4ADE80" : "#FF3B30",
          edge: "#14141A",
          life: 1.15,
        });
      });
      fx.later(520, () => {
        fx.shards(target.x, target.y, { n: 8, speed: 175, size: 5.5, life: 0.78 });
        fx.puff(target.x, target.y + 20, { size: 11, n: 4, vx: 0, vy: -10, life: 0.72 });
      });
      break;

    case "FLIP_SIDE": {
      const toDark = anim.side === "dark";
      fx.later(520, () => {
        fx.donut(center.x, center.y, { r: 58, vx: 0, vy: -10, life: 0.95, tilt: 0.3 });
        fx.burst(center.x, center.y, { r: 76, spikes: 14, life: 0.62 });
        fx.sfx("gogo", center.x, clampSfxY(center.y, 76, 62), {
          size: 112,
          col: toDark ? "#3AE4F2" : "#F8E334",
          edge: "#14141A",
          life: 1.35,
        });
      });
      fx.later(780, () => {
        fx.kira(center.x - 86, center.y - 26, {
          r: 11,
          life: 0.75,
          col: toDark ? "#FF66B5" : "#F8E334",
        });
        fx.kira(center.x + 86, center.y + 20, {
          r: 11,
          life: 0.75,
          col: toDark ? "#B87CFF" : "#D72600",
        });
      });
      break;
    }

    case "SKIP_EVERYONE":
      fx.later(340, () => {
        fx.burst(center.x, center.y, { r: 62, spikes: 13, life: 0.56 });
        fx.sfx("zuza", center.x, clampSfxY(center.y, 70, 56), {
          size: 94,
          col: colorHex,
          edge: "#14141A",
          life: 1.15,
        });
      });
      break;

    case "SKIP":
      fx.later(340, () => {
        fx.slash(target.x, target.y, { len: 112, ang: -0.6, thick: 13, life: 0.52, col: colorHex });
        fx.sfx("zuza", center.x, clampSfxY(center.y, 68, 56), {
          size: 86,
          col: colorHex,
          edge: "#14141A",
          life: 1.05,
        });
      });
      break;

    case "REVERSE":
      fx.later(280, () => {
        fx.donut(center.x, center.y, { r: 42, vx: 0, vy: -9, life: 0.78, tilt: 0.35 });
        fx.sfx("shu", center.x, clampSfxY(center.y, 68, 56), {
          size: 88,
          col: colorHex,
          edge: "#14141A",
          life: 1.05,
        });
      });
      break;

    case "WILD_COLOR":
      fx.later(anim.card ? 560 : 80, () => {
        fx.burst(center.x, center.y, { r: 62, spikes: 12, life: 0.54 });
        fx.kira(center.x - 56, center.y - 26, { r: 9, life: 0.68, col: colorHex });
        fx.kira(center.x + 56, center.y + 22, { r: 9, life: 0.68, col: "#F8E334" });
      });
      break;

    case "CALL_UNO":
      fx.burst(actor.x, actor.y, { r: 62, spikes: 13, life: 0.58 });
      fx.sfx("don", center.x, clampSfxY(center.y, 70, 56), {
        size: 110,
        col: "#F8E334",
        edge: "#14141A",
        life: 1.25,
      });
      break;

    case "JUMP_IN":
      fx.later(420, () => {
        fx.burst(discard.x, discard.y, { r: 54, spikes: 12, life: 0.5 });
        fx.sfx("shu", discard.x, clampSfxY(discard.y, 64, 54), {
          size: 88,
          col: "#F8E334",
          edge: "#14141A",
          life: 1.0,
        });
      });
      break;

    case "ROUND_WIN":
    case "MATCH_WIN":
      fx.burst(center.x, center.y, { r: 96, spikes: 15, life: 0.68 });
      fx.sfx("don", center.x, center.y - 32, {
        size: 128,
        col: "#F8E334",
        edge: "#14141A",
        life: 1.45,
      });
      fx.later(220, () => {
        fx.shards(center.x, center.y, { n: 12, speed: 210, size: 6.5, life: 1.05 });
        fx.kira(center.x - 86, center.y - 44, { r: 12, life: 0.85, col: "#F8E334" });
        fx.kira(center.x + 86, center.y - 32, { r: 12, life: 0.85, col: "#D72600" });
      });
      break;

    case "DRAW_CARD":
      fx.ticks(drawPt.x, drawPt.y - 24, {
        dir: -Math.PI / 2,
        n: 4,
        r: 20,
        len: 11,
        fan: 0.55,
        life: 0.5,
      });
      break;

    case "PLAY_CARD":
      fx.later(620, () => {
        fx.ring(discard.x, discard.y, { rx: 48, ry: 60, life: 0.54, w: 3.5 });
        fx.kira(discard.x + 34, discard.y - 36, { r: 8, life: 0.62, col: colorHex });
      });
      break;

    case "PASS_TURN":
      fx.puff(actor.x, actor.y - 12, { size: 9, n: 3, vx: 0, vy: -10, life: 0.55 });
      break;
  }
}

export function fireUnoCanvasTap(
  kind: "card" | "draw" | "swap_target" | "sort",
  canvasEl: HTMLCanvasElement | null,
  cx: number,
  cy: number
) {
  const fx = getSakugaFX();
  if (!fx || fx.calm || !canvasEl) return;
  const { x, y } = toPage(canvasEl, cx, cy);
  if (kind === "card") {
    fx.ticks(x, y - 34, { dir: -Math.PI / 2, n: 4, r: 16, len: 9, fan: 0.5, life: 0.45 });
    fx.kira(x + 26, y - 32, { r: 7, life: 0.52, col: "#F8E334" });
  } else if (kind === "draw") {
    fx.puff(x, y + 26, { size: 8, n: 3, vx: 0, vy: 8, life: 0.5 });
  } else if (kind === "swap_target") {
    fx.ring(x, y, { rx: 46, ry: 32, life: 0.52, w: 3.5 });
  } else if (kind === "sort") {
    fx.lines(x - 24, y, { n: 5, dir: Math.PI, len: 30, spread: 14, life: 0.42 });
    fx.sfx("shu", x, clampSfxY(y, 34, 36), { size: 48, col: "#F8E334", edge: "#14141A", life: 0.72 });
  }
}
