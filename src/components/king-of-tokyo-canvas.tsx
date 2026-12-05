"use client";

import React, { useEffect, useRef } from "react";
import {
  KOT_MONSTERS,
  type KotPlayerState,
  type KotPlayerView,
} from "@/cartridges/king-of-tokyo";
import {
  drawKotArenaBackground,
  drawKotDie,
  drawKotMonsterAvatar,
  drawKotRoundedRect,
  drawKotToken,
  type KotTokenKind,
} from "@/canvas/king-of-tokyo-art";

export interface KotTourRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface KotTourAnchors {
  tokyoArena?: KotTourRect;
  diceTray?: KotTourRect;
  monsterStrip?: KotTourRect;
}

interface HitBox {
  kind: "die";
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FloatingFx {
  text: string;
  color: string;
  xFrac: number;
  yFrac: number;
  startMs: number;
  durMs: number;
}

interface ShockwaveFx {
  xFrac: number;
  yFrac: number;
  color: string;
  startMs: number;
  durMs: number;
  maxR: number;
}

export interface KingOfTokyoCanvasProps {
  view: KotPlayerView | null;
  canInteractDice: boolean;
  onClickDie?: (dieIndex: number) => void;
  tourAnchorsRef?: React.MutableRefObject<KotTourAnchors>;
}

export function KingOfTokyoCanvas({
  view,
  canInteractDice,
  onClickDie,
  tourAnchorsRef,
}: KingOfTokyoCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitsRef = useRef<HitBox[]>([]);
  const hoveredDieRef = useRef<number | null>(null);
  const lastSeqRef = useRef<number>(0);
  const rollStartMsRef = useRef<number>(0);
  const shakeStartMsRef = useRef<number>(0);
  const floatsRef = useRef<FloatingFx[]>([]);
  const wavesRef = useRef<ShockwaveFx[]>([]);

  const propsRef = useRef({
    view,
    canInteractDice,
    onClickDie,
    tourAnchorsRef,
  });

  useEffect(() => {
    propsRef.current = { view, canInteractDice, onClickDie, tourAnchorsRef };
  });

  // Trigger combat / roll VFX whenever actionSeq advances
  useEffect(() => {
    if (!view || !view.lastAction) return;
    if (view.actionSeq === lastSeqRef.current) return;
    lastSeqRef.current = view.actionSeq;

    const now = performance.now();
    const act = view.lastAction;

    if (act.kind === "roll") {
      rollStartMsRef.current = now;
      wavesRef.current.push({
        xFrac: 0.5,
        yFrac: 0.78,
        color: "#38bdf8",
        startMs: now,
        durMs: 520,
        maxR: 96,
      });
    } else if (act.kind === "attack" || act.kind === "eliminate") {
      shakeStartMsRef.current = now;
      wavesRef.current.push({
        xFrac: 0.5,
        yFrac: 0.38,
        color: "#fb7185",
        startMs: now,
        durMs: 650,
        maxR: 130,
      });
      floatsRef.current.push({
        text: act.kind === "eliminate" ? "K.O.!" : "TẤN CÔNG!",
        color: "#fda4af",
        xFrac: 0.5,
        yFrac: 0.36,
        startMs: now,
        durMs: 1300,
      });
    } else if (act.kind === "enter_tokyo") {
      wavesRef.current.push({
        xFrac: 0.5,
        yFrac: 0.38,
        color: "#fde047",
        startMs: now,
        durMs: 650,
        maxR: 120,
      });
      floatsRef.current.push({
        text: act.value ? `+${act.value}★ TOKYO!` : "CHIẾM TOKYO!",
        color: "#fde047",
        xFrac: 0.5,
        yFrac: 0.32,
        startMs: now,
        durMs: 1400,
      });
    } else if (act.kind === "yield_tokyo") {
      floatsRef.current.push({
        text: "RÚT KHỎI TOKYO",
        color: "#7dd3fc",
        xFrac: 0.5,
        yFrac: 0.34,
        startMs: now,
        durMs: 1250,
      });
    } else if (act.kind === "heal") {
      floatsRef.current.push({
        text: act.value ? `+${act.value} MÁU` : "HỒI MÁU",
        color: "#4ade80",
        xFrac: 0.5,
        yFrac: 0.48,
        startMs: now,
        durMs: 1200,
      });
    } else if (act.kind === "win") {
      shakeStartMsRef.current = now;
      floatsRef.current.push({
        text: "VUA TOKYO ĐĂNG QUANG!",
        color: "#fde047",
        xFrac: 0.5,
        yFrac: 0.38,
        startMs: now,
        durMs: 2200,
      });
    }
  }, [view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let width = 320;
    let height = 220;

    const resize = () => {
      const nextW = Math.max(260, Math.floor(container.clientWidth));
      const nextH = Math.max(180, Math.floor(container.clientHeight));
      if (nextW === width && nextH === height) return;
      width = nextW;
      height = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const drawTokyoSlot = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      slotW: number,
      slotH: number,
      title: string,
      occupant: KotPlayerState | null,
      isActiveSeat: boolean,
      accent: string
    ) => {
      const x = cx - slotW / 2;
      const y = cy - slotH / 2;
      ctx.save();
      drawKotRoundedRect(ctx, x, y, slotW, slotH, 16);
      ctx.fillStyle = occupant
        ? "rgba(15, 10, 30, 0.72)"
        : "rgba(15, 23, 42, 0.56)";
      ctx.fill();
      ctx.lineWidth = occupant ? 2.8 : 1.8;
      ctx.strokeStyle = occupant ? accent : "rgba(226, 232, 240, 0.55)";
      if (!occupant) ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Zone header badge
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = accent;
      ctx.font = `900 ${slotH < 90 ? 9.5 : 11}px system-ui, sans-serif`;
      ctx.fillText(title, cx, y + (slotH < 90 ? 12 : 16));

      if (occupant) {
        const avatarR = Math.max(20, Math.min(slotH * 0.29, slotW * 0.24, 38));
        const ay = y + slotH * 0.48;
        drawKotMonsterAvatar(ctx, occupant.monsterId, cx, ay, avatarR, {
          active: isActiveSeat,
          inTokyo: true,
        });

        // Draw status token medallions beside the occupant avatar if present
        const activeTokens: KotTokenKind[] = [];
        if (occupant.tokens.poison > 0) activeTokens.push("poison");
        if (occupant.tokens.shrink > 0) activeTokens.push("shrink");
        if (occupant.tokens.smoke > 0) activeTokens.push("smoke");
        if (occupant.mimicTargetCardId) activeTokens.push("mimic");
        if (activeTokens.length > 0) {
          const tSize = Math.max(16, Math.min(22, avatarR * 0.6));
          activeTokens.forEach((tk, idx) => {
            drawKotToken(
              ctx,
              tk,
              cx + avatarR + tSize * 0.65,
              ay - ((activeTokens.length - 1) * tSize * 0.55) / 2 + idx * tSize * 0.95,
              tSize
            );
          });
        }

        const mName = occupant.monsterId
          ? KOT_MONSTERS[occupant.monsterId].name
          : occupant.displayName;
        ctx.fillStyle = "#ffffff";
        ctx.font = `800 ${slotH < 90 ? 10 : 11.5}px system-ui, sans-serif`;
        ctx.fillText(
          `${occupant.displayName} (${mName})`,
          cx,
          y + slotH - (slotH < 90 ? 20 : 25),
          slotW - 14
        );

        ctx.fillStyle = "#fde68a";
        ctx.font = `900 ${slotH < 90 ? 9.5 : 10.5}px ui-monospace, monospace`;
        ctx.fillText(
          `HP ${occupant.hp}/${occupant.maxHp} • ${occupant.vp}★ • ${occupant.energy}⚡`,
          cx,
          y + slotH - (slotH < 90 ? 9 : 11),
          slotW - 12
        );
      } else {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.fillText("Đang trống (+1★ khi vào)", cx, cy + 6, slotW - 14);
      }
      ctx.restore();
    };

    const render = (nowMs: number) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const {
        view: curView,
        canInteractDice: curCanDice,
        tourAnchorsRef: anchorsOut,
      } = propsRef.current;

      const t = nowMs / 1000;
      const hits: HitBox[] = [];
      const localAnchors: KotTourAnchors = {};

      ctx.save();
      const shakeAge = nowMs - shakeStartMsRef.current;
      if (shakeAge >= 0 && shakeAge < 340) {
        const decay = 1 - shakeAge / 340;
        ctx.translate(
          Math.sin(shakeAge * 0.06) * 5 * decay,
          Math.cos(shakeAge * 0.08) * 3.5 * decay
        );
      }

      drawKotArenaBackground(ctx, width, height, t);

      if (!curView) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fde047";
        ctx.font = "900 20px system-ui, sans-serif";
        ctx.fillText("KING OF TOKYO", width / 2, height * 0.42);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "700 12px system-ui, sans-serif";
        ctx.fillText(
          "2–6 Quái Thú • 66 Thẻ Power Cards • Đấu Trường Tokyo City & Bay",
          width / 2,
          height * 0.56,
          width - 28
        );
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      const compactH = height < 270;
      const topPad = compactH ? 8 : 12;
      const diceAreaH =
        curView.dice.length > 0 ? (compactH ? 66 : 84) : 14;
      const arenaAvailH = Math.max(88, height - topPad - diceAreaH - 12);

      // 1. TOKYO ARENA CENTER (Tokyo City + Tokyo Bay if 5-6P active)
      const showBay = curView.tokyoBayEnabled;
      const slotGap = 12;
      const maxSlotW = showBay
        ? Math.min(240, (width - 32 - slotGap) / 2)
        : Math.min(280, width - 32);
      const slotH = Math.min(arenaAvailH, compactH ? 112 : 148);
      const arenaCy = topPad + arenaAvailH / 2;

      const cityOcc =
        curView.tokyoCitySeatNo !== null
          ? (curView.players.find((p) => p.seatNo === curView.tokyoCitySeatNo) ??
            null)
          : null;
      const bayOcc =
        curView.tokyoBaySeatNo !== null
          ? (curView.players.find((p) => p.seatNo === curView.tokyoBaySeatNo) ??
            null)
          : null;

      if (showBay) {
        const totalArenaW = maxSlotW * 2 + slotGap;
        const leftCx = width / 2 - maxSlotW / 2 - slotGap / 2;
        const rightCx = width / 2 + maxSlotW / 2 + slotGap / 2;
        localAnchors.tokyoArena = {
          x: width / 2 - totalArenaW / 2,
          y: arenaCy - slotH / 2,
          w: totalArenaW,
          h: slotH,
        };
        drawTokyoSlot(
          ctx,
          leftCx,
          arenaCy,
          maxSlotW,
          slotH,
          "TOKYO CITY (+2★ ĐẦU LƯỢT)",
          cityOcc,
          cityOcc?.seatNo === curView.activeSeatNo,
          "#f43f5e"
        );
        drawTokyoSlot(
          ctx,
          rightCx,
          arenaCy,
          maxSlotW,
          slotH,
          "TOKYO BAY (5–6 NGƯỜI)",
          bayOcc,
          bayOcc?.seatNo === curView.activeSeatNo,
          "#38bdf8"
        );
      } else {
        localAnchors.tokyoArena = {
          x: width / 2 - maxSlotW / 2,
          y: arenaCy - slotH / 2,
          w: maxSlotW,
          h: slotH,
        };
        drawTokyoSlot(
          ctx,
          width / 2,
          arenaCy,
          maxSlotW,
          slotH,
          "TOKYO CITY (+2★ ĐẦU LƯỢT)",
          cityOcc,
          cityOcc?.seatNo === curView.activeSeatNo,
          "#f43f5e"
        );
      }

      // 2. INTERACTIVE 6-8 DICE TRAY AT BOTTOM OF CANVAS
      if (curView.dice.length > 0) {
        const n = curView.dice.length;
        const gap = n > 6 ? 7 : 10;
        const maxDieByW = (width - 28 - gap * (n - 1)) / n;
        const dieSize = Math.max(
          34,
          Math.min(compactH ? 44 : 54, maxDieByW)
        );
        const totalDiceW = n * dieSize + (n - 1) * gap;
        const startX = (width - totalDiceW) / 2;
        const dieY = height - dieSize - (compactH ? 10 : 14);

        const trayPadX = 12;
        const trayPadY = 8;
        const trayRect = {
          x: startX - trayPadX,
          y: dieY - trayPadY - 4,
          w: totalDiceW + trayPadX * 2,
          h: dieSize + trayPadY * 2 + 4,
        };
        localAnchors.diceTray = trayRect;

        drawKotRoundedRect(
          ctx,
          trayRect.x,
          trayRect.y,
          trayRect.w,
          trayRect.h,
          14
        );
        ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
        ctx.fill();
        ctx.strokeStyle = curCanDice
          ? "rgba(250, 204, 21, 0.7)"
          : "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = curCanDice ? 1.8 : 1.2;
        ctx.stroke();

        const rollAge = nowMs - rollStartMsRef.current;

        curView.dice.forEach((die, idx) => {
          const dx = startX + idx * (dieSize + gap);
          let dy = dieY;
          let rot = 0;

          if (!die.locked && rollAge >= 0 && rollAge < 420) {
            const p = rollAge / 420;
            dy -= Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 16;
            rot = Math.sin(p * Math.PI * 3 + idx) * (1 - p) * 0.45;
          }

          ctx.save();
          if (rot !== 0) {
            ctx.translate(dx + dieSize / 2, dy + dieSize / 2);
            ctx.rotate(rot);
            drawKotDie(ctx, -dieSize / 2, -dieSize / 2, dieSize, die.face, {
              isGreen: die.isGreen,
              locked: die.locked,
              hovered: curCanDice && hoveredDieRef.current === idx,
              clickable: curCanDice,
            });
          } else {
            drawKotDie(ctx, dx, dy, dieSize, die.face, {
              isGreen: die.isGreen,
              locked: die.locked,
              hovered: curCanDice && hoveredDieRef.current === idx,
              clickable: curCanDice,
            });
          }
          ctx.restore();

          if (curCanDice) {
            hits.push({
              kind: "die",
              index: idx,
              x: dx - 3,
              y: dieY - 6,
              w: dieSize + 6,
              h: dieSize + 10,
            });
          }
        });
      }

      // 3. SHOCKWAVE & FLOATING CALLOUT VFX
      wavesRef.current = wavesRef.current.filter((wFx) => {
        const age = nowMs - wFx.startMs;
        if (age < 0 || age > wFx.durMs) return false;
        const p = age / wFx.durMs;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.8;
        ctx.strokeStyle = wFx.color;
        ctx.lineWidth = Math.max(1.5, 4 * (1 - p));
        ctx.beginPath();
        ctx.arc(wFx.xFrac * width, wFx.yFrac * height, 10 + wFx.maxR * p, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return true;
      });

      floatsRef.current = floatsRef.current.filter((fl) => {
        const age = nowMs - fl.startMs;
        if (age < 0 || age > fl.durMs) return false;
        const p = age / fl.durMs;
        const alpha = p < 0.15 ? p / 0.15 : p > 0.72 ? (1 - p) / 0.28 : 1;
        const fx = fl.xFrac * width;
        const fy = fl.yFrac * height - p * 36;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.font = "900 14px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(2, 6, 23, 0.9)";
        ctx.strokeText(fl.text, fx, fy);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fx, fy);
        ctx.restore();
        return true;
      });

      hitsRef.current = hits;
      if (anchorsOut) {
        const rect = canvas.getBoundingClientRect();
        const mapped: KotTourAnchors = {};
        (Object.keys(localAnchors) as Array<keyof KotTourAnchors>).forEach((k) => {
          const r = localAnchors[k];
          if (r) {
            mapped[k] = {
              x: rect.left + r.x,
              y: rect.top + r.y,
              w: r.w,
              h: r.h,
            };
          }
        });
        anchorsOut.current = mapped;
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const findHit = (clientX: number, clientY: number): HitBox | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const h of hitsRef.current) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        return h;
      }
    }
    return null;
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[190px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-xl select-none"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        onPointerMove={(e) => {
          const hit = findHit(e.clientX, e.clientY);
          hoveredDieRef.current = hit ? hit.index : null;
          e.currentTarget.style.cursor = hit ? "pointer" : "default";
        }}
        onPointerLeave={() => {
          hoveredDieRef.current = null;
        }}
        onPointerDown={(e) => {
          const hit = findHit(e.clientX, e.clientY);
          if (hit && propsRef.current.onClickDie) {
            propsRef.current.onClickDie(hit.index);
          }
        }}
      />
    </div>
  );
}
