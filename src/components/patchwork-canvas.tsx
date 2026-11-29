"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawPatchworkBackground2D,
  drawPatchworkIcon2D,
  drawPatchworkPolyomino2D,
  drawPatchworkPriceTag2D,
  drawPatchworkQuiltBoard2D,
  drawPatchworkTimeBoard2D,
  getFixedPatchRingLayout,
  getPatchworkMatchBg,
  getPatchworkPriceTagImg,
  getPatchworkQuiltBoardImg,
  getPatchworkSpritesAtlas,
  getPatchworkTimeBoardImg,
  getQuiltBoardInnerMetrics,
  getTimeBoardSpaceRect,
} from "@/canvas/patchwork-art";
import { PatchworkFxEngine, playPatchworkSfx } from "@/canvas/patchwork-fx";
import {
  canFitPatchAnywhere,
  canPlaceCellsOnQuilt,
  getPatchBoundingBox,
  PATCHWORK_BOARD_SIZE,
  PATCHWORK_BUTTON_MARKERS,
  PATCHWORK_LEATHER_MARKERS,
  PATCHWORK_PATCH_MAP,
  PATCHWORK_THEME_META,
  PATCHWORK_TRACK_LAST,
  transformPatchCells,
  type PatchworkCommand,
  type PatchworkPlayerView,
  type PatchworkThemeId,
} from "@/cartridges/patchwork";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

export interface PatchworkSelectionState {
  ringOffset: 0 | 1 | 2;
  rotation: 0 | 1 | 2 | 3;
  flipped: boolean;
  anchorRow: number | null;
  anchorCol: number | null;
}

export interface PatchworkCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: PatchworkPlayerView | null;
  theme?: PatchworkThemeId;
  soundEnabled: boolean;
  selection: PatchworkSelectionState | null;
  onChangeSelection: (next: PatchworkSelectionState | null) => void;
  onDispatchCommand: (cmd: PatchworkCommand) => void;
}

interface QuiltBoardMetricsRef {
  gx: number;
  gy: number;
  innerSize: number;
  cellSize: number;
}

