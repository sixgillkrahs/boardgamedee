"use client";

import React, { useEffect, useRef } from "react";
import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import {
  computeRouteSegments,
  drawTtrCityNode2D,
  drawTtrMapBackdrop2D,
  drawTtrPlayerTrainIcon2D,
  drawTtrRoute2D,
  drawTtrTicketDeck2D,
  drawTtrTrainCard2D,
  ensureTtrSpritesLoaded,
  TTR_MAP_H,
  TTR_MAP_W,
  type TtrRouteSegmentGeom,
} from "@/canvas/ticket-to-ride-art";
import {
  playTtrSfx,
  TtrFxEngine,
  type TtrFxAnchors,
} from "@/canvas/ticket-to-ride-fx";
import {
  canClaimRouteFromHand,
  getCityName,
  TTR_CARD_COLORS,
  TTR_CITIES,
  TTR_CITY_MAP,
  TTR_COLOR_LABEL_VI,
  TTR_PLAYER_COLOR_HEX,
  TTR_ROUTE_POINTS,
  TTR_ROUTES,
  type TtrCardColor,
  type TtrCommand,
  type TtrPlayerView,
  type TtrRouteDef,
  type TtrTicketDef,
  type TtrTrainColor,
} from "@/cartridges/ticket-to-ride";

interface LobbySeatInfo {
  seatNo: number;
  displayName: string;
  isBot?: boolean;
  connected?: boolean;
}

export interface TicketToRideCanvasProps {
  mode: "lobby" | "match";
  lobbyTrains: 45 | 30;
  lobbySeats: LobbySeatInfo[];
  viewerSeatNo: number | null;
  playerView: TtrPlayerView | null;
  soundEnabled: boolean;
  highlightedTicket: TtrTicketDef | null;
  onRequestClaimRoute: (route: TtrRouteDef, payColors: TtrTrainColor[]) => void;
  onDispatchCommand: (cmd: TtrCommand) => void;
  onAnimQueueBusyChange?: (busy: boolean) => void;
}

interface HitBox {
  kind: "face_up" | "deck" | "ticket_deck";
  x: number;
  y: number;
  w: number;
  h: number;
  slotIdx?: number;
}

interface RouteHitEntry {
  route: TtrRouteDef;
  segments: TtrRouteSegmentGeom[];
  claimColors: TtrTrainColor[];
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

function pointNearSegment(
  px: number,
  py: number,
  seg: TtrRouteSegmentGeom,
  pad = 5
): boolean {
  const dx = px - seg.cx;
  const dy = py - seg.cy;
  const cos = Math.cos(-seg.angle);
  const sin = Math.sin(-seg.angle);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return (
    Math.abs(lx) <= seg.segLen / 2 + pad &&
    Math.abs(ly) <= seg.segThick / 2 + pad
  );
}

export function TicketToRideCanvas({
  mode,
  lobbyTrains,
  lobbySeats,
  viewerSeatNo,
  playerView,
  soundEnabled,
  highlightedTicket,
  onRequestClaimRoute,
  onDispatchCommand,
  onAnimQueueBusyChange,
}: TicketToRideCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<TtrFxEngine | null>(null);
  if (!fxRef.current) {
    fxRef.current = new TtrFxEngine();
  }

  const latestPropsRef = useRef({
    mode,
    lobbyTrains,
    lobbySeats,
    viewerSeatNo,
    playerView,
    soundEnabled,
    highlightedTicket,
    onRequestClaimRoute,
    onDispatchCommand,
    onAnimQueueBusyChange,
  });
  latestPropsRef.current = {
    mode,
    lobbyTrains,
    lobbySeats,
    viewerSeatNo,
    playerView,
    soundEnabled,
    highlightedTicket,
    onRequestClaimRoute,
    onDispatchCommand,
    onAnimQueueBusyChange,
  };

  const hoverPosRef = useRef<{ x: number; y: number } | null>(null);
  const hitBoxesRef = useRef<HitBox[]>([]);
  const routeHitsRef = useRef<RouteHitEntry[]>([]);
  const lastBusyRef = useRef(false);

  // Map camera zoom & pan (supports 2-finger mobile pinch-to-zoom, wheel zoom, and drag pan when zoomed!)
  const mapCamRef = useRef<{ zoom: number; panX: number; panY: number }>({
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  const mapViewportRef = useRef<{ x: number; y: number; w: number; h: number }>({
    x: 0,
    y: 0,
    w: 1,
    h: 1,
  });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    panX: number;
    panY: number;
    midX: number;
    midY: number;
  } | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    ensureTtrSpritesLoaded();
    if (mode === "lobby") {
      fxRef.current?.reset();
    }
  }, [mode]);

  useEffect(() => {
    if (mode === "match" && playerView) {
      fxRef.current?.ingestAnims(playerView.recentAnims);
    }
  }, [mode, playerView?.lastAnim?.id, playerView]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;

    const getCoords = (ev: MouseEvent | PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
    };

    const clampPan = (zoom: number, panX: number, panY: number) => {
      const vp = mapViewportRef.current;
      const maxX = Math.max(0, (vp.w * (zoom - 1)) / 2 + 24);
      const maxY = Math.max(0, (vp.h * (zoom - 1)) / 2 + 24);
      return {
        zoom,
        panX: zoom <= 1.01 ? 0 : Math.max(-maxX, Math.min(maxX, panX)),
        panY: zoom <= 1.01 ? 0 : Math.max(-maxY, Math.min(maxY, panY)),
      };
    };

    const handlePointerDown = (ev: PointerEvent) => {
      const pt = getCoords(ev);
      pointersRef.current.set(ev.pointerId, pt);
      const vp = mapViewportRef.current;
      const insideMap =
        pt.x >= vp.x && pt.x <= vp.x + vp.w && pt.y >= vp.y && pt.y <= vp.y + vp.h;

      if (pointersRef.current.size === 2) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        pinchStartRef.current = {
          dist,
          zoom: mapCamRef.current.zoom,
          panX: mapCamRef.current.panX,
          panY: mapCamRef.current.panY,
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
        };
        panDragRef.current = null;
        suppressNextClickRef.current = true;
      } else if (
        pointersRef.current.size === 1 &&
        insideMap &&
        mapCamRef.current.zoom > 1.02
      ) {
        panDragRef.current = {
          pointerId: ev.pointerId,
          startX: pt.x,
          startY: pt.y,
          startPanX: mapCamRef.current.panX,
          startPanY: mapCamRef.current.panY,
          moved: false,
        };
      }
    };

