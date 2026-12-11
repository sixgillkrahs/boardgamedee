"use client";

import React, { useEffect, useRef } from "react";
import { drawRoundedRect } from "@/canvas/engine";
import {
  computePhucDungLayout,
  drawImageCover,
  drawProductionTokenBlock,
  drawSpriteGridCell,
  drawWorkerMeeple,
  getConstructionSlotScreenPos,
  getPhucDungImages,
  getWorkshopSpaceScreenPos,
  type PhucDungBoardLayout,
  type Rect,
} from "@/canvas/phuc-dung-art";
import {
  PHUC_DUNG_CONSTRUCTION_TILES,
  PHUC_DUNG_PLAYER_COLORS,
  PHUC_DUNG_REPUTATION_TRACK,
  PHUC_DUNG_SPRITE_MANIFEST,
  type AuxSlotPosition,
  type GateId,
  type PhucDungCommand,
  type PhucDungPlayerView,
  type PhucDungSetupMode,
  type WorkshopId,
} from "@/cartridges/phuc-dung";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

export interface PhucDungTourRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhucDungTourAnchors {
  lobbySeats?: PhucDungTourRect;
  workshops?: PhucDungTourRect;
  adminBoard?: PhucDungTourRect;
  constructions?: PhucDungTourRect;
}

interface PhucDungCanvasProps {
  isLobby: boolean;
  lobbySeats: LobbySeatItem[];
  setupMode: PhucDungSetupMode;
  playerView: PhucDungPlayerView | null;
  viewerSeatNo: number | null;
  deployWithArtisan: boolean;
  selectedMoveWorkerId: string | null;
  tourAnchorsRef?: React.MutableRefObject<PhucDungTourAnchors>;
  onDispatchCommand: (cmd: PhucDungCommand) => void;
  onInspectTile: (tileId: number) => void;
}

const TILE_BY_ID = new Map(
  PHUC_DUNG_CONSTRUCTION_TILES.map((t) => [t.id, t])
);
const COLOR_BY_ID = new Map(PHUC_DUNG_PLAYER_COLORS.map((c) => [c.id, c]));

