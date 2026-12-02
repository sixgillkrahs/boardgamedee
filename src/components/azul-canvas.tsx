"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  getCanvasFontFamilies,
} from "@/canvas/engine";
import {
  AZUL_COLOR_HEX,
  drawAzulBonusLegend2D,
  drawAzulCrest2D,
  drawAzulFactoryPlate2D,
  drawAzulFloorArch2D,
  drawAzulPalaceBackdrop2D,
  drawAzulTile2D,
  drawAzulTileBag2D,
  getAzulSprites,
} from "@/canvas/azul-art";
import {
  AzulFxEngine,
  playAzulSfx,
  type AzulFxAnchors,
} from "@/canvas/azul-fx";
import {
  AZUL_COLOR_LABEL_VI,
  AZUL_COLORS,
  AZUL_FLOOR_PENALTIES,
  AZUL_STANDARD_WALL,
  canPlaceColorOnLine,
  type AzulBoardVariant,
  type AzulColor,
  type AzulCommand,
  type AzulDraftSource,
  type AzulPlayerBoard,
  type AzulPlayerView,
} from "@/cartridges/azul";

interface LobbySeatInfo {
  seatNo: number;
  displayName: string;
  isBot?: boolean;
  connected?: boolean;
}

export interface AzulCanvasProps {
  mode: "lobby" | "match";
  lobbyVariant: AzulBoardVariant;
  lobbySeats: LobbySeatInfo[];
  viewerSeatNo: number | null;
  playerView: AzulPlayerView | null;
  soundEnabled: boolean;
  onDispatchCommand: (cmd: AzulCommand) => void;
  onAnimQueueBusyChange?: (busy: boolean) => void;
}

interface HitRegion {
  kind: "source_tile" | "pattern_line" | "floor_line" | "wall_cell";
  x: number;
  y: number;
  w: number;
  h: number;
  source?: AzulDraftSource;
  color?: AzulColor;
  lineIdx?: number;
  row?: number;
  col?: number;
}

interface SelectedDraft {
  source: AzulDraftSource;
  color: AzulColor;
  count: number;
}

function sameSource(a: AzulDraftSource, b: AzulDraftSource): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "factory" && b.kind === "factory") {
    return a.factoryIdx === b.factoryIdx;
  }
  return true;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxWidth) {
    s = s.slice(0, -1);
  }
  return `${s}…`;
}