    const handleMove = (ev: PointerEvent) => {
      const pt = getCoords(ev);
      hoverPosRef.current = pt;

      if (pointersRef.current.has(ev.pointerId)) {
        pointersRef.current.set(ev.pointerId, pt);
      }

      if (pointersRef.current.size === 2 && pinchStartRef.current) {
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const start = pinchStartRef.current;
        const nextZoom = Math.max(1, Math.min(2.6, start.zoom * (dist / start.dist)));
        const nextPanX = start.panX + (midX - start.midX);
        const nextPanY = start.panY + (midY - start.midY);
        mapCamRef.current = clampPan(nextZoom, nextPanX, nextPanY);
        suppressNextClickRef.current = true;
        return;
      }

      if (panDragRef.current && panDragRef.current.pointerId === ev.pointerId) {
        const dx = pt.x - panDragRef.current.startX;
        const dy = pt.y - panDragRef.current.startY;
        if (Math.hypot(dx, dy) > 6) {
          panDragRef.current.moved = true;
          suppressNextClickRef.current = true;
        }
        if (panDragRef.current.moved) {
          mapCamRef.current = clampPan(
            mapCamRef.current.zoom,
            panDragRef.current.startPanX + dx,
            panDragRef.current.startPanY + dy
          );
        }
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      pointersRef.current.delete(ev.pointerId);
      if (pointersRef.current.size < 2) {
        pinchStartRef.current = null;
      }
      if (panDragRef.current?.pointerId === ev.pointerId) {
        panDragRef.current = null;
      }
    };

    const handleLeave = () => {
      hoverPosRef.current = null;
      pointersRef.current.clear();
      pinchStartRef.current = null;
      panDragRef.current = null;
    };

    const handleWheel = (ev: WheelEvent) => {
      const pt = getCoords(ev);
      const vp = mapViewportRef.current;
      if (pt.x < vp.x || pt.x > vp.x + vp.w || pt.y < vp.y || pt.y > vp.y + vp.h) {
        return;
      }
      ev.preventDefault();
      const factor = ev.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.max(1, Math.min(2.6, mapCamRef.current.zoom * factor));
      mapCamRef.current = clampPan(
        nextZoom,
        mapCamRef.current.panX,
        mapCamRef.current.panY
      );
    };

    const handleClick = (ev: MouseEvent) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
      const props = latestPropsRef.current;
      if (props.mode !== "match" || !props.playerView) return;
      const view = props.playerView;
      const { x, y } = getCoords(ev);

      // Reset zoom pill check (always works even off-turn!)
      const vp = mapViewportRef.current;
      if (
        mapCamRef.current.zoom > 1.04 &&
        x >= vp.x + 8 &&
        x <= vp.x + 62 &&
        y >= vp.y + 8 &&
        y <= vp.y + 34
      ) {
        mapCamRef.current = { zoom: 1, panX: 0, panY: 0 };
        return;
      }

      if (
        view.phase !== "playing" ||
        props.viewerSeatNo === null ||
        view.activeSeatNo !== props.viewerSeatNo
      ) {
        return;
      }

      // 1. Check Market buttons (Face-up cards, Deck, Destination Tickets)
      for (let i = hitBoxesRef.current.length - 1; i >= 0; i--) {
        const b = hitBoxesRef.current[i];
        if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;

        if (b.kind === "face_up" && b.slotIdx !== undefined) {
          const card = view.faceUpCards[b.slotIdx];
          if (!card) return;
          if (card === "wild" && view.turnDrawsTaken > 0) return;
          playTtrSfx("select", props.soundEnabled);
          props.onDispatchCommand({
            type: "DRAW_TRAIN_CARD",
            source: b.slotIdx,
          });
          return;
        }

        if (b.kind === "deck") {
          if (view.trainDeckCount === 0 && view.trainDiscardCount === 0) return;
          playTtrSfx("select", props.soundEnabled);
          props.onDispatchCommand({
            type: "DRAW_TRAIN_CARD",
            source: "deck",
          });
          return;
        }

        if (b.kind === "ticket_deck") {
          if (view.turnDrawsTaken > 0 || view.ticketDeckCount === 0) return;
          playTtrSfx("select", props.soundEnabled);
          props.onDispatchCommand({ type: "DRAW_TICKETS" });
          return;
        }
      }

      // 2. Check Claimable Routes on the Map (only when turnDrawsTaken === 0!)
      if (view.turnDrawsTaken === 0) {
        for (const entry of routeHitsRef.current) {
          if (entry.claimColors.length === 0) continue;
          if (entry.segments.some((seg) => pointNearSegment(x, y, seg, 6))) {
            playTtrSfx("select", props.soundEnabled);
            props.onRequestClaimRoute(entry.route, entry.claimColors);
            return;
          }
        }
      }
    };

    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointermove", handleMove);
    canvas.addEventListener("pointerup", handlePointerUp);
    canvas.addEventListener("pointercancel", handlePointerUp);
    canvas.addEventListener("pointerleave", handleLeave);
    canvas.addEventListener("wheel", handleWheel, { passive: false });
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
      const { sans } = getCanvasFontFamilies();

