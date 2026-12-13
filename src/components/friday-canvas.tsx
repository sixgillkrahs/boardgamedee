"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawFridayDeckPile2D,
  drawFridayFightingCard2D,
  drawFridayHazardCard2D,
  drawFridayPhaseCard2D,
  drawFridayPirateCard2D,
  drawFridayTableBackdrop2D,
  drawHeartIcon2D,
  drawSwordIcon2D,
} from "@/canvas/friday-art";
import { FridayFxEngine } from "@/canvas/friday-fx";
import { playFridaySfx } from "@/canvas/friday-sfx";
import { getSakugaFX } from "@/components/sakuga-vfx";
import {
  FRIDAY_ABILITY_META,
  type FridayCommand,
  type FridayPhase,
  type FridayPlayerView,
} from "@/cartridges/friday";

export interface FridayCanvasProps {
  mode: "lobby" | "match";
  playerView: FridayPlayerView | null;
  soundEnabled?: boolean;
  onDispatchCommand: (cmd: FridayCommand) => void;
  onInspectPhases?: () => void;
}

export function FridayCanvas({
  mode,
  playerView,
  soundEnabled = true,
  onDispatchCommand,
  onInspectPhases,
}: FridayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const fxEngineRef = useRef<FridayFxEngine>(new FridayFxEngine());
  const lastAnimIdRef = useRef<number>(0);
  const seenCardUidsRef = useRef<Set<string>>(new Set());
  const deckPosRef = useRef<{ x: number; y: number }>({ x: 80, y: 120 });
  const arenaCenterRef = useRef<{ x: number; y: number }>({ x: 450, y: 260 });

  const propsRef = useRef({
    mode,
    playerView,
    soundEnabled,
    onDispatchCommand,
    onInspectPhases,
  });
  propsRef.current = {
    mode,
    playerView,
    soundEnabled,
    onDispatchCommand,
    onInspectPhases,
  };

  // Sync reduced-motion preference
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => fxEngineRef.current.setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // React to server anim events -> SFX + SakugaFX + Canvas physics FX
  useEffect(() => {
    const pv = playerView;
    if (!pv || mode !== "match") {
      lastAnimIdRef.current = 0;
      seenCardUidsRef.current.clear();
      return;
    }

    const fx = fxEngineRef.current;
    const sakuga = getSakugaFX();
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const pageCenterX = rect ? rect.left + rect.width * 0.52 : 500;
    const pageCenterY = rect ? rect.top + rect.height * 0.48 : 300;
    const nowMs = performance.now();

    // Detect newly drawn fighting cards for arc flight animation
    const currentUids = new Set(pv.playedCards.map((p) => p.card.uid));
    if (pv.step === "FightStep") {
      for (const pc of pv.playedCards) {
        if (!seenCardUidsRef.current.has(pc.card.uid)) {
          fx.spawnFlyingCard({
            card: pc.card,
            fromX: deckPosRef.current.x,
            fromY: deckPosRef.current.y,
            toX: arenaCenterRef.current.x,
            toY: arenaCenterRef.current.y,
            startMs: nowMs,
            durationMs: 280,
            w: 84,
            h: 118,
            flipFromBack: true,
          });
        }
      }
    }
    seenCardUidsRef.current = currentUids;

    const fresh = pv.recentAnims.filter((a) => a.id > lastAnimIdRef.current);
    if (fresh.length === 0) return;
    lastAnimIdRef.current = Math.max(
      lastAnimIdRef.current,
      ...fresh.map((a) => a.id)
    );

    for (const ev of fresh) {
      if (ev.kind === "draw") {
        playFridaySfx("draw", soundEnabled);
        sakuga?.sfx("shu", pageCenterX + 40, pageCenterY - 30, {
          size: 56,
          col: "#fde047",
          edge: "#1a140d",
        });
      } else if (ev.kind === "paid_draw") {
        playFridaySfx("paid_draw", soundEnabled);
        fx.spawnPill(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y - 40,
          `${ev.deltaLife ?? -1} HP`,
          nowMs,
          "#ff3b5c",
          "#ffffff"
        );
        sakuga?.burst(pageCenterX, pageCenterY, { r: 28, spikes: 7 });
      } else if (ev.kind === "ability") {
        playFridaySfx("ability", soundEnabled);
        fx.spawnBurst(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y,
          "spark",
          "#fde047",
          "#f59e0b",
          10
        );
        sakuga?.sfx("pon", pageCenterX, pageCenterY - 40, {
          size: 62,
          col: "#86efac",
          edge: "#1a140d",
        });
      } else if (ev.kind === "destroy") {
        playFridaySfx("destroy", soundEnabled);
        fx.spawnSlash(arenaCenterRef.current.x, arenaCenterRef.current.y, nowMs, "#ff3b5c");
        fx.spawnBurst(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y,
          "chip",
          "#ff3b5c",
          "#991b1b",
          12
        );
        fx.triggerShake(nowMs, 5, 220);
        sakuga?.sfx("zuza", pageCenterX, pageCenterY - 25, {
          size: 68,
          col: "#ff3b5c",
          edge: "#1a140d",
        });
      } else if (ev.kind === "win_hazard") {
        playFridaySfx("win", soundEnabled);
        fx.spawnBurst(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y,
          "leaf",
          "#4ade80",
          "#16a34a",
          14
        );
        fx.spawnPill(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y - 30,
          "CHIẾN THẮNG!",
          nowMs,
          "#22c55e",
          "#052e16"
        );
        sakuga?.sfx("don", pageCenterX, pageCenterY - 30, {
          size: 74,
          col: "#4ade80",
          edge: "#1a140d",
        });
      } else if (ev.kind === "lose_hazard") {
        playFridaySfx("lose", soundEnabled);
        fx.triggerShake(nowMs, 7, 300);
        fx.spawnPill(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y - 30,
          `${ev.deltaLife ?? 0} HP`,
          nowMs,
          "#ff3b5c",
          "#ffffff"
        );
        sakuga?.sfx("don", pageCenterX, pageCenterY - 20, {
          size: 72,
          col: "#ff3b5c",
          edge: "#1a140d",
        });
      } else if (ev.kind === "aging") {
        playFridaySfx("aging", soundEnabled);
        fx.spawnPill(
          deckPosRef.current.x,
          deckPosRef.current.y - 24,
          "+1 LÃO HÓA",
          nowMs,
          "#334155",
          "#fca5a5"
        );
      } else if (ev.kind === "phase_up") {
        playFridaySfx("phase_up", soundEnabled);
        fx.spawnBurst(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y,
          "spark",
          "#fde047",
          "#f59e0b",
          16
        );
        sakuga?.sfx("gogo", pageCenterX, pageCenterY - 40, {
          size: 74,
          col: "#fde047",
          edge: "#1a140d",
        });
      } else if (ev.kind === "win_pirate") {
        playFridaySfx("pirate_win", soundEnabled);
        fx.triggerShake(nowMs, 8, 340);
        fx.spawnBurst(
          arenaCenterRef.current.x,
          arenaCenterRef.current.y,
          "spark",
          "#fde047",
          "#38bdf8",
          18
        );
        sakuga?.sfx("don", pageCenterX, pageCenterY - 30, {
          size: 82,
          col: "#fde047",
          edge: "#1a140d",
        });
      } else if (ev.kind === "victory") {
        playFridaySfx("victory", soundEnabled);
        sakuga?.sfx("don", pageCenterX, pageCenterY - 30, {
          size: 88,
          col: "#4ade80",
          edge: "#1a140d",
        });
      } else if (ev.kind === "defeat") {
        playFridaySfx("defeat", soundEnabled);
        fx.triggerShake(nowMs, 9, 420);
      }
    }
  }, [mode, playerView, soundEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(240, Math.round(rect.width));
      const ch = Math.max(180, Math.round(rect.height));
      if (
        canvas.width !== Math.round(cw * dpr) ||
        canvas.height !== Math.round(ch * dpr)
      ) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { cw, ch };
    };

    const ro = new ResizeObserver(() => {
      syncSize();
    });
    ro.observe(canvas);

    const getPt = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = getPt(e);
      const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
      hoveredIdRef.current = hit ? hit.id : null;
      canvas.style.cursor = hit ? "pointer" : "default";
    };

    const onPointerDown = (e: PointerEvent) => {
      const pt = getPt(e);
      const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
      if (!hit) return;

      const { mode: m, playerView: pv, onDispatchCommand: dispatch } =
        propsRef.current;
      if (m !== "match" || !pv) return;

      const id = hit.id;
      if (id === "phase_card") {
        propsRef.current.onInspectPhases?.();
        return;
      }
      if (id.startsWith("hazard:") && pv.step === "ChooseHazardStep") {
        dispatch({ type: "CHOOSE_HAZARD", hazardUid: id.slice("hazard:".length) });
        return;
      }
      if (id.startsWith("pirate:") && pv.step === "ChoosePirateStep") {
        dispatch({ type: "CHOOSE_PIRATE", pirateId: id.slice("pirate:".length) });
        return;
      }
      if (id === "draw_pile" && pv.step === "FightStep" && !pv.pendingAbility) {
        dispatch({ type: "DRAW_CARD" });
        return;
      }
      if (id.startsWith("played:") && pv.step === "FightStep") {
        const uid = id.slice("played:".length);
        if (pv.pendingAbility && pv.pendingAbility.kind !== "sort_3") {
          dispatch({ type: "SELECT_ABILITY_TARGET", targetUid: uid });
        } else {
          dispatch({ type: "ACTIVATE_ABILITY", cardUid: uid });
        }
        return;
      }
      if (id.startsWith("destroy_played:") && pv.step === "DestroyCardsStep") {
        const uid = id.slice("destroy_played:".length);
        dispatch({ type: "DESTROY_CARD", cardUid: uid });
      }
    };

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);

    const render = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const { cw: w, ch: h } = syncSize();
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0055);
      const { mode: m, playerView: pv } = propsRef.current;

      const phase: FridayPhase = pv?.phase ?? "green";
      const shakeOff = fxEngineRef.current.getShakeOffset(now);

      ctx.save();
      ctx.translate(shakeOff.dx, shakeOff.dy);
      drawFridayTableBackdrop2D(ctx, w, h, phase, now);

      const regions: HitRegion[] = [];

      if (m === "match" && pv) {
        const isLandscape = w > h && h <= 500;
        const isPortrait = !isLandscape && w < 640;

        // 1. Choose Hazard Step
        if (pv.step === "ChooseHazardStep") {
          const choices = pv.hazardChoices;
          const count = Math.max(1, choices.length);
          const gap = isLandscape ? 16 : isPortrait ? 14 : 28;
          const maxCardW = isLandscape
            ? Math.min(180, Math.floor((w - 150) / count))
            : isPortrait
              ? Math.min(165, Math.floor((w - 40 - gap * (count - 1)) / count))
              : Math.min(215, Math.floor((w - 180) / count));
          const cardW = Math.max(116, maxCardW);
          const cardH = Math.min(
            Math.round(cardW * 1.42),
            isLandscape ? h - 66 : h - 120
          );
          const totalW = count * cardW + (count - 1) * gap;
          const startX = Math.round((w - totalW) / 2);
          const topY = Math.round(
            isLandscape ? (h - cardH) * 0.58 : (h - cardH) * 0.45
          );

          // Prompt header
          const promptTxt =
            count === 2
              ? "CHỌN 1 HIỂM HỌA ĐỂ ĐỐI MẶT (LÁ CÒN LẠI SẼ BỎ)"
              : "HIỂM HỌA CUỐI GIAI ĐOẠN — CHỌN ĐÁNH HOẶC BỎ QUA";
          ctx.save();
          ctx.font = `900 ${isPortrait ? 10.5 : 12}px system-ui, sans-serif`;
          const pw = Math.min(w - 20, ctx.measureText(promptTxt).width + 28);
          const px = Math.round((w - pw) / 2);
          const py = Math.max(8, topY - 38);
          drawRoundedRect(ctx, px, py, pw, 26, 9);
          ctx.fillStyle = "#1c1610";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#fde047";
          ctx.stroke();
          ctx.fillStyle = "#fef3c7";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(promptTxt, w / 2, py + 13.5, pw - 14);
          ctx.restore();

          for (let i = 0; i < choices.length; i++) {
            const hz = choices[i];
            const hx = startX + i * (cardW + gap);
            const regionId = `hazard:${hz.uid}`;
            const isHov = hoveredIdRef.current === regionId;
            drawFridayHazardCard2D(ctx, hz, hx, topY, cardW, cardH, pv.phase, {
              hovered: isHov,
            });
            regions.push({
              id: regionId,
              shape: "rect",
              x: hx,
              y: topY,
              width: cardW,
              height: cardH,
            });
          }

          // Active Phase Card (Green / Yellow / Red) at top-left when space allows
          if (pv.phase !== "pirates" && !isPortrait) {
            const phaseW = isLandscape ? 104 : 156;
            const phaseH = Math.round(phaseW * (320 / 600));
            const phaseX = isLandscape ? 10 : 18;
            const phaseY = isLandscape ? 10 : 18;
            const phaseGap = isLandscape ? 10 : 14;
            if (phaseX + phaseW + phaseGap <= startX) {
              const phaseLabel =
                pv.phase === "green"
                  ? "GĐ 1 • XANH"
                  : pv.phase === "yellow"
                    ? "GĐ 2 • VÀNG"
                    : "GĐ 3 • ĐỎ";
              drawFridayPhaseCard2D(ctx, pv.phase, phaseX, phaseY, phaseW, phaseH, {
                badgeText: phaseLabel,
                hovered: hoveredIdRef.current === "phase_card",
              });
              regions.push({
                id: "phase_card",
                shape: "rect",
                x: phaseX,
                y: phaseY,
                width: phaseW,
                height: phaseH,
              });
            }
          }

          // Compact deck overview strip if vertical space allows
          if (!isLandscape) {
            const dw = isPortrait ? 52 : 66;
            const dh = Math.round(dw * 1.36);
            const dy = Math.min(h - dh - 10, topY + cardH + 16);
            if (dy + dh <= h - 4) {
              const gapD = 12;
              const startDX = Math.round((w - (dw * 3 + gapD * 2)) / 2);
              drawFridayDeckPile2D(
                ctx,
                startDX,
                dy,
                dw,
                dh,
                pv.robinsonDeckCount,
                "ROBINSON",
                { back: "#92400e", trim: "#78350f", badge: "#fde047", text: "#fef3c7" }
              );
              drawFridayDeckPile2D(
                ctx,
                startDX + dw + gapD,
                dy,
                dw,
                dh,
                pv.hazardDeckCount,
                "HIỂM HỌA",
                { back: "#166534", trim: "#14532d", badge: "#86efac", text: "#dcfce7" }
              );
              drawFridayDeckPile2D(
                ctx,
                startDX + (dw + gapD) * 2,
                dy,
                dw,
                dh,
                pv.agingDeckCount,
                "LÃO HÓA",
                { back: "#334155", trim: "#1e293b", badge: "#fca5a5", text: "#f1f5f9" }
              );
            }
          }
        }

        // 2. Choose Pirate Step (horizontal 15:8 official Pirate Cards)
        else if (pv.step === "ChoosePirateStep") {
          const pirates = pv.pirates;
          const gap = isLandscape ? 14 : isPortrait ? 12 : 24;
          const cardW = isPortrait
            ? Math.min(350, w - 24)
            : isLandscape
              ? Math.min(295, Math.floor((w - 40 - gap) / 2))
              : Math.min(410, Math.floor((w - 80 - gap) / 2));
          const cardH = isPortrait
            ? Math.min(Math.round(cardW * (8 / 15)), Math.floor((h - 76) / 2))
            : Math.min(Math.round(cardW * (8 / 15)), isLandscape ? h - 64 : h - 100);
          const totalW = isPortrait ? cardW : pirates.length * cardW + (pirates.length - 1) * gap;
          const totalH = isPortrait ? pirates.length * cardH + (pirates.length - 1) * gap : cardH;
          const sx = Math.round((w - totalW) / 2);
          const sy = Math.round(isPortrait ? Math.max(44, (h - totalH) * 0.58) : (h - cardH) * 0.56);

          ctx.save();
          ctx.font = `900 ${isPortrait ? 11 : 13}px system-ui, sans-serif`;
          const banner = "CHỌN HẢI TẶC ĐỂ QUYẾT ĐẤU THOÁT KHỎI ĐẢO";
          const bw = Math.min(w - 20, ctx.measureText(banner).width + 28);
          const bannerY = Math.max(8, sy - 38);
          drawRoundedRect(ctx, (w - bw) / 2, bannerY, bw, 28, 9);
          ctx.fillStyle = "#1c1917";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#f59e0b";
          ctx.stroke();
          ctx.fillStyle = "#fde047";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(banner, w / 2, bannerY + 14.5, bw - 16);
          ctx.restore();

          for (let i = 0; i < pirates.length; i++) {
            const p = pirates[i];
            const px = isPortrait ? sx : sx + i * (cardW + gap);
            const py = isPortrait ? sy + i * (cardH + gap) : sy;
            const defeated = pv.defeatedPirateIds.includes(p.id);
            const regionId = `pirate:${p.id}`;
            const isHov = !defeated && hoveredIdRef.current === regionId;
            let overrideTarget: number | undefined = undefined;
            if (p.special === "plus_2_per_aging") {
              const totalAgingPool = pv.config.difficulty >= 3 ? 11 : 10;
              overrideTarget = Math.max(0, totalAgingPool - pv.agingDeckCount) * 2;
            } else if (p.special === "remaining_hazards") {
              overrideTarget = 15;
            }
            drawFridayPirateCard2D(ctx, p, px, py, cardW, cardH, {
              defeated,
              hovered: isHov,
              targetOverride: overrideTarget,
            });
            if (!defeated) {
              regions.push({
                id: regionId,
                shape: "rect",
                x: px,
                y: py,
                width: cardW,
                height: cardH,
              });
            }
          }
        }

        // 3. Fight Step or Destroy Cards Step
        else if (pv.step === "FightStep" || pv.step === "DestroyCardsStep") {
          const summary = pv.fightSummary;
          const pad = isPortrait ? 8 : isLandscape ? 10 : 18;
          const isPirateFight = Boolean(pv.activePirate && !pv.activeHazard);

          // Threat Card (Vertical Hazard or Horizontal 15:8 Pirate) + Draw Pile positioning
          const meterH = isPortrait ? 72 : isLandscape ? 60 : 68;
          const threatMaxH = isLandscape
            ? Math.max(96, h - pad * 2 - meterH - 8)
            : Math.max(120, h - pad * 2 - meterH - 12);
          const threatW = isPirateFight
            ? isPortrait
              ? Math.min(220, Math.round(w * 0.58))
              : isLandscape
                ? Math.min(198, Math.round(w * 0.3))
                : Math.min(248, Math.round(w * 0.23))
            : isPortrait
              ? Math.min(126, Math.round(w * 0.34))
              : isLandscape
                ? Math.min(132, Math.floor(threatMaxH / 1.38))
                : Math.min(180, Math.round(w * 0.2), Math.floor(threatMaxH / 1.4));
          const threatH = isPirateFight
            ? Math.round(threatW * (8 / 15))
            : Math.min(threatMaxH, Math.round(threatW * 1.4));

          const deckW = isPortrait ? 64 : isLandscape ? 62 : 84;
          const deckH = Math.round(deckW * 1.38);

          const threatX = pad;
          const threatY = pad;

          if (pv.activeHazard) {
            drawFridayHazardCard2D(
              ctx,
              pv.activeHazard,
              threatX,
              threatY,
              threatW,
              threatH,
              pv.phase,
              {
                activeMode: true,
                effectivePhase: summary?.effectivePhase ?? pv.phase,
              }
            );
          } else if (pv.activePirate) {
            drawFridayPirateCard2D(
              ctx,
              pv.activePirate,
              threatX,
              threatY,
              threatW,
              threatH,
              {
                targetOverride: summary?.targetHazardValue,
                activeMode: true,
              }
            );
          }

          // Combat Meter Bar next to or below Threat
          const meterX = isPortrait && !isPirateFight ? threatX + threatW + 10 : threatX;
          const meterY =
            isPortrait && !isPirateFight
              ? threatY
              : isPortrait && isPirateFight
                ? Math.max(threatY + threatH, threatY + deckH) + 8
                : threatY + threatH + 8;
          const meterW = isPortrait
            ? w - meterX - pad
            : isLandscape && !isPirateFight
              ? Math.max(145, threatW + deckW + 8)
              : Math.max(180, threatW);

          if (summary) {
            ctx.save();
            drawRoundedRect(ctx, meterX, meterY, meterW, meterH, 10);
            ctx.fillStyle = "#1c1610";
            ctx.fill();
            ctx.lineWidth = 2.4;
            ctx.strokeStyle = summary.isWinning ? "#22c55e" : "#ff3b5c";
            ctx.stroke();

            drawSwordIcon2D(ctx, meterX + 18, meterY + 20, 10, "#fde047");
            ctx.fillStyle = "#fef3c7";
            ctx.font = "900 13px system-ui, sans-serif";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(
              `${summary.effectiveFightTotal} / ${summary.targetHazardValue}`,
              meterX + 34,
              meterY + 20
            );

            ctx.textAlign = "right";
            ctx.font = "900 11px system-ui, sans-serif";
            ctx.fillStyle = summary.isWinning ? "#4ade80" : "#fda4af";
            ctx.fillText(
              summary.isWinning ? "ĐỦ SỨC THẮNG" : `THIẾU ${summary.deficit}`,
              meterX + meterW - 10,
              meterY + 20
            );

            // Progress fill bar
            const barX = meterX + 10;
            const barY = meterY + (isLandscape ? 32 : 36);
            const barW = meterW - 20;
            const subY = meterY + (isLandscape ? 50 : 56);
            const ratio =
              summary.targetHazardValue <= 0
                ? 1
                : Math.min(1, Math.max(0, summary.effectiveFightTotal / summary.targetHazardValue));
            drawRoundedRect(ctx, barX, barY, barW, isLandscape ? 8 : 10, 5);
            ctx.fillStyle = "#334155";
            ctx.fill();
            if (ratio > 0) {
              drawRoundedRect(ctx, barX, barY, Math.max(8, barW * ratio), isLandscape ? 8 : 10, 5);
              ctx.fillStyle = summary.isWinning ? "#22c55e" : "#f59e0b";
              ctx.fill();
            }

            // Subline: free slots or end-of-fight life penalty
            ctx.textAlign = "left";
            ctx.font = "800 10px system-ui, sans-serif";
            ctx.fillStyle = summary.freeSlotsRemaining > 0 ? "#86efac" : "#cbd5e1";
            const subTxt =
              pv.step === "DestroyCardsStep"
                ? `Ngân sách Xóa bài: ${pv.destroyBudget} điểm`
                : summary.stopTriggered
                  ? "Kiệt Sức: đã dừng rút miễn phí"
                  : summary.freeSlotsRemaining > 0
                    ? `Còn ${summary.freeSlotsRemaining} lá miễn phí`
                    : `Rút thêm: -${summary.extraCardLifeCost} HP/lá`;
            ctx.fillText(subTxt, barX, subY, barW);

            if (summary.endOfFightLifePenalty > 0) {
              drawHeartIcon2D(ctx, meterX + meterW - 44, subY, 6, "#ff3b5c");
              ctx.textAlign = "right";
              ctx.fillStyle = "#fca5a5";
              ctx.fillText(
                `-${summary.endOfFightLifePenalty}`,
                meterX + meterW - 10,
                subY
              );
            }
            ctx.restore();
          }

          // Active Phase Card cleanly below the Combat Meter on desktop when fighting a Hazard
          if (pv.activeHazard && pv.phase !== "pirates" && !isPortrait && !isLandscape) {
            const effPhase = (
              summary?.effectivePhase && summary.effectivePhase !== "pirates"
                ? summary.effectivePhase
                : pv.phase
            ) as "green" | "yellow" | "red";
            const phaseW = meterW;
            const phaseH = Math.round(phaseW * (320 / 600));
            const phaseX = meterX;
            const phaseY = meterY + meterH + 12;
            if (phaseY + phaseH <= h - pad) {
              const phaseLabel =
                effPhase === "green"
                  ? "GĐ 1 • XANH"
                  : effPhase === "yellow"
                    ? "GĐ 2 • VÀNG"
                    : "GĐ 3 • ĐỎ";
              drawFridayPhaseCard2D(ctx, effPhase, phaseX, phaseY, phaseW, phaseH, {
                badgeText: phaseLabel,
                reducedNotice: effPhase !== pv.phase,
                hovered: hoveredIdRef.current === "phase_card",
              });
              regions.push({
                id: "phase_card",
                shape: "rect",
                x: phaseX,
                y: phaseY,
                width: phaseW,
                height: phaseH,
              });
            }
          }

          // Robinson Draw Pile + Discard Pile
          const drawPileX =
            isPortrait && !isPirateFight
              ? meterX
              : threatX + threatW + (isLandscape ? 8 : 10);
          const drawPileY =
            isPortrait && !isPirateFight
              ? meterY + meterH + 8
              : threatY;
          const canClickDeck =
            pv.step === "FightStep" &&
            !pv.pendingAbility &&
            ((summary?.freeSlotsRemaining ?? 0) > 0 ||
              pv.life - (summary?.extraCardLifeCost ?? 1) >= 0) &&
            pv.robinsonDeckCount + pv.robinsonDiscardCount + pv.agingDeckCount > 0;

          deckPosRef.current = {
            x: drawPileX + deckW / 2,
            y: drawPileY + deckH / 2,
          };

          drawFridayDeckPile2D(
            ctx,
            drawPileX,
            drawPileY,
            deckW,
            deckH,
            pv.robinsonDeckCount,
            (summary?.freeSlotsRemaining ?? 0) > 0 ? "RÚT FREE" : "RÚT BÀI",
            {
              back: "#92400e",
              trim: "#78350f",
              badge: (summary?.freeSlotsRemaining ?? 0) > 0 ? "#4ade80" : "#fde047",
              text: "#fef3c7",
            },
            {
              clickable: canClickDeck,
              hovered: hoveredIdRef.current === "draw_pile",
              pulse,
            }
          );
          if (canClickDeck) {
            regions.push({
              id: "draw_pile",
              shape: "rect",
              x: drawPileX,
              y: drawPileY,
              width: deckW,
              height: deckH,
            });
          }

          // Discard & Aging mini piles beside Draw Pile (Portrait) or below Draw Pile (Desktop)
          const discX = drawPileX + deckW + 8;
          const discW = isPortrait ? 56 : 72;
          const discH = Math.round(discW * 1.38);
          if (isPortrait) {
            drawFridayDeckPile2D(
              ctx,
              discX,
              drawPileY,
              discW,
              discH,
              pv.robinsonDiscardCount,
              "ĐÃ BỎ",
              { back: "#475569", trim: "#334155", badge: "#e2e8f0", text: "#f8fafc" }
            );
            if (discX + discW * 2 + 8 <= w - pad) {
              drawFridayDeckPile2D(
                ctx,
                discX + discW + 8,
                drawPileY,
                discW,
                discH,
                pv.agingDeckCount,
                "LÃO HÓA",
                { back: "#1e293b", trim: "#0f172a", badge: "#fca5a5", text: "#f1f5f9" }
              );
            }
          } else if (!isLandscape) {
            drawFridayDeckPile2D(
              ctx,
              drawPileX,
              drawPileY + deckH + 10,
              deckW,
              Math.round(deckW * 1.1),
              pv.robinsonDiscardCount,
              "ĐÃ BỎ",
              { back: "#475569", trim: "#334155", badge: "#e2e8f0", text: "#f8fafc" }
            );
          }

          // Played Cards Arena
          const arenaX = isPortrait
            ? pad
            : isLandscape
              ? Math.max(drawPileX + deckW + 12, meterX + meterW + 12)
              : drawPileX + deckW + 22;
          const arenaY = isPortrait
            ? Math.max(threatY + threatH + 10, drawPileY + deckH + 10, meterY + meterH + 8)
            : pad;
          const arenaW = Math.max(160, w - arenaX - pad);
          const arenaH = Math.max(110, h - arenaY - pad);

          arenaCenterRef.current = {
            x: arenaX + arenaW * 0.48,
            y: arenaY + arenaH * 0.45,
          };

          // Arena frame
          ctx.save();
          drawRoundedRect(ctx, arenaX, arenaY, arenaW, arenaH, 12);
          ctx.fillStyle = "rgba(15, 23, 42, 0.36)";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle =
            pv.step === "DestroyCardsStep"
              ? "#ff3b5c"
              : pv.pendingAbility
                ? "#38bdf8"
                : "rgba(254, 243, 199, 0.25)";
          ctx.stroke();

          // Arena guidance banner
          const pa = pv.pendingAbility;
          const arenaTitle =
            pv.step === "DestroyCardsStep"
              ? `CHỌN LÁ BÀI ĐỂ XÓA VĨNH VIỄN (CÒN ${pv.destroyBudget} ĐIỂM)`
              : pa && pa.kind !== "sort_3"
                ? `CHỌN MỤC TIÊU CHO KỸ NĂNG: ${
                    pa.kind === "exchange"
                      ? `ĐỔI BÀI (CÒN ${pa.remaining})`
                      : pa.kind === "destroy"
                        ? "HỦY 1 LÁ"
                        : pa.kind === "double"
                          ? "NHÂN ĐÔI"
                          : pa.kind === "copy"
                            ? "SAO CHÉP"
                            : "XUỐNG ĐÁY"
                  }`
                : pv.playedCards.length === 0
                  ? "BẤM CHỒNG RÚT HOẶC NÚT BÊN DƯỚI ĐỂ RÚT BÀI"
                  : `BÀN CHIẾN ĐẤU (${pv.playedCards.length} LÁ)`;

          ctx.fillStyle =
            pv.step === "DestroyCardsStep"
              ? "#fecaca"
              : pv.pendingAbility
                ? "#bae6fd"
                : "#fde68a";
          ctx.font = `900 ${isPortrait ? 10 : 11.5}px system-ui, sans-serif`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(arenaTitle, arenaX + 12, arenaY + 15, arenaW - 24);
          ctx.restore();

          // Grid of played fighting cards
          const cards = pv.playedCards;
          if (cards.length > 0) {
            const innerX = arenaX + 10;
            const innerY = arenaY + 28;
            const innerW = arenaW - 20;
            const innerH = arenaH - 36;
            const gapC = isPortrait ? 6 : isLandscape ? 7 : 10;

            // Choose optimal card size & cols so all drawn cards fit cleanly inside innerW x innerH
            const maxCardW = isLandscape ? 88 : 104;
            const preferredCardW = isPortrait ? 66 : 86;
            let cols = Math.min(
              cards.length,
              Math.max(2, Math.floor((innerW + gapC) / (preferredCardW + gapC)))
            );
            let cW = Math.min(
              maxCardW,
              Math.floor((innerW - gapC * (cols - 1)) / cols)
            );
            let cH = Math.round(cW * 1.38);
            let rows = Math.ceil(cards.length / cols);

            while (rows * cH + (rows - 1) * gapC > innerH && cols < cards.length) {
              cols += 1;
              rows = Math.ceil(cards.length / cols);
              cW = Math.min(
                maxCardW,
                Math.floor((innerW - gapC * (cols - 1)) / cols)
              );
              cH = Math.round(cW * 1.38);
            }
            if (rows * cH + (rows - 1) * gapC > innerH) {
              const fitH = Math.floor((innerH - gapC * (rows - 1)) / rows);
              cH = Math.max(48, fitH);
              cW = Math.max(36, Math.round(cH / 1.38));
            }

            const zeroedSet = new Set(summary?.zeroedUids ?? []);
            const countedSet = summary ? new Set(summary.countedUids) : null;

            for (let i = 0; i < cards.length; i++) {
              const pc = cards[i];
              const rIdx = Math.floor(i / cols);
              const cIdx = i % cols;
              const cx = innerX + cIdx * (cW + gapC);
              const cy = innerY + rIdx * (cH + gapC);

              const isPendingTargetMode =
                pv.step === "FightStep" &&
                pv.pendingAbility !== null &&
                pv.pendingAbility.kind !== "sort_3";
              const isDestroyStep = pv.step === "DestroyCardsStep";

              let isTargetCandidate = false;
              if (isPendingTargetMode && pv.pendingAbility) {
                if (pc.card.uid !== pv.pendingAbility.sourceUid) {
                  if (pv.pendingAbility.kind === "double") {
                    isTargetCandidate = !pc.doubled;
                  } else if (pv.pendingAbility.kind === "copy") {
                    isTargetCandidate =
                      pc.card.ability !== "none" && pc.card.ability !== "copy";
                  } else {
                    isTargetCandidate = true;
                  }
                }
              }

              const isDestroyCandidate =
                isDestroyStep && pc.card.destroyCost <= pv.destroyBudget;
              const canActivate =
                pv.step === "FightStep" &&
                !pv.pendingAbility &&
                !pc.abilityUsed &&
                pc.card.ability !== "none" &&
                (!FRIDAY_ABILITY_META[pc.card.ability].needsTarget ||
                  cards.length > 1);

              const regionId = isDestroyCandidate
                ? `destroy_played:${pc.card.uid}`
                : isTargetCandidate || canActivate
                  ? `played:${pc.card.uid}`
                  : "";
              const isHov = Boolean(regionId && hoveredIdRef.current === regionId);

              drawFridayFightingCard2D(ctx, pc.card, cx, cy, cW, cH, {
                doubled: pc.doubled,
                zeroed: zeroedSet.has(pc.card.uid),
                counted: countedSet ? countedSet.has(pc.card.uid) : true,
                abilityUsed: pc.abilityUsed,
                canActivate,
                isTargetCandidate,
                isDestroyCandidate,
                isPaidSlot: pc.slot === "paid",
                hovered: isHov,
                pulse,
              });

              if (regionId) {
                regions.push({
                  id: regionId,
                  shape: "rect",
                  x: cx,
                  y: cy,
                  width: cW,
                  height: cH,
                });
              }
            }
          }
        }
      }

      hitRegionsRef.current = regions;
      fxEngineRef.current.stepAndRender(ctx, dt, now);
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block touch-none select-none"
      aria-label="Bàn chơi Friday"
    />
  );
}
