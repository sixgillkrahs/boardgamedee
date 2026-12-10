"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  ParticleSystem,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawAirportWindowSlice,
  drawAltitudeWindowSlice,
  drawArcPointerMarker,
  drawAxisHorizonDial,
  drawCelShadedCopilotScreen,
  drawCelShadedPilotScreen,
  drawCockpitBackground,
  drawCockpitSwitchOverlay,
  drawCoffeeToken,
  drawCompactHorizontalApproachBar,
  drawFuelModuleStrip,
  drawFullAirportStrip,
  drawFullAltitudeStrip,
  drawInternModuleBar,
  drawRerollToken,
  drawSkyTeamDie,
  drawWindModuleWidget,
  getSkyTeamBoardImage,
} from "@/canvas/sky-team-art";
import { playSkyTeamSfx } from "@/canvas/sky-team-fx";
import {
  canPlaceDieOnSlot,
  findBestCoffeeDeltaForSlot,
  SKY_TEAM_AIRPORTS,
  type SkyTeamAirportId,
  type SkyTeamCommand,
  type SkyTeamPlayerView,
  type SkyTeamSlotId,
} from "@/cartridges/sky-team";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

export interface SkyTeamTourRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SkyTeamTourAnchors {
  lobbyRoles?: SkyTeamTourRect;
  approachTrack?: SkyTeamTourRect;
  altitudeTrack?: SkyTeamTourRect;
  cockpitBoard?: SkyTeamTourRect;
  axisAndEngine?: SkyTeamTourRect;
  radioSlots?: SkyTeamTourRect;
  switchesZone?: SkyTeamTourRect;
  coffeeZone?: SkyTeamTourRect;
  myDiceTray?: SkyTeamTourRect;
}

export interface SkyTeamCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  lobbyAirportId: SkyTeamAirportId;
  lobbySwapRoles: boolean;
  isHost?: boolean;
  viewerSeatNo: number | null;
  playerView: SkyTeamPlayerView | null;
  selectedDieIndex: number | null;
  coffeeDelta?: number;
  rerollMode: boolean;
  rerollSelectedIndices: number[];
  soundEnabled?: boolean;
  isExpanded?: boolean;
  busy?: boolean;
  tourAnchorsRef?: React.MutableRefObject<SkyTeamTourAnchors>;
  onSelectDie: (dieIndex: number | null) => void;
  onChangeCoffeeDelta?: (delta: number) => void;
  onToggleRerollDie: (dieIndex: number) => void;
  onStartRerollMode?: () => void;
  onCancelRerollMode?: () => void;
  onConfirmReroll?: () => void;
  onRematch?: () => void;
  onSwapRoles?: () => void;
  onDispatchCommand: (cmd: SkyTeamCommand) => void;
}