      // Rich vintage walnut / railway tabletop backdrop
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.45,
        40,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.78
      );
      bgGrad.addColorStop(0, "#2B1E17");
      bgGrad.addColorStop(1, "#140D0A");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      if (props.mode === "lobby" || !props.playerView) {
        hitBoxesRef.current = [];
        routeHitsRef.current = [];
        canvas.style.cursor = "default";
        drawLobbyRailwayShowcase(
          ctx,
          w,
          h,
          nowMs,
          props.lobbyTrains,
          props.lobbySeats.length,
          sans
        );
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      const view = props.playerView;
      const hover = hoverPosRef.current;
      const isCompact = w < 860;
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.006);
      const hitBoxes: HitBox[] = [];
      const routeHits: RouteHitEntry[] = [];
      const routeSegmentsMap = new Map<string, TtrRouteSegmentGeom[]>();
      const seatAnchorMap = new Map<number, { x: number; y: number }>();

      const mySeat =
        props.viewerSeatNo !== null
          ? view.seats.find((s) => s.seatNo === props.viewerSeatNo) ?? null
          : null;
      const isMyPlayTurn =
        view.phase === "playing" &&
        mySeat !== null &&
        view.activeSeatNo === mySeat.seatNo;

      // --- 1. TOP HUD & PLAYER SCORE STRIP ---
      const hudH = isCompact ? 32 : 34;
      drawTopStatusBar(ctx, w, hudH, view, props.viewerSeatNo, fxRef.current!, nowMs, sans);

      const playersBarY = hudH + 4;
      const playersBarH = isCompact ? 38 : 42;
      drawPlayersRibbon(ctx, 8, playersBarY, w - 16, playersBarH, view, props.viewerSeatNo, seatAnchorMap, sans);

      // --- 2. COMPUTE MAP AREA, MARKET RAIL & HAND DOCK ---
      const contentTop = playersBarY + playersBarH + 6;
      const handDockH = isCompact ? 84 : 74;
      const mobileMarketH = isCompact ? 62 : 0;
      const desktopRailW = isCompact ? 0 : Math.min(162, Math.max(132, Math.floor(w * 0.135)));

      const availMapW = w - 16 - (desktopRailW > 0 ? desktopRailW + 10 : 0);
      const availMapH = Math.max(
        180,
        h - contentTop - handDockH - mobileMarketH - (isCompact ? 18 : 14)
      );

      // Fit 1000x640 aspect cleanly inside available map box, then apply optional pinch-zoom & pan!
      const baseScale = Math.min(availMapW / TTR_MAP_W, availMapH / TTR_MAP_H);
      const baseMapW = Math.floor(TTR_MAP_W * baseScale);
      const baseMapH = Math.floor(TTR_MAP_H * baseScale);
      const vpX = 8 + Math.floor((availMapW - baseMapW) / 2);
      const vpY = contentTop + Math.floor((availMapH - baseMapH) / 2);
      const mapVp = { x: vpX, y: vpY, w: baseMapW, h: baseMapH };
      mapViewportRef.current = mapVp;

      const cam = mapCamRef.current;
      const mapW = Math.floor(baseMapW * cam.zoom);
      const mapH = Math.floor(baseMapH * cam.zoom);
      const mapX = Math.floor(vpX + (baseMapW - mapW) / 2 + cam.panX);
      const mapY = Math.floor(vpY + (baseMapH - mapH) / 2 + cam.panY);
      const mapRect = { x: mapX, y: mapY, w: mapW, h: mapH };

      // Clip map rendering neatly inside mapVp when zoomed in!
      ctx.save();
      drawRoundedRect(ctx, mapVp.x, mapVp.y, mapVp.w, mapVp.h, 14);
      ctx.clip();

      // --- 3. DRAW VINTAGE USA MAP BACKDROP ---
      drawTtrMapBackdrop2D(ctx, mapRect.x, mapRect.y, mapRect.w, mapRect.h);

      // --- 4. DRAW ALL 100 RAILWAY ROUTES (unclaimed overlays first, claimed 3D wagons on top!) ---
      const seatColorByNo = new Map<number, typeof view.seats[0]["playerColor"]>();
      view.seats.forEach((s) => seatColorByNo.set(s.seatNo, s.playerColor));

      let hoveredRouteEntry: RouteHitEntry | null = null;
      let hoveredBlockedOrInfo: { route: TtrRouteDef; ownerName?: string; seg: TtrRouteSegmentGeom } | null = null;

      const claimedDrawQueue: Array<{
        segments: TtrRouteSegmentGeom[];
        color: TtrRouteDef["color"];
        ownerColor: typeof view.seats[0]["playerColor"];
      }> = [];

      for (const route of TTR_ROUTES) {
        const c1 = TTR_CITY_MAP.get(route.from);
        const c2 = TTR_CITY_MAP.get(route.to);
        if (!c1 || !c2) continue;
        const segments = computeRouteSegments(c1, c2, route, mapRect);
        routeSegmentsMap.set(route.id, segments);

        const ownerSeatNo = view.claimedRoutes[route.id];
        const ownerColor =
          ownerSeatNo !== undefined ? seatColorByNo.get(ownerSeatNo) ?? null : null;

        let blockedDouble = false;
        if (!ownerColor && route.doubleGroup && view.seats.length <= 3) {
          const twin = TTR_ROUTES.find(
            (r) => r.doubleGroup === route.doubleGroup && r.id !== route.id
          );
          if (twin && view.claimedRoutes[twin.id] !== undefined) {
            blockedDouble = true;
          }
        }

        const claimColors =
          isMyPlayTurn && view.turnDrawsTaken === 0 && mySeat && !ownerColor
            ? canClaimRouteFromHand(
                view.myHand,
                mySeat.trainsLeft,
                mySeat.seatNo,
                route,
                view.claimedRoutes,
                view.seats.length
              )
            : [];

        const entry: RouteHitEntry = { route, segments, claimColors };
        routeHits.push(entry);

        const isHov =
          hover !== null &&
          segments.some((seg) => pointNearSegment(hover.x, hover.y, seg, 5));
        if (isHov) {
          if (claimColors.length > 0) {
            hoveredRouteEntry = entry;
          } else {
            const ownerSeat =
              ownerSeatNo !== undefined
                ? view.seats.find((s) => s.seatNo === ownerSeatNo)
                : undefined;
            hoveredBlockedOrInfo = {
              route,
              ownerName: ownerSeat?.displayName,
              seg: segments[Math.floor(segments.length / 2)],
            };
          }
        }

        if (ownerColor) {
          claimedDrawQueue.push({ segments, color: route.color, ownerColor });
        } else {
          drawTtrRoute2D(ctx, segments, route.color, {
            ownerColor: null,
            claimable: claimColors.length > 0,
            hovered: isHov && claimColors.length > 0,
            blockedDouble,
            pulse,
          });
        }
      }

      // Draw claimed 3D molded train wagons on top of unclaimed highlights for crisp layering
      for (const item of claimedDrawQueue) {
        drawTtrRoute2D(ctx, item.segments, item.color, {
          ownerColor: item.ownerColor,
        });
      }

      // --- 5. OPTIONAL DESTINATION TICKET BEACON ARC ---
      const activeTicket = props.highlightedTicket;
      let ticketCompleted = false;
      if (activeTicket) {
        const myMatching = view.myTickets.find((t) => t.id === activeTicket.id);
        ticketCompleted = Boolean(myMatching?.completed);
        const fromCity = TTR_CITY_MAP.get(activeTicket.from);
        const toCity = TTR_CITY_MAP.get(activeTicket.to);
        if (fromCity && toCity) {
          const sx = mapRect.w / TTR_MAP_W;
          const sy = mapRect.h / TTR_MAP_H;
          const x1 = mapRect.x + fromCity.x * sx;
          const y1 = mapRect.y + fromCity.y * sy;
          const x2 = mapRect.x + toCity.x * sx;
          const y2 = mapRect.y + toCity.y * sy;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - Math.min(60, Math.hypot(x2 - x1, y2 - y1) * 0.16);

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(mx, my, x2, y2);
          ctx.strokeStyle = ticketCompleted ? "#10B981" : "#F59E0B";
          ctx.lineWidth = 3.5;
          ctx.setLineDash([9, 7]);
          ctx.lineDashOffset = -(nowMs * 0.03);
          ctx.stroke();
          ctx.restore();
        }
      }

      // --- 6. DRAW ALL 36 CITY STATION NODES & LABELS ---
      for (const city of TTR_CITIES) {
        const isTicketCity =
          activeTicket !== null &&
          (activeTicket.from === city.id || activeTicket.to === city.id);
        drawTtrCityNode2D(ctx, city, mapRect, {
          highlighted: isTicketCity,
          completed: ticketCompleted,
          compact: isCompact,
          pulse,
        });
      }

      // Route Hover Tooltip (crisp & readable!)
      if (hoveredRouteEntry) {
        const r = hoveredRouteEntry.route;
        const mid =
          hoveredRouteEntry.segments[
            Math.floor(hoveredRouteEntry.segments.length / 2)
          ];
        const pts = TTR_ROUTE_POINTS[r.length] ?? r.length;
        drawMapTooltip(
          ctx,
          mid.cx,
          mid.cy - 20,
          `${getCityName(r.from)} – ${getCityName(r.to)} (${r.length} ${TTR_COLOR_LABEL_VI[r.color]} • +${pts}đ) — Nhấn để chiếm!`,
          "#FACC15",
          mapRect,
          sans
        );
      } else if (hoveredBlockedOrInfo) {
        const { route: r, ownerName, seg } = hoveredBlockedOrInfo;
        const pts = TTR_ROUTE_POINTS[r.length] ?? r.length;
        const text = ownerName
          ? `${getCityName(r.from)} – ${getCityName(r.to)} • Chủ sở hữu: ${ownerName}`
          : `${getCityName(r.from)} – ${getCityName(r.to)} (${r.length} ${TTR_COLOR_LABEL_VI[r.color]} • +${pts}đ)`;
        drawMapTooltip(ctx, seg.cx, seg.cy - 18, text, "#CBD5E1", mapVp, sans);
      }

      ctx.restore(); // End clipped map viewport

      // Draw crisp `1×` Reset Zoom button on map corner whenever zoomed in
      if (cam.zoom > 1.04) {
        ctx.save();
        drawRoundedRect(ctx, mapVp.x + 8, mapVp.y + 8, 54, 24, 8);
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fill();
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = `900 10.5px ${sans}`;
        ctx.fillStyle = "#FEF3C7";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`🔍 ${cam.zoom.toFixed(1)}×`, mapVp.x + 35, mapVp.y + 20.5);
        ctx.restore();
      }

      // --- 7. MARKET CARDS (5 FACE-UP + BLIND DECK + TICKET DECK) ---
      let deckPos = { x: w - 80, y: contentTop + 80 };
      const faceUpPositions: Array<{ x: number; y: number }> = [];
      let marketCardW = 86;
      let marketCardH = 54;

      if (!isCompact) {
        // Desktop right rail
        const railX = w - desktopRailW - 8;
        const railY = contentTop;
        const railH = h - contentTop - handDockH - 12;
        const res = drawDesktopMarketRail(
          ctx,
          railX,
          railY,
          desktopRailW,
          railH,
          view,
          isMyPlayTurn,
          hover,
          hitBoxes,
          sans
        );
        deckPos = res.deckPos;
        faceUpPositions.push(...res.faceUpPositions);
        marketCardW = res.cardW;
        marketCardH = res.cardH;
      } else {
        // Mobile compact horizontal market strip above hand dock
        const stripY = h - handDockH - mobileMarketH - 8;
        const res = drawMobileMarketStrip(
          ctx,
          8,
          stripY,
          w - 16,
          mobileMarketH,
          view,
          isMyPlayTurn,
          hover,
          hitBoxes,
          sans
        );
        deckPos = res.deckPos;
        faceUpPositions.push(...res.faceUpPositions);
        marketCardW = res.cardW;
        marketCardH = res.cardH;
      }

      // --- 8. BOTTOM HAND DOCK (GROUPED TRAIN CAR CARDS) ---
      const dockY = h - handDockH - 4;
      drawPlayerHandDock(ctx, 8, dockY, w - 16, handDockH, view, isCompact, sans);
      if (mySeat) {
        seatAnchorMap.set(mySeat.seatNo, { x: w * 0.45, y: dockY + handDockH / 2 });
      }

      // --- 9. STEP & RENDER FX ---
      const anchors: TtrFxAnchors = {
        deckPos,
        faceUpSlotPos: (idx) => faceUpPositions[idx] ?? deckPos,
        seatPos: (seatNo) =>
          seatAnchorMap.get(seatNo) ?? { x: w / 2, y: playersBarY + 20 },
        routeSegments: (routeId) => routeSegmentsMap.get(routeId) ?? [],
        cardW: marketCardW,
        cardH: marketCardH,
      };
      const fx = fxRef.current!;
      fx.step(nowMs, anchors, props.soundEnabled);
      fx.render(ctx, nowMs);

      const busyNow = fx.isQueueBusy(nowMs);
      if (busyNow !== lastBusyRef.current) {
        lastBusyRef.current = busyNow;
        props.onAnimQueueBusyChange?.(busyNow);
      }

      hitBoxesRef.current = hitBoxes;
      routeHitsRef.current = routeHits;

      let pointer = Boolean(hoveredRouteEntry);
      if (!pointer && hover) {
        for (const b of hitBoxes) {
          if (
            hover.x >= b.x &&
            hover.x <= b.x + b.w &&
            hover.y >= b.y &&
            hover.y <= b.y + b.h
          ) {
            pointer = true;
            break;
          }
        }
      }
      canvas.style.cursor = pointer ? "pointer" : "default";

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handleMove);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerUp);
      canvas.removeEventListener("pointerleave", handleLeave);
      canvas.removeEventListener("wheel", handleWheel);
      canvas.removeEventListener("click", handleClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full touch-none select-none"
      aria-label="Bàn đồ Ticket to Ride 2D"
    />
  );
}