export function AzulCanvas({
  mode,
  lobbyVariant,
  lobbySeats,
  viewerSeatNo,
  playerView,
  soundEnabled,
  onDispatchCommand,
  onAnimQueueBusyChange,
}: AzulCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<AzulFxEngine | null>(null);
  if (!fxRef.current) {
    fxRef.current = new AzulFxEngine();
  }

  const latestPropsRef = useRef({
    mode,
    lobbyVariant,
    lobbySeats,
    viewerSeatNo,
    playerView,
    soundEnabled,
    onDispatchCommand,
    onAnimQueueBusyChange,
  });
  latestPropsRef.current = {
    mode,
    lobbyVariant,
    lobbySeats,
    viewerSeatNo,
    playerView,
    soundEnabled,
    onDispatchCommand,
    onAnimQueueBusyChange,
  };

  const selectedRef = useRef<SelectedDraft | null>(null);
  const hoverPosRef = useRef<{ x: number; y: number } | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const lastBusyReportedRef = useRef<boolean>(false);

  // Trigger sprite preload immediately on mount
  useEffect(() => {
    getAzulSprites();
  }, []);

  // Clear selection whenever turn, round, or phase changes
  useEffect(() => {
    selectedRef.current = null;
  }, [playerView?.turnNo, playerView?.roundNo, playerView?.phase]);

  // Reset FX engine when returning to lobby
  useEffect(() => {
    if (mode === "lobby") {
      fxRef.current?.reset();
      selectedRef.current = null;
    }
  }, [mode]);

  // Feed updated playerView snapshots into staged FX playback engine
  useEffect(() => {
    if (mode === "match" && playerView) {
      fxRef.current?.ingestSnapshot(playerView);
    }
  }, [mode, playerView?.lastAnim?.id, playerView]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;

    const getPointerCoords = (ev: MouseEvent | PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
    };

    const handlePointerMove = (ev: PointerEvent) => {
      hoverPosRef.current = getPointerCoords(ev);
    };

    const handlePointerLeave = () => {
      hoverPosRef.current = null;
    };

    const handleClick = (ev: MouseEvent) => {
      const props = latestPropsRef.current;
      if (props.mode !== "match" || !props.playerView) return;
      // Wait cleanly while staged end-of-round / flight animations are playing
      if (fxRef.current?.isQueueBusy(performance.now())) return;
      const view = props.playerView;
      const mySeatNo = props.viewerSeatNo;
      if (mySeatNo === null) return;

      const { x, y } = getPointerCoords(ev);
      const regions = hitRegionsRef.current;

      // 1. Gray-Wall column choice click
      if (
        view.phase === "wall_tiling_choice" &&
        view.pendingWallChoice?.seatNo === mySeatNo
      ) {
        for (let i = regions.length - 1; i >= 0; i--) {
          const r = regions[i];
          if (
            r.kind === "wall_cell" &&
            x >= r.x &&
            x <= r.x + r.w &&
            y >= r.y &&
            y <= r.y + r.h &&
            r.col !== undefined
          ) {
            playAzulSfx("select", props.soundEnabled);
            props.onDispatchCommand({
              type: "CHOOSE_WALL_COL",
              col: r.col,
            });
            return;
          }
        }
        return;
      }

      // 2. Drafting phase clicks
      if (view.phase !== "drafting" || view.activeSeatNo !== mySeatNo) return;

      const myBoard = view.seats.find((s) => s.seatNo === mySeatNo);
      if (!myBoard) return;

      for (let i = regions.length - 1; i >= 0; i--) {
        const r = regions[i];
        if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;

        if (r.kind === "source_tile" && r.source && r.color) {
          const cur = selectedRef.current;
          if (
            cur &&
            sameSource(cur.source, r.source) &&
            cur.color === r.color
          ) {
            selectedRef.current = null;
          } else {
            const pool =
              r.source.kind === "factory"
                ? view.factories[r.source.factoryIdx] ?? []
                : view.centerTiles;
            const count = pool.filter((t) => t === r.color).length;
            if (count > 0) {
              selectedRef.current = {
                source: r.source,
                color: r.color,
                count,
              };
              playAzulSfx("select", props.soundEnabled);
            }
          }
          return;
        }

        if (
          r.kind === "pattern_line" &&
          r.lineIdx !== undefined &&
          selectedRef.current
        ) {
          const sel = selectedRef.current;
          if (canPlaceColorOnLine(myBoard, sel.color, r.lineIdx)) {
            selectedRef.current = null;
            props.onDispatchCommand({
              type: "DRAFT_TILES",
              source: sel.source,
              color: sel.color,
              targetLine: r.lineIdx,
            });
          }
          return;
        }

        if (r.kind === "floor_line" && selectedRef.current) {
          const sel = selectedRef.current;
          selectedRef.current = null;
          props.onDispatchCommand({
            type: "DRAFT_TILES",
            source: sel.source,
            color: sel.color,
            targetLine: -1,
          });
          return;
        }
      }

      selectedRef.current = null;
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerleave", handlePointerLeave);
    canvas.addEventListener("click", handleClick);

    const renderFrame = (nowMs: number) => {
      const props = latestPropsRef.current;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (
        canvas.width !== Math.round(w * dpr) ||
        canvas.height !== Math.round(h * dpr)
      ) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fonts = getCanvasFontFamilies();
      const display = fonts.sans;
      const body = fonts.sans;

      drawAzulPalaceBackdrop2D(ctx, w, h, nowMs);

      if (props.mode === "lobby" || !props.playerView) {
        hitRegionsRef.current = [];
        canvas.style.cursor = "default";
        drawLobbyShowcase(
          ctx,
          w,
          h,
          nowMs,
          props.lobbyVariant,
          props.lobbySeats.length,
          display,
          body
        );
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const fx = fxRef.current!;
      const isAnimating = fx.isQueueBusy(nowMs);
      const view = fx.getDisplayView(props.playerView);
      const hitRegions: HitRegion[] = [];
      const hover = hoverPosRef.current;
      const isCompact = w < 640;

      const primarySeatNo =
        props.viewerSeatNo !== null &&
        view.seats.some((s) => s.seatNo === props.viewerSeatNo)
          ? props.viewerSeatNo
          : view.activeSeatNo;
      const primaryBoard =
        view.seats.find((s) => s.seatNo === primarySeatNo) ?? view.seats[0];
      const opponents = view.seats.filter(
        (s) => s.seatNo !== primaryBoard.seatNo
      );

      const factoryCenters: Array<{ x: number; y: number }> = [];
      const seatCenters = new Map<number, { x: number; y: number }>();
      const seatPatternAnchors = new Map<string, { x: number; y: number }>();
      const seatWallAnchors = new Map<string, { x: number; y: number }>();
      const seatFloorAnchors = new Map<number, { x: number; y: number }>();

      // --- 1. TOP HUD BAR ---
      const hudH = isCompact ? 34 : 38;
      const padX = isCompact ? 8 : 16;
      drawTopHudBar(
        ctx,
        w,
        hudH,
        view,
        primaryBoard.seatNo,
        fxRef.current!,
        nowMs,
        display,
        body
      );

      // --- 2. OPPONENT MINI-BOARDS ROW ---
      const oppY = hudH + 6;
      const oppH =
        opponents.length > 0
          ? isCompact
            ? Math.min(82, Math.max(66, Math.floor(h * 0.105)))
            : Math.min(102, Math.max(82, Math.floor(h * 0.122)))
          : 0;

      if (opponents.length > 0) {
        const gap = isCompact ? 6 : 12;
        const maxCardW = isCompact ? 240 : 300;
        const totalAvailW = w - padX * 2;
        const cardW = Math.min(
          maxCardW,
          Math.floor(
            (totalAvailW - gap * (opponents.length - 1)) / opponents.length
          )
        );
        const startX = Math.floor(
          (w - (cardW * opponents.length + gap * (opponents.length - 1))) / 2
        );

        opponents.forEach((opp, idx) => {
          const cx = startX + idx * (cardW + gap);
          drawOpponentMiniBoard(
            ctx,
            cx,
            oppY,
            cardW,
            oppH,
            opp,
            view,
            display,
            body,
            seatCenters,
            seatPatternAnchors,
            seatWallAnchors,
            seatFloorAnchors
          );
        });
      }

      // --- 3. ALLOCATE MIDDLE (FACTORIES + CENTER) & BOTTOM (MY BOARD) ---
      const middleTop = oppY + oppH + (opponents.length > 0 ? 8 : 4);
      const remainingH = Math.max(260, h - middleTop - 8);

      const myBoardH = Math.floor(
        Math.min(
          isCompact ? 346 : 405,
          Math.max(210, remainingH * (isCompact ? 0.5 : 0.52))
        )
      );
      const arenaH = Math.max(120, remainingH - myBoardH - 8);
      const myBoardY = middleTop + arenaH + 8;

      // --- 4. DRAW FACTORIES, CENTER POOL & DRAWSTRING BAG ---
      const myTurnDrafting =
        !isAnimating &&
        props.playerView.phase === "drafting" &&
        props.viewerSeatNo === props.playerView.activeSeatNo;
      const sel = myTurnDrafting ? selectedRef.current : null;

      const { centerPoolPoint, bagCenterPoint, arenaTileSize } =
        drawFactoriesAndCenterPool(
          ctx,
          padX,
          middleTop,
          w - padX * 2,
          arenaH,
          view,
          myTurnDrafting,
          sel,
          hover,
          hitRegions,
          factoryCenters,
          display,
          body
        );

      // --- 5. DRAW AUTHENTIC PORTUGUESE PLAYER BOARD ---
      const myBoardW = Math.min(
        w - padX * 2,
        isCompact ? w - padX * 2 : Math.min(780, Math.floor(myBoardH * 1.92))
      );
      const myBoardX = Math.floor((w - myBoardW) / 2);

      const boardTileSize = drawPrimaryPlayerBoard(
        ctx,
        myBoardX,
        myBoardY,
        myBoardW,
        myBoardH,
        primaryBoard,
        view,
        props.viewerSeatNo,
        sel,
        hover,
        nowMs,
        hitRegions,
        display,
        body,
        seatCenters,
        seatPatternAnchors,
        seatWallAnchors,
        seatFloorAnchors
      );

      // --- 6. STEP & RENDER SEQUENTIAL CERAMIC FX ---
      const anchors: AzulFxAnchors = {
        factoryCenters,
        centerPool: centerPoolPoint,
        bagCenter: bagCenterPoint,
        seatCenter: (seatNo) =>
          seatCenters.get(seatNo) ?? {
            x: w * 0.5,
            y: myBoardY + myBoardH * 0.5,
          },
        seatPatternLine: (seatNo, lineIdx) =>
          seatPatternAnchors.get(`${seatNo}:${lineIdx}`) ??
          seatCenters.get(seatNo) ?? {
            x: w * 0.35,
            y: myBoardY + myBoardH * 0.45,
          },
        seatWallCell: (seatNo, row, col) =>
          seatWallAnchors.get(`${seatNo}:${row}:${col}`) ??
          seatCenters.get(seatNo) ?? {
            x: w * 0.65,
            y: myBoardY + myBoardH * 0.45,
          },
        seatFloorCenter: (seatNo) =>
          seatFloorAnchors.get(seatNo) ??
          seatCenters.get(seatNo) ?? {
            x: w * 0.5,
            y: myBoardY + myBoardH * 0.88,
          },
        tileSize: Math.max(22, Math.min(boardTileSize, arenaTileSize + 4)),
      };

      fx.step(nowMs, anchors, props.soundEnabled);
      fx.render(ctx, nowMs);

      const busyNow = fx.isQueueBusy(nowMs);
      if (busyNow !== lastBusyReportedRef.current) {
        lastBusyReportedRef.current = busyNow;
        props.onAnimQueueBusyChange?.(busyNow);
      }

      hitRegionsRef.current = hitRegions;
      let isPointer = false;
      if (hover) {
        for (const r of hitRegions) {
          if (
            hover.x >= r.x &&
            hover.x <= r.x + r.w &&
            hover.y >= r.y &&
            hover.y <= r.y + r.h
          ) {
            isPointer = true;
            break;
          }
        }
      }
      canvas.style.cursor = isPointer ? "pointer" : "default";

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("click", handleClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full touch-none select-none"
      aria-label="Bàn chơi Azul 2D"
    />
  );
}

function drawLobbyShowcase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  variant: AzulBoardVariant,
  seatCount: number,
  display: string,
  body: string
) {
  const cx = w / 2;
  const topZoneH = Math.max(190, h * 0.39);
  const cy = topZoneH * 0.58;
  const plateR = Math.min(76, Math.max(46, Math.min(w, topZoneH) * 0.26));

  // Center Portuguese factory coaster
  drawAzulFactoryPlate2D(ctx, cx, cy, plateR, { highlighted: true });

  // 4 rotating mosaic tiles on the centerpiece plate
  const tileS = plateR * 0.54;
  const centerColors: AzulColor[] = ["blue", "yellow", "red", "teal"];
  const offsets = [
    [-0.38, -0.38],
    [0.38, -0.38],
    [-0.38, 0.38],
    [0.38, 0.38],
  ];
  centerColors.forEach((col, i) => {
    const bob = Math.sin(nowMs * 0.0022 + i * 1.4) * 2.5;
    drawAzulTile2D(
      ctx,
      col,
      cx + offsets[i][0] * plateR,
      cy + offsets[i][1] * plateR + bob,
      tileS
    );
  });

  // Flanking authentic drawstring bag on right & ceramic tiles on left/right (never overlapping plate!)
  const bagOffset = Math.min(w * 0.32, plateR + 125);
  if (w >= 460) {
    drawAzulTileBag2D(ctx, cx + bagOffset, cy + 4, plateR * 1.35, 100);
    const sampleTiles: Array<AzulColor | "first_player"> = [
      "black",
      "first_player",
      "yellow",
      "teal",
    ];
    sampleTiles.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bob = Math.sin(nowMs * 0.002 + idx) * 2.5;
      const tx = cx - bagOffset + (col - 0.5) * 42;
      const ty = cy + (row - 0.5) * 42 + bob;
      drawAzulTile2D(ctx, item, tx, ty, 34);
    });
  }

  // Ornate title badge above plate (dark navy pill so it pops cleanly on the bright pastel Azulejo wall)
  ctx.save();
  const titleText = "AZUL • GẠCH GỐM HOÀNG GIA";
  ctx.font = `900 ${Math.min(26, Math.max(17, Math.round(w * 0.032)))}px ${display}`;
  const tw = ctx.measureText(titleText).width;
  const badgeW = Math.min(w - 24, tw + 36);
  const badgeH = 38;
  const badgeY = Math.max(12, cy - plateR - 50);
  drawRoundedRect(ctx, cx - badgeW / 2, badgeY, badgeW, badgeH, 19);
  ctx.fillStyle = "rgba(8, 43, 70, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FEF3C7";
  ctx.fillText(titleText, cx, badgeY + badgeH / 2 + 1);

  // Subtitle pill below plate
  const variantLabel =
    variant === "gray"
      ? "Tường Xám Tự Do (Mặt B)"
      : "Tường Màu Chuẩn (Mặt A)";
  const subText = `${variantLabel}  •  ${Math.max(2, seatCount)} người (${seatCount <= 2 ? 5 : seatCount === 3 ? 7 : 9} đĩa gốm)`;
  ctx.font = `800 11.5px ${body}`;
  const sw = ctx.measureText(subText).width + 26;
  const subY = cy + plateR + 14;
  drawRoundedRect(ctx, cx - sw / 2, subY, sw, 24, 12);
  ctx.fillStyle = "rgba(8, 43, 70, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#E0F2FE";
  ctx.fillText(subText, cx, subY + 12.5);
  ctx.restore();
}

function drawTopHudBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: AzulPlayerView,
  primarySeatNo: number,
  fx: AzulFxEngine,
  nowMs: number,
  display: string,
  body: string
) {
  ctx.save();
  ctx.fillStyle = "rgba(7, 42, 68, 0.93)";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#D99B26";
  ctx.fillRect(0, h - 2, w, 2);

  const isCompact = w < 640;
  const activeSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
  const banner = fx.getActiveBanner(nowMs);

  // Left: Round + Bag/Lid counts
  ctx.font = `800 ${isCompact ? 11 : 12}px ${display}`;
  ctx.fillStyle = "#FDE68A";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const leftText = isCompact
    ? `V${view.roundNo} • Túi ${view.bagCount}`
    : `VÒNG ${view.roundNo}  •  Túi: ${view.bagCount}  •  Hộp: ${view.lidDiscardCount}`;
  ctx.fillText(leftText, 12, h / 2);

  // Center: Live animation banner OR Turn prompt
  let centerText = "";
  let pillBorder = "#38BDF8";
  let textColor = "#F0F9FF";

  if (banner) {
    centerText = banner.text;
    pillBorder = banner.accent;
    textColor = "#FEF9C3";
  } else if (view.phase === "match_over") {
    centerText = view.winReasonVi ?? "KẾT THÚC VÁN ĐẤU!";
    pillBorder = "#FACC15";
    textColor = "#FEF08A";
  } else if (view.phase === "wall_tiling_choice" && view.pendingWallChoice) {
    const isMine = view.pendingWallChoice.seatNo === primarySeatNo;
    centerText = isMine
      ? `Chọn cột trên Tường Xám (Hàng ${view.pendingWallChoice.row + 1})`
      : `${activeSeat?.displayName ?? "Đối thủ"} đang chọn ô trên Tường Xám…`;
    pillBorder = "#FACC15";
    textColor = "#FEF08A";
  } else {
    const isMine = view.activeSeatNo === primarySeatNo;
    centerText = isMine
      ? "LƯỢT CỦA BẠN — Chọn gạch trên Đĩa hoặc Giữa Bàn"
      : `Lượt của ${activeSeat?.displayName ?? "Đối thủ"}…`;
    pillBorder = isMine ? "#34D399" : "#64748B";
    textColor = isMine ? "#D1FAE5" : "#E2E8F0";
  }

  const maxCenterW = isCompact ? w * 0.56 : w * 0.52;
  ctx.font = `700 ${isCompact ? 11 : 12.5}px ${body}`;
  const clipped = truncateText(ctx, centerText, maxCenterW - 22);
  const pillW = Math.min(maxCenterW, ctx.measureText(clipped).width + 24);
  const pillH = h - 10;
  const pillX = Math.floor((w - pillW) / 2);
  const pillY = Math.floor((h - pillH) / 2);

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = "rgba(12, 58, 92, 0.94)";
  ctx.fill();
  ctx.strokeStyle = pillBorder;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.fillText(clipped, w / 2, h / 2 + 0.5);

  if (!isCompact) {
    const rightLabel =
      view.config.boardVariant === "gray" ? "TƯỜNG XÁM" : "TƯỜNG CHUẨN";
    ctx.font = `800 10.5px ${display}`;
    ctx.fillStyle = "#BAE6FD";
    ctx.textAlign = "right";
    ctx.fillText(rightLabel, w - 12, h / 2);
  } else {
    ctx.font = `700 10.5px ${display}`;
    ctx.fillStyle = "#BAE6FD";
    ctx.textAlign = "right";
    ctx.fillText(`Hộp ${view.lidDiscardCount}`, w - 10, h / 2);
  }

  ctx.restore();
}

function drawOpponentMiniBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opp: AzulPlayerBoard,
  view: AzulPlayerView,
  display: string,
  body: string,
  seatCenters: Map<number, { x: number; y: number }>,
  seatPatternAnchors: Map<string, { x: number; y: number }>,
  seatWallAnchors: Map<string, { x: number; y: number }>,
  seatFloorAnchors: Map<number, { x: number; y: number }>
) {
  const isActive =
    view.phase !== "match_over" && view.activeSeatNo === opp.seatNo;
  const isStarter = view.nextRoundStarterSeatNo === opp.seatNo;

  seatCenters.set(opp.seatNo, { x: x + w / 2, y: y + h / 2 });

  ctx.save();
  // Warm cream ceramic mini-board card with crisp royal-teal border
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = isActive
    ? "rgba(255, 250, 236, 0.96)"
    : "rgba(250, 245, 232, 0.92)";
  ctx.fill();
  ctx.strokeStyle = isActive ? "#D97706" : "#0B6E8E";
  ctx.lineWidth = isActive ? 2.4 : 1.5;
  ctx.stroke();

  // Header strip inside mini-board
  const headH = 22;
  drawRoundedRect(ctx, x + 2, y + 2, w - 4, headH - 2, 7);
  ctx.fillStyle = isActive ? "#0A5A7A" : "#0C3E5C";
  ctx.fill();

  ctx.font = `800 11.5px ${body}`;
  ctx.fillStyle = isActive ? "#FEF08A" : "#F8FAFC";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const scoreStr = `${opp.score}đ`;
  const nameMaxW = Math.max(40, w - 58);
  ctx.fillText(
    truncateText(ctx, `${isStarter ? "① " : ""}${opp.displayName}`, nameMaxW),
    x + 8,
    y + headH / 2 + 1
  );

  ctx.font = `900 11px ${display}`;
  ctx.fillStyle = "#FDE047";
  ctx.textAlign = "right";
  ctx.fillText(scoreStr, x + w - 8, y + headH / 2 + 1);

  // Mini Pattern Lines (left) + Mini 5x5 Wall (right)
  const contentY = y + headH + 3;
  const contentH = h - headH - 7;
  const cell = Math.max(7, Math.min(12, Math.floor((contentH - 6) / 5)));
  const gap = 1.5;
  const gridSpan = cell * 5 + gap * 4;

  const wallX = x + w - gridSpan - 8;
  const linesRightX = wallX - 8;
  const gridY = contentY + Math.max(0, Math.floor((contentH - gridSpan) / 2));

  for (let r = 0; r < 5; r++) {
    const line = opp.patternLines[r];
    const rowY = gridY + r * (cell + gap);
    seatPatternAnchors.set(`${opp.seatNo}:${r}`, {
      x: linesRightX - (cell + gap) * 1.5,
      y: rowY + cell / 2,
    });
    for (let s = 0; s < line.capacity; s++) {
      const sx = linesRightX - (s + 1) * (cell + gap);
      if (sx < x + 6) continue;
      if (s < line.count && line.color) {
        drawAzulTile2D(ctx, line.color, sx + cell / 2, rowY + cell / 2, cell, {
          shadow: false,
        });
      } else {
        ctx.fillStyle = "rgba(181, 146, 86, 0.22)";
        ctx.fillRect(sx, rowY, cell, cell);
        ctx.strokeStyle = "rgba(181, 146, 86, 0.45)";
        ctx.lineWidth = 0.6;
        ctx.strokeRect(sx, rowY, cell, cell);
      }
    }
  }

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const wx = wallX + c * (cell + gap);
      const wy = gridY + r * (cell + gap);
      seatWallAnchors.set(`${opp.seatNo}:${r}:${c}`, {
        x: wx + cell / 2,
        y: wy + cell / 2,
      });
      const placed = opp.wall[r][c];
      if (placed) {
        drawAzulTile2D(ctx, placed, wx + cell / 2, wy + cell / 2, cell, {
          shadow: false,
        });
      } else if (view.config.boardVariant === "standard") {
        drawAzulTile2D(
          ctx,
          AZUL_STANDARD_WALL[r][c],
          wx + cell / 2,
          wy + cell / 2,
          cell,
          { ghost: true, alpha: 0.3 }
        );
      } else {
        ctx.fillStyle = "rgba(181, 146, 86, 0.2)";
        ctx.fillRect(wx, wy, cell, cell);
      }
    }
  }

  const floorX = x + 9;
  const floorY = y + h - 12;
  seatFloorAnchors.set(opp.seatNo, { x: floorX + 14, y: floorY });
  if (opp.floorLine.length > 0 && w >= 120) {
    ctx.font = `800 9.5px ${body}`;
    ctx.fillStyle = "#B91C1C";
    ctx.textAlign = "left";
    ctx.fillText(`Sàn: ${opp.floorLine.length}`, floorX, floorY);
  }

  ctx.restore();
}