export function SkyTeamCanvas({
  mode,
  lobbySeats,
  lobbyAirportId,
  lobbySwapRoles,
  isHost = false,
  viewerSeatNo,
  playerView,
  selectedDieIndex,
  coffeeDelta = 0,
  rerollMode,
  rerollSelectedIndices,
  soundEnabled = true,
  isExpanded = false,
  busy = false,
  tourAnchorsRef,
  onSelectDie,
  onChangeCoffeeDelta,
  onToggleRerollDie,
  onStartRerollMode,
  onCancelRerollMode,
  onConfirmReroll,
  onRematch,
  onSwapRoles,
  onDispatchCommand,
}: SkyTeamCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleSystem>(new ParticleSystem());
  const smoothAxisRef = useRef<number>(0);
  const smoothPosRef = useRef<number>(0);
  const smoothAltRef = useRef<number>(6);
  const smoothBlueRef = useRef<number>(4);
  const smoothOrangeRef = useRef<number>(8);
  const smoothBrakeRef = useRef<number>(0);
  const smoothWindRef = useRef<number>(0);
  const smoothFuelRef = useRef<number>(20);
  const smoothSwitchesRef = useRef<Record<string, number>>({});
  const slotPopMsRef = useRef<Partial<Record<SkyTeamSlotId, number>>>({});
  const prevPlacementsRef = useRef<Partial<Record<SkyTeamSlotId, boolean>>>({});
  const floatingFxRef = useRef<
    Array<{
      text: string;
      color: string;
      startMs: number;
      durMs: number;
      nx: number;
      ny: number;
    }>
  >([]);
  const shakeStartMsRef = useRef<number>(0);
  const lastActionSeqRef = useRef<number>(0);
  const lastRolledRoundRef = useRef<number>(0);
  const prevAxisAbsRef = useRef<number>(0);
  const rollStartMsRef = useRef<number>(0);
  const rollSeedRef = useRef<number>(1);
  const rollingTargetRef = useRef<"all" | "pilot" | "copilot" | null>(null);

  const propsRef = useRef({
    mode,
    lobbySeats,
    lobbyAirportId,
    lobbySwapRoles,
    isHost,
    viewerSeatNo,
    playerView,
    selectedDieIndex,
    coffeeDelta,
    rerollMode,
    rerollSelectedIndices,
    soundEnabled,
    isExpanded,
    busy,
    tourAnchorsRef,
    onSelectDie,
    onChangeCoffeeDelta,
    onToggleRerollDie,
    onStartRerollMode,
    onCancelRerollMode,
    onConfirmReroll,
    onRematch,
    onSwapRoles,
    onDispatchCommand,
  });

  useEffect(() => {
    propsRef.current = {
      mode,
      lobbySeats,
      lobbyAirportId,
      lobbySwapRoles,
      isHost,
      viewerSeatNo,
      playerView,
      selectedDieIndex,
      coffeeDelta,
      rerollMode,
      rerollSelectedIndices,
      soundEnabled,
      isExpanded,
      busy,
      tourAnchorsRef,
      onSelectDie,
      onChangeCoffeeDelta,
      onToggleRerollDie,
      onStartRerollMode,
      onCancelRerollMode,
      onConfirmReroll,
      onRematch,
      onSwapRoles,
      onDispatchCommand,
    };
  });

  // Trigger SFX, pop-ins, floating callouts, screen shake & particles on state updates
  useEffect(() => {
    if (!playerView) return;
    if (playerView.actionSeq === lastActionSeqRef.current) return;
    if (playerView.actionSeq < lastActionSeqRef.current) {
      lastRolledRoundRef.current = 0;
      prevAxisAbsRef.current = 0;
    }
    lastActionSeqRef.current = playerView.actionSeq;

    const nowMs = performance.now();
    const pushFloat = (text: string, color: string, nx = 0.5, ny = 0.42) => {
      floatingFxRef.current.push({
        text,
        color,
        startMs: nowMs,
        durMs: 1350,
        nx,
        ny,
      });
      if (floatingFxRef.current.length > 8) {
        floatingFxRef.current.shift();
      }
    };

    // Detect newly placed dice for elastic pop-in animation
    const prevMap = prevPlacementsRef.current;
    const nextMap: Partial<Record<SkyTeamSlotId, boolean>> = {};
    (Object.keys(playerView.roundPlacements) as SkyTeamSlotId[]).forEach(
      (sid) => {
        if (playerView.roundPlacements[sid]) {
          nextMap[sid] = true;
          if (!prevMap[sid]) {
            slotPopMsRef.current[sid] = nowMs;
          }
        }
      }
    );
    prevPlacementsRef.current = nextMap;

    const msg = playerView.lastActionSummaryVi;
    const canvasEl = canvasRef.current;
    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
    const burstCx = canvasEl && canvasEl.width > 0 ? canvasEl.width / (2 * dpr) : 400;
    const burstCy = canvasEl && canvasEl.height > 0 ? canvasEl.height / (2 * dpr) : 260;

    const justEnteredPlacement =
      playerView.step === "PlacementStep" &&
      playerView.roundNumber !== lastRolledRoundRef.current;

    if (playerView.step === "MatchOver") {
      const spawnBurst = (color: string, count: number, speed: number) => {
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.15;
          const mag = speed * (0.45 + ((i * 17) % 10) * 0.06);
          particlesRef.current.spawn({
            x: burstCx,
            y: burstCy,
            vx: Math.cos(angle) * mag,
            vy: Math.sin(angle) * mag,
            radius: 3 + (i % 3),
            color,
            life: 0.9,
            maxLife: 0.9,
          });
        }
      };
      if (playerView.outcome === "victory") {
        playSkyTeamSfx("victory", soundEnabled);
        spawnBurst("#4ade80", 30, 160);
        spawnBurst("#38bdf8", 22, 140);
        pushFloat("HẠ CÁNH AN TOÀN!", "#4ade80", 0.5, 0.35);
      } else {
        playSkyTeamSfx("crash", soundEnabled);
        shakeStartMsRef.current = nowMs;
        spawnBurst("#ef4444", 32, 170);
        pushFloat("SỰ CỐ HẠ CÁNH!", "#f87171", 0.5, 0.35);
      }
    } else if (msg.includes("Đã tung xúc xắc") || justEnteredPlacement) {
      lastRolledRoundRef.current = playerView.roundNumber;
      playSkyTeamSfx("dice_roll", soundEnabled);
      rollStartMsRef.current = nowMs;
      rollSeedRef.current =
        (rollSeedRef.current * 1664525 + playerView.actionSeq + 1013904223) >>>
        0;
      rollingTargetRef.current = "all";
      pushFloat(`VÒNG ${playerView.roundNumber} • TUNG XÚC XẮC!`, "#fde047", 0.5, 0.36);
    } else if (msg.includes("dùng 1 token Tung Lại")) {
      playSkyTeamSfx("dice_roll", soundEnabled);
      rollStartMsRef.current = nowMs;
      rollSeedRef.current =
        (rollSeedRef.current * 1664525 + playerView.actionSeq + 1013904223) >>>
        0;
      const activeObj = playerView.seats.find(
        (s) => s.seatNo === playerView.activeSeatNo
      );
      rollingTargetRef.current = activeObj?.role ?? "all";
      pushFloat("TUNG LẠI XÚC XẮC!", "#38bdf8", 0.5, 0.4);
    } else if (msg.includes("Hạ độ cao xuống")) {
      playSkyTeamSfx("engine_hum", soundEnabled);
      pushFloat(
        playerView.altitude === 0
          ? "0 FT — VÒNG HẠ CÁNH!"
          : `HẠ ĐỘ CAO → ${playerView.altitude * 1000} FT`,
        playerView.altitude === 0 ? "#4ade80" : "#fde047",
        0.5,
        0.32
      );
    } else if (msg.includes("dọn 1 máy bay")) {
      playSkyTeamSfx("radio_beep", soundEnabled);
      pushFloat("DỌN -1 MÁY BAY!", "#7dd3fc", 0.42, 0.22);
    } else if (msg.includes("+1 ☕") || msg.includes("kho Cà Phê đã đầy")) {
      playSkyTeamSfx("coffee_sip", soundEnabled);
      pushFloat("+1 CÀ PHÊ!", "#fbbf24", 0.5, 0.78);
    } else if (msg.includes("ngưỡng tốc độ Xanh")) {
      playSkyTeamSfx("switch_flip", soundEnabled);
      pushFloat(`✓ CÀNG HẠ CÁNH • XANH → ${playerView.blueMarker}`, "#4ade80", 0.36, 0.48);
    } else if (msg.includes("ngưỡng tốc độ Cam")) {
      playSkyTeamSfx("switch_flip", soundEnabled);
      pushFloat(`✓ CÁNH TÀ • CAM → ${playerView.orangeMarker}`, "#fb923c", 0.64, 0.48);
    } else if (msg.includes("lực Phanh")) {
      playSkyTeamSfx("switch_flip", soundEnabled);
      pushFloat(`✓ PHANH → ${playerView.brakeLevel}`, "#f87171", 0.5, 0.68);
    } else if (msg.includes("Thực Tập Sinh")) {
      playSkyTeamSfx("switch_flip", soundEnabled);
      pushFloat("HUẤN LUYỆN THỰC TẬP SINH ✓", "#86efac", 0.5, 0.85);
    } else if (msg.includes("Động cơ tổng") || msg.includes("Động cơ hạ cánh tổng")) {
      playSkyTeamSfx("engine_hum", soundEnabled);
      pushFloat("ĐỘNG CƠ KÍCH HOẠT!", "#fde047", 0.5, 0.52);
    } else if (msg.includes("đã sẵn sàng")) {
      playSkyTeamSfx("switch_flip", soundEnabled);
    } else {
      playSkyTeamSfx("place_die", soundEnabled);
    }

    // Subtle cockpit tremor & warning beep ONLY when tilt freshly hits dangerous ±2
    const nextAxisAbs = Math.abs(playerView.axis);
    if (
      nextAxisAbs >= 2 &&
      prevAxisAbsRef.current < 2 &&
      playerView.step !== "MatchOver"
    ) {
      shakeStartMsRef.current = nowMs;
      playSkyTeamSfx("warning", soundEnabled);
    }
    prevAxisAbsRef.current = nextAxisAbs;
  }, [playerView, soundEnabled]);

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
      const w = Math.max(220, Math.floor(rect.width));
      const h = Math.max(180, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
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
      const localAnchors: SkyTeamTourAnchors = {};

      if (p.mode === "lobby" || !p.playerView) {
        drawLobbyScene(
          ctx,
          w,
          h,
          now,
          p.lobbySeats,
          p.lobbyAirportId,
          p.lobbySwapRoles,
          p.viewerSeatNo,
          p.isHost,
          hoveredIdRef.current,
          regions,
          localAnchors
        );
      } else {
        const view = p.playerView;
        const k = Math.min(1, dt * 8.5);
        smoothAxisRef.current += (view.axis - smoothAxisRef.current) * k;
        smoothPosRef.current += (view.approachPos - smoothPosRef.current) * k;
        smoothAltRef.current += (view.altitude - smoothAltRef.current) * k;
        smoothBlueRef.current += (view.blueMarker - smoothBlueRef.current) * k;
        smoothOrangeRef.current += (view.orangeMarker - smoothOrangeRef.current) * k;
        smoothBrakeRef.current += (view.brakeLevel - smoothBrakeRef.current) * k;
        smoothFuelRef.current += (view.fuelLevel - smoothFuelRef.current) * k;

        // Shortest-path angular interpolation for 20-step Wind ring
        let windDiff = view.windIndex - smoothWindRef.current;
        if (windDiff > 10) windDiff -= 20;
        if (windDiff < -10) windDiff += 20;
        smoothWindRef.current =
          (((smoothWindRef.current + windDiff * k) % 20) + 20) % 20;

        // Smooth 0..1 interpolation for all 10 sliding cockpit switches
        const swMap = smoothSwitchesRef.current;
        (Object.keys(view.switches) as (keyof SkyTeamPlayerView["switches"])[]).forEach(
          (key) => {
            const target = view.switches[key] ? 1 : 0;
            const prev = swMap[key] ?? target;
            swMap[key] = prev + (target - prev) * Math.min(1, dt * 11);
          }
        );

        // Optional cockpit tremor / shake on crash or ±2 tilt warning
        const shakeElapsed = now - shakeStartMsRef.current;
        if (shakeElapsed >= 0 && shakeElapsed < 360) {
          const decay = 1 - shakeElapsed / 360;
          const sxShake = Math.sin(shakeElapsed * 0.06) * 5 * decay;
          const syShake = Math.cos(shakeElapsed * 0.08) * 3.5 * decay;
          ctx.translate(sxShake, syShake);
        }

        drawMatchScene(
          ctx,
          w,
          h,
          now,
          view,
          p.isHost,
          smoothAxisRef.current,
          smoothPosRef.current,
          smoothAltRef.current,
          smoothBlueRef.current,
          smoothOrangeRef.current,
          smoothBrakeRef.current,
          smoothWindRef.current,
          smoothFuelRef.current,
          swMap,
          slotPopMsRef.current,
          rollStartMsRef.current,
          rollSeedRef.current,
          rollingTargetRef.current,
          p.selectedDieIndex,
          p.coffeeDelta,
          p.rerollMode,
          p.rerollSelectedIndices,
          p.isExpanded,
          hoveredIdRef.current,
          regions,
          localAnchors
        );

        // Render rising floating callout FX pills on top
        floatingFxRef.current = floatingFxRef.current.filter((fx) => {
          const age = now - fx.startMs;
          if (age < 0 || age > fx.durMs) return false;
          const t = age / fx.durMs;
          const alpha = t < 0.15 ? t / 0.15 : t > 0.72 ? (1 - t) / 0.28 : 1;
          const riseY = fx.ny * h - t * 44;
          const fxX = fx.nx * w;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.font = "900 12.5px system-ui, sans-serif";
          const tw = ctx.measureText(fx.text).width + 24;
          drawRoundedRect(ctx, fxX - tw / 2, riseY - 14, tw, 28, 14);
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = fx.color;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = fx.color;
          ctx.fillText(fx.text, fxX, riseY);
          ctx.restore();
          return true;
        });
      }

      particlesRef.current.update(dt);
      particlesRef.current.draw(ctx);

      hitRegionsRef.current = regions;
      if (p.tourAnchorsRef) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = rect.width > 0 ? w / rect.width : 1;
        const scaleY = rect.height > 0 ? h / rect.height : 1;
        const mapped: SkyTeamTourAnchors = {};
        (Object.keys(localAnchors) as Array<keyof SkyTeamTourAnchors>).forEach(
          (key) => {
            const r = localAnchors[key];
            if (r) {
              mapped[key] = {
                x: rect.left + r.x / scaleX,
                y: rect.top + r.y / scaleY,
                w: r.w / scaleX,
                h: r.h / scaleY,
              };
            }
          }
        );
        p.tourAnchorsRef.current = mapped;
      }
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    const getLocalPoint = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const dprCur = Math.min(window.devicePixelRatio || 1, 2);
      const scaleX = rect.width > 0 ? canvas.width / dprCur / rect.width : 1;
      const scaleY = rect.height > 0 ? canvas.height / dprCur / rect.height : 1;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = getLocalPoint(e);
      const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
      hoveredIdRef.current = hit ? hit.id : null;
      canvas.style.cursor = hit ? "pointer" : "default";
    };

    const onPointerDown = (e: PointerEvent) => {
      const pt = getLocalPoint(e);
      const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
      if (!hit) return;

      const p = propsRef.current;
      if (hit.id === "lobby_swap_roles") {
        p.onSwapRoles?.();
        return;
      }
      if (hit.id === "btn_ready") {
        if (p.busy) return;
        p.onDispatchCommand({ type: "READY_TO_ROLL" });
        return;
      }
      if (hit.id === "btn_reroll_start") {
        p.onStartRerollMode?.();
        return;
      }
      if (hit.id === "btn_reroll_confirm") {
        if (p.busy) return;
        p.onConfirmReroll?.();
        return;
      }
      if (hit.id === "btn_reroll_cancel") {
        p.onCancelRerollMode?.();
        return;
      }
      if (hit.id === "btn_rematch") {
        p.onRematch?.();
        return;
      }
      if (
        hit.id === "btn_coffee_dec" ||
        hit.id === "btn_coffee_inc" ||
        hit.id === "btn_coffee_reset"
      ) {
        const view = p.playerView;
        if (!view || p.selectedDieIndex === null || p.viewerSeatNo === null) return;
        const mySeat = view.seats.find((s) => s.seatNo === p.viewerSeatNo);
        const rawVal = mySeat?.dice[p.selectedDieIndex];
        if (typeof rawVal !== "number") return;
        if (hit.id === "btn_coffee_reset") {
          p.onChangeCoffeeDelta?.(0);
          return;
        }
        const step = hit.id === "btn_coffee_dec" ? -1 : 1;
        const nextDelta = p.coffeeDelta + step;
        if (
          Math.abs(nextDelta) <= view.coffeeTokens &&
          rawVal + nextDelta >= 1 &&
          rawVal + nextDelta <= 6
        ) {
          p.onChangeCoffeeDelta?.(nextDelta);
        }
        return;
      }

      if (hit.id.startsWith("my_die:")) {
        const idx = Number(hit.id.split(":")[1]);
        if (p.rerollMode) {
          p.onToggleRerollDie(idx);
        } else {
          p.onSelectDie(p.selectedDieIndex === idx ? null : idx);
        }
        return;
      }

      if (hit.id.startsWith("slot:")) {
        if (p.busy) return;
        const slotId = hit.id.slice(5) as SkyTeamSlotId;
        const view = p.playerView;
        if (!view || p.selectedDieIndex === null || p.viewerSeatNo === null) return;
        const mySeat = view.seats.find((s) => s.seatNo === p.viewerSeatNo);
        if (!mySeat) return;
        const rawVal = mySeat.dice[p.selectedDieIndex];
        if (typeof rawVal !== "number") return;

        const delta = resolveCoffeeDeltaForPlacement(
          view,
          mySeat.seatNo,
          p.selectedDieIndex,
          slotId,
          p.coffeeDelta
        );
        if (delta === null) return;

        p.onDispatchCommand({
          type: "PLACE_DIE",
          dieIndex: p.selectedDieIndex,
          slotId,
          coffeeDelta: delta,
        });
        p.onSelectDie(null);
      }
    };

    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl select-none">
      <canvas ref={canvasRef} className="w-full h-full block touch-none" />
    </div>
  );
}

function drawLobbyScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  lobbySeats: LobbySeatItem[],
  airportId: SkyTeamAirportId,
  swapRoles: boolean,
  viewerSeatNo: number | null,
  isHost: boolean,
  hoveredId: string | null,
  regions: HitRegion[],
  anchors: SkyTeamTourAnchors
) {
  drawCockpitBackground(ctx, w, h, 4, now);

  const airport = SKY_TEAM_AIRPORTS[airportId] ?? SKY_TEAM_AIRPORTS.montreal;
  const cx = w / 2;
  const isShort = h < 360;

  // Compact centered 2D cel-shaded Pilot (Left) & Co-pilot (Right) role cards
  const gap = Math.max(10, Math.min(24, w * 0.03));
  const pillH = isShort ? 24 : 30;
  const pillY = isShort ? 8 : 16;
  const swapReserve = isHost ? (isShort ? 38 : 48) : 12;
  const maxCardW = Math.min(310, (w - 32 - gap) / 2);
  const maxCardH = Math.max(96, Math.min(260, h - (pillY + pillH + 14) - swapReserve));
  // Keep natural ~5:4 sprite proportion
  const cardW = Math.max(120, Math.min(maxCardW, maxCardH * 1.24));
  const cardH = Math.max(96, Math.min(maxCardH, cardW / 1.24));

  const totalW = cardW * 2 + gap;
  const leftX = cx - totalW / 2;
  const rightX = leftX + cardW + gap;
  const availTop = pillY + pillH + (isShort ? 8 : 16);
  const topY = Math.max(
    availTop,
    availTop + Math.max(0, (h - availTop - swapReserve - cardH) / 2)
  );

  anchors.lobbyRoles = { x: leftX, y: topY, w: totalW, h: cardH };

  // High-contrast Title Pill above the cards (warm gold text on deep navy pill)
  const headerText = `CHỌN VAI TRÒ PHI HÀNH ĐOÀN • ${airport.code} (${airport.nameVi})`;
  ctx.font = `900 ${isShort ? 10.5 : 12}px system-ui, sans-serif`;
  const textW = ctx.measureText(headerText).width;
  const pillW = Math.min(w - 20, textW + 28);
  const pillX = cx - pillW / 2;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fde047";
  ctx.fillText(headerText, cx, pillY + pillH / 2, pillW - 14);

  const pilotSeat = lobbySeats[swapRoles ? 1 : 0] ?? null;
  const copilotSeat = lobbySeats[swapRoles ? 0 : 1] ?? null;
  const swapHovered = hoveredId === "lobby_swap_roles";

  drawCelShadedPilotScreen(ctx, leftX, topY, cardW, cardH, now, {
    playerName: pilotSeat?.displayName ?? null,
    isViewer: pilotSeat !== null && pilotSeat.seatNo === viewerSeatNo,
    hovered: isHost && swapHovered,
    canSwap: isHost,
  });

  drawCelShadedCopilotScreen(ctx, rightX, topY, cardW, cardH, now, {
    playerName: copilotSeat?.displayName ?? null,
    isViewer: copilotSeat !== null && copilotSeat.seatNo === viewerSeatNo,
    hovered: isHost && swapHovered,
    canSwap: isHost,
  });

  // Central Swap Role Pill Button below the cards (Host clickable)
  if (isHost) {
    const swW = isShort ? 116 : 126;
    const swH = isShort ? 26 : 32;
    const swX = cx - swW / 2;
    const swY = Math.min(h - swH - 8, topY + cardH + (isShort ? 8 : 14));
    drawRoundedRect(ctx, swX, swY, swW, swH, swH / 2);
    ctx.fillStyle = swapHovered ? "#fde047" : "rgba(15, 23, 42, 0.9)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = swapHovered ? "#ffffff" : "#fbbf24";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = swapHovered ? "#0f172a" : "#fde047";
    ctx.font = `900 ${isShort ? 10.5 : 11.5}px system-ui, sans-serif`;
    ctx.fillText("⇄ ĐỔI VAI TRÒ", cx, swY + swH / 2);

    regions.push({
      id: "lobby_swap_roles",
      shape: "rect",
      x: leftX,
      y: topY,
      width: totalW,
      height: cardH,
    });
    regions.push({
      id: "lobby_swap_roles",
      shape: "rect",
      x: swX,
      y: swY,
      width: swW,
      height: swH,
    });
  }
}

