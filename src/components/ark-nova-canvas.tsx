"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ARK_MAPS,
  BUILDING_SPECS,
  hexKey,
  validateBuildingPlacement,
  type ArkBuildingKind,
  type ArkPublicPlayerView,
  type HexCoord,
  type PlacedBuilding,
} from "@/cartridges/ark-nova";
import {
  axialToPixel,
  computeMapWorldBounds,
  drawArkBackdrop,
  drawArkMapBackgroundImage,
  drawArkMapHex,
  drawGhostPlacement,
  drawPlacedBuilding,
  getArkBuildingsSheetImage,
  getArkMapBgImage,
  getArkMapBorderImage,
  getArkTableBgImage,
  pixelToAxial,
} from "@/canvas/ark-nova-art";
import { getArkTokensSheetImage } from "@/canvas/ark-nova-tokens";
import { ARK_NOVA_COVER_URL, getArkNovaPixelAtlas } from "@/canvas/ark-nova-atlas";
import { ArkNovaFxEngine } from "@/canvas/ark-nova-fx";

export interface ArkBuildPreviewState {
  kind: ArkBuildingKind;
  variantIndex: number;
  rotation: number;
  flipped: boolean;
  anchor: HexCoord | null;
}

interface ArkNovaCanvasProps {
  mode: "lobby" | "match";
  inspectedPlayer: ArkPublicPlayerView | null;
  isViewingSelf: boolean;
  buildUpgraded: boolean;
  buildPreview: ArkBuildPreviewState | null;
  eligibleEnclosureIds: string[];
  selectedEnclosureId: string | null;
  onSelectAnchor: (coord: HexCoord) => void;
  onRotatePreview: () => void;
  onFlipPreview: () => void;
  onCycleVariantPreview: () => void;
  onConfirmBuildPreview: () => void;
  onCancelBuildPreview: () => void;
  onSelectEnclosure: (enclosureId: string) => void;
}

const HEX_RADIUS = 36;

