"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  type HitRegion,
} from "@/canvas/engine";
import {
  getTsuroTile,
  rotatedPartner,
  type TsuroCommand,
  type TsuroMoveTrace,
  type TsuroPlayerView,
  type TsuroTilePlacement,
} from "@/cartridges/tsuro";
import {
  drawTsuroTileBack2D,
  drawTsuroTileSprite2D,
} from "@/canvas/tsuro-art";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

const SEAT_COLORS = [
  "#f59e0b",
  "#38bdf8",
  "#f43f5e",
  "#22c55e",
  "#a855f7",
  "#fb923c",
  "#2dd4bf",
  "#e879f9",
];
const BOARD_N = 6;

interface TsuroCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: TsuroPlayerView | null;
  soundEnabled?: boolean;
  onDispatchCommand: (cmd: TsuroCommand) => void;
}

function portPoint(x: number, y: number, s: number, port: number) {
  const a = 0.32;
  const b = 0.68;
  switch (port) {
    case 0:
      return { x: x + a * s, y };
    case 1:
      return { x: x + b * s, y };
    case 2:
      return { x: x + s, y: y + a * s };
    case 3:
      return { x: x + s, y: y + b * s };
    case 4:
      return { x: x + b * s, y: y + s };
    case 5:
      return { x: x + a * s, y: y + s };
    case 6:
      return { x, y: y + b * s };
    default:
      return { x, y: y + a * s };
  }
}

function drawPathTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  placement: TsuroTilePlacement,
  opts: { selected?: boolean; dim?: boolean; preview?: boolean } = {}
) {
  const tile = getTsuroTile(placement.tileId);
  const r = Math.max(2, s * 0.09);
  ctx.save();
  if (opts.preview) ctx.globalAlpha = 0.72;

  // Tile art from the sprite sheet, clipped to a rounded tile face
  drawRoundedRect(ctx, x, y, s, s, r);
  ctx.save();
  ctx.clip();
  const drewSprite = drawTsuroTileSprite2D(
    ctx,
    placement.tileId,
    x + s / 2,
    y + s / 2,
    s,
    placement.rotation
  );
  ctx.restore();

  if (drewSprite) {
    if (opts.dim) {
      drawRoundedRect(ctx, x, y, s, s, r);
      ctx.fillStyle = "rgba(15, 23, 42, 0.5)";
      ctx.fill();
    }
  } else {
    // Procedural fallback while the sprite sheet is still loading
    drawRoundedRect(ctx, x, y, s, s, r);
    ctx.fillStyle = opts.dim ? "#c9c2ae" : "#f5ecd7";
    ctx.fill();

    const cx = x + s / 2;
    const cy = y + s / 2;
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = Math.max(1.4, s * 0.07);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let p = 0; p < 8; p++) {
      const q = rotatedPartner(tile, placement.rotation, p);
      if (p >= q) continue;
      const a = portPoint(x, y, s, p);
      const b = portPoint(x, y, s, q);
      const c1x = a.x + (cx - a.x) * 0.62;
      const c1y = a.y + (cy - a.y) * 0.62;
      const c2x = b.x + (cx - b.x) * 0.62;
      const c2y = b.y + (cy - b.y) * 0.62;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, b.x, b.y);
      ctx.stroke();
    }
  }

  drawRoundedRect(ctx, x, y, s, s, r);
  ctx.strokeStyle = opts.selected ? "#fbbf24" : "#0f172a";
  ctx.lineWidth = opts.selected ? Math.max(2.5, s * 0.05) : Math.max(1, s * 0.022);
  ctx.stroke();
  ctx.restore();
}

