import { drawRoundedRect, getCanvasFontFamilies, lerp } from "@/canvas/engine";
import { drawIkCard2D } from "@/canvas/imploding-kittens-art";
import {
  IK_CARD_META,
  type IkCard,
  type IkLastAnim,
} from "@/cartridges/imploding-kittens";

export interface IkTableAnchors {
  width: number;
  height: number;
  drawPile: { x: number; y: number; w: number; h: number };
  discardPile: { x: number; y: number; w: number; h: number };
  center: { x: number; y: number };
  seatPositions: Map<number, { x: number; y: number }>;
  dockTopY?: number;
  oppBottomY?: number;
}

export type IkParticleKind =
  | "fire"
  | "smoke"
  | "spark"
  | "star"
  | "vortex"
  | "confetti"
  | "heart";

export interface IkParticle {
  kind: IkParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX?: number;
  targetY?: number;
  radius: number;
  growRate: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
}

export interface FlyingIkCardFx {
  card: IkCard | null;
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
  peakScale: number;
  flip3D?: boolean;
  glowColor?: string;
}

export interface ShockwaveRingFx {
  x: number;
  y: number;
  startR: number;
  endR: number;
  color: string;
  lineWidth: number;
  startMs: number;
  durationMs: number;
}

export interface BeamFx {
  kind: "lightning" | "laser" | "tether";
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  startMs: number;
  durationMs: number;
  seed: number;
}

export interface ComicStampFx {
  title: string;
  subtitle?: string;
  color: string;
  bgHex: string;
  x: number;
  y: number;
  tiltRad: number;
  startMs: number;
  durationMs: number;
}

export interface ScreenFlashFx {
  color: string;
  maxAlpha: number;
  startMs: number;
  durationMs: number;
}

export interface ShuffleRiffleFx {
  startMs: number;
  durationMs: number;
}

export interface ReverseSwirlFx {
  direction: 1 | -1;
  startMs: number;
  durationMs: number;
}

export interface ComicBlastFx {
  kind: "explode" | "implode" | "black_hole" | "defuse_alert";
  x: number;
  y: number;
  maxRadius: number;
  startMs: number;
  durationMs: number;
}

export interface FavorCatPawFx {
  actorSeatNo: number;
  fromBottom: boolean;
  anchorX: number;
  baseY: number;
  peakY: number;
  scale: number;
  startMs: number;
  retractStartMs: number | null;
  lastHeartMs: number;
}

export class ImplodingKittensFxEngine {
  particles: IkParticle[] = [];
  flyingCards: FlyingIkCardFx[] = [];
  rings: ShockwaveRingFx[] = [];
  blasts: ComicBlastFx[] = [];
  beams: BeamFx[] = [];
  activeFavorPaw: FavorCatPawFx | null = null;
  stamps: ComicStampFx[] = [];
  flashes: ScreenFlashFx[] = [];
  shuffleRiffle: ShuffleRiffleFx | null = null;
  reverseSwirl: ReverseSwirlFx | null = null;
  discardPopUntilMs = 0;
  discardPopStartMs = 0;
  shake = { endMs: 0, durationMs: 1, intensity: 0 };

  triggerShake(nowMs: number, intensity: number, durationMs: number) {
    if (intensity >= this.shake.intensity || nowMs >= this.shake.endMs) {
      this.shake = { endMs: nowMs + durationMs, durationMs, intensity };
    }
  }

  getShakeOffset(nowMs: number): { dx: number; dy: number } {
    if (nowMs >= this.shake.endMs) return { dx: 0, dy: 0 };
    const rem = Math.max(0, (this.shake.endMs - nowMs) / this.shake.durationMs);
    const mag = this.shake.intensity * rem * rem;
    return {
      dx: (Math.random() - 0.5) * 2 * mag,
      dy: (Math.random() - 0.5) * 2 * mag,
    };
  }

  getDiscardPopScale(nowMs: number): number {
    if (nowMs >= this.discardPopUntilMs || this.discardPopUntilMs <= this.discardPopStartMs) {
      return 1;
    }
    const p = (nowMs - this.discardPopStartMs) / (this.discardPopUntilMs - this.discardPopStartMs);
    return 1 + Math.sin(p * Math.PI) * 0.16;
  }

  triggerDiscardPop(nowMs: number, delayMs = 260) {
    this.discardPopStartMs = nowMs + delayMs;
    this.discardPopUntilMs = nowMs + delayMs + 280;
  }

  spawnFlash(nowMs: number, color: string, maxAlpha = 0.42, durationMs = 380) {
    this.flashes.push({ color, maxAlpha, startMs: nowMs, durationMs });
  }

  spawnRing(
    nowMs: number,
    x: number,
    y: number,
    startR: number,
    endR: number,
    color: string,
    lineWidth = 4,
    durationMs = 560
  ) {
    this.rings.push({
      x,
      y,
      startR,
      endR,
      color,
      lineWidth,
      startMs: nowMs,
      durationMs,
    });
  }

  spawnBlast(
    nowMs: number,
    kind: ComicBlastFx["kind"],
    x: number,
    y: number,
    maxRadius = 155,
    durationMs = 950
  ) {
    this.blasts.push({
      kind,
      x,
      y,
      maxRadius,
      startMs: nowMs,
      durationMs,
    });
  }

  spawnStamp(
    nowMs: number,
    title: string,
    color: string,
    x: number,
    y: number,
    options?: {
      subtitle?: string;
      bgHex?: string;
      tiltRad?: number;
      durationMs?: number;
    }
  ) {
    // Keep at most 2 active stamps so center never gets cluttered
    if (this.stamps.length >= 2) {
      this.stamps.shift();
    }
    this.stamps.push({
      title,
      subtitle: options?.subtitle,
      color,
      bgHex: options?.bgHex ?? "rgba(9, 13, 22, 0.94)",
      x,
      y,
      tiltRad: options?.tiltRad ?? (Math.random() - 0.5) * 0.14,
      startMs: nowMs,
      durationMs: options?.durationMs ?? 1550,
    });
  }

  spawnFlyingCard(fx: FlyingIkCardFx) {
    this.flyingCards.push(fx);
  }

  spawnBeam(
    nowMs: number,
    kind: "lightning" | "laser" | "tether",
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: string,
    durationMs = 640
  ) {
    this.beams.push({
      kind,
      fromX,
      fromY,
      toX,
      toY,
      color,
      startMs: nowMs,
      durationMs,
      seed: Math.floor(Math.random() * 10000),
    });
  }

  syncActiveFavorPaw(
    favorActorSeatNo: number | null,
    anchors: IkTableAnchors,
    viewerSeatNo: number | null,
    nowMs: number
  ) {
    if (favorActorSeatNo === null) {
      if (this.activeFavorPaw && this.activeFavorPaw.retractStartMs === null) {
        this.activeFavorPaw.retractStartMs = nowMs;
      }
      return;
    }

    const isViewerBegging = favorActorSeatNo === viewerSeatNo;
    const pawScale = Math.max(
      0.56,
      Math.min(1, Math.min(anchors.width / 540, anchors.height / 480))
    );
    const dockTopY =
      anchors.dockTopY ??
      anchors.height -
        Math.max(176, Math.min(220, Math.round(anchors.height * 0.28))) -
        6;
    const oppBottomY = anchors.oppBottomY ?? 122;
    const actorPos =
      anchors.seatPositions.get(favorActorSeatNo) ?? anchors.center;
    const marginX = Math.round(92 * pawScale);
    const anchorX = isViewerBegging
      ? anchors.center.x
      : Math.max(marginX, Math.min(anchors.width - marginX, actorPos.x));
    const baseY = isViewerBegging ? dockTopY + 6 : oppBottomY;
    // Short stubby forearm scaled proportionally to screen dimensions!
    const reachOffset = Math.round(94 * pawScale);
    const peakY = isViewerBegging ? baseY - reachOffset : baseY + reachOffset;

    if (
      !this.activeFavorPaw ||
      this.activeFavorPaw.actorSeatNo !== favorActorSeatNo ||
      this.activeFavorPaw.retractStartMs !== null
    ) {
      this.activeFavorPaw = {
        actorSeatNo: favorActorSeatNo,
        fromBottom: isViewerBegging,
        anchorX,
        baseY,
        peakY,
        scale: pawScale,
        startMs: nowMs,
        retractStartMs: null,
        lastHeartMs: nowMs,
      };
      this.spawnHearts(anchorX, peakY - (isViewerBegging ? 16 : -16), 10);
    } else {
      // Keep position responsive on window resize and emit periodic pleading hearts!
      this.activeFavorPaw.fromBottom = isViewerBegging;
      this.activeFavorPaw.anchorX = anchorX;
      this.activeFavorPaw.baseY = baseY;
      this.activeFavorPaw.peakY = peakY;
      this.activeFavorPaw.scale = pawScale;
      if (nowMs - this.activeFavorPaw.lastHeartMs > 680) {
        this.activeFavorPaw.lastHeartMs = nowMs;
        this.spawnHearts(anchorX, peakY - (isViewerBegging ? 18 : -18), 3);
      }
    }
  }

