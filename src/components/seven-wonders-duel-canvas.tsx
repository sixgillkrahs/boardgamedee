"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ALL_CARDS_BY_ID,
  ALL_DIVINITIES_BY_ID,
  ALL_PROGRESS_TOKENS_BY_ID,
  ALL_WONDERS_BY_ID,
  CARD_COLOR_META,
  MYTHOLOGY_META,
  RESOURCE_META,
  SCIENCE_META,
  countDistinctScience,
  getPlayerScienceCounts,
  quoteCardBuild,
  quoteDivinityActivation,
  type CardColor,
  type ProgressTokenId,
  type ResourceType,
  type ScienceSymbol,
  type SwdPlayerState,
  type SwdPlayerView,
} from "@/cartridges/seven-wonders-duel";
import {
  CEL_INK,
  describeCardEffectVi,
  drawSwdCardBack,
  drawSwdCardFace,
  drawSwdCoinIcon,
  drawSwdMilitaryAndProgressBoard,
  drawSwdPantheonBar,
  drawSwdProgressTokenDisc,
  drawSwdPyramidOverlayToken,
  drawSwdResourceIcon,
  drawSwdScienceIcon,
  drawSwdTabletopBg,
  drawSwdVpBadge,
  drawSwdWonderCard,
  roundRectPath,
  type SwdHitTarget,
} from "@/canvas/seven-wonders-duel-art";
import {
  SwdFxEngine,
  easeOutCubic,
  fireSwdSakugaAnim,
  playSwdSfx,
} from "@/canvas/seven-wonders-duel-fx";
import { preloadAllSwdAtlases } from "@/canvas/seven-wonders-duel-atlas";
import {
  clampSwdTooltipPosition,
  computeSwdRenderCache,
  computeSwdTableLayout,
  detectSwdLayoutMode,
  type SwdRenderCache,
} from "@/canvas/seven-wonders-duel-layout";

export interface SwdCanvasProps {
  mode: "lobby" | "match";
  playerView: SwdPlayerView | null;
  viewerSeatNo: number | null;
  phaseDeadlineMs?: number | null;
  soundEnabled: boolean;
  selectedSlotIndex: number | null;
  onSelectSlot: (slotIndex: number | null) => void;
  selectedPantheonSlot: number | null;
  onSelectPantheonSlot: (slotIndex: number | null) => void;
  onQuickSelectWonder?: (wonderId: string) => void;
}

interface HoverInspect {
  key: string;
  title: string;
  subtitle: string;
  body: string;
  accent: string;
  x: number;
  y: number;
}

interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LayoutCache {
  pyramidSlots: Map<number, RectBox>;
  pantheonSlots: Map<number, RectBox>;
  progressTokens: Map<ProgressTokenId, RectBox>;
  wonders: Map<string, RectBox>;
  playerPills: Map<number, { cx: number; cy: number; coinX: number; coinY: number }>;
  boardBox: RectBox | null;
}

const CITY_COLORS: readonly CardColor[] = [
  "brown",
  "grey",
  "blue",
  "green",
  "yellow",
  "red",
  "purple",
];

const ALL_SCIENCE_ORDER: readonly ScienceSymbol[] = [
  "wheel",
  "quill",
  "mortar",
  "sundial",
  "globe",
  "tablet",
  "scales",
];

const RESOURCE_ORDER: readonly ResourceType[] = [
  "wood",
  "clay",
  "stone",
  "glass",
  "papyrus",
];

function drawPlayerCityBadgeStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  player: SwdPlayerState,
  vpTotal: number,
  isActive: boolean,
  isViewer: boolean,
  compact: boolean,
  prod: Record<ResourceType, number>,
  colorCounts: Record<CardColor, number>,
  sciCounts: Record<ScienceSymbol, number>,
  distinctSci: number,
  nowMs: number,
  hitTargets: SwdHitTarget[]
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, compact ? 9 : 10);
  ctx.fillStyle = isActive
    ? "rgba(42, 34, 16, 0.94)"
    : "rgba(17, 25, 39, 0.90)";
  ctx.fill();

  if (isActive) {
    const pulse = 0.55 + 0.45 * Math.sin(nowMs * 0.005);
    ctx.strokeStyle = `rgba(250, 204, 21, ${(0.72 + 0.28 * pulse).toFixed(3)})`;
    ctx.lineWidth = compact ? 2 : 2.4 + pulse * 0.6;
  } else {
    ctx.strokeStyle = isViewer ? "#38bdf8" : "#64748b";
    ctx.lineWidth = 1.5;
  }
  ctx.stroke();

  if (compact) {
    // Compact 2-row strip for Mobile Portrait & Landscape HUD
    const badgeR = Math.min(8.5, Math.max(7, h * 0.16));
    const row1Y = y + Math.max(12, h * 0.27);
    const coins = player.coins + (player.astarteCoins ?? 0);

    ctx.fillStyle = isActive ? "#fde047" : "#f1f5f9";
    ctx.font = `800 ${w < 155 ? 9.5 : 10.5}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const label = `${isViewer ? "BẠN: " : ""}${player.displayName}`;
    ctx.fillText(label, x + 7, row1Y, Math.max(40, w - 58));

    drawSwdCoinIcon(ctx, x + w - 34, row1Y, badgeR, coins);
    drawSwdVpBadge(ctx, x + w - 14, row1Y, badgeR, vpTotal);

    // Row 2: Fixed resources (tightly fitted) + KH X/6
    const row2Y = y + h - Math.max(13, h * 0.28);
    const resStep = Math.min(20, Math.max(13, (w - 50) / 5));
    const resR = Math.min(5.5, resStep * 0.34);
    let rx = x + 10;
    for (const r of RESOURCE_ORDER) {
      const cnt = prod[r];
      ctx.globalAlpha = cnt > 0 ? 1 : 0.28;
      drawSwdResourceIcon(ctx, r, rx, row2Y, resR);
      ctx.globalAlpha = 1;
      ctx.fillStyle = cnt > 0 ? "#fef3c7" : "#64748b";
      ctx.font = `800 ${w < 155 ? 8 : 8.5}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(String(cnt), rx + resR + 2, row2Y + 0.5);
      rx += resStep;
    }

    ctx.fillStyle = distinctSci >= 5 ? "#4ade80" : "#86efac";
    ctx.font = `900 ${w < 155 ? 8.5 : 9}px system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(`KH ${distinctSci}/6`, x + w - 6, row2Y + 0.5);

    ctx.restore();
    return;
  }

  // Full 4-row Desktop HUD
  ctx.fillStyle = isActive ? "#fde047" : "#f1f5f9";
  ctx.font = "800 11px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const label = `${isViewer ? "BẠN: " : ""}${player.displayName}`;
  ctx.fillText(label, x + 8, y + 12, Math.max(40, w - 62));

  drawSwdVpBadge(ctx, x + w - 15, y + 13, 9.5, vpTotal);
  drawSwdCoinIcon(
    ctx,
    x + w - 39,
    y + 13,
    9.5,
    player.coins + (player.astarteCoins ?? 0)
  );

  // Row 2: Fixed resources + Science distinct count
  let rx = x + 12;
  const ry = y + 32;
  for (const r of RESOURCE_ORDER) {
    const cnt = prod[r];
    ctx.globalAlpha = cnt > 0 ? 1 : 0.3;
    drawSwdResourceIcon(ctx, r, rx, ry, 6.5);
    ctx.globalAlpha = 1;
    ctx.fillStyle = cnt > 0 ? "#fef3c7" : "#64748b";
    ctx.font = "800 9px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(String(cnt), rx + 7.5, ry + 0.5);
    rx += Math.min(24, (w - 58) / 5);
  }

  ctx.fillStyle = distinctSci >= 5 ? "#4ade80" : "#86efac";
  ctx.font = "900 9.5px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`KH ${distinctSci}/6`, x + w - 7, ry + 0.5);

  // Row 3: Color card count dots
  const dotY = y + 52;
  const dotStep = Math.min(23, (w - 16) / CITY_COLORS.length);
  CITY_COLORS.forEach((col, i) => {
    const cnt = colorCounts[col];
    const dx = x + 13 + i * dotStep;
    ctx.fillStyle = CARD_COLOR_META[col].fill;
    ctx.globalAlpha = cnt > 0 ? 1 : 0.25;
    roundRectPath(ctx, dx - 5.5, dotY - 5.5, 11, 11, 3);
    ctx.fill();
    ctx.strokeStyle = CEL_INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (cnt > 0) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 8px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(cnt), dx, dotY + 0.5);
    }
  });

  // Row 4: All 7 visual Science Symbol medallions
  const sciY = y + h - 14;
  const sciStep = Math.min(25, (w - 16) / ALL_SCIENCE_ORDER.length);
  const sciR = Math.max(7, Math.min(9.2, sciStep * 0.4));
  const sciStartX = x + (w - (ALL_SCIENCE_ORDER.length - 1) * sciStep) / 2;

  ALL_SCIENCE_ORDER.forEach((sym, i) => {
    const scx = sciStartX + i * sciStep;
    const cnt = sciCounts[sym];
    drawSwdScienceIcon(ctx, sym, scx, sciY, sciR, cnt);
    hitTargets.push({
      kind: "science",
      seatNo: player.seatNo,
      scienceSymbol: sym,
      scienceCount: cnt,
      x: scx - sciR - 1,
      y: sciY - sciR - 1,
      w: (sciR + 1) * 2,
      h: (sciR + 1) * 2,
    });
  });

  ctx.restore();
}

export function SevenWondersDuelCanvas({
  mode,
  playerView,
  viewerSeatNo,
  phaseDeadlineMs = null,
  soundEnabled,
  selectedSlotIndex,
  onSelectSlot,
  selectedPantheonSlot,
  onSelectPantheonSlot,
  onQuickSelectWonder,
}: SwdCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<{ w: number; h: number; dpr: number }>({
    w: 960,
    h: 600,
    dpr: 1,
  });
  const hitTargetsRef = useRef<SwdHitTarget[]>([]);
  const fxRef = useRef<SwdFxEngine>(new SwdFxEngine());
  const prevViewRef = useRef<SwdPlayerView | null>(null);
  const lastSeqRef = useRef<number>(0);

  // Spring-damped Conflict Pawn state
  const animConflictPosRef = useRef<number>(0);
  const conflictVelRef = useRef<number>(0);
  const lastConfettiMsRef = useRef<number>(0);

  // Smooth per-slot hover elevation map
  const hoverLiftMapRef = useRef<Map<number, number>>(new Map());

  // Mutable hover ref so pointer move never tears down the 60fps RAF loop
  const hoverRef = useRef<{
    slot: number | null;
    token: ProgressTokenId | null;
    wonderKey: string | null;
    pantheonSlot: number | null;
    inspectKey: string | null;
  }>({
    slot: null,
    token: null,
    wonderKey: null,
    pantheonSlot: null,
    inspectKey: null,
  });

  const renderCacheRef = useRef<SwdRenderCache | null>(null);

  const layoutCacheRef = useRef<LayoutCache>({
    pyramidSlots: new Map(),
    pantheonSlots: new Map(),
    progressTokens: new Map(),
    wonders: new Map(),
    playerPills: new Map(),
    boardBox: null,
  });

  const [inspect, setInspect] = useState<HoverInspect | null>(null);

  const viewerIsSeat0 = useMemo(() => {
    if (!playerView) return true;
    if (viewerSeatNo === null) return true;
    return playerView.players[0].seatNo === viewerSeatNo;
  }, [playerView, viewerSeatNo]);

  // Memoize expensive per-snapshot derived state & build quotes
  useEffect(() => {
    if (!playerView) {
      renderCacheRef.current = null;
      return;
    }
    renderCacheRef.current = computeSwdRenderCache(playerView, viewerIsSeat0);
  }, [playerView, viewerIsSeat0]);

  // Keep reactive props synced in a ref for the single persistent RAF loop
  const stateRef = useRef({
    mode,
    playerView,
    viewerIsSeat0,
    phaseDeadlineMs,
    selectedSlotIndex,
    selectedPantheonSlot,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      playerView,
      viewerIsSeat0,
      phaseDeadlineMs,
      selectedSlotIndex,
      selectedPantheonSlot,
    };
  }, [
    mode,
    playerView,
    viewerIsSeat0,
    phaseDeadlineMs,
    selectedSlotIndex,
    selectedPantheonSlot,
  ]);

  useEffect(() => {
    preloadAllSwdAtlases();
  }, []);

  // ==========================================================================
  // STATE-DIFF ANIMATION ORCHESTRATOR (Fires on EVERY move — Player, Peer, Bot)
  // ==========================================================================
  useEffect(() => {
    if (mode !== "match" || !playerView) {
      prevViewRef.current = null;
      return;
    }

    const prev = prevViewRef.current;
    const fx = fxRef.current;
    const cache = layoutCacheRef.current;
    const nowMs = performance.now();
    const { w: cw, h: ch } = sizeRef.current;
    const cx = cw * 0.5;
    const cy = ch * 0.48;

    const getActorTarget = (seatNo: number) => {
      const pill = cache.playerPills.get(seatNo);
      if (pill) return pill;
      const isLeft =
        (seatNo === playerView.players[0].seatNo && viewerIsSeat0) ||
        (seatNo === playerView.players[1].seatNo && !viewerIsSeat0);
      return {
        cx: isLeft ? 105 : cw - 105,
        cy: 48,
        coinX: isLeft ? 150 : cw - 55,
        coinY: 22,
      };
    };

    // 1. Trigger staggered Age Deal Cascade on first match entry or Age transition
    if (
      !prev ||
      prev.age !== playerView.age ||
      (prev.step === "WonderDraftStep" && playerView.step === "TurnStep")
    ) {
      fx.triggerAgeDeal(nowMs);
    }

    if (prev && prev.age === playerView.age) {
      const actorSeatNo = playerView.lastAnim?.actorSeatNo ?? prev.activeSeatNo;
      const actorTarget = getActorTarget(actorSeatNo);

      // 2. Detect newly uncovered face-down cards -> 3D Horizontal Flip + Token orb pickup
      let anyFlipped = false;
      for (let i = 0; i < playerView.pyramid.length; i++) {
        const ps = prev.pyramid[i];
        const ns = playerView.pyramid[i];
        if (!ps || !ns) continue;

        if (!ps.faceUp && ns.faceUp && !ns.taken) {
          fx.startFlip(i, nowMs);
          anyFlipped = true;
          const box = cache.pyramidSlots.get(i);
          if (box) {
            fx.spawnBurst(
              box.x + box.w / 2,
              box.y + box.h / 2,
              "#fde047",
              8,
              nowMs,
              "diamond"
            );
            if (ps.mythologyToken && !ns.mythologyToken) {
              fx.spawnFlyer({
                kind: "myth_orb",
                orbColor: MYTHOLOGY_META[ps.mythologyToken].color,
                orbLabel: MYTHOLOGY_META[ps.mythologyToken].shortVi.slice(0, 2),
                fromX: box.x + box.w / 2,
                fromY: box.y + box.h * 0.35,
                toX: actorTarget.cx,
                toY: actorTarget.cy,
                w: 28,
                h: 28,
                arcHeight: 55,
                spinRad: 0.4,
                bornMs: nowMs,
                durationMs: 620,
              });
            } else if (ps.offeringToken !== null && ns.offeringToken === null) {
              fx.spawnFlyer({
                kind: "myth_orb",
                orbColor: "#d97706",
                orbLabel: `-${ps.offeringToken}`,
                fromX: box.x + box.w / 2,
                fromY: box.y + box.h * 0.35,
                toX: actorTarget.cx,
                toY: actorTarget.cy,
                w: 26,
                h: 26,
                arcHeight: 50,
                spinRad: -0.4,
                bornMs: nowMs,
                durationMs: 580,
              });
            }
          }
        }

        // 3. Detect taken pyramid card -> Parabolic flying card animation
        if (!ps.taken && ns.taken && ps.cardId) {
          const box = cache.pyramidSlots.get(i);
          const fromX = box ? box.x + box.w / 2 : cx;
          const fromY = box ? box.y + box.h / 2 : cy;
          const fw = box ? box.w : 78;
          const fh = box ? box.h : 120;
          const act = playerView.lastAnim?.action;
          const cardDef = ALL_CARDS_BY_ID[ps.cardId];
          const cardColorHex = cardDef
            ? CARD_COLOR_META[cardDef.color].accent
            : "#fde047";

          if (act === "discard_card") {
            fx.spawnFlyer({
              kind: "card",
              cardId: ps.cardId,
              fromX,
              fromY,
              toX: cw - 68,
              toY: ch - 32,
              w: fw,
              h: fh,
              arcHeight: 54,
              spinRad: 0.35,
              bornMs: nowMs,
              durationMs: 520,
              fadeEnd: true,
            });
            fx.spawnCoinStream(
              fromX,
              fromY,
              actorTarget.coinX,
              actorTarget.coinY,
              Math.max(2, playerView.lastAnim?.coinsDelta ?? 2),
              nowMs
            );
          } else if (act === "build_wonder" && playerView.lastAnim?.wonderId) {
            const wKey = `${actorSeatNo}:${playerView.lastAnim.wonderId}`;
            const wBox = cache.wonders.get(wKey);
            const toX = wBox ? wBox.x + wBox.w / 2 : actorTarget.cx;
            const toY = wBox ? wBox.y + wBox.h / 2 : actorTarget.cy;
            fx.spawnFlyer({
              kind: "card",
              cardId: ps.cardId,
              fromX,
              fromY,
              toX,
              toY,
              w: fw,
              h: fh,
              arcHeight: 65,
              spinRad: -0.22,
              bornMs: nowMs,
              durationMs: 560,
            });
            fx.triggerWonderPop(wKey, nowMs + 280);
            fx.spawnShockwave(toX, toY, "#fde047", 95, nowMs + 340, 560);
            fx.spawnBurst(toX, toY, "#f5be3b", 22, nowMs + 340, "diamond");
          } else {
            fx.spawnFlyer({
              kind: "card",
              cardId: ps.cardId,
              fromX,
              fromY,
              toX: actorTarget.cx,
              toY: actorTarget.cy,
              w: fw,
              h: fh,
              arcHeight: 62,
              spinRad: actorTarget.cx < cx ? -0.18 : 0.18,
              bornMs: nowMs,
              durationMs: 560,
            });
            fx.spawnShockwave(fromX, fromY, cardColorHex, 58, nowMs, 380);
            fx.spawnBurst(fromX, fromY, cardColorHex, 14, nowMs, "circle");
          }
        }
      }
      if (anyFlipped) {
        playSwdSfx("flip", soundEnabled);
      }

      // 4. Detect Pantheon Divinity Activated -> Heroic center showcase + arc
      for (let i = 0; i < playerView.pantheonSlots.length; i++) {
        const pSlot = prev.pantheonSlots[i];
        const nSlot = playerView.pantheonSlots[i];
        if (pSlot?.revealed && pSlot.divinityId && !nSlot?.divinityId) {
          const box = cache.pantheonSlots.get(i);
          const fromX = box ? box.x + box.w / 2 : cx;
          const fromY = box ? box.y + box.h / 2 : 140;
          fx.spawnFlyer({
            kind: "divinity",
            divinityId: pSlot.divinityId,
            fromX,
            fromY,
            toX: actorTarget.cx,
            toY: actorTarget.cy,
            w: 84,
            h: 150,
            arcHeight: 40,
            spinRad: 0,
            bornMs: nowMs,
            durationMs: 740,
            holdCenterMs: 460,
          });
          fx.spawnShockwave(fromX, fromY, "#c084fc", 88, nowMs, 560);
          fx.spawnBurst(fromX, fromY, "#e879f9", 24, nowMs, "diamond");
        }
      }

      // 5. Detect Board Progress Token Claimed -> Flying emerald medallion
      for (const oldTid of prev.boardProgressTokens) {
        if (!playerView.boardProgressTokens.includes(oldTid)) {
          const box = cache.progressTokens.get(oldTid);
          const fromX = box ? box.x + box.w / 2 : cx;
          const fromY = box ? box.y + box.h / 2 : 40;
          fx.spawnFlyer({
            kind: "token",
            tokenId: oldTid,
            fromX,
            fromY,
            toX: actorTarget.cx,
            toY: actorTarget.cy + 100,
            w: 44,
            h: 44,
            arcHeight: 48,
            spinRad: 0.4,
            bornMs: nowMs,
            durationMs: 620,
          });
          fx.spawnShockwave(fromX, fromY, "#4ade80", 62, nowMs, 460);
          fx.spawnBurst(fromX, fromY, "#4ade80", 16, nowMs, "diamond");
        }
      }

      // 6. Detect Military Conflict Pawn Movement -> Spring kick + micro-shake + clash sparks
      if (prev.conflictPos !== playerView.conflictPos) {
        const delta = playerView.conflictPos - prev.conflictPos;
        conflictVelRef.current += delta * 0.22;
        fx.triggerShake(Math.min(7, 2.8 + Math.abs(delta) * 1.1), 260, nowMs);

        const b = cache.boardBox;
        const signed = viewerIsSeat0
          ? playerView.conflictPos
          : -playerView.conflictPos;
        const px = b
          ? b.x + b.w * (0.5 + (Math.max(-9, Math.min(9, signed)) / 9) * 0.436)
          : cx;
        const py = b ? b.y + b.h * 0.562 : 52;
        fx.spawnShockwave(px, py, "#ef4444", 66, nowMs, 460);
        fx.spawnBurst(px, py, "#f87171", 18, nowMs, "spark");
        fx.spawnBurst(px, py, "#fde047", 10, nowMs, "spark");

        const mtP = prev.militaryTokens;
        const mtN = playerView.militaryTokens;
        if (
          (!mtP.s1Lose2Used && mtN.s1Lose2Used) ||
          (!mtP.s2Lose2Used && mtN.s2Lose2Used)
        ) {
          fx.spawnCallout(px, py + 16, "-2 XU!", "#fca5a5", nowMs, 15);
        }
        if (
          (!mtP.s1Lose5Used && mtN.s1Lose5Used) ||
          (!mtP.s2Lose5Used && mtN.s2Lose5Used)
        ) {
          fx.spawnCallout(px, py + 16, "-5 XU!", "#f87171", nowMs, 17);
        }
      }
    }

    // 7. Action SFX, Callouts, Sakuga Overlay VFX & Top-Center Banner whenever lastAnim.seq advances
    const anim = playerView.lastAnim;
    if (anim && anim.seq !== lastSeqRef.current) {
      lastSeqRef.current = anim.seq;
      const actorTarget = getActorTarget(anim.actorSeatNo);

      const bannerColor =
        anim.action === "victory"
          ? "#fde047"
          : anim.action === "activate_divinity" || anim.action === "place_divinity"
            ? "#c084fc"
            : anim.action === "build_wonder"
              ? "#f59e0b"
              : anim.action === "destroy_card"
                ? "#f87171"
                : "#38bdf8";
      fx.showBanner(anim.summaryVi, bannerColor, nowMs);

      let sakugaPt = { x: actorTarget.cx, y: actorTarget.cy };
      if (anim.action === "victory") {
        playSwdSfx("victory", soundEnabled);
        fx.triggerShake(6, 320, nowMs);
        fx.spawnShockwave(cx, cy, "#fde047", 180, nowMs, 760);
        fx.spawnBurst(cx, cy, "#fde047", 34, nowMs, "diamond");
        fx.spawnCallout(cx, cy - 16, anim.summaryVi, "#fde047", nowMs, 18);
        sakugaPt = { x: cx, y: cy };
      } else if (anim.action === "activate_divinity") {
        playSwdSfx("divinity", soundEnabled);
        fx.spawnCallout(
          cx,
          cy - 20,
          anim.divinityId
            ? ALL_DIVINITIES_BY_ID[anim.divinityId].nameVi.toUpperCase()
            : "TRIỆU HỒI THẦN LINH!",
          "#e879f9",
          nowMs,
          17
        );
        sakugaPt = { x: cx, y: cy };
      } else if (anim.action === "build_wonder") {
        playSwdSfx("wonder", soundEnabled);
        fx.spawnCallout(
          cx,
          cy - 10,
          anim.extraTurn ? "KỲ QUAN + THÊM LƯỢT!" : "HOÀN THÀNH KỲ QUAN!",
          "#fde047",
          nowMs,
          17
        );
        const wBox = anim.wonderId
          ? cache.wonders.get(`${anim.actorSeatNo}:${anim.wonderId}`)
          : undefined;
        sakugaPt = wBox
          ? { x: wBox.x + wBox.w / 2, y: wBox.y + wBox.h / 2 }
          : { x: actorTarget.cx, y: actorTarget.cy };
      } else if (anim.action === "destroy_card") {
        playSwdSfx("destroy", soundEnabled);
        fx.triggerShake(5, 240, nowMs);
        fx.spawnBurst(cx, cy, "#f87171", 20, nowMs, "spark");
        fx.spawnCallout(cx, cy, "PHÁ HỦY CÔNG TRÌNH!", "#fca5a5", nowMs, 16);
        sakugaPt = { x: cx, y: cy };
      } else if (anim.action === "pick_progress") {
        playSwdSfx("science", soundEnabled);
        fx.spawnCallout(
          actorTarget.cx,
          actorTarget.cy + 30,
          anim.summaryVi,
          "#86efac",
          nowMs,
          13
        );
      } else if (anim.action === "age_change") {
        playSwdSfx("age", soundEnabled);
        fx.spawnShockwave(cx, cy, "#93c5fd", 140, nowMs, 640);
        fx.spawnBurst(cx, cy, "#93c5fd", 24, nowMs, "diamond");
        fx.spawnCallout(cx, cy, anim.summaryVi, "#bae6fd", nowMs, 16);
        sakugaPt = { x: cx, y: cy };
      } else if (anim.action === "discard_card") {
        playSwdSfx("coin", soundEnabled);
        if (anim.coinsDelta) {
          fx.spawnCallout(
            actorTarget.coinX,
            actorTarget.coinY + 26,
            `+${anim.coinsDelta} xu`,
            "#fde047",
            nowMs,
            15
          );
        }
        sakugaPt = { x: actorTarget.coinX, y: actorTarget.coinY };
      } else if (anim.action === "build_card") {
        if ((anim.shieldsDelta ?? 0) > 0) {
          playSwdSfx("military", soundEnabled);
          fx.spawnCallout(cx, 108, `+${anim.shieldsDelta} KHIÊN`, "#fca5a5", nowMs, 16);
          const b = cache.boardBox;
          if (b) sakugaPt = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        } else {
          playSwdSfx("build", soundEnabled);
        }
      } else {
        playSwdSfx("click", soundEnabled);
      }

      try {
        fireSwdSakugaAnim(anim, canvasRef.current, sakugaPt);
      } catch {
        // Never allow overlay VFX to interrupt gameplay
      }
    }

    prevViewRef.current = playerView;
  }, [mode, playerView, soundEnabled, viewerIsSeat0]);

  // ==========================================================================
  // RESIZE OBSERVER + SINGLE STABLE 60 FPS RENDER LOOP
  // ==========================================================================
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let resizeRafId = 0;
    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(300, container.clientWidth);
      const cssH = Math.max(240, container.clientHeight);
      sizeRef.current = { w: cssW, h: cssH, dpr };
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateSize();
    const ro = new ResizeObserver(() => {
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(updateSize);
    });
    ro.observe(container);

    let rafId = 0;
    let alive = true;

    const render = (nowMs: number) => {
      if (!alive) return;
      const { w: cssW, h: cssH, dpr } = sizeRef.current;
      const cur = stateRef.current;
      const fx = fxRef.current;
      const shake = fx.getShakeOffset(nowMs);

      ctx.save();
      try {
        ctx.scale(dpr, dpr);
        if (shake.dx !== 0 || shake.dy !== 0) {
          ctx.translate(shake.dx, shake.dy);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        drawSwdTabletopBg(ctx, cssW, cssH, nowMs, cur.mode);

        const hits: SwdHitTarget[] = [];
        const pv = cur.playerView;

        if (cur.mode === "lobby" || !pv) {
          const isShortLandscape = cssH <= 460 && cssW > cssH;
          const centerX = cssW / 2;
          const topY = isShortLandscape ? 12 : Math.max(36, cssH * 0.11);
          const bw = Math.min(440, cssW - 28);
          const bh = isShortLandscape ? 54 : 74;

          roundRectPath(ctx, centerX - bw / 2, topY, bw, bh, 14);
          ctx.fillStyle = "rgba(18, 26, 40, 0.88)";
          ctx.fill();
          ctx.strokeStyle = "#f5be3b";
          ctx.lineWidth = 2.4;
          ctx.stroke();

          ctx.fillStyle = "#fde047";
          ctx.font = `900 ${isShortLandscape ? 18 : 24}px Georgia, serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("7 WONDERS DUEL", centerX, topY + (isShortLandscape ? 20 : 28));

          ctx.fillStyle = "#cbd5e1";
          ctx.font = `700 ${isShortLandscape ? 10 : 11.5}px system-ui, sans-serif`;
          ctx.fillText(
            "3 Kỷ Nguyên • 14 Kỳ Quan • Pantheon 15 Thần • Quân Sự & Khoa Học",
            centerX,
            topY + (isShortLandscape ? 40 : 54),
            bw - 18
          );

          if (!isShortLandscape || cssH >= 340) {
            const miniW = isShortLandscape
              ? 36
              : Math.min(58, Math.max(38, cssW * 0.085));
            const miniH = miniW * 1.54;
            const previewY = topY + bh + (isShortLandscape ? 8 : 20);
            const sampleRows = isShortLandscape ? [2, 3] : [2, 3, 4];
            sampleRows.forEach((cnt, r) => {
              const rowY = previewY + r * (miniH * 0.42);
              for (let c = 0; c < cnt; c++) {
                const xUnits = c - (cnt - 1) / 2;
                const cx0 = centerX + xUnits * (miniW + 10) - miniW / 2;
                const bob = Math.sin(nowMs * 0.0018 + r * 0.9 + c * 0.7) * 3;
                drawSwdCardBack(
                  ctx,
                  cx0,
                  rowY + bob,
                  miniW,
                  miniH,
                  ((r % 3) + 1) as 1 | 2 | 3
                );
              }
            });
          }

          hitTargetsRef.current = [];
          return;
        }

        // Spring-damped Conflict Pawn physics
        const diff = pv.conflictPos - animConflictPosRef.current;
        conflictVelRef.current = (conflictVelRef.current + diff * 0.16) * 0.72;
        animConflictPosRef.current += conflictVelRef.current;
        if (
          Math.abs(diff) < 0.005 &&
          Math.abs(conflictVelRef.current) < 0.005
        ) {
          animConflictPosRef.current = pv.conflictPos;
          conflictVelRef.current = 0;
        }

        if (
          pv.step === "GameOverStep" &&
          nowMs - lastConfettiMsRef.current > 240
        ) {
          lastConfettiMsRef.current = nowMs;
          fx.spawnConfetti(cssW, nowMs);
        }

        // Use per-snapshot render cache (or build lazily if not yet synced)
        const rc =
          renderCacheRef.current?.viewRef === pv &&
          renderCacheRef.current.viewerIsSeat0 === cur.viewerIsSeat0
            ? renderCacheRef.current
            : computeSwdRenderCache(pv, cur.viewerIsSeat0);
        renderCacheRef.current = rc;

        const {
          viewerPlayer,
          opponentPlayer,
          viewerScore,
          oppScore,
          viewerChains,
          viewerSci,
          oppSci,
          viewerDistinctSci,
          oppDistinctSci,
          viewerProd,
          oppProd,
          viewerColorCounts,
          oppColorCounts,
          sortedSlots,
          cardQuotes,
          wonderQuotes,
          pantheonQuotes,
        } = rc;

        const maxRow = Math.max(...pv.pyramid.map((s) => s.row), 4);
        const layout = computeSwdTableLayout({
          width: cssW,
          height: cssH,
          age: pv.age,
          maxRow,
          hasPantheon: pv.config.pantheon,
          hasSelection:
            cur.selectedSlotIndex !== null || cur.selectedPantheonSlot !== null,
          viewerWonderCount: viewerPlayer.wonders.length,
          oppWonderCount: opponentPlayer.wonders.length,
        });

        // Reset layout cache for flying animation targets
        const cache = layoutCacheRef.current;
        cache.pyramidSlots.clear();
        cache.pantheonSlots.clear();
        cache.progressTokens.clear();
        cache.wonders.clear();
        cache.playerPills.clear();
        cache.boardBox = layout.boardDraw;

        // ---- 1. PLAYER HUD STRIPS (ALL 3 MODES) ----
        const vHud = layout.viewerHud;
        drawPlayerCityBadgeStrip(
          ctx,
          vHud.x,
          vHud.y,
          vHud.w,
          vHud.h,
          viewerPlayer,
          viewerScore.total,
          pv.activeSeatNo === viewerPlayer.seatNo,
          true,
          layout.compactHud,
          viewerProd,
          viewerColorCounts,
          viewerSci,
          viewerDistinctSci,
          nowMs,
          hits
        );
        cache.playerPills.set(viewerPlayer.seatNo, {
          cx: vHud.x + vHud.w / 2,
          cy: vHud.y + vHud.h / 2,
          coinX: vHud.x + vHud.w - 38,
          coinY: vHud.y + 14,
        });

        const oHud = layout.opponentHud;
        drawPlayerCityBadgeStrip(
          ctx,
          oHud.x,
          oHud.y,
          oHud.w,
          oHud.h,
          opponentPlayer,
          oppScore.total,
          pv.activeSeatNo === opponentPlayer.seatNo,
          false,
          layout.compactHud,
          oppProd,
          oppColorCounts,
          oppSci,
          oppDistinctSci,
          nowMs,
          hits
        );
        cache.playerPills.set(opponentPlayer.seatNo, {
          cx: oHud.x + oHud.w / 2,
          cy: oHud.y + oHud.h / 2,
          coinX: oHud.x + oHud.w - 38,
          coinY: oHud.y + 14,
        });

        // ---- 2. MILITARY & PROGRESS CONFLICT BOARD ----
        const hov = hoverRef.current;
        drawSwdMilitaryAndProgressBoard(
          ctx,
          layout.board.x,
          layout.board.y,
          layout.board.w,
          layout.board.h,
          pv,
          cur.viewerIsSeat0,
          animConflictPosRef.current,
          hov.token,
          hits
        );

        // ---- 3. WONDERS & OWNED PROGRESS TOKENS ----
        if (layout.viewerWondersHeader && layout.viewerWonders.length > 0) {
          ctx.fillStyle = "#fde047";
          ctx.font = `800 ${layout.compactHud ? 9 : 10}px system-ui, sans-serif`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(
            `KỲ QUAN CỦA BẠN (${viewerPlayer.wonders.filter((w) => w.built).length}/${viewerPlayer.wonders.length})`,
            layout.viewerWondersHeader.x,
            layout.viewerWondersHeader.y
          );
        }
        viewerPlayer.wonders.forEach((ws, i) => {
          const box = layout.viewerWonders[i];
          if (!box) return;
          const key = `${viewerPlayer.seatNo}:${ws.wonderId}`;
          const popScale = fx.getWonderPopScale(key, nowMs);
          ctx.save();
          if (popScale !== 1) {
            ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
            ctx.scale(popScale, popScale);
            ctx.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
          }
          drawSwdWonderCard(ctx, box.x, box.y, box.w, box.h, ws, {
            hovered: hov.wonderKey === key,
            quote: wonderQuotes.get(ws.wonderId) ?? null,
            isOwn: true,
          });
          ctx.restore();
          cache.wonders.set(key, box);
          hits.push({
            kind: "wonder",
            wonderId: ws.wonderId,
            seatNo: viewerPlayer.seatNo,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
          });
        });

        if (layout.viewerProgressRow && viewerPlayer.progressTokens.length > 0) {
          const pr = layout.viewerProgressRow;
          viewerPlayer.progressTokens.forEach((tid, i) => {
            const tx = pr.x + i * pr.step;
            drawSwdProgressTokenDisc(
              ctx,
              tid,
              tx,
              pr.y,
              pr.r,
              hov.token === tid
            );
            hits.push({
              kind: "progress",
              tokenId: tid,
              x: tx - pr.r,
              y: pr.y - pr.r,
              w: pr.r * 2,
              h: pr.r * 2,
            });
          });
        }

        if (layout.opponentWondersHeader && layout.opponentWonders.length > 0) {
          ctx.fillStyle = "#cbd5e1";
          ctx.font = `800 ${layout.compactHud ? 9 : 10}px system-ui, sans-serif`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(
            `KỲ QUAN ĐỐI THỦ (${opponentPlayer.wonders.filter((w) => w.built).length}/${opponentPlayer.wonders.length})`,
            layout.opponentWondersHeader.x,
            layout.opponentWondersHeader.y
          );
        }
        opponentPlayer.wonders.forEach((ws, i) => {
          const box = layout.opponentWonders[i];
          if (!box) return;
          const key = `${opponentPlayer.seatNo}:${ws.wonderId}`;
          const popScale = fx.getWonderPopScale(key, nowMs);
          ctx.save();
          if (popScale !== 1) {
            ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
            ctx.scale(popScale, popScale);
            ctx.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
          }
          drawSwdWonderCard(ctx, box.x, box.y, box.w, box.h, ws, {
            hovered: hov.wonderKey === key,
            quote: null,
            isOwn: false,
          });
          ctx.restore();
          cache.wonders.set(key, box);
          hits.push({
            kind: "wonder",
            wonderId: ws.wonderId,
            seatNo: opponentPlayer.seatNo,
            x: box.x,
            y: box.y,
            w: box.w,
            h: box.h,
          });
        });

        if (
          layout.opponentProgressRow &&
          opponentPlayer.progressTokens.length > 0
        ) {
          const pr = layout.opponentProgressRow;
          opponentPlayer.progressTokens.forEach((tid, i) => {
            const tx = pr.x + i * pr.step;
            drawSwdProgressTokenDisc(
              ctx,
              tid,
              tx,
              pr.y,
              pr.r,
              hov.token === tid
            );
            hits.push({
              kind: "progress",
              tokenId: tid,
              x: tx - pr.r,
              y: pr.y - pr.r,
              w: pr.r * 2,
              h: pr.r * 2,
            });
          });
        }

        // ---- 4. PANTHEON 6-SLOT DIVINITY STRIP ----
        if (layout.pantheonBar) {
          const pb = layout.pantheonBar;
          drawSwdPantheonBar(
            ctx,
            pb.x,
            pb.y,
            pb.w,
            pb.h,
            pv,
            viewerPlayer,
            cur.viewerIsSeat0,
            hov.pantheonSlot,
            cur.selectedPantheonSlot,
            hits,
            pantheonQuotes
          );
        }

        // ---- 5. STATUS BAR + LIVE TURN COUNTDOWN PILL ----
        const ageRoman = pv.age === 1 ? "I" : pv.age === 2 ? "II" : "III";
        const activePlayer = pv.players.find(
          (p) => p.seatNo === pv.activeSeatNo
        );
        const turnTag = pv.isMyTurn
          ? "ĐẾN LƯỢT BẠN"
          : `Lượt ${activePlayer?.displayName ?? "..."}`;
        const statusStr = layout.compactHud
          ? `KN ${ageRoman} • L${pv.turnNumber} • ${turnTag} • KQ ${pv.totalBuiltWonders}/7 • Bỏ ${pv.discardPile.length}`
          : `KỶ NGUYÊN ${ageRoman}  •  LƯỢT ${pv.turnNumber}  •  ${turnTag}  •  Kỳ Quan: ${pv.totalBuiltWonders}/7  •  Bài bỏ: ${pv.discardPile.length}`;

        const deadlineMs = cur.phaseDeadlineMs;
        const showTimer =
          Boolean(deadlineMs) && pv.step !== "GameOverStep";
        const timerW = showTimer ? (layout.compactHud ? 32 : 38) : 0;

        ctx.fillStyle = pv.isMyTurn
          ? "rgba(253, 224, 71, 0.96)"
          : "rgba(234, 217, 183, 0.9)";
        ctx.font = `800 ${layout.statusFontSize}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const textCenterX = showTimer
          ? layout.statusCenterX - timerW * 0.5 - 3
          : layout.statusCenterX;
        ctx.fillText(
          statusStr,
          textCenterX,
          layout.statusY,
          Math.max(120, layout.statusMaxW - timerW - 8)
        );

        if (showTimer && deadlineMs) {
          const remSec = Math.max(
            0,
            Math.ceil((deadlineMs - Date.now()) / 1000)
          );
          const urgent = remSec <= 10;
          const th = layout.compactHud ? 15 : 18;
          const tx = Math.min(
            cssW - timerW - 6,
            layout.statusCenterX +
              Math.min(layout.statusMaxW * 0.48, ctx.measureText(statusStr).width * 0.5 + 8) -
              timerW * 0.4
          );
          const ty = layout.statusY - th / 2;
          roundRectPath(ctx, tx, ty, timerW, th, 6);
          ctx.fillStyle = urgent ? "#991b1b" : "rgba(15, 23, 42, 0.9)";
          ctx.fill();
          ctx.strokeStyle = urgent ? "#fca5a5" : "#64748b";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = urgent ? "#fee2e2" : "#fde68a";
          ctx.font = `900 ${layout.compactHud ? 9 : 10}px ui-monospace, monospace`;
          ctx.textAlign = "center";
          ctx.fillText(`${remSec}s`, tx + timerW / 2, layout.statusY + 0.5);
        }

        // ---- 6. CENTER PYRAMID CARD DRAFTING STAGE ----
        const { cardW, cardH, colStepX, rowStepY, originX, originY } = layout;
        const hoverMap = hoverLiftMapRef.current;

        for (const slot of sortedSlots) {
          if (slot.taken) continue;
          const targetX = originX + slot.xUnits * colStepX - cardW / 2;
          const targetY = originY + slot.row * rowStepY;

          const dealElapsed = nowMs - fx.ageDealStartMs;
          const slotDelay = slot.row * 55 + (slot.slotIndex % 6) * 24;
          let dealT = 1;
          if (fx.ageDealStartMs > 0 && dealElapsed < slotDelay + 360) {
            dealT = easeOutCubic(Math.max(0, (dealElapsed - slotDelay) / 360));
          }

          const wantLift =
            cur.selectedSlotIndex === slot.slotIndex
              ? -6
              : hov.slot === slot.slotIndex && slot.accessible
                ? -4
                : 0;
          const prevLift = hoverMap.get(slot.slotIndex) ?? 0;
          const smoothLift = prevLift + (wantLift - prevLift) * 0.24;
          hoverMap.set(slot.slotIndex, smoothLift);

          const deckX = originX - cardW / 2;
          const deckY = layout.stage.y - cardH * 0.3;
          const cx = deckX + (targetX - deckX) * dealT;
          const cy = deckY + (targetY - deckY) * dealT + smoothLift;

          cache.pyramidSlots.set(slot.slotIndex, {
            x: targetX,
            y: targetY,
            w: cardW,
            h: cardH,
          });

          const flipT = fx.getFlipProgress(slot.slotIndex, nowMs);

          ctx.save();
          if (dealT < 1) {
            ctx.globalAlpha = Math.max(0.15, dealT);
            const sc = 0.84 + 0.16 * dealT;
            ctx.translate(cx + cardW / 2, cy + cardH / 2);
            ctx.scale(sc, sc);
            ctx.translate(-(cx + cardW / 2), -(cy + cardH / 2));
          }

          if (flipT !== null) {
            const sx = Math.max(0.04, Math.abs(Math.cos(flipT * Math.PI)));
            ctx.translate(cx + cardW / 2, cy + cardH / 2);
            ctx.scale(sx, 1 + Math.sin(flipT * Math.PI) * 0.06);
            ctx.translate(-(cx + cardW / 2), -(cy + cardH / 2));

            if (flipT < 0.5 || !slot.cardId) {
              drawSwdCardBack(ctx, cx, cy, cardW, cardH, pv.age);
            } else {
              const card = ALL_CARDS_BY_ID[slot.cardId];
              if (card) {
                drawSwdCardFace(ctx, cx, cy, cardW, cardH, card, {
                  accessible: slot.accessible,
                  hovered: false,
                  selected: false,
                  quote: cardQuotes.get(slot.slotIndex) ?? null,
                  ownedChains: viewerChains,
                  sciencePairMatch: Boolean(
                    card.science && viewerSci[card.science] === 1
                  ),
                });
              }
            }
          } else if (!slot.faceUp || !slot.cardId) {
            drawSwdCardBack(ctx, cx, cy, cardW, cardH, pv.age);
            if (slot.mythologyToken || slot.offeringToken !== null) {
              const bob = Math.sin(nowMs * 0.004 + slot.slotIndex) * 1.6;
              drawSwdPyramidOverlayToken(
                ctx,
                cx + cardW / 2,
                cy + cardH * 0.32 + bob,
                Math.max(8, cardW * 0.2),
                slot.mythologyToken,
                slot.offeringToken
              );
            }
          } else {
            const card = ALL_CARDS_BY_ID[slot.cardId];
            if (card) {
              drawSwdCardFace(ctx, cx, cy, cardW, cardH, card, {
                accessible: slot.accessible,
                hovered: false,
                selected: cur.selectedSlotIndex === slot.slotIndex,
                quote: cardQuotes.get(slot.slotIndex) ?? null,
                ownedChains: viewerChains,
                sciencePairMatch: Boolean(
                  card.science && viewerSci[card.science] === 1
                ),
              });

              if (
                slot.accessible &&
                pv.isMyTurn &&
                pv.step === "TurnStep" &&
                cur.selectedSlotIndex !== slot.slotIndex
              ) {
                const shimmer =
                  hov.slot === slot.slotIndex
                    ? 0.95
                    : 0.22 + 0.22 * Math.sin(nowMs * 0.0042 + slot.slotIndex * 0.8);
                roundRectPath(ctx, cx - 1, cy - 1, cardW + 2, cardH + 2, 8);
                ctx.strokeStyle = `rgba(253, 224, 71, ${shimmer.toFixed(3)})`;
                ctx.lineWidth = hov.slot === slot.slotIndex ? 2.6 : 1.5;
                ctx.stroke();
              }
            }
          }
          ctx.restore();

          hits.push({
            kind: "pyramid",
            slotIndex: slot.slotIndex,
            x: cx,
            y: cy,
            w: cardW,
            h: cardH,
          });
        }

        // Cache Progress Token & Pantheon slot positions from hitTargets for next frame's flight origins
        for (const h of hits) {
          if (
            h.kind === "progress" &&
            h.tokenId &&
            h.y < layout.board.y + layout.board.h
          ) {
            cache.progressTokens.set(h.tokenId, {
              x: h.x,
              y: h.y,
              w: h.w,
              h: h.h,
            });
          } else if (h.kind === "pantheon" && h.slotIndex !== undefined) {
            cache.pantheonSlots.set(h.slotIndex, {
              x: h.x,
              y: h.y,
              w: h.w,
              h: h.h,
            });
          }
        }

        // ---- 7. TOP-LAYER FLYING CARDS, SHOCKWAVES, PARTICLES & TOAST BANNER ----
        fx.draw(ctx, nowMs, cssW, Math.max(6, layout.statusY - 13));

        hitTargetsRef.current = hits;
      } catch {
        // Guard against any transient render error so the 60fps loop never stalls
      } finally {
        ctx.restore();
        if (alive) {
          rafId = requestAnimationFrame(render);
        }
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      ro.disconnect();
    };
  }, []);

  const findHit = (clientX: number, clientY: number): SwdHitTarget | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const list = hitTargetsRef.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
        return h;
      }
    }
    return null;
  };

  const buildInspectFromHit = (
    hit: SwdHitTarget,
    localX: number,
    localY: number
  ): HoverInspect | null => {
    if (!playerView) return null;

    if (hit.kind === "pantheon" && hit.slotIndex !== undefined) {
      const ps = playerView.pantheonSlots[hit.slotIndex];
      const viewerPlayer = viewerIsSeat0
        ? playerView.players[0]
        : playerView.players[1];
      if (ps?.revealed && ps.divinityId) {
        const def = ALL_DIVINITIES_BY_ID[ps.divinityId];
        const q = quoteDivinityActivation({
          player: viewerPlayer,
          playerIsSeat0: viewerIsSeat0,
          slotIndex: hit.slotIndex,
          divinityId: ps.divinityId,
        });
        return {
          key: `pantheon-${hit.slotIndex}-${ps.divinityId}`,
          title: `${def.nameVi} (${def.name})`,
          subtitle: `Ô Pantheon #${hit.slotIndex + 1} • Giá triệu hồi: ${q.totalCoins} xu`,
          body: def.summaryVi,
          accent: "#a855f7",
          x: localX,
          y: localY,
        };
      }
      if (ps?.mythology && ps.mythology !== "gate") {
        return {
          key: `pantheon-back-${hit.slotIndex}`,
          title: `Thần ${MYTHOLOGY_META[ps.mythology].nameVi} (Đang úp)`,
          subtitle: `Ô Pantheon #${hit.slotIndex + 1} • Sẽ lộ diện ở Kỷ Nguyên II`,
          body: `Giá triệu hồi cơ bản cho bạn: ${viewerIsSeat0 ? 3 + hit.slotIndex : 8 - hit.slotIndex} xu.`,
          accent: MYTHOLOGY_META[ps.mythology].color,
          x: localX,
          y: localY,
        };
      }
      return null;
    }

    if (hit.kind === "pyramid" && hit.slotIndex !== undefined) {
      const slot = playerView.pyramid[hit.slotIndex];
      if (slot?.faceUp && slot.cardId) {
        const card = ALL_CARDS_BY_ID[slot.cardId];
        if (card) {
          const viewerPlayer = viewerIsSeat0
            ? playerView.players[0]
            : playerView.players[1];
          const oppPlayer = viewerIsSeat0
            ? playerView.players[1]
            : playerView.players[0];
          const quote = quoteCardBuild(viewerPlayer, oppPlayer, card);
          const costStr = quote.viaGrandTempleToken
            ? "Miễn phí nhờ Token Thần Thoại"
            : quote.viaChain
              ? "Miễn phí qua Liên Kết (Chain)"
              : quote.viaEngineering
                ? "1 xu (Token Kỹ Thuật Công Trình)"
                : quote.totalCoins === 0
                  ? "Miễn phí"
                  : `Tổng chi phí: ${quote.totalCoins} xu${
                      quote.tradingCoins > 0
                        ? ` (gồm ${quote.tradingCoins} xu mua tài nguyên)`
                        : ""
                    }`;
          const viewerSci = getPlayerScienceCounts(viewerPlayer);
          const sciHint = card.science
            ? viewerSci[card.science] === 1
              ? ` • BẠN ĐÃ CÓ 1 [${SCIENCE_META[card.science].nameVi}] (Mua để GHÉP CẶP ăn Token Tiến Bộ!)`
              : viewerSci[card.science] === 0
                ? ` • Biểu tượng MỚI [${SCIENCE_META[card.science].nameVi}] (nâng lên ${countDistinctScience(viewerPlayer) + 1}/6)`
                : ` • Bạn đã có cặp [${SCIENCE_META[card.science].nameVi}] (${viewerSci[card.science]})`
            : "";
          return {
            key: `pyr-${hit.slotIndex}-${card.id}-${slot.accessible}`,
            title: `${card.nameVi} (${card.name})`,
            subtitle: `${CARD_COLOR_META[card.color].nameVi} • ${
              slot.accessible ? "Có thể chọn" : "Đang bị che"
            }`,
            body: `${describeCardEffectVi(card)}${sciHint} — ${costStr}`,
            accent: CARD_COLOR_META[card.color].fill,
            x: localX,
            y: localY,
          };
        }
      }
      return null;
    }

    if (hit.kind === "science" && hit.scienceSymbol) {
      const pl = playerView.players.find((p) => p.seatNo === hit.seatNo);
      const cnt = hit.scienceCount ?? 0;
      const meta = SCIENCE_META[hit.scienceSymbol];
      const statusText =
        cnt >= 2
          ? `Đã ghép cặp (${cnt} biểu tượng)`
          : cnt === 1
            ? "Đang có 1 — mua thêm 1 lá cùng biểu tượng để GHÉP CẶP nhận Token Tiến Bộ!"
            : "Chưa sở hữu biểu tượng này.";
      return {
        key: `sci-${hit.seatNo}-${hit.scienceSymbol}-${cnt}`,
        title: `Khoa Học: ${meta.nameVi}`,
        subtitle: `${pl?.displayName ?? "Người chơi"} • ${cnt > 0 ? `Đang có x${cnt}` : "Chưa có"}`,
        body: statusText,
        accent: cnt >= 2 ? "#facc15" : cnt === 1 ? "#22c55e" : "#64748b",
        x: localX,
        y: localY,
      };
    }

    if (hit.kind === "progress" && hit.tokenId) {
      const def = ALL_PROGRESS_TOKENS_BY_ID[hit.tokenId];
      if (!def) return null;
      return {
        key: `prog-${hit.tokenId}`,
        title: `Token Tiến Bộ: ${def.nameVi} (${def.name})`,
        subtitle: "Thu thập 2 biểu tượng Khoa Học giống nhau để nhận",
        body: def.summaryVi,
        accent: "#15803d",
        x: localX,
        y: localY,
      };
    }

    if (hit.kind === "wonder" && hit.wonderId && hit.seatNo !== undefined) {
      const def = ALL_WONDERS_BY_ID[hit.wonderId];
      if (!def) return null;
      const costParts: string[] = [];
      for (const r of RESOURCE_ORDER) {
        const n = def.cost[r] ?? 0;
        if (n > 0) costParts.push(`${n} ${RESOURCE_META[r].nameVi}`);
      }
      return {
        key: `wonder-${hit.seatNo}-${hit.wonderId}`,
        title: `Kỳ Quan: ${def.nameVi} (${def.name})`,
        subtitle: `Chi phí: ${costParts.length > 0 ? costParts.join(", ") : "Miễn phí"}`,
        body: def.summaryVi,
        accent: "#d97706",
        x: localX,
        y: localY,
      };
    }

    return null;
  };

  const clearHover = () => {
    const h = hoverRef.current;
    h.slot = null;
    h.token = null;
    h.wonderKey = null;
    h.pantheonSlot = null;
    if (h.inspectKey !== null) {
      h.inspectKey = null;
      setInspect(null);
    }
    if (canvasRef.current) {
      canvasRef.current.style.cursor = "default";
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "match" || !playerView || e.pointerType === "touch") return;
    const hit = findHit(e.clientX, e.clientY);
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const localX = rect ? e.clientX - rect.left : 0;
    const localY = rect ? e.clientY - rect.top : 0;

    if (!hit) {
      clearHover();
      return;
    }

    const h = hoverRef.current;
    h.slot = hit.kind === "pyramid" ? (hit.slotIndex ?? null) : null;
    h.token = hit.kind === "progress" ? (hit.tokenId ?? null) : null;
    h.wonderKey =
      hit.kind === "wonder" && hit.wonderId && hit.seatNo !== undefined
        ? `${hit.seatNo}:${hit.wonderId}`
        : null;
    h.pantheonSlot = hit.kind === "pantheon" ? (hit.slotIndex ?? null) : null;

    if (canvas) {
      const clickablePyramid =
        h.slot !== null &&
        playerView.pyramid[h.slot]?.accessible &&
        playerView.isMyTurn &&
        playerView.step === "TurnStep";
      const clickablePantheon =
        h.pantheonSlot !== null &&
        playerView.age >= 2 &&
        Boolean(playerView.pantheonSlots[h.pantheonSlot]?.revealed) &&
        playerView.isMyTurn &&
        playerView.step === "TurnStep";
      const clickableWonder =
        hit.kind === "wonder" &&
        selectedSlotIndex !== null &&
        playerView.isMyTurn &&
        playerView.step === "TurnStep" &&
        hit.seatNo ===
          (viewerIsSeat0
            ? playerView.players[0].seatNo
            : playerView.players[1].seatNo);
      canvas.style.cursor =
        clickablePyramid || clickablePantheon || clickableWonder
          ? "pointer"
          : "default";
    }

    const nextInspect = buildInspectFromHit(hit, localX, localY);
    if (!nextInspect) {
      if (h.inspectKey !== null) {
        h.inspectKey = null;
        setInspect(null);
      }
      return;
    }
    if (nextInspect.key !== h.inspectKey) {
      h.inspectKey = nextInspect.key;
      setInspect(nextInspect);
    } else {
      setInspect((prev) =>
        prev ? { ...prev, x: localX, y: localY } : nextInspect
      );
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "match" || !playerView) return;
    const hit = findHit(e.clientX, e.clientY);
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const localX = rect ? e.clientX - rect.left : 0;
    const localY = rect ? e.clientY - rect.top : 0;

    if (hit?.kind === "pantheon" && hit.slotIndex !== undefined) {
      const ps = playerView.pantheonSlots[hit.slotIndex];
      if (
        ps?.revealed &&
        ps.divinityId &&
        playerView.age >= 2 &&
        playerView.step === "TurnStep" &&
        playerView.isMyTurn
      ) {
        playSwdSfx("click", soundEnabled);
        setInspect(null);
        onSelectSlot(null);
        onSelectPantheonSlot(
          selectedPantheonSlot === hit.slotIndex ? null : hit.slotIndex
        );
        return;
      }
    }

    if (hit?.kind === "pyramid" && hit.slotIndex !== undefined) {
      const slot = playerView.pyramid[hit.slotIndex];
      if (
        slot?.accessible &&
        playerView.step === "TurnStep" &&
        playerView.isMyTurn
      ) {
        playSwdSfx("click", soundEnabled);
        setInspect(null);
        onSelectPantheonSlot(null);
        onSelectSlot(
          selectedSlotIndex === hit.slotIndex ? null : hit.slotIndex
        );
        return;
      }
    }

    // Quick-open Wonder Picker if user clicks one of their unbuilt Wonders while a pyramid card is selected
    const viewerSeat = viewerIsSeat0
      ? playerView.players[0].seatNo
      : playerView.players[1].seatNo;
    if (
      hit?.kind === "wonder" &&
      hit.wonderId &&
      hit.seatNo === viewerSeat &&
      selectedSlotIndex !== null &&
      playerView.isMyTurn &&
      playerView.step === "TurnStep"
    ) {
      const viewerPl = viewerIsSeat0
        ? playerView.players[0]
        : playerView.players[1];
      const wSlot = viewerPl.wonders.find((w) => w.wonderId === hit.wonderId);
      if (wSlot && !wSlot.built && !wSlot.discardedByLimit && onQuickSelectWonder) {
        playSwdSfx("click", soundEnabled);
        onQuickSelectWonder(hit.wonderId);
        return;
      }
    }

    // Touch tap on covered card / Wonder / Progress Token / Science medallion displays inspect tooltip!
    if (hit && e.pointerType === "touch") {
      const nextInspect = buildInspectFromHit(hit, localX, localY);
      if (nextInspect) {
        setInspect((prev) =>
          prev?.key === nextInspect.key ? null : nextInspect
        );
        return;
      }
    }

    setInspect(null);
    onSelectSlot(null);
    onSelectPantheonSlot(null);
  };

  const tooltipPos = inspect
    ? clampSwdTooltipPosition({
        x: inspect.x,
        y: inspect.y,
        containerW: sizeRef.current.w,
        containerH: sizeRef.current.h,
        tooltipW: 258,
        tooltipH: 108,
        mode: detectSwdLayoutMode(sizeRef.current.w, sizeRef.current.h),
      })
    : null;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden rounded-xl border border-amber-500/35 bg-slate-950 select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={clearHover}
        onPointerDown={handlePointerDown}
        className="absolute inset-0 w-full h-full block touch-none select-none"
      />

      {inspect && tooltipPos && (
        <div
          className="pointer-events-none absolute z-30 max-w-[258px] rounded-xl border-2 border-slate-950 bg-slate-900/95 px-3 py-2 text-xs shadow-2xl"
          style={{
            left: tooltipPos.left,
            top: tooltipPos.top,
            boxShadow: `0 0 0 1px ${inspect.accent}`,
          }}
        >
          <div className="font-extrabold text-amber-200 leading-snug">
            {inspect.title}
          </div>
          <div className="text-[10px] font-bold text-slate-400 mt-0.5">
            {inspect.subtitle}
          </div>
          <div className="text-[11px] text-slate-100 mt-1 leading-relaxed">
            {inspect.body}
          </div>
        </div>
      )}
    </div>
  );
}
