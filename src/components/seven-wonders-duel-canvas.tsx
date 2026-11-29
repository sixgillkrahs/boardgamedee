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
  getFixedBrownGreyProduction,
  getPlayerChainSymbols,
  getPlayerScienceCounts,
  quoteCardBuild,
  quoteDivinityActivation,
  quoteWonderBuild,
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
  playSwdSfx,
} from "@/canvas/seven-wonders-duel-fx";
import { preloadAllSwdAtlases } from "@/canvas/seven-wonders-duel-atlas";

export interface SwdCanvasProps {
  mode: "lobby" | "match";
  playerView: SwdPlayerView | null;
  viewerSeatNo: number | null;
  soundEnabled: boolean;
  selectedSlotIndex: number | null;
  onSelectSlot: (slotIndex: number | null) => void;
  selectedPantheonSlot: number | null;
  onSelectPantheonSlot: (slotIndex: number | null) => void;
}

interface HoverInspect {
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

const CITY_COLORS: CardColor[] = [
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
  nowMs: number,
  hitTargets: SwdHitTarget[]
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = isActive
    ? "rgba(42, 34, 16, 0.94)"
    : "rgba(17, 25, 39, 0.90)";
  ctx.fill();

  // Gentle breathing golden glow on active player's HUD pill
  if (isActive) {
    const pulse = 0.55 + 0.45 * Math.sin(nowMs * 0.005);
    ctx.strokeStyle = `rgba(250, 204, 21, ${(0.72 + 0.28 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2.4 + pulse * 0.6;
  } else {
    ctx.strokeStyle = isViewer ? "#38bdf8" : "#64748b";
    ctx.lineWidth = 1.6;
  }
  ctx.stroke();

  // Row 1: Name + Coins + VP
  ctx.fillStyle = isActive ? "#fde047" : "#f1f5f9";
  ctx.font = "800 11px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const label = `${isViewer ? "BẠN: " : ""}${player.displayName}`;
  const trunc = label.length > 16 ? `${label.slice(0, 15)}…` : label;
  ctx.fillText(trunc, x + 8, y + 12);

  drawSwdVpBadge(ctx, x + w - 15, y + 13, 9.5, vpTotal);
  drawSwdCoinIcon(
    ctx,
    x + w - 39,
    y + 13,
    9.5,
    player.coins + (player.astarteCoins ?? 0)
  );

  // Row 2: Fixed resources + Science distinct count
  const prod = getFixedBrownGreyProduction(player);
  const resList: ResourceType[] = ["wood", "clay", "stone", "glass", "papyrus"];
  let rx = x + 12;
  const ry = y + 32;
  for (const r of resList) {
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

  const sciCounts = getPlayerScienceCounts(player);
  const sciCount = countDistinctScience(player);
  ctx.fillStyle = sciCount >= 5 ? "#4ade80" : "#86efac";
  ctx.font = "900 9.5px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`KH ${sciCount}/6`, x + w - 7, ry + 0.5);

  // Row 3: Color card count dots
  const dotY = y + 52;
  const dotStep = Math.min(23, (w - 16) / CITY_COLORS.length);
  CITY_COLORS.forEach((col, i) => {
    const cnt = player.cards.filter(
      (cid) => ALL_CARDS_BY_ID[cid]?.color === col
    ).length;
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

  // Row 4: All 7 visual Science Symbol medallions (dimmed if 0, bright emerald if 1, gold-ringed x2 if paired)
  const sciY = y + h - 14;
  const sciStep = Math.min(25, (w - 16) / ALL_SCIENCE_ORDER.length);
  const sciR = Math.max(7.2, Math.min(9.2, sciStep * 0.4));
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
  soundEnabled,
  selectedSlotIndex,
  onSelectSlot,
  selectedPantheonSlot,
  onSelectPantheonSlot,
}: SwdCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

  // Cached screen coordinates from previous frame so flying animations launch from exact origins!
  const layoutCacheRef = useRef<LayoutCache>({
    pyramidSlots: new Map(),
    pantheonSlots: new Map(),
    progressTokens: new Map(),
    wonders: new Map(),
    playerPills: new Map(),
    boardBox: null,
  });

  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [hoveredToken, setHoveredToken] = useState<ProgressTokenId | null>(null);
  const [hoveredWonderKey, setHoveredWonderKey] = useState<string | null>(null);
  const [hoveredPantheonSlot, setHoveredPantheonSlot] = useState<number | null>(
    null
  );
  const [inspect, setInspect] = useState<HoverInspect | null>(null);

  useEffect(() => {
    preloadAllSwdAtlases();
  }, []);

  const viewerIsSeat0 = useMemo(() => {
    if (!playerView) return true;
    if (viewerSeatNo === null) return true;
    return playerView.players[0].seatNo === viewerSeatNo;
  }, [playerView, viewerSeatNo]);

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
    const canvas = canvasRef.current;
    const cw = canvas ? canvas.clientWidth : 960;
    const ch = canvas ? canvas.clientHeight : 600;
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
        cy: 55,
        coinX: isLeft ? 150 : cw - 55,
        coinY: 26,
      };
    };

    // 1. Trigger staggered Age Deal Cascade on first match entry or Age transition!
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

      // 2. Detect newly uncovered face-down cards -> 3D Horizontal Flip + Token orb pickup!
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
            // If a Mythology or Offering token was claimed from this flipped card -> fly orb to actor!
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

        // 3. Detect taken pyramid card -> Parabolic flying card animation!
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
            // Standard BUILD_CARD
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

      // 4. Detect Pantheon Divinity Activated -> Heroic center showcase + arc!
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

      // 5. Detect Board Progress Token Claimed -> Flying emerald medallion!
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
            toY: actorTarget.cy + 140,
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

      // 6. Detect Military Conflict Pawn Movement -> Spring kick + micro-shake + clash sparks!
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
        const py = b ? b.y + b.h * 0.562 : 70;
        fx.spawnShockwave(px, py, "#ef4444", 66, nowMs, 460);
        fx.spawnBurst(px, py, "#f87171", 18, nowMs, "spark");
        fx.spawnBurst(px, py, "#fde047", 10, nowMs, "spark");

        // Penalty token shatter burst if any -2/-5 token was just consumed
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

    // 7. Action SFX, Callouts & Top-Center Toast Banner whenever lastAnim.seq advances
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

      if (anim.action === "victory") {
        playSwdSfx("victory", soundEnabled);
        fx.triggerShake(6, 320, nowMs);
        fx.spawnShockwave(cx, cy, "#fde047", 180, nowMs, 760);
        fx.spawnBurst(cx, cy, "#fde047", 34, nowMs, "diamond");
        fx.spawnCallout(cx, cy - 16, anim.summaryVi, "#fde047", nowMs, 18);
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
      } else if (anim.action === "destroy_card") {
        playSwdSfx("destroy", soundEnabled);
        fx.triggerShake(5, 240, nowMs);
        fx.spawnBurst(cx, cy, "#f87171", 20, nowMs, "spark");
        fx.spawnCallout(cx, cy, "PHÁ HỦY CÔNG TRÌNH!", "#fca5a5", nowMs, 16);
      } else if (anim.action === "pick_progress") {
        playSwdSfx("science", soundEnabled);
        fx.spawnCallout(actorTarget.cx, actorTarget.cy + 30, anim.summaryVi, "#86efac", nowMs, 13);
      } else if (anim.action === "age_change") {
        playSwdSfx("age", soundEnabled);
        fx.spawnShockwave(cx, cy, "#93c5fd", 140, nowMs, 640);
        fx.spawnBurst(cx, cy, "#93c5fd", 24, nowMs, "diamond");
        fx.spawnCallout(cx, cy, anim.summaryVi, "#bae6fd", nowMs, 16);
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
      } else if (anim.action === "build_card") {
        if ((anim.shieldsDelta ?? 0) > 0) {
          playSwdSfx("military", soundEnabled);
          fx.spawnCallout(cx, 118, `+${anim.shieldsDelta} KHIÊN`, "#fca5a5", nowMs, 16);
        } else {
          playSwdSfx("build", soundEnabled);
        }
      } else {
        playSwdSfx("click", soundEnabled);
      }
    }

    prevViewRef.current = playerView;
  }, [mode, playerView, soundEnabled, viewerIsSeat0]);

  // ==========================================================================
  // MAIN 60 FPS RENDER LOOP
  // ==========================================================================
  useEffect(() => {
    let rafId = 0;

    const render = (nowMs: number) => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(320, container.clientWidth);
      const cssH = Math.max(340, container.clientHeight);
      if (
        canvas.width !== Math.round(cssW * dpr) ||
        canvas.height !== Math.round(cssH * dpr)
      ) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const fx = fxRef.current;
      const shake = fx.getShakeOffset(nowMs);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.translate(shake.dx, shake.dy);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      drawSwdTabletopBg(ctx, cssW, cssH, nowMs, mode);

      const hits: SwdHitTarget[] = [];

      if (mode === "lobby" || !playerView) {
        const centerX = cssW / 2;
        const topY = Math.max(46, cssH * 0.14);

        const bw = Math.min(440, cssW - 36);
        const bh = 74;
        roundRectPath(ctx, centerX - bw / 2, topY, bw, bh, 16);
        ctx.fillStyle = "rgba(18, 26, 40, 0.88)";
        ctx.fill();
        ctx.strokeStyle = "#f5be3b";
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.fillStyle = "#fde047";
        ctx.font = "900 24px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("7 WONDERS DUEL", centerX, topY + 28);

        ctx.fillStyle = "#cbd5e1";
        ctx.font = "700 11.5px system-ui, sans-serif";
        ctx.fillText(
          "3 Kỷ Nguyên • 14 Kỳ Quan • Pantheon 15 Thần • Quân Sự & Khoa Học",
          centerX,
          topY + 54
        );

        const miniW = Math.min(58, cssW * 0.085);
        const miniH = miniW * 1.54;
        const previewY = topY + bh + 22;
        const sampleRows = [2, 3, 4];
        sampleRows.forEach((cnt, r) => {
          const rowY = previewY + r * (miniH * 0.42);
          for (let c = 0; c < cnt; c++) {
            const xUnits = c - (cnt - 1) / 2;
            const cx0 = centerX + xUnits * (miniW + 10) - miniW / 2;
            const bob = Math.sin(nowMs * 0.0018 + r * 0.9 + c * 0.7) * 3.5;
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

        ctx.restore();
        hitTargetsRef.current = [];
        rafId = requestAnimationFrame(render);
        return;
      }

      // Spring-damped Conflict Pawn physics (stiffness 0.16, damping 0.72)
      const diff = playerView.conflictPos - animConflictPosRef.current;
      conflictVelRef.current = (conflictVelRef.current + diff * 0.16) * 0.72;
      animConflictPosRef.current += conflictVelRef.current;
      if (
        Math.abs(diff) < 0.005 &&
        Math.abs(conflictVelRef.current) < 0.005
      ) {
        animConflictPosRef.current = playerView.conflictPos;
        conflictVelRef.current = 0;
      }

      // Continuous celebratory confetti while on GameOverStep
      if (
        playerView.step === "GameOverStep" &&
        nowMs - lastConfettiMsRef.current > 240
      ) {
        lastConfettiMsRef.current = nowMs;
        fx.spawnConfetti(cssW, nowMs);
      }

      const viewerPlayer = viewerIsSeat0
        ? playerView.players[0]
        : playerView.players[1];
      const opponentPlayer = viewerIsSeat0
        ? playerView.players[1]
        : playerView.players[0];
      const viewerScore = viewerIsSeat0
        ? playerView.liveScores[0]
        : playerView.liveScores[1];
      const oppScore = viewerIsSeat0
        ? playerView.liveScores[1]
        : playerView.liveScores[0];

      const isWide = cssW >= 880;
      const sideColW = isWide ? Math.min(208, Math.max(166, cssW * 0.175)) : 0;
      const pad = 10;

      // Reset layout cache for this frame
      const cache = layoutCacheRef.current;
      cache.pyramidSlots.clear();
      cache.pantheonSlots.clear();
      cache.progressTokens.clear();
      cache.wonders.clear();
      cache.playerPills.clear();

      // ---- TOP BAND: Viewer Pill | Official Conflict Board | Opponent Pill ----
      const topH = Math.min(118, Math.max(92, cssH * 0.18));
      const hudY = pad;

      if (isWide) {
        drawPlayerCityBadgeStrip(
          ctx,
          pad,
          hudY,
          sideColW,
          topH,
          viewerPlayer,
          viewerScore.total,
          playerView.activeSeatNo === viewerPlayer.seatNo,
          true,
          nowMs,
          hits
        );
        cache.playerPills.set(viewerPlayer.seatNo, {
          cx: pad + sideColW / 2,
          cy: hudY + topH / 2,
          coinX: pad + sideColW - 42,
          coinY: hudY + 15,
        });

        drawPlayerCityBadgeStrip(
          ctx,
          cssW - pad - sideColW,
          hudY,
          sideColW,
          topH,
          opponentPlayer,
          oppScore.total,
          playerView.activeSeatNo === opponentPlayer.seatNo,
          false,
          nowMs,
          hits
        );
        cache.playerPills.set(opponentPlayer.seatNo, {
          cx: cssW - pad - sideColW / 2,
          cy: hudY + topH / 2,
          coinX: cssW - pad - 42,
          coinY: hudY + 15,
        });

        const boardX = pad + sideColW + 12;
        const boardW = cssW - (pad + sideColW + 12) * 2;
        const boardAspect = 949 / 268;
        let bDrawW = boardW;
        let bDrawH = bDrawW / boardAspect;
        if (bDrawH > topH) {
          bDrawH = topH;
          bDrawW = bDrawH * boardAspect;
        }
        cache.boardBox = {
          x: boardX + (boardW - bDrawW) / 2,
          y: hudY + (topH - bDrawH) / 2,
          w: bDrawW,
          h: bDrawH,
        };
        drawSwdMilitaryAndProgressBoard(
          ctx,
          boardX,
          hudY,
          boardW,
          topH,
          playerView,
          viewerIsSeat0,
          animConflictPosRef.current,
          hoveredToken,
          hits
        );
      } else {
        cache.boardBox = { x: pad, y: hudY, w: cssW - pad * 2, h: topH };
        drawSwdMilitaryAndProgressBoard(
          ctx,
          pad,
          hudY,
          cssW - pad * 2,
          topH,
          playerView,
          viewerIsSeat0,
          animConflictPosRef.current,
          hoveredToken,
          hits
        );
      }

      // ---- SIDE COLUMNS (WIDE MODE): OFFICIAL WONDERS + OWNED PROGRESS TOKENS ----
      if (isWide) {
        const wondersTopY = hudY + topH + 16;
        const wondersAvailH = Math.max(200, cssH - wondersTopY - 76);
        const wCardH = Math.min(
          Math.round(sideColW * (208 / 320)),
          Math.max(54, (wondersAvailH - 42) / 4)
        );
        const wGap = 7;

        // Left: Viewer's Wonders
        ctx.fillStyle = "#fde047";
        ctx.font = "800 10px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(
          `KỲ QUAN CỦA BẠN (${viewerPlayer.wonders.filter((w) => w.built).length}/${viewerPlayer.wonders.length})`,
          pad + 2,
          wondersTopY - 4
        );
        viewerPlayer.wonders.forEach((ws, i) => {
          const wy = wondersTopY + 4 + i * (wCardH + wGap);
          const wDef = ALL_WONDERS_BY_ID[ws.wonderId];
          const quote =
            wDef && !ws.built && !ws.discardedByLimit
              ? quoteWonderBuild(viewerPlayer, opponentPlayer, wDef)
              : null;
          const key = `${viewerPlayer.seatNo}:${ws.wonderId}`;
          const popScale = fx.getWonderPopScale(key, nowMs);
          ctx.save();
          if (popScale !== 1) {
            ctx.translate(pad + sideColW / 2, wy + wCardH / 2);
            ctx.scale(popScale, popScale);
            ctx.translate(-(pad + sideColW / 2), -(wy + wCardH / 2));
          }
          drawSwdWonderCard(ctx, pad, wy, sideColW, wCardH, ws, {
            hovered: hoveredWonderKey === key,
            quote,
            isOwn: true,
          });
          ctx.restore();
          cache.wonders.set(key, { x: pad, y: wy, w: sideColW, h: wCardH });
          hits.push({
            kind: "wonder",
            wonderId: ws.wonderId,
            seatNo: viewerPlayer.seatNo,
            x: pad,
            y: wy,
            w: sideColW,
            h: wCardH,
          });
        });

        if (viewerPlayer.progressTokens.length > 0) {
          const pty =
            wondersTopY + 12 + Math.max(4, viewerPlayer.wonders.length) * (wCardH + wGap);
          viewerPlayer.progressTokens.forEach((tid, i) => {
            const tx = pad + 18 + i * 36;
            drawSwdProgressTokenDisc(
              ctx,
              tid,
              tx,
              pty + 14,
              15,
              hoveredToken === tid
            );
            hits.push({
              kind: "progress",
              tokenId: tid,
              x: tx - 15,
              y: pty - 1,
              w: 30,
              h: 30,
            });
          });
        }

        // Right: Opponent's Wonders
        const rightX = cssW - pad - sideColW;
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "800 10px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(
          `KỲ QUAN ĐỐI THỦ (${opponentPlayer.wonders.filter((w) => w.built).length}/${opponentPlayer.wonders.length})`,
          rightX + 2,
          wondersTopY - 4
        );
        opponentPlayer.wonders.forEach((ws, i) => {
          const wy = wondersTopY + 4 + i * (wCardH + wGap);
          const key = `${opponentPlayer.seatNo}:${ws.wonderId}`;
          const popScale = fx.getWonderPopScale(key, nowMs);
          ctx.save();
          if (popScale !== 1) {
            ctx.translate(rightX + sideColW / 2, wy + wCardH / 2);
            ctx.scale(popScale, popScale);
            ctx.translate(-(rightX + sideColW / 2), -(wy + wCardH / 2));
          }
          drawSwdWonderCard(ctx, rightX, wy, sideColW, wCardH, ws, {
            hovered: hoveredWonderKey === key,
            quote: null,
            isOwn: false,
          });
          ctx.restore();
          cache.wonders.set(key, { x: rightX, y: wy, w: sideColW, h: wCardH });
          hits.push({
            kind: "wonder",
            wonderId: ws.wonderId,
            seatNo: opponentPlayer.seatNo,
            x: rightX,
            y: wy,
            w: sideColW,
            h: wCardH,
          });
        });

        if (opponentPlayer.progressTokens.length > 0) {
          const pty =
            wondersTopY + 12 + Math.max(4, opponentPlayer.wonders.length) * (wCardH + wGap);
          opponentPlayer.progressTokens.forEach((tid, i) => {
            const tx = rightX + 18 + i * 36;
            drawSwdProgressTokenDisc(
              ctx,
              tid,
              tx,
              pty + 14,
              15,
              hoveredToken === tid
            );
            hits.push({
              kind: "progress",
              tokenId: tid,
              x: tx - 15,
              y: pty - 1,
              w: 30,
              h: 30,
            });
          });
        }
      }

      // ---- CENTER PYRAMID STAGE (+ OPTIONAL 6-SLOT PANTHEON BAR) ----
      const stageX = isWide ? pad + sideColW + 14 : pad;
      const stageW = isWide ? cssW - (pad + sideColW + 14) * 2 : cssW - pad * 2;
      const pantheonBarH = playerView.config.pantheon
        ? Math.min(82, Math.max(60, cssH * 0.115))
        : 0;
      if (playerView.config.pantheon) {
        drawSwdPantheonBar(
          ctx,
          stageX + Math.max(0, (stageW - 520) / 2),
          hudY + topH + 6,
          Math.min(520, stageW),
          pantheonBarH,
          playerView,
          viewerPlayer,
          viewerIsSeat0,
          hoveredPantheonSlot,
          selectedPantheonSlot,
          hits
        );
      }

      const stageTopY =
        hudY + topH + (pantheonBarH > 0 ? pantheonBarH + 24 : 22);
      const bottomReserve =
        selectedSlotIndex !== null || selectedPantheonSlot !== null ? 92 : 42;
      const stageH = Math.max(180, cssH - stageTopY - bottomReserve);

      const ageRoman =
        playerView.age === 1 ? "I" : playerView.age === 2 ? "II" : "III";
      const activePlayer = playerView.players.find(
        (p) => p.seatNo === playerView.activeSeatNo
      );
      ctx.fillStyle = "rgba(234, 217, 183, 0.9)";
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `KỶ NGUYÊN ${ageRoman}  •  LƯỢT ${playerView.turnNumber}  •  ${
          playerView.isMyTurn
            ? "ĐẾN LƯỢT BẠN"
            : `Lượt của ${activePlayer?.displayName ?? "..."}`
        }  •  Kỳ Quan: ${playerView.totalBuiltWonders}/7  •  Bài bỏ: ${playerView.discardPile.length}`,
        stageX + stageW / 2,
        stageTopY - 9
      );

      const maxRow = Math.max(...playerView.pyramid.map((s) => s.row), 4);
      const maxCols = playerView.age === 3 ? 4 : 6;
      const overlapFactor = playerView.age === 3 ? 0.44 : 0.48;

      const cardWByWidth = (stageW - 24) / (maxCols * 1.12);
      const cardHByHeight = (stageH - 16) / (1 + maxRow * overlapFactor);
      const cardRatio = 222 / 144;
      const cardW = Math.max(
        50,
        Math.min(104, cardWByWidth, cardHByHeight / cardRatio)
      );
      const cardH = cardW * cardRatio;
      const colStepX = cardW * 1.1;
      const rowStepY = cardH * overlapFactor;

      const totalPyramidH = cardH + maxRow * rowStepY;
      const originX = stageX + stageW / 2;
      const originY = stageTopY + Math.max(4, (stageH - totalPyramidH) / 2);

      const viewerChains = getPlayerChainSymbols(viewerPlayer);
      const sortedSlots = [...playerView.pyramid].sort((a, b) =>
        a.row !== b.row ? a.row - b.row : a.slotIndex - b.slotIndex
      );

      // Update smooth hover elevation map for each slot
      const hoverMap = hoverLiftMapRef.current;

      for (const slot of sortedSlots) {
        if (slot.taken) continue;
        const targetX = originX + slot.xUnits * colStepX - cardW / 2;
        const targetY = originY + slot.row * rowStepY;

        // 1) Staggered Age Deal Cascade animation
        const dealElapsed = nowMs - fx.ageDealStartMs;
        const slotDelay = slot.row * 55 + (slot.slotIndex % 6) * 24;
        let dealT = 1;
        if (fx.ageDealStartMs > 0 && dealElapsed < slotDelay + 360) {
          dealT = easeOutCubic(Math.max(0, (dealElapsed - slotDelay) / 360));
        }

        // 2) Smooth hover/select lift interpolation
        const wantLift =
          selectedSlotIndex === slot.slotIndex
            ? -6
            : hoveredSlot === slot.slotIndex && slot.accessible
              ? -4
              : 0;
        const prevLift = hoverMap.get(slot.slotIndex) ?? 0;
        const smoothLift = prevLift + (wantLift - prevLift) * 0.24;
        hoverMap.set(slot.slotIndex, smoothLift);

        const deckX = originX - cardW / 2;
        const deckY = stageTopY - cardH * 0.35;
        const cx = deckX + (targetX - deckX) * dealT;
        const cy = deckY + (targetY - deckY) * dealT + smoothLift;

        // Record final slot rect for future flying card origin!
        cache.pyramidSlots.set(slot.slotIndex, {
          x: targetX,
          y: targetY,
          w: cardW,
          h: cardH,
        });

        // 3) 3D Horizontal Card Flip animation if recently uncovered!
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
            drawSwdCardBack(ctx, cx, cy, cardW, cardH, playerView.age);
          } else {
            const card = ALL_CARDS_BY_ID[slot.cardId];
            if (card) {
              const viewerSci = getPlayerScienceCounts(viewerPlayer);
              const quote = slot.accessible
                ? quoteCardBuild(viewerPlayer, opponentPlayer, card)
                : null;
              drawSwdCardFace(ctx, cx, cy, cardW, cardH, card, {
                accessible: slot.accessible,
                hovered: false,
                selected: false,
                quote,
                ownedChains: viewerChains,
                sciencePairMatch: Boolean(
                  card.science && viewerSci[card.science] === 1
                ),
              });
            }
          }
        } else if (!slot.faceUp || !slot.cardId) {
          drawSwdCardBack(ctx, cx, cy, cardW, cardH, playerView.age);
          if (slot.mythologyToken || slot.offeringToken !== null) {
            const bob = Math.sin(nowMs * 0.004 + slot.slotIndex) * 1.6;
            drawSwdPyramidOverlayToken(
              ctx,
              cx + cardW / 2,
              cy + cardH * 0.32 + bob,
              Math.max(10, cardW * 0.2),
              slot.mythologyToken,
              slot.offeringToken
            );
          }
        } else {
          const card = ALL_CARDS_BY_ID[slot.cardId];
          if (card) {
            const viewerSci = getPlayerScienceCounts(viewerPlayer);
            const quote = slot.accessible
              ? quoteCardBuild(viewerPlayer, opponentPlayer, card)
              : null;
            // Draw face without double-applying lift (we already applied smoothLift cleanly!)
            drawSwdCardFace(ctx, cx, cy, cardW, cardH, card, {
              accessible: slot.accessible,
              hovered: false,
              selected: selectedSlotIndex === slot.slotIndex,
              quote,
              ownedChains: viewerChains,
              sciencePairMatch: Boolean(
                card.science && viewerSci[card.science] === 1
              ),
            });

            // Subtle breathing gold aura on accessible cards during your turn!
            if (
              slot.accessible &&
              playerView.isMyTurn &&
              playerView.step === "TurnStep" &&
              selectedSlotIndex !== slot.slotIndex
            ) {
              const shimmer =
                hoveredSlot === slot.slotIndex
                  ? 0.95
                  : 0.22 + 0.22 * Math.sin(nowMs * 0.0042 + slot.slotIndex * 0.8);
              roundRectPath(ctx, cx - 1, cy - 1, cardW + 2, cardH + 2, 9);
              ctx.strokeStyle = `rgba(253, 224, 71, ${shimmer.toFixed(3)})`;
              ctx.lineWidth = hoveredSlot === slot.slotIndex ? 2.8 : 1.6;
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

      // Cache Progress Token & Pantheon slot positions from hitTargets for next frame's flight origins!
      for (const h of hits) {
        if (h.kind === "progress" && h.tokenId && h.y < hudY + topH) {
          cache.progressTokens.set(h.tokenId, { x: h.x, y: h.y, w: h.w, h: h.h });
        } else if (h.kind === "pantheon" && h.slotIndex !== undefined) {
          cache.pantheonSlots.set(h.slotIndex, { x: h.x, y: h.y, w: h.w, h: h.h });
        }
      }

      // Render all active flying cards, shockwaves, particles, callouts & top banner on top!
      fx.draw(ctx, nowMs, cssW);

      ctx.restore();
      hitTargetsRef.current = hits;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    mode,
    playerView,
    viewerIsSeat0,
    hoveredSlot,
    hoveredToken,
    hoveredWonderKey,
    hoveredPantheonSlot,
    selectedSlotIndex,
    selectedPantheonSlot,
  ]);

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

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "match" || !playerView) return;
    const hit = findHit(e.clientX, e.clientY);
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const localX = rect ? e.clientX - rect.left : 0;
    const localY = rect ? e.clientY - rect.top : 0;

    if (!hit) {
      setHoveredSlot(null);
      setHoveredToken(null);
      setHoveredWonderKey(null);
      setHoveredPantheonSlot(null);
      setInspect(null);
      return;
    }

    if (hit.kind === "pantheon" && hit.slotIndex !== undefined) {
      setHoveredSlot(null);
      setHoveredToken(null);
      setHoveredWonderKey(null);
      setHoveredPantheonSlot(hit.slotIndex);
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
        setInspect({
          title: `${def.nameVi} (${def.name})`,
          subtitle: `Ô Pantheon #${hit.slotIndex + 1} • Giá triệu hồi: ${q.totalCoins} xu`,
          body: def.summaryVi,
          accent: "#a855f7",
          x: localX,
          y: localY,
        });
      } else if (ps?.mythology && ps.mythology !== "gate") {
        setInspect({
          title: `Thần ${MYTHOLOGY_META[ps.mythology].nameVi} (Đang úp)`,
          subtitle: `Ô Pantheon #${hit.slotIndex + 1} • Sẽ lộ diện ở Kỷ Nguyên II`,
          body: `Giá triệu hồi cơ bản cho bạn: ${viewerIsSeat0 ? 3 + hit.slotIndex : 8 - hit.slotIndex} xu.`,
          accent: MYTHOLOGY_META[ps.mythology].color,
          x: localX,
          y: localY,
        });
      }
      return;
    }

    if (hit.kind === "pyramid" && hit.slotIndex !== undefined) {
      setHoveredSlot(hit.slotIndex);
      setHoveredToken(null);
      setHoveredWonderKey(null);
      setHoveredPantheonSlot(null);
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
          setInspect({
            title: `${card.nameVi} (${card.name})`,
            subtitle: `${CARD_COLOR_META[card.color].nameVi} • ${
              slot.accessible ? "Có thể chọn" : "Đang bị che"
            }`,
            body: `${describeCardEffectVi(card)}${sciHint} — ${costStr}`,
            accent: CARD_COLOR_META[card.color].fill,
            x: localX,
            y: localY,
          });
          return;
        }
      }
      setInspect(null);
    } else if (hit.kind === "science" && hit.scienceSymbol) {
      setHoveredSlot(null);
      setHoveredToken(null);
      setHoveredWonderKey(null);
      setHoveredPantheonSlot(null);
      const pl = playerView.players.find((p) => p.seatNo === hit.seatNo);
      const cnt = hit.scienceCount ?? 0;
      const meta = SCIENCE_META[hit.scienceSymbol];
      const statusText =
        cnt >= 2
          ? `Đã ghép cặp (${cnt} biểu tượng)`
          : cnt === 1
            ? "Đang có 1 — mua thêm 1 lá cùng biểu tượng để GHÉP CẶP nhận Token Tiến Bộ!"
            : "Chưa sở hữu biểu tượng này.";
      setInspect({
        title: `Khoa Học: ${meta.nameVi}`,
        subtitle: `${pl?.displayName ?? "Người chơi"} • ${cnt > 0 ? `Đang có x${cnt}` : "Chưa có"}`,
        body: statusText,
        accent: cnt >= 2 ? "#facc15" : cnt === 1 ? "#22c55e" : "#64748b",
        x: localX,
        y: localY,
      });
    } else if (hit.kind === "progress" && hit.tokenId) {
      setHoveredSlot(null);
      setHoveredToken(hit.tokenId);
      setHoveredWonderKey(null);
      setHoveredPantheonSlot(null);
      const def = ALL_PROGRESS_TOKENS_BY_ID[hit.tokenId];
      if (def) {
        setInspect({
          title: `Token Tiến Bộ: ${def.nameVi} (${def.name})`,
          subtitle: "Thu thập 2 biểu tượng Khoa Học giống nhau để nhận",
          body: def.summaryVi,
          accent: "#15803d",
          x: localX,
          y: localY,
        });
      }
    } else if (hit.kind === "wonder" && hit.wonderId && hit.seatNo !== undefined) {
      setHoveredSlot(null);
      setHoveredToken(null);
      setHoveredWonderKey(`${hit.seatNo}:${hit.wonderId}`);
      setHoveredPantheonSlot(null);
      const def = ALL_WONDERS_BY_ID[hit.wonderId];
      if (def) {
        const costParts: string[] = [];
        for (const r of ["wood", "clay", "stone", "glass", "papyrus"] as ResourceType[]) {
          const n = def.cost[r] ?? 0;
          if (n > 0) costParts.push(`${n} ${RESOURCE_META[r].nameVi}`);
        }
        setInspect({
          title: `Kỳ Quan: ${def.nameVi} (${def.name})`,
          subtitle: `Chi phí: ${costParts.join(", ")}`,
          body: def.summaryVi,
          accent: "#d97706",
          x: localX,
          y: localY,
        });
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "match" || !playerView) return;
    const hit = findHit(e.clientX, e.clientY);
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
        onSelectSlot(null);
        onSelectPantheonSlot(
          selectedPantheonSlot === hit.slotIndex ? null : hit.slotIndex
        );
        return;
      }
    }
    if (hit?.kind === "pyramid" && hit.slotIndex !== undefined) {
      const slot = playerView.pyramid[hit.slotIndex];
      if (slot?.accessible && playerView.step === "TurnStep" && playerView.isMyTurn) {
        playSwdSfx("click", soundEnabled);
        onSelectPantheonSlot(null);
        onSelectSlot(
          selectedSlotIndex === hit.slotIndex ? null : hit.slotIndex
        );
        return;
      }
    }
    onSelectSlot(null);
    onSelectPantheonSlot(null);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden rounded-xl border border-amber-500/35 bg-slate-950 select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          setHoveredSlot(null);
          setHoveredToken(null);
          setHoveredWonderKey(null);
          setHoveredPantheonSlot(null);
          setInspect(null);
        }}
        onPointerDown={handlePointerDown}
        className={`block w-full h-full ${
          (hoveredSlot !== null &&
            playerView?.pyramid[hoveredSlot]?.accessible &&
            playerView?.isMyTurn &&
            playerView?.step === "TurnStep") ||
          (hoveredPantheonSlot !== null &&
            playerView?.age &&
            playerView.age >= 2 &&
            playerView.pantheonSlots[hoveredPantheonSlot]?.revealed &&
            playerView.isMyTurn &&
            playerView.step === "TurnStep")
            ? "cursor-pointer"
            : "cursor-default"
        }`}
      />

      {inspect && (
        <div
          className="pointer-events-none absolute z-30 max-w-[270px] rounded-xl border-2 border-slate-950 bg-slate-900/95 px-3 py-2 text-xs shadow-2xl"
          style={{
            left: Math.min(
              Math.max(10, inspect.x + 14),
              (containerRef.current?.clientWidth ?? 600) - 282
            ),
            top: Math.max(
              10,
              inspect.y > (containerRef.current?.clientHeight ?? 500) * 0.65
                ? inspect.y - 110
                : inspect.y + 14
            ),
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
