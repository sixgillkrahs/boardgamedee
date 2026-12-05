import { drawRoundedRect, getCanvasFontFamilies, type ParticleSystem } from "@/canvas/engine";
import { drawZucZacCard2D, drawZucZacCoin2D } from "@/canvas/zuc-zac-art";
import { getZucZacCard, type ZucZacAnimEvent } from "@/cartridges/zuc-zac";

export interface Rect2D {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ZucZacFxAnchors {
  deckOrigin: Point2D;
  goldBank: Point2D;
  redBank: Point2D;
  diceCenter: Point2D;
  tableCenter: Point2D;
  cardRects: Map<string, Rect2D>;
  seatCenters: Map<number, Point2D>;
}

interface FlyingCardFx {
  cardId: string;
  startX: number;
  startY: number;
  startW: number;
  startH: number;
  endX: number;
  endY: number;
  startMs: number;
  durMs: number;
  arcHeight: number;
  spinDir: number;
  trailColor: string;
}

interface FlyingCoinFx {
  kind: "gold" | "red";
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  startMs: number;
  durMs: number;
  arcHeight: number;
}

interface FloatingTextFx {
  text: string;
  x: number;
  y: number;
  color: string;
  stroke: string;
  fontSize: number;
  startMs: number;
  durMs: number;
}

interface ShockwaveFx {
  x: number;
  y: number;
  maxR: number;
  color: string;
  startMs: number;
  durMs: number;
}

interface CenterBannerFx {
  title: string;
  sub: string;
  tone: "gold" | "emerald" | "rose";
  startMs: number;
  durMs: number;
}

interface CardDealFx {
  startMs: number;
  durMs: number;
  delayMs: number;
  fromX: number;
  fromY: number;
}

function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

function easeOutBack(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export class ZucZacFxManager {
  flyingCards: FlyingCardFx[] = [];
  flyingCoins: FlyingCoinFx[] = [];
  floatingTexts: FloatingTextFx[] = [];
  shockwaves: ShockwaveFx[] = [];
  banner: CenterBannerFx | null = null;
  cardDeals: Map<string, CardDealFx> = new Map();
  diePopMs: Map<number, number> = new Map();
  seatFlash: Map<number, { color: string; untilMs: number }> = new Map();
  screenShakeEndMs = 0;
  screenShakeMag = 0;

  reset() {
    this.flyingCards = [];
    this.flyingCoins = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.banner = null;
    this.cardDeals.clear();
    this.diePopMs.clear();
    this.seatFlash.clear();
    this.screenShakeEndMs = 0;
    this.screenShakeMag = 0;
  }

  triggerShake(nowMs: number, mag: number, durMs = 300) {
    this.screenShakeMag = Math.max(this.screenShakeMag, mag);
    this.screenShakeEndMs = Math.max(this.screenShakeEndMs, nowMs + durMs);
  }

  getShakeOffset(nowMs: number): Point2D {
    if (nowMs >= this.screenShakeEndMs) {
      this.screenShakeMag = 0;
      return { x: 0, y: 0 };
    }
    const rem = Math.max(0, (this.screenShakeEndMs - nowMs) / 300);
    const mag = this.screenShakeMag * Math.min(1, rem);
    return {
      x: (Math.random() - 0.5) * 2 * mag,
      y: (Math.random() - 0.5) * 2 * mag,
    };
  }

  /** Register newly appeared cards on the table so they smoothly deal in from the deck! */
  registerDealtCards(
    newIds: string[],
    deckOrigin: Point2D,
    nowMs: number,
    staggerMs = 45
  ) {
    newIds.forEach((id, idx) => {
      this.cardDeals.set(id, {
        startMs: nowMs,
        durMs: 340,
        delayMs: idx * staggerMs,
        fromX: deckOrigin.x,
        fromY: deckOrigin.y,
      });
    });
  }

  /** Computes the animated deal-in transform for a card on the table */
  getCardDealTransform(
    cardId: string,
    targetX: number,
    targetY: number,
    nowMs: number
  ): { x: number; y: number; scale: number; alpha: number; angle: number } | null {
    const deal = this.cardDeals.get(cardId);
    if (!deal) return null;
    const elapsed = nowMs - deal.startMs - deal.delayMs;
    if (elapsed < 0) {
      return { x: deal.fromX, y: deal.fromY, scale: 0.45, alpha: 0, angle: -0.18 };
    }
    const t = elapsed / deal.durMs;
    if (t >= 1) {
      this.cardDeals.delete(cardId);
      return null;
    }
    const e = easeOutCubic(t);
    const s = 0.62 + 0.38 * easeOutBack(t);
    return {
      x: deal.fromX + (targetX - deal.fromX) * e,
      y: deal.fromY + (targetY - deal.fromY) * e - Math.sin(t * Math.PI) * 18,
      scale: s,
      alpha: Math.min(1, t * 2.6),
      angle: (1 - e) * -0.16,
    };
  }

  /** Trigger juicy spring pop + sparks when a player locks or unlocks a die */
  triggerDieLockPop(
    dieIndex: number,
    cx: number,
    cy: number,
    locked: boolean,
    particles: ParticleSystem,
    nowMs: number
  ) {
    this.diePopMs.set(dieIndex, nowMs);
    this.shockwaves.push({
      x: cx,
      y: cy,
      maxR: 34,
      color: locked ? "#facc15" : "#38bdf8",
      startMs: nowMs,
      durMs: 280,
    });
    const colors = locked ? ["#fde047", "#f59e0b", "#fffbeb"] : ["#7dd3fc", "#38bdf8", "#e0f2fe"];
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.35;
      const spd = 38 + Math.random() * 52;
      particles.spawn({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 10,
        radius: 1.8 + Math.random() * 1.4,
        color: colors[i % colors.length],
        life: 0.32,
        maxLife: 0.32,
      });
    }
  }

  /** Trigger subtle landing dust/spark ring when a rolling die hits the felt */
  triggerDieLandBurst(cx: number, cy: number, particles: ParticleSystem, nowMs: number) {
    this.shockwaves.push({
      x: cx,
      y: cy,
      maxR: 28,
      color: "rgba(254, 240, 138, 0.75)",
      startMs: nowMs,
      durMs: 240,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const spd = 28 + Math.random() * 44;
      particles.spawn({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 12,
        radius: 1.6 + Math.random() * 1.3,
        color: i % 2 === 0 ? "#fde047" : "#ffffff",
        life: 0.28,
        maxLife: 0.28,
      });
    }
  }

  getDiePopScale(dieIndex: number, nowMs: number): number {
    const start = this.diePopMs.get(dieIndex);
    if (!start) return 1;
    const t = (nowMs - start) / 210;
    if (t >= 1) {
      this.diePopMs.delete(dieIndex);
      return 1;
    }
    return 1 + Math.sin(t * Math.PI) * (1 - t * 0.4) * 0.16;
  }

  getSeatFlash(seatNo: number, nowMs: number): { color: string; alpha: number } | null {
    const f = this.seatFlash.get(seatNo);
    if (!f) return null;
    if (nowMs >= f.untilMs) {
      this.seatFlash.delete(seatNo);
      return null;
    }
    const alpha = Math.min(1, (f.untilMs - nowMs) / 480);
    return { color: f.color, alpha };
  }

  /** Trigger rich visual animations for every cartridge event (CLAIM, COMBO, STEAL, ZUC_ZAC, BUST, WIN) */
  triggerAnim(
    anim: ZucZacAnimEvent,
    anchors: ZucZacFxAnchors,
    particles: ParticleSystem,
    nowMs: number
  ) {
    const actorPt = anchors.seatCenters.get(anim.actorSeatNo) ?? anchors.tableCenter;

    if (anim.kind === "CLAIM" || anim.kind === "COMBO") {
      const cardId = anim.cardIds?.[anim.cardIds.length - 1];
      const srcRect = cardId ? anchors.cardRects.get(cardId) : undefined;
      const startX = srcRect ? srcRect.x + srcRect.w / 2 : anchors.tableCenter.x;
      const startY = srcRect ? srcRect.y + srcRect.h / 2 : anchors.tableCenter.y;
      const startW = srcRect?.w ?? 92;
      const startH = srcRect?.h ?? 128;

      if (cardId) {
        this.flyingCards.push({
          cardId,
          startX,
          startY,
          startW,
          startH,
          endX: actorPt.x,
          endY: actorPt.y,
          startMs: nowMs,
          durMs: 520,
          arcHeight: 68,
          spinDir: actorPt.x >= startX ? 1 : -1,
          trailColor: anim.kind === "COMBO" ? "#facc15" : "#34d399",
        });
      }

      this.shockwaves.push({
        x: startX,
        y: startY,
        maxR: 68,
        color: anim.kind === "COMBO" ? "#fde047" : "#34d399",
        startMs: nowMs,
        durMs: 420,
      });
      this.seatFlash.set(anim.actorSeatNo, {
        color: anim.kind === "COMBO" ? "#facc15" : "#34d399",
        untilMs: nowMs + 650,
      });

      const pts = anim.pointsDelta ?? 0;
      this.floatingTexts.push({
        text: anim.kind === "COMBO" ? `COMBO +${pts}đ!` : `+${pts}đ`,
        x: actorPt.x,
        y: actorPt.y - 8,
        color: anim.kind === "COMBO" ? "#fde047" : "#6ee7b7",
        stroke: "#052e16",
        fontSize: anim.kind === "COMBO" ? 22 : 19,
        startMs: nowMs + 220,
        durMs: 1100,
      });

      const sparkColors =
        anim.kind === "COMBO"
          ? ["#fde047", "#f59e0b", "#34d399", "#ffffff"]
          : ["#34d399", "#6ee7b7", "#fde047", "#ffffff"];
      for (let i = 0; i < (anim.kind === "COMBO" ? 24 : 16); i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 55 + Math.random() * 115;
        particles.spawn({
          x: startX,
          y: startY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          radius: 2 + Math.random() * 2.2,
          color: sparkColors[i % sparkColors.length],
          life: 0.55 + Math.random() * 0.25,
          maxLife: 0.8,
        });
      }

      if (anim.kind === "COMBO") {
        this.triggerShake(nowMs, 4, 240);
        this.banner = {
          title: "COMBO x2!",
          sub: `+${pts} điểm (gồm +3đ thưởng Combo)`,
          tone: "gold",
          startMs: nowMs,
          durMs: 1650,
        };
      }
    } else if (anim.kind === "STEAL") {
      const victimPt =
        (anim.targetSeatNo !== undefined
          ? anchors.seatCenters.get(anim.targetSeatNo)
          : undefined) ?? anchors.tableCenter;
      const cardId = anim.cardIds?.[0];
      if (cardId) {
        this.flyingCards.push({
          cardId,
          startX: victimPt.x,
          startY: victimPt.y,
          startW: 76,
          startH: 106,
          endX: actorPt.x,
          endY: actorPt.y,
          startMs: nowMs,
          durMs: 620,
          arcHeight: 82,
          spinDir: actorPt.x >= victimPt.x ? 1 : -1,
          trailColor: "#fb7185",
        });
      }
      this.triggerShake(nowMs, 6, 320);
      if (anim.targetSeatNo !== undefined) {
        this.seatFlash.set(anim.targetSeatNo, {
          color: "#f43f5e",
          untilMs: nowMs + 700,
        });
      }
      this.seatFlash.set(anim.actorSeatNo, {
        color: "#fde047",
        untilMs: nowMs + 700,
      });
      this.shockwaves.push({
        x: victimPt.x,
        y: victimPt.y,
        maxR: 60,
        color: "#fb7185",
        startMs: nowMs,
        durMs: 420,
      });
      this.floatingTexts.push({
        text: `CƯỚP +${anim.pointsDelta ?? 0}đ!`,
        x: actorPt.x,
        y: actorPt.y - 10,
        color: "#fde047",
        stroke: "#881337",
        fontSize: 20,
        startMs: nowMs + 260,
        durMs: 1200,
      });
      this.banner = {
        title: "CƯỚP BÀI!",
        sub: anim.textVi,
        tone: "rose",
        startMs: nowMs,
        durMs: 1650,
      };
      for (let i = 0; i < 20; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 110;
        particles.spawn({
          x: victimPt.x,
          y: victimPt.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          radius: 2 + Math.random() * 2,
          color: i % 2 === 0 ? "#fb7185" : "#fde047",
          life: 0.6,
          maxLife: 0.6,
        });
      }
    } else if (anim.kind === "ZUC_ZAC") {
      this.triggerShake(nowMs, 7, 380);
      this.seatFlash.set(anim.actorSeatNo, {
        color: "#fde047",
        untilMs: nowMs + 1100,
      });
      this.flyingCoins.push({
        kind: "gold",
        startX: anchors.goldBank.x,
        startY: anchors.goldBank.y,
        endX: actorPt.x,
        endY: actorPt.y,
        startMs: nowMs,
        durMs: 680,
        arcHeight: 75,
      });
      this.shockwaves.push({
        x: anchors.diceCenter.x,
        y: anchors.diceCenter.y,
        maxR: 150,
        color: "#fde047",
        startMs: nowMs,
        durMs: 620,
      });
      this.floatingTexts.push({
        text: "ZUC ZAC +15đ!",
        x: actorPt.x,
        y: actorPt.y - 12,
        color: "#fef08a",
        stroke: "#78350f",
        fontSize: 23,
        startMs: nowMs + 260,
        durMs: 1450,
      });
      this.banner = {
        title: "ZUC ZAC! +15 ĐIỂM",
        sub: "5 mặt xúc xắc giống hệt nhau — Nhận Xu Vàng!",
        tone: "gold",
        startMs: nowMs,
        durMs: 2200,
      };
      for (let i = 0; i < 38; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 165;
        particles.spawn({
          x: anchors.diceCenter.x,
          y: anchors.diceCenter.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          radius: 2.4 + Math.random() * 2.8,
          color: ["#fde047", "#f59e0b", "#ffffff", "#34d399"][i % 4],
          life: 0.9 + Math.random() * 0.4,
          maxLife: 1.3,
        });
      }
    } else if (anim.kind === "BUST") {
      this.triggerShake(nowMs, 4.5, 260);
      this.seatFlash.set(anim.actorSeatNo, {
        color: "#ef4444",
        untilMs: nowMs + 680,
      });
      this.flyingCoins.push({
        kind: "red",
        startX: anchors.redBank.x,
        startY: anchors.redBank.y,
        endX: actorPt.x,
        endY: actorPt.y,
        startMs: nowMs,
        durMs: 560,
        arcHeight: 54,
      });
      this.shockwaves.push({
        x: actorPt.x,
        y: actorPt.y,
        maxR: 48,
        color: "#ef4444",
        startMs: nowMs + 340,
        durMs: 360,
      });
      const isArena = (anim.pointsDelta ?? -5) === 0;
      this.floatingTexts.push({
        text: isArena ? "-1 MẠNG!" : "-5đ",
        x: actorPt.x,
        y: actorPt.y - 8,
        color: "#fda4af",
        stroke: "#4c0519",
        fontSize: 20,
        startMs: nowMs + 280,
        durMs: 1100,
      });
      for (let i = 0; i < 14; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 80;
        particles.spawn({
          x: actorPt.x,
          y: actorPt.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 16,
          radius: 2 + Math.random() * 1.8,
          color: i % 2 === 0 ? "#ef4444" : "#fca5a5",
          life: 0.45,
          maxLife: 0.45,
        });
      }
    } else if (anim.kind === "WIN") {
      this.triggerShake(nowMs, 5, 320);
      for (let i = 0; i < 42; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 170;
        particles.spawn({
          x: anchors.tableCenter.x,
          y: anchors.tableCenter.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 50,
          radius: 2.5 + Math.random() * 2.8,
          color: ["#fde047", "#34d399", "#38bdf8", "#fb7185"][i % 4],
          life: 1.1 + Math.random() * 0.5,
          maxLife: 1.6,
        });
      }
    }
  }

  /** Render all active FX overlays (shockwaves, flying cards, flying coins, floating popups, center banners) */
  render(
    ctx: CanvasRenderingContext2D,
    particles: ParticleSystem,
    width: number,
    height: number,
    nowMs: number
  ) {
    const fonts = getCanvasFontFamilies();

    // 1. Expanding Shockwaves
    this.shockwaves = this.shockwaves.filter((sw) => {
      const t = (nowMs - sw.startMs) / sw.durMs;
      if (t < 0) return true;
      if (t >= 1) return false;
      const e = easeOutCubic(t);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(4, sw.maxR * e), 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.2, 4 * (1 - t));
      ctx.stroke();
      ctx.restore();
      return true;
    });

    // 2. Flying Claimed / Stolen Cards along smooth parabolic arcs
    this.flyingCards = this.flyingCards.filter((fc) => {
      const t = (nowMs - fc.startMs) / fc.durMs;
      if (t < 0) return true;
      if (t >= 1) return false;
      const e = easeOutCubic(t);
      const cx = fc.startX + (fc.endX - fc.startX) * e;
      const cy =
        fc.startY + (fc.endY - fc.startY) * e - Math.sin(t * Math.PI) * fc.arcHeight;
      const scale = 1.06 - 0.54 * e;
      const angle = Math.sin(t * Math.PI) * 0.22 * fc.spinDir;
      const alpha = t > 0.82 ? Math.max(0, 1 - (t - 0.82) / 0.18) : 1;

      // Subtle glowing comet particle trail
      if (Math.random() < 0.55) {
        particles.spawn({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 18,
          vy: (Math.random() - 0.5) * 18,
          radius: 1.8 + Math.random() * 1.4,
          color: fc.trailColor,
          life: 0.25,
          maxLife: 0.25,
        });
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      drawZucZacCard2D(
        ctx,
        -fc.startW / 2,
        -fc.startH / 2,
        fc.startW,
        fc.startH,
        getZucZacCard(fc.cardId),
        {
          matching: false,
          hovered: false,
          nowMs,
        }
      );
      ctx.restore();
      return true;
    });

    // 3. Flying Gold (+15) / Red (-5) Coins
    this.flyingCoins = this.flyingCoins.filter((coin) => {
      const t = (nowMs - coin.startMs) / coin.durMs;
      if (t < 0) return true;
      if (t >= 1) return false;
      const e = easeOutCubic(t);
      const cx = coin.startX + (coin.endX - coin.startX) * e;
      const cy =
        coin.startY +
        (coin.endY - coin.startY) * e -
        Math.sin(t * Math.PI) * coin.arcHeight;
      const flipScaleX = 0.35 + 0.65 * Math.abs(Math.cos(t * Math.PI * 3));
      const scale = 1.25 - 0.35 * e;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale * flipScaleX, scale);
      drawZucZacCoin2D(ctx, 0, 0, 18, coin.kind);
      ctx.restore();
      return true;
    });

    // 4. Floating Score Popups (+12đ, -5đ, ZUC ZAC +15đ!)
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      const t = (nowMs - ft.startMs) / ft.durMs;
      if (t < 0) return true;
      if (t >= 1) return false;
      const pop = t < 0.22 ? easeOutBack(t / 0.22) : 1;
      const rise = easeOutCubic(t) * 34;
      const alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y - rise);
      ctx.scale(pop, pop);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `900 ${ft.fontSize}px ${fonts.sans}`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = ft.stroke;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
      return true;
    });

    // 5. Dramatic Center Event Banner (ZUC ZAC! / COMBO x2! / CƯỚP BÀI!)
    if (this.banner) {
      const b = this.banner;
      const t = (nowMs - b.startMs) / b.durMs;
      if (t >= 1) {
        this.banner = null;
      } else if (t >= 0) {
        const enter = t < 0.18 ? easeOutBack(t / 0.18) : 1;
        const alpha = t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1;
        const bw = Math.min(360, width - 36);
        const bh = 62;
        const bx = width / 2;
        const by = Math.min(height * 0.42, height - 130);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(bx, by);
        ctx.scale(enter, enter);
        drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 16);
        ctx.fillStyle =
          b.tone === "gold"
            ? "rgba(120, 53, 15, 0.96)"
            : b.tone === "rose"
              ? "rgba(136, 19, 55, 0.96)"
              : "rgba(6, 78, 59, 0.96)";
        ctx.fill();
        ctx.strokeStyle =
          b.tone === "gold"
            ? "#fde047"
            : b.tone === "rose"
              ? "#fb7185"
              : "#34d399";
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = b.tone === "gold" ? "#fef08a" : "#ffffff";
        ctx.font = `900 19px ${fonts.sans}`;
        ctx.fillText(b.title, 0, -9, bw - 24);

        ctx.fillStyle = "#f1f5f9";
        ctx.font = `700 11.5px ${fonts.sans}`;
        ctx.fillText(b.sub, 0, 14, bw - 24);
        ctx.restore();
      }
    }
  }
}
