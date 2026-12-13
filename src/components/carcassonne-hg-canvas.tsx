"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  ParticleSystem,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawHgDrawPile2D,
  drawHgPiece2D,
  drawHgPlacementSlot2D,
  drawHgTableBackdrop2D,
  drawHgTileBack2D,
  drawHgTileFace2D,
  drawHgTileShadow2D,
  getHgLobbyBgImage,
} from "@/canvas/carcassonne-hg-art";
import {
  advanceHgEndGameTally,
  computeHgEndGameMatchKey,
  createInitialHgEndGameTallyState,
  drawHgEndGameTallyBoardOverlay,
  drawHgEndGameTallyHud,
  skipHgEndGameTally,
  startHgEndGameTally,
} from "@/canvas/carcassonne-hg-endgame-fx";
import { playCarcassonneSfx } from "@/canvas/carcassonne-fx";
import {
  drawCarcassonneMapPing2D,
  playCarcassonnePingSfx,
  type ActiveMapPing,
} from "@/canvas/carcassonne-ping";
import {
  canPlaceHgTileAt,
  getAllValidHgPlacements,
  HG_COLOR_META,
  HG_COLORS,
  HG_TILE_MAP,
  hgCoordKey,
  type CarcassonneHgCommand,
  type CarcassonneHgPlayerView,
} from "@/cartridges/carcassonne-hg";
import type { RoomPingEvent } from "@/platform/event-bus";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

export interface HgTourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HgTourAnchors {
  lobbySeats?: HgTourRect;
  scoreboard?: HgTourRect;
  drawPile?: HgTourRect;
  boardCenter?: HgTourRect;
  actionPanel?: HgTourRect;
}

function spreadCloseAnchors(
  anchors: Array<[number, number]>,
  minDist = 0.28
): Array<[number, number]> {
  const pts: Array<[number, number]> = anchors.map(([x, y]) => [x, y]);
  if (pts.length <= 1) return pts;
  const clamp = (v: number) => Math.max(0.16, Math.min(0.84, v));
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        let dx = pts[j][0] - pts[i][0];
        let dy = pts[j][1] - pts[i][1];
        let dist = Math.hypot(dx, dy);
        if (dist < 1e-4) {
          dx = i % 2 === 0 ? 1 : -1;
          dy = 0.35;
          dist = Math.hypot(dx, dy);
        }
        if (dist < minDist) {
          const push = (minDist - dist) * 0.52;
          const ux = dx / dist;
          const uy = dy / dist;
          pts[i][0] = clamp(pts[i][0] - ux * push);
          pts[i][1] = clamp(pts[i][1] - uy * push);
          pts[j][0] = clamp(pts[j][0] + ux * push);
          pts[j][1] = clamp(pts[j][1] + uy * push);
        }
      }
    }
  }
  return pts;
}

function formatHgOptionLabels(
  options: CarcassonneHgPlayerView["validPieceOptions"]
): string[] {
  const counts = new Map<string, number>();
  const baseLabel = (opt: CarcassonneHgPlayerView["validPieceOptions"][number]) =>
    opt.pieceType === "hut"
      ? "Chòi Cá"
      : opt.featureKind === "forest"
        ? "Rừng"
        : opt.featureKind === "river"
          ? "Sông"
          : "Đồng cỏ (Nằm)";
  for (const o of options) {
    const k = `${o.pieceType}:${o.featureKind}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  return options.map((o) => {
    const k = `${o.pieceType}:${o.featureKind}`;
    const total = counts.get(k) ?? 1;
    const base = baseLabel(o);
    if (total <= 1) return base;
    const idx = (seen.get(k) ?? 0) + 1;
    seen.set(k, idx);
    return `${base} #${idx}`;
  });
}

function findValidRotationsAt(
  view: CarcassonneHgPlayerView,
  gx: number,
  gy: number,
  startRot: number
): number[] {
  if (!view.currentTile) return [];
  const valid: number[] = [];
  const base = startRot & 3;
  for (let step = 0; step < 4; step++) {
    const r = (base + step) & 3;
    if (canPlaceHgTileAt(view.board, view.currentTile, gx, gy, r)) {
      valid.push(r);
    }
  }
  return valid;
}

export interface CarcassonneHgCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  isHost?: boolean;
  viewerSeatNo: number | null;
  playerView: CarcassonneHgPlayerView | null;
  soundEnabled?: boolean;
  incomingPing?: RoomPingEvent | null;
  incomingPings?: RoomPingEvent[];
  pingMuted?: boolean;
  mapPingMode?: boolean;
  tourAnchorsRef?: React.MutableRefObject<HgTourAnchors>;
  onMapPingRequest?: (pos: {
    sx: number;
    sy: number;
    wx: number;
    wy: number;
  }) => void;
  onRematch?: () => void;
  onDispatchCommand: (cmd: CarcassonneHgCommand) => void;
}