const BOARD_ASPECT = 607 / 850;
const FUEL_ASPECT = 118 / 637;

function resolveCoffeeDeltaForPlacement(
  view: SkyTeamPlayerView,
  seatNo: number,
  dieIndex: number,
  slotId: SkyTeamSlotId,
  manualDelta: number
): number | null {
  const seat = view.seats.find((s) => s.seatNo === seatNo);
  const rawVal = seat?.dice[dieIndex];
  if (typeof rawVal !== "number") return null;

  const candidateDelta =
    manualDelta !== 0
      ? manualDelta
      : findBestCoffeeDeltaForSlot(rawVal, slotId, view.coffeeTokens);
  if (candidateDelta === null) return null;

  const check = canPlaceDieOnSlot({
    state: {
      step: view.step,
      activeSeatNo: view.activeSeatNo,
      roundPlacements: view.roundPlacements,
      switches: view.switches,
      coffeeTokens: view.coffeeTokens,
      internEnabled: view.internEnabled,
      internTrained: view.internTrained,
      fuelEnabled: view.fuelEnabled,
      seats: view.seats.map((s) => ({
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        role: s.role,
        dice: s.dice.filter((d): d is number => typeof d === "number"),
        readyForRoll: s.readyForRoll,
      })),
    },
    seatNo,
    dieIndex,
    slotId,
    coffeeDelta: candidateDelta,
  });

  return check.valid ? candidateDelta : null;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = "";
  for (let i = 0; i < words.length; i++) {
    const wd = words[i];
    const next = cur ? `${cur} ${wd}` : wd;
    if (ctx.measureText(next).width <= maxWidth || !cur) {
      cur = next;
    } else {
      lines.push(cur);
      if (lines.length >= maxLines) {
        lines[maxLines - 1] = `${lines[maxLines - 1]}…`;
        return lines;
      }
      cur = wd;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Normalized (cx, cy) centers of the 20 base dice slots on sky-team-board.png */
const BOARD_SLOT_COORDS: Partial<Record<SkyTeamSlotId, { cx: number; cy: number }>> = {
  radio_pilot: { cx: 0.083, cy: 0.172 },
  axis_pilot: { cx: 0.240, cy: 0.187 },
  axis_copilot: { cx: 0.761, cy: 0.187 },
  radio_copilot_1: { cx: 0.919, cy: 0.066 },
  radio_copilot_2: { cx: 0.919, cy: 0.172 },
  gear_12: { cx: 0.083, cy: 0.398 },
  gear_34: { cx: 0.083, cy: 0.556 },
  gear_56: { cx: 0.083, cy: 0.715 },
  flap_12: { cx: 0.919, cy: 0.398 },
  flap_23: { cx: 0.919, cy: 0.556 },
  flap_45: { cx: 0.919, cy: 0.715 },
  flap_56: { cx: 0.919, cy: 0.876 },
  engine_pilot: { cx: 0.346, cy: 0.543 },
  engine_copilot: { cx: 0.656, cy: 0.543 },
  brake_2: { cx: 0.349, cy: 0.755 },
  brake_4: { cx: 0.501, cy: 0.755 },
  brake_6: { cx: 0.654, cy: 0.755 },
  coffee_1: { cx: 0.349, cy: 0.931 },
  coffee_2: { cx: 0.501, cy: 0.931 },
  coffee_3: { cx: 0.654, cy: 0.931 },
};

const BOARD_SWITCH_COORDS: Array<{
  key: keyof SkyTeamPlayerView["switches"];
  cx: number;
  cy: number;
}> = [
  { key: "gear_12", cx: 0.083, cy: 0.474 },
  { key: "gear_34", cx: 0.083, cy: 0.631 },
  { key: "gear_56", cx: 0.083, cy: 0.790 },
  { key: "flap_12", cx: 0.919, cy: 0.474 },
  { key: "flap_23", cx: 0.919, cy: 0.631 },
  { key: "flap_45", cx: 0.919, cy: 0.790 },
  { key: "flap_56", cx: 0.919, cy: 0.951 },
  { key: "brake_2", cx: 0.349, cy: 0.829 },
  { key: "brake_4", cx: 0.501, cy: 0.829 },
  { key: "brake_6", cx: 0.654, cy: 0.829 },
];

const COFFEE_HOLDER_COORDS: Array<{ cx: number; cy: number }> = [
  { cx: 0.120, cy: 0.874 },
  { cx: 0.120, cy: 0.944 },
  { cx: 0.222, cy: 0.944 },
];

/** Approximate normalized positions along the curved 2..12 speed arc */
const SPEED_ARC_MARKERS: Record<number, { cx: number; cy: number }> = {
  4: { cx: 0.317, cy: 0.439 },
  5: { cx: 0.382, cy: 0.468 },
  6: { cx: 0.456, cy: 0.483 },
  7: { cx: 0.542, cy: 0.483 },
  8: { cx: 0.618, cy: 0.468 },
  9: { cx: 0.684, cy: 0.439 },
  10: { cx: 0.736, cy: 0.395 },
  11: { cx: 0.770, cy: 0.336 },
  12: { cx: 0.786, cy: 0.275 },
};

/** Approximate normalized positions along the curved 2..6 brake arc */
const BRAKE_ARC_MARKERS: Record<number, { cx: number; cy: number }> = {
  0: { cx: 0.318, cy: 0.635 },
  2: { cx: 0.388, cy: 0.668 },
  4: { cx: 0.538, cy: 0.681 },
  6: { cx: 0.678, cy: 0.635 },
};

function interpolateArcCoord(
  table: Record<number, { cx: number; cy: number }>,
  val: number,
  keys: number[]
): { cx: number; cy: number } | undefined {
  if (keys.length === 0) return undefined;
  const clamped = Math.max(keys[0], Math.min(keys[keys.length - 1], val));
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (clamped >= k0 && clamped <= k1) {
      const t = k1 === k0 ? 0 : (clamped - k0) / (k1 - k0);
      const p0 = table[k0];
      const p1 = table[k1];
      return {
        cx: p0.cx + (p1.cx - p0.cx) * t,
        cy: p0.cy + (p1.cy - p0.cy) * t,
      };
    }
  }
  return table[keys[keys.length - 1]];
}

const SPEED_ARC_KEYS = [4, 5, 6, 7, 8, 9, 10, 11, 12];
const BRAKE_ARC_KEYS = [0, 2, 4, 6];

function drawMatchScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  view: SkyTeamPlayerView,
  isHost: boolean,
  smoothAxis: number,
  smoothPos: number,
  smoothAlt: number,
  smoothBlue: number,
  smoothOrange: number,
  smoothBrake: number,
  smoothWind: number,
  smoothFuel: number,
  smoothSwitches: Record<string, number>,
  slotPopMs: Partial<Record<SkyTeamSlotId, number>>,
  rollStartMs: number,
  rollSeed: number,
  rollingTarget: "all" | "pilot" | "copilot" | null,
  selectedDieIndex: number | null,
  coffeeDelta: number,
  rerollMode: boolean,
  rerollSelectedIndices: number[],
  isExpanded: boolean,
  hoveredId: string | null,
  regions: HitRegion[],
  anchors: SkyTeamTourAnchors
) {
  drawCockpitBackground(ctx, w, h, view.altitude, now);

  const layoutMode: "desktop" | "landscape" | "portrait" =
    w >= 900 && h >= 540
      ? "desktop"
      : w >= 540 && (h < 540 || w > h * 1.15)
        ? "landscape"
        : "portrait";

  const pad = layoutMode === "desktop" ? 10 : 6;
  const internGap = view.internEnabled ? 4 : 0;
  const internRatio = view.internEnabled ? 0.145 : 0;
  const expandedTopInset = isExpanded ? 38 : 0;

  // Portrait top bars & bottom dock heights
  const portraitTopBarH = 60;
  const portraitStatusH = 26;
  const portraitTrayH = Math.min(102, Math.max(84, Math.round(h * 0.145)));

  let boardH: number;
  let boardW: number;
  let boardX: number;
  let boardY: number;

  if (layoutMode === "desktop") {
    const availH = Math.max(300, h - pad * 2 - internGap);
    boardH = availH / (1 + internRatio * BOARD_ASPECT);
    boardW = boardH * BOARD_ASPECT;
    const estFuelW = view.fuelEnabled ? Math.ceil(boardH * 0.62 * FUEL_ASPECT) + 10 : 0;
    const maxBoardW = Math.max(240, w - 360 - estFuelW);
    if (boardW > maxBoardW) {
      boardW = maxBoardW;
      boardH = boardW / BOARD_ASPECT;
    }
    const fuelShift = view.fuelEnabled
      ? Math.round((boardH * 0.62 * FUEL_ASPECT + 8) * 0.45)
      : 0;
    const totalCenterH = boardH + internGap + boardW * internRatio;
    boardX = (w - boardW) / 2 + fuelShift;
    boardY = (h - totalCenterH) / 2;
  } else if (layoutMode === "landscape") {
    const availH = Math.max(170, h - pad * 2 - internGap);
    boardH = availH / (1 + internRatio * BOARD_ASPECT);
    boardW = boardH * BOARD_ASPECT;
    const estFuelW = view.fuelEnabled ? Math.ceil(boardH * 0.62 * FUEL_ASPECT) + 6 : 0;
    const maxBoardW = Math.max(145, w * 0.35 - estFuelW * 0.5);
    if (boardW > maxBoardW) {
      boardW = maxBoardW;
      boardH = boardW / BOARD_ASPECT;
    }
    const fuelShift = view.fuelEnabled
      ? Math.round((boardH * 0.62 * FUEL_ASPECT + 6) * 0.48)
      : 0;
    const totalCenterH = boardH + internGap + boardW * internRatio;
    boardX = (w - boardW) / 2 + fuelShift;
    boardY = (h - totalCenterH) / 2;
  } else {
    // Portrait phone: top radar + status strip, maximized center board, touch-friendly bottom dice dock
    const topUsed = pad + expandedTopInset + portraitTopBarH + 4 + portraitStatusH + 5;
    const bottomUsed = portraitTrayH + pad + 5;
    const availH = Math.max(160, h - topUsed - bottomUsed - internGap);
    const prelimH = availH / (1 + internRatio * BOARD_ASPECT);
    const fuelWReserve = view.fuelEnabled
      ? Math.ceil(prelimH * 0.62 * FUEL_ASPECT) + 8
      : 0;
    const availW = Math.max(160, w - pad * 2 - fuelWReserve);
    boardH = availH / (1 + internRatio * BOARD_ASPECT);
    boardW = Math.min(availW, boardH * BOARD_ASPECT);
    boardH = boardW / BOARD_ASPECT;
    const actualFuelW = view.fuelEnabled
      ? Math.ceil(boardH * 0.62 * FUEL_ASPECT) + 6
      : 0;
    const totalCenterH = boardH + internGap + boardW * internRatio;
    boardX =
      pad +
      actualFuelW +
      Math.max(0, (w - pad * 2 - actualFuelW - boardW) / 2);
    boardY = topUsed + Math.max(0, (availH - totalCenterH) / 2);
  }

  const bx = (nx: number) => boardX + nx * boardW;
  const by = (ny: number) => boardY + ny * boardH;

  // Record cockpit-relative Spotlight Tour anchors (work identically across Desktop / Landscape / Portrait)
  anchors.cockpitBoard = { x: boardX, y: boardY, w: boardW, h: boardH };
  anchors.axisAndEngine = {
    x: bx(0.16),
    y: by(0.13),
    w: boardW * 0.68,
    h: boardH * 0.49,
  };
  anchors.radioSlots = {
    x: bx(0.01),
    y: by(0.01),
    w: boardW * 0.98,
    h: boardH * 0.23,
  };
  anchors.switchesZone = {
    x: bx(0.01),
    y: by(0.34),
    w: boardW * 0.98,
    h: boardH * 0.56,
  };
  anchors.coffeeZone = {
    x: bx(0.06),
    y: by(0.84),
    w: boardW * 0.68,
    h: boardH * 0.15,
  };

  // =========================================================================
  // 1. LIVE APPROACH & ALTITUDE WINDOWS (drawn right behind the top cutouts!)
  // =========================================================================
  // Left cutout: Sliding 2D Official Airport Strip inside Approach Window
  const appX = bx(0.175);
  const appY = by(0.0);
  const appW = boardW * 0.273;
  const appH = boardH * 0.118;
  const curTraffic = view.traffic[view.approachPos] ?? 0;

  drawAirportWindowSlice(
    ctx,
    appX,
    appY,
    appW,
    appH,
    view.airport.stripIndex,
    view.traffic.length,
    smoothPos,
    curTraffic,
    view.airport.code
  );

  // Right cutout: Official Sliding 2D Altitude Strip inside Altitude Window
  const altX = bx(0.552);
  const altY = by(0.0);
  const altW = boardW * 0.273;
  const altH = boardH * 0.118;
  const hardAltitudeStrip = !view.airport.rerollAltitudes.includes(2);

  drawAltitudeWindowSlice(
    ctx,
    altX,
    altY,
    altW,
    altH,
    smoothAlt,
    hardAltitudeStrip
  );

  // =========================================================================
  // 2. DRAW THE DETAILED 2D SKY TEAM COCKPIT BOARD SPRITE
  // =========================================================================
  const boardImg = getSkyTeamBoardImage();
  ctx.save();
  ctx.shadowColor = "rgba(2, 6, 23, 0.55)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  if (boardImg) {
    ctx.drawImage(boardImg, boardX, boardY, boardW, boardH);
  } else {
    drawRoundedRect(ctx, boardX, boardY, boardW, boardH, 16);
    ctx.fillStyle = "#94a3b8";
    ctx.fill();
  }
  ctx.restore();

  // =========================================================================
  // 3. LIVE COCKPIT INSTRUMENTS ON TOP OF THE BOARD
  // =========================================================================
  // 3A. Rotating Artificial Horizon Dial (center circle)
  drawAxisHorizonDial(
    ctx,
    bx(0.501),
    by(0.270),
    boardW * 0.178,
    smoothAxis
  );

  // 3B. Official Reroll Token inside top-left Reroll pocket (clickable when it's your turn!)
  if (view.rerollTokens > 0) {
    const rSize = boardW * 0.105;
    const rCx = bx(0.088);
    const rCy = by(0.068);
    drawRerollToken(ctx, rCx, rCy, rSize, view.rerollTokens);
    if (
      view.step === "PlacementStep" &&
      view.viewerSeatNo !== null &&
      view.activeSeatNo === view.viewerSeatNo &&
      !rerollMode
    ) {
      regions.push({
        id: "btn_reroll_start",
        shape: "rect",
        x: rCx - rSize / 2,
        y: rCy - rSize / 2,
        width: rSize,
        height: rSize,
      });
    }
  }

  // 3C. Official Pointer Markers (Blue & Orange on 2..12 Arc + Red on 2..6 Brake Arc)
  const dialCx = bx(0.501);
  const dialCy = by(0.270);
  const markerH = Math.max(15, boardW * 0.044);

  const drawArcMarker = (
    pos: { cx: number; cy: number } | undefined,
    kind: "blue" | "orange" | "red",
    centerRefX: number,
    centerRefY: number
  ) => {
    if (!pos) return;
    const mx = bx(pos.cx);
    const my = by(pos.cy);
    // Point marker arrow tangentially along the arc toward the right / higher numbers!
    const angleRad = Math.atan2(centerRefY - my, centerRefX - mx) + Math.PI / 2;
    drawArcPointerMarker(ctx, mx, my, markerH, kind, angleRad);
  };

  drawArcMarker(
    interpolateArcCoord(SPEED_ARC_MARKERS, smoothBlue, SPEED_ARC_KEYS),
    "blue",
    dialCx,
    dialCy
  );
  drawArcMarker(
    interpolateArcCoord(SPEED_ARC_MARKERS, smoothOrange, SPEED_ARC_KEYS),
    "orange",
    dialCx,
    dialCy
  );
  drawArcMarker(
    interpolateArcCoord(BRAKE_ARC_MARKERS, smoothBrake, BRAKE_ARC_KEYS),
    "red",
    bx(0.501),
    by(0.455)
  );

  // 3D. Live Sliding Toggle Switches (smooth 0..1 knob slide!)
  const swW = boardW * 0.105;
  const swH = boardH * 0.031;
  for (const sw of BOARD_SWITCH_COORDS) {
    const prog = smoothSwitches[sw.key] ?? (view.switches[sw.key] ? 1 : 0);
    drawCockpitSwitchOverlay(
      ctx,
      bx(sw.cx),
      by(sw.cy),
      swW,
      swH,
      prog
    );
  }

  // 3E. Live Coffee Tokens in the 3 ±1 cup holders
  for (let i = 0; i < view.coffeeTokens && i < COFFEE_HOLDER_COORDS.length; i++) {
    const pos = COFFEE_HOLDER_COORDS[i];
    drawCoffeeToken(ctx, bx(pos.cx), by(pos.cy), Math.max(10, boardW * 0.032));
  }

  // =========================================================================
  // 4. INTERACTIVE DICE SLOTS (Highlights + Placed Dice)
  // =========================================================================
  const mySeat =
    view.viewerSeatNo !== null
      ? view.seats.find((s) => s.seatNo === view.viewerSeatNo) ?? null
      : null;
  const isMyTurn =
    view.step === "PlacementStep" &&
    view.viewerSeatNo !== null &&
    view.activeSeatNo === view.viewerSeatNo;

  const getSlotHint = (
    slotId: SkyTeamSlotId
  ): { playable: boolean; coffeeDelta: number } => {
    if (!isMyTurn || selectedDieIndex === null || !mySeat) {
      return { playable: false, coffeeDelta: 0 };
    }
    const resolved = resolveCoffeeDeltaForPlacement(
      view,
      mySeat.seatNo,
      selectedDieIndex,
      slotId,
      coffeeDelta
    );
    if (resolved === null) return { playable: false, coffeeDelta: 0 };
    return { playable: true, coffeeDelta: resolved };
  };

  const slotSize = boardW * 0.105;

  const renderInteractiveSlot = (
    slotId: SkyTeamSlotId,
    sx: number,
    sy: number,
    size: number
  ) => {
    const placed = view.roundPlacements[slotId];
    const hint = getSlotHint(slotId);
    const hitId = `slot:${slotId}`;
    const isHovered = hoveredId === hitId;

    if (hint.playable) {
      const pulse = 0.35 + 0.2 * Math.sin(now * 0.009);
      ctx.save();
      drawRoundedRect(ctx, sx - 2, sy - 2, size + 4, size + 4, 8);
      ctx.fillStyle = isHovered
        ? "rgba(250, 204, 21, 0.55)"
        : `rgba(74, 222, 128, ${pulse})`;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = isHovered ? "#ffffff" : "#4ade80";
      ctx.stroke();
      ctx.restore();

      regions.push({
        id: hitId,
        shape: "rect",
        x: sx - 3,
        y: sy - 3,
        width: size + 6,
        height: size + 6,
      });

      if (hint.coffeeDelta !== 0) {
        const badge = `☕${hint.coffeeDelta > 0 ? `+${hint.coffeeDelta}` : hint.coffeeDelta}`;
        ctx.save();
        drawRoundedRect(ctx, sx + size - 26, sy - 8, 30, 14, 5);
        ctx.fillStyle = "#f59e0b";
        ctx.fill();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#0f172a";
        ctx.font = "900 8.5px system-ui, sans-serif";
        ctx.fillText(badge, sx + size - 11, sy - 1);
        ctx.restore();
      }
    }

    if (placed) {
      const popStart = slotPopMs[slotId] ?? 0;
      const popAge = now - popStart;
      if (popAge >= 0 && popAge < 320) {
        const pt = popAge / 320;
        // Elastic pop-in scale: 1.32 -> 0.96 -> 1.0
        const scale =
          pt < 0.55
            ? 1.32 - (pt / 0.55) * 0.36
            : 0.96 + ((pt - 0.55) / 0.45) * 0.04;
        const dcx = sx + size / 2;
        const dcy = sy + size / 2;
        ctx.save();
        ctx.translate(dcx, dcy);
        ctx.scale(scale, scale);
        drawSkyTeamDie(ctx, -size / 2, -size / 2, size, placed.value, placed.role, {
          modified: placed.coffeeUsed > 0,
        });
        ctx.restore();

        // Radiating placement shockwave ring
        ctx.save();
        ctx.globalAlpha = (1 - pt) * 0.85;
        ctx.strokeStyle = placed.role === "pilot" ? "#38bdf8" : "#fb923c";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(dcx, dcy, size * (0.5 + pt * 0.45), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        drawSkyTeamDie(ctx, sx, sy, size, placed.value, placed.role, {
          modified: placed.coffeeUsed > 0,
        });
      }
    }
  };

  (Object.keys(BOARD_SLOT_COORDS) as SkyTeamSlotId[]).forEach((slotId) => {
    const pos = BOARD_SLOT_COORDS[slotId];
    if (!pos) return;
    renderInteractiveSlot(
      slotId,
      bx(pos.cx) - slotSize / 2,
      by(pos.cy) - slotSize / 2,
      slotSize
    );
  });

  // 4B. Official Intern Module Bar clipped beneath the cockpit board (when enabled!)
  if (view.internEnabled) {
    const internBarH = boardW * internRatio;
    const internSlots = drawInternModuleBar(
      ctx,
      boardX,
      boardY + boardH + internGap,
      boardW,
      internBarH,
      view.internTrained
    );
    renderInteractiveSlot(
      "intern_pilot",
      internSlots.pilotSlot.x,
      internSlots.pilotSlot.y,
      internSlots.pilotSlot.size
    );
    renderInteractiveSlot(
      "intern_copilot",
      internSlots.copilotSlot.x,
      internSlots.copilotSlot.y,
      internSlots.copilotSlot.size
    );
  }

  // 4C. Official Kerosene Fuel Module Strip clipped to the LEFT edge of the cockpit board!
  if (view.fuelEnabled) {
    const fuelH = boardH * 0.62;
    const fuelW = fuelH * FUEL_ASPECT;
    const fuelX = Math.max(4, boardX - fuelW - 3);
    const fuelY = boardY + boardH * 0.36;
    const { fuelSlot } = drawFuelModuleStrip(
      ctx,
      fuelX,
      fuelY,
      fuelW,
      fuelH,
      smoothFuel
    );
    renderInteractiveSlot(
      "fuel_leak",
      fuelSlot.x,
      fuelSlot.y,
      fuelSlot.size
    );
  }

  // =========================================================================
  // 5. SIDE PANELS (WIDE) OR BOTTOM TRAYS (COMPACT): DICE & TRACK OVERVIEW
  // =========================================================================
  const pilotSeat = view.seats.find((s) => s.role === "pilot") ?? view.seats[0];
  const copilotSeat = view.seats.find((s) => s.role === "copilot") ?? view.seats[1];

  const drawSeatTray = (
    seat: SkyTeamPlayerView["seats"][number],
    tx: number,
    ty: number,
    tw: number,
    th: number,
    verticalDice: boolean,
    compact = false
  ) => {
    const isPilot = seat.role === "pilot";
    const isViewer = seat.seatNo === view.viewerSeatNo;
    const isActive =
      view.step === "PlacementStep" && view.activeSeatNo === seat.seatNo;

    if (isViewer || (!anchors.myDiceTray && isPilot)) {
      anchors.myDiceTray = { x: tx, y: ty, w: tw, h: th };
    }

    drawRoundedRect(ctx, tx, ty, tw, th, compact ? 10 : 14);
    ctx.fillStyle = isActive
      ? isPilot
        ? "rgba(2, 132, 199, 0.82)"
        : "rgba(194, 65, 12, 0.82)"
      : "rgba(15, 23, 42, 0.86)";
    ctx.fill();
    ctx.strokeStyle = isActive
      ? "#fde047"
      : isPilot
        ? "#38bdf8"
        : "#fb923c";
    ctx.lineWidth = isActive ? 2.4 : 1.4;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const roleLabel = isPilot ? "CƠ TRƯỞNG" : "CƠ PHÓ";
    const nameStr = `${seat.displayName}${isViewer ? " (Bạn)" : ""}`;

    let headerBottomY: number;
    if (compact) {
      ctx.fillStyle = isPilot ? "#bae6fd" : "#fed7aa";
      ctx.font = "900 9.5px system-ui, sans-serif";
      const combined = isActive
        ? `${roleLabel} • LƯỢT`
        : `${roleLabel} • ${nameStr}`;
      ctx.fillText(combined, tx + tw / 2, ty + 12, tw - 10);
      if (isActive) {
        ctx.fillStyle = "#fde047";
        ctx.font = "700 9.5px system-ui, sans-serif";
        ctx.fillText(nameStr, tx + tw / 2, ty + 24, tw - 10);
        headerBottomY = ty + 32;
      } else {
        headerBottomY = ty + 22;
      }
    } else {
      ctx.fillStyle = isPilot ? "#bae6fd" : "#fed7aa";
      ctx.font = "900 10.5px system-ui, sans-serif";
      ctx.fillText(roleLabel, tx + tw / 2, ty + 15);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText(
        nameStr.length > 18 ? `${nameStr.slice(0, 17)}…` : nameStr,
        tx + tw / 2,
        ty + 31,
        tw - 12
      );

      if (isActive) {
        ctx.fillStyle = "#fde047";
        ctx.font = "900 9.5px system-ui, sans-serif";
        ctx.fillText("TỚI LƯỢT ĐẶT", tx + tw / 2, ty + 45);
      }
      headerBottomY = ty + 56;
    }

    if (view.step === "BriefingStep") {
      ctx.fillStyle = seat.readyForRoll ? "#4ade80" : "#cbd5e1";
      ctx.font = `700 ${compact ? 10 : 11}px system-ui, sans-serif`;
      ctx.fillText(
        seat.readyForRoll ? "✓ Đã sẵn sàng" : "Đang thảo luận...",
        tx + tw / 2,
        headerBottomY + (ty + th - headerBottomY) * 0.5,
        tw - 10
      );
      return;
    }

    if (seat.dice.length === 0) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = `700 ${compact ? 9.5 : 10.5}px system-ui, sans-serif`;
      ctx.fillText(
        "Hết xúc xắc vòng này",
        tx + tw / 2,
        headerBottomY + (ty + th - headerBottomY) * 0.5,
        tw - 10
      );
      return;
    }

    const drawAnimatedTrayDie = (
      dx: number,
      dy: number,
      dieSize: number,
      val: number | null,
      idx: number
    ) => {
      const hitId = isViewer ? `my_die:${idx}` : `opp_die:${idx}`;
      const isSelected =
        isViewer &&
        (rerollMode
          ? rerollSelectedIndices.includes(idx)
          : selectedDieIndex === idx);

      const isRollingSeat =
        rollingTarget === "all" || rollingTarget === seat.role;
      const elapsed = isRollingSeat ? now - rollStartMs : 9999;
      const dieDur = 540 + idx * 75;
      const isRolling = elapsed >= 0 && elapsed < dieDur;

      if (isRolling) {
        const t = Math.min(1, elapsed / dieDur);
        const easeOut = 1 - Math.pow(1 - t, 3);
        const hopY = -Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 18;
        const jitterX = Math.sin(t * Math.PI * 5 + idx * 2.1) * (1 - t) * 6;
        const spin =
          (1 - easeOut) * (idx % 2 === 0 ? 1 : -1) * Math.PI * 2.4;
        const scale = 1 + Math.sin(t * Math.PI * 3) * 0.14 * (1 - t);

        const shownVal =
          val === null
            ? null
            : t < 0.82
              ? (((rollSeed + idx * 13 + Math.floor(elapsed / 55)) % 6) + 6) %
                  6 +
                1
              : val;

        const dcx = dx + dieSize / 2 + jitterX;
        const dcy = dy + dieSize / 2 + hopY;

        ctx.save();
        ctx.translate(dcx, dcy);
        ctx.rotate(spin);
        ctx.scale(scale, scale);
        drawSkyTeamDie(
          ctx,
          -dieSize / 2,
          -dieSize / 2,
          dieSize,
          shownVal,
          seat.role,
          { selected: false, hovered: false }
        );
        ctx.restore();

        if (t >= 0.82) {
          const lt = (t - 0.82) / 0.18;
          ctx.save();
          ctx.globalAlpha = (1 - lt) * 0.75;
          ctx.strokeStyle = isPilot ? "#7dd3fc" : "#fdba74";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(
            dx + dieSize / 2,
            dy + dieSize / 2,
            dieSize * (0.48 + lt * 0.34),
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        }
        return;
      }

      const displayVal =
        isViewer && !rerollMode && selectedDieIndex === idx && typeof val === "number"
          ? Math.min(6, Math.max(1, val + coffeeDelta))
          : val;
      const isModifiedSelected =
        isViewer &&
        !rerollMode &&
        selectedDieIndex === idx &&
        coffeeDelta !== 0;

      drawSkyTeamDie(ctx, dx, dy, dieSize, displayVal, seat.role, {
        selected: isSelected,
        hovered: hoveredId === hitId && isViewer && isActive,
        modified: isModifiedSelected,
      });
      if (isViewer && isActive && typeof val === "number") {
        regions.push({
          id: hitId,
          shape: "rect",
          x: dx - 3,
          y: dy - 3,
          width: dieSize + 6,
          height: dieSize + 6,
        });
      }
    };

    const bodyH = Math.max(24, ty + th - headerBottomY - 6);
    if (verticalDice) {
      const gap = compact ? 6 : 10;
      const maxByW = (tw - (compact ? 16 : 34) - gap) / 2;
      const maxByH = (bodyH - gap) / 2;
      const dieSize = Math.max(24, Math.min(48, maxByW, maxByH));
      const gridW = dieSize * 2 + gap;
      const gridH = dieSize * 2 + gap;
      const startX = tx + (tw - gridW) / 2;
      const startY = headerBottomY + Math.max(0, (bodyH - gridH) / 2);
      seat.dice.forEach((val, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        drawAnimatedTrayDie(
          startX + col * (dieSize + gap),
          startY + row * (dieSize + gap),
          dieSize,
          val,
          idx
        );
      });
    } else {
      const gap = compact ? 5 : 6;
      const count = Math.max(1, seat.dice.length);
      const maxByW =
        (tw - 14 - gap * (Math.max(4, count) - 1)) / Math.max(4, count);
      const dieSize = Math.max(24, Math.min(44, maxByW, bodyH - 2));
      const totalW = count * dieSize + Math.max(0, count - 1) * gap;
      const startX = tx + (tw - totalW) / 2;
      const dy = headerBottomY + Math.max(0, (bodyH - dieSize) / 2);
      seat.dice.forEach((val, idx) => {
        drawAnimatedTrayDie(
          startX + idx * (dieSize + gap),
          dy,
          dieSize,
          val,
          idx
        );
      });
    }
  };

  // Shared Landing Criteria summary used across Desktop, Landscape & Portrait HUDs
  const airportIdx = view.traffic.length - 1;
  const atAirport = view.approachPos === airportIdx;
  const runwayClear = view.traffic[airportIdx] === 0;
  const gearsCount = [
    view.switches.gear_12,
    view.switches.gear_34,
    view.switches.gear_56,
  ].filter(Boolean).length;
  const flapsCount = [
    view.switches.flap_12,
    view.switches.flap_23,
    view.switches.flap_45,
    view.switches.flap_56,
  ].filter(Boolean).length;

  const checklistItems: Array<{ ok: boolean; label: string; shortLabel: string }> = [
    {
      ok: atAirport && runwayClear,
      label: atAirport
        ? runwayClear
          ? `Đường băng ${view.airport.code} sạch`
          : `Còn ${view.traffic[airportIdx]} máy bay ở sân bay`
        : `Cách ${view.airport.code}: ${airportIdx - view.approachPos} ô`,
      shortLabel: atAirport
        ? runwayClear
          ? `${view.airport.code} ✓`
          : `Sân bay ×${view.traffic[airportIdx]}`
        : `${view.airport.code} -${airportIdx - view.approachPos}`,
    },
    {
      ok: view.axis === 0,
      label:
        view.axis === 0
          ? "Trục Cánh cân bằng (0°)"
          : `Cánh nghiêng (${view.axis > 0 ? `+${view.axis}` : view.axis})`,
      shortLabel: `Cánh ${view.axis === 0 ? "0°" : view.axis > 0 ? `+${view.axis}` : view.axis}`,
    },
    {
      ok: gearsCount === 3,
      label: `Càng Hạ Cánh: ${gearsCount}/3`,
      shortLabel: `Càng ${gearsCount}/3`,
    },
    {
      ok: flapsCount === 4,
      label: `Cánh Tà: ${flapsCount}/4`,
      shortLabel: `Tà ${flapsCount}/4`,
    },
    {
      ok: view.brakeLevel >= 4,
      label: `Lực Phanh: ${view.brakeLevel} (Động cơ ≤ Phanh)`,
      shortLabel: `Phanh ${view.brakeLevel}`,
    },
  ];
  if (view.internEnabled) {
    const done = view.internTrained.filter(Boolean).length;
    checklistItems.push({
      ok: done === 6,
      label: `Thực Tập Sinh: ${done}/6 ✓`,
      shortLabel: `TTS ${done}/6`,
    });
  }
  if (view.fuelEnabled) {
    checklistItems.push({
      ok: view.fuelLevel >= 0,
      label: `Nhiên liệu Kerosene: ${view.fuelLevel}/20`,
      shortLabel: `Xăng ${view.fuelLevel}`,
    });
  }

  const activeSeatObj = view.seats.find((s) => s.seatNo === view.activeSeatNo);
  const fuelExtra = view.fuelEnabled
    ? Math.round(boardH * 0.62 * FUEL_ASPECT) + 8
    : 0;

  if (layoutMode === "desktop") {
    const leftAvail = Math.max(130, boardX - fuelExtra - pad * 2);
    const rightAvail = Math.max(130, w - (boardX + boardW) - pad * 2);
    const sideW = Math.min(185, leftAvail, rightAvail);
    const trayH = 180;
    const leftX = Math.max(pad, boardX - fuelExtra - sideW - pad);
    const rightX = boardX + boardW + pad;

    // Left top: Full Official 2D Airport Strip (with R1..R6 & live traffic)
    const stripH = Math.min(h - trayH - pad * 3, 340);
    anchors.approachTrack = { x: leftX, y: pad, w: sideW, h: stripH };
    drawFullAirportStrip(
      ctx,
      leftX,
      pad,
      sideW,
      stripH,
      view.airport.stripIndex,
      view.traffic,
      view.approachPos
    );

    // Left bottom: Pilot Dice Tray
    drawSeatTray(pilotSeat, leftX, h - trayH - pad, sideW, trayH, true, false);

    // Right top: Official 2D Altitude Strip + Wind Module (if enabled!)
    anchors.altitudeTrack = { x: rightX, y: pad, w: sideW, h: stripH };
    if (view.windEnabled) {
      const windSize = Math.min(sideW, Math.max(106, stripH * 0.44));
      const altStripH = Math.max(120, stripH - windSize - 8);
      drawFullAltitudeStrip(
        ctx,
        rightX,
        pad,
        sideW,
        altStripH,
        smoothAlt,
        hardAltitudeStrip
      );
      drawWindModuleWidget(
        ctx,
        rightX + (sideW - windSize) / 2,
        pad + altStripH + 8,
        windSize,
        smoothWind,
        view.windModifier
      );
    } else {
      drawFullAltitudeStrip(
        ctx,
        rightX,
        pad,
        sideW,
        stripH,
        smoothAlt,
        hardAltitudeStrip
      );
    }

    // Right bottom: Co-pilot Dice Tray
    drawSeatTray(copilotSeat, rightX, h - trayH - pad, sideW, trayH, true, false);

    // Place Landing Criteria card in the outer-right margin if space exists, else outer-left margin!
    const outerRightX = rightX + sideW + pad;
    const outerRightW = w - outerRightX - pad;
    const outerLeftW = leftX - pad * 2;

    const hudW =
      outerRightW >= 185
        ? Math.min(250, outerRightW)
        : outerLeftW >= 185
          ? Math.min(250, outerLeftW)
          : 0;

    if (hudW > 0) {
      const hudX = outerRightW >= 185 ? outerRightX : pad;
      const itemH = 22;
      const cardH = 56 + checklistItems.length * itemH + 14;
      const hudY = outerRightW >= 185 ? pad + expandedTopInset : pad;

      // Card 1: Landing Criteria Checklist
      drawRoundedRect(ctx, hudX, hudY, hudW, cardH, 14);
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fill();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#38bdf8";
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.fillText(
        `${view.airport.code} • VÒNG ${view.roundNumber}/7`,
        hudX + 12,
        hudY + 18
      );
      ctx.fillStyle = "#94a3b8";
      ctx.font = "800 9.5px system-ui, sans-serif";
      ctx.fillText("TIÊU CHÍ HẠ CÁNH (0 FT)", hudX + 12, hudY + 37);

      checklistItems.forEach((it, i) => {
        const iy = hudY + 56 + i * itemH;
        ctx.fillStyle = it.ok ? "#4ade80" : "#e2e8f0";
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.fillText(
          `${it.ok ? "[✓]" : "[ ]"} ${it.label}`,
          hudX + 12,
          iy,
          hudW - 22
        );
      });

      // Card 2: Turn / Reroll / Latest Log below checklist
      const card2Y = hudY + cardH + 10;
      const card2H = Math.min(185, h - card2Y - pad);
      if (card2H >= 84) {
        drawRoundedRect(ctx, hudX, card2Y, hudW, card2H, 14);
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fill();
        ctx.strokeStyle = isMyTurn
          ? "rgba(251, 191, 36, 0.65)"
          : "rgba(148, 163, 184, 0.3)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = isMyTurn ? "#fde047" : "#cbd5e1";
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.fillText(
          view.step === "BriefingStep"
            ? "Pha thảo luận chiến thuật"
            : view.step === "MatchOver"
              ? view.outcome === "victory"
                ? "Hạ cánh thành công!"
                : "Hạ cánh thất bại!"
              : isMyTurn
                ? "Tới lượt bạn đặt xúc xắc!"
                : `Chờ ${activeSeatObj?.displayName ?? "đồng đội"}...`,
          hudX + 12,
          card2Y + 18,
          hudW - 22
        );

        if (view.step === "PlacementStep") {
          ctx.fillStyle = "#fda4af";
          ctx.font = "700 10px system-ui, sans-serif";
          ctx.fillText("Im lặng vô tuyến (Khóa Chat)", hudX + 12, card2Y + 35);
        }

        let logTopY = card2Y + 52;
        if (isMyTurn && mySeat && view.rerollTokens > 0 && mySeat.dice.length > 0) {
          if (!rerollMode) {
            const btnX = hudX + 10;
            const btnY = card2Y + 46;
            const btnW = hudW - 20;
            const btnH = 28;
            const hov = hoveredId === "btn_reroll_start";
            drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 8);
            ctx.fillStyle = hov
              ? "rgba(56, 189, 248, 0.35)"
              : "rgba(56, 189, 248, 0.18)";
            ctx.fill();
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 1.3;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "#bae6fd";
            ctx.font = "800 11px system-ui, sans-serif";
            ctx.fillText(
              `Dùng Token Tung Lại (${view.rerollTokens})`,
              btnX + btnW / 2,
              btnY + btnH / 2
            );
            ctx.textAlign = "left";
            regions.push({
              id: "btn_reroll_start",
              shape: "rect",
              x: btnX,
              y: btnY,
              width: btnW,
              height: btnH,
            });
            logTopY = btnY + btnH + 12;
          } else {
            const btnY = card2Y + 46;
            const btnH = 28;
            const cfmW = (hudW - 26) * 0.65;
            const cnlW = (hudW - 26) * 0.35;
            const cfmX = hudX + 10;
            const cnlX = cfmX + cfmW + 6;
            drawRoundedRect(ctx, cfmX, btnY, cfmW, btnH, 8);
            ctx.fillStyle =
              rerollSelectedIndices.length > 0 ? "#f59e0b" : "#334155";
            ctx.fill();
            ctx.textAlign = "center";
            ctx.fillStyle =
              rerollSelectedIndices.length > 0 ? "#0f172a" : "#94a3b8";
            ctx.font = "900 10.5px system-ui, sans-serif";
            ctx.fillText(
              `Tung lại (${rerollSelectedIndices.length})`,
              cfmX + cfmW / 2,
              btnY + btnH / 2
            );
            if (rerollSelectedIndices.length > 0) {
              regions.push({
                id: "btn_reroll_confirm",
                shape: "rect",
                x: cfmX,
                y: btnY,
                width: cfmW,
                height: btnH,
              });
            }

            drawRoundedRect(ctx, cnlX, btnY, cnlW, btnH, 8);
            ctx.fillStyle = "#1e293b";
            ctx.fill();
            ctx.strokeStyle = "#475569";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = "#cbd5e1";
            ctx.fillText("Huỷ", cnlX + cnlW / 2, btnY + btnH / 2);
            ctx.textAlign = "left";
            regions.push({
              id: "btn_reroll_cancel",
              shape: "rect",
              x: cnlX,
              y: btnY,
              width: cnlW,
              height: btnH,
            });
            logTopY = btnY + btnH + 12;
          }
        }

        const maxChars = Math.max(22, Math.floor((hudW - 24) / 6.2));
        const words = view.lastActionSummaryVi.split(/\s+/);
        const lines: string[] = [];
        let cur = "";
        for (const wd of words) {
          const next = cur ? `${cur} ${wd}` : wd;
          if (next.length <= maxChars || !cur) {
            cur = next;
          } else {
            lines.push(cur);
            cur = wd;
          }
        }
        if (cur) lines.push(cur);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 10.5px system-ui, sans-serif";
        lines.slice(0, 4).forEach((ln, idx) => {
          const ly = logTopY + idx * 14;
          if (ly < card2Y + card2H - 8) {
            ctx.fillText(ln, hudX + 12, ly);
          }
        });
      }
    } else if (
      isMyTurn &&
      mySeat &&
      view.rerollTokens > 0 &&
      mySeat.dice.length > 0
    ) {
      // Desktop compact fallback (hudW === 0 on 1024..1280px screens):
      // keep Reroll confirmation / cancel controls directly reachable above/left of cockpit!
      const barW = rerollMode ? 228 : 178;
      const barH = 30;
      const barX = Math.max(leftX + sideW + 8, boardX + boardW / 2 - barW / 2);
      const barY = Math.max(pad + expandedTopInset, boardY - barH - 6);
      drawRoundedRect(ctx, barX, barY, barW, barH, 9);
      ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
      ctx.fill();
      ctx.strokeStyle = rerollMode ? "#f59e0b" : "#38bdf8";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textBaseline = "middle";
      if (!rerollMode) {
        ctx.textAlign = "center";
        ctx.fillStyle = "#bae6fd";
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.fillText(
          `Dùng Token Tung Lại (${view.rerollTokens})`,
          barX + barW / 2,
          barY + barH / 2
        );
        regions.push({
          id: "btn_reroll_start",
          shape: "rect",
          x: barX,
          y: barY,
          width: barW,
          height: barH,
        });
      } else {
        const cfmW = 140;
        const cnlW = barW - cfmW - 14;
        const cfmX = barX + 5;
        const cnlX = cfmX + cfmW + 4;
        const byIn = barY + 3;
        const bhIn = barH - 6;

        drawRoundedRect(ctx, cfmX, byIn, cfmW, bhIn, 6);
        ctx.fillStyle =
          rerollSelectedIndices.length > 0 ? "#f59e0b" : "#334155";
        ctx.fill();
        ctx.textAlign = "center";
        ctx.fillStyle =
          rerollSelectedIndices.length > 0 ? "#0f172a" : "#94a3b8";
        ctx.font = "900 10.5px system-ui, sans-serif";
        ctx.fillText(
          `Tung lại (${rerollSelectedIndices.length})`,
          cfmX + cfmW / 2,
          byIn + bhIn / 2
        );
        if (rerollSelectedIndices.length > 0) {
          regions.push({
            id: "btn_reroll_confirm",
            shape: "rect",
            x: cfmX,
            y: byIn,
            width: cfmW,
            height: bhIn,
          });
        }

        drawRoundedRect(ctx, cnlX, byIn, cnlW, bhIn, 6);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.fillText("Huỷ", cnlX + cnlW / 2, byIn + bhIn / 2);
        regions.push({
          id: "btn_reroll_cancel",
          shape: "rect",
          x: cnlX,
          y: byIn,
          width: cnlW,
          height: bhIn,
        });
      }
      ctx.textAlign = "left";
    }
  } else if (layoutMode === "landscape") {
    // =========================================================================
    // MOBILE / COMPACT LANDSCAPE 4-COLUMN FLIGHT DECK (ZERO VERTICAL OVERFLOW!)
    // =========================================================================
    const colGap = 6;
    const fullH = h - pad * 2;
    const leftBudget = Math.max(120, boardX - fuelExtra - pad * 2);
    const rightBudget = Math.max(120, w - (boardX + boardW) - pad * 2);

    const approachW = Math.min(132, Math.max(82, Math.round(leftBudget * 0.45)));
    const pilotColX = pad + approachW + colGap;
    const pilotColW = Math.max(74, leftBudget - approachW - colGap);

    anchors.approachTrack = { x: pad, y: pad, w: approachW, h: fullH };
    drawFullAirportStrip(
      ctx,
      pad,
      pad,
      approachW,
      fullH,
      view.airport.stripIndex,
      view.traffic,
      view.approachPos
    );

    const trayRatio = fullH < 340 ? 0.56 : 0.54;
    const leftTrayH = Math.max(92, Math.round(fullH * trayRatio));
    drawSeatTray(pilotSeat, pilotColX, pad, pilotColW, leftTrayH, true, true);

    const lHudY = pad + leftTrayH + colGap;
    const lHudH = Math.max(54, fullH - leftTrayH - colGap);
    drawRoundedRect(ctx, pilotColX, lHudY, pilotColW, lHudH, 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fill();
    ctx.strokeStyle = isMyTurn
      ? "rgba(250, 204, 21, 0.7)"
      : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isMyTurn ? "#fde047" : "#38bdf8";
    ctx.font = "900 9.5px system-ui, sans-serif";
    const statusTitle =
      view.step === "BriefingStep"
        ? "Thảo luận"
        : view.step === "MatchOver"
          ? view.outcome === "victory"
            ? "Hạ cánh thành công!"
            : "Hạ cánh thất bại!"
          : isMyTurn
            ? "Lượt bạn đặt!"
            : `Chờ ${activeSeatObj?.displayName ?? "đồng đội"}`;
    ctx.fillText(statusTitle, pilotColX + 8, lHudY + 13, pilotColW - 14);

    if (
      isMyTurn &&
      mySeat &&
      view.rerollTokens > 0 &&
      mySeat.dice.length > 0 &&
      lHudH >= 60
    ) {
      const btnY = lHudY + 24;
      const btnH = 24;
      if (!rerollMode) {
        const btnW = pilotColW - 14;
        drawRoundedRect(ctx, pilotColX + 7, btnY, btnW, btnH, 7);
        ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
        ctx.fill();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = "#bae6fd";
        ctx.font = "800 9.5px system-ui, sans-serif";
        ctx.fillText(
          `Tung lại (${view.rerollTokens})`,
          pilotColX + 7 + btnW / 2,
          btnY + btnH / 2
        );
        regions.push({
          id: "btn_reroll_start",
          shape: "rect",
          x: pilotColX + 7,
          y: btnY,
          width: btnW,
          height: btnH,
        });
      } else {
        const cfmW = (pilotColW - 18) * 0.62;
        const cnlW = (pilotColW - 18) * 0.38;
        const cfmX = pilotColX + 7;
        const cnlX = cfmX + cfmW + 4;
        drawRoundedRect(ctx, cfmX, btnY, cfmW, btnH, 7);
        ctx.fillStyle =
          rerollSelectedIndices.length > 0 ? "#f59e0b" : "#334155";
        ctx.fill();
        ctx.textAlign = "center";
        ctx.fillStyle =
          rerollSelectedIndices.length > 0 ? "#0f172a" : "#94a3b8";
        ctx.font = "900 9px system-ui, sans-serif";
        ctx.fillText(
          `Tung (${rerollSelectedIndices.length})`,
          cfmX + cfmW / 2,
          btnY + btnH / 2
        );
        if (rerollSelectedIndices.length > 0) {
          regions.push({
            id: "btn_reroll_confirm",
            shape: "rect",
            x: cfmX,
            y: btnY,
            width: cfmW,
            height: btnH,
          });
        }
        drawRoundedRect(ctx, cnlX, btnY, cnlW, btnH, 7);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.fillText("Huỷ", cnlX + cnlW / 2, btnY + btnH / 2);
        regions.push({
          id: "btn_reroll_cancel",
          shape: "rect",
          x: cnlX,
          y: btnY,
          width: cnlW,
          height: btnH,
        });
      }
      ctx.textAlign = "left";
      if (lHudH >= 74) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 9px system-ui, sans-serif";
        ctx.fillText(
          view.lastActionSummaryVi,
          pilotColX + 8,
          btnY + btnH + 12,
          pilotColW - 14
        );
      }
    } else {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 9px system-ui, sans-serif";
      const words = view.lastActionSummaryVi.split(/\s+/);
      const maxChars = Math.max(14, Math.floor((pilotColW - 14) / 5.4));
      const lines: string[] = [];
      let cur = "";
      for (const wd of words) {
        const next = cur ? `${cur} ${wd}` : wd;
        if (next.length <= maxChars || !cur) cur = next;
        else {
          lines.push(cur);
          cur = wd;
        }
      }
      if (cur) lines.push(cur);
      lines.slice(0, 3).forEach((ln, idx) => {
        const ly = lHudY + 28 + idx * 12;
        if (ly < lHudY + lHudH - 6) {
          ctx.fillText(ln, pilotColX + 8, ly, pilotColW - 14);
        }
      });
    }

    const rightStartX = boardX + boardW + pad;
    const altW = Math.min(104, Math.max(66, Math.round(rightBudget * 0.36)));
    const copilotColW = Math.max(76, rightBudget - altW - colGap);
    const altXPos = rightStartX + copilotColW + colGap;

    drawSeatTray(copilotSeat, rightStartX, pad, copilotColW, leftTrayH, true, true);

    const rHudY = pad + leftTrayH + colGap;
    const rHudH = Math.max(54, fullH - leftTrayH - colGap);
    drawRoundedRect(ctx, rightStartX, rHudY, copilotColW, rHudH, 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde047";
    ctx.font = "900 9px system-ui, sans-serif";
    const windSuffix = view.windEnabled
      ? ` • Gió ${view.windModifier > 0 ? `+${view.windModifier}` : view.windModifier}`
      : "";
    ctx.fillText(
      `HẠ CÁNH ${view.airport.code}${windSuffix}`,
      rightStartX + 8,
      rHudY + 12,
      copilotColW - 14
    );

    const needsTwoCols =
      checklistItems.length > 5 && rHudH < 24 + checklistItems.length * 12;
    if (needsTwoCols) {
      const rows = Math.ceil(checklistItems.length / 2);
      const colW = (copilotColW - 16) / 2;
      const rowGap2 = Math.max(11, Math.min(15, Math.floor((rHudH - 22) / rows)));
      checklistItems.forEach((item, idx) => {
        const col = Math.floor(idx / rows);
        const row = idx % rows;
        const ix = rightStartX + 8 + col * (colW + 4);
        const iy = rHudY + 25 + row * rowGap2;
        if (iy < rHudY + rHudH - 4) {
          ctx.fillStyle = item.ok ? "#4ade80" : "#cbd5e1";
          ctx.font = "700 8.5px system-ui, sans-serif";
          ctx.fillText(
            `${item.ok ? "✓" : "•"} ${item.shortLabel}`,
            ix,
            iy,
            colW
          );
        }
      });
    } else {
      const rowGapC = Math.max(
        10.5,
        Math.min(15, Math.floor((rHudH - 22) / checklistItems.length))
      );
      checklistItems.forEach((item, idx) => {
        const iy = rHudY + 25 + idx * rowGapC;
        if (iy < rHudY + rHudH - 4) {
          ctx.fillStyle = item.ok ? "#4ade80" : "#cbd5e1";
          ctx.font = "700 8.8px system-ui, sans-serif";
          ctx.fillText(
            `${item.ok ? "✓" : "•"} ${item.shortLabel}`,
            rightStartX + 8,
            iy,
            copilotColW - 14
          );
        }
      });
    }

    const altTopY = pad + expandedTopInset;
    const altAvailH = Math.max(120, fullH - expandedTopInset);
    anchors.altitudeTrack = { x: altXPos, y: altTopY, w: altW, h: altAvailH };
    if (view.windEnabled && altAvailH >= 240) {
      const windSz = Math.min(altW, Math.max(64, Math.round(altAvailH * 0.28)));
      const altHOnly = Math.max(110, altAvailH - windSz - 6);
      drawFullAltitudeStrip(
        ctx,
        altXPos,
        altTopY,
        altW,
        altHOnly,
        smoothAlt,
        hardAltitudeStrip
      );
      drawWindModuleWidget(
        ctx,
        altXPos + (altW - windSz) / 2,
        altTopY + altHOnly + 6,
        windSz,
        smoothWind,
        view.windModifier
      );
    } else {
      drawFullAltitudeStrip(
        ctx,
        altXPos,
        altTopY,
        altW,
        altAvailH,
        smoothAlt,
        hardAltitudeStrip
      );
    }
  } else {
    // =========================================================================
    // MOBILE PORTRAIT FLIGHT DECK
    // =========================================================================
    const topBarY = pad + expandedTopInset;
    const altPillW = Math.min(118, Math.max(88, Math.round((w - pad * 2) * 0.28)));
    const appBarW = Math.max(160, w - pad * 2 - altPillW - 6);
    const altPillX = pad + appBarW + 6;

    anchors.approachTrack = { x: pad, y: topBarY, w: appBarW, h: portraitTopBarH };
    drawCompactHorizontalApproachBar(
      ctx,
      pad,
      topBarY,
      appBarW,
      portraitTopBarH,
      view.traffic,
      view.approachPos,
      view.airport.code
    );

    anchors.altitudeTrack = {
      x: altPillX,
      y: topBarY,
      w: altPillW,
      h: portraitTopBarH,
    };
    drawRoundedRect(ctx, altPillX, topBarY, altPillW, portraitTopBarH, 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.strokeStyle =
      view.altitude === 0
        ? "#4ade80"
        : view.rerollTokens > 0 && isMyTurn
          ? "#38bdf8"
          : "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "800 8.5px system-ui, sans-serif";
    ctx.fillText(`VÒNG ${view.roundNumber}/7`, altPillX + altPillW / 2, topBarY + 12);

    ctx.fillStyle = view.altitude === 0 ? "#4ade80" : "#fde047";
    ctx.font = "900 13px system-ui, sans-serif";
    ctx.fillText(
      view.altitude === 0 ? "0 FT (ĐÁP)" : `${view.altitude * 1000} FT`,
      altPillX + altPillW / 2,
      topBarY + 29
    );

    const windText = `Gió ${view.windModifier > 0 ? `+${view.windModifier}` : view.windModifier}`;
    if (
      isMyTurn &&
      mySeat &&
      view.rerollTokens > 0 &&
      mySeat.dice.length > 0 &&
      !rerollMode
    ) {
      ctx.fillStyle = "#7dd3fc";
      ctx.font = "800 8.5px system-ui, sans-serif";
      ctx.fillText(
        view.windEnabled
          ? `${windText} • TL(${view.rerollTokens})`
          : `Tung lại (${view.rerollTokens})`,
        altPillX + altPillW / 2,
        topBarY + 47,
        altPillW - 8
      );
      regions.push({
        id: "btn_reroll_start",
        shape: "rect",
        x: altPillX,
        y: topBarY,
        width: altPillW,
        height: portraitTopBarH,
      });
    } else if (view.windEnabled) {
      ctx.fillStyle = "#bae6fd";
      ctx.font = "800 8.5px system-ui, sans-serif";
      ctx.fillText(windText, altPillX + altPillW / 2, topBarY + 47);
    } else {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "700 8.5px system-ui, sans-serif";
      ctx.fillText(
        `Tung lại: ${view.rerollTokens}`,
        altPillX + altPillW / 2,
        topBarY + 47
      );
    }

    const statusY = topBarY + portraitTopBarH + 4;
    drawRoundedRect(ctx, pad, statusY, w - pad * 2, portraitStatusH, 8);
    ctx.fillStyle = rerollMode
      ? "rgba(180, 83, 9, 0.35)"
      : isMyTurn
        ? "rgba(2, 132, 199, 0.28)"
        : "rgba(15, 23, 42, 0.86)";
    ctx.fill();
    ctx.strokeStyle = rerollMode
      ? "#f59e0b"
      : isMyTurn
        ? "rgba(250, 204, 21, 0.65)"
        : "rgba(148, 163, 184, 0.3)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (rerollMode && isMyTurn) {
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fde68a";
      ctx.font = "800 10px system-ui, sans-serif";
      ctx.fillText(
        "Chạm xúc xắc muốn tung lại:",
        pad + 8,
        statusY + portraitStatusH / 2
      );

      const cnlW = 48;
      const cfmW = 82;
      const cnlX = w - pad - cnlW - 4;
      const cfmX = cnlX - cfmW - 5;
      const btnY = statusY + 3;
      const btnH = portraitStatusH - 6;

      drawRoundedRect(ctx, cfmX, btnY, cfmW, btnH, 6);
      ctx.fillStyle =
        rerollSelectedIndices.length > 0 ? "#f59e0b" : "#334155";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle =
        rerollSelectedIndices.length > 0 ? "#0f172a" : "#94a3b8";
      ctx.font = "900 9.5px system-ui, sans-serif";
      ctx.fillText(
        `Tung (${rerollSelectedIndices.length})`,
        cfmX + cfmW / 2,
        btnY + btnH / 2
      );
      if (rerollSelectedIndices.length > 0) {
        regions.push({
          id: "btn_reroll_confirm",
          shape: "rect",
          x: cfmX,
          y: btnY,
          width: cfmW,
          height: btnH,
        });
      }

      drawRoundedRect(ctx, cnlX, btnY, cnlW, btnH, 6);
      ctx.fillStyle = "#1e293b";
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText("Huỷ", cnlX + cnlW / 2, btnY + btnH / 2);
      regions.push({
        id: "btn_reroll_cancel",
        shape: "rect",
        x: cnlX,
        y: btnY,
        width: cnlW,
        height: btnH,
      });
    } else {
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isMyTurn ? "#fde047" : "#93c5fd";
      ctx.font = "900 9.5px system-ui, sans-serif";
      const leftTxt =
        view.step === "BriefingStep"
          ? "Thảo luận"
          : view.step === "MatchOver"
            ? view.outcome === "victory"
              ? "Hạ cánh OK"
              : "Thất bại"
            : isMyTurn
              ? "Lượt bạn"
              : `Chờ ${activeSeatObj?.displayName ?? "đồng đội"}`;
      ctx.fillText(leftTxt, pad + 8, statusY + portraitStatusH / 2, 92);

      const summaryPills = checklistItems
        .slice(1)
        .map((it) => `${it.ok ? "✓" : ""}${it.shortLabel}`)
        .join(" • ");
      ctx.textAlign = "right";
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 8.8px system-ui, sans-serif";
      ctx.fillText(
        summaryPills,
        w - pad - 8,
        statusY + portraitStatusH / 2,
        Math.max(120, w - pad * 2 - 102)
      );
    }

    const ty = h - portraitTrayH - pad;
    const dockAvailW = w - pad * 3;
    const viewerIsCopilot = copilotSeat.seatNo === view.viewerSeatNo;
    const viewerIsPilot = pilotSeat.seatNo === view.viewerSeatNo;
    const pilotW = viewerIsPilot
      ? Math.round(dockAvailW * 0.57)
      : viewerIsCopilot
        ? Math.round(dockAvailW * 0.43)
        : Math.round(dockAvailW * 0.5);
    const copilotW = dockAvailW - pilotW;

    drawSeatTray(pilotSeat, pad, ty, pilotW, portraitTrayH, false, true);
    drawSeatTray(
      copilotSeat,
      pad * 2 + pilotW,
      ty,
      copilotW,
      portraitTrayH,
      false,
      true
    );
  }

  // =========================================================================
  // 5B. MANUAL COFFEE (±1) FLOATING ADJUSTER BAR (ALL SLOTS SUPPORTED!)
  // =========================================================================
  if (
    isMyTurn &&
    !rerollMode &&
    selectedDieIndex !== null &&
    mySeat &&
    view.coffeeTokens > 0
  ) {
    const rawVal = mySeat.dice[selectedDieIndex];
    if (typeof rawVal === "number") {
      const effVal = Math.min(6, Math.max(1, rawVal + coffeeDelta));
      const canDec =
        Math.abs(coffeeDelta - 1) <= view.coffeeTokens && rawVal + coffeeDelta - 1 >= 1;
      const canInc =
        Math.abs(coffeeDelta + 1) <= view.coffeeTokens && rawVal + coffeeDelta + 1 <= 6;

      const barH = 30;
      const barW = coffeeDelta !== 0 ? 238 : 204;
      const centerX = boardX + boardW / 2;
      const barX = Math.max(pad, Math.min(w - barW - pad, centerX - barW / 2));
      const barY =
        layoutMode === "portrait"
          ? Math.max(pad + 60, h - portraitTrayH - pad - barH - 6)
          : Math.min(h - barH - pad, boardY + boardH - barH - 4);

      drawRoundedRect(ctx, barX, barY, barW, barH, 10);
      ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const btnSize = 24;
      const decX = barX + 4;
      const decY = barY + 3;
      drawRoundedRect(ctx, decX, decY, btnSize, btnSize, 6);
      ctx.fillStyle = canDec ? "#f59e0b" : "#334155";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = canDec ? "#0f172a" : "#64748b";
      ctx.font = "900 11px system-ui, sans-serif";
      ctx.fillText("-1", decX + btnSize / 2, decY + btnSize / 2);
      if (canDec) {
        regions.push({
          id: "btn_coffee_dec",
          shape: "rect",
          x: decX,
          y: decY,
          width: btnSize,
          height: btnSize,
        });
      }

      const incX = barX + (coffeeDelta !== 0 ? barW - 64 : barW - 28);
      drawRoundedRect(ctx, incX, decY, btnSize, btnSize, 6);
      ctx.fillStyle = canInc ? "#f59e0b" : "#334155";
      ctx.fill();
      ctx.fillStyle = canInc ? "#0f172a" : "#64748b";
      ctx.fillText("+1", incX + btnSize / 2, decY + btnSize / 2);
      if (canInc) {
        regions.push({
          id: "btn_coffee_inc",
          shape: "rect",
          x: incX,
          y: decY,
          width: btnSize,
          height: btnSize,
        });
      }

      const midX = (decX + btnSize + incX) / 2;
      ctx.fillStyle = coffeeDelta !== 0 ? "#fde047" : "#f8fafc";
      ctx.font = "800 10.5px system-ui, sans-serif";
      ctx.fillText(
        coffeeDelta !== 0
          ? `Cà phê: ${rawVal} -> ${effVal}`
          : `Cà phê (${view.coffeeTokens}): ${rawVal}`,
        midX,
        barY + barH / 2,
        incX - (decX + btnSize) - 6
      );

      if (coffeeDelta !== 0) {
        const rstX = barX + barW - 36;
        const rstW = 32;
        drawRoundedRect(ctx, rstX, decY, rstW, btnSize, 6);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "800 10px system-ui, sans-serif";
        ctx.fillText("Gốc", rstX + rstW / 2, decY + btnSize / 2);
        regions.push({
          id: "btn_coffee_reset",
          shape: "rect",
          x: rstX,
          y: decY,
          width: rstW,
          height: btnSize,
        });
      }
      ctx.textAlign = "left";
    }
  }

  // =========================================================================
  // 6. BRIEFING / MATCH-OVER OVERLAY BANNER (RESPONSIVE FOR SHORT LANDSCAPE!)
  // =========================================================================
  if (view.step === "BriefingStep") {
    const compactOverlay = h < 380 || w < 420;
    const bw = Math.min(410, w - 24);
    const bh = compactOverlay ? 98 : 114;
    const bx0 = (w - bw) / 2;
    const by0 = (h - bh) / 2;

    drawRoundedRect(ctx, bx0, by0, bw, bh, 16);
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde047";
    ctx.font = `900 ${compactOverlay ? 11.5 : 13}px system-ui, sans-serif`;
    ctx.fillText(
      `THẢO LUẬN CHIẾN THUẬT • VÒNG ${view.roundNumber} (${view.altitude * 1000} FT)`,
      w / 2,
      by0 + (compactOverlay ? 20 : 24),
      bw - 20
    );
    ctx.fillStyle = "#cbd5e1";
    ctx.font = `600 ${compactOverlay ? 10 : 11}px system-ui, sans-serif`;
    ctx.fillText(
      "Trao đổi kế hoạch qua Chat — khi tung xúc xắc sẽ im lặng vô tuyến!",
      w / 2,
      by0 + (compactOverlay ? 40 : 48),
      bw - 20
    );

    const viewerReady = mySeat?.readyForRoll ?? false;
    if (mySeat && !viewerReady) {
      const btnW = Math.min(210, bw - 32);
      const btnH = compactOverlay ? 32 : 34;
      const btnX = w / 2 - btnW / 2;
      const btnY = by0 + (compactOverlay ? 56 : 66);
      const isHov = hoveredId === "btn_ready";
      drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 10);
      ctx.fillStyle = isHov ? "#38bdf8" : "#0284c7";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 12px system-ui, sans-serif";
      ctx.fillText("Sẵn Sàng Tung Xúc Xắc", w / 2, btnY + btnH / 2);
      regions.push({
        id: "btn_ready",
        shape: "rect",
        x: btnX,
        y: btnY,
        width: btnW,
        height: btnH,
      });
    } else {
      ctx.fillStyle = "#4ade80";
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText("✓ Đang chờ đồng đội xác nhận...", w / 2, by0 + bh - 24);
    }
  } else if (view.step === "MatchOver") {
    const compactOverlay = h < 380 || w < 420;
    const isWin = view.outcome === "victory";
    const bw = Math.min(460, w - 24);
    ctx.font = `600 ${compactOverlay ? 11 : 12}px system-ui, sans-serif`;
    const reasonLines = wrapCanvasText(
      ctx,
      view.outcomeReasonVi ?? "",
      bw - 28,
      5
    );
    const lineH = compactOverlay ? 14.5 : 16.5;
    const headerH = compactOverlay ? 44 : 52;
    const footerH = isHost ? (compactOverlay ? 46 : 52) : compactOverlay ? 14 : 18;
    const bh = headerH + Math.max(1, reasonLines.length) * lineH + footerH;
    const bx0 = (w - bw) / 2;
    const by0 = (h - bh) / 2;

    drawRoundedRect(ctx, bx0, by0, bw, bh, 18);
    ctx.fillStyle = isWin
      ? "rgba(6, 78, 59, 0.96)"
      : "rgba(127, 29, 29, 0.96)";
    ctx.fill();
    ctx.strokeStyle = isWin ? "#4ade80" : "#f87171";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isWin ? "#86efac" : "#fca5a5";
    ctx.font = `900 ${compactOverlay ? 15.5 : 19}px system-ui, sans-serif`;
    ctx.fillText(
      isWin ? "HẠ CÁNH AN TOÀN! CHIẾN THẮNG!" : "CHUYẾN BAY THẤT BẠI!",
      w / 2,
      by0 + (compactOverlay ? 24 : 28),
      bw - 24
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = `600 ${compactOverlay ? 11 : 12}px system-ui, sans-serif`;
    reasonLines.forEach((ln, idx) => {
      ctx.fillText(ln, w / 2, by0 + headerH + idx * lineH + lineH / 2, bw - 24);
    });

    if (isHost) {
      const btnW = Math.min(190, bw - 36);
      const btnH = compactOverlay ? 30 : 34;
      const btnX = w / 2 - btnW / 2;
      const btnY = by0 + bh - btnH - (compactOverlay ? 10 : 12);
      const isHov = hoveredId === "btn_rematch";
      drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 10);
      ctx.fillStyle = isHov ? "#fde047" : "#f59e0b";
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.font = "900 12px system-ui, sans-serif";
      ctx.fillText("Bay Lại Ván Mới", w / 2, btnY + btnH / 2);
      regions.push({
        id: "btn_rematch",
        shape: "rect",
        x: btnX,
        y: btnY,
        width: btnW,
        height: btnH,
      });
    }
  }
}
