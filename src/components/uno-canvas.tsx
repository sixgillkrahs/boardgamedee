"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawUnoCard2D,
  drawUnoCardBack2D,
  UNO_COLOR_HEX,
  type UnoCardBackVariant,
} from "@/canvas/uno-art";
import {
  fireUnoCanvasTap,
  UnoFxEngine,
  type UnoTableAnchors,
} from "@/canvas/uno-fx";
import {
  computeUnoHandLayout,
  computeUnoTableLayout,
  sortUnoHand,
} from "@/canvas/uno-layout";
import {
  UNO_COLOR_LABEL_VI,
  type UnoCard,
  type UnoCommand,
  type UnoMode,
  type UnoPlayerView,
} from "@/cartridges/uno";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

export interface UnoCanvasProps {
  mode: "lobby" | "match";
  matchId?: string | null;
  lobbyMode?: UnoMode;
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: UnoPlayerView | null;
  phaseDeadlineMs?: number | null;
  soundEnabled?: boolean;
  onCardClick: (card: UnoCard, isJumpIn: boolean) => void;
  onDispatchCommand: (cmd: UnoCommand) => void;
  onAnimQueueBusyChange?: (busy: boolean) => void;
  onDockHeightChange?: (dockH: number) => void;
}

export function UnoCanvas({
  mode,
  matchId = null,
  lobbyMode = "classic",
  lobbySeats,
  viewerSeatNo,
  playerView,
  phaseDeadlineMs = null,
  soundEnabled = true,
  onCardClick,
  onDispatchCommand,
  onAnimQueueBusyChange,
  onDockHeightChange,
}: UnoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const fxRef = useRef<UnoFxEngine>(new UnoFxEngine());
  const lastAnimIdRef = useRef<number>(0);
  const lastMatchIdRef = useRef<string | null>(null);
  const lastRoundNoRef = useRef<number>(0);
  const seenMatchMountRef = useRef<boolean>(false);
  const orbitPhaseRef = useRef<number>(0);
  const lastFrameMsRef = useRef<number>(0);
  const lastBusyRef = useRef<boolean>(false);
  const lastDockHRef = useRef<number>(0);
  const handCardPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const sortHandEnabledRef = useRef<boolean>(true);
  const handScrollRef = useRef<number>(0);
  const maxHandScrollRef = useRef<number>(0);
  const dockBoundsRef = useRef<{ y: number; h: number }>({ y: 420, h: 170 });
  const handDragRef = useRef<{
    pointerId: number;
    startX: number;
    startScroll: number;
    moved: boolean;
  } | null>(null);
  const handCacheRef = useRef<{
    hand: readonly UnoCard[];
    sort: boolean;
    playableIds: readonly string[];
    jumpInIds: readonly string[];
    sorted: UnoCard[];
    playableSet: Set<string>;
    jumpInSet: Set<string>;
  } | null>(null);
  const anchorsRef = useRef<UnoTableAnchors>({
    width: 900,
    height: 600,
    center: { x: 450, y: 280 },
    drawPile: { x: 320, y: 210, w: 88, h: 136 },
    discardPile: { x: 492, y: 210, w: 88, h: 136 },
    seatPositions: new Map(),
    orderedSeatNos: [],
  });

  const stateRef = useRef({
    mode,
    lobbyMode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    phaseDeadlineMs,
    soundEnabled,
    onCardClick,
    onDispatchCommand,
    onAnimQueueBusyChange,
    onDockHeightChange,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      lobbyMode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      phaseDeadlineMs,
      soundEnabled,
      onCardClick,
      onDispatchCommand,
      onAnimQueueBusyChange,
      onDockHeightChange,
    };

    if (mode !== "match" || !playerView) {
      seenMatchMountRef.current = false;
      lastAnimIdRef.current = 0;
      lastMatchIdRef.current = null;
      lastRoundNoRef.current = 0;
      handScrollRef.current = 0;
      fxRef.current.clear();
      if (lastBusyRef.current) {
        lastBusyRef.current = false;
        onAnimQueueBusyChange?.(false);
      }
      return;
    }

    const anims =
      playerView.recentAnims && playerView.recentAnims.length > 0
        ? playerView.recentAnims
        : playerView.lastAnim
          ? [playerView.lastAnim]
          : [];
    const latestId = anims.length > 0 ? anims[anims.length - 1].id : 0;

    // Detect brand-new match started directly from match_over (mode stays "match"!)
    const matchChanged =
      seenMatchMountRef.current &&
      matchId !== null &&
      lastMatchIdRef.current !== null &&
      matchId !== lastMatchIdRef.current;

    // Detect new round inside the same multi-round match
    const roundChanged =
      seenMatchMountRef.current &&
      lastRoundNoRef.current > 0 &&
      playerView.roundNo !== lastRoundNoRef.current;

    lastMatchIdRef.current = matchId;
    lastRoundNoRef.current = playerView.roundNo;

    if (!seenMatchMountRef.current) {
      seenMatchMountRef.current = true;
      if (anims.length > 0) {
        // If joining/reloading mid-game, don't replay stale history; on fresh match start, play the opening turns smoothly!
        if (playerView.turnNo > 6) {
          lastAnimIdRef.current = latestId;
        } else {
          const opening = anims.slice(-3);
          lastAnimIdRef.current = latestId;
          fxRef.current.enqueueAnims(opening);
          if (!lastBusyRef.current) {
            lastBusyRef.current = true;
            onAnimQueueBusyChange?.(true);
          }
        }
      }
      return;
    }

    // Resync sequence cleanly if a new match began OR if animSeq ever reset below lastAnimIdRef
    if (matchChanged || (latestId > 0 && latestId < lastAnimIdRef.current)) {
      lastAnimIdRef.current = 0;
      fxRef.current.clear();
      if (lastBusyRef.current) {
        lastBusyRef.current = false;
        onAnimQueueBusyChange?.(false);
      }
    } else if (roundChanged) {
      // Clear leftover visual cards / discard-hold from previous round before playing the new round's anims
      fxRef.current.clear();
      if (lastBusyRef.current) {
        lastBusyRef.current = false;
        onAnimQueueBusyChange?.(false);
      }
    }

    const newAnims = anims.filter((a) => a.id > lastAnimIdRef.current);
    if (newAnims.length > 0) {
      lastAnimIdRef.current = newAnims[newAnims.length - 1].id;
      const animsWithPos = newAnims.map((a) => {
        if (a.card) {
          const pos = handCardPosRef.current.get(a.card.id);
          if (pos) {
            return { ...a, cardFromX: pos.x, cardFromY: pos.y };
          }
        }
        return a;
      });
      fxRef.current.enqueueAnims(animsWithPos);
      if (!lastBusyRef.current) {
        lastBusyRef.current = true;
        onAnimQueueBusyChange?.(true);
      }
    }
  }, [
    mode,
    matchId,
    lobbyMode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    phaseDeadlineMs,
    soundEnabled,
    onCardClick,
    onDispatchCommand,
    onAnimQueueBusyChange,
    onDockHeightChange,
  ]);

  // Keyboard shortcuts during match: D = draw card, U = call UNO!, S = toggle sort, ArrowLeft/Right = scroll hand
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const s = stateRef.current;
      if (s.mode !== "match" || !s.playerView) return;
      const pv = s.playerView;
      const isMyTurn = s.viewerSeatNo !== null && pv.activeSeatNo === s.viewerSeatNo;

      if (e.key === "d" || e.key === "D") {
        if (isMyTurn && pv.phase === "playing") {
          e.preventDefault();
          fireUnoCanvasTap("draw", canvasRef.current, anchorsRef.current.drawPile.x, anchorsRef.current.drawPile.y);
          s.onDispatchCommand({ type: "DRAW_CARD" });
        }
      } else if (e.key === "u" || e.key === "U") {
        if (pv.canCallUno) {
          e.preventDefault();
          s.onDispatchCommand({ type: "CALL_UNO" });
        }
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        sortHandEnabledRef.current = !sortHandEnabledRef.current;
      } else if (e.key === "ArrowLeft" && maxHandScrollRef.current > 0) {
        e.preventDefault();
        handScrollRef.current = Math.max(0, handScrollRef.current - 96);
      } else if (e.key === "ArrowRight" && maxHandScrollRef.current > 0) {
        e.preventDefault();
        handScrollRef.current = Math.min(
          maxHandScrollRef.current,
          handScrollRef.current + 96
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let alive = true;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const w = Math.max(300, parent.clientWidth);
      const h = Math.max(220, parent.clientHeight);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.floor(w * dpr);
      const targetH = Math.floor(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    const drawLobby = (width: number, height: number, now: number) => {
      const fonts = getCanvasFontFamilies();
      const isFlipLobby = stateRef.current.lobbyMode === "flip";
      const isShortLandscape = height <= 460 && width > height;
      // Deep UNO Crimson (Classic) or Neon Obsidian-Purple (UNO Flip!) Starburst Background
      const cx = width * 0.5;
      const cy = isShortLandscape ? height * 0.25 : height * 0.34;
      const maxR = Math.hypot(width, height) * 0.8;
      const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, maxR);
      if (isFlipLobby) {
        bg.addColorStop(0, "#5B167F");
        bg.addColorStop(0.55, "#230B3D");
        bg.addColorStop(1, "#0B0614");
      } else {
        bg.addColorStop(0, "#7C1208");
        bg.addColorStop(0.55, "#3B0A08");
        bg.addColorStop(1, "#12070B");
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle radiating comic rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = isFlipLobby
        ? "rgba(58, 228, 242, 0.05)"
        : "rgba(236, 212, 7, 0.045)";
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2 + now * 0.00008;
        const a1 = a0 + Math.PI / 32;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, maxR, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Decorative floating showcase fan (compact in short mobile landscape so lobby overlay stays clean)
      const cardW = isShortLandscape
        ? 44
        : Math.max(58, Math.min(96, Math.round(width * 0.088)));
      const cardH = Math.round(cardW * 1.54);
      const fanY = isShortLandscape
        ? Math.max(66, height * 0.22)
        : Math.max(cardH * 0.72 + 54, height * 0.25);
      const showcase: Array<{
        color: any;
        value: any;
        side?: "light" | "dark";
        ang: number;
        dx: number;
        dy: number;
      }> = isFlipLobby
        ? [
            { color: "red", value: "flip", side: "light", ang: -0.32, dx: -cardW * 1.55, dy: 22 },
            { color: "pink", value: "draw5", side: "dark", ang: -0.16, dx: -cardW * 0.8, dy: 6 },
            { color: "wild", value: "wild_draw_color", side: "dark", ang: 0, dx: 0, dy: -4 },
            { color: "teal", value: "skip_everyone", side: "dark", ang: 0.16, dx: cardW * 0.8, dy: 6 },
            { color: "orange", value: "7", side: "dark", ang: 0.32, dx: cardW * 1.55, dy: 22 },
          ]
        : [
            { color: "red", value: "7", side: "light", ang: -0.32, dx: -cardW * 1.55, dy: 22 },
            { color: "blue", value: "0", side: "light", ang: -0.16, dx: -cardW * 0.8, dy: 6 },
            { color: "wild", value: "wild_draw4", side: "light", ang: 0, dx: 0, dy: -4 },
            { color: "green", value: "reverse", side: "light", ang: 0.16, dx: cardW * 0.8, dy: 6 },
            { color: "yellow", value: "draw2", side: "light", ang: 0.32, dx: cardW * 1.55, dy: 22 },
          ];
      showcase.forEach((item, idx) => {
        const bob = Math.sin(now * 0.0018 + idx * 0.8) * 3.5;
        ctx.save();
        ctx.translate(cx + item.dx, fanY + item.dy + bob);
        ctx.rotate(item.ang);
        drawUnoCard2D(
          ctx,
          -cardW / 2,
          -cardH / 2,
          cardW,
          cardH,
          { color: item.color, value: item.value },
          { side: item.side }
        );
        ctx.restore();
      });

      // Bold Title Banner at top
      const titleText = isFlipLobby ? "UNO FLIP! • 2 MẶT" : "UNO • LUẬT 7–0";
      const titleSize = isShortLandscape
        ? 20
        : Math.max(24, Math.min(44, Math.round(width * 0.052)));
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `italic 900 ${titleSize}px "Arial Black", ${fonts.sans}`;
      ctx.lineJoin = "round";
      const ty = isShortLandscape ? 22 : Math.max(36, height * 0.075);
      ctx.strokeStyle = "#14141A";
      ctx.lineWidth = 8;
      ctx.strokeText(titleText, cx - 3, ty + 4);
      ctx.fillStyle = "#14141A";
      ctx.fillText(titleText, cx - 3, ty + 4);
      ctx.strokeText(titleText, cx, ty);
      ctx.fillStyle = isFlipLobby ? "#3AE4F2" : "#F8E334";
      ctx.fillText(titleText, cx, ty);

      const sub = isFlipLobby
        ? "112 Lá 2 Mặt Sáng/Tối • +1 / +5 • Cấm Tất Cả • Lật Bàn & Lá 7 Đổi Bài"
        : "108 Lá Chuẩn Mattel • Lá 0 Xoay Bàn • Lá 7 Đổi Bài Bất Kỳ";
      ctx.font = `800 ${Math.max(10, Math.min(12.5, Math.round(width * 0.015)))}px ${fonts.sans}`;
      const sw = Math.min(width - 28, ctx.measureText(sub).width + 26);
      const sy = ty + titleSize * 0.65 + 6;
      drawRoundedRect(ctx, cx - sw / 2, sy - 11, sw, 22, 999);
      ctx.fillStyle = "#14141A";
      ctx.fill();
      ctx.strokeStyle = isFlipLobby ? "#E2298B" : "#ECD407";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#FFF8DC";
      ctx.fillText(sub, cx, sy + 0.5, sw - 16);
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      if (!alive) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const fonts = getCanvasFontFamilies();
      const {
        mode: curMode,
        viewerSeatNo: curViewer,
        playerView: pv,
      } = stateRef.current;

      ctx.save();
      try {
      ctx.scale(dpr, dpr);

      const shake = fxRef.current.getShakeOffset(now);
      if (shake.dx !== 0 || shake.dy !== 0) {
        ctx.translate(shake.dx, shake.dy);
      }

      const newHitRegions: HitRegion[] = [];

      if (curMode === "lobby" || !pv) {
        drawLobby(width, height, now);
      } else {
        // =====================================================================
        // MATCH TABLETOP: VIBRANT ARCADE-COMIC FELT + LIGHT/DARK FLIP THEME
        // =====================================================================
        const isFlipMode = pv.mode === "flip";
        const activeSide = pv.activeSide ?? "light";
        const isDarkSide = isFlipMode && activeSide === "dark";
        const backVariant: UnoCardBackVariant = !isFlipMode
          ? "classic"
          : isDarkSide
            ? "flip_dark"
            : "flip_light";
        fxRef.current.setBackVariant(backVariant);
        const flipScaleX = fxRef.current.getFlipCardScaleX(now);

        const activeColorEntry =
          UNO_COLOR_HEX[pv.activeColor] ?? UNO_COLOR_HEX.yellow;
        const activeHex = activeColorEntry.main;
        const activeLight = activeColorEntry.light;

        // Deep charcoal felt (Light Side) or neon obsidian-indigo (Dark Side!)
        ctx.fillStyle = isDarkSide ? "#090614" : "#12101A";
        ctx.fillRect(0, 0, width, height);

        // Compute ordered seats starting from viewer (at bottom) clockwise around the table
        const seatPositions = new Map<number, { x: number; y: number }>();
        const orderedSeatNos = pv.seats.map((s) => s.seatNo);
        const viewerIdx =
          curViewer !== null
            ? pv.seats.findIndex((s) => s.seatNo === curViewer)
            : -1;
        const opponents =
          viewerIdx >= 0
            ? [
                ...pv.seats.slice(viewerIdx + 1),
                ...pv.seats.slice(0, viewerIdx),
              ]
            : pv.seats;

        const layout = computeUnoTableLayout(width, height, opponents.length);
        const {
          isCompact,
          isLandscape,
          oppRects,
          dockY,
          dockH,
          dockHeaderH,
          centerX,
          centerY,
          matRx,
          matRy,
          pileW,
          pileH,
          drawPile,
          discardPile,
          medR,
          showBanner,
          bannerY,
        } = layout;
        dockBoundsRef.current = { y: dockY, h: dockH };
        if (lastDockHRef.current !== dockH) {
          lastDockHRef.current = dockH;
          stateRef.current.onDockHeightChange?.(dockH);
        }

        // Tabletop oval mat (flat cel-shaded 2-tone + crisp ink border)
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, matRx, matRy, 0, 0, Math.PI * 2);
        ctx.fillStyle = isDarkSide ? "#160D2A" : "#1E1929";
        ctx.fill();
        ctx.strokeStyle = activeHex;
        ctx.lineWidth = isDarkSide ? 4.5 : 4;
        ctx.stroke();

        // Inner dashed orbital direction ring with moving chevrons!
        ctx.beginPath();
        ctx.ellipse(
          centerX,
          centerY,
          Math.max(20, matRx - 14),
          Math.max(16, matRy - 12),
          0,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated directional chevrons orbiting smoothly in pv.direction
        const frameDt =
          lastFrameMsRef.current > 0
            ? Math.min(60, Math.max(0, now - lastFrameMsRef.current))
            : 16;
        lastFrameMsRef.current = now;
        const chevronCount = 6;
        const orbitMult = fxRef.current.getOrbitSpeedMultiplier(now);
        orbitPhaseRef.current += frameDt * 0.00038 * pv.direction * orbitMult;
        const orbRx = Math.max(20, matRx - 14);
        const orbRy = Math.max(16, matRy - 12);
        for (let i = 0; i < chevronCount; i++) {
          const ang = (i / chevronCount) * Math.PI * 2 + orbitPhaseRef.current;
          const ox = centerX + Math.cos(ang) * orbRx;
          const oy = centerY + Math.sin(ang) * orbRy;
          const tx = -Math.sin(ang) * orbRx * pv.direction;
          const ty = Math.cos(ang) * orbRy * pv.direction;
          const rot = Math.atan2(ty, tx);
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(rot);
          ctx.fillStyle = activeLight;
          ctx.strokeStyle = "#14141A";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(-5, -5.5);
          ctx.lineTo(-2, 0);
          ctx.lineTo(-5, 5.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        if (curViewer !== null) {
          seatPositions.set(curViewer, { x: centerX, y: dockY + dockH * 0.55 });
        }

        // =====================================================================
        // 1. OPPONENT SEATS STRIP ACROSS TOP (1-2 responsive rows for 2-10 players)
        // =====================================================================
        const isMySwapPick =
          pv.phase === "awaiting_swap_target" &&
          pv.pendingSwapActorSeatNo === curViewer;

        opponents.forEach((seat, idx) => {
          const r = oppRects[idx];
          if (!r) return;
          const { x: sx, y: sy, w: oppW, h: oppH } = r;
          const scx = sx + oppW / 2;
          const scy = sy + oppH / 2;
          seatPositions.set(seat.seatNo, { x: scx, y: scy });

          const hitId = `uno-seat-${seat.seatNo}`;
          const hov = hoveredIdRef.current === hitId;
          const canPickSwap = isMySwapPick && seat.seatNo !== curViewer;

          if (canPickSwap) {
            newHitRegions.push({
              id: hitId,
              shape: "rect",
              x: sx,
              y: sy,
              width: oppW,
              height: oppH,
              cursor: "pointer",
              data: { type: "swap_target", seatNo: seat.seatNo },
            });
          }

          drawRoundedRect(ctx, sx + 2, sy + 3, oppW, oppH, 10);
          ctx.fillStyle = "#09080F";
          ctx.fill();

          const seatPulseColor = fxRef.current.getSeatHighlightColor(
            seat.seatNo,
            now
          );
          drawRoundedRect(ctx, sx, sy, oppW, oppH, 10);
          ctx.fillStyle = canPickSwap
            ? hov
              ? "#1E3A5F"
              : "#172642"
            : seat.isActive
              ? "#2A1F18"
              : "#1A1826";
          ctx.fill();
          ctx.strokeStyle = seatPulseColor
            ? seatPulseColor
            : canPickSwap
              ? "#38BDF8"
              : seat.isActive
                ? "#F8E334"
                : "#38344E";
          ctx.lineWidth = seatPulseColor || seat.isActive || canPickSwap ? 2.8 : 1.6;
          ctx.stroke();

          // Name & card count badge
          const tightSeat = oppH < 52;
          const cntW = tightSeat ? 28 : 34;
          const cntH = tightSeat ? 16 : 18;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = seat.isActive ? "#F8E334" : "#FFF8DC";
          ctx.font = `900 ${tightSeat ? 10 : isCompact ? 10.5 : 12}px ${fonts.sans}`;
          ctx.fillText(
            `${seat.isActive ? "▶ " : ""}${seat.displayName}`,
            sx + 7,
            sy + (tightSeat ? 13 : 17),
            Math.max(24, oppW - cntW - 16)
          );

          drawRoundedRect(ctx, sx + oppW - cntW - 5, sy + (tightSeat ? 5 : 8), cntW, cntH, 6);
          ctx.fillStyle = seat.handCount === 1 ? "#D72600" : "#2D2942";
          ctx.fill();
          ctx.strokeStyle = "#14141A";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `900 ${tightSeat ? 10 : 10.5}px ${fonts.mono}`;
          ctx.fillText(
            `${seat.handCount}`,
            sx + oppW - cntW / 2 - 5,
            sy + (tightSeat ? 13.5 : 17.5)
          );

          // Mini fanned card backs when height permits
          if (!tightSeat) {
            const showN = Math.min(7, seat.handCount);
            const miniW = isCompact ? 15 : 22;
            const miniH = Math.round(miniW * 1.48);
            const stepX =
              showN > 1
                ? Math.min(miniW * 0.62, (oppW - 22 - miniW) / (showN - 1))
                : 0;
            const fanW = miniW + Math.max(0, showN - 1) * stepX;
            const fanX = sx + (oppW - fanW) / 2;
            const fanY = sy + oppH - miniH - (isCompact ? 4 : 8);
            for (let k = 0; k < showN; k++) {
              drawUnoCardBack2D(
                ctx,
                fanX + k * stepX,
                fanY,
                miniW,
                miniH,
                backVariant
              );
            }
          }

          // UNO! badge / Swap prompt pill / score
          if (canPickSwap) {
            const tagW = oppW - 10;
            const tagH = tightSeat ? 14 : 18;
            const tagY = sy + oppH - tagH - 3;
            drawRoundedRect(ctx, sx + 5, tagY, tagW, tagH, 5);
            ctx.fillStyle = hov ? "#F8E334" : "#38BDF8";
            ctx.fill();
            ctx.strokeStyle = "#14141A";
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "#14141A";
            ctx.font = `900 ${tightSeat ? 8.5 : 10}px ${fonts.sans}`;
            ctx.fillText("⇄ CHỌN ĐỔI", scx, tagY + tagH / 2 + 0.5, tagW - 6);
          } else if (seat.saidUno && seat.handCount === 1) {
            const bw = tightSeat ? 42 : 52;
            const bh = tightSeat ? 14 : 18;
            const by = sy + oppH - bh - 3;
            drawRoundedRect(ctx, scx - bw / 2, by, bw, bh, 5);
            ctx.fillStyle = "#F8E334";
            ctx.fill();
            ctx.strokeStyle = "#14141A";
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "#D72600";
            ctx.font = `italic 900 ${tightSeat ? 9 : 10.5}px ${fonts.sans}`;
            ctx.fillText("UNO!", scx, by + bh / 2 + 0.5);
          } else if (pv.config.targetScore > 0) {
            ctx.textAlign = "right";
            ctx.fillStyle = "#A5A1C2";
            ctx.font = `800 ${tightSeat ? 9 : 9.5}px ${fonts.mono}`;
            ctx.fillText(`${seat.score}đ`, sx + oppW - 7, sy + oppH - 7);
          }
        });

        // =====================================================================
        // 2. CENTER ARENA: DRAW PILE + ACTIVE COLOR MEDALLION + DISCARD PILE
        // =====================================================================
        const drawX = drawPile.x;
        const drawY = drawPile.y;
        const discardX = discardPile.x;
        const discardY = discardPile.y;

        anchorsRef.current = {
          width,
          height,
          center: { x: centerX, y: centerY },
          drawPile,
          discardPile,
          seatPositions,
          orderedSeatNos,
        };

        fxRef.current.stepQueue(
          now,
          anchorsRef.current,
          canvasRef.current,
          stateRef.current.soundEnabled
        );
        const queueBusy = fxRef.current.isQueueBusy(now);
        if (queueBusy !== lastBusyRef.current) {
          lastBusyRef.current = queueBusy;
          stateRef.current.onAnimQueueBusyChange?.(queueBusy);
        }

        const eventSummary =
          fxRef.current.getActiveBannerLabel(now) ||
          pv.lastAnim?.labelVi ||
          `Ván ${pv.roundNo} • Chiều ${pv.direction === 1 ? "Thuận ↻" : "Ngược ↺"}`;
        if (showBanner && eventSummary) {
          const modeTag = isFlipMode
            ? isDarkSide
              ? "🌙 MẶT TỐI • "
              : "☀️ MẶT SÁNG • "
            : pv.config.sevenZeroRule
              ? "7–0 • "
              : "";
          const bannerStr = `${modeTag}${eventSummary}`;
          ctx.save();
          ctx.font = `800 ${isCompact ? 10 : 12}px ${fonts.sans}`;
          const maxBannerW = Math.min(width - 24, isCompact ? 356 : 560);
          const measured = ctx.measureText(bannerStr).width;
          const bw = Math.min(maxBannerW, measured + 26);
          const bh = isCompact ? 20 : 25;
          drawRoundedRect(ctx, centerX - bw / 2 + 2, bannerY - bh / 2 + 2, bw, bh, 999);
          ctx.fillStyle = "#09080F";
          ctx.fill();
          drawRoundedRect(ctx, centerX - bw / 2, bannerY - bh / 2, bw, bh, 999);
          ctx.fillStyle = isDarkSide ? "#23123D" : "#1D192B";
          ctx.fill();
          ctx.strokeStyle = isDarkSide
            ? "#3AE4F2"
            : isFlipMode || pv.config.sevenZeroRule
              ? "#ECD407"
              : "#443D61";
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = isDarkSide ? "#E8FAFF" : "#FFF8DC";
          ctx.fillText(bannerStr, centerX, bannerY + 0.5, bw - 18);
          ctx.restore();
        }

        const isMyTurn = curViewer !== null && pv.activeSeatNo === curViewer;
        const canDrawFromPile = isMyTurn && pv.phase === "playing";
        const mustDrawHint = canDrawFromPile && pv.playableCardIds.length === 0;
        const drawHitId = "uno-draw-pile";
        const drawHov = hoveredIdRef.current === drawHitId;

        if (canDrawFromPile) {
          newHitRegions.push({
            id: drawHitId,
            shape: "rect",
            x: drawX - 6,
            y: drawY - 6,
            width: pileW + 12,
            height: pileH + 12,
            cursor: "pointer",
            data: { type: "draw_card" },
          });
        }

        for (let layer = 3; layer >= 1; layer--) {
          drawRoundedRect(
            ctx,
            drawX - layer * 2,
            drawY + layer * 2.5,
            pileW,
            pileH,
            Math.max(6, pileW * 0.095)
          );
          ctx.fillStyle = layer === 3 ? "#09080F" : "#D4D4DD";
          ctx.fill();
          ctx.strokeStyle = "#14141A";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        if (canDrawFromPile) {
          ctx.save();
          if (mustDrawHint) {
            ctx.globalAlpha = 0.65 + Math.sin(now * 0.005) * 0.35;
          }
          drawRoundedRect(
            ctx,
            drawX - 4,
            drawY - 4,
            pileW + 8,
            pileH + 8,
            Math.max(8, pileW * 0.11)
          );
          ctx.strokeStyle = pv.pendingDrawCount > 0
            ? "#FF453A"
            : drawHov || mustDrawHint
              ? "#F8E334"
              : "#38BDF8";
          ctx.lineWidth = drawHov || mustDrawHint ? 4 : 3;
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        const drawShiftX = canDrawFromPile && drawHov ? -1 : 0;
        const drawShiftY = canDrawFromPile && drawHov ? -2 : 0;
        ctx.translate(drawX + drawShiftX + pileW / 2, drawY + drawShiftY + pileH / 2);
        ctx.scale(flipScaleX, 1);
        drawUnoCardBack2D(ctx, -pileW / 2, -pileH / 2, pileW, pileH, backVariant);
        ctx.restore();

        // Draw pile count pill below
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const drawLabel =
          canDrawFromPile && pv.pendingDrawCount > 0
            ? `RÚT +${pv.pendingDrawCount}`
            : canDrawFromPile
              ? `RÚT (${pv.drawPileCount})`
              : `BỘ RÚT (${pv.drawPileCount})`;
        ctx.font = `900 ${isCompact ? 9.5 : 11}px ${fonts.sans}`;
        const dlW = ctx.measureText(drawLabel).width + 14;
        const labelH = isLandscape ? 16 : 20;
        const labelY = drawY + pileH + (isLandscape ? 4 : 7);
        drawRoundedRect(ctx, drawX + pileW / 2 - dlW / 2, labelY, dlW, labelH, 6);
        ctx.fillStyle =
          canDrawFromPile && pv.pendingDrawCount > 0
            ? "#D72600"
            : canDrawFromPile
              ? "#0956BF"
              : "#1A1826";
        ctx.fill();
        ctx.strokeStyle = "#14141A";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(drawLabel, drawX + pileW / 2, labelY + labelH / 2 + 0.5);

        // Center Active Color Medallion + Direction + Pending Stack Badge
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX + 3, centerY + 4, medR, 0, Math.PI * 2);
        ctx.fillStyle = "#14141A";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(centerX, centerY, medR, 0, Math.PI * 2);
        ctx.fillStyle = activeHex;
        ctx.fill();
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = isLandscape ? 2.4 : 3;
        ctx.stroke();
        ctx.fillStyle = pv.activeColor === "yellow" ? "#14141A" : "#FFFFFF";
        ctx.font = `900 ${isLandscape ? 14 : isCompact ? 16 : 20}px ${fonts.sans}`;
        ctx.fillText(pv.direction === 1 ? "↻" : "↺", centerX, centerY + 1);

        ctx.font = `900 ${isLandscape ? 8.5 : isCompact ? 9.5 : 10.5}px ${fonts.sans}`;
        ctx.fillStyle = activeLight;
        ctx.fillText(
          UNO_COLOR_LABEL_VI[pv.activeColor].toUpperCase(),
          centerX,
          centerY + medR + (isLandscape ? 10 : 13)
        );

        if (pv.pendingDrawCount > 0) {
          const bw = 52;
          const bh = isLandscape ? 18 : 22;
          const py = centerY - medR - bh - 4;
          drawRoundedRect(ctx, centerX - bw / 2, py, bw, bh, 7);
          ctx.fillStyle = "#D72600";
          ctx.fill();
          ctx.strokeStyle = "#F8E334";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#F8E334";
          ctx.font = `900 ${isLandscape ? 11 : 12}px ${fonts.mono}`;
          ctx.fillText(`+${pv.pendingDrawCount}`, centerX, py + bh / 2 + 0.5);
        }
        ctx.restore();

        // Discard Pile top card (holds previous card until flying card touches down!)
        const visibleDiscard = fxRef.current.getVisualTopDiscard(now, pv.topDiscard);
        if (visibleDiscard) {
          ctx.save();
          ctx.translate(discardX + pileW / 2, discardY + pileH / 2);
          ctx.rotate(0.04);
          ctx.scale(flipScaleX, 1);
          drawRoundedRect(
            ctx,
            -pileW / 2 + 4,
            -pileH / 2 + 5,
            pileW,
            pileH,
            Math.max(6, pileW * 0.095)
          );
          ctx.fillStyle = "#09080F";
          ctx.fill();
          drawUnoCard2D(ctx, -pileW / 2, -pileH / 2, pileW, pileH, visibleDiscard, {
            side: activeSide,
          });
          ctx.restore();
        }
        ctx.textAlign = "center";
        ctx.font = `900 ${isCompact ? 9.5 : 11}px ${fonts.sans}`;
        ctx.fillStyle = "#A5A1C2";
        ctx.fillText(
          `CHỒNG BỎ (${pv.discardCount})`,
          discardX + pileW / 2,
          labelY + labelH / 2 + 0.5
        );

        // =====================================================================
        // 3. BOTTOM PLAYER HAND DOCK (Memoized sort + scrollable + hover-on-top!)
        // =====================================================================
        drawRoundedRect(ctx, 6, dockY, width - 12, dockH - 4, isLandscape ? 12 : 16);
        ctx.fillStyle = "#181524";
        ctx.fill();
        ctx.strokeStyle = isMyTurn ? "#F8E334" : "#332E4A";
        ctx.lineWidth = isMyTurn ? 2.6 : 1.8;
        ctx.stroke();

        // Turn Countdown Pill & Sort Button inside dock header
        const headerCy = dockY + dockHeaderH / 2 + 2;
        const mySeat = pv.seats.find((s) => s.seatNo === curViewer);
        const btnH = isLandscape ? 18 : 22;
        const btnY = dockY + (isLandscape ? 3 : 5);
        let rightOccupied = 16;

        if (pv.myHand.length >= 2) {
          const sbW = isCompact ? 68 : 76;
          const sbX = width - rightOccupied - sbW;
          rightOccupied += sbW + 6;
          const sbId = "uno-sort-hand";
          const sbHov = hoveredIdRef.current === sbId;
          newHitRegions.push({
            id: sbId,
            shape: "rect",
            x: sbX,
            y: btnY,
            width: sbW,
            height: btnH,
            cursor: "pointer",
            data: { type: "sort_hand" },
          });
          drawRoundedRect(ctx, sbX + 1.5, btnY + 1.5, sbW, btnH, 6);
          ctx.fillStyle = "#09080F";
          ctx.fill();
          drawRoundedRect(ctx, sbX, btnY, sbW, btnH, 6);
          ctx.fillStyle = sbHov ? "#352F52" : "#25213B";
          ctx.fill();
          ctx.strokeStyle = "#ECD407";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#F8E334";
          ctx.font = `900 ${isLandscape ? 9 : 10}px ${fonts.sans}`;
          ctx.fillText(
            sortHandEnabledRef.current ? "Xếp màu ✓" : "Xếp màu",
            sbX + sbW / 2,
            btnY + btnH / 2 + 0.5
          );
        }

        const curDeadlineMs = stateRef.current.phaseDeadlineMs;
        if (
          curDeadlineMs &&
          pv.phase !== "round_over" &&
          pv.phase !== "match_over"
        ) {
          const remSec = Math.max(
            0,
            Math.ceil((curDeadlineMs - Date.now()) / 1000)
          );
          const isUrgent = remSec <= 8;
          const tw = isCompact ? 34 : 40;
          const tx = width - rightOccupied - tw;
          rightOccupied += tw + 6;
          drawRoundedRect(ctx, tx, btnY, tw, btnH, 6);
          ctx.fillStyle = isUrgent ? "#991B1B" : "#231F36";
          ctx.fill();
          ctx.strokeStyle = isUrgent ? "#FCA5A5" : "#4A436B";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = isUrgent ? "#FEE2E2" : "#FDE68A";
          ctx.font = `900 ${isLandscape ? 9.5 : 10.5}px ${fonts.mono}`;
          ctx.fillText(`${remSec}s`, tx + tw / 2, btnY + btnH / 2 + 0.5);
        }

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isMyTurn ? "#F8E334" : "#E2DEF5";
        ctx.font = `900 ${isLandscape ? 10.5 : isCompact ? 11 : 12.5}px ${fonts.sans}`;
        const statusStr = isCompact
          ? isMySwapPick
            ? "LÁ 7 • Chọn người đổi!"
            : isMyTurn && pv.phase === "drawn_card_decision"
              ? "Đánh lá vừa rút / Bỏ qua"
              : isMyTurn && pv.pendingDrawCount > 0
                ? `Phạt +${pv.pendingDrawCount}! Chồng / Rút`
                : isMyTurn
                  ? "LƯỢT BẠN"
                  : `Chờ ${pv.seats.find((s) => s.seatNo === pv.activeSeatNo)?.displayName ?? "..."}`
          : isMySwapPick
            ? "LÁ 7 — Bấm chọn 1 đối thủ phía trên để ĐỔI BÀI!"
            : isMyTurn && pv.phase === "drawn_card_decision"
              ? "Vừa rút trúng lá đánh được! Bấm lá sáng để đánh hoặc Bỏ qua."
              : isMyTurn && pv.pendingDrawCount > 0
                ? `Đang bị phạt +${pv.pendingDrawCount}! Chồng lá cộng hoặc bấm Rút +${pv.pendingDrawCount}.`
                : isMyTurn
                  ? "LƯỢT CỦA BẠN — Bấm lá sáng để đánh hoặc D để rút!"
                  : `Đang chờ lượt của ${pv.seats.find((s) => s.seatNo === pv.activeSeatNo)?.displayName ?? "..."}`;
        ctx.fillText(
          `${mySeat ? `${mySeat.displayName} (${pv.myHand.length})` : "Khán giả"} • ${statusStr}`,
          16,
          headerCy,
          Math.max(80, width - rightOccupied - 22)
        );

        // Memoize hand sorting + playable sets
        const sortEnabled = sortHandEnabledRef.current;
        let handMemo = handCacheRef.current;
        if (
          !handMemo ||
          handMemo.hand !== pv.myHand ||
          handMemo.sort !== sortEnabled ||
          handMemo.playableIds !== pv.playableCardIds ||
          handMemo.jumpInIds !== pv.jumpInCardIds
        ) {
          handMemo = {
            hand: pv.myHand,
            sort: sortEnabled,
            playableIds: pv.playableCardIds,
            jumpInIds: pv.jumpInCardIds,
            sorted: sortUnoHand(pv.myHand, sortEnabled),
            playableSet: new Set(pv.playableCardIds),
            jumpInSet: new Set(pv.jumpInCardIds),
          };
          handCacheRef.current = handMemo;
        }
        const { sorted: displayHand, playableSet, jumpInSet } = handMemo;

        const handLayout = computeUnoHandLayout({
          width,
          dockY,
          dockH,
          dockHeaderH,
          cardCount: displayHand.length,
          isLandscape,
          isCompact,
          scrollOffset: handScrollRef.current,
        });
        maxHandScrollRef.current = handLayout.maxScroll;
        handScrollRef.current = handLayout.scrollOffset;

        const { cardW, cardH, stepX, startX, baseY, clipX, clipW } = handLayout;
        const n = displayHand.length;

        const renderHandCard = (
          card: UnoCard,
          cx: number,
          cy: number,
          isPlayable: boolean,
          isJumpIn: boolean,
          hov: boolean
        ) => {
          ctx.save();
          if (flipScaleX < 0.995) {
            ctx.translate(cx + cardW / 2, cy + cardH / 2);
            ctx.scale(flipScaleX, 1);
            drawUnoCard2D(ctx, -cardW / 2, -cardH / 2, cardW, cardH, card, {
              side: activeSide,
              highlighted: (isPlayable && hov) || isJumpIn,
              activeGlowColor: isJumpIn
                ? "#38BDF8"
                : isDarkSide
                  ? "#3AE4F2"
                  : "#F8E334",
              dimmed:
                isMyTurn && !isPlayable && pv.phase !== "awaiting_swap_target",
            });
          } else {
            drawUnoCard2D(ctx, cx, cy, cardW, cardH, card, {
              side: activeSide,
              highlighted: (isPlayable && hov) || isJumpIn,
              activeGlowColor: isJumpIn
                ? "#38BDF8"
                : isDarkSide
                  ? "#3AE4F2"
                  : "#F8E334",
              dimmed:
                isMyTurn && !isPlayable && pv.phase !== "awaiting_swap_target",
            });
          }
          ctx.restore();

          if (isJumpIn) {
            drawRoundedRect(ctx, cx + 4, cy + cardH - 18, cardW - 8, 15, 5);
            ctx.fillStyle = "#0956BF";
            ctx.fill();
            ctx.strokeStyle = "#F8E334";
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "#F8E334";
            ctx.font = `900 8.5px ${fonts.sans}`;
            ctx.fillText("NHẢY CÓC!", cx + cardW / 2, cy + cardH - 10);
          }
        };

        let hoveredCardOverlay: {
          card: UnoCard;
          cx: number;
          cy: number;
          isPlayable: boolean;
          isJumpIn: boolean;
        } | null = null;

        ctx.save();
        ctx.beginPath();
        ctx.rect(clipX - 4, dockY - 22, clipW + 8, dockH + 24);
        ctx.clip();

        displayHand.forEach((card, idx) => {
          const cx = startX + idx * stepX;
          if (cx + cardW < clipX - 4 || cx > clipX + clipW + 4) return;
          const isPlayable = playableSet.has(card.id);
          const isJumpIn = jumpInSet.has(card.id);
          const canInteract = isPlayable || isJumpIn;
          const hitId = `uno-hand-${card.id}`;
          const hov = hoveredIdRef.current === hitId;
          const liftY =
            hov && canInteract
              ? isLandscape
                ? -10
                : -16
              : isPlayable
                ? isLandscape
                  ? -4
                  : -6
                : isJumpIn
                  ? -8
                  : 0;
          const cy = baseY + liftY;
          handCardPosRef.current.set(card.id, { x: cx + cardW / 2, y: cy + cardH / 2 });

          // Visible hitbox slice clamped to clip region so off-edge cards aren't clickable outside mask
          const hitW =
            idx === n - 1 ? cardW : Math.min(cardW, Math.max(20, stepX));
          const visLeft = Math.max(clipX, cx);
          const visRight = Math.min(clipX + clipW, cx + hitW);
          if (canInteract && visRight > visLeft) {
            newHitRegions.push({
              id: hitId,
              shape: "rect",
              x: visLeft,
              y: cy,
              width: visRight - visLeft,
              height: cardH + Math.abs(liftY),
              cursor: "pointer",
              data: { type: "hand_card", card, isJumpIn },
            });
          }

          if (hov && canInteract) {
            hoveredCardOverlay = { card, cx, cy, isPlayable, isJumpIn };
          } else {
            renderHandCard(card, cx, cy, isPlayable, isJumpIn, false);
          }
        });

        // Second pass: bring hovered card cleanly to front above its neighbors
        if (hoveredCardOverlay) {
          const hc = hoveredCardOverlay as {
            card: UnoCard;
            cx: number;
            cy: number;
            isPlayable: boolean;
            isJumpIn: boolean;
          };
          renderHandCard(hc.card, hc.cx, hc.cy, hc.isPlayable, hc.isJumpIn, true);
        }
        ctx.restore();

        // Scroll left/right arrows when holding a large hand
        if (handLayout.maxScroll > 0) {
          const arrowW = 24;
          const arrowH = Math.min(44, cardH * 0.65);
          const arrowY = baseY + (cardH - arrowH) / 2;
          const arrows = [
            {
              id: "uno-scroll-left",
              x: 8,
              label: "◀",
              enabled: handLayout.canScrollLeft,
              delta: -Math.max(72, Math.round(clipW * 0.5)),
            },
            {
              id: "uno-scroll-right",
              x: width - 8 - arrowW,
              label: "▶",
              enabled: handLayout.canScrollRight,
              delta: Math.max(72, Math.round(clipW * 0.5)),
            },
          ];
          for (const arr of arrows) {
            if (arr.enabled) {
              newHitRegions.push({
                id: arr.id,
                shape: "rect",
                x: arr.x,
                y: arrowY,
                width: arrowW,
                height: arrowH,
                cursor: "pointer",
                data: { type: "scroll_hand", delta: arr.delta },
              });
            }
            const aHov = hoveredIdRef.current === arr.id;
            drawRoundedRect(ctx, arr.x, arrowY, arrowW, arrowH, 7);
            ctx.fillStyle = arr.enabled
              ? aHov
                ? "#352F52"
                : "#25213B"
              : "#1A1728";
            ctx.fill();
            ctx.strokeStyle = arr.enabled ? "#ECD407" : "#2D2842";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = arr.enabled ? "#F8E334" : "#4A4468";
            ctx.font = `900 12px ${fonts.sans}`;
            ctx.fillText(arr.label, arr.x + arrowW / 2, arrowY + arrowH / 2);
          }
        }

        // Render flying cards & comic stamps
        fxRef.current.render(ctx, now, width);
      }

      hitRegionsRef.current = newHitRegions;
      } catch {
        // Guard against any transient render error so the 60fps animation loop never stalls
      } finally {
        ctx.restore();
        if (alive) {
          rafId = requestAnimationFrame(renderFrame);
        }
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const getPt = (e: { clientX: number; clientY: number; currentTarget: HTMLCanvasElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const executeHitAction = (pt: { x: number; y: number }) => {
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    if (!hit?.data) return;
    const d = hit.data as Record<string, any>;
    const s = stateRef.current;

    if (d.type === "hand_card") {
      fireUnoCanvasTap("card", canvasRef.current, pt.x, pt.y);
      s.onCardClick(d.card as UnoCard, Boolean(d.isJumpIn));
    } else if (d.type === "draw_card") {
      fireUnoCanvasTap("draw", canvasRef.current, pt.x, pt.y);
      s.onDispatchCommand({ type: "DRAW_CARD" });
    } else if (d.type === "swap_target") {
      fireUnoCanvasTap("swap_target", canvasRef.current, pt.x, pt.y);
      s.onDispatchCommand({
        type: "CHOOSE_SWAP_TARGET",
        targetSeatNo: Number(d.seatNo),
      });
    } else if (d.type === "sort_hand") {
      sortHandEnabledRef.current = !sortHandEnabledRef.current;
      handScrollRef.current = 0;
      fireUnoCanvasTap("sort", canvasRef.current, pt.x, pt.y);
    } else if (d.type === "scroll_hand") {
      const delta = Number(d.delta) || 0;
      handScrollRef.current = Math.max(
        0,
        Math.min(maxHandScrollRef.current, handScrollRef.current + delta)
      );
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPt(e);
    const drag = handDragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      const dx = pt.x - drag.startX;
      if (Math.abs(dx) > 10) {
        drag.moved = true;
      }
      if (drag.moved && maxHandScrollRef.current > 0) {
        handScrollRef.current = Math.max(
          0,
          Math.min(maxHandScrollRef.current, drag.startScroll - dx)
        );
        e.currentTarget.style.cursor = "grabbing";
        return;
      }
    }

    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    hoveredIdRef.current = hit?.id ?? null;
    e.currentTarget.style.cursor = hit?.cursor ?? "default";
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    const pt = getPt(e);
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    const dType = (hit?.data as Record<string, any> | undefined)?.type;

    if (
      pt.y >= dockBoundsRef.current.y &&
      maxHandScrollRef.current > 0 &&
      dType !== "sort_hand" &&
      dType !== "scroll_hand"
    ) {
      handDragRef.current = {
        pointerId: e.pointerId,
        startX: pt.x,
        startScroll: handScrollRef.current,
        moved: false,
      };
    } else {
      handDragRef.current = null;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    const pt = getPt(e);
    const drag = handDragRef.current;
    handDragRef.current = null;
    if (drag && drag.pointerId === e.pointerId && drag.moved) {
      return;
    }
    executeHitAction(pt);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (handDragRef.current?.pointerId === e.pointerId) {
      handDragRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (maxHandScrollRef.current <= 0) return;
    const pt = getPt(e);
    if (pt.y < dockBoundsRef.current.y) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta !== 0) {
      handScrollRef.current = Math.max(
        0,
        Math.min(maxHandScrollRef.current, handScrollRef.current + delta)
      );
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onWheel={handleWheel}
      onPointerLeave={() => {
        hoveredIdRef.current = null;
        handDragRef.current = null;
      }}
      className="absolute inset-0 w-full h-full block touch-none select-none"
    />
  );
}