function drawDrawPile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  count: number,
  sansFont: string
) {
  const r = Math.max(3, size * 0.11);
  const off = size * 0.085;
  // Two stacked card backs behind the top tile
  for (let i = 2; i >= 1; i--) {
    const o = off * i;
    drawRoundedRect(ctx, x + o, y + o, size, size, r);
    ctx.fillStyle = "#3b2412";
    ctx.fill();
    ctx.strokeStyle = "#150c05";
    ctx.lineWidth = Math.max(1, size * 0.022);
    ctx.stroke();
  }
  // Top card: dragon tile back from the sprite sheet
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, r);
  ctx.clip();
  if (!drawTsuroTileBack2D(ctx, x + size / 2, y + size / 2, size)) {
    ctx.fillStyle = "#7c4a1e";
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
  drawRoundedRect(ctx, x, y, size, size, r);
  ctx.strokeStyle = "#1f1309";
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.stroke();
  // Count label under the pile
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${Math.max(9, Math.min(11, Math.round(size * 0.2)))}px ${sansFont}`;
  ctx.fillStyle = "#94d3e6";
  ctx.fillText(
    `Chồng: ${count}`,
    x + (size + off * 2) / 2,
    y + size + off * 2 + Math.max(9, size * 0.16)
  );
}

function drawPawn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cellSize: number,
  color: string,
  label: string,
  active: boolean
) {
  const r = Math.max(6, cellSize * 0.14);
  if (active) {
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(251, 191, 36, 0.35)";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = `900 ${Math.round(r * 1.05)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y + 0.5);
}

interface MoveSegment {
  a: { x: number; y: number };
  b: { x: number; y: number };
  /** Cell center for curved in-tile strokes; undefined for straight runs */
  cx?: number;
  cy?: number;
  /** True for the final slide off the board when the pawn is eliminated */
  fade: boolean;
}

function buildMoveSegments(
  move: TsuroMoveTrace,
  boardX: number,
  boardY: number,
  cell: number
): MoveSegment[] {
  const path = move.path;
  const segs: MoveSegment[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const p0 = path[i];
    const p1 = path[i + 1];
    const a = portPoint(boardX + p0.col * cell, boardY + p0.row * cell, cell, p0.port);
    const b = portPoint(boardX + p1.col * cell, boardY + p1.row * cell, cell, p1.port);
    if (Math.hypot(b.x - a.x, b.y - a.y) < Math.max(1, cell * 0.03)) continue;
    if (p0.row === p1.row && p0.col === p1.col) {
      segs.push({
        a,
        b,
        cx: boardX + p0.col * cell + cell / 2,
        cy: boardY + p0.row * cell + cell / 2,
        fade: false,
      });
    } else {
      segs.push({ a, b, fade: false });
    }
  }
  if (!move.alive && segs.length > 0) {
    // Slide out past the board edge and fade away
    const last = segs[segs.length - 1].b;
    const dx = last.x - (boardX + (BOARD_N * cell) / 2);
    const dy = last.y - (boardY + (BOARD_N * cell) / 2);
    const len = Math.hypot(dx, dy) || 1;
    segs.push({
      a: last,
      b: {
        x: last.x + (dx / len) * cell * 0.55,
        y: last.y + (dy / len) * cell * 0.55,
      },
      fade: true,
    });
  }
  return segs;
}

/** Position of a moving pawn at progress t (0..1) along its trace */
function sampleMove(
  move: TsuroMoveTrace,
  boardX: number,
  boardY: number,
  cell: number,
  t: number
): { x: number; y: number; alpha: number } | null {
  const path = move.path;
  if (path.length === 0) return null;
  const segs = buildMoveSegments(move, boardX, boardY, cell);
  if (segs.length === 0) {
    const p = portPoint(boardX + path[0].col * cell, boardY + path[0].row * cell, cell, path[0].port);
    return { x: p.x, y: p.y, alpha: 1 };
  }
  const pos = Math.max(0, Math.min(0.999999, t)) * segs.length;
  const idx = Math.min(segs.length - 1, Math.floor(pos));
  const local = Math.max(0, Math.min(1, pos - idx));
  const s = local * local * (3 - 2 * local);
  const seg = segs[idx];
  let x: number;
  let y: number;
  if (seg.cx !== undefined && seg.cy !== undefined) {
    // Same curve shape used to draw the tile paths
    const c1x = seg.a.x + (seg.cx - seg.a.x) * 0.62;
    const c1y = seg.a.y + (seg.cy - seg.a.y) * 0.62;
    const c2x = seg.b.x + (seg.cx - seg.b.x) * 0.62;
    const c2y = seg.b.y + (seg.cy - seg.b.y) * 0.62;
    const u = 1 - s;
    x = u * u * u * seg.a.x + 3 * u * u * s * c1x + 3 * u * s * s * c2x + s * s * s * seg.b.x;
    y = u * u * u * seg.a.y + 3 * u * u * s * c1y + 3 * u * s * s * c2y + s * s * s * seg.b.y;
  } else {
    x = seg.a.x + (seg.b.x - seg.a.x) * s;
    y = seg.a.y + (seg.b.y - seg.a.y) * s;
  }
  return { x, y, alpha: seg.fade ? 1 - s : 1 };
}