function drawLobbyRailwayShowcase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  startingTrains: 45 | 30,
  seatCount: number,
  sans: string
) {
  const topZoneH = Math.max(195, h * 0.42);
  const mapScale = Math.min((w - 32) / TTR_MAP_W, (topZoneH - 28) / TTR_MAP_H);
  const mw = Math.floor(TTR_MAP_W * mapScale);
  const mh = Math.floor(TTR_MAP_H * mapScale);
  const mx = Math.floor((w - mw) / 2);
  const my = Math.max(12, Math.floor((topZoneH - mh) / 2));

  ctx.save();
  ctx.globalAlpha = 0.92;
  drawTtrMapBackdrop2D(ctx, mx, my, mw, mh);

  // Draw glowing sample routes pulsing across the showcase map
  const sampleRoutes = TTR_ROUTES.slice(0, 26);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.004);
  for (let i = 0; i < sampleRoutes.length; i++) {
    const r = sampleRoutes[i];
    const c1 = TTR_CITY_MAP.get(r.from);
    const c2 = TTR_CITY_MAP.get(r.to);
    if (!c1 || !c2) continue;
    const segs = computeRouteSegments(c1, c2, r, { x: mx, y: my, w: mw, h: mh });
    drawTtrRoute2D(ctx, segs, r.color, {
      claimable: i % 5 === Math.floor(nowMs / 900) % 5,
      pulse,
    });
  }
  ctx.restore();

  // Ornate brass title ribbon centered in upper showcase
  const cx = w / 2;
  const title = "TICKET TO RIDE • CHUYẾN TÀU HUYỀN THOẠI";
  ctx.save();
  ctx.font = `900 ${Math.min(22, Math.max(14, Math.round(w * 0.028)))}px ${sans}`;
  const tw = ctx.measureText(title).width;
  const bw = Math.min(w - 24, tw + 34);
  const bh = 38;
  const by = my + mh / 2 - 22;
  drawRoundedRect(ctx, cx - bw / 2, by, bw, bh, 19);
  ctx.fillStyle = "rgba(30, 20, 14, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = "#FEF3C7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, cx, by + bh / 2 + 1);

  const sub = `${Math.max(2, seatCount)} người chơi • ${startingTrains} toa tàu/người • 36 thành phố Bắc Mỹ`;
  ctx.font = `700 11.5px ${sans}`;
  const sw = Math.min(w - 24, ctx.measureText(sub).width + 26);
  drawRoundedRect(ctx, cx - sw / 2, by + bh + 8, sw, 24, 12);
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(250, 204, 21, 0.5)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#FDE68A";
  ctx.fillText(sub, cx, by + bh + 20.5);
  ctx.restore();
}

function drawTopStatusBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: TtrPlayerView,
  viewerSeatNo: number | null,
  fx: TtrFxEngine,
  nowMs: number,
  sans: string
) {
  ctx.save();
  ctx.fillStyle = "rgba(18, 12, 9, 0.92)";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#D97706";
  ctx.fillRect(0, h - 1.5, w, 1.5);

  const isCompact = w < 640;
  const activeSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
  const banner = fx.getActiveBanner(nowMs);

  // Left: Turn & Deck count
  ctx.font = `800 ${isCompact ? 10.5 : 11.5}px ${sans}`;
  ctx.fillStyle = "#FDE68A";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(
    isCompact
      ? `L${view.turnNo} • Bài ${view.trainDeckCount}`
      : `LƯỢT ${view.turnNo} • Chồng bài: ${view.trainDeckCount} • Vé đích: ${view.ticketDeckCount}`,
    12,
    h / 2
  );

  // Center prompt or animation banner
  let text = "";
  let border = "#F59E0B";
  if (banner) {
    text = banner.text;
    border = banner.accent;
  } else if (view.phase === "match_over") {
    text = view.winReasonVi ?? "KẾT THÚC VÁN ĐẤU!";
    border = "#FACC15";
  } else if (view.phase === "initial_tickets") {
    text = "Chọn giữ ít nhất 2 trong 3 Vé Đích khởi đầu";
    border = "#38BDF8";
  } else if (view.phase === "choosing_tickets") {
    text =
      view.activeSeatNo === viewerSeatNo
        ? "Hãy chọn giữ ít nhất 1 Vé Đích vừa rút!"
        : `${activeSeat?.displayName ?? "Đối thủ"} đang chọn Vé Đích…`;
    border = "#FACC15";
  } else if (view.activeSeatNo === viewerSeatNo) {
    text =
      view.turnDrawsTaken === 1
        ? "CÒN 1 LƯỢT RÚT THẺ — Chọn thêm 1 thẻ màu hoặc Rút úp"
        : "LƯỢT CỦA BẠN — Rút 2 thẻ, Chiếm tuyến sáng vàng, hoặc Rút Vé Đích";
    border = "#34D399";
  } else {
    text = `Đang chờ lượt của ${activeSeat?.displayName ?? "Đối thủ"}…`;
    border = "#64748B";
  }

  const maxW = isCompact ? w * 0.56 : w * 0.5;
  ctx.font = `700 ${isCompact ? 10.5 : 12}px ${sans}`;
  const clipped = truncateText(ctx, text, maxW - 20);
  const pw = Math.min(maxW, ctx.measureText(clipped).width + 22);
  const ph = h - 8;
  drawRoundedRect(ctx, (w - pw) / 2, (h - ph) / 2, pw, ph, ph / 2);
  ctx.fillStyle = "rgba(30, 41, 59, 0.92)";
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = "#FEF9C3";
  ctx.textAlign = "center";
  ctx.fillText(clipped, w / 2, h / 2 + 0.5);

  // Right: Final round badge if active
  if (view.finalRoundRemainingTurns !== null && view.phase !== "match_over") {
    ctx.font = `900 ${isCompact ? 10 : 11}px ${sans}`;
    ctx.fillStyle = "#FDA4AF";
    ctx.textAlign = "right";
    ctx.fillText(
      `VÒNG CUỐI (${view.finalRoundRemainingTurns})`,
      w - 10,
      h / 2
    );
  }

  ctx.restore();
}

function drawPlayersRibbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  view: TtrPlayerView,
  viewerSeatNo: number | null,
  seatAnchorMap: Map<number, { x: number; y: number }>,
  sans: string
) {
  const count = view.seats.length;
  const gap = w < 640 ? 4 : 8;
  const cardW = Math.min(230, Math.floor((w - gap * (count - 1)) / count));
  const totalW = cardW * count + gap * (count - 1);
  const startX = x + Math.floor((w - totalW) / 2);

  view.seats.forEach((s, idx) => {
    const cx = startX + idx * (cardW + gap);
    seatAnchorMap.set(s.seatNo, { x: cx + cardW / 2, y: y + h / 2 });

    const isActive =
      view.phase !== "match_over" && view.activeSeatNo === s.seatNo;
    const isMe = s.seatNo === viewerSeatNo;
    const colorHex = TTR_PLAYER_COLOR_HEX[s.playerColor];

    ctx.save();
    drawRoundedRect(ctx, cx, y, cardW, h, 9);
    ctx.fillStyle = isActive
      ? "rgba(46, 33, 22, 0.96)"
      : "rgba(24, 18, 15, 0.88)";
    ctx.fill();
    ctx.strokeStyle = isActive ? "#FACC15" : "rgba(217, 165, 62, 0.35)";
    ctx.lineWidth = isActive ? 2.2 : 1.2;
    ctx.stroke();

    // Subtle player color edge strip
    drawRoundedRect(ctx, cx + 2, y + 6, 3.5, h - 12, 2);
    ctx.fillStyle = colorHex;
    ctx.fill();

    // Player 3D plastic train car miniature icon on left
    const iconSize = Math.min(28, h - 8);
    drawTtrPlayerTrainIcon2D(
      ctx,
      s.playerColor,
      cx + 8,
      y + Math.floor((h - iconSize) / 2),
      iconSize
    );
    const textLeft = cx + 12 + iconSize;

    // Name + Score
    ctx.font = `800 ${cardW < 120 ? 10 : 11.5}px ${sans}`;
    ctx.fillStyle = isActive ? "#FEF08A" : "#F8FAFC";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(
      truncateText(
        ctx,
        `${s.displayName}${isMe ? " (Bạn)" : ""}`,
        Math.max(36, cardW - iconSize - 56)
      ),
      textLeft,
      y + 5
    );

    ctx.font = `900 ${cardW < 120 ? 10.5 : 12}px ${sans}`;
    ctx.fillStyle = "#FACC15";
    ctx.textAlign = "right";
    ctx.fillText(`${s.score}đ`, cx + cardW - 8, y + 5);

    // Bottom stats: Trains left, Hand count, Tickets count
    ctx.font = `700 ${cardW < 120 ? 9 : 10}px ${sans}`;
    ctx.fillStyle = s.trainsLeft <= 2 ? "#FDA4AF" : "#CBD5E1";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    const statsText =
      cardW < 130
        ? `×${s.trainsLeft}  🃏${s.handCount}`
        : `×${s.trainsLeft} toa  •  🃏 ${s.handCount}  •  🎫 ${s.ticketCount}`;
    ctx.fillText(statsText, textLeft, y + h - 4);
    ctx.restore();
  });
}

