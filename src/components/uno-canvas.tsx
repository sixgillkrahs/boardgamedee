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
  soundEnabled?: boolean;
  onCardClick: (card: UnoCard, isJumpIn: boolean) => void;
  onDispatchCommand: (cmd: UnoCommand) => void;
  onAnimQueueBusyChange?: (busy: boolean) => void;
}

const COLOR_ORDER: Record<string, number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  pink: 4,
  teal: 5,
  orange: 6,
  purple: 7,
  wild: 8,
};

const VALUE_ORDER: Record<string, number> = {
  "0": 0,
  "1": 1,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  draw1: 10,
  skip: 11,
  skip_everyone: 12,
  reverse: 13,
  draw2: 14,
  draw5: 15,
  flip: 16,
  wild: 17,
  wild_draw2: 18,
  wild_draw4: 19,
  wild_draw_color: 20,
};

export function UnoCanvas({
  mode,
  matchId = null,
  lobbyMode = "classic",
  lobbySeats,
  viewerSeatNo,
  playerView,
  soundEnabled = true,
  onCardClick,
  onDispatchCommand,
  onAnimQueueBusyChange,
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
  const sortHandEnabledRef = useRef<boolean>(true);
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
    soundEnabled,
    onCardClick,
    onDispatchCommand,
    onAnimQueueBusyChange,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      lobbyMode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      soundEnabled,
      onCardClick,
      onDispatchCommand,
      onAnimQueueBusyChange,
    };

    if (mode !== "match" || !playerView) {
      seenMatchMountRef.current = false;
      lastAnimIdRef.current = 0;
      lastMatchIdRef.current = null;
      lastRoundNoRef.current = 0;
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
      fxRef.current.enqueueAnims(newAnims);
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
    soundEnabled,
    onCardClick,
    onDispatchCommand,
    onAnimQueueBusyChange,
  ]);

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
      const w = Math.max(320, parent.clientWidth);
      const h = Math.max(380, parent.clientHeight);
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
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
      // Deep UNO Crimson (Classic) or Neon Obsidian-Purple (UNO Flip!) Starburst Background
      const cx = width * 0.5;
      const cy = height * 0.34;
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

      // Decorative floating showcase fan in upper-middle area
      const cardW = Math.max(58, Math.min(96, Math.round(width * 0.088)));
      const cardH = Math.round(cardW * 1.54);
      const fanY = Math.max(cardH * 0.72 + 54, height * 0.25);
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
      const titleSize = Math.max(24, Math.min(44, Math.round(width * 0.052)));
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `italic 900 ${titleSize}px "Arial Black", ${fonts.sans}`;
      ctx.lineJoin = "round";
      const ty = Math.max(36, height * 0.075);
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
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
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

        const isCompact = width < 640 || height < 520;
        const dockH = isCompact
          ? Math.max(134, Math.min(166, Math.round(height * 0.27)))
          : Math.max(170, Math.min(212, Math.round(height * 0.29)));
        const oppTop = 8;
        const oppH = isCompact ? 62 : 84;
        const tableTop = oppTop + oppH + 8;
        const tableBot = height - dockH - 8;
        const tableH = Math.max(150, tableBot - tableTop);
        const centerX = width * 0.5;
        const centerY = tableTop + tableH * 0.5;

        // Tabletop oval mat (flat cel-shaded 2-tone + crisp ink border)
        const matRx = Math.min(width * 0.44, 420);
        const matRy = Math.min(tableH * 0.46, 175);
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
        ctx.ellipse(centerX, centerY, matRx - 14, matRy - 12, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated directional chevrons orbiting smoothly in pv.direction (gently boosted during Reverse / Rule 0)
        const frameDt =
          lastFrameMsRef.current > 0
            ? Math.min(60, Math.max(0, now - lastFrameMsRef.current))
            : 16;
        lastFrameMsRef.current = now;
        const chevronCount = 6;
        const orbitMult = fxRef.current.getOrbitSpeedMultiplier(now);
        orbitPhaseRef.current += frameDt * 0.00038 * pv.direction * orbitMult;
        for (let i = 0; i < chevronCount; i++) {
          const ang = (i / chevronCount) * Math.PI * 2 + orbitPhaseRef.current;
          const ox = centerX + Math.cos(ang) * (matRx - 14);
          const oy = centerY + Math.sin(ang) * (matRy - 12);
          const tx = -Math.sin(ang) * (matRx - 14) * pv.direction;
          const ty = Math.cos(ang) * (matRy - 12) * pv.direction;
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

        if (curViewer !== null) {
          seatPositions.set(curViewer, { x: centerX, y: height - dockH * 0.45 });
        }

        // =====================================================================
        // 1. OPPONENT SEATS STRIP ACROSS TOP (clickable when Rule 7 swap active!)
        // =====================================================================
        const isMySwapPick =
          pv.phase === "awaiting_swap_target" &&
          pv.pendingSwapActorSeatNo === curViewer;
        const oppGap = isCompact ? 6 : 10;
        const maxOppW = isCompact ? 136 : 184;
        const oppW = Math.max(
          86,
          Math.min(
            maxOppW,
            Math.floor((width - 20 - Math.max(0, opponents.length - 1) * oppGap) / Math.max(1, opponents.length))
          )
        );
        const totalOppW = opponents.length * oppW + Math.max(0, opponents.length - 1) * oppGap;
        const oppStartX = Math.round((width - totalOppW) / 2);

        opponents.forEach((seat, idx) => {
          const sx = oppStartX + idx * (oppW + oppGap);
          const sy = oppTop;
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

          // Hard cel shadow + comic seat card
          drawRoundedRect(ctx, sx + 3, sy + 4, oppW, oppH, 12);
          ctx.fillStyle = "#09080F";
          ctx.fill();

          const seatPulseColor = fxRef.current.getSeatHighlightColor(
            seat.seatNo,
            now
          );
          drawRoundedRect(ctx, sx, sy, oppW, oppH, 12);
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
          ctx.lineWidth = seatPulseColor || seat.isActive || canPickSwap ? 3 : 1.8;
          ctx.stroke();

          // Name & card count pill
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = seat.isActive ? "#F8E334" : "#FFF8DC";
          ctx.font = `900 ${isCompact ? 10.5 : 12}px ${fonts.sans}`;
          ctx.fillText(
            `${seat.isActive ? "▶ " : ""}${seat.displayName}`,
            sx + 9,
            sy + (isCompact ? 15 : 18),
            oppW - 52
          );

          // Card count badge
          const cntW = 36;
          const cntH = 18;
          drawRoundedRect(ctx, sx + oppW - cntW - 7, sy + 8, cntW, cntH, 6);
          ctx.fillStyle = seat.handCount === 1 ? "#D72600" : "#2D2942";
          ctx.fill();
          ctx.strokeStyle = "#14141A";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `900 10.5px ${fonts.mono}`;
          ctx.fillText(`${seat.handCount}`, sx + oppW - cntW / 2 - 7, sy + 17.5);

          // Mini fanned card backs (up to 7 shown)
          const showN = Math.min(7, seat.handCount);
          const miniW = isCompact ? 16 : 22;
          const miniH = Math.round(miniW * 1.48);
          const stepX = showN > 1 ? Math.min(miniW * 0.62, (oppW - 24 - miniW) / (showN - 1)) : 0;
          const fanW = miniW + Math.max(0, showN - 1) * stepX;
          const fanX = sx + (oppW - fanW) / 2;
          const fanY = sy + oppH - miniH - (isCompact ? 5 : 8);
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

          // UNO! badge or Swap prompt pill
          if (canPickSwap) {
            const tagW = oppW - 16;
            drawRoundedRect(ctx, sx + 8, sy + oppH - 22, tagW, 18, 6);
            ctx.fillStyle = hov ? "#F8E334" : "#38BDF8";
            ctx.fill();
            ctx.strokeStyle = "#14141A";
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "#14141A";
            ctx.font = `900 10px ${fonts.sans}`;
            ctx.fillText("⇄ CHỌN ĐỔI BÀI", scx, sy + oppH - 12.5);
          } else if (seat.saidUno && seat.handCount === 1) {
            drawRoundedRect(ctx, scx - 26, sy + oppH - 22, 52, 18, 6);
            ctx.fillStyle = "#F8E334";
            ctx.fill();
            ctx.strokeStyle = "#14141A";
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "#D72600";
            ctx.font = `italic 900 10.5px ${fonts.sans}`;
            ctx.fillText("UNO!", scx, sy + oppH - 12.5);
          } else if (pv.config.targetScore > 0) {
            ctx.textAlign = "right";
            ctx.fillStyle = "#A5A1C2";
            ctx.font = `800 9.5px ${fonts.mono}`;
            ctx.fillText(`${seat.score}đ`, sx + oppW - 8, sy + oppH - 10);
          }
        });

        // =====================================================================
        // 2. CENTER ARENA: DRAW PILE + ACTIVE COLOR MEDALLION + DISCARD PILE
        // =====================================================================
        const pileW = isCompact
          ? Math.max(66, Math.min(82, Math.round(tableH * 0.42)))
          : Math.max(82, Math.min(108, Math.round(tableH * 0.48)));
        const pileH = Math.round(pileW * 1.54);
        const pileGap = isCompact ? 62 : 96;
        const drawX = Math.round(centerX - pileGap / 2 - pileW);
        const drawY = Math.round(centerY - pileH / 2);
        const discardX = Math.round(centerX + pileGap / 2);
        const discardY = drawY;

        anchorsRef.current = {
          width,
          height,
          center: { x: centerX, y: centerY },
          drawPile: { x: drawX, y: drawY, w: pileW, h: pileH },
          discardPile: { x: discardX, y: discardY, w: pileW, h: pileH },
          seatPositions,
          orderedSeatNos,
        };

        // Step the slow sequential action animation queue with fresh table anchors!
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

        // Compact Last-Action & Mode/Side Status Pill above the felt oval
        const topSpace = centerY - matRy - (oppTop + oppH);
        const eventSummary =
          fxRef.current.getActiveBannerLabel(now) ||
          pv.lastAnim?.labelVi ||
          `Ván ${pv.roundNo} • Chiều ${pv.direction === 1 ? "Thuận ↻" : "Ngược ↺"}`;
        if (topSpace >= 30 && eventSummary) {
          const pillY = oppTop + oppH + Math.min(26, topSpace * 0.48);
          const modeTag = isFlipMode
            ? isDarkSide
              ? "🌙 MẶT TỐI • "
              : "☀️ MẶT SÁNG • "
            : pv.config.sevenZeroRule
              ? "7–0 • "
              : "";
          const bannerStr = `${modeTag}${eventSummary}`;
          ctx.save();
          ctx.font = `800 ${isCompact ? 10.5 : 12}px ${fonts.sans}`;
          const maxBannerW = Math.min(width - 24, isCompact ? 356 : 560);
          const measured = ctx.measureText(bannerStr).width;
          const bw = Math.min(maxBannerW, measured + 26);
          const bh = isCompact ? 22 : 25;
          drawRoundedRect(ctx, centerX - bw / 2 + 2, pillY - bh / 2 + 2, bw, bh, 999);
          ctx.fillStyle = "#09080F";
          ctx.fill();
          drawRoundedRect(ctx, centerX - bw / 2, pillY - bh / 2, bw, bh, 999);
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
          ctx.fillText(bannerStr, centerX, pillY + 0.5, bw - 18);
          ctx.restore();
        }

        const isMyTurn = curViewer !== null && pv.activeSeatNo === curViewer;
        const canDrawFromPile = isMyTurn && pv.phase === "playing";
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

        // Stacked deck depth under Draw Pile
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
            : drawHov
              ? "#F8E334"
              : "#38BDF8";
          ctx.lineWidth = drawHov ? 4 : 3;
          ctx.stroke();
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
              ? `RÚT BÀI (${pv.drawPileCount})`
              : `BỘ RÚT (${pv.drawPileCount})`;
        ctx.font = `900 ${isCompact ? 10 : 11}px ${fonts.sans}`;
        const dlW = ctx.measureText(drawLabel).width + 16;
        drawRoundedRect(ctx, drawX + pileW / 2 - dlW / 2, drawY + pileH + 7, dlW, 20, 7);
        ctx.fillStyle =
          canDrawFromPile && pv.pendingDrawCount > 0
            ? "#D72600"
            : canDrawFromPile
              ? "#0956BF"
              : "#1A1826";
        ctx.fill();
        ctx.strokeStyle = "#14141A";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(drawLabel, drawX + pileW / 2, drawY + pileH + 17.5);

        // Center Active Color Medallion + Direction + Pending Stack Badge
        const medR = isCompact ? 21 : 27;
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
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = pv.activeColor === "yellow" ? "#14141A" : "#FFFFFF";
        ctx.font = `900 ${isCompact ? 16 : 20}px ${fonts.sans}`;
        ctx.fillText(pv.direction === 1 ? "↻" : "↺", centerX, centerY + 1);

        // Active color label underneath medallion
        ctx.font = `900 ${isCompact ? 9.5 : 10.5}px ${fonts.sans}`;
        ctx.fillStyle = activeLight;
        ctx.fillText(
          UNO_COLOR_LABEL_VI[pv.activeColor].toUpperCase(),
          centerX,
          centerY + medR + 13
        );

        if (pv.pendingDrawCount > 0) {
          drawRoundedRect(ctx, centerX - 28, centerY - medR - 26, 56, 22, 7);
          ctx.fillStyle = "#D72600";
          ctx.fill();
          ctx.strokeStyle = "#F8E334";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "#F8E334";
          ctx.font = `900 12px ${fonts.mono}`;
          ctx.fillText(`+${pv.pendingDrawCount}`, centerX, centerY - medR - 14.5);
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
        ctx.font = `900 ${isCompact ? 10 : 11}px ${fonts.sans}`;
        ctx.fillStyle = "#A5A1C2";
        ctx.fillText(
          `CHỒNG BỎ (${pv.discardCount})`,
          discardX + pileW / 2,
          discardY + pileH + 17.5
        );

        // =====================================================================
        // 3. BOTTOM PLAYER HAND DOCK (Fanned crisp UNO vector cards!)
        // =====================================================================
        const dockY = height - dockH;
        drawRoundedRect(ctx, 6, dockY, width - 12, dockH - 4, 16);
        ctx.fillStyle = "#181524";
        ctx.fill();
        ctx.strokeStyle = isMyTurn ? "#F8E334" : "#332E4A";
        ctx.lineWidth = isMyTurn ? 2.8 : 2;
        ctx.stroke();

        // Dock header: Viewer name, turn status, Sort button
        const mySeat = pv.seats.find((s) => s.seatNo === curViewer);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isMyTurn ? "#F8E334" : "#E2DEF5";
        ctx.font = `900 ${isCompact ? 11 : 12.5}px ${fonts.sans}`;
        const statusStr = isCompact
          ? isMySwapPick
            ? "LÁ 7 • Chọn người đổi bài!"
            : isMyTurn && pv.phase === "drawn_card_decision"
              ? "Đánh lá vừa rút hoặc Bỏ qua"
              : isMyTurn && pv.pendingDrawCount > 0
                ? `Bị phạt +${pv.pendingDrawCount}! Chồng hoặc Rút`
                : isMyTurn
                  ? "LƯỢT CỦA BẠN"
                  : `Chờ ${pv.seats.find((s) => s.seatNo === pv.activeSeatNo)?.displayName ?? "..."}`
          : isMySwapPick
            ? "LÁ 7 — Bấm chọn 1 đối thủ phía trên để ĐỔI BÀI!"
            : isMyTurn && pv.phase === "drawn_card_decision"
              ? "Vừa rút trúng lá đánh được! Bấm lá sáng để đánh hoặc Bỏ qua."
              : isMyTurn && pv.pendingDrawCount > 0
                ? `Đang bị phạt +${pv.pendingDrawCount}! Chồng lá cộng hoặc bấm Rút +${pv.pendingDrawCount}.`
                : isMyTurn
                  ? "LƯỢT CỦA BẠN — Bấm 1 lá bài sáng để đánh hoặc rút bài!"
                  : `Đang chờ lượt của ${pv.seats.find((s) => s.seatNo === pv.activeSeatNo)?.displayName ?? "..."}`;
        ctx.fillText(
          `${mySeat ? `${mySeat.displayName} (${pv.myHand.length} lá)` : "Khán giả"} • ${statusStr}`,
          18,
          dockY + 17,
          width - 118
        );

        // Quick Sort button in top-right of dock
        if (pv.myHand.length >= 2) {
          const sbW = 76;
          const sbH = 22;
          const sbX = width - 18 - sbW;
          const sbY = dockY + 6;
          const sbId = "uno-sort-hand";
          const sbHov = hoveredIdRef.current === sbId;
          newHitRegions.push({
            id: sbId,
            shape: "rect",
            x: sbX,
            y: sbY,
            width: sbW,
            height: sbH,
            cursor: "pointer",
            data: { type: "sort_hand" },
          });
          drawRoundedRect(ctx, sbX + 2, sbY + 2, sbW, sbH, 7);
          ctx.fillStyle = "#09080F";
          ctx.fill();
          drawRoundedRect(ctx, sbX, sbY, sbW, sbH, 7);
          ctx.fillStyle = sbHov ? "#352F52" : "#25213B";
          ctx.fill();
          ctx.strokeStyle = "#ECD407";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.fillStyle = "#F8E334";
          ctx.font = `900 10px ${fonts.sans}`;
          ctx.fillText(
            sortHandEnabledRef.current ? "Xếp màu ✓" : "Xếp màu",
            sbX + sbW / 2,
            sbY + sbH / 2 + 0.5
          );
        }

        // Layout viewer's hand cards cleanly
        const displayHand = sortHandEnabledRef.current
          ? [...pv.myHand].sort((a, b) => {
              const cd = (COLOR_ORDER[a.color] ?? 9) - (COLOR_ORDER[b.color] ?? 9);
              if (cd !== 0) return cd;
              return (VALUE_ORDER[a.value] ?? 99) - (VALUE_ORDER[b.value] ?? 99);
            })
          : pv.myHand;

        const playableSet = new Set(pv.playableCardIds);
        const jumpInSet = new Set(pv.jumpInCardIds);

        const availH = dockH - 42;
        const cardH = Math.max(76, Math.min(138, availH - 8));
        const cardW = Math.round(cardH / 1.54);
        const availW = width - 36;
        const n = displayHand.length;
        const stepX =
          n <= 1
            ? 0
            : Math.min(cardW + 8, Math.max(24, (availW - cardW) / (n - 1)));
        const rowW = n > 0 ? cardW + (n - 1) * stepX : 0;
        const startX = Math.round((width - rowW) / 2);
        const baseY = dockY + 34 + Math.max(0, Math.round((availH - cardH) / 2));

        // Draw cards left-to-right; keep hovered card info to draw clean highlight
        displayHand.forEach((card, idx) => {
          const cx = startX + idx * stepX;
          const isPlayable = playableSet.has(card.id);
          const isJumpIn = jumpInSet.has(card.id);
          const canInteract = isPlayable || isJumpIn;
          const hitId = `uno-hand-${card.id}`;
          const hov = hoveredIdRef.current === hitId;
          const liftY = hov && canInteract ? -16 : isPlayable ? -6 : isJumpIn ? -10 : 0;
          const cy = baseY + liftY;

          // Visible hitbox slice (full width for last card, stepX for overlapped ones so clicking always hits top visible card!)
          const hitW = idx === n - 1 ? cardW : Math.min(cardW, Math.max(22, stepX));
          if (canInteract) {
            newHitRegions.push({
              id: hitId,
              shape: "rect",
              x: cx,
              y: cy,
              width: hitW,
              height: cardH + Math.abs(liftY),
              cursor: "pointer",
              data: { type: "hand_card", card, isJumpIn },
            });
          }

          ctx.save();
          if (flipScaleX < 0.995) {
            ctx.translate(cx + cardW / 2, cy + cardH / 2);
            ctx.scale(flipScaleX, 1);
            drawUnoCard2D(ctx, -cardW / 2, -cardH / 2, cardW, cardH, card, {
              side: activeSide,
              highlighted: (isPlayable && hov) || isJumpIn,
              activeGlowColor: isJumpIn ? "#38BDF8" : isDarkSide ? "#3AE4F2" : "#F8E334",
              dimmed: isMyTurn && !isPlayable && pv.phase !== "awaiting_swap_target",
            });
          } else {
            drawUnoCard2D(ctx, cx, cy, cardW, cardH, card, {
              side: activeSide,
              highlighted: (isPlayable && hov) || isJumpIn,
              activeGlowColor: isJumpIn ? "#38BDF8" : isDarkSide ? "#3AE4F2" : "#F8E334",
              dimmed: isMyTurn && !isPlayable && pv.phase !== "awaiting_swap_target",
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
        });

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

  const getPt = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getPt(e);
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    hoveredIdRef.current = hit?.id ?? null;
    e.currentTarget.style.cursor = hit?.cursor ?? "default";
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getPt(e);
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
      fireUnoCanvasTap("sort", canvasRef.current, pt.x, pt.y);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={handleMouseMove}
      onClick={handleClick}
      onMouseLeave={() => {
        hoveredIdRef.current = null;
      }}
      className="absolute inset-0 w-full h-full block select-none"
    />
  );
}
