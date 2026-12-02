import { drawRoundedRect, getCanvasFontFamilies, lerp } from "@/canvas/engine";
import {
  drawTtrTrainCard2D,
  type TtrRouteSegmentGeom,
} from "@/canvas/ticket-to-ride-art";
import {
  TTR_PLAYER_COLOR_HEX,
  type TtrAnimRecord,
  type TtrCardColor,
} from "@/cartridges/ticket-to-ride";

export type TtrSfxKind =
  | "select"
  | "draw"
  | "claim"
  | "flush"
  | "ticket"
  | "final"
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

export function playTtrSfx(kind: TtrSfxKind, enabled: boolean, points = 2) {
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
          Math.max(40, f1),
          t0 + offset + dur
        );
      }
      g.gain.setValueAtTime(0.0001, t0 + offset);
      g.gain.linearRampToValueAtTime(vol, t0 + offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + dur + 0.02);
    };

    switch (kind) {
      case "select":
        tone("sine", 780, 1020, 0, 0.07, 0.05);
        break;
      case "draw":
        tone("triangle", 340, 520, 0, 0.11, 0.065);
        break;
      case "claim": {
        // Metallic rail-lock + celebratory chime scaled by route points
        const boost = Math.min(12, points) * 28;
        tone("square", 220, 160, 0, 0.08, 0.04);
        tone("triangle", 440 + boost, 660 + boost, 0.06, 0.18, 0.085);
        tone("sine", 880 + boost, 1100 + boost, 0.14, 0.22, 0.06);
        break;
      }
      case "flush":
        // Steam train double whistle
        tone("triangle", 587.33, 587.33, 0, 0.18, 0.075);
        tone("triangle", 739.99, 739.99, 0.2, 0.26, 0.075);
        break;
      case "ticket":
        tone("sine", 620, 880, 0, 0.12, 0.06);
        break;
      case "final":
        tone("triangle", 659.25, 659.25, 0, 0.18, 0.09);
        tone("triangle", 523.25, 523.25, 0.2, 0.22, 0.09);
        tone("triangle", 659.25, 659.25, 0.42, 0.35, 0.09);
        break;
      case "win":
        tone("triangle", 523.25, 523.25, 0, 0.16, 0.09);
        tone("triangle", 659.25, 659.25, 0.14, 0.16, 0.09);
        tone("triangle", 783.99, 783.99, 0.28, 0.18, 0.09);
        tone("triangle", 1046.5, 1046.5, 0.44, 0.48, 0.11);
        break;
    }
  } catch {
    // ignore WebAudio restrictions
  }
}

export interface TtrFxAnchors {
  deckPos: { x: number; y: number };
  faceUpSlotPos: (slotIdx: number) => { x: number; y: number };
  seatPos: (seatNo: number) => { x: number; y: number };
  routeSegments: (routeId: string) => TtrRouteSegmentGeom[];
  cardW: number;
  cardH: number;
}

interface FlyingCard {
  color: TtrCardColor | "back";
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
}

interface RoutePop {
  text: string;
  color: string;
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
}