function drawDesktopMarketRail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  view: TtrPlayerView,
  canInteract: boolean,
  hover: { x: number; y: number } | null,
  hitBoxes: HitBox[],
  sans: string
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = "rgba(26, 19, 14, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(217, 165, 62, 0.48)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const pad = 8;
  const innerW = w - pad * 2;
  const ticketBtnH = Math.min(62, Math.max(46, Math.round(innerW * 0.64)));
  const deckH = Math.min(62, Math.max(44, Math.floor((h - ticketBtnH - 56) / 6)));
  const gap = 7;

  // 1. Draw Destination Tickets Stack (vintage sepia perforated ticket sprite)
  const tY = y + pad;
  const canDrawTickets =
    canInteract && view.turnDrawsTaken === 0 && view.ticketDeckCount > 0;
  const tHov =
    canDrawTickets &&
    hover !== null &&
    hover.x >= x + pad &&
    hover.x <= x + pad + innerW &&
    hover.y >= tY &&
    hover.y <= tY + ticketBtnH;

  drawTtrTicketDeck2D(ctx, x + pad, tY, innerW, ticketBtnH, {
    count: view.ticketDeckCount,
    hovered: tHov,
    disabled: !canDrawTickets,
  });

  if (canDrawTickets) {
    hitBoxes.push({
      kind: "ticket_deck",
      x: x + pad,
      y: tY,
      w: innerW,
      h: ticketBtnH,
    });
  }

  // 2. Blind Train Car Deck
  const dY = tY + ticketBtnH + gap;
  const canDrawDeck =
    canInteract && (view.trainDeckCount > 0 || view.trainDiscardCount > 0);
  const dHov =
    canDrawDeck &&
    hover !== null &&
    hover.x >= x + pad &&
    hover.x <= x + pad + innerW &&
    hover.y >= dY &&
    hover.y <= dY + deckH;
  drawTtrTrainCard2D(ctx, "back", x + pad, dY, innerW, deckH, {
    hovered: dHov,
    disabled: !canDrawDeck,
    badgeCount: view.trainDeckCount,
  });
  if (canDrawDeck) {
    hitBoxes.push({ kind: "deck", x: x + pad, y: dY, w: innerW, h: deckH });
  }

  // 3. Five Face-Up Train Cards
  const listTop = dY + deckH + gap + 6;
  const availCardH = h - (listTop - y) - pad;
  const cardH = Math.max(38, Math.min(68, Math.floor((availCardH - gap * 4) / 5)));
  const faceUpPositions: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < 5; i++) {
    const cy = listTop + i * (cardH + gap);
    const card = view.faceUpCards[i];
    faceUpPositions.push({ x: x + w / 2, y: cy + cardH / 2 });

    if (!card) {
      drawRoundedRect(ctx, x + pad, cy, innerW, cardH, 8);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.stroke();
      continue;
    }

    const canTake =
      canInteract && !(card === "wild" && view.turnDrawsTaken > 0);
    const hov =
      canTake &&
      hover !== null &&
      hover.x >= x + pad &&
      hover.x <= x + pad + innerW &&
      hover.y >= cy &&
      hover.y <= cy + cardH;

    drawTtrTrainCard2D(ctx, card, x + pad, cy, innerW, cardH, {
      hovered: hov,
      disabled: !canTake && canInteract,
    });
    if (canTake) {
      hitBoxes.push({
        kind: "face_up",
        x: x + pad,
        y: cy,
        w: innerW,
        h: cardH,
        slotIdx: i,
      });
    }
  }

  ctx.restore();
  return {
    deckPos: { x: x + w / 2, y: dY + deckH / 2 },
    faceUpPositions,
    cardW: innerW,
    cardH,
  };
}

function drawMobileMarketStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  view: TtrPlayerView,
  canInteract: boolean,
  hover: { x: number; y: number } | null,
  hitBoxes: HitBox[],
  sans: string
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = "rgba(26, 19, 14, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(217, 165, 62, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const pad = 5;
  const gap = 4;
  // 7 equal slots across: [Vé Đích] [Rút Úp] [5 Face-Up]
  const slotW = Math.floor((w - pad * 2 - gap * 6) / 7);
  const slotH = h - pad * 2;
  const sy = y + pad;

  // Slot 0: Ticket Deck (vintage sepia ticket stack)
  const canDrawTickets =
    canInteract && view.turnDrawsTaken === 0 && view.ticketDeckCount > 0;
  const tHov =
    canDrawTickets &&
    hover !== null &&
    hover.x >= x + pad &&
    hover.x <= x + pad + slotW &&
    hover.y >= sy &&
    hover.y <= sy + slotH;
  drawTtrTicketDeck2D(ctx, x + pad, sy, slotW, slotH, {
    count: view.ticketDeckCount,
    hovered: tHov,
    disabled: !canDrawTickets,
  });
  if (canDrawTickets) {
    hitBoxes.push({ kind: "ticket_deck", x: x + pad, y: sy, w: slotW, h: slotH });
  }

  // Slot 1: Blind Deck
  const dx = x + pad + slotW + gap;
  const canDrawDeck =
    canInteract && (view.trainDeckCount > 0 || view.trainDiscardCount > 0);
  drawTtrTrainCard2D(ctx, "back", dx, sy, slotW, slotH, {
    disabled: !canDrawDeck,
    badgeCount: view.trainDeckCount,
  });
  if (canDrawDeck) {
    hitBoxes.push({ kind: "deck", x: dx, y: sy, w: slotW, h: slotH });
  }

  // Slots 2..6: 5 Face-Up Cards
  const faceUpPositions: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 5; i++) {
    const fx = x + pad + (i + 2) * (slotW + gap);
    faceUpPositions.push({ x: fx + slotW / 2, y: sy + slotH / 2 });
    const card = view.faceUpCards[i];
    if (!card) continue;
    const canTake =
      canInteract && !(card === "wild" && view.turnDrawsTaken > 0);
    const hov =
      canTake &&
      hover !== null &&
      hover.x >= fx &&
      hover.x <= fx + slotW &&
      hover.y >= sy &&
      hover.y <= sy + slotH;
    drawTtrTrainCard2D(ctx, card, fx, sy, slotW, slotH, {
      hovered: hov,
      disabled: !canTake && canInteract,
    });
    if (canTake) {
      hitBoxes.push({
        kind: "face_up",
        x: fx,
        y: sy,
        w: slotW,
        h: slotH,
        slotIdx: i,
      });
    }
  }

  ctx.restore();
  return {
    deckPos: { x: dx + slotW / 2, y: sy + slotH / 2 },
    faceUpPositions,
    cardW: slotW,
    cardH: slotH,
  };
}

function drawPlayerHandDock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  view: TtrPlayerView,
  isCompact: boolean,
  sans: string
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = "rgba(22, 15, 11, 0.94)";
  ctx.fill();
  ctx.strokeStyle = "rgba(217, 165, 62, 0.5)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const counts = new Map<TtrCardColor, number>();
  for (const c of view.myHand) {
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }

  // Reserve space on right for the interactive React Ticket Drawer toggle button
  const rightReserve = isCompact ? 96 : 210;
  const handAreaW = Math.max(180, w - rightReserve - 16);

  if (isCompact) {
    // Clean 2-row grid (5 cards top row, 4 cards bottom row) so every card is large & crystal-clear on phones!
    const gapX = 5;
    const gapY = 5;
    const cardW = Math.min(54, Math.floor((handAreaW - gapX * 4) / 5));
    const cardH = Math.min(34, Math.floor((h - 14 - gapY) / 2));
    const startY = y + Math.floor((h - (cardH * 2 + gapY)) / 2);

    TTR_CARD_COLORS.forEach((col, idx) => {
      const row = idx < 5 ? 0 : 1;
      const colIdx = idx < 5 ? idx : idx - 5;
      const cx = x + 10 + colIdx * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const cnt = counts.get(col) ?? 0;
      drawTtrTrainCard2D(ctx, col, cx, cy, cardW, cardH, {
        disabled: cnt === 0,
        badgeCount: cnt,
      });
    });
  } else {
    const gap = 7;
    const cardW = Math.min(74, Math.floor((handAreaW - gap * 8) / 9));
    const cardH = Math.min(h - 14, Math.round(cardW * 0.72));
    const cy = y + Math.floor((h - cardH) / 2);

    TTR_CARD_COLORS.forEach((col, idx) => {
      const cx = x + 10 + idx * (cardW + gap);
      const cnt = counts.get(col) ?? 0;
      drawTtrTrainCard2D(ctx, col, cx, cy, cardW, cardH, {
        disabled: cnt === 0,
        badgeCount: cnt,
      });
    });
  }

  if (view.myHand.length === 0) {
    ctx.font = `700 11px ${sans}`;
    ctx.fillStyle = "#94A3B8";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Chưa có thẻ toa tàu trên tay", x + 16, y + h / 2);
  }

  ctx.restore();
}

function drawMapTooltip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  borderColor: string,
  bounds: { x: number; y: number; w: number; h: number },
  sans: string
) {
  ctx.save();
  ctx.font = `800 11px ${sans}`;
  const tw = ctx.measureText(text).width;
  const pw = tw + 18;
  const ph = 24;
  const px = Math.max(
    bounds.x + 6,
    Math.min(bounds.x + bounds.w - pw - 6, x - pw / 2)
  );
  const py = Math.max(bounds.y + 6, y - ph);

  drawRoundedRect(ctx, px, py, pw, ph, 8);
  ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = "#FEF9C3";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, px + pw / 2, py + ph / 2 + 0.5);
  ctx.restore();
}