export function PatchworkCanvas({
  mode,
  lobbySeats,
  viewerSeatNo,
  playerView,
  theme = "classic",
  soundEnabled,
  selection,
  onChangeSelection,
  onDispatchCommand,
}: PatchworkCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const fxRef = useRef<PatchworkFxEngine>(new PatchworkFxEngine());

  // Smooth Time Token & Neutral Pawn interpolation across spaces
  const animTrackRef = useRef<{ p0: number; p1: number }>({ p0: 0, p1: 0 });
  const animPawnRef = useRef<{ x: number; y: number; initialized: boolean }>({
    x: 0,
    y: 0,
    initialized: false,
  });
  const lastEffectSeqRef = useRef<number>(0);

  // Live hover state on viewer's 9x9 quilt & upcoming ring tiles
  const hoverCellRef = useRef<{ row: number; col: number } | null>(null);
  const hoveredRingRef = useRef<{
    offset: number;
    patchId: string;
    x: number;
    y: number;
  } | null>(null);

  const viewerBoardRectRef = useRef<QuiltBoardMetricsRef | null>(null);
  const oppBoardRectRef = useRef<QuiltBoardMetricsRef | null>(null);
  const viewerHudRef = useRef<{ x: number; y: number } | null>(null);
  const oppHudRef = useRef<{ x: number; y: number } | null>(null);
  const ringSlotCentersRef = useRef<{ cx: number; cy: number; slotW: number }[]>([]);
  const prevNeutralSlotRef = useRef<number | null>(null);
  const timeBoardRectRef = useRef<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  const stateRef = useRef({
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    theme,
    soundEnabled,
    selection,
    onChangeSelection,
    onDispatchCommand,
  });

  useEffect(() => {
    const activeTheme: PatchworkThemeId =
      playerView?.config?.theme ?? theme ?? "classic";
    stateRef.current = {
      mode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      theme: activeTheme,
      soundEnabled,
      selection,
      onChangeSelection,
      onDispatchCommand,
    };

    if (mode !== "match" || !playerView) {
      lastEffectSeqRef.current = 0;
      animTrackRef.current = { p0: 0, p1: 0 };
      animPawnRef.current = { x: 0, y: 0, initialized: false };
      prevNeutralSlotRef.current = null;
      fxRef.current.reset();
      return;
    }

    if (lastEffectSeqRef.current === 0 && !playerView.lastEffect) {
      animTrackRef.current = {
        p0: playerView.seats[0].timePos,
        p1: playerView.seats[1].timePos,
      };
      prevNeutralSlotRef.current =
        playerView.neutralSlot ??
        (playerView.fixedRing?.length ?? playerView.ring.length);
    }

    const eff = playerView.lastEffect;
    if (eff && eff.seq !== lastEffectSeqRef.current) {
      lastEffectSeqRef.current = eff.seq;
      const now = performance.now();
      const fx = fxRef.current;
      const themeMeta =
        PATCHWORK_THEME_META[activeTheme] ?? PATCHWORK_THEME_META.classic;
      const currencyShort =
        activeTheme === "halloween"
          ? "nhãn cầu"
          : activeTheme === "americana"
            ? "nút bạc"
            : "nút";

      const primarySeatIdx =
        viewerSeatNo !== null && playerView.seats[1].seatNo === viewerSeatNo
          ? 1
          : 0;
      const actorSeat =
        playerView.seats.find((s) => s.seatNo === eff.actorSeatNo) ??
        playerView.seats[primarySeatIdx];
      const actorIsPrimary =
        playerView.seats[primarySeatIdx].seatNo === eff.actorSeatNo;
      const actorAccent =
        actorSeat.colorIndex === 0 ? themeMeta.p1Accent : themeMeta.p2Accent;
      const targetBoard = actorIsPrimary
        ? viewerBoardRectRef.current
        : oppBoardRectRef.current;
      const targetHud = actorIsPrimary
        ? viewerHudRef.current
        : oppHudRef.current;
      const tb = timeBoardRectRef.current;

      const curNeutralSlot =
        playerView.neutralSlot ??
        (playerView.fixedRing?.length ?? playerView.ring.length);
      const prevNeutralSlot = prevNeutralSlotRef.current;
      prevNeutralSlotRef.current = curNeutralSlot;

      const canvas = canvasRef.current;
      const dpr = window.devicePixelRatio || 1;
      const cw = canvas ? canvas.width / dpr : 900;
      const ch = canvas ? canvas.height / dpr : 620;

      // 1. Neutral Pawn Glide Path & Landing Ripple when a patch is bought
      if (
        eff.kind === "BUY_PATCH" &&
        prevNeutralSlot !== null &&
        prevNeutralSlot !== curNeutralSlot &&
        ringSlotCentersRef.current.length > 0
      ) {
        const oldPt = ringSlotCentersRef.current[prevNeutralSlot];
        const newPt = ringSlotCentersRef.current[curNeutralSlot];
        if (oldPt && newPt) {
          fx.spawnPathTrail(
            [
              { x: oldPt.cx, y: oldPt.cy },
              { x: newPt.cx, y: newPt.cy },
            ],
            "#fde047",
            now,
            { lineWidth: 3.2, durationMs: 760 }
          );
          fx.spawnRipple(newPt.cx, newPt.cy, "#fde047", now + 180, {
            startR: 8,
            endR: 38,
            durationMs: 600,
          });
        }
      }

      // 2. Patch Purchase / 1x1 Leather Placement: Flying Patch + Glowing Newly-Sewn Cells + Payment Icons
      if (eff.cells && eff.cells.length > 0 && targetBoard) {
        const pts = eff.cells.map(([r, c]) => ({
          x: targetBoard.gx + (c + 0.5) * targetBoard.cellSize,
          y: targetBoard.gy + (r + 0.5) * targetBoard.cellSize,
        }));
        const cellRects = eff.cells.map(([r, c]) => ({
          x: targetBoard.gx + c * targetBoard.cellSize,
          y: targetBoard.gy + r * targetBoard.cellSize,
          size: targetBoard.cellSize,
        }));

        let minR = Infinity;
        let maxR = -Infinity;
        let minC = Infinity;
        let maxC = -Infinity;
        for (const [r, c] of eff.cells) {
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
        }
        const destCenterX =
          targetBoard.gx + ((minC + maxC + 1) / 2) * targetBoard.cellSize;
        const destCenterY =
          targetBoard.gy + ((minR + maxR + 1) / 2) * targetBoard.cellSize;

        if (eff.kind === "BUY_PATCH") {
          const boughtSlot = ringSlotCentersRef.current[curNeutralSlot];
          const patchDef = eff.patchId
            ? PATCHWORK_PATCH_MAP[eff.patchId]
            : null;
          const localCells: [number, number][] = eff.cells.map(([r, c]) => [
            r - minR,
            c - minC,
          ]);

          // Fly the exact polyomino patch from its fixed ring slot onto the buyer's 9x9 quilt!
          if (boughtSlot && eff.fabric) {
            fx.spawnFlyingPatch({
              fromX: boughtSlot.cx,
              fromY: boughtSlot.cy,
              toX: destCenterX,
              toY: destCenterY,
              fromCellS: Math.max(12, Math.min(24, boughtSlot.slotW * 0.28)),
              toCellS: targetBoard.cellSize,
              cells: localCells,
              fabric: eff.fabric,
              income: patchDef?.income ?? 0,
              theme: activeTheme,
              startMs: now,
              durationMs: 480,
            });

            // Fly payment buttons from buyer's HUD to the bought patch slot!
            if (eff.buttonsSpent > 0 && targetHud) {
              fx.spawnFlyingIcons({
                kind: "button",
                theme: activeTheme,
                fromX: targetHud.x,
                fromY: targetHud.y,
                toX: boughtSlot.cx,
                toY: boughtSlot.cy,
                count: Math.min(6, eff.buttonsSpent),
                startMs: now,
                size: 16,
                staggerMs: 45,
                durationMs: 440,
                arcHeight: 42,
              });
              fx.spawnFloatingText(
                now,
                `-${eff.buttonsSpent} ${currencyShort}`,
                "#fb7185",
                targetHud.x,
                targetHud.y + 8,
                { bgHex: "rgba(69, 10, 10, 0.94)" }
              );
            }
          }

          fx.spawnCellPulse(cellRects, actorAccent, now + 260, 1250);
          fx.spawnRipple(destCenterX, destCenterY, "#fde047", now + 320, {
            startR: 10,
            endR: Math.max(38, targetBoard.cellSize * 1.8),
          });
          fx.spawnFloatingText(
            now + 240,
            patchDef && patchDef.income > 0
              ? `KHÂU +${eff.cells.length} Ô (+${patchDef.income} thu)`
              : `KHÂU +${eff.cells.length} Ô`,
            "#86efac",
            destCenterX,
            destCenterY - 8,
            { bgHex: "rgba(6, 78, 59, 0.94)" }
          );
        } else {
          // PLACE_LEATHER
          fx.spawnCellPulse(cellRects, "#fbbf24", now, 1300);
          fx.spawnRipple(destCenterX, destCenterY, "#fbbf24", now, {
            startR: 8,
            endR: Math.max(34, targetBoard.cellSize * 1.6),
          });
          fx.spawnFloatingText(
            now,
            `KHÂU ${themeMeta.specialPatchVi.toUpperCase()}`,
            "#fde047",
            destCenterX,
            destCenterY - 8,
            { bgHex: "rgba(69, 26, 3, 0.95)" }
          );
        }

        fx.spawnSewSparks(
          pts,
          eff.kind === "PLACE_LEATHER"
            ? ["#fde047", "#f59e0b", "#fef3c7", "#ffffff"]
            : ["#fde047", "#38bdf8", "#fb7185", "#4ade80"]
        );
        fx.triggerShake(now, eff.sevenBySevenEarned ? 12 : 4, 240);
      }

      // 3. Spiral Time Board Step-by-Step Trail + Milestone Ripples + Flying Currency / 1x1 Patches
      if (tb && eff.toPos > eff.fromPos) {
        const trailPts: { x: number; y: number }[] = [];
        for (let s = eff.fromPos; s <= eff.toPos; s++) {
          const sp = getTimeBoardSpaceRect(
            tb.x,
            tb.y,
            tb.w,
            tb.h,
            s,
            activeTheme
          );
          trailPts.push({ x: sp.cx, y: sp.cy });
        }
        fx.spawnPathTrail(trailPts, actorAccent, now, {
          lineWidth: 4.5,
          durationMs: 1050,
        });

        const endSp = getTimeBoardSpaceRect(
          tb.x,
          tb.y,
          tb.w,
          tb.h,
          eff.toPos,
          activeTheme
        );
        fx.spawnRipple(endSp.cx, endSp.cy, actorAccent, now + 220, {
          startR: 6,
          endR: 28,
          durationMs: 560,
        });

        const stepsMoved = eff.toPos - eff.fromPos;
        if (eff.kind === "ADVANCE") {
          fx.spawnFloatingText(
            now,
            `TIẾN +${stepsMoved} Ô`,
            "#93c5fd",
            endSp.cx,
            endSp.cy - 14,
            { bgHex: "rgba(15, 23, 42, 0.94)" }
          );
        } else if (eff.kind === "BUY_PATCH") {
          fx.spawnFloatingText(
            now + 140,
            `+${stepsMoved} THỜI GIAN`,
            "#fde047",
            endSp.cx,
            endSp.cy - 14,
            { bgHex: "rgba(30, 27, 75, 0.92)", durationMs: 1100 }
          );
        }

        // Crossed Button Income milestones -> ripple + fly currency to HUD
        for (const m of PATCHWORK_BUTTON_MARKERS) {
          if (eff.fromPos < m && eff.toPos >= m) {
            const mSp = getTimeBoardSpaceRect(
              tb.x,
              tb.y,
              tb.w,
              tb.h,
              m,
              activeTheme
            );
            fx.spawnRipple(mSp.cx, mSp.cy, "#60a5fa", now + 180, {
              startR: 6,
              endR: 34,
            });
            if (eff.incomeTriggered > 0 && targetHud) {
              fx.spawnFlyingIcons({
                kind: "button",
                theme: activeTheme,
                fromX: mSp.cx,
                fromY: mSp.cy,
                toX: targetHud.x,
                toY: targetHud.y,
                count: Math.min(7, eff.incomeTriggered),
                startMs: now + 160,
                size: 19,
                staggerMs: 55,
                durationMs: 600,
                arcHeight: 62,
              });
            }
          }
        }

        // Crossed 1x1 Special Patch milestones -> fly glowing 1x1 icon to buyer's quilt!
        if (eff.leatherClaimed > 0 && targetBoard) {
          for (const lm of PATCHWORK_LEATHER_MARKERS) {
            if (eff.fromPos < lm && eff.toPos >= lm) {
              const lSp = getTimeBoardSpaceRect(
                tb.x,
                tb.y,
                tb.w,
                tb.h,
                lm,
                activeTheme
              );
              fx.spawnRipple(lSp.cx, lSp.cy, "#fbbf24", now + 140, {
                startR: 6,
                endR: 38,
              });
              fx.spawnFlyingIcons({
                kind: "leather",
                theme: activeTheme,
                fromX: lSp.cx,
                fromY: lSp.cy,
                toX: targetBoard.gx + targetBoard.innerSize * 0.5,
                toY: targetBoard.gy + targetBoard.innerSize * 0.5,
                count: 1,
                startMs: now + 180,
                size: 26,
                durationMs: 680,
                arcHeight: 74,
              });
            }
          }
        }

        // ADVANCE movement currency flying from Time Board -> Player HUD
        if (eff.buttonsGained > 0) {
          fx.spawnButtonShower(
            endSp.cx,
            endSp.cy,
            Math.max(6, eff.buttonsGained * 2),
            activeTheme
          );
          if (eff.kind === "ADVANCE" && targetHud) {
            fx.spawnFlyingIcons({
              kind: "button",
              theme: activeTheme,
              fromX: endSp.cx,
              fromY: endSp.cy,
              toX: targetHud.x,
              toY: targetHud.y,
              count: Math.min(7, eff.buttonsGained),
              startMs: now + 120,
              size: 18,
              staggerMs: 55,
              durationMs: 560,
              arcHeight: 54,
            });
          }
          if (targetHud) {
            fx.spawnFloatingText(
              now + 280,
              `+${eff.buttonsGained} ${currencyShort}`,
              "#4ade80",
              targetHud.x,
              targetHud.y - 8,
              { bgHex: "rgba(6, 78, 59, 0.94)" }
            );
          }
        }
      }

      // 4. Punchy Comic Action Banners & Sound Effects
      if (eff.sevenBySevenEarned) {
        if (soundEnabled) playPatchworkSfx("bonus7");
        fx.spawnStamp(
          now,
          "HOÀN THÀNH 7×7! (+7 ĐIỂM)",
          "#fde047",
          cw * 0.5,
          ch * 0.28,
          {
            subtitle: eff.messageVi,
            bgHex: "rgba(113, 63, 18, 0.96)",
            durationMs: 2400,
          }
        );
      } else if (eff.incomeTriggered > 0) {
        if (soundEnabled) playPatchworkSfx("income");
        const curLabel = themeMeta.currencyVi.toUpperCase();
        fx.spawnStamp(
          now,
          `THU HOẠCH +${eff.incomeTriggered} ${curLabel}!`,
          activeTheme === "halloween" ? "#c084fc" : "#60a5fa",
          cw * 0.5,
          ch * 0.24,
          {
            subtitle: eff.messageVi,
            bgHex: "rgba(15, 23, 42, 0.95)",
            durationMs: 1950,
          }
        );
      } else if (eff.leatherClaimed > 0) {
        if (soundEnabled) playPatchworkSfx("leather");
        const spLabel = themeMeta.specialPatchVi.toUpperCase();
        fx.spawnStamp(
          now,
          `NHẶT ${spLabel}!`,
          activeTheme === "halloween" ? "#fb923c" : "#fbbf24",
          cw * 0.5,
          ch * 0.24,
          {
            subtitle: actorIsPrimary
              ? "Hãy chạm 1 ô trống trên chăn 9×9 để khâu ngay!"
              : `${actorSeat.displayName} nhận ${themeMeta.specialPatchVi}!`,
            bgHex: "rgba(69, 26, 3, 0.96)",
            durationMs: 1950,
          }
        );
      } else if (eff.kind === "BUY_PATCH" || eff.kind === "PLACE_LEATHER") {
        if (soundEnabled) playPatchworkSfx("sew");
        if (!actorIsPrimary) {
          fx.spawnStamp(
            now,
            eff.kind === "BUY_PATCH"
              ? `${actorSeat.displayName.toUpperCase()} MUA VẢI`
              : `${actorSeat.displayName.toUpperCase()} ĐẶT 1×1`,
            actorAccent,
            cw * 0.5,
            ch * 0.14,
            {
              subtitle: eff.messageVi,
              bgHex: "rgba(15, 23, 42, 0.92)",
              durationMs: 1550,
            }
          );
        }
      } else if (eff.kind === "ADVANCE") {
        if (soundEnabled) playPatchworkSfx("advance");
        if (!actorIsPrimary) {
          fx.spawnStamp(
            now,
            `${actorSeat.displayName.toUpperCase()} TIẾN LÊN (+${eff.buttonsGained} ${currencyShort.toUpperCase()})`,
            "#60a5fa",
            cw * 0.5,
            ch * 0.14,
            {
              subtitle: eff.messageVi,
              bgHex: "rgba(15, 23, 42, 0.92)",
              durationMs: 1550,
            }
          );
        }
      }
    }
  }, [
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    theme,
    soundEnabled,
    selection,
    onChangeSelection,
    onDispatchCommand,
  ]);

  // Keyboard shortcuts: R = rotate 90°, F = flip, Escape = deselect
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const cur = stateRef.current;
      if (cur.mode !== "match" || !cur.selection) return;

      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (cur.soundEnabled) playPatchworkSfx("rotate");
        cur.onChangeSelection({
          ...cur.selection,
          rotation: ((cur.selection.rotation + 1) % 4) as 0 | 1 | 2 | 3,
        });
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        if (cur.soundEnabled) playPatchworkSfx("rotate");
        cur.onChangeSelection({
          ...cur.selection,
          flipped: !cur.selection.flipped,
        });
      } else if (e.key === "Escape") {
        cur.onChangeSelection(null);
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

    // Preload all Patchwork visual assets immediately (all 3 themes)
    getPatchworkMatchBg();
    getPatchworkTimeBoardImg("classic");
    getPatchworkTimeBoardImg("americana");
    getPatchworkTimeBoardImg("halloween");
    getPatchworkQuiltBoardImg();
    getPatchworkPriceTagImg();
    getPatchworkSpritesAtlas();

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(200, Math.floor(rect.width * dpr));
      canvas.height = Math.max(180, Math.floor(rect.height * dpr));
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    window.addEventListener("resize", resize);

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const fonts = getCanvasFontFamilies();
      const {
        mode: curMode,
        lobbySeats: curLobbySeats,
        viewerSeatNo: curViewerSeatNo,
        playerView: pv,
        theme: curTheme,
        selection: curSel,
      } = stateRef.current;
      const themeMeta = PATCHWORK_THEME_META[curTheme] ?? PATCHWORK_THEME_META.classic;

      const fx = fxRef.current;
      fx.update(dt);
      const shake = fx.getShakeOffset(now);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.translate(shake.dx, shake.dy);

      // 1. Artisan Tailor Workbench Illustrated Background
      drawPatchworkBackground2D(ctx, width, height);

      const newHitRegions: HitRegion[] = [];

      // 2. Lobby Showcase Screen (responsive across desktop, portrait phone, and short landscape phone)
      if (curMode === "lobby" || !pv) {
        const isNarrow = width < 560;
        const isShortScreen = height < 510;

        if (!isShortScreen) {
          const boxW = Math.min(width - 20, isNarrow ? 400 : 540);
          const boxH = Math.max(
            132,
            Math.min(height * 0.34, isNarrow ? 168 : 220)
          );
          const boxX = (width - boxW) / 2;
          const boxY = Math.max(10, Math.min(height * 0.045, 36));

          ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
          drawRoundedRect(ctx, boxX + 4, boxY + 5, boxW, boxH, 18);
          ctx.fill();

          drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 18);
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          ctx.fill();
          ctx.strokeStyle =
            curTheme === "halloween"
              ? "#a855f7"
              : curTheme === "americana"
                ? "#38bdf8"
                : "#f59e0b";
          ctx.lineWidth = 3;
          ctx.stroke();

          // Live preview of the selected Spiral Time Board
          const previewBoard = getPatchworkTimeBoardImg(curTheme);
          const boardPreviewSize = Math.max(
            84,
            Math.min(isNarrow ? 116 : 176, boxH - 24)
          );
          const boardPreviewX = boxX + 14;
          const boardPreviewY = boxY + (boxH - boardPreviewSize) / 2;

          const rightAreaX = boardPreviewX + boardPreviewSize + 12;
          const rightAreaW = Math.max(100, boxX + boxW - rightAreaX - 14);
          const rightCx = rightAreaX + rightAreaW / 2;

          // Draw crisp square preview of the selected Theme Time Board
          ctx.save();
          drawRoundedRect(
            ctx,
            boardPreviewX,
            boardPreviewY,
            boardPreviewSize,
            boardPreviewSize,
            12
          );
          ctx.clip();
          if (
            previewBoard &&
            previewBoard.complete &&
            previewBoard.naturalWidth > 0
          ) {
            ctx.drawImage(
              previewBoard,
              boardPreviewX,
              boardPreviewY,
              boardPreviewSize,
              boardPreviewSize
            );
          } else {
            ctx.fillStyle = "#1e293b";
            ctx.fillRect(
              boardPreviewX,
              boardPreviewY,
              boardPreviewSize,
              boardPreviewSize
            );
          }
          ctx.restore();
          drawRoundedRect(
            ctx,
            boardPreviewX,
            boardPreviewY,
            boardPreviewSize,
            boardPreviewSize,
            12
          );
          ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 ${isNarrow ? 14 : 20}px ${fonts.mono}`;
          ctx.fillText("PATCHWORK", rightCx, boxY + (isNarrow ? 24 : 32));

          ctx.fillStyle = "#e2e8f0";
          ctx.font = `bold ${isNarrow ? 9.5 : 12}px ${fonts.sans}`;
          ctx.fillText(
            isNarrow
              ? themeMeta.nameVi
              : `${themeMeta.nameVi} • ${themeMeta.subtitleVi}`,
            rightCx,
            boxY + (isNarrow ? 44 : 56)
          );

          // Themed polyomino showcase strip
          const stripY = boxY + boxH * 0.6;
          const demoPatches = ["p04", "p10", "p21"];
          const demoStep = Math.min(80, Math.max(42, (rightAreaW - 8) / 3));
          const startDx = rightCx - demoStep;
          demoPatches.forEach((pid, idx) => {
            const def = PATCHWORK_PATCH_MAP[pid];
            if (!def) return;
            const bb = getPatchBoundingBox(def.cells);
            const cs = Math.min(
              isNarrow ? 12 : 16,
              Math.floor((isNarrow ? 32 : 42) / Math.max(bb.rows, bb.cols))
            );
            const px = startDx + idx * demoStep - (bb.cols * cs) / 2;
            const py = stripY - (bb.rows * cs) / 2;
            drawPatchworkPolyomino2D(
              ctx,
              px,
              py,
              cs,
              def.cells,
              def.fabric,
              def.income,
              { shadow: true, theme: curTheme }
            );
          });

          // Show themed player tokens + pawn icon strip at bottom of showcase
          const iconY = boxY + boxH - (isNarrow ? 18 : 22);
          const iconKinds = [
            "token_p1",
            "token_p2",
            "pawn",
            "button",
            "leather",
            "bonus7",
          ] as const;
          const iconStep = Math.min(34, (rightAreaW - 8) / iconKinds.length);
          const iconStartX = rightCx - ((iconKinds.length - 1) * iconStep) / 2;
          iconKinds.forEach((ik, idx) => {
            drawPatchworkIcon2D(
              ctx,
              ik,
              iconStartX + idx * iconStep,
              iconY,
              isNarrow ? 15 : 22,
              curTheme
            );
          });
        }

        ctx.restore();
        hitRegionsRef.current = newHitRegions;
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // Step-by-step visible hopping animation along the Spiral Time Board
      const stepTrack = (curVal: number, targetVal: number): number => {
        const diff = targetVal - curVal;
        if (Math.abs(diff) < 0.03) return targetVal;
        const speed = Math.max(8.5, Math.min(20, Math.abs(diff) * 3.1));
        const delta = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
        return curVal + delta;
      };
      animTrackRef.current.p0 = stepTrack(
        animTrackRef.current.p0,
        pv.seats[0].timePos
      );
      animTrackRef.current.p1 = stepTrack(
        animTrackRef.current.p1,
        pv.seats[1].timePos
      );

      // 3. Match Mode Layout — 4 Responsive Breakpoints (Wide 3-Col Desktop, 2-Col Tablet/Laptop, Short Phone Landscape, Portrait Phone)
      const isShortLandscape = height < 520 && width >= 500;
      const isWide3Col =
        !isShortLandscape && width >= 1040 && width / Math.max(1, height) >= 1.5;
      const isPortraitMobile =
        !isShortLandscape &&
        !isWide3Col &&
        (width < 720 || height > width * 1.06);
      const isCompact = isPortraitMobile || isShortLandscape;

      const pad = isShortLandscape ? 4 : isPortraitMobile ? 5 : 10;
      const primaryIdx =
        curViewerSeatNo !== null && pv.seats[1].seatNo === curViewerSeatNo
          ? 1
          : 0;
      const oppIdx = primaryIdx === 0 ? 1 : 0;
      const mySeat = pv.seats[primaryIdx];
      const oppSeat = pv.seats[oppIdx];
      const isMyTurn =
        pv.step !== "Finished" && pv.activeSeatNo === curViewerSeatNo;

      const hudH = isShortLandscape ? 19 : isPortraitMobile ? 21 : 26;

      // Zone rects
      let ringAreaX: number;
      let ringAreaY: number;
      let ringAreaW: number;
      let ringAreaH: number;

      let myBoardSize: number;
      let myBoardX: number;
      let myBoardY: number;
      let oppBoardSize: number;
      let oppBoardX: number;
      let oppBoardY: number;

      if (isWide3Col) {
        // Wide Desktop (16:9 / 16:10 / Big Monitors):
        // Symmetric 3-Column Head-to-Head Duel:
        // Left: Your Hero 9x9 Quilt | Center: Fixed 34-Slot Patch Ring + Spiral Time Board | Right: Opponent 9x9 Quilt
        const zoneGap = 12;
        const fullH = height - pad * 2;
        const usableW = width - pad * 2 - zoneGap * 2;
        const maxSideByW = Math.floor(usableW * 0.255);
        const maxSideByH = fullH - hudH - 6;
        const sideBoardSize = Math.max(200, Math.min(maxSideByW, maxSideByH));
        const sideColW = sideBoardSize;

        myBoardSize = sideBoardSize;
        myBoardX = pad;
        myBoardY =
          pad +
          hudH +
          4 +
          Math.max(0, Math.floor((fullH - hudH - 4 - myBoardSize) / 2));

        ringAreaX = pad + sideColW + zoneGap;
        ringAreaY = pad;
        ringAreaW = Math.max(360, usableW - sideColW * 2);
        ringAreaH = fullH;

        oppBoardSize = sideBoardSize;
        oppBoardX = ringAreaX + ringAreaW + zoneGap;
        oppBoardY = myBoardY;
      } else if (isShortLandscape) {
        // Phone Landscape (e.g., 844x345, 667x320):
        // Left (56%): Fixed Ring + Time Board | Right (44%): BOTH 9x9 Quilts Side-by-Side (zero bottom clipping!)
        const zoneGap = 6;
        const fullH = height - pad * 2;
        const leftW = Math.floor((width - pad * 2 - zoneGap) * 0.56);
        const rightW = width - pad * 2 - zoneGap - leftW;

        ringAreaX = pad;
        ringAreaY = pad;
        ringAreaW = leftW;
        ringAreaH = fullH;

        const rightX = pad + leftW + zoneGap;
        const bGap = 6;
        const availRW = rightW - bGap;
        const maxH = Math.max(88, fullH - hudH - 4);
        myBoardSize = Math.max(
          88,
          Math.min(maxH, Math.floor(availRW * 0.56))
        );
        oppBoardSize = Math.max(
          76,
          Math.min(maxH, availRW - myBoardSize)
        );
        const totalBW = myBoardSize + bGap + oppBoardSize;
        myBoardX = rightX + Math.max(0, Math.floor((rightW - totalBW) / 2));
        myBoardY =
          pad +
          hudH +
          3 +
          Math.max(0, Math.floor((fullH - hudH - 3 - myBoardSize) / 2));
        oppBoardX = myBoardX + myBoardSize + bGap;
        oppBoardY =
          pad +
          hudH +
          3 +
          Math.max(0, Math.floor((fullH - hudH - 3 - oppBoardSize) / 2));
      } else if (!isPortraitMobile) {
        // Standard Desktop / Tablet Landscape (e.g., 960x700, 1024x768):
        // Left (63%): Fixed 34-Slot Patch Ring around Spiral Time Board | Right (37%): Stacked Your Quilt + Opp Quilt
        const zoneGap = 10;
        const leftW = Math.floor((width - pad * 2 - zoneGap) * 0.63);
        const rightW = width - pad * 2 - zoneGap - leftW;
        const fullH = height - pad * 2;

        ringAreaX = pad;
        ringAreaY = pad;
        ringAreaW = leftW;
        ringAreaH = fullH;

        const rightX = pad + leftW + zoneGap;
        const vGap = 10;
        const myZoneH = Math.floor((fullH - vGap) * 0.56);
        const oppZoneH = fullH - vGap - myZoneH;

        myBoardSize = Math.max(
          130,
          Math.min(rightW, myZoneH - hudH - 4)
        );
        myBoardX = rightX + Math.floor((rightW - myBoardSize) / 2);
        myBoardY =
          pad +
          hudH +
          4 +
          Math.max(0, Math.floor((myZoneH - hudH - 4 - myBoardSize) / 2));

        oppBoardSize = Math.max(
          104,
          Math.min(rightW, oppZoneH - hudH - 4)
        );
        oppBoardX = rightX + Math.floor((rightW - oppBoardSize) / 2);
        oppBoardY =
          pad +
          myZoneH +
          vGap +
          hudH +
          4 +
          Math.max(0, Math.floor((oppZoneH - hudH - 4 - oppBoardSize) / 2));
      } else {
        // Portrait Mobile / Portrait Tablet (e.g., 375x680, 430x840, 768x1024):
        // Top (50%): Full-width Fixed Ring + Spiral Time Board
        // Bottom (50%): Large thumb-friendly Your Quilt (63%) + Compact Opponent Quilt (37%)
        const vGap = 6;
        const topH = Math.floor((height - pad * 2 - vGap) * 0.5);
        const botH = height - pad * 2 - vGap - topH;

        ringAreaX = pad;
        ringAreaY = pad;
        ringAreaW = width - pad * 2;
        ringAreaH = topH;

        const botY = pad + topH + vGap;
        const bGap = 6;
        const availW = width - pad * 2 - bGap;
        const maxBotBoardH = Math.max(96, botH - hudH - 4);
        myBoardSize = Math.max(
          110,
          Math.min(maxBotBoardH, Math.floor(availW * 0.63))
        );
        oppBoardSize = Math.max(
          84,
          Math.min(maxBotBoardH, availW - myBoardSize)
        );
        const totalBW = myBoardSize + bGap + oppBoardSize;
        myBoardX = pad + Math.max(0, Math.floor((width - pad * 2 - totalBW) / 2));
        myBoardY =
          botY +
          hudH +
          3 +
          Math.max(0, Math.floor((botH - hudH - 3 - myBoardSize) / 2));
        oppBoardX = myBoardX + myBoardSize + bGap;
        oppBoardY =
          botY +
          hudH +
          3 +
          Math.max(0, Math.floor((botH - hudH - 3 - oppBoardSize) / 2));
      }

      // Compute Fixed 34-slot Staggered Clockwise Ring (Slots 0..32 = 33 fixed tiles, Slot 33 = Start Pawn spot)
      const fixedRing: (string | null)[] =
        pv.fixedRing && pv.fixedRing.length > 0 ? pv.fixedRing : pv.ring;
      const totalSlots = fixedRing.length + 1; // 34 slots for 33 tiles + 1 start pawn spot
      const neutralSlot = Math.max(
        0,
        Math.min(totalSlots - 1, pv.neutralSlot ?? fixedRing.length)
      );

      const ringLayout = getFixedPatchRingLayout(
        ringAreaX,
        ringAreaY,
        ringAreaW,
        ringAreaH,
        totalSlots
      );
      const { slots: ringSlots, inner } = ringLayout;
      ringSlotCentersRef.current = ringSlots.map((sl) => ({
        cx: sl.cx,
        cy: sl.cy,
        slotW: sl.w,
      }));

      // Map each remaining non-null fixed slot to its clockwise distance ahead of the Neutral Pawn (0, 1, 2 = buyable!)
      const slotOrderAhead = new Map<number, number>();
      const buyableSlotIndices: number[] = [];
      let aheadCounter = 0;
      for (let step = 1; step <= totalSlots; step++) {
        const sIdx = (neutralSlot + step) % totalSlots;
        if (sIdx < fixedRing.length && fixedRing[sIdx] !== null) {
          slotOrderAhead.set(sIdx, aheadCounter);
          if (aheadCounter < 3) {
            buyableSlotIndices.push(sIdx);
          }
          aheadCounter++;
        }
      }

      // Subtle dashed clockwise guide loop connecting all 34 fixed tabletop positions
      if (ringSlots.length > 1) {
        ctx.save();
        ctx.strokeStyle = "rgba(251, 191, 36, 0.18)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ringSlots.forEach((sl, idx) => {
          if (idx === 0) ctx.moveTo(sl.cx, sl.cy);
          else ctx.lineTo(sl.cx, sl.cy);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);

        // Bright active clockwise guide arc from Neutral Pawn -> #1 -> #2 -> #3 buyable tiles!
        if (buyableSlotIndices.length > 0) {
          const pawnSl = ringSlots[neutralSlot];
          ctx.strokeStyle = isMyTurn
            ? "rgba(74, 222, 128, 0.72)"
            : "rgba(251, 191, 36, 0.55)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(pawnSl.cx, pawnSl.cy);
          for (const bIdx of buyableSlotIndices) {
            ctx.lineTo(ringSlots[bIdx].cx, ringSlots[bIdx].cy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw faint stitched marker dots at empty (already bought) tabletop spots
      for (let sIdx = 0; sIdx < totalSlots; sIdx++) {
        const isEmptySpot =
          sIdx >= fixedRing.length || fixedRing[sIdx] === null;
        if (isEmptySpot && sIdx !== neutralSlot) {
          const sl = ringSlots[sIdx];
          ctx.save();
          ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
          ctx.beginPath();
          ctx.arc(sl.cx, sl.cy, isCompact ? 2.5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Helper to render one fixed tabletop patch tile (draw upcoming tiles first, then 3 buyable tiles on top!)
      const renderFixedPatchSlot = (sIdx: number) => {
        const pid = fixedRing[sIdx];
        if (!pid) return;
        const patch = PATCHWORK_PATCH_MAP[pid];
        if (!patch) return;

        const sl = ringSlots[sIdx];
        const off = slotOrderAhead.get(sIdx) ?? 99;
        const isBuyable = off < 3;
        const isSelected = isBuyable && curSel?.ringOffset === off;
        const isHoveredFuture =
          !isBuyable && hoveredRingRef.current?.offset === off;
        const canAfford = mySeat.buttons >= patch.cost;
        const canFit = isBuyable ? canFitPatchAnywhere(mySeat.grid, patch) : false;
        const playable =
          isBuyable &&
          isMyTurn &&
          pv.step === "ChooseActionStep" &&
          canAfford &&
          canFit;

        // Register hit region: buyable tiles click to select, future tiles hover to inspect!
        newHitRegions.push({
          id: isBuyable ? `buyable-patch-${off}` : `future-patch-${sIdx}`,
          shape: "rect",
          x: sl.x,
          y: sl.y,
          width: sl.w,
          height: sl.h,
          cursor: playable ? "pointer" : "help",
          data: isBuyable
            ? {
                type: playable ? "select-patch" : "inspect-patch",
                ringOffset: off,
                patchId: pid,
              }
            : { type: "inspect-patch", ringOffset: off, patchId: pid },
        });

        // Full-size Polyomino piece anchored permanently at its fixed slot center
        const previewCells = isSelected
          ? transformPatchCells(patch.cells, curSel.rotation, curSel.flipped)
          : patch.cells;
        const bb = getPatchBoundingBox(previewCells);
        const scaleBoost = isSelected ? 1.2 : isBuyable ? 1.12 : isHoveredFuture ? 1.08 : 1;
        const availPW = Math.max(18, sl.w * scaleBoost);
        const availPH = Math.max(18, sl.h * scaleBoost);
        const pCellS = Math.max(
          isCompact ? 6 : 10,
          Math.min(
            isBuyable ? (isCompact ? 20 : 34) : isCompact ? 16 : 28,
            Math.floor(Math.min(availPW / bb.cols, availPH / bb.rows))
          )
        );
        const drawPW = bb.cols * pCellS;
        const drawPH = bb.rows * pCellS;
        const liftY = isSelected ? -5 : isBuyable ? -2 : isHoveredFuture ? -2 : 0;
        const px = sl.cx - drawPW / 2;
        const py = sl.cy - drawPH / 2 + liftY;

        const glowColor = isSelected
          ? "#fde047"
          : playable
            ? "#4ade80"
            : isHoveredFuture
              ? "#38bdf8"
              : undefined;

        drawPatchworkPolyomino2D(
          ctx,
          px,
          py,
          pCellS,
          previewCells,
          patch.fabric,
          patch.income,
          {
            alpha: isBuyable
              ? playable || isSelected
                ? 1
                : 0.68
              : isHoveredFuture
                ? 1
                : 0.9,
            shadow: true,
            glowColor,
            theme: curTheme,
          }
        );

        // Pin the official folded Price Tag dead-center across the entire fabric tile!
        const tagW = Math.max(
          isCompact ? 28 : 44,
          Math.min(
            isBuyable ? (isCompact ? 46 : 68) : isCompact ? 38 : 60,
            Math.round(Math.max(drawPW * 0.78, sl.w * 0.58))
          )
        );
        const tagH = Math.max(13, Math.round(tagW * (52 / 128)));

        const tagCx = Math.max(
          ringAreaX + tagW / 2 + 2,
          Math.min(ringAreaX + ringAreaW - tagW / 2 - 2, px + drawPW / 2)
        );
        const tagCy = Math.max(
          ringAreaY + tagH / 2 + 2,
          Math.min(ringAreaY + ringAreaH - tagH / 2 - 2, py + drawPH / 2)
        );
        drawPatchworkPriceTag2D(ctx, tagCx, tagCy, tagW, patch.cost, patch.time, {
          unaffordable: isBuyable && !canAfford,
          alpha: isBuyable
            ? playable || isSelected
              ? 1
              : 0.84
            : isHoveredFuture
              ? 1
              : 0.96,
          theme: curTheme,
        });

        // Order pin badge (`1`/`2`/`3` circle pinned to top-left corner of the 3 buyable tiles)
        if (isBuyable) {
          const pinR = isCompact ? 6.5 : 9;
          const pinX = Math.max(ringAreaX + pinR + 2, px + 2);
          const pinY = Math.max(ringAreaY + pinR + 2, py + 2);
          ctx.save();
          ctx.fillStyle = isSelected
            ? "#fde047"
            : playable
              ? "#16a34a"
              : "#334155";
          ctx.strokeStyle = "#090d16";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(pinX, pinY, pinR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isSelected ? "#0f172a" : "#ffffff";
          ctx.font = `900 ${isCompact ? 8 : 10}px ${fonts.mono}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(off + 1), pinX, pinY + 0.5);
          ctx.restore();
        }
      };

      // A1. Draw all non-buyable fixed tiles first
      for (let sIdx = 0; sIdx < fixedRing.length; sIdx++) {
        if (fixedRing[sIdx] !== null && (slotOrderAhead.get(sIdx) ?? 99) >= 3) {
          renderFixedPatchSlot(sIdx);
        }
      }
      // A2. Draw the 3 active buyable tiles on top so they pop clearly
      for (const bIdx of buyableSlotIndices) {
        renderFixedPatchSlot(bIdx);
      }

      // A3. Smoothly glide the Official Themed Neutral Pawn ONLY to the active empty `neutralSlot`!
      if (ringSlots.length > 0) {
        const targetSl = ringSlots[neutralSlot];
        if (!animPawnRef.current.initialized) {
          animPawnRef.current = {
            x: targetSl.cx,
            y: targetSl.cy,
            initialized: true,
          };
        } else {
          const pawnLerp = Math.min(1, dt * 9.5);
          animPawnRef.current.x +=
            (targetSl.cx - animPawnRef.current.x) * pawnLerp;
          animPawnRef.current.y +=
            (targetSl.cy - animPawnRef.current.y) * pawnLerp;
          if (Math.abs(targetSl.cx - animPawnRef.current.x) < 0.5) {
            animPawnRef.current.x = targetSl.cx;
          }
          if (Math.abs(targetSl.cy - animPawnRef.current.y) < 0.5) {
            animPawnRef.current.y = targetSl.cy;
          }
        }

        const pawnX = animPawnRef.current.x;
        const pawnY = animPawnRef.current.y;
        const pawnS = isCompact
          ? 28
          : Math.max(32, Math.min(46, Math.round(ringLayout.slotH * 0.52)));
        const pulseR = pawnS * (0.48 + Math.sin(now * 0.006) * 0.05);

        ctx.save();
        // Glowing golden pedestal halo so you instantly spot the moving Neutral Pawn
        ctx.fillStyle = "rgba(250, 204, 21, 0.24)";
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pawnX, pawnY + pawnS * 0.14, pulseR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Ground shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
        ctx.beginPath();
        ctx.ellipse(
          pawnX,
          pawnY + pawnS * 0.34,
          pawnS * 0.36,
          pawnS * 0.16,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();

        drawPatchworkIcon2D(ctx, "pawn", pawnX, pawnY, pawnS, curTheme);
      }

      // B. Inside the Ring Center: Status Bar + Official Spiral Time Board + Big ADVANCE Button!
      const isTinyCenter = inner.w < 190 || inner.h < 185;
      const stBarH = isTinyCenter ? 18 : isCompact ? 20 : 26;
      const advBarH = isTinyCenter ? 22 : isCompact ? 26 : 36;
      const innerGap = isTinyCenter ? 3 : isCompact ? 4 : 6;
      const availTbH = Math.max(
        56,
        inner.h - stBarH - advBarH - innerGap * 2
      );
      const tbSize = Math.max(56, Math.min(inner.w, availTbH));
      const tbX = inner.x + Math.floor((inner.w - tbSize) / 2);
      const totalInnerBlockH = stBarH + innerGap + tbSize + innerGap + advBarH;
      const blockStartY =
        inner.y + Math.max(0, Math.floor((inner.h - totalInnerBlockH) / 2));

      const stY = blockStartY;
      const tbY = stY + stBarH + innerGap;
      const advY = tbY + tbSize + innerGap;

      timeBoardRectRef.current = { x: tbX, y: tbY, w: tbSize, h: tbSize };

      // Status / Turn / Countdown / 7x7 Bonus Pill right above Spiral Time Board
      const headerW = Math.max(tbSize, Math.min(inner.w, tbSize + 24));
      const headerX = inner.x + Math.floor((inner.w - headerW) / 2);
      drawRoundedRect(ctx, headerX, stY, headerW, stBarH, 7);
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.fill();
      ctx.strokeStyle =
        pv.step === "PlaceLeatherStep"
          ? "#fbbf24"
          : isMyTurn
            ? "#4ade80"
            : "#475569";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      let remSec: number | null = null;
      if (pv.phaseDeadlineMs) {
        remSec = Math.max(0, Math.ceil((pv.phaseDeadlineMs - Date.now()) / 1000));
      }
      const stCy = stY + stBarH / 2;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isMyTurn ? "#86efac" : "#cbd5e1";
      ctx.font = `900 ${isTinyCenter ? 7.5 : isCompact ? 8.5 : 10.5}px ${fonts.mono}`;
      ctx.fillText(
        pv.step === "Finished"
          ? "XONG"
          : pv.step === "PlaceLeatherStep"
            ? isCompact || isTinyCenter
              ? "ĐẶT 1×1!"
              : `ĐẶT ${themeMeta.specialPatchVi.toUpperCase()}!`
            : isMyTurn
              ? "LƯỢT BẠN"
              : isTinyCenter
                ? "ĐỐI THỦ"
                : "LƯỢT ĐỐI THỦ",
        headerX + (isTinyCenter ? 5 : 8),
        stCy
      );

      ctx.textAlign = "center";
      ctx.fillStyle = remSec !== null && remSec <= 8 ? "#fca5a5" : "#fef08a";
      ctx.font = `900 ${isTinyCenter ? 8.5 : isCompact ? 9.5 : 12}px ${fonts.mono}`;
      ctx.fillText(
        pv.step === "Finished" ? "XONG" : remSec !== null ? `${remSec}s` : "--",
        headerX + headerW * (isTinyCenter ? 0.62 : 0.57),
        stCy
      );

      if (headerW >= 130) {
        drawPatchworkIcon2D(
          ctx,
          "bonus7",
          headerX + headerW - (isTinyCenter ? 23 : isCompact ? 30 : 38),
          stCy,
          isTinyCenter ? 12 : isCompact ? 15 : 21,
          curTheme
        );
      }
      ctx.textAlign = "right";
      ctx.fillStyle = pv.sevenBySevenAvailable ? "#fde047" : "#94a3b8";
      ctx.font = `900 ${isTinyCenter ? 7.5 : isCompact ? 8 : 10}px ${fonts.mono}`;
      ctx.fillText(
        pv.sevenBySevenAvailable ? "+7" : "✓7",
        headerX + headerW - (isTinyCenter ? 4 : 7),
        stCy
      );

      // Official Spiral Time Board right in the center of the Patch Ring!
      drawPatchworkTimeBoard2D(
        ctx,
        tbX,
        tbY,
        tbSize,
        tbSize,
        pv,
        now,
        animTrackRef.current
      );

      // Big Tactile ADVANCE (+X nút) Button directly below the Spiral Time Board inside the Ring!
      const advSteps = Math.max(
        0,
        Math.min(PATCHWORK_TRACK_LAST, oppSeat.timePos + 1) - mySeat.timePos
      );
      const canAdvance = isMyTurn && pv.step === "ChooseActionStep";
      if (canAdvance) {
        newHitRegions.push({
          id: "btn-advance-turn",
          shape: "rect",
          x: headerX,
          y: advY,
          width: headerW,
          height: advBarH,
          cursor: "pointer",
          data: { type: "advance" },
        });
      }

      const advGrad = ctx.createLinearGradient(headerX, advY, headerX, advY + advBarH);
      if (canAdvance) {
        advGrad.addColorStop(0, "#2563eb");
        advGrad.addColorStop(1, "#1d4ed8");
      } else {
        advGrad.addColorStop(0, "#1e293b");
        advGrad.addColorStop(1, "#0f172a");
      }
      drawRoundedRect(ctx, headerX, advY, headerW, advBarH, isTinyCenter ? 7 : 10);
      ctx.fillStyle = advGrad;
      ctx.fill();
      ctx.strokeStyle = canAdvance ? "#93c5fd" : "#334155";
      ctx.lineWidth = canAdvance ? 2.2 : 1.3;
      ctx.stroke();

      const advCy = advY + advBarH / 2;
      drawPatchworkIcon2D(
        ctx,
        "button",
        headerX + (isTinyCenter ? 12 : 16),
        advCy,
        isTinyCenter ? 13 : isCompact ? 15 : 21,
        curTheme
      );
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = canAdvance ? "#ffffff" : "#64748b";
      ctx.font = `900 ${isTinyCenter ? 8.5 : isCompact ? 9.5 : 12}px ${fonts.mono}`;
      const advCurrencyShort =
        curTheme === "halloween"
          ? "NHÃN CẦU"
          : curTheme === "americana"
            ? "NÚT BẠC"
            : "NÚT";
      ctx.fillText(
        headerW < 155
          ? `TIẾN (+${advSteps})`
          : `TIẾN LÊN (+${advSteps} ${advCurrencyShort})`,
        headerX + headerW * 0.54,
        advCy + 0.5
      );

      // C. Right/Bottom Zone: Official 9x9 Linen Quilt Boards + Player HUD Bars
      const myMetrics = getQuiltBoardInnerMetrics(myBoardX, myBoardY, myBoardSize);
      const oppMetrics = getQuiltBoardInnerMetrics(oppBoardX, oppBoardY, oppBoardSize);
      viewerBoardRectRef.current = {
        gx: myMetrics.gx,
        gy: myMetrics.gy,
        innerSize: myMetrics.innerSize,
        cellSize: myMetrics.cellSize,
      };
      oppBoardRectRef.current = {
        gx: oppMetrics.gx,
        gy: oppMetrics.gy,
        innerSize: oppMetrics.innerSize,
        cellSize: oppMetrics.cellSize,
      };

      const drawSeatHud = (
        bx: number,
        by: number,
        bw: number,
        seat: typeof mySeat,
        isViewerSide: boolean
      ) => {
        const isActive = pv.activeSeatNo === seat.seatNo && pv.step !== "Finished";
        const isWinner = pv.winnerSeatNos.includes(seat.seatNo);
        drawRoundedRect(ctx, bx, by, bw, hudH, 8);
        ctx.fillStyle = isWinner
          ? "rgba(133, 77, 14, 0.92)"
          : isActive
            ? "rgba(30, 41, 59, 0.96)"
            : "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.strokeStyle = isWinner
          ? "#fde047"
          : isActive
            ? "#facc15"
            : seat.colorIndex === 0
              ? themeMeta.p1Accent
              : themeMeta.p2Accent;
        ctx.lineWidth = isActive || isWinner ? 2 : 1.3;
        ctx.stroke();

        const isTightHud = bw < 165;
        const cy = by + hudH / 2;
        drawPatchworkIcon2D(
          ctx,
          seat.colorIndex === 0 ? "token_p1" : "token_p2",
          bx + (isTightHud ? 9 : 12),
          cy,
          isTightHud ? 12 : isCompact ? 14 : 18,
          curTheme
        );

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isActive ? "#fef08a" : "#f8fafc";
        ctx.font = `900 ${isTightHud ? 7.5 : isCompact ? 8.5 : 11}px ${fonts.sans}`;
        const rawName = isViewerSide && !isTightHud ? `${seat.displayName} (Bạn)` : seat.displayName;
        const maxChars = bw < 135 ? 4 : bw < 175 ? 6 : bw < 220 ? 10 : 15;
        ctx.fillText(
          rawName.length > maxChars ? `${rawName.slice(0, maxChars - 1)}…` : rawName,
          bx + (isTightHud ? 17 : 23),
          cy
        );

        ctx.textAlign = "right";
        ctx.fillStyle = "#fde047";
        ctx.font = `900 ${isTightHud ? 7.5 : isCompact ? 8.5 : 11}px ${fonts.mono}`;
        const scoreLabel = `${seat.projectedScore >= 0 ? "+" : ""}${seat.projectedScore}đ`;
        ctx.fillText(scoreLabel, bx + bw - (isTightHud ? 4 : 6), cy);

        const scoreW = ctx.measureText(scoreLabel).width;
        const btnRightX = bx + bw - scoreW - (isTightHud ? 7 : isCompact ? 10 : 14);
        ctx.fillStyle = "#93c5fd";
        ctx.font = `bold ${isTightHud ? 7 : isCompact ? 8 : 10.5}px ${fonts.mono}`;
        const btnText = isTightHud
          ? `${seat.buttons}`
          : `${seat.buttons}(+${seat.income})`;
        ctx.fillText(btnText, btnRightX, cy);

        const btnW = ctx.measureText(btnText).width;
        drawPatchworkIcon2D(
          ctx,
          "button",
          btnRightX - btnW - (isTightHud ? 5 : isCompact ? 6 : 8),
          cy,
          isTightHud ? 9 : isCompact ? 11 : 14,
          curTheme
        );
      };

      viewerHudRef.current = {
        x: myBoardX + myBoardSize * 0.65,
        y: myBoardY - hudH / 2 - 3,
      };
      oppHudRef.current = {
        x: oppBoardX + oppBoardSize * 0.65,
        y: oppBoardY - hudH / 2 - 3,
      };

      drawSeatHud(
        myBoardX,
        myBoardY - hudH - 3,
        myBoardSize,
        mySeat,
        curViewerSeatNo === mySeat.seatNo
      );
      drawSeatHud(oppBoardX, oppBoardY - hudH - 3, oppBoardSize, oppSeat, false);

      // Compute active ghost preview on viewer's 9x9 linen quilt
      let activeGhost: {
        cells: [number, number][];
        anchorRow: number;
        anchorCol: number;
        fabric: (typeof PATCHWORK_PATCH_MAP)[string]["fabric"] | "leather";
        income: number;
        valid: boolean;
      } | null = null;

      if (isMyTurn && curViewerSeatNo === mySeat.seatNo) {
        if (pv.step === "PlaceLeatherStep") {
          const anchor = hoverCellRef.current;
          if (anchor) {
            const valid = canPlaceCellsOnQuilt(
              mySeat.grid,
              [[0, 0]],
              anchor.row,
              anchor.col
            );
            activeGhost = {
              cells: [[0, 0]],
              anchorRow: anchor.row,
              anchorCol: anchor.col,
              fabric: "leather",
              income: 0,
              valid,
            };
          }
        } else if (pv.step === "ChooseActionStep" && curSel) {
          const patchId = pv.buyablePatchIds[curSel.ringOffset];
          const patch = patchId ? PATCHWORK_PATCH_MAP[patchId] : null;
          if (patch) {
            const transformed = transformPatchCells(
              patch.cells,
              curSel.rotation,
              curSel.flipped
            );
            const bb = getPatchBoundingBox(transformed);
            const rawHover = hoverCellRef.current;
            const anchorRow =
              curSel.anchorRow !== null
                ? curSel.anchorRow
                : rawHover
                  ? Math.max(
                      0,
                      Math.min(
                        PATCHWORK_BOARD_SIZE - bb.rows,
                        rawHover.row - Math.floor(bb.rows / 2)
                      )
                    )
                  : null;
            const anchorCol =
              curSel.anchorCol !== null
                ? curSel.anchorCol
                : rawHover
                  ? Math.max(
                      0,
                      Math.min(
                        PATCHWORK_BOARD_SIZE - bb.cols,
                        rawHover.col - Math.floor(bb.cols / 2)
                      )
                    )
                  : null;

            if (anchorRow !== null && anchorCol !== null) {
              const valid =
                mySeat.buttons >= patch.cost &&
                canPlaceCellsOnQuilt(
                  mySeat.grid,
                  transformed,
                  anchorRow,
                  anchorCol
                );
              activeGhost = {
                cells: transformed,
                anchorRow,
                anchorCol,
                fabric: patch.fabric,
                income: patch.income,
                valid,
              };
            }
          }
        }
      }

      if (
        isMyTurn &&
        curViewerSeatNo === mySeat.seatNo &&
        (pv.step === "PlaceLeatherStep" ||
          (pv.step === "ChooseActionStep" && curSel !== null))
      ) {
        newHitRegions.push({
          id: "viewer-quilt-grid",
          shape: "rect",
          x: myMetrics.gx,
          y: myMetrics.gy,
          width: myMetrics.innerSize,
          height: myMetrics.innerSize,
          cursor: "crosshair",
          data: { type: "quilt-click" },
        });
      }

      drawPatchworkQuiltBoard2D(ctx, myBoardX, myBoardY, myBoardSize, mySeat, {
        isViewer: curViewerSeatNo === mySeat.seatNo,
        isActive: pv.activeSeatNo === mySeat.seatNo && pv.step !== "Finished",
        nowMs: now,
        leatherMode: pv.step === "PlaceLeatherStep",
        ghost: activeGhost,
        theme: curTheme,
      });

      drawPatchworkQuiltBoard2D(ctx, oppBoardX, oppBoardY, oppBoardSize, oppSeat, {
        isViewer: false,
        isActive: pv.activeSeatNo === oppSeat.seatNo && pv.step !== "Finished",
        nowMs: now,
        theme: curTheme,
      });

      // Floating Tactile Rotate / Flip / Confirm Toolbar on viewer's quilt when placing a patch
      if (
        isMyTurn &&
        pv.step === "ChooseActionStep" &&
        curSel !== null &&
        curViewerSeatNo === mySeat.seatNo
      ) {
        const compactBar = myBoardSize < 250;
        const barH = compactBar ? 28 : 26;
        const hasConfirm =
          activeGhost !== null && activeGhost.valid && curSel.anchorRow !== null;
        const btnSpecs: {
          id: string;
          label: string;
          bg: string;
          border: string;
          text: string;
          action: string;
          w: number;
        }[] = [
          {
            id: "btn-rotate",
            label: compactBar ? "Xoay" : "Xoay (R)",
            bg: "rgba(15, 23, 42, 0.94)",
            border: "#38bdf8",
            text: "#e0f2fe",
            action: "rotate",
            w: compactBar ? 48 : 68,
          },
          {
            id: "btn-flip",
            label: compactBar ? "Lật" : "Lật (F)",
            bg: "rgba(15, 23, 42, 0.94)",
            border: "#c084fc",
            text: "#f3e8ff",
            action: "flip",
            w: compactBar ? 42 : 58,
          },
        ];
        if (hasConfirm) {
          btnSpecs.push({
            id: "btn-confirm-sew",
            label: "Khâu!",
            bg: "#16a34a",
            border: "#86efac",
            text: "#ffffff",
            action: "confirm-sew",
            w: compactBar ? 52 : 62,
          });
        }
        btnSpecs.push({
          id: "btn-cancel-sel",
          label: "Hủy",
          bg: "rgba(69, 10, 10, 0.94)",
          border: "#f87171",
          text: "#fecaca",
          action: "cancel",
          w: compactBar ? 36 : 40,
        });

        const gapB = compactBar ? 4 : 5;
        const totalBw =
          btnSpecs.reduce((a, b) => a + b.w, 0) + gapB * (btnSpecs.length - 1);
        let bx = Math.max(
          pad,
          Math.min(width - totalBw - pad, myBoardX + (myBoardSize - totalBw) / 2)
        );
        const by = myBoardY + myBoardSize - barH - 5;

        for (const b of btnSpecs) {
          drawRoundedRect(ctx, bx, by, b.w, barH, 7);
          ctx.fillStyle = b.bg;
          ctx.fill();
          ctx.strokeStyle = b.border;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = b.text;
          ctx.font = `900 10px ${fonts.mono}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(b.label, bx + b.w / 2, by + barH / 2 + 0.5);

          newHitRegions.push({
            id: b.id,
            shape: "rect",
            x: bx,
            y: by,
            width: b.w,
            height: barH,
            cursor: "pointer",
            data: { type: b.action },
          });
          bx += b.w + gapB;
        }
      }

      // D. Floating Tactical Inspect Tooltip when hovering any upcoming ring tile (#4..#24)
      const hovRing = hoveredRingRef.current;
      if (hovRing && hovRing.offset >= 3) {
        const hPatch = PATCHWORK_PATCH_MAP[hovRing.patchId];
        if (hPatch) {
          const tipW = 166;
          const tipH = 114;
          const tx = Math.max(
            pad,
            Math.min(width - tipW - pad, hovRing.x + 14)
          );
          const ty = Math.max(
            pad,
            Math.min(height - tipH - pad, hovRing.y - tipH * 0.5)
          );

          ctx.save();
          ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
          drawRoundedRect(ctx, tx + 3, ty + 4, tipW, tipH, 10);
          ctx.fill();
          drawRoundedRect(ctx, tx, ty, tipW, tipH, 10);
          ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
          ctx.fill();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#7dd3fc";
          ctx.font = `900 10px ${fonts.mono}`;
          ctx.fillText(`#${hovRing.offset + 1} • ${hPatch.nameVi}`, tx + 8, ty + 14);

          const bb = getPatchBoundingBox(hPatch.cells);
          const pcs = Math.min(16, Math.floor(Math.min(78 / bb.cols, 62 / bb.rows)));
          drawPatchworkPolyomino2D(
            ctx,
            tx + 10 + (78 - bb.cols * pcs) / 2,
            ty + 26 + (62 - bb.rows * pcs) / 2,
            pcs,
            hPatch.cells,
            hPatch.fabric,
            hPatch.income,
            { shadow: true, theme: curTheme }
          );

          drawPatchworkPriceTag2D(
            ctx,
            tx + 128,
            ty + 45,
            66,
            hPatch.cost,
            hPatch.time,
            { theme: curTheme }
          );
          ctx.textAlign = "center";
          ctx.fillStyle = "#86efac";
          ctx.font = `bold 10px ${fonts.mono}`;
          ctx.fillText(
            hPatch.income > 0
              ? `Thu: +${hPatch.income} ${themeMeta.currencyVi}`
              : "Không có thu nhập",
            tx + 128,
            ty + 74
          );

          ctx.textAlign = "left";
          ctx.fillStyle = "#94a3b8";
          ctx.font = `bold 9.5px ${fonts.sans}`;
          ctx.fillText(
            `${hPatch.cells.length} ô • Còn cách ${hovRing.offset - 2} ô mua`,
            tx + 8,
            ty + tipH - 11
          );
          ctx.restore();
        }
      }

      // 4. Particles & Punchy Comic Stamps Overlay
      fx.draw(ctx, now);

      ctx.restore();
      hitRegionsRef.current = newHitRegions;
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  const getCanvasLocalPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const getQuiltCellAt = (
    x: number,
    y: number
  ): { row: number; col: number } | null => {
    const qb = viewerBoardRectRef.current;
    if (!qb) return null;
    if (
      x < qb.gx ||
      y < qb.gy ||
      x >= qb.gx + qb.innerSize ||
      y >= qb.gy + qb.innerSize
    ) {
      return null;
    }
    const col = Math.floor((x - qb.gx) / qb.cellSize);
    const row = Math.floor((y - qb.gy) / qb.cellSize);
    if (
      row < 0 ||
      row >= PATCHWORK_BOARD_SIZE ||
      col < 0 ||
      col >= PATCHWORK_BOARD_SIZE
    ) {
      return null;
    }
    return { row, col };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = getCanvasLocalPos(e);
    if (!pos) return;

    const cell = getQuiltCellAt(pos.x, pos.y);
    hoverCellRef.current = cell;

    if (e.pointerType === "mouse" && stateRef.current.selection) {
      const sel = stateRef.current.selection;
      if (sel.anchorRow !== null || sel.anchorCol !== null) {
        stateRef.current.onChangeSelection({
          ...sel,
          anchorRow: null,
          anchorCol: null,
        });
      }
    }

    const hit = findHitRegionAtPoint(hitRegionsRef.current, pos.x, pos.y);
    if (hit && hit.data && (hit.data as Record<string, unknown>).type === "inspect-patch") {
      const d = hit.data as { ringOffset: number; patchId: string };
      hoveredRingRef.current = {
        offset: d.ringOffset,
        patchId: d.patchId,
        x: pos.x,
        y: pos.y,
      };
    } else {
      hoveredRingRef.current = null;
    }

    if (canvasRef.current) {
      canvasRef.current.style.cursor = hit?.cursor ?? "default";
    }
  };

  const handlePointerLeave = () => {
    hoverCellRef.current = null;
    hoveredRingRef.current = null;
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const cur = stateRef.current;
    if (cur.mode === "match" && cur.selection) {
      if (cur.soundEnabled) playPatchworkSfx("rotate");
      cur.onChangeSelection({
        ...cur.selection,
        rotation: ((cur.selection.rotation + 1) % 4) as 0 | 1 | 2 | 3,
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    const pos = getCanvasLocalPos(e);
    if (!pos) return;
    const cur = stateRef.current;
    if (cur.mode !== "match" || !cur.playerView) return;

    const hit = findHitRegionAtPoint(hitRegionsRef.current, pos.x, pos.y);
    if (!hit) {
      hoveredRingRef.current = null;
      return;
    }

    const data = hit.data as Record<string, unknown>;
    const action = data.type as string;
    const pv = cur.playerView;
    const mySeat = pv.seats.find((s) => s.seatNo === cur.viewerSeatNo);

    if (action === "inspect-patch") {
      const off = data.ringOffset as number;
      const patchId = data.patchId as string;
      if (
        hoveredRingRef.current &&
        hoveredRingRef.current.patchId === patchId
      ) {
        hoveredRingRef.current = null;
      } else {
        hoveredRingRef.current = {
          offset: off,
          patchId,
          x: pos.x,
          y: pos.y,
        };
      }
      return;
    }

    hoveredRingRef.current = null;

    if (action === "advance") {
      cur.onChangeSelection(null);
      cur.onDispatchCommand({ type: "ADVANCE" });
      return;
    }

    if (action === "select-patch") {
      const off = data.ringOffset as 0 | 1 | 2;
      if (cur.selection?.ringOffset === off) {
        cur.onChangeSelection(null);
      } else {
        if (cur.soundEnabled) playPatchworkSfx("rotate");
        cur.onChangeSelection({
          ringOffset: off,
          rotation: 0,
          flipped: false,
          anchorRow: null,
          anchorCol: null,
        });
      }
      return;
    }

    if (action === "rotate" && cur.selection) {
      if (cur.soundEnabled) playPatchworkSfx("rotate");
      cur.onChangeSelection({
        ...cur.selection,
        rotation: ((cur.selection.rotation + 1) % 4) as 0 | 1 | 2 | 3,
      });
      return;
    }

    if (action === "flip" && cur.selection) {
      if (cur.soundEnabled) playPatchworkSfx("rotate");
      cur.onChangeSelection({
        ...cur.selection,
        flipped: !cur.selection.flipped,
      });
      return;
    }

    if (action === "cancel") {
      cur.onChangeSelection(null);
      return;
    }

    if (action === "confirm-sew" && cur.selection && mySeat) {
      const { ringOffset, rotation, flipped, anchorRow, anchorCol } =
        cur.selection;
      if (anchorRow === null || anchorCol === null) return;
      const pid = pv.buyablePatchIds[ringOffset];
      const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
      if (!patch) return;
      const transformed = transformPatchCells(patch.cells, rotation, flipped);
      if (
        mySeat.buttons >= patch.cost &&
        canPlaceCellsOnQuilt(mySeat.grid, transformed, anchorRow, anchorCol)
      ) {
        cur.onDispatchCommand({
          type: "BUY_PATCH",
          ringOffset,
          row: anchorRow,
          col: anchorCol,
          rotation,
          flipped,
        });
        cur.onChangeSelection(null);
      }
      return;
    }

    if (action === "quilt-click" && mySeat) {
      const cell = getQuiltCellAt(pos.x, pos.y);
      if (!cell) return;

      if (pv.step === "PlaceLeatherStep") {
        if (canPlaceCellsOnQuilt(mySeat.grid, [[0, 0]], cell.row, cell.col)) {
          cur.onDispatchCommand({
            type: "PLACE_LEATHER",
            row: cell.row,
            col: cell.col,
          });
        }
        return;
      }

      if (pv.step === "ChooseActionStep" && cur.selection) {
        const { ringOffset, rotation, flipped } = cur.selection;
        const pid = pv.buyablePatchIds[ringOffset];
        const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
        if (!patch) return;
        const transformed = transformPatchCells(patch.cells, rotation, flipped);
        const bb = getPatchBoundingBox(transformed);
        const anchorRow = Math.max(
          0,
          Math.min(
            PATCHWORK_BOARD_SIZE - bb.rows,
            cell.row - Math.floor(bb.rows / 2)
          )
        );
        const anchorCol = Math.max(
          0,
          Math.min(
            PATCHWORK_BOARD_SIZE - bb.cols,
            cell.col - Math.floor(bb.cols / 2)
          )
        );
        const valid =
          mySeat.buttons >= patch.cost &&
          canPlaceCellsOnQuilt(mySeat.grid, transformed, anchorRow, anchorCol);

        const isTouch = e.pointerType === "touch";
        const tappedSamePin =
          cur.selection.anchorRow === anchorRow &&
          cur.selection.anchorCol === anchorCol;

        if ((!isTouch || tappedSamePin) && valid) {
          cur.onDispatchCommand({
            type: "BUY_PATCH",
            ringOffset,
            row: anchorRow,
            col: anchorCol,
            rotation,
            flipped,
          });
          cur.onChangeSelection(null);
        } else {
          cur.onChangeSelection({
            ...cur.selection,
            anchorRow,
            anchorCol,
          });
        }
      }
    }
  };

  return (
    <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden border-2 border-amber-500/40 bg-slate-950 shadow-2xl">
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerLeave={handlePointerLeave}
        onContextMenu={handleContextMenu}
        className="w-full h-full block touch-none select-none"
      />
    </div>
  );
}