export function PhucDungCanvas({
  isLobby,
  lobbySeats,
  setupMode,
  playerView,
  viewerSeatNo,
  deployWithArtisan,
  selectedMoveWorkerId,
  tourAnchorsRef,
  onDispatchCommand,
  onInspectTile,
}: PhucDungCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<PhucDungBoardLayout | null>(null);
  const animTokensRef = useRef<
    Partial<Record<WorkshopId, { x: number; y: number }>>
  >({});

  const propsRef = useRef({
    isLobby,
    lobbySeats,
    setupMode,
    playerView,
    viewerSeatNo,
    deployWithArtisan,
    selectedMoveWorkerId,
    onDispatchCommand,
    onInspectTile,
  });
  propsRef.current = {
    isLobby,
    lobbySeats,
    setupMode,
    playerView,
    viewerSeatNo,
    deployWithArtisan,
    selectedMoveWorkerId,
    onDispatchCommand,
    onInspectTile,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let size = { w: container.clientWidth || 800, h: container.clientHeight || 500 };

    const updateSize = () => {
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      size = { w, h };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    updateSize();

    const ro = new ResizeObserver(() => {
      updateSize();
    });
    ro.observe(container);

    const draw = (now: number) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const { w, h } = size;
      const imgs = getPhucDungImages();
      const p = propsRef.current;

      // Rich Huế lacquer tabletop background
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.45,
        20,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.8
      );
      bgGrad.addColorStop(0, "#2c1810");
      bgGrad.addColorStop(0.55, "#1b100c");
      bgGrad.addColorStop(1, "#0f0907");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      if (p.isLobby || !p.playerView) {
        drawLobbyScene(ctx, w, h, p.lobbySeats, p.setupMode, imgs, tourAnchorsRef);
        rafId = requestAnimationFrame(draw);
        return;
      }

      const view = p.playerView;
      const layout = computePhucDungLayout(w, h);
      layoutRef.current = layout;

      if (tourAnchorsRef) {
        tourAnchorsRef.current = {
          workshops: {
            x: layout.workshopsZone.x,
            y: layout.workshopsZone.y,
            width: layout.workshopsZone.w,
            height: layout.workshopsZone.h,
          },
          adminBoard: {
            x: layout.adminRect.x,
            y: layout.adminRect.y,
            width: layout.adminRect.w,
            height: layout.adminRect.h,
          },
          constructions: {
            x: layout.constructionsZone.x,
            y: layout.constructionsZone.y,
            width: layout.constructionsZone.w,
            height: layout.constructionsZone.h,
          },
        };
      }

      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0055);
      const isMyTurn =
        p.viewerSeatNo !== null && view.activeSeatNo === p.viewerSeatNo;
      const pending = view.pending;

      // Determine highlighted workshops
      const activeWorkshops = new Set<WorkshopId>();
      if (isMyTurn && pending.type === "choose_step" && pending.remainingSteps > 0) {
        if (pending.target !== "executive") {
          const g = view.gates.find((gt) => gt.id === pending.target);
          g?.sides.forEach((s) => activeWorkshops.add(s.workshopId));
        }
      } else if (
        isMyTurn &&
        pending.type === "collaborate" &&
        pending.queue[0]?.ownerSeatNo === p.viewerSeatNo
      ) {
        const g = view.gates.find((gt) => gt.id === pending.gateId);
        g?.sides.forEach((s) => activeWorkshops.add(s.workshopId));
      } else if (isMyTurn && pending.type === "adjust_tokens") {
        (["A", "B", "C", "D", "E"] as WorkshopId[]).forEach((wid) =>
          activeWorkshops.add(wid)
        );
      }

      // 1. Draw Administration Board
      drawAdminArea(ctx, layout, view, imgs);

      // 2. Draw 5 Ceramic Workshops
      drawWorkshopBoard(
        ctx,
        "A",
        layout.workshops.A,
        0,
        imgs.boardMain,
        activeWorkshops.has("A"),
        pulse
      );
      for (const pos of ["TL", "BL", "TR", "BR"] as AuxSlotPosition[]) {
        const slot = view.workshopLayout[pos];
        drawWorkshopBoard(
          ctx,
          slot.workshopId,
          layout.workshops[pos],
          slot.rotation,
          imgs.boardAux[slot.workshopId],
          activeWorkshops.has(slot.workshopId),
          pulse
        );
      }

      // 3. Draw Animated Production Tokens on each Workshop
      const tokenSize = Math.max(12, Math.min(24, layout.workshopUnit * 0.145));
      drawAnimatedToken(
        ctx,
        "A",
        view.workshopTokens.A,
        layout.workshops.A,
        0,
        tokenSize,
        activeWorkshops.has("A"),
        animTokensRef.current
      );
      for (const pos of ["TL", "BL", "TR", "BR"] as AuxSlotPosition[]) {
        const slot = view.workshopLayout[pos];
        drawAnimatedToken(
          ctx,
          slot.workshopId,
          view.workshopTokens[slot.workshopId],
          layout.workshops[pos],
          slot.rotation,
          tokenSize,
          activeWorkshops.has(slot.workshopId),
          animTokensRef.current
        );
      }

      // 4. Draw 6 Intersection Gates & Workers
      const playerColorMap = new Map(
        view.players.map((pl) => [
          pl.seatNo,
          COLOR_BY_ID.get(pl.colorId) ?? PHUC_DUNG_PLAYER_COLORS[0],
        ])
      );
      const canPlaceAtGate =
        isMyTurn && pending.type === "none" && !view.workerPlacedThisTurn;
      const canRelocateToGate =
        isMyTurn &&
        pending.type === "move_or_recall_worker" &&
        Boolean(p.selectedMoveWorkerId);

      for (const gate of view.gates) {
        const gPos = layout.gates[gate.id];
        const total = gate.entrance.length + gate.collaborated.length;
        const eligible = (canPlaceAtGate || canRelocateToGate) && total < 5;

        ctx.save();
        if (eligible) {
          ctx.shadowColor = "#facc15";
          ctx.shadowBlur = 8 + pulse * 8;
        }
        ctx.fillStyle = total >= 5 ? "rgba(69,10,10,0.88)" : "rgba(28,25,23,0.88)";
        ctx.strokeStyle = eligible
          ? `rgba(250, 204, 21, ${0.65 + pulse * 0.35})`
          : "rgba(245, 158, 11, 0.55)";
        ctx.lineWidth = eligible ? 2.6 : 1.4;
        ctx.beginPath();
        ctx.arc(gPos.x, gPos.y, gPos.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const meepleSz = Math.max(11, gPos.r * 0.72);
        if (total === 0) {
          ctx.fillStyle = "rgba(253, 230, 138, 0.65)";
          ctx.font = `700 ${Math.max(8, Math.round(gPos.r * 0.48))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("0/5", gPos.x, gPos.y);
        } else {
          const allWorkers = [...gate.entrance, ...gate.collaborated];
          allWorkers.slice(0, 5).forEach((w, wi) => {
            const angle = (wi / Math.max(1, allWorkers.length)) * Math.PI * 2 - Math.PI / 2;
            const spread = allWorkers.length === 1 ? 0 : gPos.r * 0.44;
            const wx = gPos.x + Math.cos(angle) * spread;
            const wy = gPos.y + Math.sin(angle) * spread;
            const c = playerColorMap.get(w.ownerSeatNo) ?? PHUC_DUNG_PLAYER_COLORS[0];
            drawWorkerMeeple(ctx, wx, wy, meepleSz, c.fill, c.stroke, w.isArtisan);
          });

          // Compact count badge
          ctx.fillStyle = "#1c1917";
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 1;
          const bx = gPos.x + gPos.r * 0.65;
          const by = gPos.y + gPos.r * 0.65;
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(6, gPos.r * 0.33), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fef3c7";
          ctx.font = `800 ${Math.max(7, Math.round(gPos.r * 0.36))}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${total}`, bx, by);
        }
      }

      // 5. Draw 4 Open Construction Tiles
      const activeConstructionFilter =
        isMyTurn && pending.type === "construction_action"
          ? pending.ceramicOrBreakthrough
          : null;

      view.openConstructionIds.forEach((tileId, idx) => {
        const rect = layout.constructions[idx];
        if (!rect) return;
        const tileDef = TILE_BY_ID.get(tileId);
        const cState = view.constructions[tileId];
        if (!tileDef) return;

        let isEligibleTile = false;
        if (activeConstructionFilter && p.viewerSeatNo !== null) {
          const viewerPlayer = view.players.find((pl) => pl.seatNo === p.viewerSeatNo);
          const canStart =
            Boolean(viewerPlayer && (viewerPlayer.readyWorkers > 0 || viewerPlayer.artisansReady > 0)) &&
            (activeConstructionFilter === "breakthrough" ||
              tileDef.slots[0]?.ceramic === activeConstructionFilter);
          const canAdv = Boolean(
            cState?.workers.some((w) => {
              if (w.ownerSeatNo !== p.viewerSeatNo) return false;
              const nextSlot = tileDef.slots[w.slotIndex + 1];
              return (
                nextSlot &&
                (activeConstructionFilter === "breakthrough" ||
                  nextSlot.ceramic === activeConstructionFilter)
              );
            })
          );
          isEligibleTile = canStart || canAdv;
        }

        ctx.save();
        if (isEligibleTile) {
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 10 + pulse * 8;
        }
        drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
        ctx.clip();

        const drew = drawSpriteGridCell(
          ctx,
          imgs.constructionFront,
          tileDef.index,
          PHUC_DUNG_SPRITE_MANIFEST.constructionFront.cols,
          PHUC_DUNG_SPRITE_MANIFEST.constructionFront.cellW,
          PHUC_DUNG_SPRITE_MANIFEST.constructionFront.cellH,
          rect.x,
          rect.y,
          rect.w,
          rect.h
        );
        if (!drew) {
          ctx.fillStyle = "#e7e5e4";
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
          ctx.fillStyle = "#1c1917";
          ctx.font = "bold 12px sans-serif";
          ctx.fillText(`${tileDef.code} (${tileDef.ap})`, rect.x + 8, rect.y + 20);
        }
        ctx.restore();

        // Tile border
        ctx.save();
        ctx.strokeStyle = isEligibleTile
          ? `rgba(52, 211, 153, ${0.7 + pulse * 0.3})`
          : "rgba(217, 119, 6, 0.5)";
        ctx.lineWidth = isEligibleTile ? 2.8 : 1.2;
        drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
        ctx.stroke();
        ctx.restore();

        // Worker pins placed on tile slots
        if (cState && cState.workers.length > 0) {
          const pinSz = Math.max(12, Math.min(24, rect.w * 0.16));
          const bySlot = new Map<number, typeof cState.workers>();
          for (const w of cState.workers) {
            const list = bySlot.get(w.slotIndex) ?? [];
            list.push(w);
            bySlot.set(w.slotIndex, list);
          }
          for (const [slotIdx, list] of bySlot.entries()) {
            const pos = getConstructionSlotScreenPos(
              rect,
              tileDef.slots.length,
              slotIdx
            );
            list.forEach((w, li) => {
              const offsetX = (li - (list.length - 1) / 2) * (pinSz * 0.65);
              const c = playerColorMap.get(w.ownerSeatNo) ?? PHUC_DUNG_PLAYER_COLORS[0];
              drawWorkerMeeple(
                ctx,
                pos.x + offsetX,
                pos.y,
                pinSz,
                c.fill,
                c.stroke,
                w.isArtisan
              );
            });
          }
        }
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [tourAnchorsRef]);

  const handlePointerClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const layout = layoutRef.current;
    const {
      isLobby: lobby,
      playerView: view,
      viewerSeatNo: seatNo,
      deployWithArtisan: useArtisan,
      selectedMoveWorkerId: moveWorkerId,
      onDispatchCommand: dispatch,
      onInspectTile: inspectTile,
    } = propsRef.current;

    if (lobby || !view || !canvas || !layout) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const isMyTurn = seatNo !== null && view.activeSeatNo === seatNo;
    const pending = view.pending;

    // 1. Gate hit test (check first since gates sit over workshop edges)
    for (const gate of view.gates) {
      const gPos = layout.gates[gate.id];
      const hitR = Math.max(gPos.r * 1.25, 22);
      if (Math.hypot(x - gPos.x, y - gPos.y) <= hitR) {
        if (isMyTurn && pending.type === "none" && !view.workerPlacedThisTurn) {
          dispatch({
            type: "PLACE_WORKER",
            target: gate.id,
            useArtisan,
          });
          return;
        }
        if (
          isMyTurn &&
          pending.type === "move_or_recall_worker" &&
          moveWorkerId
        ) {
          dispatch({
            type: "RESOLVE_MOVE_OR_RECALL_WORKER",
            mode: "relocate_gate",
            workerId: moveWorkerId,
            targetGateId: gate.id,
          });
          return;
        }
      }
    }

    // 2. Construction Tiles hit test
    for (let i = 0; i < view.openConstructionIds.length; i++) {
      const tileId = view.openConstructionIds[i];
      const tr = layout.constructions[i];
      if (!tr) continue;
      if (x >= tr.x && x <= tr.x + tr.w && y >= tr.y && y <= tr.y + tr.h) {
        if (isMyTurn && pending.type === "construction_action" && seatNo !== null) {
          const def = TILE_BY_ID.get(tileId);
          const cState = view.constructions[tileId];
          const filter = pending.ceramicOrBreakthrough;
          // Prefer advancing own worker if legal
          const advWorker = cState?.workers.find((w) => {
            if (w.ownerSeatNo !== seatNo) return false;
            const nextSlot = def?.slots[w.slotIndex + 1];
            return (
              nextSlot &&
              (filter === "breakthrough" || nextSlot.ceramic === filter)
            );
          });
          if (advWorker) {
            dispatch({
              type: "RESOLVE_CONSTRUCTION",
              mode: "advance",
              tileId,
              workerId: advWorker.workerId,
            });
            return;
          }
          if (
            def &&
            (filter === "breakthrough" || def.slots[0]?.ceramic === filter)
          ) {
            dispatch({
              type: "RESOLVE_CONSTRUCTION",
              mode: "start",
              tileId,
              useArtisan,
            });
            return;
          }
        }
        inspectTile(tileId);
        return;
      }
    }

    // 3. Workshops hit test (for choose_step / collaborate / adjust_tokens)
    const hitWorkshop = getWorkshopHit(x, y, layout, view);
    if (hitWorkshop && isMyTurn) {
      if (pending.type === "choose_step" && pending.remainingSteps > 0) {
        dispatch({ type: "MOVE_PRODUCTION_TOKEN", workshopId: hitWorkshop });
        return;
      }
      if (
        pending.type === "collaborate" &&
        pending.queue[0]?.ownerSeatNo === seatNo
      ) {
        dispatch({
          type: "RESOLVE_COLLABORATE",
          workerId: pending.queue[0].id,
          choice: "move_token",
          workshopId: hitWorkshop,
        });
        return;
      }
      if (pending.type === "adjust_tokens" && pending.remaining > 0) {
        dispatch({
          type: "RESOLVE_ADJUST_TOKENS",
          target: hitWorkshop,
          delta: 1,
        });
        return;
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-0 select-none overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        onClick={handlePointerClick}
        className="block w-full h-full cursor-pointer touch-manipulation"
      />
    </div>
  );
}

function getWorkshopHit(
  x: number,
  y: number,
  layout: PhucDungBoardLayout,
  view: PhucDungPlayerView
): WorkshopId | null {
  const a = layout.workshops.A;
  if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) return "A";
  for (const pos of ["TL", "BL", "TR", "BR"] as AuxSlotPosition[]) {
    const r = layout.workshops[pos];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return view.workshopLayout[pos].workshopId;
    }
  }
  return null;
}

function drawWorkshopBoard(
  ctx: CanvasRenderingContext2D,
  workshopId: WorkshopId,
  rect: Rect,
  rotation: 0 | 1 | 2 | 3,
  img: HTMLImageElement | null,
  highlighted: boolean,
  pulse: number
): void {
  ctx.save();
  if (highlighted) {
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 10 + pulse * 8;
  }

  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.translate(cx, cy);
  if (rotation !== 0) ctx.rotate((rotation * Math.PI) / 2);

  drawRoundedRect(ctx, -rect.w / 2, -rect.h / 2, rect.w, rect.h, 8);
  ctx.clip();

  if (img) {
    ctx.drawImage(img, -rect.w / 2, -rect.h / 2, rect.w, rect.h);
  } else {
    ctx.fillStyle = "#451a03";
    ctx.fillRect(-rect.w / 2, -rect.h / 2, rect.w, rect.h);
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`Xưởng ${workshopId}`, 0, 0);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = highlighted
    ? `rgba(250, 204, 21, ${0.7 + pulse * 0.3})`
    : "rgba(217, 119, 6, 0.45)";
  ctx.lineWidth = highlighted ? 2.6 : 1.2;
  drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.stroke();
  ctx.restore();
}

function drawAnimatedToken(
  ctx: CanvasRenderingContext2D,
  workshopId: WorkshopId,
  spaceIndex: number,
  rect: Rect,
  rotation: 0 | 1 | 2 | 3,
  tokenSize: number,
  highlighted: boolean,
  cache: Partial<Record<WorkshopId, { x: number; y: number }>>
): void {
  const target = getWorkshopSpaceScreenPos(
    workshopId,
    spaceIndex,
    rect,
    rotation
  );
  const prev = cache[workshopId];
  const cur = prev
    ? {
        x: prev.x + (target.x - prev.x) * 0.25,
        y: prev.y + (target.y - prev.y) * 0.25,
      }
    : target;
  if (Math.hypot(target.x - cur.x, target.y - cur.y) < 0.5) {
    cur.x = target.x;
    cur.y = target.y;
  }
  cache[workshopId] = cur;
  drawProductionTokenBlock(ctx, cur.x, cur.y, tokenSize, highlighted);
}

function drawAdminArea(
  ctx: CanvasRenderingContext2D,
  layout: PhucDungBoardLayout,
  view: PhucDungPlayerView,
  imgs: ReturnType<typeof getPhucDungImages>
): void {
  const r = layout.adminRect;

  if (layout.mode === "portrait") {
    // Compact horizontal bar showing Development Row & Reputation per seat
    ctx.save();
    ctx.fillStyle = "rgba(38, 22, 16, 0.92)";
    ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.stroke();

    const colW = r.w / Math.max(1, view.players.length);
    view.players.forEach((pl, i) => {
      const px = r.x + i * colW + 8;
      const c = COLOR_BY_ID.get(pl.colorId) ?? PHUC_DUNG_PLAYER_COLORS[0];
      const repMult = PHUC_DUNG_REPUTATION_TRACK[pl.reputationIndex] ?? 0;
      ctx.fillStyle = c.fill;
      ctx.beginPath();
      ctx.arc(px + 8, r.y + r.h * 0.34, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(
        pl.displayName.slice(0, 10),
        px + 18,
        r.y + r.h * 0.34
      );
      ctx.fillStyle = "#fde68a";
      ctx.font = "600 10px monospace";
      ctx.fillText(
        `PT:${pl.developmentRow}/9  DT:${pl.reputationIndex}(×${repMult})`,
        px + 2,
        r.y + r.h * 0.72
      );
    });
    ctx.restore();
    return;
  }

  ctx.save();
  drawRoundedRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.clip();
  if (imgs.boardAdmin) {
    ctx.drawImage(imgs.boardAdmin, r.x, r.y, r.w, r.h);
  } else {
    ctx.fillStyle = "#291811";
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "rgba(217, 119, 6, 0.5)";
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.stroke();

  // Plot player Development markers (rows 0..9) & Reputation markers (indices 0..8)
  const markerR = Math.max(4.5, Math.min(9, r.w * 0.042));
  view.players.forEach((pl, i) => {
    const c = COLOR_BY_ID.get(pl.colorId) ?? PHUC_DUNG_PLAYER_COLORS[0];
    const devNy = pl.developmentRow === 0 ? 0.945 : 0.945 - pl.developmentRow * 0.085;
    const devNx = 0.32 + (i / Math.max(1, view.players.length - 1)) * 0.34;
    const dx = r.x + r.w * devNx;
    const dy = r.y + r.h * devNy;
    ctx.fillStyle = c.fill;
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(dx, dy, markerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Reputation marker on right track
    const repNy = 0.945 - pl.reputationIndex * 0.095;
    const rx = r.x + r.w * (0.87 + (i - 1.5) * 0.018);
    const ry = r.y + r.h * repNy;
    ctx.fillStyle = c.fill;
    ctx.beginPath();
    ctx.rect(rx - markerR * 0.85, ry - markerR * 0.85, markerR * 1.7, markerR * 1.7);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

function drawLobbyScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seats: LobbySeatItem[],
  setupMode: PhucDungSetupMode,
  imgs: ReturnType<typeof getPhucDungImages>,
  tourAnchorsRef?: React.MutableRefObject<PhucDungTourAnchors>
): void {
  if (imgs.cover) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawImageCover(ctx, imgs.cover, 0, 0, w, h);
    ctx.restore();
  }

  const overlay = ctx.createLinearGradient(0, 0, 0, h);
  overlay.addColorStop(0, "rgba(24, 12, 8, 0.72)");
  overlay.addColorStop(0.5, "rgba(28, 16, 10, 0.55)");
  overlay.addColorStop(1, "rgba(18, 9, 6, 0.88)");
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, w, h);

  const isCompact = h <= 500;
  const cx = w / 2;

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a";
  ctx.font = `900 ${isCompact ? 22 : 32}px Georgia, serif`;
  ctx.fillText("PHỤC DỰNG • ĐIỆN KIẾN TRUNG", cx, isCompact ? 42 : 76);

  ctx.fillStyle = "#fed7aa";
  ctx.font = `600 ${isCompact ? 11 : 13}px sans-serif`;
  ctx.fillText(
    `2–4 Người Chơi • 3 Vòng Trùng Tu (2019–2024) • ${
      setupMode === "variable" ? "Bố cục Biến đổi" : "Bố cục Chuẩn"
    }`,
    cx,
    isCompact ? 64 : 104
  );

  // Seat slots display
  const boxW = Math.min(w - 28, 560);
  const boxH = isCompact ? 96 : 140;
  const boxX = cx - boxW / 2;
  const boxY = Math.max(isCompact ? 80 : 134, h * 0.34);

  if (tourAnchorsRef) {
    tourAnchorsRef.current = {
      lobbySeats: { x: boxX, y: boxY, width: boxW, height: boxH },
    };
  }

  ctx.fillStyle = "rgba(28, 25, 23, 0.86)";
  ctx.strokeStyle = "rgba(245, 158, 11, 0.6)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 16);
  ctx.fill();
  ctx.stroke();

  const slotW = boxW / 4;
  for (let i = 0; i < 4; i++) {
    const sx = boxX + i * slotW + slotW / 2;
    const sy = boxY + boxH * 0.44;
    const seat = seats[i];
    const color = PHUC_DUNG_PLAYER_COLORS[i];

    drawWorkerMeeple(
      ctx,
      sx,
      sy,
      isCompact ? 26 : 34,
      seat ? color.fill : "#44403c",
      seat ? color.stroke : "#78716c",
      false
    );

    ctx.fillStyle = seat ? "#fef3c7" : "#a8a29e";
    ctx.font = `700 ${isCompact ? 10 : 11}px sans-serif`;
    ctx.fillText(
      seat ? seat.displayName.slice(0, 12) : `Ghế ${i + 1} (Trống)`,
      sx,
      boxY + boxH * 0.82
    );
  }
  ctx.restore();
}