export function TsuroCanvas({
  mode,
  viewerSeatNo,
  playerView,
  onDispatchCommand,
}: TsuroCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const lastAnimSeqRef = useRef<number>(-1);
  const animRef = useRef<{
    seq: number;
    startMs: number;
    durationMs: number;
    moves: TsuroMoveTrace[];
  } | null>(null);
  const selectedRef = useRef<{ tileId: string | null; rotation: number }>({
    tileId: null,
    rotation: 0,
  });
  const stateRef = useRef({
    mode,
    viewerSeatNo,
    playerView,
    onDispatchCommand,
  });
  stateRef.current = { mode, viewerSeatNo, playerView, onDispatchCommand };

  // Reset local selection when the turn, viewer or hand changes
  const handKey = playerView?.seats.find((s) => s.seatNo === viewerSeatNo)?.hand?.join(",") ?? "";
  useEffect(() => {
    const sel = selectedRef.current;
    if (!sel.tileId) return;
    const hand = playerView?.seats.find((s) => s.seatNo === viewerSeatNo)?.hand;
    const isActive = viewerSeatNo !== null && playerView?.activeSeatNo === viewerSeatNo;
    if (
      !hand ||
      !hand.includes(sel.tileId) ||
      !isActive ||
      playerView?.step !== "Playing"
    ) {
      sel.tileId = null;
      sel.rotation = 0;
    }
  }, [playerView?.activeSeatNo, playerView?.step, viewerSeatNo, handKey, playerView]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = Math.max(1, wrap.clientWidth);
      height = Math.max(1, wrap.clientHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const { mode: m, viewerSeatNo: vSeat, playerView: view } = stateRef.current;
      const fonts = getCanvasFontFamilies();
      const W = width;
      const H = height;
      const hits: HitRegion[] = [];

      // Background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#0b1f2a");
      bg.addColorStop(1, "#0f2f3d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const headerH = 36;
      // Reserve a strip under the header for the last-move line and a bottom
      // strip for the turn prompt so text never sits on top of the board.
      const topBand = headerH + 18;
      const bottomPromptBand = 20;

      // Layout
      const sideLayout = W > H * 1.15;
      let boardSize = 0;
      let boardX = 0;
      let boardY = 0;
      let pile: { x: number; y: number; size: number; footprint: number } | null = null;
      let handBtnH = 24;
      const handBtnGap = 4;
      const handTiles: { tileId: string; x: number; y: number; size: number }[] = [];
      const seatNoToColor = new Map<number, string>();
      const seatNoToLabel = new Map<number, string>();

      if (m === "lobby" || !view) {
        boardSize = Math.min(W - 32, H - headerH - 32);
        boardX = (W - boardSize) / 2;
        boardY = headerH + (H - headerH - boardSize) / 2;
      } else {
        const seatIndex = new Map<number, number>();
        view.seats.forEach((s, i) => {
          seatIndex.set(s.seatNo, i);
          seatNoToColor.set(s.seatNo, SEAT_COLORS[i % SEAT_COLORS.length]);
          seatNoToLabel.set(s.seatNo, String(i + 1));
        });

        const viewerSeat = view.seats.find((s) => s.seatNo === vSeat);
        const hand = viewerSeat?.hand ?? [];
        const isMyTurn =
          view.step === "Playing" && vSeat !== null && view.activeSeatNo === vSeat;

        if (sideLayout) {
          const maxBoard = Math.min(
            H - topBand - bottomPromptBand - 6,
            W * 0.62
          );
          boardSize = Math.max(120, Math.floor(maxBoard));
          boardX = 10;
          boardY = topBand + Math.max(0, (H - topBand - bottomPromptBand - boardSize) / 2);
          const handAreaX = boardX + boardSize + 14;
          const handAreaW = W - handAreaX - 10;
          // Draw pile sits at the top-right of the side panel
          const pileSize = Math.max(
            40,
            Math.min(80, Math.floor(handAreaW * 0.15), Math.floor(H * 0.22))
          );
          const footprint = pileSize * 1.17;
          pile = { x: W - 12 - footprint, y: topBand + 4, size: pileSize, footprint };
          const handBoxW = Math.max(80, handAreaW - footprint - 18);
          const labelSpace = 20;
          const availH = H - topBand - bottomPromptBand - labelSpace - 4;
          const tileSize = Math.max(
            44,
            Math.min(126, (handBoxW - 16) / 3 - 8, availH - handBtnGap - 26)
          );
          handBtnH = Math.max(20, Math.min(26, Math.round(tileSize * 0.26)));
          const blockH = tileSize + handBtnGap + handBtnH;
          const totalW = hand.length * tileSize + (hand.length - 1) * 10;
          const startX = handAreaX + Math.max(0, (handBoxW - totalW) / 2);
          const ty =
            topBand +
            labelSpace +
            Math.max(0, (H - topBand - bottomPromptBand - labelSpace - blockH) / 2);
          hand.forEach((tileId, i) => {
            handTiles.push({ tileId, x: startX + i * (tileSize + 10), y: ty, size: tileSize });
          });
        } else {
          const bottomReserve = Math.max(96, Math.min(150, H * 0.22));
          boardSize = Math.max(
            120,
            Math.min(W - 20, H - topBand - bottomReserve - 10)
          );
          boardX = (W - boardSize) / 2;
          boardY = topBand + Math.max(2, (H - topBand - bottomReserve - boardSize) / 2);
          // Draw pile sits to the right of the hand row
          const pileSize = 52;
          const footprint = pileSize * 1.17;
          const handBoxW = Math.max(160, W - 16 - footprint - 12);
          const labelSpace = 18;
          handBtnH = 24;
          const tileSize = Math.max(
            44,
            Math.min(
              handBoxW / 3 - 8,
              112,
              bottomReserve - labelSpace - handBtnGap - handBtnH - 14
            )
          );
          const blockH = tileSize + handBtnGap + handBtnH;
          const totalW = hand.length * tileSize + (hand.length - 1) * 10;
          const startX = 8 + Math.max(0, (handBoxW - totalW) / 2);
          const ty =
            H -
            bottomReserve +
            labelSpace +
            Math.max(0, (bottomReserve - labelSpace - blockH - 4) / 2);
          hand.forEach((tileId, i) => {
            handTiles.push({ tileId, x: startX + i * (tileSize + 10), y: ty, size: tileSize });
          });
          pile = {
            x: W - 8 - footprint,
            y: ty + (tileSize - pileSize) / 2,
            size: pileSize,
            footprint,
          };
        }
      }

      const cell = boardSize / BOARD_N;

      // Start a pawn-walk animation whenever a new move arrives
      const lastMove = m === "match" && view ? view.lastMove : null;
      if (m === "match" && view) {
        const seq = lastMove?.seq ?? 0;
        if (lastAnimSeqRef.current === -1) {
          lastAnimSeqRef.current = seq;
        } else if (seq !== lastAnimSeqRef.current) {
          lastAnimSeqRef.current = seq;
          if (lastMove && lastMove.moves.length > 0) {
            const maxPts = Math.max(...lastMove.moves.map((mv) => mv.path.length));
            const hasDeath = lastMove.moves.some((mv) => !mv.alive);
            animRef.current = {
              seq,
              startMs: now,
              durationMs:
                Math.min(1500, Math.max(500, (maxPts - 1) * 300)) +
                (hasDeath ? 300 : 0),
              moves: lastMove.moves,
            };
          } else {
            animRef.current = null;
          }
        }
      } else {
        lastAnimSeqRef.current = -1;
        animRef.current = null;
      }
      let activeAnim = animRef.current;
      if (activeAnim && now >= activeAnim.startMs + activeAnim.durationMs) {
        animRef.current = null;
        activeAnim = null;
      }
      const animT = activeAnim
        ? (now - activeAnim.startMs) / activeAnim.durationMs
        : 0;
      const popT =
        activeAnim && lastMove
          ? Math.min(1, (now - activeAnim.startMs) / 380)
          : 1;

      // Board frame
      drawRoundedRect(ctx, boardX - 5, boardY - 5, boardSize + 10, boardSize + 10, 10);
      ctx.fillStyle = "#0a1922";
      ctx.fill();
      ctx.strokeStyle = "#1e4a5c";
      ctx.lineWidth = 2;
      ctx.stroke();

      const board = view?.board ?? new Array<TsuroTilePlacement | null>(36).fill(null);
      for (let r = 0; r < BOARD_N; r++) {
        for (let c = 0; c < BOARD_N; c++) {
          const x = boardX + c * cell;
          const y = boardY + r * cell;
          drawRoundedRect(ctx, x + 1, y + 1, cell - 2, cell - 2, Math.max(2, cell * 0.06));
          ctx.fillStyle = "#173b4a";
          ctx.fill();
          const placement = board[r * BOARD_N + c];
          if (placement) {
            const isNewTile =
              activeAnim && lastMove && r === lastMove.row && c === lastMove.col;
            if (isNewTile) {
              // Pop-in: the freshly placed tile settles from slightly larger
              const eased = 1 - Math.pow(1 - popT, 3);
              const ts = (cell - 2) * (1.2 - 0.2 * eased);
              ctx.save();
              ctx.globalAlpha = 0.35 + 0.65 * eased;
              drawPathTile(
                ctx,
                x + 1 + (cell - 2 - ts) / 2,
                y + 1 + (cell - 2 - ts) / 2,
                ts,
                placement
              );
              ctx.restore();
            } else {
              drawPathTile(ctx, x + 1, y + 1, cell - 2, placement);
            }
          }
        }
      }

      if (m === "match" && view) {
        const isMyTurn =
          view.step === "Playing" &&
          viewerSeatNo !== null &&
          view.activeSeatNo === viewerSeatNo;
        const sel = selectedRef.current;
        const selectedLegal = sel.tileId
          ? view.legalMoves.find((lm) => lm.tileId === sel.tileId)
          : undefined;
        const front = view.activeFrontCell;
        const pulse = 0.55 + 0.45 * Math.sin(now / 260);

        // Highlight active front cell
        if (front && cell > 0) {
          const fx = boardX + front.col * cell;
          const fy = boardY + front.row * cell;
          drawRoundedRect(ctx, fx + 1, fy + 1, cell - 2, cell - 2, Math.max(2, cell * 0.06));
          ctx.fillStyle = isMyTurn
            ? `rgba(251, 191, 36, ${0.16 + 0.14 * pulse})`
            : "rgba(148, 163, 184, 0.14)";
          ctx.fill();
          ctx.strokeStyle = isMyTurn ? "#fbbf24" : "#94a3b8";
          ctx.lineWidth = isMyTurn ? 2.5 + pulse * 1.5 : 1.5;
          ctx.stroke();
          if (isMyTurn && sel.tileId && selectedLegal && selectedLegal.rotations.includes(sel.rotation)) {
            drawPathTile(ctx, fx + 1, fy + 1, cell - 2, { tileId: sel.tileId, rotation: sel.rotation }, { preview: true, selected: true });
            hits.push({
              id: "tsuro-front",
              shape: "rect",
              x: fx,
              y: fy,
              width: cell,
              height: cell,
              cursor: "pointer",
            });
          }
        }

        // Pawns (moving ones are drawn along their trace below)
        const movingSeats = new Set<number>();
        if (activeAnim) {
          for (const mv of activeAnim.moves) movingSeats.add(mv.seatNo);
        }
        for (const pawn of view.pawns) {
          if (!pawn.alive) continue;
          if (movingSeats.has(pawn.seatNo)) continue;
          const active = pawn.seatNo === view.activeSeatNo && view.step === "Playing";
          const px = boardX + pawn.col * cell + cell / 2;
          const py = boardY + pawn.row * cell + cell / 2;
          const pp = portPoint(boardX + pawn.col * cell, boardY + pawn.row * cell, cell, pawn.port);
          // Resting pawns sit on the tile port; start pawns (empty cell) sit at the mark
          const onTile = board[pawn.row * BOARD_N + pawn.col] !== null;
          const x = onTile ? pp.x + (px - pp.x) * 0.16 : pp.x + (px - pp.x) * 0.1;
          const y = onTile ? pp.y + (py - pp.y) * 0.16 : pp.y + (py - pp.y) * 0.1;
          drawPawn(
            ctx,
            x,
            y,
            cell,
            seatNoToColor.get(pawn.seatNo) ?? "#f59e0b",
            seatNoToLabel.get(pawn.seatNo) ?? "?",
            active
          );
        }
        if (activeAnim) {
          for (const mv of activeAnim.moves) {
            const pt = sampleMove(mv, boardX, boardY, cell, animT);
            if (!pt) continue;
            ctx.save();
            ctx.globalAlpha = pt.alpha;
            drawPawn(
              ctx,
              pt.x,
              pt.y,
              cell,
              seatNoToColor.get(mv.seatNo) ?? "#f59e0b",
              seatNoToLabel.get(mv.seatNo) ?? "?",
              false
            );
            ctx.restore();
          }
        }

        // Hand tiles
        const viewerSeat = view.seats.find((s) => s.seatNo === viewerSeatNo);
        const hand = viewerSeat?.hand ?? [];
        if (hand.length > 0) {
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.font = `800 11px ${fonts.sans}`;
          ctx.fillStyle = "#94d3e6";
          const labelY = sideLayout
            ? handTiles[0]?.y !== undefined
              ? handTiles[0].y - 20
              : headerH
            : (handTiles[0]?.y ?? H - 30) - 18;
          const labelText = isMyTurn
            ? "TAY BÀI CỦA BẠN — chạm để chọn mảnh"
            : "TAY BÀI CỦA BẠN";
          ctx.fillText(labelText, sideLayout ? (boardX + boardSize + 14 + W - 10) / 2 : W / 2, labelY);

          for (const ht of handTiles) {
            const legal = isMyTurn
              ? view.legalMoves.find((lm) => lm.tileId === ht.tileId)
              : undefined;
            const selected = sel.tileId === ht.tileId;
            const rot = selected ? sel.rotation : (legal?.rotations[0] ?? 0);
            drawPathTile(
              ctx,
              ht.x,
              ht.y,
              ht.size,
              { tileId: ht.tileId, rotation: rot },
              { selected, dim: isMyTurn && !legal, preview: isMyTurn && !legal }
            );
            if (isMyTurn && legal) {
              hits.push({
                id: `tsuro-hand-${ht.tileId}`,
                shape: "rect",
                x: ht.x - 3,
                y: ht.y - 3,
                width: ht.size + 6,
                height: ht.size + 6,
                cursor: "pointer",
              });
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              if (selected) {
                // Current angle badge on the selected tile corner
                const badgeW = Math.max(26, ht.size * 0.34);
                const badgeH = Math.max(14, ht.size * 0.2);
                drawRoundedRect(
                  ctx,
                  ht.x + ht.size - badgeW - 3,
                  ht.y + 3,
                  badgeW,
                  badgeH,
                  badgeH / 2
                );
                ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
                ctx.fill();
                ctx.strokeStyle = "#fbbf24";
                ctx.lineWidth = 1;
                ctx.stroke();
                ctx.fillStyle = "#fde68a";
                ctx.font = `900 ${Math.max(8, Math.min(11, Math.round(badgeH * 0.62)))}px ${fonts.sans}`;
                ctx.fillText(
                  `${rot * 90}°`,
                  ht.x + ht.size - badgeW / 2 - 3,
                  ht.y + 3 + badgeH / 2 + 0.5
                );

                // Rotate / Place buttons only under the selected tile
                const btnY = ht.y + ht.size + handBtnGap;
                const btnW = (ht.size - 4) / 2;
                const btnFont = `900 ${Math.max(8, Math.min(11, Math.round(handBtnH * 0.48)))}px ${fonts.sans}`;

                drawRoundedRect(ctx, ht.x, btnY, btnW, handBtnH, 6);
                ctx.fillStyle = "#f59e0b";
                ctx.fill();
                ctx.strokeStyle = "#fde68a";
                ctx.lineWidth = 1.4;
                ctx.stroke();
                ctx.fillStyle = "#1c1917";
                ctx.font = btnFont;
                ctx.fillText("XOAY", ht.x + btnW / 2, btnY + handBtnH / 2 + 0.5, btnW - 4);
                hits.push({
                  id: `tsuro-rot-${ht.tileId}`,
                  shape: "rect",
                  x: ht.x,
                  y: btnY,
                  width: btnW + 1,
                  height: handBtnH,
                  cursor: "pointer",
                });

                const placeX = ht.x + btnW + 4;
                drawRoundedRect(ctx, placeX, btnY, btnW, handBtnH, 6);
                ctx.fillStyle = "#10b981";
                ctx.fill();
                ctx.strokeStyle = "#064e3b";
                ctx.lineWidth = 1.4;
                ctx.stroke();
                ctx.fillStyle = "#052e16";
                ctx.font = btnFont;
                ctx.fillText("ĐẶT", placeX + btnW / 2, btnY + handBtnH / 2 + 0.5, btnW - 4);
                hits.push({
                  id: `tsuro-place-${ht.tileId}`,
                  shape: "rect",
                  x: placeX - 1,
                  y: btnY,
                  width: btnW + 1,
                  height: handBtnH,
                  cursor: "pointer",
                });
              }
            }
          }
        }

        // Header
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        drawRoundedRect(ctx, 10, 6, 74, 24, 7);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = `900 13px ${fonts.sans}`;
        ctx.fillText("TSURO", 20, 18.5);

        const activeSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
        ctx.font = `800 12px ${fonts.sans}`;
        ctx.fillStyle = "#e0f2fe";
        const status =
          view.step === "Finished"
            ? "Ván đấu kết thúc"
            : `Lượt ${view.turnNumber} • ${activeSeat?.displayName ?? "?"}${isMyTurn ? " (Bạn)" : ""}`;
        ctx.fillText(status, 92, 18, Math.max(80, W - 210));

        // Draw pile (tile backs) in the side panel / beside the hand
        if (pile) {
          drawDrawPile(ctx, pile.x, pile.y, pile.size, view.deckCount, fonts.sans);
        }

        // Prompt line above hand / below board
        let prompt = "";
        if (view.step === "Finished") {
          prompt = "Ván đấu đã kết thúc";
        } else if (isMyTurn) {
          if (!sel.tileId) {
            prompt = "Chọn 1 mảnh đường trên tay";
          } else if (selectedLegal && selectedLegal.rotations.length > 1) {
            prompt = "Nhấn XOAY để đổi hướng • ĐẶT hoặc chạm ô vàng để đặt";
          } else {
            prompt = "Nhấn ĐẶT hoặc chạm ô vàng để đặt mảnh đường";
          }
        } else {
          prompt = `Đang chờ ${activeSeat?.displayName ?? "đối thủ"} đặt mảnh...`;
        }
        ctx.textAlign = "center";
        ctx.font = `800 11.5px ${fonts.sans}`;
        ctx.fillStyle = isMyTurn ? "#fde68a" : "#bae6fd";
        const promptY = sideLayout ? H - 10 : boardY + boardSize + 10;
        if (!sideLayout || promptY < H - 4) {
          ctx.fillText(prompt, sideLayout ? boardX + boardSize / 2 : W / 2, promptY, W - 16);
        }

        // Last move toast text in the strip under the header
        if (view.lastMove) {
          ctx.font = `700 10.5px ${fonts.sans}`;
          ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(
            view.lastMove.textVi,
            sideLayout ? boardX + boardSize / 2 : W / 2,
            headerH + 10,
            Math.max(80, sideLayout ? boardSize + 20 : W - 16)
          );
        }
      } else {
        // Lobby visual
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#e0f2fe";
        ctx.font = `900 ${Math.max(16, Math.min(28, W * 0.045))}px ${fonts.sans}`;
        ctx.fillText("TSURO: ĐƯỜNG ĐI", W / 2, boardY + boardSize / 2 - 8);
        ctx.font = `700 12px ${fonts.sans}`;
        ctx.fillStyle = "#94d3e6";
        ctx.fillText("6×6 • 35 mảnh đường • 2–8 người chơi", W / 2, boardY + boardSize / 2 + 16);
      }

      hitRegionsRef.current = hits;
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const handlePointer = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ev.clientX - rect.left;
    const py = ev.clientY - rect.top;
    // Ignore taps while pawns are still walking from the previous move
    if (animRef.current) return;
    const hit = findHitRegionAtPoint(hitRegionsRef.current, px, py);
    if (!hit) return;
    const view = stateRef.current.playerView;
    const vSeat = stateRef.current.viewerSeatNo;
    if (!view || view.step !== "Playing" || vSeat === null || view.activeSeatNo !== vSeat) return;
    const sel = selectedRef.current;

    if (hit.id.startsWith("tsuro-place-")) {
      const tileId = hit.id.slice("tsuro-place-".length);
      const legal = view.legalMoves.find((m) => m.tileId === tileId);
      if (!legal || legal.rotations.length === 0) return;
      const rotation =
        sel.tileId === tileId && legal.rotations.includes(sel.rotation)
          ? sel.rotation
          : legal.rotations[0];
      stateRef.current.onDispatchCommand({
        type: "PLACE_TILE",
        tileId,
        rotation,
      });
      sel.tileId = null;
      sel.rotation = 0;
      return;
    }

    if (hit.id.startsWith("tsuro-rot-")) {
      const tileId = hit.id.slice("tsuro-rot-".length);
      const legal = view.legalMoves.find((m) => m.tileId === tileId);
      if (!legal || legal.rotations.length === 0) return;
      if (sel.tileId !== tileId) {
        sel.tileId = tileId;
        sel.rotation = legal.rotations[0];
        return;
      }
      if (legal.rotations.length > 1) {
        const idx = legal.rotations.indexOf(sel.rotation);
        sel.rotation = legal.rotations[(idx + 1) % legal.rotations.length];
      }
      return;
    }

    if (hit.id.startsWith("tsuro-hand-")) {
      const tileId = hit.id.slice("tsuro-hand-".length);
      const legal = view.legalMoves.find((m) => m.tileId === tileId);
      if (!legal || legal.rotations.length === 0) return;
      if (sel.tileId !== tileId) {
        sel.tileId = tileId;
        sel.rotation = legal.rotations[0];
        return;
      }
      if (legal.rotations.length <= 1) {
        // Only one orientation: tapping the selected tile again places it
        stateRef.current.onDispatchCommand({
          type: "PLACE_TILE",
          tileId,
          rotation: legal.rotations[0],
        });
        sel.tileId = null;
        sel.rotation = 0;
        return;
      }
      const idx = legal.rotations.indexOf(sel.rotation);
      sel.rotation = legal.rotations[(idx + 1) % legal.rotations.length];
      return;
    }

    if (hit.id === "tsuro-front") {
      if (!sel.tileId) return;
      const legal = view.legalMoves.find((m) => m.tileId === sel.tileId);
      if (!legal || !legal.rotations.includes(sel.rotation)) return;
      stateRef.current.onDispatchCommand({
        type: "PLACE_TILE",
        tileId: sel.tileId,
        rotation: sel.rotation,
      });
      sel.tileId = null;
      sel.rotation = 0;
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointer}
        className="absolute inset-0 block w-full h-full touch-none select-none"
      />
    </div>
  );
}