interface ShimmerRing {
  x: number;
  y: number;
  r0: number;
  r1: number;
  color: string;
  startMs: number;
  durationMs: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export class TtrFxEngine {
  private lastSeenAnimId = 0;
  private queue: TtrAnimRecord[] = [];
  private nextSlotMs = 0;
  private flyingCards: FlyingCard[] = [];
  private pops: RoutePop[] = [];
  private rings: ShimmerRing[] = [];
  private banner: { text: string; accent: string; untilMs: number } | null =
    null;

  reset() {
    this.lastSeenAnimId = 0;
    this.queue = [];
    this.nextSlotMs = 0;
    this.flyingCards = [];
    this.pops = [];
    this.rings = [];
    this.banner = null;
  }

  ingestAnims(recentAnims: TtrAnimRecord[]) {
    if (recentAnims.length === 0) return;
    const latestId = recentAnims[recentAnims.length - 1].id;
    if (this.lastSeenAnimId === 0 || latestId < this.lastSeenAnimId) {
      this.lastSeenAnimId = latestId;
      return;
    }
    const fresh = recentAnims.filter((a) => a.id > this.lastSeenAnimId);
    if (fresh.length === 0) return;
    this.lastSeenAnimId = latestId;
    this.queue.push(...fresh.slice(-16));
  }

  isQueueBusy(nowMs: number): boolean {
    if (this.queue.length > 0) return true;
    if (nowMs < this.nextSlotMs) return true;
    if (this.flyingCards.some((c) => nowMs < c.startMs + c.durationMs)) {
      return true;
    }
    return false;
  }

  getActiveBanner(nowMs: number): { text: string; accent: string } | null {
    if (!this.banner || nowMs > this.banner.untilMs) return null;
    return { text: this.banner.text, accent: this.banner.accent };
  }

  step(nowMs: number, anchors: TtrFxAnchors, soundEnabled: boolean) {
    if (this.queue.length > 0 && nowMs >= this.nextSlotMs) {
      const anim = this.queue.shift()!;
      this.triggerAnim(anim, nowMs, anchors, soundEnabled);
    }

    this.flyingCards = this.flyingCards.filter(
      (c) => nowMs < c.startMs + c.durationMs + 40
    );
    this.pops = this.pops.filter((p) => nowMs < p.startMs + p.durationMs + 40);
    this.rings = this.rings.filter((r) => nowMs < r.startMs + r.durationMs + 40);
  }

  private triggerAnim(
    anim: TtrAnimRecord,
    nowMs: number,
    anchors: TtrFxAnchors,
    soundEnabled: boolean
  ) {
    if (anim.kind === "DRAW_CARD") {
      const dur = 480;
      this.nextSlotMs = nowMs + 500;
      this.banner = {
        text: anim.labelVi,
        accent: "#38BDF8",
        untilMs: nowMs + 1250,
      };
      playTtrSfx("draw", soundEnabled);

      const src =
        anim.fromSlot === "deck" || anim.fromSlot === undefined
          ? anchors.deckPos
          : anchors.faceUpSlotPos(anim.fromSlot);
      const dst = anchors.seatPos(anim.actorSeatNo);

      this.flyingCards.push({
        color: anim.cardColor ?? "back",
        fromX: src.x,
        fromY: src.y,
        ctrlX: (src.x + dst.x) / 2,
        ctrlY: Math.min(src.y, dst.y) - 42,
        toX: dst.x,
        toY: dst.y,
        w: Math.max(36, Math.min(58, anchors.cardW)),
        h: Math.max(24, Math.min(40, anchors.cardH)),
        startMs: nowMs,
        durationMs: dur,
      });
      return;
    }

    if (anim.kind === "CLAIM_ROUTE" && anim.routeId) {
      const segs = anchors.routeSegments(anim.routeId);
      const accent = anim.playerColor
        ? TTR_PLAYER_COLOR_HEX[anim.playerColor]
        : "#FACC15";
      this.nextSlotMs = nowMs + 640;
      this.banner = {
        text: anim.labelVi,
        accent,
        untilMs: nowMs + 1550,
      };
      playTtrSfx("claim", soundEnabled, anim.points ?? 2);

      segs.forEach((seg, idx) => {
        this.rings.push({
          x: seg.cx,
          y: seg.cy,
          r0: 5,
          r1: 28,
          color: accent,
          startMs: nowMs + idx * 65,
          durationMs: 420,
        });
      });

      if (segs.length > 0 && (anim.points ?? 0) > 0) {
        const mid = segs[Math.floor(segs.length / 2)];
        this.pops.push({
          text: `+${anim.points}`,
          color: "#FDE047",
          x: mid.cx,
          y: mid.cy - 10,
          startMs: nowMs + 120,
          durationMs: 1000,
        });
      }
      return;
    }

    if (anim.kind === "LOCO_FLUSH") {
      this.nextSlotMs = nowMs + 650;
      this.banner = {
        text: anim.labelVi,
        accent: "#F59E0B",
        untilMs: nowMs + 1800,
      };
      playTtrSfx("flush", soundEnabled);
      return;
    }

    if (anim.kind === "DRAW_TICKETS" || anim.kind === "KEEP_TICKETS") {
      this.nextSlotMs = nowMs + 420;
      this.banner = {
        text: anim.labelVi,
        accent: "#FDE047",
        untilMs: nowMs + 1250,
      };
      playTtrSfx("ticket", soundEnabled);
      return;
    }

    if (anim.kind === "FINAL_ROUND") {
      this.nextSlotMs = nowMs + 750;
      this.banner = {
        text: anim.labelVi,
        accent: "#FB7185",
        untilMs: nowMs + 2500,
      };
      playTtrSfx("final", soundEnabled);
      return;
    }

    if (anim.kind === "MATCH_OVER") {
      this.nextSlotMs = nowMs + 820;
      this.banner = {
        text: anim.labelVi,
        accent: "#FACC15",
        untilMs: nowMs + 2600,
      };
      playTtrSfx("win", soundEnabled);
    }
  }

  render(ctx: CanvasRenderingContext2D, nowMs: number) {
    for (const ring of this.rings) {
      const p = (nowMs - ring.startMs) / ring.durationMs;
      if (p < 0 || p > 1) continue;
      const r = lerp(ring.r0, ring.r1, easeOutCubic(p));
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(1.5, 4 * (1 - p));
      ctx.stroke();
      ctx.restore();
    }

    for (const card of this.flyingCards) {
      const p = (nowMs - card.startMs) / card.durationMs;
      if (p < 0 || p > 1) continue;
      const t = easeOutCubic(p);
      const inv = 1 - t;
      const x =
        inv * inv * card.fromX + 2 * inv * t * card.ctrlX + t * t * card.toX;
      const y =
        inv * inv * card.fromY + 2 * inv * t * card.ctrlY + t * t * card.toY;
      drawTtrTrainCard2D(ctx, card.color, x - card.w / 2, y - card.h / 2, card.w, card.h);
    }

    const { sans } = getCanvasFontFamilies();
    for (const pop of this.pops) {
      const p = (nowMs - pop.startMs) / pop.durationMs;
      if (p < 0 || p > 1) continue;
      const y = pop.y - easeOutCubic(p) * 34;
      const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 18px ${sans}`;
      const tw = ctx.measureText(pop.text).width;
      drawRoundedRect(ctx, pop.x - tw / 2 - 10, y - 14, tw + 20, 26, 13);
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.fill();
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = pop.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pop.text, pop.x, y - 1);
      ctx.restore();
    }
  }
}