  spawnHearts(x: number, y: number, count = 12) {
    const colors = ["#f472b6", "#fb7185", "#fda4af", "#fbcfe8"];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: "heart",
        x: x + (Math.random() - 0.5) * 64,
        y: y + (Math.random() - 0.5) * 32,
        vx: (Math.random() - 0.5) * 42,
        vy: -40 - Math.random() * 65,
        radius: 5 + Math.random() * 4.5,
        growRate: 0.6,
        color: colors[i % colors.length],
        rot: (Math.random() - 0.5) * 0.4,
        vrot: (Math.random() - 0.5) * 1.4,
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.6,
      });
    }
  }

  spawnExplosion(x: number, y: number, count = 64) {
    const firePalette = ["#fef08a", "#fb923c", "#ef4444", "#dc2626", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 240;
      const isSmoke = i % 4 === 0;
      const isSpark = i % 3 === 0;
      this.particles.push({
        kind: isSmoke ? "smoke" : isSpark ? "spark" : "fire",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isSmoke ? 25 : 0),
        radius: isSmoke ? 9 + Math.random() * 10 : isSpark ? 2.5 + Math.random() * 2.5 : 5 + Math.random() * 7,
        growRate: isSmoke ? 22 : isSpark ? -2 : 8,
        color: isSmoke
          ? "rgba(71, 85, 105, 0.78)"
          : firePalette[i % firePalette.length],
        rot: ang,
        vrot: (Math.random() - 0.5) * 6,
        life: isSmoke ? 0.85 + Math.random() * 0.5 : 0.45 + Math.random() * 0.5,
        maxLife: isSmoke ? 1.35 : 0.95,
      });
    }
  }

  spawnLeftBlastStream(
    y: number,
    palette = ["#fef08a", "#fb923c", "#ef4444", "#ffffff"],
    count = 28
  ) {
    for (let i = 0; i < count; i++) {
      const spreadY = (Math.random() - 0.5) * 66;
      const vx = 260 + Math.random() * 440;
      const vy = (Math.random() - 0.5) * 95;
      const isSpark = i % 2 === 0;
      this.particles.push({
        kind: isSpark ? "spark" : "fire",
        x: -10 + Math.random() * 28,
        y: y + spreadY,
        vx,
        vy,
        radius: isSpark ? 2.4 + Math.random() * 2.6 : 5 + Math.random() * 6,
        growRate: isSpark ? -1.4 : 4,
        color: palette[i % palette.length],
        rot: Math.atan2(vy, vx),
        vrot: (Math.random() - 0.5) * 5,
        life: 0.48 + Math.random() * 0.44,
        maxLife: 0.92,
      });
    }
  }

  spawnBlackHoleImplosion(x: number, y: number, count = 65) {
    const palette = ["#f0abfc", "#c084fc", "#a855f7", "#6b21a8", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const dist = 110 + Math.random() * 145;
      const px = x + Math.cos(ang) * dist;
      const py = y + Math.sin(ang) * dist;
      this.particles.push({
        kind: "vortex",
        x: px,
        y: py,
        vx: -Math.sin(ang) * 165,
        vy: Math.cos(ang) * 165,
        targetX: x,
        targetY: y,
        radius: 3 + Math.random() * 4.5,
        growRate: -1.5,
        color: palette[i % palette.length],
        rot: ang,
        vrot: 6,
        life: 0.7 + Math.random() * 0.45,
        maxLife: 1.15,
      });
    }
  }

  spawnSparkles(x: number, y: number, colors: string[], count = 26, speed = 135) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * speed;
      this.particles.push({
        kind: i % 2 === 0 ? "star" : "spark",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: 3.5 + Math.random() * 4.5,
        growRate: -1.5,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        life: 0.48 + Math.random() * 0.42,
        maxLife: 0.9,
      });
    }
  }

  spawnVictoryConfetti(width: number, height: number, count = 16) {
    const colors = [
      "#fde047",
      "#f43f5e",
      "#38bdf8",
      "#4ade80",
      "#c084fc",
      "#fb923c",
    ];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: "confetti",
        x: Math.random() * width,
        y: -12 - Math.random() * 30,
        vx: (Math.random() - 0.5) * 70,
        vy: 75 + Math.random() * 110,
        radius: 5 + Math.random() * 4,
        growRate: 0,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        life: 2.2 + Math.random() * 1.4,
        maxLife: 3.6,
      });
    }
  }

  /**
   * Central dispatcher translating game engine `lastAnim` events into synchronized
   * flying cards, shockwaves, lightning/laser beams, comic stamps, and screen shake!
   */
  triggerFromGameEvent(
    anim: IkLastAnim,
    anchors: IkTableAnchors,
    nowMs: number,
    direction: 1 | -1,
    viewerSeatNo: number | null
  ) {
    const actorPos =
      anchors.seatPositions.get(anim.actorSeatNo) ?? anchors.center;
    const targetPos =
      anim.targetSeatNo !== undefined
        ? anchors.seatPositions.get(anim.targetSeatNo) ?? anchors.center
        : anchors.center;
    const drawCenter = {
      x: anchors.drawPile.x + anchors.drawPile.w * 0.5,
      y: anchors.drawPile.y + anchors.drawPile.h * 0.5,
    };
    const discardCenter = {
      x: anchors.discardPile.x + anchors.discardPile.w * 0.5,
      y: anchors.discardPile.y + anchors.discardPile.h * 0.5,
    };
    const cardW = anchors.discardPile.w;
    const cardH = anchors.discardPile.h;
    const cardType = anim.card?.type;
    const meta = cardType ? IK_CARD_META[cardType] : null;

    switch (anim.kind) {
      case "EXPLODE_DEATH": {
        // Dramatic 2-beat comic detonation + left-edge rocket-cat ember stream
        this.triggerShake(nowMs, 24, 900);
        this.spawnFlash(nowMs, "#ef4444", 0.52, 260);
        this.spawnFlash(nowMs + 240, "#fb923c", 0.62, 520);
        this.spawnBlast(nowMs + 180, "explode", anchors.center.x, anchors.center.y, 175, 1080);
        this.spawnBlast(nowMs + 260, "explode", actorPos.x, actorPos.y, 145, 980);
        this.spawnExplosion(actorPos.x, actorPos.y, 88);
        this.spawnExplosion(anchors.center.x, anchors.center.y, 64);
        this.spawnLeftBlastStream(
          Math.max(82, Math.min(130, anchors.height * 0.19)),
          ["#fef08a", "#fb923c", "#ef4444", "#ffffff"],
          32
        );
        this.spawnRing(nowMs + 120, actorPos.x, actorPos.y, 18, 250, "#ffffff", 7, 680);
        this.spawnRing(nowMs + 200, actorPos.x, actorPos.y, 16, 220, "#ef4444", 6, 720);
        this.spawnRing(nowMs + 280, anchors.center.x, anchors.center.y, 16, 240, "#fde047", 5, 680);
        if (anim.card) {
          this.spawnFlyingCard({
            card: anim.card,
            fromX: drawCenter.x,
            fromY: drawCenter.y,
            ctrlX: anchors.center.x,
            ctrlY: anchors.center.y - 82,
            toX: actorPos.x,
            toY: actorPos.y,
            w: cardW,
            h: cardH,
            startMs: nowMs,
            durationMs: 680,
            startRot: -0.25,
            endRot: 0.18,
            peakScale: 1.72,
            flip3D: true,
            glowColor: "#ef4444",
          });
        }
        break;
      }

      case "IMPLODE_DEATH": {
        this.triggerShake(nowMs, 24, 920);
        this.spawnFlash(nowMs, "#a855f7", 0.6, 620);
        this.spawnBlast(nowMs + 80, "implode", anchors.center.x, anchors.center.y, 170, 1150);
        this.spawnBlast(nowMs + 160, "implode", actorPos.x, actorPos.y, 150, 1080);
        this.spawnBlackHoleImplosion(actorPos.x, actorPos.y, 92);
        this.spawnBlackHoleImplosion(anchors.center.x, anchors.center.y, 48);
        this.spawnLeftBlastStream(
          Math.max(82, Math.min(130, anchors.height * 0.19)),
          ["#f0abfc", "#c084fc", "#fb923c", "#ffffff"],
          30
        );
        this.spawnRing(nowMs, actorPos.x, actorPos.y, 260, 8, "#f0abfc", 6.5, 760);
        this.spawnRing(nowMs + 130, actorPos.x, actorPos.y, 200, 6, "#a855f7", 5, 680);
        if (anim.card) {
          this.spawnFlyingCard({
            card: anim.card,
            fromX: drawCenter.x,
            fromY: drawCenter.y,
            ctrlX: anchors.center.x,
            ctrlY: anchors.center.y - 75,
            toX: actorPos.x,
            toY: actorPos.y,
            w: cardW,
            h: cardH,
            startMs: nowMs,
            durationMs: 680,
            startRot: 0,
            endRot: Math.PI * 0.65,
            peakScale: 1.65,
            glowColor: "#c084fc",
          });
        }
        break;
      }

      case "BLACK_HOLE": {
        this.triggerShake(nowMs, 16, 680);
        this.spawnFlash(nowMs, "#6366f1", 0.45, 500);
        this.spawnBlast(nowMs, "black_hole", drawCenter.x, drawCenter.y, 160, 1080);
        this.spawnBlackHoleImplosion(drawCenter.x, drawCenter.y, 75);
        this.spawnRing(nowMs, drawCenter.x, drawCenter.y, 220, 12, "#818cf8", 5, 700);
        this.spawnRing(nowMs + 110, actorPos.x, actorPos.y, 14, 165, "#a5b4fc", 4, 620);
        this.shuffleRiffle = { startMs: nowMs + 340, durationMs: 1750 };
        // Visual card-backs sucked from victim's seat back into the Draw Pile!
        for (let k = 0; k < 4; k++) {
          this.spawnFlyingCard({
            card: null,
            fromX: actorPos.x + (k - 1.5) * 20,
            fromY: actorPos.y,
            ctrlX: anchors.center.x + (k - 1.5) * 35,
            ctrlY: anchors.center.y - 60,
            toX: drawCenter.x,
            toY: drawCenter.y,
            w: Math.round(cardW * 0.72),
            h: Math.round(cardH * 0.72),
            startMs: nowMs + k * 70,
            durationMs: 480,
            startRot: (k - 1.5) * 0.25,
            endRot: Math.PI * 0.8,
            peakScale: 1.05,
            glowColor: "#818cf8",
          });
        }
        if (anim.card) {
          this.spawnFlyingCard({
            card: anim.card,
            fromX: drawCenter.x,
            fromY: drawCenter.y,
            ctrlX: anchors.center.x,
            ctrlY: anchors.center.y - 72,
            toX: discardCenter.x,
            toY: discardCenter.y,
            w: cardW,
            h: cardH,
            startMs: nowMs,
            durationMs: 560,
            startRot: -0.15,
            endRot: 0.08,
            peakScale: 1.5,
            glowColor: "#6366f1",
          });
        }
        this.spawnStamp(
          nowMs + 100,
          "HỐ ĐEN VŨ TRỤ!",
          "#a5b4fc",
          anchors.center.x,
          anchors.center.y - 36,
          {
            subtitle:
              anim.messageVi ?? "Toàn bộ bài trên tay bị hút vào Bộ bài rút!",
            bgHex: "rgba(30, 27, 75, 0.96)",
            durationMs: 2250,
          }
        );
        break;
      }

      case "IMPLODING_FACEUP": {
        const isBlackHole = anim.card?.type === "black_hole";
        const accent = isBlackHole ? "#a5b4fc" : "#f0abfc";
        const ringColor = isBlackHole ? "#6366f1" : "#a855f7";
        this.triggerShake(nowMs, 12, 480);
        this.spawnFlash(nowMs, ringColor, 0.36, 440);
        this.spawnBlast(
          nowMs,
          isBlackHole ? "black_hole" : "implode",
          drawCenter.x,
          drawCenter.y,
          135,
          860
        );
        this.spawnBlackHoleImplosion(drawCenter.x, drawCenter.y, 56);
        this.spawnRing(nowMs, drawCenter.x, drawCenter.y, 180, 16, accent, 4.5, 640);
        this.spawnRing(nowMs + 95, drawCenter.x, drawCenter.y, 20, 175, ringColor, 3.5, 580);
        if (anim.card) {
          this.spawnFlyingCard({
            card: anim.card,
            fromX: drawCenter.x,
            fromY: drawCenter.y,
            ctrlX: anchors.center.x,
            ctrlY: anchors.center.y - 84,
            toX: drawCenter.x,
            toY: drawCenter.y,
            w: cardW,
            h: cardH,
            startMs: nowMs,
            durationMs: 740,
            startRot: -0.2,
            endRot: 0.05,
            peakScale: 1.56,
            flip3D: true,
            glowColor: accent,
          });
        }
        this.spawnStamp(
          nowMs,
          isBlackHole ? "HỐ ĐEN LẬT NGỬA!" : "MÈO HỐ ĐEN LẬT NGỬA!",
          accent,
          anchors.center.x,
          anchors.center.y - 34,
          {
            subtitle:
              anim.messageVi ??
              (isBlackHole
                ? "Ai rút trúng lần sau sẽ bị hút sạch bài trên tay!"
                : "Cẩn thận! Lần rút kế tiếp sẽ nổ ngay lập tức!"),
            bgHex: isBlackHole
              ? "rgba(30, 27, 75, 0.95)"
              : "rgba(59, 7, 100, 0.95)",
            durationMs: 2050,
          }
        );
        break;
      }

      case "CATOMIC_BOMB": {
        this.triggerShake(nowMs, 16, 650);
        this.spawnFlash(nowMs, "#facc15", 0.48, 480);
        this.spawnExplosion(drawCenter.x, drawCenter.y, 56);
        this.spawnRing(nowMs, drawCenter.x, drawCenter.y, 14, 210, "#fde047", 5, 680);
        this.spawnRing(nowMs + 100, drawCenter.x, drawCenter.y, 10, 160, "#ef4444", 4, 580);
        this.shuffleRiffle = { startMs: nowMs + 240, durationMs: 1750 };
        this.spawnStamp(
          nowMs,
          "BOM NGUYÊN TỬ!",
          "#fde047",
          anchors.center.x,
          anchors.center.y - 36,
          {
            subtitle: "Tất cả Mèo Nổ đã bị đẩy lên ĐỈNH bộ bài!",
            bgHex: "rgba(66, 32, 6, 0.95)",
            durationMs: 2050,
          }
        );
        break;
      }

      case "SHUFFLE_DECK": {
        this.shuffleRiffle = { startMs: nowMs + 120, durationMs: 1750 };
        this.spawnSparkles(
          drawCenter.x,
          drawCenter.y,
          ["#f59e0b", "#fde047", "#ffffff"],
          26,
          145
        );
        this.spawnRing(nowMs + 120, drawCenter.x, drawCenter.y, 16, 130, "#fbbf24", 3.5, 720);
        this.spawnStamp(
          nowMs,
          "XÁO BỘ BÀI!",
          "#fde68a",
          anchors.center.x,
          anchors.center.y - 32,
          {
            subtitle: anim.messageVi,
            bgHex: "rgba(67, 20, 7, 0.92)",
            durationMs: 1700,
          }
        );
        break;
      }

      case "DEFUSE": {
        // Dramatic 2-beat sequence when bombCard is present:
        // Beat 1 (0..420ms): Mèo Nổ bursts out with crimson alarm!
        // Beat 2 (380..1050ms): Defuse / Zombie / Godcat neutralizes the bomb with green laser & shield!
        const hasBomb = Boolean(anim.bombCard);
        const defuseDelay = hasBomb ? 360 : 0;

        if (hasBomb && anim.bombCard) {
          this.triggerShake(nowMs, 11, 340);
          this.spawnFlash(nowMs, "#ef4444", 0.34, 300);
          this.spawnBlast(nowMs, "defuse_alert", anchors.center.x, anchors.center.y, 128, 560);
          this.spawnRing(nowMs, drawCenter.x, drawCenter.y, 14, 165, "#f97316", 4.5, 480);
          this.spawnExplosion(anchors.center.x, anchors.center.y, 26);
          this.spawnFlyingCard({
            card: anim.bombCard,
            fromX: drawCenter.x,
            fromY: drawCenter.y,
            ctrlX: anchors.center.x,
            ctrlY: anchors.center.y - 74,
            toX: actorPos.x,
            toY: actorPos.y,
            w: cardW,
            h: cardH,
            startMs: nowMs,
            durationMs: 520,
            startRot: -0.22,
            endRot: 0.12,
            peakScale: 1.54,
            flip3D: true,
            glowColor: "#ef4444",
          });
        }

        this.triggerShake(nowMs + defuseDelay, 6, 260);
        this.spawnFlash(nowMs + defuseDelay, "#22c55e", 0.32, 380);
        this.spawnBeam(
          nowMs + defuseDelay,
          "laser",
          actorPos.x,
          actorPos.y,
          drawCenter.x,
          drawCenter.y,
          "#4ade80",
          720
        );
        this.spawnSparkles(
          actorPos.x,
          actorPos.y,
          ["#4ade80", "#86efac", "#fde047", "#ffffff"],
          42,
          165
        );
        this.spawnRing(nowMs + defuseDelay, actorPos.x, actorPos.y, 14, 168, "#4ade80", 4.5, 600);
        if (anim.card) {
          this.spawnFlyingCard({
            card: anim.card,
            fromX: actorPos.x,
            fromY: actorPos.y,
            ctrlX: (actorPos.x + discardCenter.x) * 0.5,
            ctrlY: Math.min(actorPos.y, discardCenter.y) - 68,
            toX: discardCenter.x,
            toY: discardCenter.y,
            w: cardW,
            h: cardH,
            startMs: nowMs + defuseDelay,
            durationMs: 460,
            startRot: -0.18,
            endRot: 0.05,
            peakScale: 1.32,
            glowColor: "#22c55e",
          });
          this.triggerDiscardPop(nowMs + defuseDelay, 420);
        }
        this.spawnStamp(
          nowMs + defuseDelay,
          hasBomb ? "HÚ HỒN! ĐÃ THÁO NGÒI!" : "ĐÃ THÁO NGÒI!",
          "#4ade80",
          anchors.center.x,
          anchors.center.y - 34,
          {
            subtitle: anim.messageVi ?? "Hóa giải Mèo Nổ thành công!",
            bgHex: "rgba(5, 46, 22, 0.95)",
            durationMs: 2050,
          }
        );
        break;
      }

      case "NOPE":
      case "YUP": {
        const isYup = anim.kind === "YUP";
        const accent = isYup ? "#fde047" : "#f87171";
        this.triggerShake(nowMs, isYup ? 11 : 9, 340);
        this.spawnFlash(nowMs, isYup ? "#eab308" : "#dc2626", 0.34, 340);
        this.spawnRing(nowMs, discardCenter.x, discardCenter.y, 16, 175, accent, 5, 540);
        this.spawnSparkles(
          discardCenter.x,
          discardCenter.y,
          isYup ? ["#fde047", "#fb923c", "#ffffff"] : ["#ef4444", "#fca5a5", "#ffffff"],
          32,
          170
        );
        if (anim.card) {
          this.spawnFlyingCard({
            card: anim.card,
            fromX: actorPos.x,
            fromY: actorPos.y,
            ctrlX: anchors.center.x,
            ctrlY: anchors.center.y - 80,
            toX: discardCenter.x,
            toY: discardCenter.y,
            w: cardW,
            h: cardH,
            startMs: nowMs,
            durationMs: 360,
            startRot: -0.3,
            endRot: (Math.random() - 0.5) * 0.14,
            peakScale: 1.32,
            glowColor: accent,
          });
          this.triggerDiscardPop(nowMs, 330);
        }
        this.spawnStamp(
          nowMs,
          isYup ? "YUP! PHẢN ĐÒN!" : "NOPE! HỦY BỎ!",
          accent,
          anchors.center.x,
          anchors.center.y - 32,
          {
            subtitle: isYup ? "Chặn ngược Nope — Hành động tiếp tục!" : "Vô hiệu hóa lá vừa đánh!",
            bgHex: isYup ? "rgba(66, 32, 6, 0.95)" : "rgba(69, 10, 10, 0.95)",
            tiltRad: isYup ? -0.07 : 0.08,
            durationMs: 1550,
          }
        );
        break;
      }

      case "REVERSE": {
        this.reverseSwirl = { direction, startMs: nowMs, durationMs: 880 };
        this.spawnRing(nowMs, anchors.center.x, anchors.center.y, 24, 155, "#a78bfa", 4, 600);
        this.spawnSparkles(
          anchors.center.x,
          anchors.center.y,
          ["#c084fc", "#818cf8", "#ffffff"],
          28,
          150
        );
        this.spawnStamp(
          nowMs,
          direction === 1 ? "↻ ĐẢO CHIỀU KIM ĐỒNG HỒ!" : "↺ ĐẢO NGƯỢC CHIỀU!",
          "#c4b5fd",
          anchors.center.x,
          anchors.center.y - 34,
          {
            bgHex: "rgba(46, 16, 101, 0.94)",
            durationMs: 1450,
          }
        );
        break;
      }

      case "COMBO_STEAL": {
        const isVictim =
          viewerSeatNo !== null && anim.targetSeatNo === viewerSeatNo;
        const isThief =
          viewerSeatNo !== null && anim.actorSeatNo === viewerSeatNo;
        const stolenMeta = anim.card ? IK_CARD_META[anim.card.type] : null;
        const beamColor =
          isVictim && !anim.fromTower
            ? "#f43f5e"
            : anim.fromTower
              ? "#fbbf24"
              : "#38bdf8";

        this.spawnBeam(
          nowMs,
          "tether",
          targetPos.x,
          targetPos.y,
          actorPos.x,
          actorPos.y,
          beamColor,
          isVictim ? 820 : 680
        );

        if (isVictim && !anim.fromTower) {
          // Dramatic crimson hit alert when a card is yanked right out of your hand!
          this.triggerShake(nowMs, 7, 300);
          this.spawnFlash(nowMs, "#f43f5e", 0.24, 340);
          this.spawnRing(
            nowMs,
            targetPos.x,
            targetPos.y,
            24,
            180,
            "#f43f5e",
            4,
            560
          );
          this.spawnSparkles(
            targetPos.x,
            targetPos.y,
            ["#f43f5e", "#fb7185", "#fde047"],
            28,
            170
          );
        } else if (isVictim && anim.fromTower) {
          this.spawnRing(
            nowMs,
            targetPos.x,
            targetPos.y,
            24,
            165,
            "#fbbf24",
            4,
            540
          );
          this.spawnSparkles(
            targetPos.x,
            targetPos.y,
            ["#fbbf24", "#fde047", "#ffffff"],
            24,
            145
          );
        }

        // Reveal the stolen card FACE-UP as it arcs across the table for the victim & thief!
        const visibleFlyingCard =
          (isVictim || isThief) && anim.card ? anim.card : null;
        this.spawnFlyingCard({
          card: visibleFlyingCard,
          fromX: targetPos.x,
          fromY: targetPos.y,
          ctrlX: (targetPos.x + actorPos.x) * 0.5,
          ctrlY: Math.min(targetPos.y, actorPos.y) - (isVictim ? 95 : 70),
          toX: actorPos.x,
          toY: actorPos.y,
          w: Math.round(cardW * (visibleFlyingCard ? 0.92 : 0.72)),
          h: Math.round(cardH * (visibleFlyingCard ? 0.92 : 0.72)),
          startMs: nowMs,
          durationMs: isVictim ? 860 : isThief ? 740 : 520,
          startRot: -0.22,
          endRot: 0.22,
          peakScale: visibleFlyingCard ? 1.42 : 1.15,
          glowColor: beamColor,
        });
        this.spawnSparkles(
          actorPos.x,
          actorPos.y,
          [beamColor, "#fde047", "#ffffff"],
          24,
          130
        );
        this.spawnStamp(
          nowMs,
          isVictim
            ? anim.fromTower
              ? "THÁP QUYỀN LỰC CHẮN ĐÒN!"
              : "BẠN BỊ CƯỚP BÀI!"
            : "CƯỚP BÀI THÀNH CÔNG!",
          isVictim
            ? anim.fromTower
              ? "#fde047"
              : "#fda4af"
            : "#38bdf8",
          anchors.center.x,
          anchors.center.y - 30,
          {
            subtitle:
              isVictim && anim.fromTower
                ? "Bài trên tay bạn vẫn an toàn"
                : stolenMeta
                  ? stolenMeta.nameVi
                  : undefined,
            bgHex:
              isVictim && !anim.fromTower
                ? "rgba(136, 19, 55, 0.95)"
                : anim.fromTower
                  ? "rgba(120, 53, 15, 0.94)"
                  : "rgba(12, 74, 110, 0.94)",
            durationMs: isVictim || isThief ? 1850 : 1350,
          }
        );
        break;
      }

      case "DRAW_SAFE": {
        const isViewer = anim.actorSeatNo === viewerSeatNo;
        this.spawnFlyingCard({
          card: null,
          fromX: drawCenter.x,
          fromY: drawCenter.y,
          ctrlX: (drawCenter.x + actorPos.x) * 0.5 + (isViewer ? -24 : 24),
          ctrlY: Math.min(drawCenter.y, actorPos.y) - 42,
          toX: actorPos.x,
          toY: actorPos.y,
          w: Math.round(cardW * 0.78),
          h: Math.round(cardH * 0.78),
          startMs: nowMs,
          durationMs: 390,
          startRot: 0,
          endRot: isViewer ? 0.04 : -0.14,
          peakScale: 1.12,
          glowColor: "#fde047",
        });
        this.spawnSparkles(
          drawCenter.x,
          drawCenter.y,
          ["#fde047", "#38bdf8", "#ffffff"],
          12,
          85
        );
        break;
      }

      case "PLAY_CARD": {
        const playedBundle =
          anim.cards && anim.cards.length >= 2 ? anim.cards : null;
        const glowColor = meta?.colorHex ?? "#fde047";

        if (playedBundle) {
          const isCombo5 = anim.comboKind === "COMBO_5";
          const isCombo3 = anim.comboKind === "COMBO_3";
          const isBoost = anim.comboKind === "BOOST";
          const comboColor = isCombo5
            ? "#34d399"
            : isCombo3
              ? "#c084fc"
              : isBoost
                ? "#fbbf24"
                : "#38bdf8";
          const comboBg = isCombo5
            ? "rgba(6, 78, 59, 0.95)"
            : isCombo3
              ? "rgba(59, 7, 100, 0.95)"
              : isBoost
                ? "rgba(120, 53, 15, 0.95)"
                : "rgba(12, 74, 110, 0.95)";
          const comboTitle = isCombo5
            ? "COMBO 5 LÁ!"
            : isCombo3
              ? "COMBO 3 LÁ!"
              : isBoost
                ? "PURRFECT BOOST +1!"
                : "COMBO 2 LÁ!";

          const n = playedBundle.length;
          const mid = (n - 1) / 2;
          playedBundle.forEach((c, idx) => {
            const offset = idx - mid;
            const stagger = idx * 65;
            this.spawnFlyingCard({
              card: c,
              fromX: actorPos.x + offset * 18,
              fromY: actorPos.y + Math.abs(offset) * 4,
              ctrlX: (actorPos.x + discardCenter.x) * 0.5 + offset * 52,
              ctrlY:
                Math.min(actorPos.y, discardCenter.y) -
                78 -
                (mid - Math.abs(offset)) * 12,
              toX: discardCenter.x + offset * 14,
              toY: discardCenter.y + Math.abs(offset) * 3,
              w: cardW,
              h: cardH,
              startMs: nowMs + stagger,
              durationMs: 460,
              startRot: offset * 0.16,
              endRot: offset * 0.11,
              peakScale: 1.32,
              glowColor: comboColor,
            });
          });

          this.triggerDiscardPop(nowMs, 380 + (n - 1) * 55);
          this.triggerShake(nowMs, isCombo5 ? 10 : 7, isCombo5 ? 380 : 280);
          this.spawnFlash(nowMs, comboColor, isCombo5 ? 0.28 : 0.18, 340);
          this.spawnRing(
            nowMs + 220,
            discardCenter.x,
            discardCenter.y,
            16,
            isCombo5 ? 185 : 145,
            comboColor,
            4.5,
            560
          );
          this.spawnRing(
            nowMs + 340,
            discardCenter.x,
            discardCenter.y,
            12,
            isCombo5 ? 140 : 105,
            "#fde047",
            3,
            480
          );
          this.spawnSparkles(
            discardCenter.x,
            discardCenter.y,
            [comboColor, "#fde047", "#ffffff"],
            isCombo5 ? 42 : 28,
            165
          );
          if (anim.targetSeatNo !== undefined) {
            this.spawnBeam(
              nowMs + 100,
              isBoost ? "lightning" : "tether",
              actorPos.x,
              actorPos.y,
              targetPos.x,
              targetPos.y,
              comboColor,
              640
            );
          }
          this.spawnStamp(
            nowMs,
            comboTitle,
            comboColor,
            anchors.center.x,
            anchors.center.y - 34,
            {
              subtitle: anim.messageVi,
              bgHex: comboBg,
              durationMs: 1750,
            }
          );
          break;
        }

        if (anim.card) {
          this.spawnFlyingCard({
            card: anim.card,
            fromX: actorPos.x,
            fromY: actorPos.y,
            ctrlX: (actorPos.x + discardCenter.x) * 0.5,
            ctrlY: Math.min(actorPos.y, discardCenter.y) - 64,
            toX: discardCenter.x,
            toY: discardCenter.y,
            w: cardW,
            h: cardH,
            startMs: nowMs,
            durationMs: 380,
            startRot: -0.18,
            endRot: (Math.random() - 0.5) * 0.12,
            peakScale: 1.22,
            glowColor,
          });
          this.triggerDiscardPop(nowMs, 350);
        }
        this.spawnRing(
          nowMs + 280,
          discardCenter.x,
          discardCenter.y,
          14,
          110,
          glowColor,
          3.2,
          420
        );

        // Card-specific signature VFX!
        const effectiveType = anim.mimicCardType ?? cardType;
        if (
          effectiveType === "shuffle" ||
          effectiveType === "shuffle_now" ||
          effectiveType === "fossil_restoration" ||
          effectiveType === "grave_robber"
        ) {
          this.shuffleRiffle = { startMs: nowMs + 200, durationMs: 1750 };
          this.spawnSparkles(
            drawCenter.x,
            drawCenter.y,
            ["#f59e0b", "#fde047", "#ffffff"],
            26,
            145
          );
          this.spawnRing(nowMs + 200, drawCenter.x, drawCenter.y, 16, 130, "#fbbf24", 3.5, 720);
          const stampTitle =
            effectiveType === "shuffle_now"
              ? "XÁO BÀI NGAY!"
              : effectiveType === "fossil_restoration"
                ? "PHỤC HỒI & XÁO BÀI!"
                : effectiveType === "grave_robber"
                  ? "TRỘM MỘ & XÁO BÀI!"
                  : "TRÁO BÀI!";
          this.spawnStamp(
            nowMs,
            stampTitle,
            "#fdba74",
            anchors.center.x,
            anchors.center.y - 32,
            { bgHex: "rgba(67, 20, 7, 0.92)", durationMs: 1700 }
          );
        } else if (
          cardType === "attack" ||
          cardType === "targeted_attack" ||
          cardType === "attack_of_the_dead" ||
          cardType === "personal_attack" ||
          cardType === "last_resort"
        ) {
          this.triggerShake(nowMs, cardType === "last_resort" ? 12 : 8, 320);
          const boltTarget =
            anim.targetSeatNo !== undefined ? targetPos : anchors.center;
          this.spawnBeam(
            nowMs,
            "lightning",
            actorPos.x,
            actorPos.y,
            boltTarget.x,
            boltTarget.y,
            cardType === "last_resort" ? "#ef4444" : "#fb923c",
            580
          );
          this.spawnSparkles(
            boltTarget.x,
            boltTarget.y,
            ["#f97316", "#fde047", "#ef4444"],
            28,
            150
          );
          this.spawnStamp(
            nowMs,
            cardType === "last_resort"
              ? "LAST RESORT!"
              : cardType === "attack_of_the_dead"
                ? "TẤN CÔNG 3X!"
                : cardType === "personal_attack"
                  ? "TỰ ĐÁNH 3X!"
                  : "TẤN CÔNG 2X!",
            cardType === "last_resort" ? "#fca5a5" : "#fb923c",
            anchors.center.x,
            anchors.center.y - 32,
            {
              bgHex:
                cardType === "last_resort"
                  ? "rgba(69, 10, 10, 0.96)"
                  : "rgba(67, 20, 7, 0.94)",
              durationMs: 1450,
            }
          );
        } else if (
          cardType === "see_future_3" ||
          cardType === "see_future_5" ||
          cardType === "alter_future_3" ||
          cardType === "alter_future_5" ||
          cardType === "share_future_3" ||
          cardType === "clairvoyance"
        ) {
          this.spawnRing(nowMs, drawCenter.x, drawCenter.y, 12, 145, "#f472b6", 3.5, 580);
          this.spawnRing(nowMs + 140, drawCenter.x, drawCenter.y, 12, 115, "#e879f9", 2.5, 520);
          this.spawnSparkles(
            drawCenter.x,
            drawCenter.y,
            ["#f472b6", "#e879f9", "#ffffff"],
            22,
            110
          );
          this.spawnStamp(
            nowMs,
            cardType.startsWith("alter_")
              ? "ĐỔI TƯƠNG LAI!"
              : "XEM TƯƠNG LAI!",
            "#f472b6",
            anchors.center.x,
            anchors.center.y - 32,
            { bgHex: "rgba(80, 7, 36, 0.93)", durationMs: 1250 }
          );
        } else if (cardType === "skip" || cardType === "super_skip") {
          this.spawnSparkles(
            actorPos.x,
            actorPos.y,
            ["#38bdf8", "#60a5fa", "#ffffff"],
            22,
            125
          );
          this.spawnStamp(
            nowMs,
            cardType === "super_skip" ? "SIÊU BỎ LƯỢT!" : "BỎ LƯỢT!",
            "#60a5fa",
            anchors.center.x,
            anchors.center.y - 30,
            { bgHex: "rgba(23, 37, 84, 0.93)", durationMs: 1150 }
          );
        } else if (cardType === "favor") {
          this.spawnBeam(
            nowMs,
            "tether",
            actorPos.x,
            actorPos.y,
            targetPos.x,
            targetPos.y,
            "#f472b6",
            720
          );
          this.syncActiveFavorPaw(anim.actorSeatNo, anchors, viewerSeatNo, nowMs);
        } else {
          this.spawnSparkles(
            discardCenter.x,
            discardCenter.y,
            [glowColor, "#fde047", "#ffffff"],
            16,
            95
          );
        }
        break;
      }
    }
  }

  update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === "vortex" && p.targetX !== undefined && p.targetY !== undefined) {
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const dist = Math.max(8, Math.hypot(dx, dy));
        const pull = 390;
        p.vx += (dx / dist) * pull * dt;
        p.vy += (dy / dist) * pull * dt;
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === "confetti") {
        p.vx += Math.sin(p.life * 8 + p.rot) * 40 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === "heart") {
        p.x += (p.vx + Math.sin(p.life * 6 + p.rot) * 18) * dt;
        p.y += p.vy * dt;
        p.vy *= 0.985;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.kind === "spark") {
          p.vy += 120 * dt;
        }
      }
      p.radius = Math.max(0.8, p.radius + p.growRate * dt);
      p.rot += p.vrot * dt;
    }
  }

  drawShuffleRiffleOverlay(
    ctx: CanvasRenderingContext2D,
    drawPile: { x: number; y: number; w: number; h: number },
    nowMs: number
  ): boolean {
    if (!this.shuffleRiffle) return false;
    const p = (nowMs - this.shuffleRiffle.startMs) / this.shuffleRiffle.durationMs;
    if (p < 0) return false;
    if (p >= 1) {
      this.shuffleRiffle = null;
      return false;
    }
    const fonts = getCanvasFontFamilies();
    // 3 deliberate riffle pulses fanning left & right halves of the deck slowly so everyone sees it!
    const wave = Math.sin(p * Math.PI * 5);
    const envelope = Math.sin(p * Math.PI);
    const spread = Math.abs(wave) * 42 * envelope;

    // Warm golden glow behind the shuffling deck
    ctx.save();
    ctx.globalAlpha = 0.55 * envelope;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3;
    drawRoundedRect(
      ctx,
      drawPile.x - 6,
      drawPile.y - 6,
      drawPile.w + 12,
      drawPile.h + 12,
      12
    );
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const ox = dir * spread * (0.55 + i * 0.14);
      const oy = Math.sin(p * Math.PI * 5 + i) * 9 * envelope - 4 * envelope;
      const rot = dir * 0.16 * Math.abs(wave) * envelope;
      ctx.save();
      ctx.translate(
        drawPile.x + drawPile.w * 0.5 + ox,
        drawPile.y + drawPile.h * 0.5 + oy
      );
      ctx.rotate(rot);
      drawIkCard2D(
        ctx,
        -drawPile.w * 0.5,
        -drawPile.h * 0.5,
        drawPile.w,
        drawPile.h,
        null,
        { now: nowMs }
      );
      ctx.restore();
    }

    // Crisp "ĐANG XÁO BÀI..." label right under the draw pile
    ctx.save();
    ctx.globalAlpha = Math.min(1, envelope * 1.4);
    const pillW = Math.max(92, drawPile.w + 26);
    const pillH = 20;
    const pillX = drawPile.x + drawPile.w * 0.5 - pillW * 0.5;
    const pillY = drawPile.y + drawPile.h + 6;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
    ctx.fillStyle = "rgba(67, 20, 7, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde68a";
    ctx.font = `900 10px ${fonts.sans}`;
    ctx.fillText("ĐANG XÁO BÀI...", pillX + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
    ctx.restore();

    return true;
  }

  drawReverseSwirl(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    nowMs: number
  ) {
    if (!this.reverseSwirl) return;
    const p = (nowMs - this.reverseSwirl.startMs) / this.reverseSwirl.durationMs;
    if (p < 0) return;
    if (p >= 1) {
      this.reverseSwirl = null;
      return;
    }
    const alpha = Math.sin(p * Math.PI);
    const rot = p * Math.PI * 3.5 * this.reverseSwirl.direction;
    const r = 46 + p * 74;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = "#c084fc";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";

    for (let a = 0; a < 2; a++) {
      ctx.beginPath();
      ctx.arc(0, 0, r, a * Math.PI, a * Math.PI + Math.PI * 0.65);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAllOverlays(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    nowMs: number
  ) {
    const fonts = getCanvasFontFamilies();

    // 1. Shockwave rings
    this.rings = this.rings.filter((r) => {
      const p = (nowMs - r.startMs) / r.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const ease = 1 - Math.pow(1 - p, 3);
      const curR = Math.max(2, lerp(r.startR, r.endR, ease));
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.88;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - p * 0.65));
      ctx.beginPath();
      ctx.arc(r.x, r.y, curR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return true;
    });

    // 1.5. Comic Starburst Detonation & Black-Hole Singularity Core
    this.blasts = this.blasts.filter((bl) => {
      const p = (nowMs - bl.startMs) / bl.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;

      ctx.save();
      ctx.translate(bl.x, bl.y);

      if (bl.kind === "explode" || bl.kind === "defuse_alert") {
        const pop = p < 0.22 ? p / 0.22 : 1;
        const fade = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
        const outerR = bl.maxRadius * (0.25 + 0.75 * Math.sin(pop * Math.PI * 0.5)) * (1 + p * 0.18);
        const spikes = bl.kind === "explode" ? 14 : 10;

        ctx.globalAlpha = Math.max(0, fade * (bl.kind === "explode" ? 0.92 : 0.72));
        ctx.rotate(p * 0.45);

        // Outer fiery starburst polygon
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const r = i % 2 === 0 ? outerR : outerR * 0.52;
          const a = (i * Math.PI) / spikes;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const blastGrad = ctx.createRadialGradient(0, 0, outerR * 0.08, 0, 0, outerR);
        blastGrad.addColorStop(0, "#ffffff");
        blastGrad.addColorStop(0.28, "#fef08a");
        blastGrad.addColorStop(0.62, "#f97316");
        blastGrad.addColorStop(1, "#dc2626");
        ctx.fillStyle = blastGrad;
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = bl.kind === "explode" ? 4 : 2.5;
        ctx.stroke();

        // Inner hot comic core burst
        if (bl.kind === "explode") {
          ctx.beginPath();
          for (let i = 0; i < spikes * 2; i++) {
            const r = i % 2 === 0 ? outerR * 0.58 : outerR * 0.3;
            const a = (i * Math.PI) / spikes + Math.PI / spikes;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
          ctx.fill();
        }
      } else {
        // Swirling gravity singularity core for Imploding Kitten / Black Hole!
        const isCosmic = bl.kind === "black_hole";
        const expand = p < 0.3 ? p / 0.3 : 1;
        const fade = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
        const r = bl.maxRadius * 0.52 * expand * (1 - p * 0.15);

        ctx.globalAlpha = Math.max(0, fade * 0.92);
        // Glowing outer accretion halo
        const halo = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.9);
        halo.addColorStop(0, "rgba(3, 0, 12, 0.96)");
        halo.addColorStop(0.45, isCosmic ? "rgba(99, 102, 241, 0.72)" : "rgba(192, 132, 252, 0.78)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Rotating spiral arms
        ctx.rotate(p * Math.PI * 3.2);
        ctx.strokeStyle = isCosmic ? "#a5b4fc" : "#f0abfc";
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        for (let arm = 0; arm < 4; arm++) {
          ctx.save();
          ctx.rotate((arm * Math.PI) / 2);
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.15, 0, Math.PI * 0.65);
          ctx.stroke();
          ctx.restore();
        }

        // Pitch-black event horizon core
        ctx.fillStyle = "#03000a";
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(8, r * 0.56), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
      return true;
    });

    // 2. Beams (Lightning / Laser / Theft Tether)
    this.beams = this.beams.filter((b) => {
      const p = (nowMs - b.startMs) / b.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      if (b.kind === "lightning") {
        const segs = 9;
        const pts: { x: number; y: number }[] = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          let x = lerp(b.fromX, b.toX, t);
          let y = lerp(b.fromY, b.toY, t);
          if (i > 0 && i < segs) {
            const jitter = Math.sin(nowMs * 0.06 + i * 3.7 + b.seed) * 18;
            x += jitter;
            y += Math.cos(nowMs * 0.05 + i * 2.9 + b.seed) * 14;
          }
          pts.push({ x, y });
        }
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        pts.forEach((pt, idx) =>
          idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)
        );
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (b.kind === "laser") {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(b.fromX, b.fromY);
        ctx.lineTo(b.toX, b.toY);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Glowing laser dot sweeping along beam
        const dotX = lerp(b.fromX, b.toX, Math.min(1, p * 1.3));
        const dotY = lerp(b.fromY, b.toY, Math.min(1, p * 1.3));
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(dotX, dotY, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Curved theft tether with flowing orbs
        const midX = (b.fromX + b.toX) * 0.5;
        const midY = Math.min(b.fromY, b.toY) - 55;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -nowMs * 0.08;
        ctx.beginPath();
        ctx.moveTo(b.fromX, b.fromY);
        ctx.quadraticCurveTo(midX, midY, b.toX, b.toY);
        ctx.stroke();
      }
      ctx.restore();
      return true;
    });

    // 3. Flying cards with 3D flip + scale punch + glow halo
    this.flyingCards = this.flyingCards.filter((fc) => {
      const p = (nowMs - fc.startMs) / fc.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const ease = 1 - Math.pow(1 - p, 3);
      const inv = 1 - ease;
      const x =
        inv * inv * fc.fromX + 2 * inv * ease * fc.ctrlX + ease * ease * fc.toX;
      const y =
        inv * inv * fc.fromY + 2 * inv * ease * fc.ctrlY + ease * ease * fc.toY;
      const rot = lerp(fc.startRot, fc.endRot, ease);
      const scale = 1 + Math.sin(ease * Math.PI) * (fc.peakScale - 1);

      let flipScaleX = 1;
      let renderCard: IkCard | null = fc.card;
      if (fc.flip3D) {
        const cosVal = Math.cos(ease * Math.PI);
        flipScaleX = Math.max(0.06, Math.abs(cosVal));
        if (ease < 0.5) {
          renderCard = null; // card back during first half of flip
        }
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale * flipScaleX, scale);

      if (fc.glowColor) {
        ctx.shadowColor = fc.glowColor;
        ctx.shadowBlur = 18;
      }

      drawIkCard2D(ctx, -fc.w * 0.5, -fc.h * 0.5, fc.w, fc.h, renderCard, {
        now: nowMs,
      });
      ctx.restore();
      return true;
    });

    // 3b. Persistent Favor Begging Cat Paw (Tay mèo ngắn, chỉ ẩn khi hoàn thành lá FAVOR!)
    if (this.activeFavorPaw) {
      const fp = this.activeFavorPaw;
      const enterDur = 340;
      const retractDur = 340;

      let reach = 1;
      let begDipY = 0;
      let cupScaleX = 1;
      let cupScaleY = 1;
      let alpha = 1;
      let isBegging = false;

      if (fp.retractStartMs !== null) {
        const u = (nowMs - fp.retractStartMs) / retractDur;
        if (u >= 1) {
          this.activeFavorPaw = null;
        } else {
          const cl = Math.max(0, u);
          reach = 1 - cl * cl;
          alpha = 1 - cl;
        }
      } else {
        const enterU = (nowMs - fp.startMs) / enterDur;
        if (enterU < 1) {
          const u = Math.max(0, enterU);
          const c1 = 1.70158;
          const c3 = c1 + 1;
          reach = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
        } else {
          isBegging = true;
          const t = (nowMs - fp.startMs - enterDur) / 1000;
          const wave = Math.sin(t * Math.PI * 3.2);
          begDipY = -Math.abs(Math.sin(t * Math.PI * 1.6)) * 11;
          cupScaleX = 1 + wave * 0.032;
          cupScaleY = 1 - wave * 0.032;
        }
      }

      if (this.activeFavorPaw) {
        const dirY = fp.fromBottom ? 1 : -1;
        const pScale = fp.scale;
        const pawCenterY =
          lerp(fp.baseY + dirY * 56 * pScale, fp.peakY, reach) +
          dirY * begDipY * pScale;
        const armHeight = Math.max(
          18,
          Math.abs(fp.baseY - pawCenterY) / Math.max(0.4, pScale)
        );

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

        // Clip cleanly at the dock/panel edge so the short arm emerges seamlessly
        ctx.beginPath();
        if (fp.fromBottom) {
          ctx.rect(0, 0, width, fp.baseY);
        } else {
          ctx.rect(0, fp.baseY, width, height - fp.baseY);
        }
        ctx.clip();

        ctx.translate(fp.anchorX, pawCenterY);
        if (!fp.fromBottom) {
          ctx.scale(1, -1);
        }
        ctx.scale(cupScaleX * pScale, cupScaleY * pScale);

        ctx.shadowColor = "rgba(244, 114, 182, 0.45)";
        ctx.shadowBlur = 20;

        // 1. Short, stubby, chubby vertical furry forearm
        const wristHalfW = 48;
        const baseHalfW = 52;
        const armLen = armHeight + 28;

        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(-wristHalfW, 34);
        ctx.lineTo(-baseHalfW, 34 + armLen);
        ctx.lineTo(baseHalfW, 34 + armLen);
        ctx.lineTo(wristHalfW, 34);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.stroke();

        // Side shading & tabby stripes on the short wrist
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(wristHalfW - 14, 38, 12, armLen);
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        for (let sy = 56; sy < Math.min(108, 30 + armLen); sy += 22) {
          ctx.beginPath();
          ctx.moveTo(-wristHalfW + 6, sy);
          ctx.lineTo(-wristHalfW + 24, sy + 3);
          ctx.moveTo(wristHalfW - 6, sy);
          ctx.lineTo(wristHalfW - 24, sy + 3);
          ctx.stroke();
        }

        // 2. Giant wide rounded cat paw palm with 4 scalloped furry toes across the top!
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.moveTo(-48, 42);
        ctx.bezierCurveTo(-76, 34, -84, 4, -76, -24);
        ctx.bezierCurveTo(-74, -50, -44, -56, -34, -36);
        ctx.bezierCurveTo(-26, -58, -4, -60, 0, -38);
        ctx.bezierCurveTo(4, -60, 26, -58, 34, -36);
        ctx.bezierCurveTo(44, -56, 74, -50, 76, -24);
        ctx.bezierCurveTo(84, 4, 76, 34, 48, 42);
        ctx.quadraticCurveTo(0, 50, -48, 42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Soft bottom cup shadow inside the palm
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.ellipse(0, 30, 54, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle upturned palm-cup crease arc right under the 4 toes
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-64, -14);
        ctx.quadraticCurveTo(0, -24, 64, -14);
        ctx.stroke();

        // 3. Four plump rosy-pink oval toe beans along the 4 top toes!
        const toeBeans = [
          { x: -54, y: -30, rx: 11.5, ry: 8.5, rot: -0.22 },
          { x: -18, y: -38, rx: 12, ry: 9, rot: -0.06 },
          { x: 18, y: -38, rx: 12, ry: 9, rot: 0.06 },
          { x: 54, y: -30, rx: 11.5, ry: 8.5, rot: 0.22 },
        ];
        for (const tb of toeBeans) {
          ctx.fillStyle = "#fb7185";
          ctx.strokeStyle = "#be185d";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(tb.x, tb.y, tb.rx, tb.ry, tb.rot, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#ffe4e6";
          ctx.beginPath();
          ctx.ellipse(tb.x - 3, tb.y - 2.5, 4, 2.2, tb.rot, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4. BIG rosy-pink HEART-SHAPED main palm pad right in the center!
        ctx.save();
        ctx.translate(0, 8);
        const hs = 25;
        ctx.fillStyle = "#f472b6";
        ctx.strokeStyle = "#be185d";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, hs * 0.85);
        ctx.bezierCurveTo(-hs * 1.35, hs * 0.1, -hs * 1.25, -hs * 0.95, 0, -hs * 0.28);
        ctx.bezierCurveTo(hs * 1.25, -hs * 0.95, hs * 1.35, hs * 0.1, 0, hs * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fbcfe8";
        ctx.beginPath();
        ctx.ellipse(-hs * 0.42, -hs * 0.25, 6.5, 3.6, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 5. Continuous golden sparkle lines while begging
        if (isBegging) {
          const pulse = Math.abs(Math.sin(((nowMs - fp.startMs) / 310) * Math.PI));
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 + pulse * 0.55})`;
          ctx.lineWidth = 3.2;
          ctx.lineCap = "round";
          for (let m = -1; m <= 1; m++) {
            const mx = m * 36;
            const my = -64 - pulse * 7;
            ctx.beginPath();
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + m * 6, my - 11);
            ctx.stroke();
          }
        }

        ctx.restore();

        // 6. Cute comic pleading bubble right above/below the begging cat paw
        if (reach > 0.65) {
          const bText = "Cho xin 1 lá đi mà!";
          const bFont = Math.max(10.5, Math.round(12.5 * pScale));
          ctx.font = `900 ${bFont}px ${fonts.sans}`;
          const bw = Math.min(width - 20, ctx.measureText(bText).width + 22);
          const bh = Math.round(26 * Math.max(0.82, pScale));
          const bx = Math.max(
            bw * 0.5 + 10,
            Math.min(width - bw * 0.5 - 10, fp.anchorX)
          );
          const bubbleOff = Math.round(80 * pScale);
          const by = fp.fromBottom
            ? Math.max(24, pawCenterY - bubbleOff)
            : Math.min(height - 24, pawCenterY + bubbleOff);

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          drawRoundedRect(ctx, bx - bw * 0.5, by - bh * 0.5, bw, bh, 12);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2.4;
          ctx.stroke();

          ctx.fillStyle = "#0f172a";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(bText, bx, by);
          ctx.restore();
        }
      }
    }

    // 4. Particles (fire, smoke, spark, star, vortex, confetti)
    for (const p of this.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.kind === "confetti") {
        ctx.fillRect(-p.radius, -p.radius * 0.45, p.radius * 2, p.radius * 0.9);
      } else if (p.kind === "heart") {
        const s = p.radius;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.75);
        ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 1.15, -s * 0.85, 0, -s * 0.25);
        ctx.bezierCurveTo(s * 1.15, -s * 0.85, s * 1.15, s * 0.1, 0, s * 0.75);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "star") {
        ctx.beginPath();
        for (let s = 0; s < 4; s++) {
          const a = (s * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * p.radius * 1.4, Math.sin(a) * p.radius * 1.4);
          ctx.lineTo(
            Math.cos(a + Math.PI / 4) * p.radius * 0.45,
            Math.sin(a + Math.PI / 4) * p.radius * 0.45
          );
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "spark") {
        ctx.fillRect(-p.radius * 1.4, -p.radius * 0.4, p.radius * 2.8, p.radius * 0.8);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Screen flash overlays
    this.flashes = this.flashes.filter((f) => {
      const p = (nowMs - f.startMs) / f.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;
      const alpha = f.maxAlpha * Math.pow(1 - p, 2);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = f.color;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      return true;
    });

    // 6. Elastic Comic Impact Stamps
    this.stamps = this.stamps.filter((st) => {
      const p = (nowMs - st.startMs) / st.durationMs;
      if (p < 0) return true;
      if (p >= 1) return false;

      // Elastic slam-in during first 18%, steady hold, smooth rise & fade in last 28%
      let scale = 1;
      if (p < 0.14) {
        const u = p / 0.14;
        scale = lerp(2.15, 0.92, u * u);
      } else if (p < 0.24) {
        const u = (p - 0.14) / 0.1;
        scale = lerp(0.92, 1.0, u);
      }
      const alpha = p > 0.72 ? (1 - p) / 0.28 : 1;
      const floatY = p > 0.72 ? -((p - 0.72) / 0.28) * 26 : 0;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(st.x, st.y + floatY);
      ctx.rotate(st.tiltRad);
      ctx.scale(scale, scale);

      const stampScaleMul = Math.max(0.76, Math.min(1, width / 460));
      const titleFontSize = Math.round(16 * stampScaleMul);
      const subFontSize = Math.round(10.5 * stampScaleMul);
      ctx.font = `900 ${titleFontSize}px ${fonts.sans}`;
      const titleW = ctx.measureText(st.title).width;
      ctx.font = `700 ${subFontSize}px ${fonts.sans}`;
      const subW = st.subtitle ? ctx.measureText(st.subtitle).width : 0;
      const maxBoxW = Math.max(180, width - 24);
      const boxW = Math.min(maxBoxW, Math.max(titleW, subW) + 30);
      const boxH = st.subtitle ? Math.round(48 * stampScaleMul) : Math.round(34 * stampScaleMul);

      ctx.shadowColor = st.color;
      ctx.shadowBlur = 18;
      drawRoundedRect(ctx, -boxW * 0.5, -boxH * 0.5, boxW, boxH, 12);
      ctx.fillStyle = st.bgHex;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = st.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = st.color;
      ctx.font = `900 ${titleFontSize}px ${fonts.sans}`;
      ctx.fillText(st.title, 0, st.subtitle ? -8 * stampScaleMul : 0, boxW - 16);

      if (st.subtitle) {
        ctx.fillStyle = "#f8fafc";
        ctx.font = `700 ${subFontSize}px ${fonts.sans}`;
        ctx.fillText(st.subtitle, 0, 11 * stampScaleMul, boxW - 16);
      }

      ctx.restore();
      return true;
    });
  }
}