export function CarcassonneHgCanvas({
  mode,
  lobbySeats,
  isHost = false,
  viewerSeatNo,
  playerView,
  soundEnabled = true,
  incomingPing = null,
  incomingPings,
  pingMuted = false,
  mapPingMode = false,
  tourAnchorsRef,
  onMapPingRequest,
  onRematch,
  onDispatchCommand,
}: CarcassonneHgCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleSystem>(new ParticleSystem());
  const camRef = useRef({ x: 0, y: 0, tileSize: 82 });

  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origCamX: 0,
    origCamY: 0,
  });

  const lastActionSeqRef = useRef(-1);
  const lastRecentTileSeqRef = useRef(-1);
  const lastTilePopRef = useRef<{ key: string; startMs: number } | null>(null);
  const lastDrawnSigRef = useRef<string | null>(null);
  const optimisticDrawRef = useRef<{ actionSeq: number; isMenhir: boolean } | null>(null);
  const drawFlightRef = useRef<{
    startMs: number;
    durMs: number;
    templateCode: string;
    isMenhir: boolean;
  } | null>(null);
  const seenPieceKeysRef = useRef<Set<string>>(new Set());
  const piecePopMapRef = useRef<Map<string, { startMs: number; color: string }>>(
    new Map()
  );
  const lastSeenPopupIdRef = useRef<number>(0);
  const completionFxRef = useRef<
    Array<{
      kind: "forest" | "river" | "bonus";
      tiles: Array<{ x: number; y: number }>;
      color: string;
      startMs: number;
      durMs: number;
    }>
  >([]);
  const scoreRollRef = useRef<Record<number, number>>({});
  const seatFlashRef = useRef<Record<number, { startMs: number; delta: number }>>(
    {}
  );
  const bannerToastRef = useRef<{
    text: string;
    sub: string;
    color: string;
    startMs: number;
    durMs: number;
  } | null>(null);
  const confettiLastSpawnRef = useRef<number>(0);
  const activePopupsRef = useRef<
    Array<{ x: number; y: number; text: string; color: string; startMs: number }>
  >([]);
  const activeMapPingsRef = useRef<ActiveMapPing[]>([]);
  const processedPingIdsRef = useRef<Set<string>>(new Set());
  const endGameTallyRef = useRef(createInitialHgEndGameTallyState());
  const draftPlacementRef = useRef<{
    x: number;
    y: number;
    rotation: number;
  } | null>(null);

  const propsRef = useRef({
    mode,
    lobbySeats,
    isHost,
    viewerSeatNo,
    playerView,
    soundEnabled,
    mapPingMode,
    tourAnchorsRef,
    onMapPingRequest,
    onRematch,
    onDispatchCommand,
  });
  propsRef.current = {
    mode,
    lobbySeats,
    isHost,
    viewerSeatNo,
    playerView,
    soundEnabled,
    mapPingMode,
    tourAnchorsRef,
    onMapPingRequest,
    onRematch,
    onDispatchCommand,
  };

  // Handle incoming map ping queue (deduped so rapid bursts & sender echo never drop)
  useEffect(() => {
    const queue =
      incomingPings && incomingPings.length > 0
        ? incomingPings
        : incomingPing
          ? [incomingPing]
          : [];
    if (queue.length === 0) return;

    const seen = processedPingIdsRef.current;
    const nowMs = performance.now();
    for (const p of queue) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      if (pingMuted) continue;
      playCarcassonnePingSfx(p.kind, soundEnabled);
      if (typeof p.wx === "number" && typeof p.wy === "number") {
        activeMapPingsRef.current.push({
          id: p.id,
          kind: p.kind,
          wx: p.wx,
          wy: p.wy,
          senderName: p.senderName,
          startMs: nowMs,
          durMs: 2500,
        });
      }
    }
    if (seen.size > 48) {
      const keep = Array.from(seen).slice(-32);
      seen.clear();
      for (const id of keep) seen.add(id);
    }
    if (activeMapPingsRef.current.length > 10) {
      activeMapPingsRef.current = activeMapPingsRef.current.slice(-10);
    }
  }, [incomingPing, incomingPings, pingMuted, soundEnabled]);

  // React to state transitions
  useEffect(() => {
    if (!playerView) return;
    if (
      playerView.step !== "PlaceTileStep" ||
      playerView.activeSeatNo !== viewerSeatNo
    ) {
      draftPlacementRef.current = null;
    }
    if (playerView.actionSeq === lastActionSeqRef.current) return;
    lastActionSeqRef.current = playerView.actionSeq;
    draftPlacementRef.current = null;
    optimisticDrawRef.current = null;

    const nowMs = performance.now();

    // Detect newly drawn tile -> trigger 3D flip & arc animation + Menhir banner
    if (playerView.step === "PlaceTileStep" && playerView.currentTile) {
      const sig = `${playerView.turnNumber}:${playerView.activeSeatNo}:${playerView.tilesRemaining}:${playerView.menhirTilesRemaining}:${playerView.currentTile.templateCode}:${playerView.currentTile.isMenhir}`;
      if (lastDrawnSigRef.current !== sig) {
        lastDrawnSigRef.current = sig;
        drawFlightRef.current = {
          startMs: nowMs,
          durMs: 460,
          templateCode: playerView.currentTile.templateCode,
          isMenhir: playerView.currentTile.isMenhir,
        };
        playCarcassonneSfx("tile_draw", soundEnabled);

        if (playerView.currentTile.isMenhir) {
          const tpl = HG_TILE_MAP[playerView.currentTile.templateCode];
          bannerToastRef.current = {
            text: "✨ MẢNH MENHIR ĐẶC BIỆT!",
            sub: tpl?.nameVi ?? "Lượt thưởng Đá Dựng",
            color: "#fde047",
            startMs: nowMs,
            durMs: 2400,
          };
        }
      }
    } else {
      lastDrawnSigRef.current = null;
    }

    // Detect newly placed pieces on the board -> trigger drop-in spring bounce + ring shockwave
    const currentPieceKeys = new Set<string>();
    const isInitialLoad = seenPieceKeysRef.current.size === 0 && Object.keys(playerView.board).length <= 1;
    for (const tile of Object.values(playerView.board)) {
      const tk = hgCoordKey(tile.x, tile.y);
      for (const p of tile.pieces) {
        const pk = `${tk}|${p.featureId}|${p.seatNo}|${p.pieceType}`;
        currentPieceKeys.add(pk);
        if (!isInitialLoad && !seenPieceKeysRef.current.has(pk)) {
          piecePopMapRef.current.set(pk, {
            startMs: nowMs,
            color: HG_COLOR_META[p.color].light,
          });
        }
      }
    }
    seenPieceKeysRef.current = currentPieceKeys;

    // Seed rolling scores on first view
    for (const s of playerView.seats) {
      if (scoreRollRef.current[s.seatNo] === undefined) {
        scoreRollRef.current[s.seatNo] = s.score;
      }
    }

    const newlyPlaced =
      playerView.recentPlacedTile &&
      playerView.recentPlacedTile.seq !== lastRecentTileSeqRef.current
        ? playerView.recentPlacedTile
        : playerView.lastPlacedCoord && !playerView.recentPlacedTile
          ? {
              x: playerView.lastPlacedCoord.x,
              y: playerView.lastPlacedCoord.y,
              seq: playerView.actionSeq,
            }
          : null;

    if (newlyPlaced) {
      lastRecentTileSeqRef.current = newlyPlaced.seq;
      const k = hgCoordKey(newlyPlaced.x, newlyPlaced.y);
      lastTilePopRef.current = { key: k, startMs: nowMs };
      playCarcassonneSfx("tile_place", soundEnabled);

      const canvas = canvasRef.current;
      const cw = canvas ? canvas.clientWidth : 900;
      const ch = canvas ? canvas.clientHeight : 600;
      const ts = Math.round(camRef.current.tileSize);
      const originX = Math.round(cw / 2 - camRef.current.x * ts - ts / 2);
      const originY = Math.round(ch / 2 - camRef.current.y * ts - ts / 2);
      const cx = originX + newlyPlaced.x * ts + ts / 2;
      const cy = originY + newlyPlaced.y * ts + ts / 2;
      const dustColors = ["#fde68a", "#a7f3d0", "#fef3c7", "#ffffff"];
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16 + (i % 2) * 0.15;
        const speed = 36 + (i % 4) * 20;
        particlesRef.current.spawn({
          x: cx + Math.cos(ang) * ts * 0.42,
          y: cy + Math.sin(ang) * ts * 0.42,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: 2.1 + (i % 3) * 0.9,
          color: dustColors[i % dustColors.length],
          life: 0.38 + (i % 3) * 0.12,
          maxLife: 0.62,
        });
      }
    }

    const freshPopups = playerView.scorePopups.filter(
      (sp) => sp.id > lastSeenPopupIdRef.current
    );
    if (freshPopups.length > 0) {
      lastSeenPopupIdRef.current = Math.max(
        lastSeenPopupIdRef.current,
        ...freshPopups.map((sp) => sp.id)
      );
      const hasForest = freshPopups.some(
        (sp) => sp.kind === "forest" || sp.kind === "bonus"
      );
      playCarcassonneSfx(hasForest ? "complete_city" : "score_chime", soundEnabled);

      const canvas = canvasRef.current;
      const cw = canvas ? canvas.clientWidth : 900;
      const ch = canvas ? canvas.clientHeight : 600;
      const ts = Math.round(camRef.current.tileSize);
      const originX = Math.round(cw / 2 - camRef.current.x * ts - ts / 2);
      const originY = Math.round(ch / 2 - camRef.current.y * ts - ts / 2);

      for (const sp of freshPopups) {
        const col = HG_COLOR_META[sp.color].light;
        activePopupsRef.current.push({
          x: sp.x,
          y: sp.y,
          text: sp.labelVi.startsWith("+")
            ? sp.labelVi.split("(")[0].trim()
            : `+${sp.points}đ ${sp.labelVi.split("(")[0].trim()}`,
          color: col,
          startMs: nowMs,
        });

        // Scoreboard flash + delta pill
        const prevFlash = seatFlashRef.current[sp.seatNo];
        const combinedDelta =
          prevFlash && nowMs - prevFlash.startMs < 900
            ? prevFlash.delta + sp.points
            : sp.points;
        seatFlashRef.current[sp.seatNo] = {
          startMs: nowMs,
          delta: combinedDelta,
        };

        // Completion perimeter glow & sparkles around completed Forest / River / Bonus tiles
        const tiles =
          sp.tileCoords && sp.tileCoords.length > 0
            ? sp.tileCoords
            : [{ x: sp.x, y: sp.y }];
        const fxKind =
          sp.kind === "river"
            ? "river"
            : sp.kind === "bonus"
              ? "bonus"
              : "forest";
        const fxCol =
          fxKind === "river"
            ? "#38bdf8"
            : fxKind === "bonus"
              ? "#fde047"
              : "#4ade80";

        completionFxRef.current.push({
          kind: fxKind,
          tiles,
          color: fxCol,
          startMs: nowMs,
          durMs: 1650,
        });

        for (const tc of tiles.slice(0, 12)) {
          const sx = originX + tc.x * ts + ts / 2;
          const sy = originY + tc.y * ts + ts / 2;
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + (tc.x + tc.y) * 0.4;
            const speed = 38 + (i % 3) * 24;
            particlesRef.current.spawn({
              x: sx,
              y: sy,
              vx: Math.cos(ang) * speed,
              vy: Math.sin(ang) * speed - 14,
              radius: 2.2 + (i % 2),
              color: i % 2 === 0 ? "#ffffff" : fxCol,
              life: 0.48 + (i % 3) * 0.14,
              maxLife: 0.78,
            });
          }
        }
      }
    }
  }, [playerView, viewerSeatNo, soundEnabled]);

  // EndGame animated tally trigger
  useEffect(() => {
    const tally = endGameTallyRef.current;
    if (mode !== "match" || !playerView || playerView.step !== "MatchOver") {
      if (tally.phase !== "idle") {
        endGameTallyRef.current = createInitialHgEndGameTallyState();
      }
      return;
    }
    const mk = computeHgEndGameMatchKey(playerView);
    if (tally.matchKey !== mk) {
      startHgEndGameTally(tally, playerView, performance.now(), mk);
    }
  }, [mode, playerView]);

  // Helper to stage or rotate active tile
  const stageOrRotateAt = (
    view: CarcassonneHgPlayerView,
    gx: number,
    gy: number
  ) => {
    if (!view.currentTile) return;
    const activeDraft =
      draftPlacementRef.current ?? view.draftPlacement ?? null;
    if (activeDraft && activeDraft.x === gx && activeDraft.y === gy) {
      const rots = findValidRotationsAt(view, gx, gy, (activeDraft.rotation + 1) & 3);
      if (rots.length > 0) {
        const nextRot = rots[0];
        draftPlacementRef.current = { x: gx, y: gy, rotation: nextRot };
        playCarcassonneSfx("tile_rotate", propsRef.current.soundEnabled);
        propsRef.current.onDispatchCommand({
          type: "STAGE_TILE",
          x: gx,
          y: gy,
          rotation: nextRot,
        });
      }
      return;
    }
    const rots = findValidRotationsAt(view, gx, gy, 0);
    if (rots.length > 0) {
      const nextRot = rots[0];
      draftPlacementRef.current = { x: gx, y: gy, rotation: nextRot };
      playCarcassonneSfx("tile_draw", propsRef.current.soundEnabled);
      propsRef.current.onDispatchCommand({
        type: "STAGE_TILE",
        x: gx,
        y: gy,
        rotation: nextRot,
      });
    }
  };

  // Keyboard shortcuts on desktop (R rotate, Enter/Space confirm)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const { mode: m, viewerSeatNo: vs, playerView: pv } = propsRef.current;
      if (m !== "match" || !pv || vs === null || pv.activeSeatNo !== vs) return;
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

      if (pv.step === "DrawTileStep" && e.code === "Space") {
        e.preventDefault();
        if (
          optimisticDrawRef.current !== null &&
          optimisticDrawRef.current.actionSeq === pv.actionSeq
        ) {
          return;
        }
        optimisticDrawRef.current = {
          actionSeq: pv.actionSeq,
          isMenhir: pv.pendingMenhirTurn,
        };
        playCarcassonneSfx("tile_draw", propsRef.current.soundEnabled);
        propsRef.current.onDispatchCommand({ type: "DRAW_TILE" });
        return;
      }
      if (pv.step === "PlaceTileStep") {
        const draft = draftPlacementRef.current ?? pv.draftPlacement;
        if (!draft) return;
        if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          stageOrRotateAt(pv, draft.x, draft.y);
        } else if (e.key === "Enter" || e.code === "Space") {
          e.preventDefault();
          propsRef.current.onDispatchCommand({
            type: "PLACE_TILE",
            x: draft.x,
            y: draft.y,
            rotation: draft.rotation,
          });
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Main Canvas ResizeObserver + RAF loop + Pointer controls
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const syncCanvasSize = () => {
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
      syncCanvasSize();
    });
    ro.observe(canvas);

    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchActive = false;
    let pinchStartDist = 1;
    let pinchStartTileSize = 82;
    let pinchAnchorWorldX = 0;
    let pinchAnchorWorldY = 0;
    let suppressTapAfterPinch = false;

    const getLocalPoint = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const screenToWorld = (sx: number, sy: number) => {
      const cw = canvas.clientWidth || 1;
      const ch = canvas.clientHeight || 1;
      const ts = Math.round(camRef.current.tileSize);
      const originX = Math.round(cw / 2 - camRef.current.x * ts - ts / 2);
      const originY = Math.round(ch / 2 - camRef.current.y * ts - ts / 2);
      return {
        wx: (sx - originX) / ts,
        wy: (sy - originY) / ts,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      const pt = getLocalPoint(e);
      canvas.setPointerCapture?.(e.pointerId);
      activePointers.set(e.pointerId, pt);

      if (activePointers.size === 2) {
        const [p1, p2] = Array.from(activePointers.values());
        pinchActive = true;
        suppressTapAfterPinch = true;
        pinchStartDist = Math.max(12, Math.hypot(p1.x - p2.x, p1.y - p2.y));
        pinchStartTileSize = camRef.current.tileSize;
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const cw = canvas.clientWidth || 1;
        const ch = canvas.clientHeight || 1;
        const ts = camRef.current.tileSize;
        pinchAnchorWorldX = camRef.current.x + (mx - cw / 2) / ts + 0.5;
        pinchAnchorWorldY = camRef.current.y + (my - ch / 2) / ts + 0.5;
        dragRef.current.active = false;
        dragRef.current.moved = false;
        return;
      }

      if (
        propsRef.current.mode === "match" &&
        (propsRef.current.mapPingMode || e.altKey) &&
        propsRef.current.onMapPingRequest
      ) {
        const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
        if (!hit || hit.id.startsWith("slot:") || hit.id.startsWith("piece:")) {
          const { wx, wy } = screenToWorld(pt.x, pt.y);
          propsRef.current.onMapPingRequest({ sx: pt.x, sy: pt.y, wx, wy });
          return;
        }
      }

      dragRef.current = {
        active: true,
        moved: false,
        startX: pt.x,
        startY: pt.y,
        origCamX: camRef.current.x,
        origCamY: camRef.current.y,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = getLocalPoint(e);
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, pt);
      }

      if (pinchActive && activePointers.size >= 2) {
        const [p1, p2] = Array.from(activePointers.values());
        const dist = Math.max(12, Math.hypot(p1.x - p2.x, p1.y - p2.y));
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const cw = canvas.clientWidth || 1;
        const ch = canvas.clientHeight || 1;
        const nextTs = Math.max(
          44,
          Math.min(136, pinchStartTileSize * (dist / pinchStartDist))
        );
        camRef.current.tileSize = nextTs;
        camRef.current.x = pinchAnchorWorldX - 0.5 - (mx - cw / 2) / nextTs;
        camRef.current.y = pinchAnchorWorldY - 0.5 - (my - ch / 2) / nextTs;
        hoveredIdRef.current = null;
        return;
      }

      if (dragRef.current.active) {
        const dx = pt.x - dragRef.current.startX;
        const dy = pt.y - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 6) {
          dragRef.current.moved = true;
          camRef.current.x =
            dragRef.current.origCamX - dx / camRef.current.tileSize;
          camRef.current.y =
            dragRef.current.origCamY - dy / camRef.current.tileSize;
          canvas.style.cursor = "grabbing";
          return;
        }
      }
      if (propsRef.current.mode === "match" && propsRef.current.mapPingMode) {
        hoveredIdRef.current = null;
        canvas.style.cursor = "crosshair";
        return;
      }
      const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
      hoveredIdRef.current = hit ? hit.id : null;
      canvas.style.cursor = hit ? "pointer" : "grab";
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (pinchActive || suppressTapAfterPinch) {
        if (activePointers.size < 2) pinchActive = false;
        if (activePointers.size === 0) {
          dragRef.current.active = false;
          dragRef.current.moved = false;
          suppressTapAfterPinch = false;
        }
        return;
      }
      const wasDragged = dragRef.current.moved;
      dragRef.current.active = false;
      dragRef.current.moved = false;
      if (wasDragged) return;

      const pt = getLocalPoint(e);
      const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
      if (!hit) {
        if (
          propsRef.current.mode === "match" &&
          propsRef.current.mapPingMode &&
          propsRef.current.onMapPingRequest
        ) {
          const { wx, wy } = screenToWorld(pt.x, pt.y);
          propsRef.current.onMapPingRequest({ sx: pt.x, sy: pt.y, wx, wy });
        }
        return;
      }

      const id = hit.id;
      const pv = propsRef.current.playerView;
      const vs = propsRef.current.viewerSeatNo;
      const sfxOn = propsRef.current.soundEnabled;

      if (id === "zoom_in") {
        camRef.current.tileSize = Math.min(136, camRef.current.tileSize + 14);
        return;
      }
      if (id === "zoom_out") {
        camRef.current.tileSize = Math.max(44, camRef.current.tileSize - 14);
        return;
      }
      if (id === "zoom_center") {
        camRef.current.x = 0;
        camRef.current.y = 0;
        return;
      }

      // End-Game Tally buttons
      const tally = endGameTallyRef.current;
      if (id === "btn_skip_tally" && pv) {
        skipHgEndGameTally(tally, pv, performance.now(), sfxOn);
        return;
      }
      if (id === "btn_inspect_board") {
        tally.phase = "inspect_board";
        return;
      }
      if (id === "btn_show_summary") {
        tally.phase = "summary";
        return;
      }
      if (id === "btn_replay_tally" && pv) {
        const mk = computeHgEndGameMatchKey(pv);
        startHgEndGameTally(tally, pv, performance.now(), mk, 120);
        return;
      }
      if (id === "btn_rematch") {
        propsRef.current.onRematch?.();
        return;
      }

      if (!pv || vs === null || pv.activeSeatNo !== vs) return;

      if (id === "draw_pile" || id === "btn_draw_tile") {
        optimisticDrawRef.current = {
          actionSeq: pv.actionSeq,
          isMenhir: pv.pendingMenhirTurn,
        };
        playCarcassonneSfx("tile_draw", sfxOn);
        propsRef.current.onDispatchCommand({ type: "DRAW_TILE" });
        return;
      }
      if (id.startsWith("slot:") && hit.data) {
        stageOrRotateAt(pv, hit.data.x as number, hit.data.y as number);
        return;
      }
      if (id === "btn_rotate_draft" && hit.data) {
        stageOrRotateAt(pv, hit.data.x as number, hit.data.y as number);
        return;
      }
      if (id === "draft_tile" && hit.data) {
        stageOrRotateAt(pv, hit.data.x as number, hit.data.y as number);
        return;
      }
      if ((id === "btn_confirm_draft" || id === "btn_confirm_tile") && hit.data) {
        draftPlacementRef.current = null;
        propsRef.current.onDispatchCommand({
          type: "PLACE_TILE",
          x: hit.data.x as number,
          y: hit.data.y as number,
          rotation: hit.data.rotation as number,
        });
        return;
      }
      if (id === "btn_cancel_draft") {
        draftPlacementRef.current = null;
        propsRef.current.onDispatchCommand({ type: "CLEAR_DRAFT" });
        return;
      }
      if (id.startsWith("shaman:") && hit.data) {
        playCarcassonneSfx("meeple_place", sfxOn);
        propsRef.current.onDispatchCommand({
          type: "SHAMAN_RECALL",
          x: hit.data.x as number,
          y: hit.data.y as number,
          featureId: hit.data.featureId as string,
        });
        return;
      }
      if ((id.startsWith("piece:") || id.startsWith("dock_piece:")) && hit.data) {
        playCarcassonneSfx("meeple_place", sfxOn);
        propsRef.current.onDispatchCommand({
          type: "PLACE_PIECE",
          featureId: hit.data.featureId as string,
          pieceType: hit.data.pieceType as "tribe" | "hut",
        });
        return;
      }
      if (id === "btn_skip_piece") {
        propsRef.current.onDispatchCommand({ type: "SKIP_PIECE" });
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -8 : 8;
      camRef.current.tileSize = Math.max(
        44,
        Math.min(136, camRef.current.tileSize + delta)
      );
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const drawLoop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const { cw: w, ch: h } = syncCanvasSize();
      const regions: HitRegion[] = [];
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);
      const isShortLandscape = h <= 500;
      const isPortrait = w < 640 && h >= w;
      const anchors: HgTourAnchors = {
        boardCenter: {
          x: Math.round(w * 0.16),
          y: Math.round(h * 0.2),
          width: Math.round(w * 0.68),
          height: Math.round(h * 0.56),
        },
      };

      const { mode: curMode, lobbySeats: curLobbySeats, playerView: pv, viewerSeatNo: vs } =
        propsRef.current;

      if (curMode === "lobby") {
        // ---- LOBBY RENDER ----
        const bgImg = getHgLobbyBgImage();
        if (bgImg) {
          const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
          const viewRatio = w / h;
          let dw = w;
          let dh = h;
          let dx = 0;
          let dy = 0;
          if (viewRatio > imgRatio) {
            dh = w / imgRatio;
            dy = (h - dh) / 2;
          } else {
            dw = h * imgRatio;
            dx = (w - dw) / 2;
          }
          ctx.drawImage(bgImg, dx, dy, dw, dh);
        } else {
          drawHgTableBackdrop2D(ctx, w, h, 0, 0, 72);
        }

        const veil = ctx.createLinearGradient(0, 0, 0, h);
        veil.addColorStop(0, "rgba(15, 23, 42, 0.58)");
        veil.addColorStop(0.5, "rgba(15, 23, 42, 0.34)");
        veil.addColorStop(1, "rgba(15, 23, 42, 0.72)");
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, w, h);

        // Prehistoric Banner Header
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const titleY = isShortLandscape ? 32 : isPortrait ? 46 : 56;
        ctx.fillStyle = "#fef3c7";
        ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
        ctx.shadowBlur = 12;
        ctx.font = `900 ${isShortLandscape ? 19 : isPortrait ? 20 : 28}px Georgia, serif`;
        ctx.fillText("CARCASSONNE: THỢ SĂN & HÁI LƯỢM", w / 2, titleY);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fde68a";
        ctx.font = `700 ${isShortLandscape ? 11 : 12.5}px system-ui, sans-serif`;
        ctx.fillText(
          "95 Mảnh Đá Dựng • Bộ Lạc 6 Người • 3 Chòi Cá • Săn Thú Thảo Nguyên",
          w / 2,
          titleY + (isShortLandscape ? 20 : 25)
        );
        ctx.restore();

        // Seats Grid / Row responsive across desktop, portrait, and landscape
        const maxShow = Math.max(2, curLobbySeats.length);
        const cardW = isShortLandscape
          ? Math.min(138, Math.floor((w - 40) / maxShow) - 8)
          : isPortrait
            ? Math.min(164, Math.floor((w - 36) / 2))
            : Math.min(170, Math.floor((w - 80) / maxShow) - 12);
        const cardH = isShortLandscape ? 116 : isPortrait ? 112 : 148;
        const cols = isPortrait && maxShow > 2 ? 2 : maxShow;
        const rows = Math.ceil(maxShow / cols);
        const gapX = isPortrait ? 10 : 12;
        const gapY = isPortrait ? 10 : 12;
        const totalGridW = cols * cardW + (cols - 1) * gapX;
        const totalGridH = rows * cardH + (rows - 1) * gapY;
        const gridStartX = Math.round((w - totalGridW) / 2);
        const gridStartY = Math.round(
          titleY + (isShortLandscape ? 40 : 54) +
            Math.max(0, (h - (titleY + 60) - totalGridH - 44) * 0.45)
        );

        anchors.lobbySeats = {
          x: gridStartX - 6,
          y: gridStartY - 6,
          width: totalGridW + 12,
          height: totalGridH + 12,
        };

        for (let i = 0; i < curLobbySeats.length; i++) {
          const s = curLobbySeats[i];
          const cCol = HG_COLORS[i % HG_COLORS.length];
          const pal = HG_COLOR_META[cCol];
          const colIdx = i % cols;
          const rowIdx = Math.floor(i / cols);
          const cx = gridStartX + colIdx * (cardW + gapX);
          const cy = gridStartY + rowIdx * (cardH + gapY);

          ctx.save();
          drawRoundedRect(ctx, cx, cy, cardW, cardH, 14);
          ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
          ctx.fill();
          ctx.lineWidth = s.seatNo === vs ? 2.4 : 1.5;
          ctx.strokeStyle = s.seatNo === vs ? "#fde047" : pal.stroke;
          ctx.stroke();

          const pieceY = cy + (isShortLandscape ? 38 : 48);
          drawHgPiece2D(
            ctx,
            cx + cardW * 0.36,
            pieceY,
            isShortLandscape ? 36 : 44,
            cCol,
            "tribe",
            "forest"
          );
          drawHgPiece2D(
            ctx,
            cx + cardW * 0.68,
            pieceY + 3,
            isShortLandscape ? 28 : 34,
            cCol,
            "hut",
            "hut_spot"
          );

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffffff";
          ctx.font = `900 ${isShortLandscape ? 11.5 : 13}px system-ui, sans-serif`;
          ctx.fillText(
            s.displayName,
            cx + cardW / 2,
            cy + cardH - (isShortLandscape ? 32 : 40),
            cardW - 14
          );

          ctx.fillStyle = pal.light;
          ctx.font = "800 10.5px system-ui, sans-serif";
          ctx.fillText(
            `${s.isBot ? "🤖 Bot" : "🧑 Người"}${s.seatNo === vs ? " (Bạn)" : ""}`,
            cx + cardW / 2,
            cy + cardH - (isShortLandscape ? 15 : 19)
          );
          ctx.restore();
        }

        ctx.save();
        ctx.textAlign = "center";
        ctx.fillStyle = "#fef3c7";
        ctx.font = "700 12px system-ui, sans-serif";
        ctx.fillText(
          curLobbySeats.length < 2
            ? "Cần tối thiểu 2 Bộ lạc (hoặc Thêm Bot) để bắt đầu săn bắn!"
            : "Sẵn sàng mở bàn! Bấm Bắt Đầu Chơi hoặc Xem 🎓 Hướng dẫn.",
          w / 2,
          h - 18
        );
        ctx.restore();

        if (propsRef.current.tourAnchorsRef) {
          propsRef.current.tourAnchorsRef.current = anchors;
        }
        hitRegionsRef.current = regions;
        rafId = requestAnimationFrame(drawLoop);
        return;
      }

      // ---- MATCH RENDER ----
      const cam = camRef.current;
      drawHgTableBackdrop2D(ctx, w, h, cam.x, cam.y, cam.tileSize);

      if (!pv) {
        hitRegionsRef.current = regions;
        rafId = requestAnimationFrame(drawLoop);
        return;
      }

      const tally = endGameTallyRef.current;
      if (pv.step === "MatchOver") {
        advanceHgEndGameTally(
          tally,
          pv,
          now,
          cam,
          w,
          h,
          particlesRef.current,
          propsRef.current.soundEnabled
        );
      }

      const ts = Math.round(cam.tileSize);
      const originX = Math.round(w / 2 - cam.x * ts - ts / 2);
      const originY = Math.round(h / 2 - cam.y * ts - ts / 2);
      const worldToScreen = (gx: number, gy: number) => ({
        sx: originX + gx * ts,
        sy: originY + gy * ts,
      });

      const isMyTurn = vs !== null && pv.activeSeatNo === vs;
      const activeDraft = draftPlacementRef.current ?? pv.draftPlacement;
      const coveredSet = new Set(pv.coveredMeadowKeys);

      // 1. Draw Valid Placement Slots during PlaceTileStep
      if (isMyTurn && pv.step === "PlaceTileStep" && pv.currentTile) {
        const placements = getAllValidHgPlacements(pv.board, pv.currentTile);
        const uniqCoords = new Map<string, { x: number; y: number }>();
        for (const p of placements) {
          const k = hgCoordKey(p.x, p.y);
          if (!uniqCoords.has(k)) uniqCoords.set(k, { x: p.x, y: p.y });
        }
        for (const [k, pos] of uniqCoords.entries()) {
          if (activeDraft && activeDraft.x === pos.x && activeDraft.y === pos.y) {
            continue;
          }
          const { sx, sy } = worldToScreen(pos.x, pos.y);
          if (sx + ts < 0 || sy + ts < 0 || sx > w || sy > h) continue;
          const slotId = `slot:${k}`;
          drawHgPlacementSlot2D(
            ctx,
            sx,
            sy,
            ts,
            now,
            false,
            hoveredIdRef.current === slotId
          );
          regions.push({
            id: slotId,
            shape: "rect",
            x: sx,
            y: sy,
            width: ts,
            height: ts,
            data: pos,
          });
        }
      }

      // 2. Draw Placed Board Tiles & Pieces in layered passes so shadows never bleed across neighbors
      const visibleTiles: Array<{
        tile: CarcassonneHgPlayerView["board"][string];
        key: string;
        drawX: number;
        drawY: number;
        drawS: number;
        isPopping: boolean;
        isRecent: boolean;
      }> = [];

      for (const tile of Object.values(pv.board)) {
        const { sx, sy } = worldToScreen(tile.x, tile.y);
        if (sx + ts < -20 || sy + ts < -20 || sx > w + 20 || sy > h + 20) {
          continue;
        }
        const k = hgCoordKey(tile.x, tile.y);
        let drawX = sx;
        let drawY = sy;
        let drawS = ts;
        let isPopping = false;

        if (lastTilePopRef.current?.key === k) {
          const elapsed = now - lastTilePopRef.current.startMs;
          if (elapsed < 340) {
            isPopping = true;
            const t = elapsed / 340;
            const scale = 1 + Math.sin(t * Math.PI) * 0.14;
            const diff = ts * (scale - 1);
            drawX -= diff / 2;
            drawY -= diff / 2;
            drawS = ts * scale;
          }
        }

        const isRecent =
          pv.recentPlacedTile?.x === tile.x && pv.recentPlacedTile?.y === tile.y;
        visibleTiles.push({
          tile,
          key: k,
          drawX,
          drawY,
          drawS,
          isPopping,
          isRecent,
        });
      }

      // 2a. Unified tabletop cast shadow underneath all settled tiles
      for (const item of visibleTiles) {
        if (item.isPopping) continue;
        drawHgTileShadow2D(ctx, item.drawX, item.drawY, item.drawS);
      }

      // 2b. All settled tile faces (no inter-tile drop shadows)
      for (const item of visibleTiles) {
        if (item.isPopping) continue;
        drawHgTileFace2D(
          ctx,
          item.tile.templateCode,
          item.tile.rotation,
          item.drawX,
          item.drawY,
          item.drawS,
          {
            shadow: false,
            outlineColor: "#29180d",
            outlineWidth: 1.4,
          }
        );
      }

      // 2c. Popping tile & crisp inset highlight border for recent placed tile
      for (const item of visibleTiles) {
        if (item.isPopping) {
          drawHgTileFace2D(
            ctx,
            item.tile.templateCode,
            item.tile.rotation,
            item.drawX,
            item.drawY,
            item.drawS,
            {
              shadow: true,
              outlineColor: item.isRecent ? "#fde047" : "#29180d",
              outlineWidth: item.isRecent ? 2.4 : 1.4,
            }
          );
        } else if (item.isRecent) {
          const dx = Math.round(item.drawX);
          const dy = Math.round(item.drawY);
          const ds = Math.round(item.drawS);
          const radius = Math.max(3, Math.round(ds * 0.065));
          ctx.save();
          drawRoundedRect(ctx, dx + 1, dy + 1, ds - 2, ds - 2, radius);
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2d. Hunting Trap tags & Placed Pieces above all tiles
      for (const item of visibleTiles) {
        const { tile, key: k, drawX, drawY, drawS } = item;
        const tpl = HG_TILE_MAP[tile.templateCode];
        if (tpl && tpl.meadows.some((m) => coveredSet.has(`${k}:${m.id}`))) {
          ctx.save();
          ctx.fillStyle = "rgba(180, 83, 9, 0.85)";
          ctx.beginPath();
          ctx.arc(drawX + drawS - 11, drawY + 11, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#fde68a";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.font = "900 8px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("✕", drawX + drawS - 11, drawY + 11.5);
          ctx.restore();
        }

        // Draw Placed Pieces on this tile
        for (const p of tile.pieces) {
          let anchor: [number, number] = [0.5, 0.5];
          if (tpl) {
            if (p.featureKind === "forest") {
              const f = tpl.forests.find((x) => x.id === p.featureId);
              if (f) anchor = f.anchor;
            } else if (p.featureKind === "river") {
              const r = tpl.rivers.find((x) => x.id === p.featureId);
              if (r) anchor = r.anchor;
            } else if (p.featureKind === "meadow") {
              const m = tpl.meadows.find((x) => x.id === p.featureId);
              if (m) anchor = m.anchor;
            } else if (p.featureKind === "hut_spot") {
              const l = tpl.lakes.find((x) => x.id === p.featureId);
              const r = tpl.rivers.find((x) => x.id === p.featureId);
              if (l) anchor = l.anchor;
              else if (r) anchor = r.anchor;
            }
          }
          const rad = (tile.rotation % 4) * (Math.PI / 2);
          const rx = anchor[0] - 0.5;
          const ry = anchor[1] - 0.5;
          const rotX =
            0.5 + rx * Math.round(Math.cos(rad)) - ry * Math.round(Math.sin(rad));
          const rotY =
            0.5 + rx * Math.round(Math.sin(rad)) + ry * Math.round(Math.cos(rad));

          const pKey = `${k}|${p.featureId}|${p.seatNo}|${p.pieceType}`;
          const popInfo = piecePopMapRef.current.get(pKey);
          const pcx = drawX + rotX * drawS;
          let pcy = drawY + rotY * drawS;
          let pScaleX = 1;
          let pScaleY = 1;
          let pHighlight = false;

          if (popInfo) {
            const pAge = now - popInfo.startMs;
            if (pAge < 420) {
              const t = Math.max(0, pAge / 420);
              pHighlight = true;
              // Drop-in from above + squash & stretch landing bounce
              if (t < 0.45) {
                const f = 1 - t / 0.45;
                pcy -= f * f * 22;
                pScaleX = 0.88 + (1 - f) * 0.12;
                pScaleY = 1.14 - (1 - f) * 0.14;
              } else {
                const bt = (t - 0.45) / 0.55;
                const squash = Math.sin(bt * Math.PI) * (1 - bt) * 0.24;
                pScaleX = 1 + squash;
                pScaleY = 1 - squash * 0.85;
              }
              // Expanding colored shockwave ring on landing
              if (t > 0.25) {
                const rt = (t - 0.25) / 0.75;
                ctx.save();
                ctx.globalAlpha = Math.max(0, (1 - rt) * 0.8);
                ctx.beginPath();
                ctx.arc(pcx, drawY + rotY * drawS + 4, 6 + rt * drawS * 0.34, 0, Math.PI * 2);
                ctx.strokeStyle = popInfo.color;
                ctx.lineWidth = Math.max(1.2, (1 - rt) * 3);
                ctx.stroke();
                ctx.restore();
              }
            } else {
              piecePopMapRef.current.delete(pKey);
            }
          }

          ctx.save();
          ctx.translate(pcx, pcy);
          ctx.scale(pScaleX, pScaleY);
          drawHgPiece2D(
            ctx,
            0,
            0,
            drawS * 0.42,
            p.color,
            p.pieceType,
            p.featureKind,
            { highlight: pHighlight }
          );
          ctx.restore();
        }
      }

      // 3. Draw Staged Draft Tile Ghost + Rotate Badge + Floating "✓ Xác nhận" Confirm Pill
      if (isMyTurn && pv.step === "PlaceTileStep" && pv.currentTile && activeDraft) {
        const { sx, sy } = worldToScreen(activeDraft.x, activeDraft.y);
        const draftValidRots = findValidRotationsAt(
          pv,
          activeDraft.x,
          activeDraft.y,
          activeDraft.rotation
        );

        ctx.save();
        ctx.shadowColor = `rgba(56, 189, 248, ${(0.7 + 0.3 * pulse).toFixed(2)})`;
        ctx.shadowBlur = 14;
        drawHgTileFace2D(
          ctx,
          pv.currentTile.templateCode,
          activeDraft.rotation,
          sx,
          sy,
          ts,
          {
            alpha: 0.96,
            shadow: false,
            outlineColor: "#38bdf8",
            outlineWidth: 2.6,
          }
        );
        ctx.restore();

        // Dashed inner yellow highlight showing it can still be moved/rotated before confirming
        ctx.save();
        ctx.setLineDash([5, 4]);
        drawRoundedRect(ctx, sx + 3, sy + 3, ts - 6, ts - 6, 5);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Small rotate badge on top-right corner when >1 rotation fits
        if (draftValidRots.length > 1) {
          const br = 11;
          const bx = sx + ts - br - 3;
          const by = sy + br + 3;
          ctx.save();
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fillStyle =
            hoveredIdRef.current === "draft_tile"
              ? "#0284c7"
              : "rgba(15, 23, 42, 0.88)";
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = "#fde047";
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffffff";
          ctx.font = "900 12px system-ui, sans-serif";
          ctx.fillText("↻", bx, by + 0.5);
          ctx.restore();
        }

        regions.push({
          id: "draft_tile",
          shape: "rect",
          x: sx,
          y: sy,
          width: ts,
          height: ts,
          data: activeDraft,
        });

        // Floating Confirm pill right under (or above if near bottom edge) the staged tile
        const pillW = Math.max(88, Math.min(116, ts + 22));
        const pillH = 28;
        const pillX = Math.max(
          8,
          Math.min(w - pillW - 8, Math.round(sx + (ts - pillW) / 2))
        );
        const pillY =
          sy + ts + pillH + 10 <= h - 10
            ? Math.round(sy + ts + 6)
            : Math.round(sy - pillH - 6);
        const isConfirmHov = hoveredIdRef.current === "btn_confirm_tile";

        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 14);
        ctx.fillStyle = isConfirmHov ? "#22c55e" : "#16a34a";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "#bbf7d0";
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 11.5px system-ui, sans-serif";
        ctx.fillText("✓ Xác nhận", pillX + pillW / 2, pillY + pillH / 2 + 0.5);
        ctx.restore();

        regions.push({
          id: "btn_confirm_tile",
          shape: "rect",
          x: pillX,
          y: pillY,
          width: pillW,
          height: pillH,
          data: activeDraft,
        });
      } else if (
        !isMyTurn &&
        pv.step === "PlaceTileStep" &&
        pv.currentTile &&
        pv.draftPlacement
      ) {
        const oppDraft = pv.draftPlacement;
        const { sx, sy } = worldToScreen(oppDraft.x, oppDraft.y);
        const actSeat = pv.seats.find((s) => s.seatNo === pv.activeSeatNo);
        const actColor = actSeat ? HG_COLOR_META[actSeat.color].light : "#38bdf8";

        ctx.save();
        ctx.shadowColor = actColor;
        ctx.shadowBlur = 12;
        drawHgTileFace2D(
          ctx,
          pv.currentTile.templateCode,
          oppDraft.rotation,
          sx,
          sy,
          ts,
          { alpha: 0.9, shadow: false, outlineColor: actColor, outlineWidth: 2.2 }
        );
        ctx.restore();

        ctx.save();
        ctx.setLineDash([5, 4]);
        drawRoundedRect(ctx, sx + 3, sy + 3, ts - 6, ts - 6, 5);
        ctx.strokeStyle = actColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        const tagTxt = `${actSeat?.displayName ?? "Đối thủ"} đang thử…`;
        ctx.save();
        ctx.font = "800 10px system-ui, sans-serif";
        const tagW = Math.min(150, ctx.measureText(tagTxt).width + 16);
        const tagH = 22;
        const tagX = Math.round(sx + (ts - tagW) / 2);
        const tagY = Math.round(sy + ts + 5);
        drawRoundedRect(ctx, tagX, tagY, tagW, tagH, 11);
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = actColor;
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = actColor;
        ctx.fillText(tagTxt, tagX + tagW / 2, tagY + tagH / 2 + 0.5);
        ctx.restore();
      }

      // 4. Draw Valid Piece Placement Options + Shaman Recall Targets during PlaceMeepleStep
      if (isMyTurn && pv.step === "PlaceMeepleStep" && pv.lastPlacedCoord) {
        const { sx, sy } = worldToScreen(
          pv.lastPlacedCoord.x,
          pv.lastPlacedCoord.y
        );
        const myColor =
          pv.seats.find((s) => s.seatNo === pv.activeSeatNo)?.color ?? "blue";
        const spreadAnchors = spreadCloseAnchors(
          pv.validPieceOptions.map((o) => o.anchor)
        );
        const optLabels = formatHgOptionLabels(pv.validPieceOptions);
        let focusedIdx = -1;

        for (let i = 0; i < pv.validPieceOptions.length; i++) {
          const opt = pv.validPieceOptions[i];
          const [ax, ay] = spreadAnchors[i] ?? opt.anchor;
          const px = sx + ax * ts;
          const py = sy + ay * ts;
          const tileHitId = `piece:${opt.featureId}:${opt.pieceType}`;
          const dockHitId = `dock_piece:${opt.featureId}:${opt.pieceType}`;
          const isFocused =
            hoveredIdRef.current === tileHitId ||
            hoveredIdRef.current === dockHitId;
          if (isFocused) focusedIdx = i;

          const accent =
            opt.pieceType === "hut"
              ? "#38bdf8"
              : opt.featureKind === "meadow"
                ? "#4ade80"
                : opt.featureKind === "river"
                  ? "#22d3ee"
                  : "#fde047";
          const haloR = Math.max(12, ts * (isFocused ? 0.22 : 0.17));
          const tokenS = Math.max(18, ts * (isFocused ? 0.35 : 0.27));

          ctx.save();
          ctx.beginPath();
          ctx.arc(px, py, haloR + pulse * (isFocused ? 4 : 2.2), 0, Math.PI * 2);
          ctx.fillStyle = isFocused
            ? "rgba(250, 204, 21, 0.34)"
            : "rgba(15, 23, 42, 0.56)";
          ctx.fill();
          ctx.lineWidth = isFocused ? 2.4 : 1.6;
          ctx.strokeStyle = isFocused ? "#fef08a" : accent;
          ctx.setLineDash(isFocused ? [] : [4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.globalAlpha = isFocused ? 1 : 0.88;
          drawHgPiece2D(
            ctx,
            px,
            py - (isFocused ? 4 : 0),
            tokenS,
            myColor,
            opt.pieceType,
            opt.featureKind,
            { noShadow: true, highlight: isFocused }
          );
          ctx.globalAlpha = 1;

          const lbl = optLabels[i];
          const hashIdx = lbl.indexOf("#");
          if (hashIdx >= 0) {
            const tag = lbl.slice(hashIdx);
            ctx.font = "900 8.5px system-ui, sans-serif";
            const tw = Math.max(16, ctx.measureText(tag).width + 6);
            const bx = Math.round(px + haloR * 0.48);
            const by = Math.round(py + haloR * 0.42);
            drawRoundedRect(ctx, bx - tw / 2, by - 6.5, tw, 13, 5);
            ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
            ctx.fill();
            ctx.lineWidth = 1.1;
            ctx.strokeStyle = accent;
            ctx.stroke();
            ctx.fillStyle = "#ffffff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(tag, bx, by + 0.5);
          }
          ctx.restore();

          regions.push({
            id: tileHitId,
            shape: "circle",
            x: px,
            y: py,
            radius: Math.max(16, ts * 0.22),
            data: { featureId: opt.featureId, pieceType: opt.pieceType },
          });
        }

        if (focusedIdx >= 0) {
          const tip = `Đặt ${optLabels[focusedIdx]}`;
          ctx.save();
          ctx.font = "900 11px system-ui, sans-serif";
          const tw = ctx.measureText(tip).width + 18;
          const th = 22;
          const tx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, sx + ts / 2));
          const ty = Math.max(th / 2 + 6, sy - 16);
          drawRoundedRect(ctx, tx - tw / 2, ty - th / 2, tw, th, 11);
          ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = "#fde047";
          ctx.stroke();
          ctx.fillStyle = "#fde047";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tip, tx, ty + 0.5);
          ctx.restore();
        }

        // Shaman recall halos on own existing pieces
        if (pv.shamanActive) {
          for (const st of pv.shamanTargets) {
            const { sx: tx, sy: ty } = worldToScreen(st.x, st.y);
            const px = tx + st.anchor[0] * ts;
            const py = ty + st.anchor[1] * ts;
            const rId = `shaman:${st.x},${st.y}:${st.featureId}`;
            const hov = hoveredIdRef.current === rId;
            ctx.save();
            ctx.beginPath();
            ctx.arc(px, py, ts * (0.26 + 0.04 * pulse), 0, Math.PI * 2);
            ctx.strokeStyle = hov ? "#f472b6" : "#a855f7";
            ctx.lineWidth = 3;
            ctx.setLineDash([5, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
            regions.push({
              id: rId,
              shape: "circle",
              x: px,
              y: py,
              radius: Math.max(20, ts * 0.28),
              data: { x: st.x, y: st.y, featureId: st.featureId },
            });
          }
        }
      }

      // 5. Completion Area Glow FX + EndGame Tally Board Overlay + Score Popups + Particles + Map Pings
      completionFxRef.current = completionFxRef.current.filter(
        (fx) => now - fx.startMs < fx.durMs
      );
      for (const fx of completionFxRef.current) {
        const t = (now - fx.startMs) / fx.durMs;
        const fadeIn = Math.min(1, t / 0.14);
        const fadeOut = t > 0.68 ? Math.max(0, (1 - t) / 0.32) : 1;
        const alpha = fadeIn * fadeOut;
        const fxPulse = 0.65 + 0.35 * Math.sin(now * 0.016);
        const tileSet = new Set(fx.tiles.map((c) => hgCoordKey(c.x, c.y)));

        ctx.save();
        ctx.globalAlpha = alpha * (0.18 + 0.12 * fxPulse);
        ctx.fillStyle = fx.color;
        for (const tc of fx.tiles) {
          const { sx, sy } = worldToScreen(tc.x, tc.y);
          drawRoundedRect(ctx, sx + 1, sy + 1, ts - 2, ts - 2, 5);
          ctx.fill();
        }

        const segs: Array<[number, number, number, number]> = [];
        for (const tc of fx.tiles) {
          const { sx, sy } = worldToScreen(tc.x, tc.y);
          if (!tileSet.has(hgCoordKey(tc.x, tc.y - 1))) segs.push([sx, sy, sx + ts, sy]);
          if (!tileSet.has(hgCoordKey(tc.x + 1, tc.y))) segs.push([sx + ts, sy, sx + ts, sy + ts]);
          if (!tileSet.has(hgCoordKey(tc.x, tc.y + 1))) segs.push([sx + ts, sy + ts, sx, sy + ts]);
          if (!tileSet.has(hgCoordKey(tc.x - 1, tc.y))) segs.push([sx, sy + ts, sx, sy]);
        }

        ctx.globalAlpha = alpha * 0.95;
        ctx.lineCap = "round";
        ctx.shadowColor = fx.color;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        for (const [x1, y1, x2, y2] of segs) {
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([12, 9]);
        ctx.lineDashOffset = -now * 0.08;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      drawHgEndGameTallyBoardOverlay(ctx, w, h, now, tally, worldToScreen, ts);
      particlesRef.current.update(dt);
      particlesRef.current.draw(ctx);

      activePopupsRef.current = activePopupsRef.current.filter(
        (p) => now - p.startMs < 2100
      );
      for (const pop of activePopupsRef.current) {
        const age = (now - pop.startMs) / 2100;
        const { sx, sy } = worldToScreen(pop.x, pop.y);
        const px = sx + ts / 2;
        const py = sy - age * 46;
        const popScale =
          age < 0.14
            ? 0.65 + (age / 0.14) * 0.45
            : age < 0.24
              ? 1.1 - ((age - 0.14) / 0.1) * 0.1
              : 1;
        ctx.save();
        ctx.globalAlpha = age > 0.72 ? (1 - age) / 0.28 : 1;
        ctx.translate(px, py);
        ctx.scale(popScale, popScale);
        ctx.font = "900 12.5px system-ui, sans-serif";
        const tw = ctx.measureText(pop.text).width + 18;
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 8;
        drawRoundedRect(ctx, -tw / 2, -13, tw, 26, 13);
        ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = pop.color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = pop.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pop.text, 0, 0.5);
        ctx.restore();
      }

      activeMapPingsRef.current = activeMapPingsRef.current.filter(
        (mp) => now - mp.startMs < mp.durMs
      );
      for (const mp of activeMapPingsRef.current) {
        const { sx, sy } = worldToScreen(mp.wx, mp.wy);
        drawCarcassonneMapPing2D(ctx, sx, sy, mp, now, w, h);
      }

      // Precompute Fixed Top-Right Draw Pile geometry so Scoreboard stays clear
      const pileTileS = isShortLandscape ? 50 : isPortrait ? 52 : 70;
      const pilePad = isShortLandscape ? 6 : 8;
      const pileBoxW = pileTileS + pilePad * 2;
      const pileBoxH = pileTileS + pilePad * 2;
      const pileBoxX = w - pileBoxW - (isShortLandscape || isPortrait ? 8 : 12);
      const pileBoxY = isPortrait ? 58 : isShortLandscape ? 6 : 8;

      const hasPendingOptDraw =
        optimisticDrawRef.current !== null &&
        optimisticDrawRef.current.actionSeq === pv.actionSeq &&
        pv.step === "DrawTileStep";
      const shownTilesRemaining = Math.max(
        0,
        pv.tilesRemaining -
          (hasPendingOptDraw && !optimisticDrawRef.current!.isMenhir ? 1 : 0)
      );
      const shownMenhirRemaining = Math.max(
        0,
        pv.menhirTilesRemaining -
          (hasPendingOptDraw && optimisticDrawRef.current!.isMenhir ? 1 : 0)
      );

      // 6. SCOREBOARD HUD (Top-Left across Desktop / Portrait / Short Landscape h<=500)
      const scorePad = 8;
      const seatCount = pv.seats.length;
      const sbH = isShortLandscape ? 36 : isPortrait ? 44 : 50;
      const pillGap = isShortLandscape || isPortrait ? 5 : 8;
      const maxPillW = isShortLandscape ? 132 : 156;
      const desiredW = seatCount * maxPillW + pillGap * Math.max(0, seatCount - 1);
      const maxScoreW = isPortrait
        ? w - scorePad * 2
        : Math.max(140, pileBoxX - scorePad * 2);
      const sbMaxW = Math.min(maxScoreW, isPortrait ? maxScoreW : desiredW);
      const pillW = Math.floor(
        (sbMaxW - pillGap * Math.max(0, seatCount - 1)) / Math.max(1, seatCount)
      );
      const sbStartX = scorePad;
      const sbY = isShortLandscape ? 6 : 8;

      anchors.scoreboard = {
        x: sbStartX - 4,
        y: sbY - 2,
        width: pillW * seatCount + pillGap * (seatCount - 1) + 8,
        height: sbH + 4,
      };

      for (let i = 0; i < seatCount; i++) {
        const s = pv.seats[i];
        const pal = HG_COLOR_META[s.color];
        const isAct = s.seatNo === pv.activeSeatNo && pv.step !== "MatchOver";
        const px = sbStartX + i * (pillW + pillGap);
        // Smoothly roll displayed score during match
        if (pv.step !== "MatchOver") {
          const curRoll = scoreRollRef.current[s.seatNo] ?? s.score;
          if (Math.abs(s.score - curRoll) < 0.15) {
            scoreRollRef.current[s.seatNo] = s.score;
          } else {
            scoreRollRef.current[s.seatNo] = curRoll + (s.score - curRoll) * Math.min(1, dt * 8.5);
          }
        }
        const liveScore =
          pv.step === "MatchOver" && tally.displayScores[s.seatNo] !== undefined
            ? tally.displayScores[s.seatNo]
            : Math.round(scoreRollRef.current[s.seatNo] ?? s.score);

        const flash = seatFlashRef.current[s.seatNo];
        const flashAge = flash ? now - flash.startMs : 9999;
        const isFlashing = flashAge < 1200;

        ctx.save();
        if (isFlashing) {
          const ft = flashAge / 1200;
          const bump = Math.sin(Math.min(1, ft * 3) * Math.PI) * 0.045;
          ctx.translate(px + pillW / 2, sbY + sbH / 2);
          ctx.scale(1 + bump, 1 + bump);
          ctx.translate(-(px + pillW / 2), -(sbY + sbH / 2));
        }
        drawRoundedRect(ctx, px, sbY, pillW, sbH, 10);
        ctx.fillStyle = isFlashing
          ? "rgba(21, 128, 61, 0.42)"
          : isAct
            ? "rgba(23, 37, 84, 0.94)"
            : "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.lineWidth = isFlashing ? 2.4 : isAct ? 2.2 : 1.2;
        ctx.strokeStyle = isFlashing ? "#4ade80" : isAct ? "#fde047" : pal.stroke;
        ctx.stroke();

        // Color dot + name + score
        const dotR = isShortLandscape ? 5 : 6.5;
        ctx.beginPath();
        ctx.arc(px + 10 + dotR * 0.3, sbY + (isShortLandscape ? 12 : 15), dotR, 0, Math.PI * 2);
        ctx.fillStyle = pal.fill;
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#f8fafc";
        ctx.font = `800 ${isShortLandscape ? 10 : isPortrait ? 10.5 : 11.5}px system-ui, sans-serif`;
        ctx.fillText(
          s.displayName,
          px + 20,
          sbY + (isShortLandscape ? 12 : 15),
          Math.max(24, pillW - 52)
        );

        ctx.textAlign = "right";
        ctx.fillStyle = "#fde047";
        ctx.font = `900 ${isShortLandscape ? 11.5 : 13}px system-ui, sans-serif`;
        ctx.fillText(`${liveScore}đ`, px + pillW - 8, sbY + (isShortLandscape ? 12 : 15));

        // Second line: rendered Tribe Member & Fishing Hut tokens + remaining counts
        const row2Y = sbY + sbH - (isShortLandscape ? 9.5 : 12);
        const tokenS = isShortLandscape ? 11 : 13;
        const isTightPill = pillW < 92;

        ctx.save();
        if (s.tribeLeft === 0) ctx.globalAlpha = 0.35;
        drawHgPiece2D(ctx, px + 14, row2Y, tokenS, s.color, "tribe", "forest", {
          noShadow: true,
        });
        ctx.restore();

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = s.tribeLeft > 0 ? "#e2e8f0" : "#64748b";
        ctx.font = `800 ${isShortLandscape ? 9.5 : 10.5}px system-ui, sans-serif`;
        ctx.fillText(String(s.tribeLeft), px + 22, row2Y + 0.5);

        if (pv.config.enableHuts) {
          const hutX = px + (isTightPill ? 40 : isShortLandscape ? 44 : 49);
          ctx.save();
          if (s.hutsLeft === 0) ctx.globalAlpha = 0.35;
          drawHgPiece2D(ctx, hutX, row2Y, tokenS, s.color, "hut", "hut_spot", {
            noShadow: true,
          });
          ctx.restore();

          ctx.fillStyle = s.hutsLeft > 0 ? "#e2e8f0" : "#64748b";
          ctx.fillText(String(s.hutsLeft), hutX + 9, row2Y + 0.5);
        }
        if (isFlashing && flash) {
          const ft = flashAge / 1200;
          const badgeY = sbY + sbH + 8 - ft * 10;
          ctx.globalAlpha = ft > 0.65 ? (1 - ft) / 0.35 : 1;
          ctx.font = "900 10.5px system-ui, sans-serif";
          const dTxt = `+${flash.delta}đ`;
          const dw = ctx.measureText(dTxt).width + 12;
          drawRoundedRect(ctx, px + pillW - dw - 4, badgeY - 9, dw, 18, 9);
          ctx.fillStyle = "#16a34a";
          ctx.fill();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(dTxt, px + pillW - dw / 2 - 4, badgeY + 0.5);
        }
        ctx.restore();
      }

      // 7. ZOOM CONTROLS (bottom-left)
      const zoomBtnS = isShortLandscape ? 32 : 34;
      const zY = h - zoomBtnS - (isPortrait ? 8 : 10);
      const zButtons = [
        { id: "zoom_in", label: "+", x: 10 },
        { id: "zoom_out", label: "−", x: 10 + zoomBtnS + 5 },
        { id: "zoom_center", label: "⊙", x: 10 + (zoomBtnS + 5) * 2 },
      ];
      for (const zb of zButtons) {
        const hov = hoveredIdRef.current === zb.id;
        ctx.save();
        drawRoundedRect(ctx, zb.x, zY, zoomBtnS, zoomBtnS, 9);
        ctx.fillStyle = hov ? "rgba(51, 65, 85, 0.96)" : "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.strokeStyle = hov ? "#fde047" : "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = "#f8fafc";
        ctx.font = "900 15px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(zb.label, zb.x + zoomBtnS / 2, zY + zoomBtnS / 2 + 0.5);
        ctx.restore();
        regions.push({
          id: zb.id,
          shape: "rect",
          x: zb.x,
          y: zY,
          width: zoomBtnS,
          height: zoomBtnS,
        });
      }

      // 8. TOP-RIGHT DRAW PILE & BOTTOM-RIGHT DRAWN TILE / MEEPLE DOCK
      if (pv.step !== "MatchOver") {
        // 8a. Fixed Top-Right Draw Pile (always visible; immediate decrement on click)
        const canDrawNow = isMyTurn && pv.step === "DrawTileStep" && !hasPendingOptDraw;
        anchors.drawPile = {
          x: pileBoxX,
          y: pileBoxY,
          width: pileBoxW,
          height: pileBoxH,
        };

        ctx.save();
        if (canDrawNow) {
          ctx.shadowColor = pv.pendingMenhirTurn
            ? `rgba(250, 204, 21, ${(0.45 + 0.4 * pulse).toFixed(2)})`
            : `rgba(253, 224, 71, ${(0.4 + 0.4 * pulse).toFixed(2)})`;
          ctx.shadowBlur = hoveredIdRef.current === "draw_pile" ? 26 : 12 + 12 * pulse;
        }
        drawRoundedRect(ctx, pileBoxX, pileBoxY, pileBoxW, pileBoxH, 13);
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fill();
        ctx.shadowBlur = 0;

        if (canDrawNow) {
          drawRoundedRect(ctx, pileBoxX, pileBoxY, pileBoxW, pileBoxH, 13);
          ctx.fillStyle = `rgba(250, 204, 21, ${(0.06 + 0.08 * pulse).toFixed(3)})`;
          ctx.fill();
          ctx.lineWidth = 2 + 1.2 * pulse;
          ctx.strokeStyle = pv.pendingMenhirTurn ? "#fef08a" : "#fde047";
        } else {
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        }
        ctx.stroke();

        drawHgDrawPile2D(
          ctx,
          pileBoxX + pilePad,
          pileBoxY + pilePad,
          pileTileS,
          shownTilesRemaining,
          shownMenhirRemaining,
          pv.pendingMenhirTurn,
          canDrawNow,
          hoveredIdRef.current === "draw_pile",
          pulse
        );

        if (pv.config.enableMenhirTiles && !pv.pendingMenhirTurn && shownMenhirRemaining > 0) {
          const menBadgeTxt = `M:${shownMenhirRemaining}`;
          ctx.font = "900 9.5px system-ui, sans-serif";
          const mbW = Math.max(34, ctx.measureText(menBadgeTxt).width + 10);
          const mbH = 16;
          const mbX = Math.round(pileBoxX + (pileBoxW - mbW) / 2);
          const mbY = pileBoxY + pileBoxH + 3;
          drawRoundedRect(ctx, mbX, mbY, mbW, mbH, 7);
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = "rgba(253, 224, 71, 0.7)";
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.fillText(menBadgeTxt, mbX + mbW / 2, mbY + mbH / 2 + 0.5);
        }

        if (canDrawNow) {
          regions.push({
            id: "draw_pile",
            shape: "rect",
            x: pileBoxX,
            y: pileBoxY,
            width: pileBoxW,
            height: pileBoxH,
          });
        }
        ctx.restore();

        // 8b. Bottom-Right Drawn Tile / PlaceMeeple Controls
        if (pv.step === "PlaceTileStep" && pv.currentTile) {
          const tileCardS = isShortLandscape ? 64 : isPortrait ? 64 : 84;
          const cardPad = 8;
          const dockW = tileCardS + cardPad * 2;
          const dockH = tileCardS + cardPad * 2;
          const dockX = w - dockW - (isShortLandscape || isPortrait ? 10 : 14);
          const dockY = h - dockH - (isShortLandscape || isPortrait ? 10 : 14);

          anchors.actionPanel = { x: dockX, y: dockY, width: dockW, height: dockH };

          ctx.save();
          drawRoundedRect(ctx, dockX, dockY, dockW, dockH, 14);
          ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = isMyTurn ? "#fde047" : "rgba(148, 163, 184, 0.45)";
          ctx.stroke();

          const flight = drawFlightRef.current;
          const flightElapsed = flight ? now - flight.startMs : 9999;
          if (flight && flightElapsed < flight.durMs) {
            const ft = Math.max(0, Math.min(1, flightElapsed / flight.durMs));
            const easeOut = 1 - (1 - ft) ** 3;
            const startCx = pileBoxX + pilePad + pileTileS / 2;
            const startCy = pileBoxY + pilePad + pileTileS / 2;
            const endCx = dockX + cardPad + tileCardS / 2;
            const endCy = dockY + cardPad + tileCardS / 2;
            const curCx =
              startCx + (endCx - startCx) * easeOut - Math.sin(ft * Math.PI) * 36;
            const curCy = startCy + (endCy - startCy) * easeOut;
            const curS = pileTileS + (tileCardS - pileTileS) * easeOut;
            const flipScaleX = Math.max(0.06, Math.abs(Math.cos(ft * Math.PI)));
            const liftScale = 1 + Math.sin(ft * Math.PI) * 0.16;

            ctx.save();
            ctx.translate(curCx, curCy);
            ctx.scale(flipScaleX * liftScale, liftScale);
            if (ft < 0.5) {
              drawHgTileBack2D(
                ctx,
                -curS / 2,
                -curS / 2,
                curS,
                flight.isMenhir
              );
            } else {
              drawHgTileFace2D(
                ctx,
                pv.currentTile.templateCode,
                activeDraft?.rotation ?? 0,
                -curS / 2,
                -curS / 2,
                curS,
                {
                  outlineColor: pv.currentTile.isMenhir ? "#fde047" : "#38bdf8",
                  outlineWidth: 2,
                }
              );
            }
            ctx.restore();
          } else {
            if (flight) drawFlightRef.current = null;
            drawHgTileFace2D(
              ctx,
              pv.currentTile.templateCode,
              activeDraft?.rotation ?? 0,
              dockX + cardPad,
              dockY + cardPad,
              tileCardS,
              {
                outlineColor: pv.currentTile.isMenhir ? "#fde047" : "#38bdf8",
                outlineWidth: 2,
              }
            );
          }
          ctx.restore();
        } else if (isMyTurn && pv.step === "PlaceMeepleStep") {
          const opts = pv.validPieceOptions;
          const optLabels = formatHgOptionLabels(opts);
          const myColor =
            pv.seats.find((s) => s.seatNo === pv.activeSeatNo)?.color ?? "blue";
          const cols = opts.length >= 3 && !isPortrait ? 2 : opts.length >= 4 ? 2 : 1;
          const rowsCount = Math.ceil(opts.length / cols);
          const btnH = isShortLandscape ? 26 : 30;
          const btnGap = isShortLandscape ? 5 : 6;
          const padIn = isShortLandscape ? 8 : 10;
          const headerH = 22;
          const shamanH = pv.shamanActive ? 16 : 0;
          const skipH = isShortLandscape ? 28 : 32;
          const gridH =
            rowsCount > 0 ? rowsCount * btnH + (rowsCount - 1) * btnGap + 6 : 18;
          const dockW = isShortLandscape
            ? cols === 2
              ? 248
              : 186
            : isPortrait
              ? Math.min(w - 138, 232)
              : cols === 2
                ? 282
                : 214;
          const dockH = padIn * 2 + headerH + shamanH + gridH + skipH + 4;
          const dockX = w - dockW - (isShortLandscape || isPortrait ? 8 : 12);
          const dockY = h - dockH - (isShortLandscape || isPortrait ? 8 : 12);

          anchors.actionPanel = {
            x: dockX,
            y: dockY,
            width: dockW,
            height: dockH,
          };

          ctx.save();
          drawRoundedRect(ctx, dockX, dockY, dockW, dockH, 14);
          ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = "#fde047";
          ctx.stroke();

          const ctrlX = dockX + padIn;
          const ctrlW = dockW - padIn * 2;
          let curY = dockY + padIn;

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 ${isShortLandscape ? 9.5 : 10.5}px system-ui, sans-serif`;
          ctx.fillText(
            pv.shamanActive
              ? "ĐẶT QUÂN / THU HỒI PHÁP SƯ"
              : "CHỌN VỊ TRÍ ĐẶT QUÂN",
            ctrlX,
            curY + 9,
            ctrlW
          );
          curY += headerH;

          if (pv.shamanActive) {
            ctx.fillStyle = "#d8b4fe";
            ctx.font = "700 9.5px system-ui, sans-serif";
            ctx.fillText(
              "Bấm vòng tím trên bàn để thu hồi 1 quân",
              ctrlX,
              curY + 5,
              ctrlW
            );
            curY += shamanH;
          }

          if (opts.length === 0) {
            ctx.fillStyle = "#94a3b8";
            ctx.font = "700 10px system-ui, sans-serif";
            ctx.fillText("Không còn quân đặt", ctrlX, curY + 8, ctrlW);
            curY += 18;
          } else {
            const cellW = Math.floor((ctrlW - btnGap * (cols - 1)) / cols);
            for (let i = 0; i < opts.length; i++) {
              const opt = opts[i];
              const r = Math.floor(i / cols);
              const c = i % cols;
              const bx = ctrlX + c * (cellW + btnGap);
              const by = curY + r * (btnH + btnGap);
              const tileHitId = `piece:${opt.featureId}:${opt.pieceType}`;
              const dockHitId = `dock_piece:${opt.featureId}:${opt.pieceType}`;
              const isFocused =
                hoveredIdRef.current === tileHitId ||
                hoveredIdRef.current === dockHitId;
              const accent =
                opt.pieceType === "hut"
                  ? "#38bdf8"
                  : opt.featureKind === "meadow"
                    ? "#4ade80"
                    : opt.featureKind === "river"
                      ? "#22d3ee"
                      : "#fde047";

              drawRoundedRect(ctx, bx, by, cellW, btnH, 8);
              ctx.fillStyle = isFocused
                ? "rgba(250, 204, 21, 0.22)"
                : "rgba(30, 41, 59, 0.92)";
              ctx.fill();
              ctx.lineWidth = isFocused ? 1.8 : 1.1;
              ctx.strokeStyle = isFocused ? "#fde047" : accent;
              ctx.stroke();

              drawHgPiece2D(
                ctx,
                bx + 14,
                by + btnH / 2,
                isShortLandscape ? 12 : 14,
                myColor,
                opt.pieceType,
                opt.featureKind,
                { noShadow: true }
              );

              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillStyle = isFocused ? "#fef08a" : "#f8fafc";
              ctx.font = `800 ${isShortLandscape ? 9.5 : 10.5}px system-ui, sans-serif`;
              ctx.fillText(
                optLabels[i],
                bx + 26,
                by + btnH / 2 + 0.5,
                cellW - 30
              );

              regions.push({
                id: dockHitId,
                shape: "rect",
                x: bx,
                y: by,
                width: cellW,
                height: btnH,
                data: { featureId: opt.featureId, pieceType: opt.pieceType },
              });
            }
            curY += rowsCount * btnH + (rowsCount - 1) * btnGap + 6;
          }

          const skipY = dockY + dockH - skipH - padIn;
          const hovSkip = hoveredIdRef.current === "btn_skip_piece";
          drawRoundedRect(ctx, ctrlX, skipY, ctrlW, skipH, 8);
          ctx.fillStyle = hovSkip ? "#64748b" : "#475569";
          ctx.fill();
          if (hovSkip) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          ctx.fillStyle = "#ffffff";
          ctx.font = `900 ${isShortLandscape ? 10 : 11}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(
            "Bỏ qua / Xong lượt →",
            ctrlX + ctrlW / 2,
            skipY + skipH / 2 + 0.5,
            ctrlW - 8
          );
          regions.push({
            id: "btn_skip_piece",
            shape: "rect",
            x: ctrlX,
            y: skipY,
            width: ctrlW,
            height: skipH,
          });
          ctx.restore();
        } else {
          anchors.actionPanel = anchors.drawPile;
        }
      } else {
        // End-Game HUD & Summary Overlay
        drawHgEndGameTallyHud(
          ctx,
          w,
          h,
          now,
          pv,
          tally,
          hoveredIdRef.current,
          regions
        );

        if (tally.phase === "summary") {
          // Spawn celebratory confetti particles continuously
          if (now - confettiLastSpawnRef.current > 90) {
            confettiLastSpawnRef.current = now;
            const confettiColors = ["#fde047", "#4ade80", "#38bdf8", "#f472b6", "#fb923c"];
            for (let c = 0; c < 3; c++) {
              particlesRef.current.spawn({
                x: Math.random() * w,
                y: -6,
                vx: (Math.random() - 0.5) * 48,
                vy: 55 + Math.random() * 65,
                radius: 2.5 + Math.random() * 2.4,
                color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
                life: 2.2 + Math.random() * 1.2,
                maxLife: 3.4,
              });
            }
          }

          const sorted = [...pv.seats].sort((a, b) => b.score - a.score);
          const modalW = Math.min(isPortrait ? w - 20 : 500, w - 24);
          const modalH = Math.min(
            h - 24,
            (isShortLandscape ? 160 : 196) + sorted.length * (isShortLandscape ? 32 : 38)
          );
          const mx = Math.round((w - modalW) / 2);
          const my = Math.round((h - modalH) / 2);

          // Smooth easeOutBack modal pop-in animation
          const sumAge = Math.max(0, now - tally.finishedAtMs);
          const st = Math.min(1, sumAge / 340);
          const c1 = 1.70158;
          const c3 = c1 + 1;
          const popScale =
            st >= 1 ? 1 : 1 + c3 * (st - 1) ** 3 + c1 * (st - 1) ** 2;

          ctx.save();
          ctx.fillStyle = `rgba(2, 6, 23, ${(0.65 * Math.min(1, st * 1.4)).toFixed(2)})`;
          ctx.fillRect(0, 0, w, h);

          ctx.translate(mx + modalW / 2, my + modalH / 2);
          ctx.scale(popScale, popScale);
          ctx.translate(-(mx + modalW / 2), -(my + modalH / 2));

          drawRoundedRect(ctx, mx, my, modalW, modalH, 16);
          ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#fde047";
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 ${isShortLandscape ? 15 : 18}px Georgia, serif`;
          ctx.fillText("TỔNG KẾT THỜI TIỀN SỬ", mx + modalW / 2, my + 24);

          const headY = my + 52;
          ctx.fillStyle = "#94a3b8";
          ctx.font = "800 10px system-ui, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText("Bộ lạc", mx + 16, headY);
          ctx.textAlign = "center";
          const colsX = [
            mx + modalW * 0.44,
            mx + modalW * 0.55,
            mx + modalW * 0.66,
            mx + modalW * 0.77,
            mx + modalW * 0.87,
          ];
          ["Rừng", "Sông", "Bonus", "Chòi", "Săn"].forEach((lbl, idx) => {
            ctx.fillText(lbl, colsX[idx], headY);
          });
          ctx.textAlign = "right";
          ctx.fillText("Tổng", mx + modalW - 14, headY);

          const rowH = isShortLandscape ? 30 : 36;
          sorted.forEach((s, idx) => {
            const ry = headY + 18 + idx * rowH;
            const pal = HG_COLOR_META[s.color];
            const isWin = idx === 0;
            drawRoundedRect(ctx, mx + 10, ry, modalW - 20, rowH - 4, 8);
            ctx.fillStyle = isWin
              ? "rgba(234, 179, 8, 0.16)"
              : "rgba(30, 41, 59, 0.65)";
            ctx.fill();

            ctx.textAlign = "left";
            ctx.fillStyle = pal.light;
            ctx.font = "800 11.5px system-ui, sans-serif";
            ctx.fillText(
              `${isWin ? "🏆 " : ""}${s.displayName}`,
              mx + 18,
              ry + (rowH - 4) / 2,
              modalW * 0.34
            );
            ctx.textAlign = "center";
            ctx.fillStyle = "#cbd5e1";
            ctx.font = "700 10.5px system-ui, sans-serif";
            const vals = [
              s.scoreBreakdown.forests,
              s.scoreBreakdown.rivers,
              s.scoreBreakdown.bonuses,
              s.scoreBreakdown.huts,
              s.scoreBreakdown.hunters,
            ];
            vals.forEach((v, cIdx) => {
              ctx.fillText(String(v), colsX[cIdx], ry + (rowH - 4) / 2);
            });
            ctx.textAlign = "right";
            ctx.fillStyle = "#fde047";
            ctx.font = "900 12.5px system-ui, sans-serif";
            ctx.fillText(`${s.score}`, mx + modalW - 16, ry + (rowH - 4) / 2);
          });

          // Bottom action buttons
          const btnY = my + modalH - 46;
          const btnW = Math.min(130, Math.floor((modalW - 44) / 3));
          const bGap = 8;
          const bStart = Math.round(mx + (modalW - (btnW * 3 + bGap * 2)) / 2);

          const drawModalBtn = (
            id: string,
            bx: number,
            lbl: string,
            bg: string,
            fg: string
          ) => {
            drawRoundedRect(ctx, bx, btnY, btnW, 34, 9);
            ctx.fillStyle = bg;
            ctx.fill();
            ctx.fillStyle = fg;
            ctx.font = "900 11px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(lbl, bx + btnW / 2, btnY + 17.5);
            regions.push({ id, shape: "rect", x: bx, y: btnY, width: btnW, height: 34 });
          };

          drawModalBtn("btn_inspect_board", bStart, "🔍 Xem Bàn", "#334155", "#f8fafc");
          drawModalBtn("btn_replay_tally", bStart + btnW + bGap, "🎞 Phát Lại", "#0284c7", "#ffffff");
          drawModalBtn("btn_rematch", bStart + (btnW + bGap) * 2, "🔄 Chơi Lại", "#eab308", "#0f172a");
          ctx.restore();
        }
      }

      // Floating Menhir Bonus Banner Toast (top-center below scoreboard)
      const banner = bannerToastRef.current;
      if (banner) {
        const bAge = now - banner.startMs;
        if (bAge >= banner.durMs) {
          bannerToastRef.current = null;
        } else {
          const bt = bAge / banner.durMs;
          const alpha = bt < 0.12 ? bt / 0.12 : bt > 0.78 ? (1 - bt) / 0.22 : 1;
          const slideY = bt < 0.14 ? (1 - bt / 0.14) * -14 : 0;
          const bw = Math.min(w - 24, 300);
          const bh = 44;
          const bx = Math.round((w - bw) / 2);
          const by = Math.round(sbY + sbH + 10 + slideY);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.shadowColor = "rgba(250, 204, 21, 0.45)";
          ctx.shadowBlur = 14;
          drawRoundedRect(ctx, bx, by, bw, bh, 14);
          ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.lineWidth = 2;
          ctx.strokeStyle = banner.color;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = banner.color;
          ctx.font = "900 11.5px system-ui, sans-serif";
          ctx.fillText(banner.text, bx + bw / 2, by + 15, bw - 16);
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "700 10px system-ui, sans-serif";
          ctx.fillText(banner.sub, bx + bw / 2, by + 31, bw - 16);
          ctx.restore();
        }
      }

      if (propsRef.current.tourAnchorsRef) {
        propsRef.current.tourAnchorsRef.current = anchors;
      }
      hitRegionsRef.current = regions;
      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full block touch-none select-none"
      aria-label="Bàn cờ Carcassonne: Thợ Săn & Hái Lượm"
    />
  );
}
