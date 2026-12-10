"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  ParticleSystem,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawCarcassonneDrawPile2D,
  drawCarcassonneMeeple2D,
  drawCarcassonneTile2D,
  drawCarcassonneTileBack2D,
  getCarcassonneLobbyBgImage,
} from "@/canvas/carcassonne-art";
import { playCarcassonneSfx } from "@/canvas/carcassonne-fx";
import {
  computeEndGameMatchKey,
  createInitialEndGameTallyState,
  drawEndGameTallyBoardOverlay,
  drawEndGameTallyHud,
  skipEndGameTally,
  startEndGameTally,
  stepEndGameTally,
  type EndGameTallyState,
} from "@/canvas/carcassonne-endgame-fx";
import {
  ALL_TILE_TEMPLATES,
  canPlaceTileAt,
  CARCASSONNE_COLOR_META,
  coordKey,
  getAllValidTilePlacements,
  type CarcassonneCommand,
  type CarcassonnePlayerView,
  type MeepleType,
} from "@/cartridges/carcassonne";
import {
  drawCarcassonneMapPing2D,
  type ActiveMapPing,
} from "@/canvas/carcassonne-ping";
import type { RoomPingEvent } from "@/platform/event-bus";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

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

function formatCarcassonneOptionLabels(
  options: CarcassonnePlayerView["validMeepleOptions"]
): string[] {
  const counts = new Map<string, number>();
  const baseLabel = (kind: CarcassonnePlayerView["validMeepleOptions"][number]["featureKind"]) =>
    kind === "city"
      ? "Thành"
      : kind === "road"
        ? "Đường"
        : kind === "monastery"
          ? "Tu viện"
          : kind === "garden"
            ? "Vườn hoa"
            : "Đồng cỏ (Nằm)";
  for (const o of options) {
    counts.set(o.featureKind, (counts.get(o.featureKind) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  return options.map((o) => {
    const total = counts.get(o.featureKind) ?? 1;
    const base = baseLabel(o.featureKind);
    if (total <= 1) return base;
    const idx = (seen.get(o.featureKind) ?? 0) + 1;
    seen.set(o.featureKind, idx);
    return `${base} #${idx}`;
  });
}

function findValidRotationsAt(
  view: CarcassonnePlayerView,
  gx: number,
  gy: number,
  startRot: number
): number[] {
  if (!view.currentTile) return [];
  const valid: number[] = [];
  const base = startRot & 3;
  for (let step = 0; step < 4; step++) {
    const r = (base + step) & 3;
    if (
      canPlaceTileAt(view.board, view.currentTile, gx, gy, r, view.lastRiverDir)
    ) {
      valid.push(r);
    }
  }
  return valid;
}

export interface CarcassonneCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  isHost?: boolean;
  viewerSeatNo: number | null;
  playerView: CarcassonnePlayerView | null;
  soundEnabled?: boolean;
  incomingPing?: RoomPingEvent | null;
  incomingPings?: RoomPingEvent[];
  pingMuted?: boolean;
  mapPingMode?: boolean;
  onMapPingRequest?: (pos: {
    sx: number;
    sy: number;
    wx: number;
    wy: number;
  }) => void;
  onRematch?: () => void;
  onDispatchCommand: (cmd: CarcassonneCommand) => void;
}

export function CarcassonneCanvas({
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
  onMapPingRequest,
  onRematch,
  onDispatchCommand,
}: CarcassonneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleSystem>(new ParticleSystem());

  // Camera pan/zoom state (world units = tile grid coordinates)
  const camRef = useRef({ x: 0, y: 0, tileSize: 82 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origCamX: number;
    origCamY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origCamX: 0,
    origCamY: 0,
  });

  // Current tile rotation, movable draft placement, & preferred meeple type
  const rotationRef = useRef<number>(0);
  const draftPlacementRef = useRef<{
    x: number;
    y: number;
    rotation: number;
  } | null>(null);
  const preferredMeepleRef = useRef<MeepleType>("standard");
  const lastActionSeqRef = useRef<number>(0);
  const lastRecentTileSeqRef = useRef<number>(-1);
  const lastTilePopRef = useRef<{ key: string; startMs: number } | null>(null);
  const optimisticDrawActionSeqRef = useRef<number | null>(null);
  const drawFlightRef = useRef<{
    startMs: number;
    durMs: number;
    card: NonNullable<CarcassonnePlayerView["currentTile"]>;
  } | null>(null);
  const completionRingsRef = useRef<
    Array<{
      x: number;
      y: number;
      color: string;
      startMs: number;
      durMs: number;
      delayMs: number;
    }>
  >([]);
  const completedFeatureFxRef = useRef<
    Array<{
      kind: "city" | "road" | "monastery" | "garden";
      tiles: Array<{ x: number; y: number }>;
      center: { x: number; y: number };
      color: string;
      startMs: number;
      durMs: number;
    }>
  >([]);
  const celebrationBannerRef = useRef<{
    title: string;
    subtitle: string;
    color: string;
    startMs: number;
    durMs: number;
  } | null>(null);
  const activePopupsRef = useRef<
    Array<{
      x: number;
      y: number;
      text: string;
      color: string;
      startMs: number;
      durMs: number;
    }>
  >([]);
  const activeMapPingsRef = useRef<ActiveMapPing[]>([]);
  const seenMapPingIdRef = useRef<string | null>(null);
  const endGameTallyRef = useRef<EndGameTallyState>(
    createInitialEndGameTallyState()
  );

  const propsRef = useRef({
    mode,
    lobbySeats,
    isHost,
    viewerSeatNo,
    playerView,
    soundEnabled,
    incomingPing,
    pingMuted,
    mapPingMode,
    onMapPingRequest,
    onRematch,
    onDispatchCommand,
  });

  useEffect(() => {
    propsRef.current = {
      mode,
      lobbySeats,
      isHost,
      viewerSeatNo,
      playerView,
      soundEnabled,
      incomingPing,
      pingMuted,
      mapPingMode,
      onMapPingRequest,
      onRematch,
      onDispatchCommand,
    };
  });

  const seenMapPingIdsRef = useRef<Set<string>>(new Set());

  // Enqueue world-anchored map pings received via real-time SSE queue (never drops rapid bursts)
  useEffect(() => {
    const queue =
      incomingPings && incomingPings.length > 0
        ? incomingPings
        : incomingPing
          ? [incomingPing]
          : [];
    if (queue.length === 0) return;

    const seen = seenMapPingIdsRef.current;
    const nowMs = performance.now();
    for (const p of queue) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      if (pingMuted) continue;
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
  }, [incomingPing, incomingPings, pingMuted]);

  // React to state transitions: SFX, tile drop animation, score popups, auto-rotate to valid orientation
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
    optimisticDrawActionSeqRef.current = null;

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
      const k = coordKey(newlyPlaced.x, newlyPlaced.y);
      lastTilePopRef.current = { key: k, startMs: nowMs };
      playCarcassonneSfx("tile_place", soundEnabled);

      // Spawn warm tabletop dust puffs & subtle golden sparkles around the 4 edges on touchdown
      const canvas = canvasRef.current;
      const cw = canvas ? canvas.clientWidth : 900;
      const ch = canvas ? canvas.clientHeight : 600;
      const ts = Math.round(camRef.current.tileSize);
      const originX = Math.round(cw / 2 - camRef.current.x * ts - ts / 2);
      const originY = Math.round(ch / 2 - camRef.current.y * ts - ts / 2);
      const cx = originX + newlyPlaced.x * ts + ts / 2;
      const cy = originY + newlyPlaced.y * ts + ts / 2;
      const dustColors = ["#fde68a", "#fef3c7", "#d6c7ab", "#ffffff"];
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14 + (i % 2) * 0.15;
        const edgeDist = ts * 0.42;
        const speed = 34 + (i % 4) * 18;
        particlesRef.current.spawn({
          x: cx + Math.cos(ang) * edgeDist,
          y: cy + Math.sin(ang) * edgeDist,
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
      const hasCity = playerView.scorePopups.some((sp) =>
        sp.labelVi.toLowerCase().includes("thành")
      );
      playCarcassonneSfx(
        hasCity ? "complete_city" : "score_chime",
        soundEnabled
      );

      const canvas = canvasRef.current;
      const cw = canvas ? canvas.clientWidth : 900;
      const ch = canvas ? canvas.clientHeight : 600;
      const ts = Math.round(camRef.current.tileSize);
      const originX = Math.round(cw / 2 - camRef.current.x * ts - ts / 2);
      const originY = Math.round(ch / 2 - camRef.current.y * ts - ts / 2);

      for (const sp of playerView.scorePopups) {
        const col = CARCASSONNE_COLOR_META[sp.color].light;
        activePopupsRef.current.push({
          x: sp.x,
          y: sp.y,
          text: `+${sp.points} ${sp.labelVi.split("(")[0].trim()}`,
          color: col,
          startMs: nowMs,
          durMs: 1900,
        });
        // Register full-feature perimeter / sanctuary highlight animation
        const inferredKind: "city" | "road" | "monastery" | "garden" =
          sp.kind ??
          (sp.labelVi.toLowerCase().includes("thành")
            ? "city"
            : sp.labelVi.toLowerCase().includes("tu viện")
              ? "monastery"
              : sp.labelVi.toLowerCase().includes("vườn")
                ? "garden"
                : "road");
        const fxTiles =
          sp.tileCoords && sp.tileCoords.length > 0
            ? sp.tileCoords
            : [{ x: sp.x, y: sp.y }];
        completedFeatureFxRef.current.push({
          kind: inferredKind,
          tiles: fxTiles,
          center: { x: sp.x, y: sp.y },
          color: col,
          startMs: nowMs,
          durMs: inferredKind === "city" || inferredKind === "monastery" ? 1850 : 1400,
        });

        // Two concentric expanding golden shockwave rings around the completed feature
        completionRingsRef.current.push(
          { x: sp.x, y: sp.y, color: "#fde047", startMs: nowMs, durMs: 950, delayMs: 0 },
          { x: sp.x, y: sp.y, color: col, startMs: nowMs, durMs: 1050, delayMs: 160 }
        );

        // Festive confetti/sparkle particle bursts across the completed feature tiles
        const burstTargets =
          inferredKind === "city" ? fxTiles.slice(0, 6) : [{ x: sp.x, y: sp.y }];
        const perTileCount = Math.max(8, Math.floor(26 / burstTargets.length));
        const burstColors = ["#fde047", "#ffffff", col, "#38bdf8", "#4ade80"];
        for (const bt of burstTargets) {
          const sx = originX + bt.x * ts + ts / 2;
          const sy = originY + bt.y * ts + ts / 2;
          for (let i = 0; i < perTileCount; i++) {
            const ang = (Math.PI * 2 * i) / perTileCount + (i % 3) * 0.12;
            const speed = 55 + (i % 5) * 30;
            particlesRef.current.spawn({
              x: sx,
              y: sy,
              vx: Math.cos(ang) * speed,
              vy: Math.sin(ang) * speed - 22,
              radius: 2.5 + (i % 3) * 1.1,
              color: burstColors[i % burstColors.length],
              life: 0.75 + (i % 4) * 0.16,
              maxLife: 1.25,
            });
          }
        }
      }

      // Celebratory top-center completion banner
      const topPopup = [...playerView.scorePopups].sort(
        (a, b) => b.points - a.points
      )[0];
      const lbl = topPopup.labelVi.toLowerCase();
      const icon = lbl.includes("thành")
        ? "🏰"
        : lbl.includes("đường")
          ? "🛣"
          : lbl.includes("tu viện")
            ? "⛪"
            : lbl.includes("vườn")
              ? "🌸"
              : "✨";
      const seat = playerView.seats.find((s) => s.seatNo === topPopup.seatNo);
      celebrationBannerRef.current = {
        title: `${icon} HOÀN THÀNH ${topPopup.labelVi.split("(")[0].trim().toUpperCase()}!`,
        subtitle: `${seat?.displayName ?? "Người chơi"} nhận +${topPopup.points} điểm`,
        color: CARCASSONNE_COLOR_META[topPopup.color].light,
        startMs: nowMs,
        durMs: 2300,
      };
    }

    if (playerView.step === "MatchOver") {
      const matchKey = computeEndGameMatchKey(playerView);
      if (endGameTallyRef.current.matchKey !== matchKey) {
        const startDelay = playerView.scorePopups.length > 0 ? 1150 : 280;
        startEndGameTally(
          endGameTallyRef.current,
          playerView,
          nowMs,
          matchKey,
          startDelay
        );
        if (endGameTallyRef.current.phase === "summary") {
          playCarcassonneSfx("fanfare", soundEnabled);
        }
      }
    } else if (endGameTallyRef.current.phase !== "idle") {
      endGameTallyRef.current = createInitialEndGameTallyState();
    }

    // Trigger 3D draw-and-flip flight animation when entering PlaceTileStep with a newly drawn tile
    if (playerView.step === "PlaceTileStep" && playerView.currentTile) {
      drawFlightRef.current = {
        startMs: nowMs,
        durMs: 540,
        card: playerView.currentTile,
      };
      playCarcassonneSfx("tile_draw", soundEnabled);
      const allValid = getAllValidTilePlacements(
        playerView.board,
        playerView.currentTile,
        playerView.lastRiverDir
      );
      const hasCurRot = allValid.some(
        (m) => m.rotation === (rotationRef.current & 3)
      );
      if (!hasCurRot && allValid.length > 0) {
        rotationRef.current = allValid[0].rotation;
      }
    }
  }, [playerView, soundEnabled, viewerSeatNo]);

  // Keyboard shortcuts: R / Space to rotate, Enter to confirm draft, Escape to cancel draft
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
      const pv = propsRef.current.playerView;
      if (!pv || pv.activeSeatNo !== propsRef.current.viewerSeatNo) {
        return;
      }
      if (pv.step === "DrawTileStep") {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (optimisticDrawActionSeqRef.current === pv.actionSeq) return;
          optimisticDrawActionSeqRef.current = pv.actionSeq;
          propsRef.current.onDispatchCommand({ type: "DRAW_TILE" });
        }
        return;
      }
      if (pv.step !== "PlaceTileStep") {
        return;
      }
      if (e.key === "r" || e.key === "R" || e.key === " ") {
        e.preventDefault();
        const draft = draftPlacementRef.current;
        if (draft && pv.currentTile) {
          const validRots = findValidRotationsAt(
            pv,
            draft.x,
            draft.y,
            draft.rotation + 1
          );
          if (validRots.length > 0 && validRots[0] !== draft.rotation) {
            const nextDraft = { ...draft, rotation: validRots[0] };
            draftPlacementRef.current = nextDraft;
            rotationRef.current = validRots[0];
            propsRef.current.onDispatchCommand({
              type: "STAGE_TILE",
              x: nextDraft.x,
              y: nextDraft.y,
              rotation: nextDraft.rotation,
            });
            playCarcassonneSfx("tile_rotate", propsRef.current.soundEnabled);
          }
        } else {
          rotationRef.current = (rotationRef.current + 1) & 3;
          playCarcassonneSfx("tile_rotate", propsRef.current.soundEnabled);
        }
      } else if (e.key === "Enter" && draftPlacementRef.current) {
        e.preventDefault();
        const draft = draftPlacementRef.current;
        draftPlacementRef.current = null;
        propsRef.current.onDispatchCommand({
          type: "PLACE_TILE",
          x: draft.x,
          y: draft.y,
          rotation: draft.rotation & 3,
        });
      } else if (e.key === "Escape" && draftPlacementRef.current) {
        e.preventDefault();
        draftPlacementRef.current = null;
        propsRef.current.onDispatchCommand({ type: "CLEAR_DRAFT" });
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
    let lastTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      if (
        canvas.width !== Math.floor(w * dpr) ||
        canvas.height !== Math.floor(h * dpr)
      ) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      const p = propsRef.current;
      const regions: HitRegion[] = [];

      if (p.mode === "lobby" || !p.playerView) {
        drawCarcassonneLobby(ctx, w, h, now);
      } else {
        if (p.playerView.step === "MatchOver") {
          stepEndGameTally(
            endGameTallyRef.current,
            p.playerView,
            now,
            dt,
            w,
            h,
            camRef.current,
            particlesRef.current,
            p.soundEnabled
          );
        }
        drawCarcassonneMatch(
          ctx,
          w,
          h,
          now,
          p.playerView,
          p.isHost,
          camRef.current,
          rotationRef.current,
          draftPlacementRef.current,
          preferredMeepleRef.current,
          lastTilePopRef.current,
          drawFlightRef.current,
          completionRingsRef.current,
          completedFeatureFxRef.current,
          celebrationBannerRef.current,
          activePopupsRef.current,
          endGameTallyRef.current,
          optimisticDrawActionSeqRef.current,
          hoveredIdRef.current,
          regions
        );
        // Clean expired popups & completion animations
        activePopupsRef.current = activePopupsRef.current.filter(
          (pp) => now - pp.startMs <= pp.durMs
        );
        completionRingsRef.current = completionRingsRef.current.filter(
          (rr) => now - rr.startMs <= rr.durMs + rr.delayMs
        );
        completedFeatureFxRef.current = completedFeatureFxRef.current.filter(
          (fx) => now - fx.startMs <= fx.durMs
        );
        if (
          celebrationBannerRef.current &&
          now - celebrationBannerRef.current.startMs >
            celebrationBannerRef.current.durMs
        ) {
          celebrationBannerRef.current = null;
        }
        if (
          drawFlightRef.current &&
          now - drawFlightRef.current.startMs > drawFlightRef.current.durMs
        ) {
          drawFlightRef.current = null;
        }
      }

      particlesRef.current.update(dt);
      particlesRef.current.draw(ctx);

      // Render live world-anchored Map Pings (Type 1) cleanly above board & below HUD modals
      if (p.mode === "match" && !p.pingMuted && activeMapPingsRef.current.length > 0) {
        activeMapPingsRef.current = activeMapPingsRef.current.filter(
          (mp) => now - mp.startMs < mp.durMs
        );
        const ts = Math.round(camRef.current.tileSize);
        const originX = Math.round(w / 2 - camRef.current.x * ts - ts / 2);
        const originY = Math.round(h / 2 - camRef.current.y * ts - ts / 2);
        for (const mp of activeMapPingsRef.current) {
          drawCarcassonneMapPing2D(
            ctx,
            originX + mp.wx * ts,
            originY + mp.wy * ts,
            mp,
            now,
            w,
            h
          );
        }
      }

      hitRegionsRef.current = regions;
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    const getLocalPoint = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    // Multi-touch pinch-to-zoom & smooth pan state
    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchActive = false;
    let suppressTapAfterPinch = false;
    let pinchStartDist = 1;
    let pinchStartTileSize = 82;
    let pinchAnchorWorldX = 0;
    let pinchAnchorWorldY = 0;

    const beginPinchFromActivePointers = () => {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return;
      const [p1, p2] = pts;
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5;
      const cw = canvas.clientWidth || 1;
      const ch = canvas.clientHeight || 1;
      const ts = camRef.current.tileSize;
      pinchActive = true;
      suppressTapAfterPinch = true;
      dragRef.current.active = false;
      dragRef.current.moved = false;
      pinchStartDist = Math.max(12, Math.hypot(p1.x - p2.x, p1.y - p2.y));
      pinchStartTileSize = ts;
      pinchAnchorWorldX = (mx - cw / 2) / ts + camRef.current.x + 0.5;
      pinchAnchorWorldY = (my - ch / 2) / ts + camRef.current.y + 0.5;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) return; // handled by contextmenu (rotate)
      const pt = getLocalPoint(e);
      activePointers.set(e.pointerId, pt);
      try {
        canvas.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore if unsupported
      }

      if (activePointers.size >= 2) {
        beginPinchFromActivePointers();
        return;
      }

      suppressTapAfterPinch = false;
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

      // Smooth 2-finger pinch-to-zoom + simultaneous midpoint pan (mobile / trackpad touch)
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
          camRef.current.x = dragRef.current.origCamX - dx / camRef.current.tileSize;
          camRef.current.y = dragRef.current.origCamY - dy / camRef.current.tileSize;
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

    const onPointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        pinchActive = false;
      }
      if (activePointers.size === 0) {
        dragRef.current.active = false;
        dragRef.current.moved = false;
        suppressTapAfterPinch = false;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);

      if (pinchActive || suppressTapAfterPinch) {
        if (activePointers.size < 2) {
          pinchActive = false;
        }
        if (activePointers.size === 1) {
          // Remaining finger continues smooth pan without accidental tap on release
          const [rem] = Array.from(activePointers.values());
          dragRef.current = {
            active: true,
            moved: true,
            startX: rem.x,
            startY: rem.y,
            origCamX: camRef.current.x,
            origCamY: camRef.current.y,
          };
        } else if (activePointers.size === 0) {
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
      const p = propsRef.current;

      // Type 1 Map Ping trigger: Alt + Click anywhere on board OR tap when Map Ping Mode (🎯) is armed!
      if (
        p.mode === "match" &&
        (e.altKey || p.mapPingMode) &&
        p.onMapPingRequest
      ) {
        const ts = Math.round(camRef.current.tileSize);
        const originX = Math.round(
          canvas.clientWidth / 2 - camRef.current.x * ts - ts / 2
        );
        const originY = Math.round(
          canvas.clientHeight / 2 - camRef.current.y * ts - ts / 2
        );
        const wx = Number(((pt.x - originX) / ts).toFixed(3));
        const wy = Number(((pt.y - originY) / ts).toFixed(3));
        p.onMapPingRequest({ sx: pt.x, sy: pt.y, wx, wy });
        return;
      }

      const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
      if (!hit) return;

      if (hit.id === "btn_draw_tile") {
        const pv = p.playerView;
        if (pv && optimisticDrawActionSeqRef.current === pv.actionSeq) return;
        if (pv) optimisticDrawActionSeqRef.current = pv.actionSeq;
        p.onDispatchCommand({ type: "DRAW_TILE" });
        return;
      }
      if (hit.id === "dock_tile_preview") {
        const draft = draftPlacementRef.current;
        const pv = p.playerView;
        if (draft && pv?.currentTile) {
          const validRots = findValidRotationsAt(
            pv,
            draft.x,
            draft.y,
            draft.rotation + 1
          );
          if (validRots.length > 0 && validRots[0] !== draft.rotation) {
            const nextDraft = { ...draft, rotation: validRots[0] };
            draftPlacementRef.current = nextDraft;
            rotationRef.current = validRots[0];
            p.onDispatchCommand({
              type: "STAGE_TILE",
              x: nextDraft.x,
              y: nextDraft.y,
              rotation: nextDraft.rotation,
            });
            playCarcassonneSfx("tile_rotate", p.soundEnabled);
          }
        } else {
          rotationRef.current = (rotationRef.current + 1) & 3;
          playCarcassonneSfx("tile_rotate", p.soundEnabled);
        }
        return;
      }
      if (hit.id === "btn_confirm_tile") {
        const draft = draftPlacementRef.current ?? p.playerView?.draftPlacement ?? null;
        if (!draft) return;
        draftPlacementRef.current = null;
        p.onDispatchCommand({
          type: "PLACE_TILE",
          x: draft.x,
          y: draft.y,
          rotation: draft.rotation & 3,
        });
        return;
      }
      if (hit.id === "btn_cancel_draft") {
        draftPlacementRef.current = null;
        p.onDispatchCommand({ type: "CLEAR_DRAFT" });
        return;
      }
      if (hit.id === "draft_tile") {
        const draft = draftPlacementRef.current ?? p.playerView?.draftPlacement ?? null;
        const pv = p.playerView;
        if (!draft || !pv?.currentTile) return;
        // Cycle to the next valid rotation at this exact cell
        for (let step = 1; step <= 3; step++) {
          const tryRot = (draft.rotation + step) & 3;
          if (
            canPlaceTileAt(
              pv.board,
              pv.currentTile,
              draft.x,
              draft.y,
              tryRot,
              pv.lastRiverDir
            )
          ) {
            const nextDraft = { ...draft, rotation: tryRot };
            draftPlacementRef.current = nextDraft;
            rotationRef.current = tryRot;
            p.onDispatchCommand({
              type: "STAGE_TILE",
              x: nextDraft.x,
              y: nextDraft.y,
              rotation: nextDraft.rotation,
            });
            playCarcassonneSfx("tile_rotate", p.soundEnabled);
            break;
          }
        }
        return;
      }
      if (hit.id === "btn_zoom_in") {
        camRef.current.tileSize = Math.min(132, camRef.current.tileSize + 14);
        return;
      }
      if (hit.id === "btn_zoom_out") {
        camRef.current.tileSize = Math.max(44, camRef.current.tileSize - 14);
        return;
      }
      if (hit.id === "btn_center") {
        camRef.current.x = 0;
        camRef.current.y = 0;
        camRef.current.tileSize = 82;
        return;
      }
      if (hit.id === "btn_skip_meeple") {
        p.onDispatchCommand({ type: "SKIP_MEEPLE" });
        return;
      }
      if (hit.id === "btn_recall_abbot") {
        p.onDispatchCommand({ type: "RECALL_ABBOT" });
        return;
      }
      if (hit.id === "btn_toggle_meeple_type") {
        preferredMeepleRef.current =
          preferredMeepleRef.current === "abbot" ? "standard" : "abbot";
        return;
      }
      if (hit.id === "btn_rematch") {
        p.onRematch?.();
        return;
      }
      if (hit.id === "btn_skip_tally" && p.playerView) {
        skipEndGameTally(
          endGameTallyRef.current,
          p.playerView,
          performance.now(),
          p.soundEnabled
        );
        return;
      }
      if (hit.id === "btn_replay_tally" && p.playerView) {
        startEndGameTally(
          endGameTallyRef.current,
          p.playerView,
          performance.now(),
          computeEndGameMatchKey(p.playerView),
          140
        );
        return;
      }
      if (hit.id === "btn_inspect_board") {
        endGameTallyRef.current.phase = "inspect_board";
        return;
      }
      if (hit.id === "btn_show_summary") {
        endGameTallyRef.current.phase = "summary";
        return;
      }

      if (hit.id.startsWith("place_cell:")) {
        const pv = p.playerView;
        if (!pv?.currentTile) return;
        const [, xs, ys] = hit.id.split(":");
        const gx = Number(xs);
        const gy = Number(ys);
        const validRots = findValidRotationsAt(pv, gx, gy, rotationRef.current);
        if (validRots.length === 0) return;
        const bestRot = validRots[0];
        rotationRef.current = bestRot;
        draftPlacementRef.current = {
          x: gx,
          y: gy,
          rotation: bestRot,
        };
        p.onDispatchCommand({
          type: "STAGE_TILE",
          x: gx,
          y: gy,
          rotation: bestRot,
        });
        playCarcassonneSfx("tile_place", p.soundEnabled);
        return;
      }

      if (
        hit.id.startsWith("meeple_opt:") ||
        hit.id.startsWith("dock_meeple_opt:")
      ) {
        const featureId = hit.id.startsWith("dock_meeple_opt:")
          ? hit.id.slice("dock_meeple_opt:".length)
          : hit.id.slice("meeple_opt:".length);
        const pv = p.playerView;
        const opt = pv?.validMeepleOptions.find(
          (o) => o.featureId === featureId
        );
        if (!opt) return;
        const chosenType: MeepleType = opt.meepleTypes.includes(
          preferredMeepleRef.current
        )
          ? preferredMeepleRef.current
          : opt.meepleTypes[0];
        playCarcassonneSfx("meeple_place", p.soundEnabled);
        p.onDispatchCommand({
          type: "PLACE_MEEPLE",
          featureId,
          meepleType: chosenType,
        });
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      const pv = propsRef.current.playerView;
      if (
        pv &&
        pv.step === "PlaceTileStep" &&
        pv.activeSeatNo === propsRef.current.viewerSeatNo
      ) {
        const draft = draftPlacementRef.current;
        if (draft && pv.currentTile) {
          const validRots = findValidRotationsAt(
            pv,
            draft.x,
            draft.y,
            draft.rotation + 1
          );
          if (validRots.length > 0 && validRots[0] !== draft.rotation) {
            const nextDraft = { ...draft, rotation: validRots[0] };
            draftPlacementRef.current = nextDraft;
            rotationRef.current = validRots[0];
            propsRef.current.onDispatchCommand({
              type: "STAGE_TILE",
              x: nextDraft.x,
              y: nextDraft.y,
              rotation: nextDraft.rotation,
            });
            playCarcassonneSfx("tile_rotate", propsRef.current.soundEnabled);
          }
        } else {
          rotationRef.current = (rotationRef.current + 1) & 3;
          playCarcassonneSfx("tile_rotate", propsRef.current.soundEnabled);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const cw = canvas.clientWidth || 1;
      const ch = canvas.clientHeight || 1;
      const prevTs = camRef.current.tileSize;
      const delta = e.deltaY > 0 ? -8 : 8;
      const nextTs = Math.max(44, Math.min(136, prevTs + delta));
      if (nextTs === prevTs) return;
      const anchorWx = (mx - cw / 2) / prevTs + camRef.current.x + 0.5;
      const anchorWy = (my - ch / 2) / prevTs + camRef.current.y + 0.5;
      camRef.current.tileSize = nextTs;
      camRef.current.x = anchorWx - 0.5 - (mx - cw / 2) / nextTs;
      camRef.current.y = anchorWy - 0.5 - (my - ch / 2) / nextTs;
    };

    const preventSafariGesture = (e: Event) => {
      e.preventDefault();
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("gesturestart", preventSafariGesture, { passive: false });
    canvas.addEventListener("gesturechange", preventSafariGesture, { passive: false });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("gesturestart", preventSafariGesture);
      canvas.removeEventListener("gesturechange", preventSafariGesture);
    };
  }, []);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-slate-800 bg-stone-950 shadow-2xl select-none">
      <canvas ref={canvasRef} className="w-full h-full block touch-none" />
    </div>
  );
}

function drawWoodTableBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
) {
  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    40,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.75
  );
  grad.addColorStop(0, "#2c221b");
  grad.addColorStop(1, "#16110e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawCarcassonneLobby(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number
) {
  const bg = getCarcassonneLobbyBgImage();
  if (bg) {
    // Full-bleed aspect-preserving cover crop with subtle gentle breathing motion
    const scaleBase = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
    const zoom = scaleBase * (1.03 + 0.012 * Math.sin(now * 0.0005));
    const dw = bg.naturalWidth * zoom;
    const dh = bg.naturalHeight * zoom;
    const panX = Math.sin(now * 0.00035) * 10;
    const dx = (w - dw) / 2 + panX;
    const dy = (h - dh) / 2;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bg, dx, dy, dw, dh);

    // Subtle top & bottom gradient scrims so title & player cards stay super crisp
    const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.32);
    topGrad.addColorStop(0, "rgba(15, 23, 42, 0.72)");
    topGrad.addColorStop(0.65, "rgba(15, 23, 42, 0.25)");
    topGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, h * 0.32);

    const botGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
    botGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
    botGrad.addColorStop(0.5, "rgba(15, 23, 42, 0.45)");
    botGrad.addColorStop(1, "rgba(15, 23, 42, 0.85)");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.restore();
  } else {
    drawWoodTableBackground(ctx, w, h);
  }

  const cx = w / 2;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(15, 23, 42, 0.85)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;

  ctx.fillStyle = "#fde047";
  ctx.font = "900 11px system-ui, sans-serif";
  ctx.fillText(
    "PHIÊN BẢN C3 (2021) • 72 MẢNH ĐẤT • SÔNG & TU VIỆN TRƯỞNG",
    cx,
    Math.max(30, h * 0.08)
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.min(48, Math.max(28, w * 0.058))}px Georgia, serif`;
  ctx.fillText("CARCASSONNE", cx, Math.max(66, h * 0.16));
  ctx.restore();
}

function drawCarcassonneMatch(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  view: CarcassonnePlayerView,
  isHost: boolean,
  cam: { x: number; y: number; tileSize: number },
  rotation: number,
  draftPlacement: { x: number; y: number; rotation: number } | null,
  preferredMeeple: MeepleType,
  lastTilePop: { key: string; startMs: number } | null,
  drawFlight: {
    startMs: number;
    durMs: number;
    card: NonNullable<CarcassonnePlayerView["currentTile"]>;
  } | null,
  completionRings: Array<{
    x: number;
    y: number;
    color: string;
    startMs: number;
    durMs: number;
    delayMs: number;
  }>,
  completedFeatureFx: Array<{
    kind: "city" | "road" | "monastery" | "garden";
    tiles: Array<{ x: number; y: number }>;
    center: { x: number; y: number };
    color: string;
    startMs: number;
    durMs: number;
  }>,
  celebrationBanner: {
    title: string;
    subtitle: string;
    color: string;
    startMs: number;
    durMs: number;
  } | null,
  activePopups: Array<{
    x: number;
    y: number;
    text: string;
    color: string;
    startMs: number;
    durMs: number;
  }>,
  endGameTally: EndGameTallyState,
  optimisticDrawActionSeq: number | null,
  hoveredId: string | null,
  regions: HitRegion[]
) {
  drawWoodTableBackground(ctx, w, h);

  // Subtle tabletop touchdown micro-shake (damped vertical thump when tile snaps down)
  let shakeY = 0;
  if (lastTilePop) {
    const impactAge = now - lastTilePop.startMs - 115;
    if (impactAge >= 0 && impactAge < 120) {
      const st = impactAge / 120;
      shakeY = Math.sin(st * Math.PI * 2.5) * (1 - st) * 2.4;
    }
  }

  const ts = Math.round(cam.tileSize);
  const originX = Math.round(w / 2 - cam.x * ts - ts / 2);
  const originY = Math.round(h / 2 - cam.y * ts - ts / 2 + shakeY);
  const worldToScreen = (gx: number, gy: number) => ({
    sx: originX + gx * ts,
    sy: originY + gy * ts,
  });

  // Subtle grid dots on tabletop
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  const minGx = Math.floor(cam.x - w / (2 * ts) - 1);
  const maxGx = Math.ceil(cam.x + w / (2 * ts) + 1);
  const minGy = Math.floor(cam.y - h / (2 * ts) - 1);
  const maxGy = Math.ceil(cam.y + h / (2 * ts) + 1);
  for (let gx = minGx; gx <= maxGx; gx++) {
    for (let gy = minGy; gy <= maxGy; gy++) {
      const { sx, sy } = worldToScreen(gx, gy);
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }
  }
  ctx.restore();

  const isMyTurn =
    view.viewerSeatNo !== null && view.activeSeatNo === view.viewerSeatNo;

  // 1. Draw all placed tiles on the map (defer active dropping tile so it renders above neighbors!)
  let droppingTile: {
    tile: CarcassonnePlayerView["board"][string];
    sx: number;
    sy: number;
    age: number;
    isLast: boolean;
  } | null = null;

  for (const tile of Object.values(view.board)) {
    const { sx, sy } = worldToScreen(tile.x, tile.y);
    if (sx + ts < -20 || sx > w + 20 || sy + ts < -20 || sy > h + 20) continue;

    const k = coordKey(tile.x, tile.y);
    const isLast =
      view.lastPlacedCoord?.x === tile.x && view.lastPlacedCoord?.y === tile.y;

    if (lastTilePop && lastTilePop.key === k) {
      const age = now - lastTilePop.startMs;
      if (age >= 0 && age < 460) {
        droppingTile = { tile, sx, sy, age, isLast };
        continue;
      }
    }

    drawCarcassonneTile2D(
      ctx,
      sx,
      sy,
      ts,
      { templateCode: tile.templateCode, hasGarden: tile.hasGarden },
      tile.rotation,
      {
        highlightBorder: isLast ? "#fde047" : undefined,
        meeples: tile.meeples,
      }
    );
  }

  // 1b. Render newly placed tile with 3D elevated drop-in, tightening shadow, elastic snap & golden seam flash
  if (droppingTile) {
    const { tile, sx, sy, age, isLast } = droppingTile;
    const dropDur = 210;
    const settleDur = 150;

    let scale = 1;
    let liftY = 0;
    let shadowBlur = 0;
    let shadowOffsetY = 0;

    if (age < dropDur) {
      const t = age / dropDur;
      const easeIn = t * t;
      scale = 1.24 - 0.28 * easeIn; // 1.24 -> 0.96 squash at impact
      liftY = -24 * (1 - easeIn);
      shadowBlur = 22 * (1 - easeIn) + 4;
      shadowOffsetY = 14 * (1 - easeIn) + 2;
    } else if (age < dropDur + settleDur) {
      const t = (age - dropDur) / settleDur;
      // Elastic rebound from 0.96 -> 1.03 -> 1.0
      scale = 1 - 0.04 * Math.cos(t * Math.PI * 1.5) * (1 - t);
    }

    // Expanding golden snap-flash border right after touchdown
    if (age >= 100 && age < 460) {
      const ft = (age - 100) / 360;
      const easeOut = 1 - Math.pow(1 - ft, 3);
      const padGlow = easeOut * 14;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - ft) * 0.9);
      drawRoundedRect(
        ctx,
        sx - padGlow,
        sy - padGlow,
        ts + padGlow * 2,
        ts + padGlow * 2,
        8 + easeOut * 4
      );
      ctx.lineWidth = Math.max(1.5, (1 - ft) * 4.5);
      ctx.strokeStyle = "#fde047";
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    if (shadowBlur > 0) {
      ctx.shadowColor = "rgba(2, 6, 23, 0.65)";
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetY = shadowOffsetY;
    }
    ctx.translate(sx + ts / 2, sy + ts / 2 + liftY);
    ctx.scale(scale, scale);
    ctx.translate(-(sx + ts / 2), -(sy + ts / 2));
    drawCarcassonneTile2D(
      ctx,
      sx,
      sy,
      ts,
      { templateCode: tile.templateCode, hasGarden: tile.hasGarden },
      tile.rotation,
      {
        highlightBorder: isLast ? "#fde047" : "#fef08a",
        meeples: tile.meeples,
      }
    );
    ctx.restore();
  }

  // 1c. Subtle, zero-obstruction outer rim & corner-bracket highlight on the most recently placed tile
  // (Persists across turns even after Bots finish so players always know where the latest tile landed,
  // while leaving the entire interior artwork and meeples 100% clear!)
  const recentCoord = view.recentPlacedTile ?? view.lastPlacedCoord;
  if (recentCoord && !droppingTile) {
    const rk = coordKey(recentCoord.x, recentCoord.y);
    if (view.board[rk]) {
      const { sx, sy } = worldToScreen(recentCoord.x, recentCoord.y);
      if (sx + ts >= -24 && sx <= w + 24 && sy + ts >= -24 && sy <= h + 24) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0032);
        const radius = Math.max(4, ts * 0.06);
        const bracketLen = Math.max(7, Math.min(15, ts * 0.18));
        const off = 1.5;

        ctx.save();
        // Soft airy outer glow halo (sits strictly on the perimeter, never dims tile artwork)
        drawRoundedRect(
          ctx,
          sx - off,
          sy - off,
          ts + off * 2,
          ts + off * 2,
          radius + 1.5
        );
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.14 + 0.12 * pulse).toFixed(3)})`;
        ctx.lineWidth = 5;
        ctx.stroke();

        // Delicate breathing golden hairline perimeter
        drawRoundedRect(ctx, sx - 0.5, sy - 0.5, ts + 1, ts + 1, radius);
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.38 + 0.34 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // 4 crisp lightweight L-shaped corner brackets hugging only the outer corners
        const bx0 = sx - 1.5;
        const by0 = sy - 1.5;
        const bx1 = sx + ts + 1.5;
        const by1 = sy + ts + 1.5;
        const drawCorners = () => {
          ctx.beginPath();
          // Top-left
          ctx.moveTo(bx0, by0 + bracketLen);
          ctx.lineTo(bx0, by0);
          ctx.lineTo(bx0 + bracketLen, by0);
          // Top-right
          ctx.moveTo(bx1 - bracketLen, by0);
          ctx.lineTo(bx1, by0);
          ctx.lineTo(bx1, by0 + bracketLen);
          // Bottom-right
          ctx.moveTo(bx1, by1 - bracketLen);
          ctx.lineTo(bx1, by1);
          ctx.lineTo(bx1 - bracketLen, by1);
          // Bottom-left
          ctx.moveTo(bx0 + bracketLen, by1);
          ctx.lineTo(bx0, by1);
          ctx.lineTo(bx0, by1 - bracketLen);
        };
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        drawCorners();
        ctx.strokeStyle = `rgba(15, 23, 42, ${(0.42 + 0.18 * pulse).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.stroke();
        drawCorners();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.68 + 0.28 * pulse).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 2. Valid placement ghost cells during PlaceTileStep on viewer's turn
  if (isMyTurn && view.step === "PlaceTileStep" && view.currentTile) {
    const candidates = new Set<string>();
    for (const tile of Object.values(view.board)) {
      const dirs = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ];
      for (const [dx, dy] of dirs) {
        const nk = coordKey(tile.x + dx, tile.y + dy);
        if (!view.board[nk]) candidates.add(nk);
      }
    }

    const pulse = 0.25 + 0.15 * Math.sin(now * 0.007);
    for (const nk of candidates) {
      const [xs, ys] = nk.split(",");
      const gx = Number(xs);
      const gy = Number(ys);
      const validRots = findValidRotationsAt(view, gx, gy, rotation);
      if (validRots.length === 0) continue;

      const isDraftCell =
        draftPlacement !== null &&
        draftPlacement.x === gx &&
        draftPlacement.y === gy;
      if (isDraftCell) continue;

      const { sx, sy } = worldToScreen(gx, gy);
      const hitId = `place_cell:${gx}:${gy}`;
      const isHov = hoveredId === hitId;

      if (isHov) {
        drawCarcassonneTile2D(
          ctx,
          sx,
          sy,
          ts,
          view.currentTile,
          validRots[0],
          { alpha: 0.85, highlightBorder: "#fde047" }
        );
      } else {
        drawRoundedRect(ctx, sx + 2, sy + 2, ts - 4, ts - 4, 6);
        ctx.fillStyle = `rgba(74, 222, 128, ${pulse})`;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#4ade80";
        ctx.stroke();
      }

      regions.push({
        id: hitId,
        shape: "rect",
        x: sx,
        y: sy,
        width: ts,
        height: ts,
      });
    }

    // 2b. Draw the currently staged (movable) draft tile + rotate indicator + floating Confirm pill (for active player)
    const activeDraft = draftPlacement ?? view.draftPlacement;
    if (activeDraft) {
      const { sx, sy } = worldToScreen(activeDraft.x, activeDraft.y);
      const glow = 0.72 + 0.28 * Math.sin(now * 0.008);
      const draftValidRots = findValidRotationsAt(
        view,
        activeDraft.x,
        activeDraft.y,
        activeDraft.rotation
      );

      ctx.save();
      ctx.shadowColor = `rgba(56, 189, 248, ${glow})`;
      ctx.shadowBlur = 14;
      drawCarcassonneTile2D(
        ctx,
        sx,
        sy,
        ts,
        view.currentTile,
        activeDraft.rotation & 3,
        { highlightBorder: "#38bdf8" }
      );
      ctx.restore();

      // Dashed inner highlight to indicate it can still be moved/rotated before confirming
      ctx.save();
      ctx.setLineDash([5, 4]);
      drawRoundedRect(ctx, sx + 3, sy + 3, ts - 6, ts - 6, 5);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Small rotate badge on top-right corner when multiple rotations fit this cell
      if (draftValidRots.length > 1) {
        const br = 11;
        const bx = sx + ts - br - 3;
        const by = sy + br + 3;
        ctx.save();
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle =
          hoveredId === "draft_tile"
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
      });

      // Floating Confirm pill right under the draft tile
      const pillW = Math.max(84, Math.min(112, ts + 18));
      const pillH = 26;
      const pillX = Math.round(sx + (ts - pillW) / 2);
      const pillY = Math.round(sy + ts + 6);
      const isConfirmHov = hoveredId === "btn_confirm_tile";

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 13);
      ctx.fillStyle = isConfirmHov ? "#22c55e" : "#16a34a";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "#bbf7d0";
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.fillText("✓ Xác nhận", pillX + pillW / 2, pillY + pillH / 2 + 0.5);
      ctx.restore();

      regions.push({
        id: "btn_confirm_tile",
        shape: "rect",
        x: pillX,
        y: pillY,
        width: pillW,
        height: pillH,
      });
    }
  } else if (
    !isMyTurn &&
    view.step === "PlaceTileStep" &&
    view.currentTile &&
    view.draftPlacement
  ) {
    // 2c. Live preview of opponent's unconfirmed staged tile so ALL players see it in real time!
    const oppDraft = view.draftPlacement;
    const { sx, sy } = worldToScreen(oppDraft.x, oppDraft.y);
    const actSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
    const actColor = actSeat
      ? CARCASSONNE_COLOR_META[actSeat.color].light
      : "#38bdf8";
    const glow = 0.65 + 0.35 * Math.sin(now * 0.008);

    ctx.save();
    ctx.shadowColor = actColor;
    ctx.shadowBlur = 12 * glow;
    drawCarcassonneTile2D(
      ctx,
      sx,
      sy,
      ts,
      view.currentTile,
      oppDraft.rotation & 3,
      { alpha: 0.9, highlightBorder: actColor }
    );
    ctx.restore();

    ctx.save();
    ctx.setLineDash([5, 4]);
    drawRoundedRect(ctx, sx + 3, sy + 3, ts - 6, ts - 6, 5);
    ctx.strokeStyle = actColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Floating tag showing who is staging this tile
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

  // 3. Interactive Ghost Token previews on newly placed tile
  if (
    isMyTurn &&
    view.step === "PlaceMeepleStep" &&
    view.lastPlacedCoord &&
    view.validMeepleOptions.length > 0
  ) {
    const { sx, sy } = worldToScreen(
      view.lastPlacedCoord.x,
      view.lastPlacedCoord.y
    );
    const mySeat = view.seats.find((s) => s.seatNo === view.viewerSeatNo);
    const myColorKey = mySeat?.color ?? "blue";
    const spreadAnchors = spreadCloseAnchors(
      view.validMeepleOptions.map((o) => o.anchor)
    );
    const optLabels = formatCarcassonneOptionLabels(view.validMeepleOptions);
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);
    let focusedIdx = -1;

    for (let i = 0; i < view.validMeepleOptions.length; i++) {
      const opt = view.validMeepleOptions[i];
      const [ax, ay] = spreadAnchors[i] ?? opt.anchor;
      const px = sx + ax * ts;
      const py = sy + ay * ts;
      const tileHitId = `meeple_opt:${opt.featureId}`;
      const dockHitId = `dock_meeple_opt:${opt.featureId}`;
      const isFocused = hoveredId === tileHitId || hoveredId === dockHitId;
      if (isFocused) focusedIdx = i;

      const chosenType: MeepleType = opt.meepleTypes.includes(preferredMeeple)
        ? preferredMeeple
        : opt.meepleTypes[0];
      const isFarmer = opt.featureKind === "field";
      const accent =
        opt.featureKind === "city"
          ? "#fbbf24"
          : opt.featureKind === "road"
            ? "#60a5fa"
            : opt.featureKind === "field"
              ? "#4ade80"
              : opt.featureKind === "garden"
                ? "#f472b6"
                : "#fde047";

      const haloR = Math.max(11, ts * (isFocused ? 0.22 : 0.165));
      const tokenS = Math.max(16, ts * (isFocused ? 0.34 : 0.26));

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, haloR + pulse * (isFocused ? 4 : 2), 0, Math.PI * 2);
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
      drawCarcassonneMeeple2D(
        ctx,
        px,
        py - (isFocused ? 4 : 0),
        tokenS,
        myColorKey,
        chosenType,
        isFarmer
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
        radius: Math.max(15, ts * 0.21),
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
  }

  // 3a. Completed City Perimeter Border Animation & Monastery 3x3 Sacred Sunbeam Halo
  for (const fx of completedFeatureFx) {
    const age = now - fx.startMs;
    if (age < 0 || age > fx.durMs) continue;
    const t = age / fx.durMs;
    const fadeIn = Math.min(1, t / 0.14);
    const fadeOut = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
    const alpha = fadeIn * fadeOut;
    const pulse = 0.7 + 0.3 * Math.sin(now * 0.015);

    const tileSet = new Set(fx.tiles.map((c) => coordKey(c.x, c.y)));

    ctx.save();
    if (fx.kind === "city") {
      // 1. Soft golden wash pulsing over every tile belonging to the completed city
      ctx.globalAlpha = alpha * (0.18 + 0.1 * pulse);
      ctx.fillStyle = "#fde047";
      for (const tc of fx.tiles) {
        const { sx, sy } = worldToScreen(tc.x, tc.y);
        drawRoundedRect(ctx, sx + 1, sy + 1, ts - 2, ts - 2, 4);
        ctx.fill();
      }

      // 2. Trace the EXACT outer perimeter boundary segments of the completed city!
      const segments: Array<[number, number, number, number]> = [];
      for (const tc of fx.tiles) {
        const { sx, sy } = worldToScreen(tc.x, tc.y);
        if (!tileSet.has(coordKey(tc.x, tc.y - 1))) {
          segments.push([sx, sy, sx + ts, sy]); // North outer edge
        }
        if (!tileSet.has(coordKey(tc.x + 1, tc.y))) {
          segments.push([sx + ts, sy, sx + ts, sy + ts]); // East outer edge
        }
        if (!tileSet.has(coordKey(tc.x, tc.y + 1))) {
          segments.push([sx + ts, sy + ts, sx, sy + ts]); // South outer edge
        }
        if (!tileSet.has(coordKey(tc.x - 1, tc.y))) {
          segments.push([sx, sy + ts, sx, sy]); // West outer edge
        }
      }

      // Outer golden bloom glow along city perimeter
      ctx.globalAlpha = alpha * 0.95;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 16;
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of segments) {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();

      // Animated marching bright gold-white energy dashes gliding around the city border!
      ctx.shadowBlur = 8;
      ctx.shadowColor = "#fef08a";
      ctx.strokeStyle = "#fef9c3";
      ctx.lineWidth = 2.8;
      ctx.setLineDash([14, 10]);
      ctx.lineDashOffset = -now * 0.085;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of segments) {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (fx.kind === "monastery" || fx.kind === "garden") {
      // Sacred 3x3 Sanctuary Frame + Rotating Golden Sunbeams radiating from center Abbey/Garden!
      const { sx: cx0, sy: cy0 } = worldToScreen(fx.center.x, fx.center.y);
      const centerPx = cx0 + ts / 2;
      const centerPy = cy0 + ts / 2;
      const boxX = cx0 - ts;
      const boxY = cy0 - ts;
      const boxSize = ts * 3;
      const isGarden = fx.kind === "garden";
      const mainCol = isGarden ? "#f472b6" : "#fde047";
      const glowCol = isGarden ? "#ec4899" : "#f59e0b";

      // Rotating sunbeams from center Monastery/Garden
      ctx.save();
      ctx.translate(centerPx, centerPy);
      ctx.rotate(now * 0.0012);
      ctx.globalAlpha = alpha * 0.34;
      const rayCount = 8;
      const rayLen = ts * (1.25 + 0.35 * pulse);
      for (let i = 0; i < rayCount; i++) {
        ctx.rotate((Math.PI * 2) / rayCount);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(rayLen, -ts * 0.14);
        ctx.lineTo(rayLen, ts * 0.14);
        ctx.closePath();
        ctx.fillStyle = mainCol;
        ctx.fill();
      }
      ctx.restore();

      // Glowing 3x3 sanctuary perimeter frame
      ctx.globalAlpha = alpha * 0.95;
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 18;
      drawRoundedRect(ctx, boxX + 2, boxY + 2, boxSize - 4, boxSize - 4, 10);
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Animated marching highlight dashes around the 3x3 frame
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -now * 0.07;
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner bright halo on the Monastery/Garden tile itself
      ctx.shadowBlur = 12;
      drawRoundedRect(ctx, cx0 + 2, cy0 + 2, ts - 4, ts - 4, 6);
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      // Completed Road shimmer highlight across road tiles
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillStyle = fx.color;
      for (const tc of fx.tiles) {
        const { sx, sy } = worldToScreen(tc.x, tc.y);
        drawRoundedRect(ctx, sx + 2, sy + 2, ts - 4, ts - 4, 5);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 3b. Expanding golden shockwave rings on newly completed Cities / Roads / Monasteries / Gardens
  for (const ring of completionRings) {
    const age = now - ring.startMs - ring.delayMs;
    if (age < 0 || age > ring.durMs) continue;
    const t = age / ring.durMs;
    const ease = 1 - Math.pow(1 - t, 3);
    const { sx, sy } = worldToScreen(ring.x, ring.y);
    const r = ts * (0.35 + ease * 1.15);
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - t) * 0.9);
    ctx.beginPath();
    ctx.arc(sx + ts / 2, sy + ts / 2, r, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1.5, (1 - t) * 5.5);
    ctx.strokeStyle = ring.color;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Floating score popups over scored tiles
  for (const sp of activePopups) {
    const age = now - sp.startMs;
    if (age < 0 || age > sp.durMs) continue;
    const t = age / sp.durMs;
    const alpha = t < 0.15 ? t / 0.15 : t > 0.7 ? (1 - t) / 0.3 : 1;
    const { sx, sy } = worldToScreen(sp.x, sp.y);
    const fx = sx + ts / 2;
    const fy = sy + ts * 0.25 - t * 42;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = "900 13px system-ui, sans-serif";
    const tw = ctx.measureText(sp.text).width + 20;
    drawRoundedRect(ctx, fx - tw / 2, fy - 13, tw, 26, 13);
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = sp.color;
    ctx.fillText(sp.text, fx, fy);
    ctx.restore();
  }

  // 4b. Animated End-Game Scoring Spotlight (Farmers + Incomplete Roads/Cities/Monasteries/Gardens)
  if (view.step === "MatchOver" && endGameTally.phase === "tallying") {
    drawEndGameTallyBoardOverlay(
      ctx,
      w,
      h,
      now,
      endGameTally,
      worldToScreen,
      ts
    );
  }

  // =========================================================================
  // 5. COMPACT TOP-LEFT SCOREBOARD BAR + TOP-RIGHT 3D TILE DRAW PILE
  // =========================================================================
  const pad = 10;
  const topBarH = 52;
  const pileSize = 84;
  const pileX = w - pad - pileSize - 6;
  const pileY = pad + 6;

  // Compact scoreboard bar wrapping tightly around player cards (leaves top-right free for Draw Pile)
  const maxScoreBarW = Math.max(140, pileX - pad - 18);
  const seatGap = 6;
  const seatCount = Math.max(1, view.seats.length);
  const seatCardW = Math.max(
    96,
    Math.min(
      142,
      Math.floor((maxScoreBarW - 14 - (seatCount - 1) * seatGap) / seatCount)
    )
  );
  const scoreBarW = Math.min(
    maxScoreBarW,
    seatCount * seatCardW + (seatCount - 1) * seatGap + 14
  );

  drawRoundedRect(ctx, pad, pad, scoreBarW, topBarH, 13);
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.38)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  view.seats.forEach((seat, idx) => {
    const sx = pad + 7 + idx * (seatCardW + seatGap);
    const isAct =
      view.step !== "MatchOver" && view.activeSeatNo === seat.seatNo;
    const flash =
      view.step === "MatchOver" && endGameTally.phase === "tallying"
        ? endGameTally.seatFlash[seat.seatNo]
        : undefined;
    const isFlashing = Boolean(flash && flash.untilMs > now);
    const meta = CARCASSONNE_COLOR_META[seat.color];

    drawRoundedRect(ctx, sx, pad + 6, seatCardW, 40, 10);
    ctx.fillStyle = isFlashing
      ? "rgba(34, 197, 94, 0.24)"
      : isAct
        ? "rgba(251, 191, 36, 0.18)"
        : "rgba(30, 41, 59, 0.72)";
    ctx.fill();
    ctx.lineWidth = isFlashing || isAct ? 2.2 : 1;
    ctx.strokeStyle = isFlashing ? "#4ade80" : isAct ? "#fde047" : meta.light;
    ctx.stroke();

    drawCarcassonneMeeple2D(ctx, sx + 15, pad + 26, 18, seat.color, "standard");

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 11px system-ui, sans-serif";
    const maxNameLen = seatCardW < 120 ? 7 : 9;
    const nm =
      seat.displayName.length > maxNameLen
        ? `${seat.displayName.slice(0, maxNameLen - 1)}…`
        : seat.displayName;
    ctx.fillText(nm, sx + 28, pad + 19);

    const row2Y = pad + 35;
    const isTightCard = seatCardW < 114;
    const tokenS = isTightCard ? 11 : 12;

    // Standard Meeple token + remaining count
    ctx.save();
    if (seat.meeplesLeft === 0) ctx.globalAlpha = 0.35;
    drawCarcassonneMeeple2D(ctx, sx + 32, row2Y, tokenS, seat.color, "standard");
    ctx.restore();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = seat.meeplesLeft > 0 ? "#e2e8f0" : "#64748b";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.fillText(String(seat.meeplesLeft), sx + 40, row2Y + 0.5);

    // Abbot token + count (when Abbot expansion is enabled)
    if (view.config.enableAbbot) {
      const abbotX = isTightCard ? sx + 55 : sx + 60;
      ctx.save();
      if (!seat.abbotAvailable) ctx.globalAlpha = 0.32;
      drawCarcassonneMeeple2D(ctx, abbotX, row2Y, tokenS, seat.color, "abbot");
      ctx.restore();

      ctx.fillStyle = seat.abbotAvailable ? "#e2e8f0" : "#64748b";
      ctx.fillText(seat.abbotAvailable ? "1" : "0", abbotX + 8, row2Y + 0.5);
    }

    const displayedScore =
      view.step === "MatchOver" && endGameTally.phase === "tallying"
        ? (endGameTally.displayScores[seat.seatNo] ?? seat.score)
        : seat.score;

    ctx.textAlign = "right";
    ctx.fillStyle = isFlashing ? "#4ade80" : "#fde047";
    ctx.font = `900 ${isFlashing ? 16 : 15}px system-ui, sans-serif`;
    ctx.fillText(String(displayedScore), sx + seatCardW - 8, pad + 26);

    if (isFlashing && flash) {
      const rem = Math.max(0, Math.min(1, (flash.untilMs - now) / 1150));
      const badgeTxt = `+${flash.delta}`;
      ctx.save();
      ctx.globalAlpha = Math.min(1, rem * 1.6);
      ctx.font = "900 10px system-ui, sans-serif";
      const bw = Math.max(26, ctx.measureText(badgeTxt).width + 10);
      const bx = sx + seatCardW - bw - 2;
      const by = pad - 4 - (1 - rem) * 6;
      drawRoundedRect(ctx, bx, by, bw, 16, 8);
      ctx.fillStyle = "#16a34a";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#fef08a";
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(badgeTxt, bx + bw / 2, by + 8.5);
      ctx.restore();
    }
  });

  // =========================================================================
  // 5b. 3D STACKED TILE DRAW PILE (Top-right corner — clickable in DrawTileStep!)
  // =========================================================================
  const currentTpl = view.currentTile
    ? ALL_TILE_TEMPLATES[view.currentTile.templateCode]
    : null;
  const hasPendingOptDraw =
    optimisticDrawActionSeq !== null &&
    optimisticDrawActionSeq === view.actionSeq &&
    view.step === "DrawTileStep";
  const shownTilesRemaining = Math.max(
    0,
    view.tilesRemaining - (hasPendingOptDraw ? 1 : 0)
  );
  const canDrawNow =
    isMyTurn &&
    view.step === "DrawTileStep" &&
    shownTilesRemaining > 0 &&
    !hasPendingOptDraw;
  const drawPulse = 0.5 + 0.5 * Math.sin(now * 0.008);
  drawCarcassonneDrawPile2D(ctx, pileX, pileY, pileSize, shownTilesRemaining, {
    isRiverPhase: Boolean(currentTpl?.riverRole || view.lastRiverDir !== null),
    canDraw: canDrawNow,
    isHovered: hoveredId === "btn_draw_tile",
    pulsePhase: drawPulse,
  });
  if (canDrawNow) {
    regions.push({
      id: "btn_draw_tile",
      shape: "rect",
      x: pileX - 6,
      y: pileY - 6,
      width: pileSize + 12,
      height: pileSize + 34,
    });
  }

  // =========================================================================
  // 6. BOTTOM-LEFT ZOOM/CENTER CONTROLS
  // =========================================================================
  const zBtns = [
    { id: "btn_zoom_in", label: "+" },
    { id: "btn_zoom_out", label: "−" },
    { id: "btn_center", label: "⌖" },
  ];
  zBtns.forEach((b, i) => {
    const bx = pad + i * 38;
    const by = h - pad - 34;
    const hov = hoveredId === b.id;
    drawRoundedRect(ctx, bx, by, 32, 32, 9);
    ctx.fillStyle = hov ? "#334155" : "rgba(15, 23, 42, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.fillText(b.label, bx + 16, by + 16);
    regions.push({ id: b.id, shape: "rect", x: bx, y: by, width: 32, height: 32 });
  });

  // =========================================================================
  // 7. BOTTOM-RIGHT ACTION DOCK (Draw Prompt OR Your Tile OR Meeple Controls)
  // =========================================================================
  let dockPreviewPos: { x: number; y: number; size: number } | null = null;

  if (view.step === "DrawTileStep") {
    const dockW = 204;
    const dockH = isMyTurn ? 96 : 68;
    const dx = w - pad - dockW;
    const dy = h - pad - dockH;
    drawRoundedRect(ctx, dx, dy, dockW, dockH, 16);
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.fill();
    ctx.strokeStyle = isMyTurn ? "#fde047" : "#475569";
    ctx.lineWidth = isMyTurn ? 2 : 1.2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (isMyTurn) {
      ctx.fillStyle = "#fde047";
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.fillText("LƯỢT CỦA BẠN", dx + dockW / 2, dy + 20);

      const bX = dx + 14;
      const bY = dy + 38;
      const bW = dockW - 28;
      const bH = 38;
      drawRoundedRect(ctx, bX, bY, bW, bH, 10);
      ctx.fillStyle =
        hoveredId === "btn_draw_tile" ? "#fde047" : "#f59e0b";
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.font = "900 12.5px system-ui, sans-serif";
      ctx.fillText("🃏 Rút Mảnh Đất", dx + dockW / 2, bY + bH / 2);
      regions.push({
        id: "btn_draw_tile",
        shape: "rect",
        x: bX,
        y: bY,
        width: bW,
        height: bH,
      });
    } else {
      const actSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "800 10.5px system-ui, sans-serif";
      ctx.fillText("ĐANG CHỜ RÚT MẢNH", dx + dockW / 2, dy + 22);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 11.5px system-ui, sans-serif";
      ctx.fillText(
        `Lượt của ${actSeat?.displayName ?? "đối thủ"}…`,
        dx + dockW / 2,
        dy + 44
      );
    }
  } else if (view.step === "PlaceTileStep" && view.currentTile) {
    const hasDraft = isMyTurn && draftPlacement !== null;
    const dockW = hasDraft ? 212 : 176;
    const dockH = hasDraft ? 196 : 136;
    const dx = w - pad - dockW;
    const dy = h - pad - dockH;
    drawRoundedRect(ctx, dx, dy, dockW, dockH, 16);
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.fill();
    ctx.strokeStyle = hasDraft
      ? "#38bdf8"
      : isMyTurn
        ? "#fde047"
        : "#475569";
    ctx.lineWidth = isMyTurn ? 2 : 1.2;
    ctx.stroke();

    const tpl = ALL_TILE_TEMPLATES[view.currentTile.templateCode];
    const actSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
    const actLabel = actSeat
      ? actSeat.displayName.length > 12
        ? `${actSeat.displayName.slice(0, 11)}…`
        : actSeat.displayName
      : "ĐỐI THỦ";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = hasDraft ? "#38bdf8" : isMyTurn ? "#fde047" : "#e2e8f0";
    ctx.font = "800 10.5px system-ui, sans-serif";
    ctx.fillText(
      hasDraft
        ? "ĐẶT THỬ • BẤM Ô KHÁC ĐỂ ĐỔI"
        : isMyTurn
          ? "MẢNH ĐẤT CỦA BẠN"
          : `MẢNH CỦA ${actLabel.toUpperCase()}`,
      dx + dockW / 2,
      dy + 16
    );

    const previewSize = 84;
    const prevX = dx + (dockW - previewSize) / 2;
    const prevY = dy + 28;
    dockPreviewPos = { x: prevX, y: prevY, size: previewSize };

    const flightActive =
      drawFlight !== null && now - drawFlight.startMs < drawFlight.durMs * 0.92;

    if (!flightActive) {
      drawCarcassonneTile2D(
        ctx,
        prevX,
        prevY,
        previewSize,
        view.currentTile,
        rotation & 3,
        {
          highlightBorder:
            isMyTurn && hoveredId === "dock_tile_preview" ? "#38bdf8" : undefined,
        }
      );
      if (isMyTurn) {
        regions.push({
          id: "dock_tile_preview",
          shape: "rect",
          x: prevX,
          y: prevY,
          width: previewSize,
          height: previewSize,
        });
      }
    } else {
      // Subtle empty target slot while tile flies in from the Draw Pile
      drawRoundedRect(ctx, prevX, prevY, previewSize, previewSize, 6);
      ctx.fillStyle = "rgba(30, 41, 59, 0.55)";
      ctx.fill();
    }

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 9.5px system-ui, sans-serif";
    ctx.fillText(
      tpl?.nameVi ?? view.currentTile.templateCode,
      dx + dockW / 2,
      dy + 122
    );

    if (hasDraft) {
      const cX = dx + 12;
      const cY = dy + 132;
      const cW = dockW - 24;
      const cH = 30;
      drawRoundedRect(ctx, cX, cY, cW, cH, 9);
      ctx.fillStyle =
        hoveredId === "btn_confirm_tile" ? "#22c55e" : "#16a34a";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 11.5px system-ui, sans-serif";
      ctx.fillText("✓ Xác Nhận Đặt (Enter)", dx + dockW / 2, cY + cH / 2);
      regions.push({
        id: "btn_confirm_tile",
        shape: "rect",
        x: cX,
        y: cY,
        width: cW,
        height: cH,
      });

      const cancelY = dy + 167;
      const cancelH = 22;
      drawRoundedRect(ctx, cX, cancelY, cW, cancelH, 7);
      ctx.fillStyle =
        hoveredId === "btn_cancel_draft" ? "#475569" : "#334155";
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "800 10px system-ui, sans-serif";
      ctx.fillText("✕ Chọn lại vị trí", dx + dockW / 2, cancelY + cancelH / 2);
      regions.push({
        id: "btn_cancel_draft",
        shape: "rect",
        x: cX,
        y: cancelY,
        width: cW,
        height: cancelH,
      });
    }
  } else if (isMyTurn && view.step === "PlaceMeepleStep") {
    const isShortLandscape = h <= 500;
    const isPortrait = w < 640 && h >= w;
    const opts = view.validMeepleOptions;
    const optLabels = formatCarcassonneOptionLabels(opts);
    const mySeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
    const tokenCol = mySeat?.color ?? "blue";
    const hasMonasteryBoth = opts.some(
      (o) =>
        o.meepleTypes.includes("standard") && o.meepleTypes.includes("abbot")
    );

    const cols = opts.length >= 3 && !isPortrait ? 2 : opts.length >= 4 ? 2 : 1;
    const rowsCount = Math.ceil(opts.length / cols);
    const btnH = isShortLandscape ? 26 : 30;
    const btnGap = isShortLandscape ? 5 : 6;
    const padIn = isShortLandscape ? 8 : 10;
    const headerH = 22;
    const gridH =
      rowsCount > 0 ? rowsCount * btnH + (rowsCount - 1) * btnGap + 6 : 18;
    const toggleH = hasMonasteryBoth ? 30 : 0;
    const recallH = view.canRecallAbbot ? 32 : 0;
    const skipH = isShortLandscape ? 28 : 30;

    const dockW = isShortLandscape
      ? cols === 2
        ? 250
        : 192
      : isPortrait
        ? Math.min(w - 142, 232)
        : cols === 2
          ? 286
          : 224;
    const dockH = padIn * 2 + headerH + gridH + toggleH + recallH + skipH + 4;
    const dx = w - (isShortLandscape || isPortrait ? 8 : pad) - dockW;
    const dy = h - (isShortLandscape || isPortrait ? 8 : pad) - dockH;

    drawRoundedRect(ctx, dx, dy, dockW, dockH, 16);
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.stroke();

    const ctrlX = dx + padIn;
    const ctrlW = dockW - padIn * 2;
    let curY = dy + padIn;

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde047";
    ctx.font = `900 ${isShortLandscape ? 9.5 : 10.5}px system-ui, sans-serif`;
    ctx.fillText("CHỌN VỊ TRÍ ĐẶT QUÂN", ctrlX, curY + 9, ctrlW);
    curY += headerH;

    if (opts.length === 0) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillText("Không còn vị trí đặt quân", ctrlX, curY + 8, ctrlW);
      curY += 18;
    } else {
      const cellW = Math.floor((ctrlW - btnGap * (cols - 1)) / cols);
      for (let i = 0; i < opts.length; i++) {
        const opt = opts[i];
        const r = Math.floor(i / cols);
        const c = i % cols;
        const bx = ctrlX + c * (cellW + btnGap);
        const by = curY + r * (btnH + btnGap);
        const tileHitId = `meeple_opt:${opt.featureId}`;
        const dockHitId = `dock_meeple_opt:${opt.featureId}`;
        const isFocused = hoveredId === tileHitId || hoveredId === dockHitId;
        const chosenType: MeepleType = opt.meepleTypes.includes(preferredMeeple)
          ? preferredMeeple
          : opt.meepleTypes[0];
        const isFarmer = opt.featureKind === "field";
        const accent =
          opt.featureKind === "city"
            ? "#fbbf24"
            : opt.featureKind === "road"
              ? "#60a5fa"
              : opt.featureKind === "field"
                ? "#4ade80"
                : opt.featureKind === "garden"
                  ? "#f472b6"
                  : "#fde047";

        drawRoundedRect(ctx, bx, by, cellW, btnH, 8);
        ctx.fillStyle = isFocused
          ? "rgba(250, 204, 21, 0.22)"
          : "rgba(30, 41, 59, 0.92)";
        ctx.fill();
        ctx.lineWidth = isFocused ? 1.8 : 1.1;
        ctx.strokeStyle = isFocused ? "#fde047" : accent;
        ctx.stroke();

        drawCarcassonneMeeple2D(
          ctx,
          bx + 14,
          by + btnH / 2,
          isShortLandscape ? 12 : 13,
          tokenCol,
          chosenType,
          isFarmer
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
        });
      }
      curY += rowsCount * btnH + (rowsCount - 1) * btnGap + 6;
    }

    if (hasMonasteryBoth) {
      drawRoundedRect(ctx, ctrlX, curY, ctrlW, 25, 8);
      ctx.fillStyle = "rgba(168, 85, 247, 0.25)";
      ctx.fill();
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      drawCarcassonneMeeple2D(
        ctx,
        ctrlX + 14,
        curY + 12.5,
        12,
        tokenCol,
        preferredMeeple === "abbot" ? "abbot" : "standard"
      );

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#e9d5ff";
      ctx.font = "800 10px system-ui, sans-serif";
      ctx.fillText(
        preferredMeeple === "abbot"
          ? "Tu viện trưởng (Bấm để đổi)"
          : "Meeple thường (Bấm để đổi)",
        ctrlX + 26,
        curY + 13,
        ctrlW - 30
      );
      regions.push({
        id: "btn_toggle_meeple_type",
        shape: "rect",
        x: ctrlX,
        y: curY,
        width: ctrlW,
        height: 25,
      });
      curY += toggleH;
    }

    if (view.canRecallAbbot) {
      drawRoundedRect(ctx, ctrlX, curY, ctrlW, 27, 8);
      ctx.fillStyle =
        hoveredId === "btn_recall_abbot" ? "#10b981" : "#059669";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 10px system-ui, sans-serif";
      ctx.fillText(
        `Thu hồi Tu viện trưởng (+${view.abbotRecallPoints}đ)`,
        ctrlX + ctrlW / 2,
        curY + 13.5,
        ctrlW - 8
      );
      regions.push({
        id: "btn_recall_abbot",
        shape: "rect",
        x: ctrlX,
        y: curY,
        width: ctrlW,
        height: 27,
      });
      curY += recallH;
    }

    const skipY = dy + dockH - skipH - padIn;
    drawRoundedRect(ctx, ctrlX, skipY, ctrlW, skipH, 8);
    ctx.fillStyle = hoveredId === "btn_skip_meeple" ? "#475569" : "#334155";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${isShortLandscape ? 10 : 10.5}px system-ui, sans-serif`;
    ctx.fillText("Bỏ Qua (Không Đặt) →", ctrlX + ctrlW / 2, skipY + skipH / 2 + 0.5, ctrlW - 8);
    regions.push({
      id: "btn_skip_meeple",
      shape: "rect",
      x: ctrlX,
      y: skipY,
      width: ctrlW,
      height: skipH,
    });
  } else if (view.step === "PlaceMeepleStep") {
    const actSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
    const actMeta = actSeat ? CARCASSONNE_COLOR_META[actSeat.color] : null;
    const dockW = 214;
    const dockH = 68;
    const dx = w - pad - dockW;
    const dy = h - pad - dockH;
    drawRoundedRect(ctx, dx, dy, dockW, dockH, 16);
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.strokeStyle = actMeta?.light ?? "#475569";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = actMeta?.light ?? "#cbd5e1";
    ctx.font = "800 10.5px system-ui, sans-serif";
    ctx.fillText("GIAI ĐOẠN ĐẶT MEEPLE", dx + dockW / 2, dy + 22);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 11.5px system-ui, sans-serif";
    ctx.fillText(
      `${actSeat?.displayName ?? "Đối thủ"} đang chọn vị trí…`,
      dx + dockW / 2,
      dy + 44
    );
  }

  // =========================================================================
  // 7b. 3D TILE DRAW & FLIP FLIGHT ANIMATION (Draw Pile -> Your Tile Dock)
  // =========================================================================
  if (drawFlight && dockPreviewPos) {
    const age = now - drawFlight.startMs;
    if (age >= 0 && age <= drawFlight.durMs) {
      const t = age / drawFlight.durMs;
      const ease = 1 - Math.pow(1 - t, 3);
      const startCx = pileX + pileSize / 2;
      const startCy = pileY + pileSize / 2;
      const endCx = dockPreviewPos.x + dockPreviewPos.size / 2;
      const endCy = dockPreviewPos.y + dockPreviewPos.size / 2;

      // Graceful curved arc lifting toward center-right before landing in dock
      const arcX = Math.sin(t * Math.PI) * -42;
      const curCx = startCx + (endCx - startCx) * ease + arcX;
      const curCy = startCy + (endCy - startCy) * ease;
      const curSize =
        pileSize +
        (dockPreviewPos.size - pileSize) * ease +
        Math.sin(t * Math.PI) * 16;

      // 3D horizontal card flip: 0..0.5 shows Gothic "C" back, 0.5..1 shows drawn front tile!
      const cosFlip = Math.cos(t * Math.PI);
      const scaleX = Math.max(0.05, Math.abs(cosFlip));
      const showingBack = t < 0.5;

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.translate(curCx, curCy);
      ctx.scale(scaleX, 1);
      if (showingBack) {
        drawCarcassonneTileBack2D(ctx, -curSize / 2, -curSize / 2, curSize);
      } else {
        drawCarcassonneTile2D(
          ctx,
          -curSize / 2,
          -curSize / 2,
          curSize,
          drawFlight.card,
          rotation & 3,
          { highlightBorder: "#fde047" }
        );
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // 7c. TOP-CENTER COMPLETION CELEBRATION BANNER (City / Road / Monastery / Garden)
  // =========================================================================
  if (celebrationBanner) {
    const age = now - celebrationBanner.startMs;
    if (age >= 0 && age <= celebrationBanner.durMs) {
      const t = age / celebrationBanner.durMs;
      const enter = t < 0.14 ? t / 0.14 : 1;
      const exit = t > 0.8 ? (1 - t) / 0.2 : 1;
      const alpha = Math.max(0, Math.min(1, enter * exit));
      const popScale =
        t < 0.14 ? 0.82 + 0.22 * Math.sin((t / 0.14) * Math.PI * 0.65) : 1;

      const bw = Math.min(340, w - 40);
      const bh = 48;
      const bx = w / 2;
      const by = pad + topBarH + 34 - (1 - enter) * 14;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(bx, by);
      ctx.scale(popScale, popScale);

      ctx.shadowColor = "rgba(250, 204, 21, 0.45)";
      ctx.shadowBlur = 18;
      drawRoundedRect(ctx, -bw / 2, -bh / 2, bw, bh, 14);
      ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fde047";
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fde047";
      ctx.font = "900 12.5px system-ui, sans-serif";
      ctx.fillText(celebrationBanner.title, 0, -8);

      ctx.fillStyle = celebrationBanner.color;
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.fillText(celebrationBanner.subtitle, 0, 10);
      ctx.restore();
    }
  }

  // =========================================================================
  // 8. END-GAME TALLY HUD & MATCH-OVER SCORE BREAKDOWN OVERLAY
  // =========================================================================
  if (view.step === "MatchOver") {
    drawEndGameTallyHud(ctx, w, h, now, view, endGameTally, hoveredId, regions);
  }

  if (view.step === "MatchOver" && endGameTally.phase === "summary") {
    const sorted = [...view.seats].sort((a, b) => b.score - a.score);
    const isShortLandscape = h <= 500;
    const isNarrow = w < 520;
    const hasTallySteps = (view.endGameScoringSteps?.length ?? 0) > 0;
    const rowH = isShortLandscape ? 26 : 32;
    const headerH = isShortLandscape ? 54 : 68;
    const footerH = isShortLandscape ? 44 : 52;
    const bw = Math.min(500, w - 24);
    const bh = Math.min(h - 20, headerH + sorted.length * rowH + footerH + 14);
    const bx0 = Math.round((w - bw) / 2);
    const by0 = Math.round((h - bh) / 2);

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 24;
    drawRoundedRect(ctx, bx0, by0, bw, bh, 18);
    ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde047";
    ctx.font = `900 ${isShortLandscape ? 15 : 18}px Georgia, serif`;
    ctx.fillText("TỔNG KẾT CARCASSONNE", w / 2, by0 + (isShortLandscape ? 20 : 28));

    ctx.fillStyle = "#94a3b8";
    ctx.font = `700 ${isShortLandscape ? 9.5 : 10.5}px system-ui, sans-serif`;
    ctx.fillText(
      "Thành • Đường • Tu viện • Vườn • Nông dân",
      w / 2,
      by0 + (isShortLandscape ? 38 : 49)
    );

    sorted.forEach((s, idx) => {
      const ry = by0 + headerH + idx * rowH + rowH / 2;
      const isWin = view.winnerSeatNos.includes(s.seatNo);
      drawRoundedRect(ctx, bx0 + 14, ry - rowH / 2 + 2, bw - 28, rowH - 4, 8);
      ctx.fillStyle = isWin
        ? "rgba(251, 191, 36, 0.16)"
        : "rgba(30, 41, 59, 0.65)";
      ctx.fill();

      drawCarcassonneMeeple2D(
        ctx,
        bx0 + 30,
        ry,
        isShortLandscape ? 14 : 16,
        s.color,
        "standard"
      );

      ctx.textAlign = "left";
      ctx.fillStyle = isWin ? "#fde047" : "#ffffff";
      ctx.font = `800 ${isShortLandscape ? 11 : 11.5}px system-ui, sans-serif`;
      const namePrefix = isWin ? "#1 " : `${idx + 1}. `;
      ctx.fillText(
        `${namePrefix}${s.displayName}`,
        bx0 + 44,
        ry,
        Math.max(70, bw - 220)
      );

      ctx.textAlign = "right";
      ctx.fillStyle = "#cbd5e1";
      ctx.font = `700 ${isNarrow ? 9 : 10}px system-ui, sans-serif`;
      const b = s.scoreBreakdown;
      const detailTxt = `T:${b.cities}  Đ:${b.roads}  TV:${b.monasteries}  V:${b.gardens}  ND:${b.farmers}`;
      ctx.fillText(detailTxt, bx0 + bw - 62, ry);

      ctx.fillStyle = "#fde047";
      ctx.font = `900 ${isShortLandscape ? 12 : 13}px system-ui, sans-serif`;
      ctx.fillText(`${s.score}đ`, bx0 + bw - 22, ry);
    });

    // Bottom Action Row: Replay Tally + Inspect Board + Rematch (Host)
    const actions: Array<{
      id: string;
      label: string;
      bg: string;
      hoverBg: string;
      fg: string;
      border?: string;
    }> = [];
    if (hasTallySteps) {
      actions.push({
        id: "btn_replay_tally",
        label: isNarrow ? "Xem Tính Điểm" : "Xem Lại Tính Điểm",
        bg: "rgba(30, 41, 59, 0.95)",
        hoverBg: "#334155",
        fg: "#e0f2fe",
        border: "#38bdf8",
      });
    }
    actions.push({
      id: "btn_inspect_board",
      label: "Xem Bản Đồ",
      bg: "rgba(30, 41, 59, 0.95)",
      hoverBg: "#334155",
      fg: "#e2e8f0",
      border: "#64748b",
    });
    if (isHost) {
      actions.push({
        id: "btn_rematch",
        label: isNarrow ? "Chơi Lại" : "Chơi Lại Ván Mới",
        bg: "#f59e0b",
        hoverBg: "#fde047",
        fg: "#0f172a",
      });
    }

    const gap = 8;
    const totalInnerW = bw - 28;
    const btnW = Math.floor(
      (totalInnerW - gap * (actions.length - 1)) / actions.length
    );
    const btnH = isShortLandscape ? 30 : 34;
    const btnY = by0 + bh - btnH - (isShortLandscape ? 8 : 12);

    actions.forEach((act, i) => {
      const btnX = bx0 + 14 + i * (btnW + gap);
      const isHov = hoveredId === act.id;
      drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 9);
      ctx.fillStyle = isHov ? act.hoverBg : act.bg;
      ctx.fill();
      if (act.border) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = act.border;
        ctx.stroke();
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = act.fg;
      ctx.font = `900 ${isNarrow || isShortLandscape ? 10.5 : 11.5}px system-ui, sans-serif`;
      ctx.fillText(act.label, btnX + btnW / 2, btnY + btnH / 2 + 0.5, btnW - 8);
      regions.push({
        id: act.id,
        shape: "rect",
        x: btnX,
        y: btnY,
        width: btnW,
        height: btnH,
      });
    });

    ctx.restore();
  }
}