export function ArkNovaCanvas({
  mode,
  inspectedPlayer,
  isViewingSelf,
  buildUpgraded,
  buildPreview,
  eligibleEnclosureIds,
  selectedEnclosureId,
  onSelectAnchor,
  onRotatePreview,
  onFlipPreview,
  onCycleVariantPreview,
  onConfirmBuildPreview,
  onCancelBuildPreview,
  onSelectEnclosure,
}: ArkNovaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<ArkNovaFxEngine>(new ArkNovaFxEngine());
  const camRef = useRef({ x: 0, y: 0, zoom: 1, initializedForMap: "" });
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    camStartX: number;
    camStartY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    camStartX: 0,
    camStartY: 0,
    moved: false,
  });

  const prevStatsRef = useRef<{
    seatNo: number;
    appeal: number;
    conservation: number;
    money: number;
    buildingCount: number;
  } | null>(null);

  const [zoomPct, setZoomPct] = useState(100);

  const stateRef = useRef({
    mode,
    inspectedPlayer,
    isViewingSelf,
    buildUpgraded,
    buildPreview,
    eligibleEnclosureIds,
    selectedEnclosureId,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      inspectedPlayer,
      isViewingSelf,
      buildUpgraded,
      buildPreview,
      eligibleEnclosureIds,
      selectedEnclosureId,
    };
  }, [
    mode,
    inspectedPlayer,
    isViewingSelf,
    buildUpgraded,
    buildPreview,
    eligibleEnclosureIds,
    selectedEnclosureId,
  ]);

  // Trigger particle/text VFX when player's stats or buildings increase
  useEffect(() => {
    if (!inspectedPlayer) return;
    const prev = prevStatsRef.current;
    if (prev && prev.seatNo === inspectedPlayer.seatNo) {
      const fx = fxRef.current;
      const bounds = computeMapWorldBounds(inspectedPlayer.mapId, HEX_RADIUS);
      const midX = (bounds.minX + bounds.maxX) * 0.5;
      const midY = (bounds.minY + bounds.maxY) * 0.5;

      if (inspectedPlayer.buildings.length > prev.buildingCount) {
        const newest =
          inspectedPlayer.buildings[inspectedPlayer.buildings.length - 1];
        if (newest?.cells[0]) {
          const pt = axialToPixel(
            newest.cells[0].q,
            newest.cells[0].r,
            HEX_RADIUS
          );
          fx.spawnBurst(pt.x, pt.y, ["#4ade80", "#fde047", "#38bdf8"], 18);
          fx.spawnFloatingText(
            pt.x,
            pt.y - 12,
            `+${BUILDING_SPECS[newest.kind].nameVi}`,
            "#86efac"
          );
        }
      }
      if (inspectedPlayer.appeal > prev.appeal) {
        fx.spawnFloatingText(
          midX - 50,
          midY - 30,
          `+${inspectedPlayer.appeal - prev.appeal} Sức Hút`,
          "#fbbf24"
        );
      }
      if (inspectedPlayer.conservation > prev.conservation) {
        fx.spawnBurst(midX, midY - 40, ["#22c55e", "#86efac", "#fef08a"], 20);
        fx.spawnFloatingText(
          midX + 40,
          midY - 50,
          `+${inspectedPlayer.conservation - prev.conservation} Bảo Tồn 🌿`,
          "#4ade80"
        );
      }
    }
    prevStatsRef.current = {
      seatNo: inspectedPlayer.seatNo,
      appeal: inspectedPlayer.appeal,
      conservation: inspectedPlayer.conservation,
      money: inspectedPlayer.money,
      buildingCount: inspectedPlayer.buildings.length,
    };
  }, [
    inspectedPlayer?.seatNo,
    inspectedPlayer?.appeal,
    inspectedPlayer?.conservation,
    inspectedPlayer?.money,
    inspectedPlayer?.buildings.length,
    inspectedPlayer?.mapId,
  ]);

  // Keyboard shortcuts (R rotate, F flip, V variant, Escape cancel) during Build mode
  useEffect(() => {
    if (!buildPreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        onRotatePreview();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        onFlipPreview();
      } else if (e.key === "v" || e.key === "V") {
        e.preventDefault();
        onCycleVariantPreview();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onCancelBuildPreview();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    buildPreview,
    onRotatePreview,
    onFlipPreview,
    onCycleVariantPreview,
    onCancelBuildPreview,
  ]);

  const fitCameraToMap = (mapId: ArkPublicPlayerView["mapId"], width: number, height: number) => {
    const bounds = computeMapWorldBounds(mapId, HEX_RADIUS);
    const padX = width < 640 ? 24 : 56;
    const padY = height < 520 ? 24 : 56;
    const scaleX = (width - padX) / Math.max(1, bounds.width);
    const scaleY = (height - padY) / Math.max(1, bounds.height);
    const zoom = Math.max(0.42, Math.min(1.35, Math.min(scaleX, scaleY)));
    camRef.current = {
      x: (bounds.minX + bounds.maxX) * 0.5,
      y: (bounds.minY + bounds.maxY) * 0.5,
      zoom,
      initializedForMap: `${mapId}_${Math.round(width)}x${Math.round(height)}`,
    };
    setZoomPct(Math.round(zoom * 100));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Trigger atlas, table background, map background, buildings sheet & official tokens sheet load
    getArkNovaPixelAtlas();
    getArkTableBgImage();
    getArkMapBgImage();
    getArkMapBorderImage();
    getArkBuildingsSheetImage();
    getArkTokensSheetImage();

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const nextW = Math.max(280, Math.floor(rect.width * dpr));
      const nextH = Math.max(200, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);

    const coverImg = new Image();
    coverImg.src = ARK_NOVA_COVER_URL;

    const render = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      resize();

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const st = stateRef.current;
      const fx = fxRef.current;
      fx.update(dt, now);

      ctx.save();
      ctx.scale(dpr, dpr);
      drawArkBackdrop(ctx, width, height, now);

      if (st.mode === "lobby" || !st.inspectedPlayer) {
        // Lobby scenic backdrop using generated 2D pixel cover art
        if (coverImg.complete && coverImg.naturalWidth > 0) {
          const imgRatio = coverImg.naturalWidth / coverImg.naturalHeight;
          const drawH = Math.min(height * 0.82, 460);
          const drawW = drawH * imgRatio;
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.drawImage(
            coverImg,
            (width - drawW) * 0.5,
            Math.max(12, (height - drawH) * 0.36),
            drawW,
            drawH
          );
          ctx.restore();
        }
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 ${Math.min(36, Math.max(22, Math.round(width * 0.05)))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(6, 20, 14, 0.92)";
        ctx.strokeText("ARK NOVA", width * 0.5, Math.min(48, height * 0.1));
        ctx.fillStyle = "#fde047";
        ctx.fillText("ARK NOVA", width * 0.5, Math.min(48, height * 0.1));
        ctx.restore();
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      const player = st.inspectedPlayer;
      const mapDef = ARK_MAPS[player.mapId];

      const mapSizeSig = `${player.mapId}_${Math.round(width)}x${Math.round(height)}`;
      if (
        !camRef.current.initializedForMap ||
        !camRef.current.initializedForMap.startsWith(`${player.mapId}_`)
      ) {
        fitCameraToMap(player.mapId, width, height);
        camRef.current.initializedForMap = mapSizeSig;
      }

      const cam = camRef.current;

      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      const claimedSet = new Set(player.claimedBonusKeys);
      const occupiedSet = new Set<string>();
      for (const b of player.buildings) {
        for (const c of b.cells) occupiedSet.add(hexKey(c));
      }

      // Draw Official Hand-Painted Zoo Map Board Texture aligned to the 58 flat-top hexes
      const hasPhotoBg = drawArkMapBackgroundImage(ctx, player.mapId, HEX_RADIUS);

      // Draw Hex Map Interactive Grid & Placement Bonuses
      const isBuildHighlight = Boolean(st.buildPreview && st.isViewingSelf);
      for (const h of mapDef.hexes) {
        const pt = axialToPixel(h.q, h.r, HEX_RADIUS);
        const key = hexKey(h);
        const validHint =
          isBuildHighlight &&
          h.terrain === "grass" &&
          !occupiedSet.has(key) &&
          (!h.requiresUpgrade || st.buildUpgraded);
        drawArkMapHex(
          ctx,
          h,
          pt.x,
          pt.y,
          HEX_RADIUS,
          claimedSet.has(key),
          validHint,
          hasPhotoBg,
          now
        );
      }

      // Draw Placed Buildings & Animals
      const eligibleSet = new Set(st.eligibleEnclosureIds);
      for (const b of player.buildings) {
        drawPlacedBuilding(
          ctx,
          b,
          HEX_RADIUS,
          st.selectedEnclosureId === b.id,
          st.isViewingSelf && eligibleSet.has(b.id),
          now
        );
      }

      // Draw Ghost Preview when in Build mode
      if (st.buildPreview && st.buildPreview.anchor && st.isViewingSelf) {
        const validation = validateBuildingPlacement({
          mapId: player.mapId,
          buildings: player.buildings,
          claimedBonusKeys: player.claimedBonusKeys,
          kind: st.buildPreview.kind,
          variantIndex: st.buildPreview.variantIndex,
          rotation: st.buildPreview.rotation,
          flipped: st.buildPreview.flipped,
          anchor: st.buildPreview.anchor,
          buildUpgraded: st.buildUpgraded,
        });
        drawGhostPlacement(ctx, validation.cells, validation.valid, HEX_RADIUS, now);
      }

      // World-space particles & popups
      fx.renderWorld(ctx, now);
      ctx.restore();

      // Screen-space banner overlay
      fx.renderScreenOverlay(ctx, width, height, now);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
    };
  }, []);

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    return {
      x: (sx - rect.width * 0.5) / cam.zoom + cam.x,
      y: (sy - rect.height * 0.5) / cam.zoom + cam.y,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "match" || !inspectedPlayer) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      camStartX: camRef.current.x,
      camStartY: camRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const dr = dragRef.current;
    if (!dr.active || dr.pointerId !== e.pointerId) return;
    const dx = e.clientX - dr.startX;
    const dy = e.clientY - dr.startY;
    if (Math.hypot(dx, dy) > 6) {
      dr.moved = true;
    }
    if (dr.moved) {
      camRef.current.x = dr.camStartX - dx / camRef.current.zoom;
      camRef.current.y = dr.camStartY - dy / camRef.current.zoom;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const dr = dragRef.current;
    if (!dr.active || dr.pointerId !== e.pointerId) return;
    dr.active = false;
    if (dr.moved || !inspectedPlayer || !isViewingSelf) return;

    const world = screenToWorld(e.clientX, e.clientY);
    if (!world) return;
    const axial = pixelToAxial(world.x, world.y, HEX_RADIUS);

    if (buildPreview) {
      onSelectAnchor(axial);
      return;
    }

    // Check if tapped an enclosure
    const tappedKey = hexKey(axial);
    const hitBuilding: PlacedBuilding | undefined = inspectedPlayer.buildings.find(
      (b) => b.cells.some((c) => hexKey(c) === tappedKey)
    );
    if (hitBuilding && eligibleEnclosureIds.includes(hitBuilding.id)) {
      onSelectEnclosure(hitBuilding.id);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (mode !== "match") return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextZoom = Math.max(0.4, Math.min(1.85, camRef.current.zoom * factor));
    camRef.current.zoom = nextZoom;
    setZoomPct(Math.round(nextZoom * 100));
  };

  const adjustZoom = (delta: number) => {
    const nextZoom = Math.max(0.4, Math.min(1.85, camRef.current.zoom + delta));
    camRef.current.zoom = nextZoom;
    setZoomPct(Math.round(nextZoom * 100));
  };

  const recenter = () => {
    const canvas = canvasRef.current;
    if (!canvas || !inspectedPlayer) return;
    const rect = canvas.getBoundingClientRect();
    fitCameraToMap(inspectedPlayer.mapId, rect.width, rect.height);
  };

  const previewValidation =
    mode === "match" && inspectedPlayer && isViewingSelf && buildPreview?.anchor
      ? validateBuildingPlacement({
          mapId: inspectedPlayer.mapId,
          buildings: inspectedPlayer.buildings,
          claimedBonusKeys: inspectedPlayer.claimedBonusKeys,
          kind: buildPreview.kind,
          variantIndex: buildPreview.variantIndex,
          rotation: buildPreview.rotation,
          flipped: buildPreview.flipped,
          anchor: buildPreview.anchor,
          buildUpgraded,
        })
      : null;

  const variantCount = buildPreview
    ? BUILDING_SPECS[buildPreview.kind].variants.length
    : 1;

  return (
    <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden border border-emerald-900/70 bg-slate-950 shadow-2xl">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        onWheel={handleWheel}
        className="w-full h-full block touch-none select-none cursor-grab active:cursor-grabbing"
      />

      {/* Top-Left Map Title Badge */}
      {mode === "match" && inspectedPlayer && (
        <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-slate-950/85 backdrop-blur-md px-2.5 py-1 shadow-lg">
          <span className="text-[11px] font-extrabold text-emerald-300">
            {ARK_MAPS[inspectedPlayer.mapId].nameVi}
          </span>
          {!isViewingSelf && (
            <span className="rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
              Đang xem: {inspectedPlayer.displayName}
            </span>
          )}
        </div>
      )}

      {/* Top-Right Zoom / Recenter Controls */}
      {mode === "match" && inspectedPlayer && (
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/85 backdrop-blur-md p-1 shadow-lg">
          <button
            type="button"
            onClick={() => adjustZoom(-0.15)}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            title="Thu nhỏ bản đồ"
          >
            −
          </button>
          <span className="px-1 text-[10px] font-mono font-bold text-slate-300">
            {zoomPct}%
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(0.15)}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            title="Phóng to bản đồ"
          >
            +
          </button>
          <button
            type="button"
            onClick={recenter}
            className="h-7 px-2 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-[10px] font-bold text-emerald-200 cursor-pointer"
            title="Căn giữa bản đồ"
          >
            Căn giữa
          </button>
        </div>
      )}

      {/* Floating Ghost Preview Toolbar right on Canvas when Building */}
      {mode === "match" && isViewingSelf && buildPreview && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 max-w-[96%] flex flex-col items-center gap-1.5">
          {previewValidation && !previewValidation.valid && (
            <div className="rounded-lg border border-rose-500/60 bg-rose-950/92 px-2.5 py-1 text-[11px] font-bold text-rose-200 shadow-lg text-center">
              ⚠️ {previewValidation.reason}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-slate-950/92 backdrop-blur-md px-2.5 py-1.5 shadow-2xl">
            <span className="text-[11px] font-extrabold text-emerald-300 mr-1">
              {BUILDING_SPECS[buildPreview.kind].nameVi} (
              {BUILDING_SPECS[buildPreview.kind].cost}$)
            </span>
            {!buildPreview.anchor && (
              <span className="text-[11px] font-semibold text-amber-200">
                👆 Chạm 1 ô cỏ trên bản đồ để đặt bóng xem trước
              </span>
            )}
            <button
              type="button"
              onClick={onRotatePreview}
              className="rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] font-bold text-slate-100 cursor-pointer"
            >
              ↻ Xoay 60°
            </button>
            <button
              type="button"
              onClick={onFlipPreview}
              className="rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] font-bold text-slate-100 cursor-pointer"
            >
              ⇄ Lật
            </button>
            {variantCount > 1 && (
              <button
                type="button"
                onClick={onCycleVariantPreview}
                className="rounded-lg border border-sky-500/50 bg-sky-500/20 hover:bg-sky-500/35 px-2 py-1 text-[11px] font-bold text-sky-200 cursor-pointer"
              >
                ⬡ Đổi hình ({(buildPreview.variantIndex % variantCount) + 1}/{variantCount})
              </button>
            )}
            <button
              type="button"
              disabled={!previewValidation?.valid}
              onClick={onConfirmBuildPreview}
              className="rounded-lg border border-emerald-400/70 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1 text-[11px] font-extrabold text-white cursor-pointer"
            >
              ✓ Đặt Công Trình
            </button>
            <button
              type="button"
              onClick={onCancelBuildPreview}
              className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-300 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