function drawFactoriesAndCenterPool(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  view: AzulPlayerView,
  canInteract: boolean,
  sel: SelectedDraft | null,
  hover: { x: number; y: number } | null,
  hitRegions: HitRegion[],
  factoryCenters: Array<{ x: number; y: number }>,
  display: string,
  body: string
): {
  centerPoolPoint: { x: number; y: number };
  bagCenterPoint: { x: number; y: number };
  arenaTileSize: number;
} {
  const numFactories = view.factories.length;
  const isCompact = w < 620;

  let factBox: { x: number; y: number; w: number; h: number };
  let centerBox: { x: number; y: number; w: number; h: number };

  if (isCompact) {
    const centerH = Math.min(82, Math.max(58, Math.floor(h * 0.34)));
    factBox = { x, y, w, h: Math.max(76, h - centerH - 8) };
    centerBox = { x, y: y + factBox.h + 8, w, h: centerH };
  } else {
    const centerH = Math.min(84, Math.max(60, Math.floor(h * 0.31)));
    factBox = { x, y, w, h: Math.max(96, h - centerH - 10) };
    const centerW = Math.min(w - 130, 620);
    centerBox = {
      x: x + Math.floor((w - centerW) / 2),
      y: y + factBox.h + 10,
      w: centerW,
      h: centerH,
    };
  }

  // Draw authentic Azul drawstring bag flanking the Center Pool on desktop!
  let bagCenterPoint = { x: x + 28, y: y + 10 };
  if (!isCompact && centerBox.x - x >= 68) {
    const bagH = Math.min(82, centerBox.h + 6);
    const bagX = centerBox.x - bagH * 0.62;
    const bagY = centerBox.y + centerBox.h / 2;
    bagCenterPoint = { x: bagX, y: bagY };
    drawAzulTileBag2D(ctx, bagX, bagY, bagH, view.bagCount);
  }

  const rows =
    numFactories <= 5
      ? [numFactories]
      : numFactories === 7
        ? [4, 3]
        : [5, 4];
  const maxPerRow = Math.max(...rows);
  const gapX = isCompact ? 8 : 16;
  const gapY = isCompact ? 6 : 10;
  const maxPlateDiamW = (factBox.w - gapX * (maxPerRow - 1)) / maxPerRow;
  const maxPlateDiamH = (factBox.h - gapY * (rows.length - 1)) / rows.length;
  const plateRadius = Math.max(
    24,
    Math.min(
      isCompact ? 42 : 56,
      Math.floor(Math.min(maxPlateDiamW, maxPlateDiamH) / 2)
    )
  );
  const tileSize = Math.max(16, Math.min(38, Math.floor(plateRadius * 0.62)));

  let fIdx = 0;
  const totalFactH = rows.length * plateRadius * 2 + (rows.length - 1) * gapY;
  const startFactY =
    factBox.y + Math.max(0, Math.floor((factBox.h - totalFactH) / 2));

  rows.forEach((countInRow, rowIdx) => {
    const rowW = countInRow * plateRadius * 2 + (countInRow - 1) * gapX;
    const startX = factBox.x + Math.floor((factBox.w - rowW) / 2);
    const cy = startFactY + rowIdx * (plateRadius * 2 + gapY) + plateRadius;

    for (let c = 0; c < countInRow; c++) {
      const cx = startX + c * (plateRadius * 2 + gapX) + plateRadius;
      const idx = fIdx++;
      factoryCenters.push({ x: cx, y: cy });
      const tiles = view.factories[idx] ?? [];
      const isSelectedFactory =
        sel?.source.kind === "factory" && sel.source.factoryIdx === idx;

      drawAzulFactoryPlate2D(ctx, cx, cy, plateRadius, {
        indexLabel: idx + 1,
        highlighted: isSelectedFactory,
        empty: tiles.length === 0,
      });

      const offset = tileSize * 0.56;
      const slots = [
        [-offset, -offset],
        [offset, -offset],
        [-offset, offset],
        [offset, offset],
      ];

      let hoveredColorOnFactory: AzulColor | null = null;
      if (canInteract && hover && tiles.length > 0) {
        for (let t = 0; t < tiles.length; t++) {
          const [ox, oy] = slots[t] ?? [0, 0];
          const tx = cx + ox - tileSize / 2;
          const ty = cy + oy - tileSize / 2;
          if (
            hover.x >= tx &&
            hover.x <= tx + tileSize &&
            hover.y >= ty &&
            hover.y <= ty + tileSize
          ) {
            hoveredColorOnFactory = tiles[t];
            break;
          }
        }
      }

      tiles.forEach((tileColor, t) => {
        const [ox, oy] = slots[t] ?? [0, 0];
        const tcx = cx + ox;
        const tcy = cy + oy;
        const isSelTile = isSelectedFactory && sel?.color === tileColor;
        const isHovTile = hoveredColorOnFactory === tileColor;

        drawAzulTile2D(ctx, tileColor, tcx, tcy, tileSize, {
          selected: isSelTile,
          hovered: !isSelTile && isHovTile,
          scale: isSelTile ? 1.1 : isHovTile ? 1.05 : 1,
        });

        if (canInteract) {
          hitRegions.push({
            kind: "source_tile",
            x: tcx - tileSize / 2 - 2,
            y: tcy - tileSize / 2 - 2,
            w: tileSize + 4,
            h: tileSize + 4,
            source: { kind: "factory", factoryIdx: idx },
            color: tileColor,
          });
        }
      });

      if (isSelectedFactory && sel) {
        drawSelectionCountPill(
          ctx,
          cx,
          cy - plateRadius - 6,
          sel.color,
          sel.count,
          display
        );
      }
    }
  });

  // --- CENTER POOL TRAY (Frosted Porcelain on Sunlit Tabletop) ---
  const isSelectedCenter = sel?.source.kind === "center";
  ctx.save();
  drawRoundedRect(
    ctx,
    centerBox.x,
    centerBox.y,
    centerBox.w,
    centerBox.h,
    14
  );
  ctx.fillStyle = "rgba(253, 250, 241, 0.86)";
  ctx.fill();
  ctx.strokeStyle = isSelectedCenter ? "#D97706" : "#0B6E8E";
  ctx.lineWidth = isSelectedCenter ? 2.6 : 1.6;
  ctx.stroke();

  ctx.font = `800 10px ${display}`;
  ctx.fillStyle = "#0A4A66";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    view.centerHasFirstPlayer
      ? "GIỮA BÀN (Lấy đầu tiên nhận thẻ ① -1đ)"
      : "GIỮA BÀN",
    centerBox.x + 12,
    centerBox.y + 6
  );

  const orderedCenter: Array<{ item: AzulColor | "first_player" }> = [];
  if (view.centerHasFirstPlayer) {
    orderedCenter.push({ item: "first_player" });
  }
  for (const c of AZUL_COLORS) {
    for (const t of view.centerTiles) {
      if (t === c) orderedCenter.push({ item: c });
    }
  }

  const innerX = centerBox.x + 12;
  const innerY = centerBox.y + 21;
  const innerW = centerBox.w - 24;
  const innerH = centerBox.h - 26;

  if (orderedCenter.length === 0) {
    ctx.font = `700 11.5px ${body}`;
    ctx.fillStyle = "rgba(10, 74, 102, 0.55)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      "Chưa có gạch dư giữa bàn",
      centerBox.x + centerBox.w / 2,
      innerY + innerH / 2
    );
  } else {
    const maxSingleRowTile = Math.min(
      34,
      Math.max(18, innerH - 4),
      Math.floor(
        (innerW - (orderedCenter.length - 1) * 5) / orderedCenter.length
      )
    );
    const useTwoRows = maxSingleRowTile < 20 && orderedCenter.length > 8;
    const perRow = useTwoRows
      ? Math.ceil(orderedCenter.length / 2)
      : orderedCenter.length;
    const cTile = useTwoRows
      ? Math.min(
          26,
          Math.floor((innerH - 4) / 2),
          Math.floor((innerW - (perRow - 1) * 4) / perRow)
        )
      : maxSingleRowTile;
    const cGap = useTwoRows ? 4 : 6;

    let hoveredCenterColor: AzulColor | null = null;
    if (canInteract && hover) {
      orderedCenter.forEach((entry, idx) => {
        if (entry.item === "first_player") return;
        const row = useTwoRows ? Math.floor(idx / perRow) : 0;
        const col = useTwoRows ? idx % perRow : idx;
        const countThisRow = useTwoRows
          ? row === 0
            ? perRow
            : orderedCenter.length - perRow
          : orderedCenter.length;
        const rowW = countThisRow * cTile + (countThisRow - 1) * cGap;
        const rx =
          innerX + Math.floor((innerW - rowW) / 2) + col * (cTile + cGap);
        const ry = useTwoRows
          ? innerY + row * (cTile + 4)
          : innerY + Math.floor((innerH - cTile) / 2);
        if (
          hover.x >= rx &&
          hover.x <= rx + cTile &&
          hover.y >= ry &&
          hover.y <= ry + cTile
        ) {
          hoveredCenterColor = entry.item;
        }
      });
    }

    orderedCenter.forEach((entry, idx) => {
      const row = useTwoRows ? Math.floor(idx / perRow) : 0;
      const col = useTwoRows ? idx % perRow : idx;
      const countThisRow = useTwoRows
        ? row === 0
          ? perRow
          : orderedCenter.length - perRow
        : orderedCenter.length;
      const rowW = countThisRow * cTile + (countThisRow - 1) * cGap;
      const rx =
        innerX + Math.floor((innerW - rowW) / 2) + col * (cTile + cGap);
      const ry = useTwoRows
        ? innerY + row * (cTile + 4)
        : innerY + Math.floor((innerH - cTile) / 2);

      const isSelTile =
        isSelectedCenter &&
        entry.item !== "first_player" &&
        sel?.color === entry.item;
      const isHovTile =
        entry.item !== "first_player" && hoveredCenterColor === entry.item;

      drawAzulTile2D(
        ctx,
        entry.item,
        rx + cTile / 2,
        ry + cTile / 2,
        cTile,
        {
          selected: isSelTile,
          hovered: !isSelTile && isHovTile,
          scale: isSelTile ? 1.1 : isHovTile ? 1.05 : 1,
        }
      );

      if (canInteract && entry.item !== "first_player") {
        hitRegions.push({
          kind: "source_tile",
          x: rx - 2,
          y: ry - 2,
          w: cTile + 4,
          h: cTile + 4,
          source: { kind: "center" },
          color: entry.item,
        });
      }
    });

    if (isSelectedCenter && sel) {
      drawSelectionCountPill(
        ctx,
        centerBox.x + centerBox.w - 42,
        centerBox.y + 12,
        sel.color,
        sel.count,
        display
      );
    }
  }

  ctx.restore();

  return {
    centerPoolPoint: {
      x: centerBox.x + centerBox.w / 2,
      y: centerBox.y + centerBox.h / 2,
    },
    bagCenterPoint,
    arenaTileSize: tileSize,
  };
}

function drawSelectionCountPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: AzulColor,
  count: number,
  display: string
) {
  ctx.save();
  const label = `×${count}`;
  ctx.font = `900 12px ${display}`;
  const tw = ctx.measureText(label).width;
  const pw = tw + 16;
  const ph = 20;
  drawRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 10);
  ctx.fillStyle = AZUL_COLOR_HEX[color];
  ctx.fill();
  ctx.strokeStyle = "#FFF7AE";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy + 0.5);
  ctx.restore();
}

/**
 * Draws the Primary Player Board modeled faithfully after `images/Azul/playerboard.png`:
 * - Distressed cream-marble mat with royal-teal border
 * - Ornate Baroque Nameplate Crest in upper-left staircase space
 * - 5 golden-bordered cream stone Pattern Lines + dark-teal gold-studded arrows
 * - 5×5 Palace Wall with cel-shaded ghost tiles (Standard) or carved stone (Gray)
 * - 7 Turquoise Moorish-Arched Floor Line slots (-1..-3) + Turquoise Bonus Legend (+2/+7/+10)
 */
function drawPrimaryPlayerBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  board: AzulPlayerBoard,
  view: AzulPlayerView,
  viewerSeatNo: number | null,
  sel: SelectedDraft | null,
  hover: { x: number; y: number } | null,
  nowMs: number,
  hitRegions: HitRegion[],
  display: string,
  body: string,
  seatCenters: Map<number, { x: number; y: number }>,
  seatPatternAnchors: Map<string, { x: number; y: number }>,
  seatWallAnchors: Map<string, { x: number; y: number }>,
  seatFloorAnchors: Map<number, { x: number; y: number }>
): number {
  const isCompact = w < 460;
  const isMyBoard = viewerSeatNo === board.seatNo;
  const isMyTurn =
    isMyBoard &&
    view.phase !== "match_over" &&
    view.activeSeatNo === board.seatNo;
  const isStarter = view.nextRoundStarterSeatNo === board.seatNo;
  const isGrayChoice =
    isMyBoard &&
    view.phase === "wall_tiling_choice" &&
    view.pendingWallChoice?.seatNo === board.seatNo;

  seatCenters.set(board.seatNo, { x: x + w / 2, y: y + h / 2 });

  ctx.save();
  // Board drop shadow
  ctx.shadowColor = "rgba(8, 34, 56, 0.28)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  // Warm sunlit cream-marble stone mat (matching playerboard.png)
  const matGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  matGrad.addColorStop(0, "#FCF8EE");
  matGrad.addColorStop(0.55, "#F5ECD8");
  matGrad.addColorStop(1, "#EAE0C6");
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = matGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Crisp royal-teal outer border (golden glow when it's your turn!)
  ctx.strokeStyle = isMyTurn ? "#D97706" : "#0B6E8E";
  ctx.lineWidth = isMyTurn ? 3 : 2.2;
  ctx.stroke();

  // Inner antique gold frame trim
  drawRoundedRect(ctx, x + 4, y + 4, w - 8, h - 8, 10);
  ctx.strokeStyle = "rgba(181, 146, 86, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Subtle top status strip only when a selection or Gray-Wall prompt is active
  const statusBarH = sel || isGrayChoice ? 24 : 0;
  if (statusBarH > 0) {
    drawRoundedRect(ctx, x + 8, y + 6, w - 16, statusBarH, 8);
    ctx.fillStyle = "#0A4A66";
    ctx.fill();
    const prompt = isGrayChoice && view.pendingWallChoice
      ? `✨ Chọn ô sáng ở Hàng ${view.pendingWallChoice.row + 1} trên Tường Xám`
      : sel
        ? `Đã chọn ${sel.count} ${AZUL_COLOR_LABEL_VI[sel.color]} → Chạm Hàng 1–5 hoặc Sàn vỡ bên dưới`
        : "";
    ctx.font = `800 ${isCompact ? 10.5 : 11.5}px ${body}`;
    ctx.fillStyle = "#FEF08A";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, prompt, w - 32), x + w / 2, y + 6 + statusBarH / 2);
  }

  // --- MAIN GRID (PATTERN LINES + DARK-TEAL ARROWS + 5×5 WALL) & BOTTOM ARCH BAR ---
  const padInner = isCompact ? 10 : 14;
  const bottomBarH = isCompact ? 54 : 64;
  const bodyTop = y + statusBarH + (statusBarH > 0 ? 10 : 10);
  const bodyH = Math.max(116, h - statusBarH - bottomBarH - 22);
  const arrowGap = isCompact ? 18 : 26;
  const cellGap = isCompact ? 4 : 6;

  const maxTileByW = Math.floor(
    (w - padInner * 2 - arrowGap - cellGap * 8) / 10
  );
  const maxTileByH = Math.floor((bodyH - cellGap * 4) / 5);
  const tileSize = Math.max(19, Math.min(52, Math.min(maxTileByW, maxTileByH)));

  const halfGridW = tileSize * 5 + cellGap * 4;
  const totalGridW = halfGridW * 2 + arrowGap;
  const totalGridH = tileSize * 5 + cellGap * 4;
  const gridLeftX = x + Math.floor((w - totalGridW) / 2);
  const gridTopY = bodyTop + Math.max(0, Math.floor((bodyH - totalGridH) / 2));
  const wallLeftX = gridLeftX + halfGridW + arrowGap;

  // --- ORNATE PORTUGUESE NAMEPLATE CREST IN TOP-LEFT STAIRCASE TRIANGLE ---
  // Just like `images/Azul/playerboard.png`! Fits cleanly above Pattern Lines 3–5!
  const crestAreaW = tileSize * 3.45;
  const crestAreaH = tileSize * 2.15;
  const crestCx = gridLeftX + crestAreaW * 0.48;
  const crestCy = gridTopY + crestAreaH * 0.48;
  const playerLabel = `${isStarter ? "① " : ""}${board.displayName}`;
  drawAzulCrest2D(
    ctx,
    crestCx,
    crestCy,
    crestAreaW,
    crestAreaH,
    playerLabel,
    `${board.score} điểm`
  );

  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);

  // --- 1) DRAW 5 PATTERN LINES ---
  for (let r = 0; r < 5; r++) {
    const line = board.patternLines[r];
    const rowY = gridTopY + r * (tileSize + cellGap);
    const lineStartX =
      gridLeftX + (5 - line.capacity) * (tileSize + cellGap);
    const lineW =
      line.capacity * tileSize + (line.capacity - 1) * cellGap;

    seatPatternAnchors.set(`${board.seatNo}:${r}`, {
      x: lineStartX + lineW / 2,
      y: rowY + tileSize / 2,
    });

    const isLegalTarget =
      sel !== null && canPlaceColorOnLine(board, sel.color, r);
    const isRowHovered =
      isLegalTarget &&
      hover !== null &&
      hover.x >= lineStartX - 6 &&
      hover.x <= gridLeftX + halfGridW + 4 &&
      hover.y >= rowY - 3 &&
      hover.y <= rowY + tileSize + 3;

    if (sel !== null && isLegalTarget) {
      drawRoundedRect(
        ctx,
        lineStartX - 4,
        rowY - 3,
        lineW + 8,
        tileSize + 6,
        7
      );
      ctx.fillStyle = isRowHovered
        ? "rgba(16, 185, 129, 0.30)"
        : `rgba(16, 185, 129, ${0.14 + pulse * 0.1})`;
      ctx.fill();
      ctx.strokeStyle = isRowHovered ? "#047857" : "#10B981";
      ctx.lineWidth = isRowHovered ? 2.6 : 1.9;
      ctx.stroke();

      hitRegions.push({
        kind: "pattern_line",
        x: lineStartX - 6,
        y: rowY - 3,
        w: lineW + 12,
        h: tileSize + 6,
        lineIdx: r,
      });
    }

    const previewAdd =
      isLegalTarget && sel
        ? Math.min(line.capacity - line.count, sel.count)
        : 0;
    const previewOverflow =
      isLegalTarget && sel ? Math.max(0, sel.count - previewAdd) : 0;

    for (let s = 0; s < line.capacity; s++) {
      const slotX =
        gridLeftX + halfGridW - (s + 1) * tileSize - s * cellGap;
      const slotCx = slotX + tileSize / 2;
      const slotCy = rowY + tileSize / 2;

      // Golden-bordered cream stone square matching playerboard.png
      drawRoundedRect(ctx, slotX, rowY, tileSize, tileSize, tileSize * 0.12);
      ctx.fillStyle =
        sel && !isLegalTarget
          ? "rgba(180, 170, 152, 0.4)"
          : "rgba(232, 220, 198, 0.85)";
      ctx.fill();
      ctx.strokeStyle =
        sel && !isLegalTarget
          ? "rgba(160, 145, 120, 0.45)"
          : "#B98B3E";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (s < line.count && line.color) {
        drawAzulTile2D(ctx, line.color, slotCx, slotCy, tileSize - 2, {
          alpha: sel && !isLegalTarget ? 0.52 : 1,
        });
      } else if (
        isLegalTarget &&
        sel &&
        s >= line.count &&
        s < line.count + previewAdd
      ) {
        drawAzulTile2D(ctx, sel.color, slotCx, slotCy, tileSize - 2, {
          alpha: isRowHovered ? 0.82 : 0.46,
          shadow: false,
        });
      }
    }

    if (isLegalTarget && previewOverflow > 0 && lineStartX - x > 38) {
      ctx.save();
      ctx.font = `900 10px ${body}`;
      ctx.fillStyle = "#B91C1C";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `+${previewOverflow} sàn`,
        lineStartX - 8,
        rowY + tileSize / 2
      );
      ctx.restore();
    }

    // Authentic dark-teal triangular arrow pointer with golden stud (matching playerboard.png!)
    const arrowLeft = gridLeftX + halfGridW + 4;
    const arrowRight = wallLeftX - 4;
    const arrowCy = rowY + tileSize / 2;
    const arrowHalfH = Math.min(11, tileSize * 0.34);
    const lineComplete = line.count >= line.capacity;

    ctx.beginPath();
    ctx.moveTo(arrowLeft, arrowCy - arrowHalfH);
    ctx.lineTo(arrowRight, arrowCy);
    ctx.lineTo(arrowLeft, arrowCy + arrowHalfH);
    ctx.closePath();
    ctx.fillStyle = lineComplete ? "#D97706" : "#092D42";
    ctx.fill();
    ctx.strokeStyle = "#19A4C4";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Small golden stud pearl inside triangle
    ctx.beginPath();
    ctx.arc(
      arrowLeft + (arrowRight - arrowLeft) * 0.32,
      arrowCy,
      Math.max(2, arrowHalfH * 0.24),
      0,
      Math.PI * 2
    );
    ctx.fillStyle = "#FCD34D";
    ctx.fill();
  }

  // --- 2) DRAW 5×5 PALACE WALL ---
  // Recessed stone wall panel frame behind the 5x5 grid
  drawRoundedRect(
    ctx,
    wallLeftX - 4,
    gridTopY - 4,
    halfGridW + 8,
    totalGridH + 8,
    8
  );
  ctx.fillStyle = "rgba(181, 146, 86, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "rgba(181, 146, 86, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const cellX = wallLeftX + c * (tileSize + cellGap);
      const cellY = gridTopY + r * (tileSize + cellGap);
      const cellCx = cellX + tileSize / 2;
      const cellCy = cellY + tileSize / 2;

      seatWallAnchors.set(`${board.seatNo}:${r}:${c}`, {
        x: cellCx,
        y: cellCy,
      });

      const isValidGrayChoice =
        isGrayChoice &&
        view.pendingWallChoice !== null &&
        view.pendingWallChoice.row === r &&
        view.pendingWallChoice.validCols.includes(c);

      drawRoundedRect(ctx, cellX, cellY, tileSize, tileSize, tileSize * 0.12);
      ctx.fillStyle = isValidGrayChoice
        ? `rgba(250, 204, 21, ${0.28 + pulse * 0.2})`
        : "rgba(232, 220, 198, 0.65)";
      ctx.fill();
      ctx.strokeStyle = isValidGrayChoice ? "#D97706" : "#C49A4C";
      ctx.lineWidth = isValidGrayChoice ? 2.4 : 1.2;
      ctx.stroke();

      const placed = board.wall[r][c];
      if (placed) {
        drawAzulTile2D(ctx, placed, cellCx, cellCy, tileSize - 2);
      } else if (view.config.boardVariant === "standard") {
        drawAzulTile2D(
          ctx,
          AZUL_STANDARD_WALL[r][c],
          cellCx,
          cellCy,
          tileSize - 3,
          { ghost: true, alpha: 0.36 }
        );
      } else if (isValidGrayChoice && view.pendingWallChoice) {
        drawAzulTile2D(
          ctx,
          view.pendingWallChoice.color,
          cellCx,
          cellCy,
          tileSize - 3,
          { alpha: 0.6, shadow: false }
        );
        hitRegions.push({
          kind: "wall_cell",
          x: cellX,
          y: cellY,
          w: tileSize,
          h: tileSize,
          row: r,
          col: c,
        });
      }
    }
  }

  // --- 3) BOTTOM BAR: 7 TURQUOISE MOORISH FLOOR ARCHES + BONUS LEGEND ---
  const showLegend = !isCompact && w >= 520;
  const legendW = showLegend ? Math.min(185, Math.floor(w * 0.25)) : 0;
  const bottomY = y + h - bottomBarH - 6;
  const floorAvailW = w - padInner * 2 - (showLegend ? legendW + 10 : 0);
  const floorSlotCount = AZUL_FLOOR_PENALTIES.length;
  const archGap = isCompact ? 3 : 6;
  const archW = Math.min(
    isCompact ? 48 : 60,
    Math.floor((floorAvailW - archGap * (floorSlotCount - 1)) / floorSlotCount)
  );
  const floorTotalW =
    archW * floorSlotCount + archGap * (floorSlotCount - 1);
  const floorStartX = showLegend
    ? x + padInner
    : x + Math.floor((w - floorTotalW) / 2);

  seatFloorAnchors.set(board.seatNo, {
    x: floorStartX + floorTotalW / 2,
    y: bottomY + bottomBarH / 2,
  });

  const isFloorHovered =
    sel !== null &&
    hover !== null &&
    hover.x >= floorStartX - 4 &&
    hover.x <= floorStartX + floorTotalW + 4 &&
    hover.y >= bottomY &&
    hover.y <= bottomY + bottomBarH;

  if (sel) {
    hitRegions.push({
      kind: "floor_line",
      x: floorStartX - 4,
      y: bottomY,
      w: floorTotalW + 8,
      h: bottomBarH,
    });
  }

  AZUL_FLOOR_PENALTIES.forEach((pen, i) => {
    const ax = floorStartX + i * (archW + archGap);
    drawAzulFloorArch2D(
      ctx,
      ax,
      bottomY,
      archW,
      bottomBarH,
      String(pen),
      board.floorLine[i],
      {
        clickable: sel !== null,
        hovered: isFloorHovered,
      }
    );
  });

  if (showLegend) {
    drawAzulBonusLegend2D(
      ctx,
      x + w - padInner - legendW,
      bottomY + 2,
      legendW,
      bottomBarH - 2
    );
  }

  ctx.restore();
  return tileSize;
}
