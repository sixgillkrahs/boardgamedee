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
  drawHgTileFace2D,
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
  const activePopupsRef = useRef<
    Array<{ x: number; y: number; text: string; color: string; startMs: number }>
  >([]);
  const activeMapPingsRef = useRef<ActiveMapPing[]>([]);
  const lastProcessedPingIdRef = useRef<string | null>(null);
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

  // Handle incoming map ping
  useEffect(() => {
    if (!incomingPing || incomingPing.id === lastProcessedPingIdRef.current) {
      return;
    }
    lastProcessedPingIdRef.current = incomingPing.id;
    if (!pingMuted) {
      playCarcassonnePingSfx(incomingPing.kind, true);
    }
    if (
      typeof incomingPing.wx === "number" &&
      typeof incomingPing.wy === "number"
    ) {
      activeMapPingsRef.current.push({
        id: incomingPing.id,
        kind: incomingPing.kind,
        wx: incomingPing.wx,
        wy: incomingPing.wy,
        senderName: incomingPing.senderName,
        startMs: performance.now(),
        durMs: 2500,
      });
      if (activeMapPingsRef.current.length > 10) {
        activeMapPingsRef.current = activeMapPingsRef.current.slice(-10);
      }
    }
  }, [incomingPing, pingMuted]);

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

    const nowMs = performance.now();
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
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14 + (i % 2) * 0.15;
        const speed = 34 + (i % 4) * 18;
        particlesRef.current.spawn({
          x: cx + Math.cos(ang) * ts * 0.42,
          y: cy + Math.sin(ang) * ts * 0.42,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: 2 + (i % 3) * 0.9,
          color: dustColors[i % dustColors.length],
          life: 0.36 + (i % 3) * 0.1,
          maxLife: 0.56,
        });
      }
    }

    if (playerView.scorePopups.length > 0) {
      const hasForest = playerView.scorePopups.some((sp) => sp.kind === "forest");
      playCarcassonneSfx(hasForest ? "complete_city" : "score_chime", soundEnabled);
      for (const sp of playerView.scorePopups) {
        const col = HG_COLOR_META[sp.color].light;
        activePopupsRef.current.push({
          x: sp.x,
          y: sp.y,
          text: `+${sp.points}đ ${sp.labelVi.split("(")[0].trim()}`,
          color: col,
          startMs: nowMs,
        });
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
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (pv.step === "DrawTileStep" && e.code === "Space") {
        e.preventDefault();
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
      if (id === "btn_confirm_draft" && hit.data) {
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
      if (id.startsWith("piece:") && hit.data) {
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
          const { sx, sy } = worldToScreen(pos.x, pos.y);
          if (sx + ts < 0 || sy + ts < 0 || sx > w || sy > h) continue;
          const slotId = `slot:${k}`;
          const isSel =
            activeDraft?.x === pos.x && activeDraft?.y === pos.y;
          drawHgPlacementSlot2D(
            ctx,
            sx,
            sy,
            ts,
            now,
            isSel,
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

      // 2. Draw Placed Board Tiles & Pieces
      for (const tile of Object.values(pv.board)) {
        const { sx, sy } = worldToScreen(tile.x, tile.y);
        if (sx + ts < -20 || sy + ts < -20 || sx > w + 20 || sy > h + 20) {
          continue;
        }
        const k = hgCoordKey(tile.x, tile.y);
        let drawX = sx;
        let drawY = sy;
        let drawS = ts;

        if (lastTilePopRef.current?.key === k) {
          const elapsed = now - lastTilePopRef.current.startMs;
          if (elapsed < 340) {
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
        drawHgTileFace2D(ctx, tile.templateCode, tile.rotation, drawX, drawY, drawS, {
          outlineColor: isRecent ? "#fde047" : "#29180d",
          outlineWidth: isRecent ? 2.4 : 1.4,
        });

        // Draw subtle Hunting Trap bronze tag on covered meadow tiles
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

          drawHgPiece2D(
            ctx,
            drawX + rotX * drawS,
            drawY + rotY * drawS,
            drawS * 0.42,
            p.color,
            p.pieceType,
            p.featureKind
          );
        }
      }

      // 3. Draw Staged Draft Tile Ghost
      if (isMyTurn && pv.step === "PlaceTileStep" && pv.currentTile && activeDraft) {
        const { sx, sy } = worldToScreen(activeDraft.x, activeDraft.y);
        drawHgTileFace2D(
          ctx,
          pv.currentTile.templateCode,
          activeDraft.rotation,
          sx,
          sy,
          ts,
          {
            alpha: 0.94,
            outlineColor: "#4ade80",
            outlineWidth: 3,
          }
        );
      }

      // 4. Draw Valid Piece Placement Options + Shaman Recall Targets during PlaceMeepleStep
      if (isMyTurn && pv.step === "PlaceMeepleStep" && pv.lastPlacedCoord) {
        const { sx, sy } = worldToScreen(
          pv.lastPlacedCoord.x,
          pv.lastPlacedCoord.y
        );
        for (const opt of pv.validPieceOptions) {
          const px = sx + opt.anchor[0] * ts;
          const py = sy + opt.anchor[1] * ts;
          const rId = `piece:${opt.featureId}:${opt.pieceType}`;
          const hov = hoveredIdRef.current === rId;
          const rad = Math.max(12, ts * (hov ? 0.2 : 0.175));

          ctx.save();
          ctx.beginPath();
          ctx.arc(px, py, rad + pulse * 3, 0, Math.PI * 2);
          ctx.fillStyle =
            opt.pieceType === "hut"
              ? "rgba(14, 165, 233, 0.36)"
              : opt.featureKind === "meadow"
                ? "rgba(34, 197, 94, 0.38)"
                : "rgba(250, 204, 21, 0.38)";
          ctx.fill();

          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fillStyle = hov ? "#fef08a" : "#0f172a";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle =
            opt.pieceType === "hut"
              ? "#38bdf8"
              : opt.featureKind === "meadow"
                ? "#4ade80"
                : "#fde047";
          ctx.stroke();

          ctx.font = `900 ${Math.round(rad * 1.15)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = hov ? "#0f172a" : "#ffffff";
          const icon =
            opt.pieceType === "hut"
              ? "⛺"
              : opt.featureKind === "meadow"
                ? "🏃"
                : opt.featureKind === "forest"
                  ? "🌲"
                  : "🐟";
          ctx.fillText(icon, px, py + 0.5);
          ctx.restore();

          regions.push({
            id: rId,
            shape: "circle",
            x: px,
            y: py,
            radius: Math.max(18, rad + 4),
            data: { featureId: opt.featureId, pieceType: opt.pieceType },
          });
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

      // 5. EndGame Tally Board Overlay + Score Popups + Particles + Map Pings
      drawHgEndGameTallyBoardOverlay(ctx, w, h, now, tally, worldToScreen, ts);
      particlesRef.current.update(dt);
      particlesRef.current.draw(ctx);

      activePopupsRef.current = activePopupsRef.current.filter(
        (p) => now - p.startMs < 2000
      );
      for (const pop of activePopupsRef.current) {
        const age = (now - pop.startMs) / 2000;
        const { sx, sy } = worldToScreen(pop.x, pop.y);
        const px = sx + ts / 2;
        const py = sy - age * 38;
        ctx.save();
        ctx.globalAlpha = age > 0.7 ? (1 - age) / 0.3 : 1;
        ctx.font = "900 12.5px system-ui, sans-serif";
        const tw = ctx.measureText(pop.text).width + 16;
        drawRoundedRect(ctx, px - tw / 2, py - 12, tw, 24, 12);
        ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
        ctx.fill();
        ctx.strokeStyle = pop.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = pop.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pop.text, px, py + 0.5);
        ctx.restore();
      }

      activeMapPingsRef.current = activeMapPingsRef.current.filter(
        (mp) => now - mp.startMs < mp.durMs
      );
      for (const mp of activeMapPingsRef.current) {
        const { sx, sy } = worldToScreen(mp.wx, mp.wy);
        drawCarcassonneMapPing2D(ctx, sx, sy, mp, now, w, h);
      }

      // 6. SCOREBOARD HUD (Desktop / Portrait / Short Landscape h<=500)
      const scorePad = 8;
      const seatCount = pv.seats.length;
      const sbH = isShortLandscape ? 36 : isPortrait ? 44 : 50;
      const sbMaxW = Math.min(
        w - scorePad * 2,
        isShortLandscape ? w - 16 : isPortrait ? w - 12 : seatCount * 158
      );
      const pillGap = isShortLandscape || isPortrait ? 5 : 8;
      const pillW = Math.floor(
        (sbMaxW - pillGap * (seatCount - 1)) / Math.max(1, seatCount)
      );
      const sbStartX = Math.round((w - (pillW * seatCount + pillGap * (seatCount - 1))) / 2);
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
        const liveScore =
          pv.step === "MatchOver" && tally.displayScores[s.seatNo] !== undefined
            ? tally.displayScores[s.seatNo]
            : s.score;

        ctx.save();
        drawRoundedRect(ctx, px, sbY, pillW, sbH, 10);
        ctx.fillStyle = isAct
          ? "rgba(23, 37, 84, 0.94)"
          : "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.lineWidth = isAct ? 2.2 : 1.2;
        ctx.strokeStyle = isAct ? "#fde047" : pal.stroke;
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

        // Second line: tribe & huts left
        ctx.textAlign = "left";
        ctx.fillStyle = pal.light;
        ctx.font = `700 ${isShortLandscape ? 9 : 10}px system-ui, sans-serif`;
        ctx.fillText(
          `♟${s.tribeLeft}  ⛺${s.hutsLeft}`,
          px + 10,
          sbY + sbH - (isShortLandscape ? 9 : 12),
          pillW - 16
        );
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

      // 8. DRAW PILE & ACTION DOCK (Responsive across Desktop / Portrait / Short Landscape h<=500)
      if (pv.step !== "MatchOver") {
        const pileSize = isShortLandscape ? 54 : isPortrait ? 52 : 68;
        const dockW = isShortLandscape ? 148 : isPortrait ? Math.min(w - 16, 360) : 256;
        const dockH = isShortLandscape
          ? 144
          : isPortrait
            ? 84
            : 132;
        const dockX = isShortLandscape
          ? w - dockW - 8
          : isPortrait
            ? Math.round((w - dockW) / 2)
            : w - dockW - 12;
        const dockY = isShortLandscape
          ? h - dockH - 8
          : isPortrait
            ? h - dockH - 48
            : h - dockH - 12;

        anchors.actionPanel = {
          x: dockX,
          y: dockY,
          width: dockW,
          height: dockH,
        };

        ctx.save();
        drawRoundedRect(ctx, dockX, dockY, dockW, dockH, 14);
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = isMyTurn ? "#fde047" : "rgba(148, 163, 184, 0.45)";
        ctx.stroke();

        // Draw Pile / Current Tile thumbnail inside dock
        const thumbX = dockX + 10;
        const thumbY = dockY + Math.round((dockH - pileSize) / 2);
        anchors.drawPile = {
          x: thumbX - 4,
          y: thumbY - 4,
          width: pileSize + 8,
          height: pileSize + 8,
        };

        if (pv.currentTile) {
          drawHgTileFace2D(
            ctx,
            pv.currentTile.templateCode,
            activeDraft?.rotation ?? 0,
            thumbX,
            thumbY,
            pileSize,
            {
              outlineColor: pv.currentTile.isMenhir ? "#fde047" : "#38bdf8",
              outlineWidth: 2,
            }
          );
        } else {
          drawHgDrawPile2D(
            ctx,
            thumbX,
            thumbY,
            pileSize,
            pv.tilesRemaining,
            pv.menhirTilesRemaining,
            pv.pendingMenhirTurn,
            isMyTurn && pv.step === "DrawTileStep",
            hoveredIdRef.current === "draw_pile",
            pulse
          );
          if (isMyTurn && pv.step === "DrawTileStep") {
            regions.push({
              id: "draw_pile",
              shape: "rect",
              x: thumbX,
              y: thumbY,
              width: pileSize,
              height: pileSize,
            });
          }
        }

        // Action Controls right side of thumb
        const ctrlX = thumbX + pileSize + 10;
        const ctrlW = dockX + dockW - ctrlX - 10;

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isMyTurn ? "#fde047" : "#cbd5e1";
        ctx.font = `900 ${isShortLandscape ? 10 : 11}px system-ui, sans-serif`;
        const turnSeat = pv.seats.find((s) => s.seatNo === pv.activeSeatNo);
        const statusTitle = isMyTurn
          ? pv.step === "DrawTileStep"
            ? pv.pendingMenhirTurn
              ? "✨ Rút mảnh Menhir!"
              : "Lượt bạn: Rút mảnh"
            : pv.step === "PlaceTileStep"
              ? "Đặt & Xoay mảnh"
              : pv.shamanActive
                ? "🔮 Đặt quân / Thu hồi"
                : "Đặt Quân / Bỏ qua"
          : `Đợi ${turnSeat?.displayName ?? "..."}`;
        ctx.fillText(statusTitle, ctrlX, dockY + 18, ctrlW);

        // Helper for dock button
        const drawDockBtn = (
          id: string,
          bx: number,
          by: number,
          bw: number,
          bh: number,
          label: string,
          bg: string,
          fg: string,
          data?: Record<string, unknown>
        ) => {
          const hov = hoveredIdRef.current === id;
          drawRoundedRect(ctx, bx, by, bw, bh, 8);
          ctx.fillStyle = bg;
          ctx.fill();
          if (hov) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          ctx.fillStyle = fg;
          ctx.font = `900 ${isShortLandscape ? 10 : 11}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5, bw - 8);
          regions.push({ id, shape: "rect", x: bx, y: by, width: bw, height: bh, data });
        };

        if (isMyTurn && pv.step === "DrawTileStep") {
          drawDockBtn(
            "btn_draw_tile",
            ctrlX,
            dockY + 34,
            ctrlW,
            isShortLandscape ? 36 : 38,
            pv.pendingMenhirTurn ? "✨ Rút Menhir" : "Rút Mảnh Đất",
            "#eab308",
            "#0f172a"
          );
        } else if (isMyTurn && pv.step === "PlaceTileStep") {
          if (activeDraft) {
            const halfW = Math.floor((ctrlW - 6) / 2);
            const btnY = dockY + 32;
            const btnH = isShortLandscape ? 32 : 34;
            drawDockBtn("btn_rotate_draft", ctrlX, btnY, halfW, btnH, "Xoay ↻", "#334155", "#f8fafc", activeDraft);
            drawDockBtn("btn_confirm_draft", ctrlX + halfW + 6, btnY, halfW, btnH, "Đặt ✓", "#22c55e", "#052e16", activeDraft);
            if (!isPortrait) {
              drawDockBtn("btn_cancel_draft", ctrlX, btnY + btnH + 6, ctrlW, 26, "Chọn ô khác", "#1e293b", "#94a3b8");
            }
          } else {
            ctx.fillStyle = "#94a3b8";
            ctx.font = "700 10.5px system-ui, sans-serif";
            ctx.fillText(
              "Chạm vào ô sáng trên bàn",
              ctrlX,
              dockY + 46,
              ctrlW
            );
          }
        } else if (isMyTurn && pv.step === "PlaceMeepleStep") {
          ctx.fillStyle = "#a7f3d0";
          ctx.font = "700 10px system-ui, sans-serif";
          ctx.fillText(
            pv.validPieceOptions.length > 0
              ? "Chạm vòng tròn trên mảnh"
              : "Không còn quân đặt",
            ctrlX,
            dockY + 35,
            ctrlW
          );
          drawDockBtn(
            "btn_skip_piece",
            ctrlX,
            dockY + (isShortLandscape ? 50 : 48),
            ctrlW,
            34,
            "Bỏ qua / Xong lượt ➔",
            "#475569",
            "#ffffff"
          );
        } else {
          ctx.fillStyle = "#94a3b8";
          ctx.font = "700 10px system-ui, sans-serif";
          ctx.fillText(
            `Còn ${pv.tilesRemaining} mảnh • ${pv.menhirTilesRemaining} Menhir`,
            ctrlX,
            dockY + 42,
            ctrlW
          );
        }
        ctx.restore();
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
          const sorted = [...pv.seats].sort((a, b) => b.score - a.score);
          const modalW = Math.min(isPortrait ? w - 20 : 500, w - 24);
          const modalH = Math.min(
            h - 24,
            (isShortLandscape ? 160 : 196) + sorted.length * (isShortLandscape ? 32 : 38)
          );
          const mx = Math.round((w - modalW) / 2);
          const my = Math.round((h - modalH) / 2);

          ctx.save();
          ctx.fillStyle = "rgba(2, 6, 23, 0.65)";
          ctx.fillRect(0, 0, w, h);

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
