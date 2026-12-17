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
  type PatchworkTimeBoardPreview,
} from "@/canvas/patchwork-art";
import {
  computeAdvancePreview,
  computeBuyablePatchStatuses,
  computePatchworkBoardLayout,
  computePlacementToolbarLayout,
  findSuggestedLeatherCell,
  findSuggestedPlacement,
  isCellInGhost,
  rotateOrFlipSelection,
  type PatchworkBuyableStatus,
} from "@/canvas/patchwork-layout";
import { PatchworkFxEngine, playPatchworkSfx } from "@/canvas/patchwork-fx";
import {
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
  kind?: "patch" | "leather";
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
  opponentPreview?: PatchworkSelectionState | null;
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
  opponentPreview = null,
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

  // Live hover & placement interaction state
  const hoverCellRef = useRef<{ row: number; col: number } | null>(null);
  const inspectedPatchRef = useRef<{
    offset: number;
    patchId: string;
    x: number;
    y: number;
    blockedReasonVi?: string | null;
  } | null>(null);
  const hoveredBuyableOffsetRef = useRef<number | null>(null);
  const hoveredAdvanceRef = useRef<boolean>(false);
  const dragQuiltRef = useRef<{
    pointerId: number;
    startRow: number;
    startCol: number;
    grabOffsetRow: number;
    grabOffsetCol: number;
    startedInsideGhost: boolean;
    moved: boolean;
  } | null>(null);

  const buyableStatusesCacheRef = useRef<{
    pv: PatchworkPlayerView | null;
    viewerSeatNo: number | null;
    statuses: PatchworkBuyableStatus[];
  }>({ pv: null, viewerSeatNo: null, statuses: [] });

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
    opponentPreview,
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
      opponentPreview,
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
            { lineWidth: 3.2, durationMs: 1350 }
          );
          fx.spawnRipple(newPt.cx, newPt.cy, "#fde047", now + 380, {
            startR: 8,
            endR: 38,
            durationMs: 1000,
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

        let landDelay = 0;
        if (eff.kind === "BUY_PATCH") {
          const boughtSlot = ringSlotCentersRef.current[curNeutralSlot];
          const patchDef = eff.patchId
            ? PATCHWORK_PATCH_MAP[eff.patchId]
            : null;
          const localCells: [number, number][] = eff.cells.map(([r, c]) => [
            r - minR,
            c - minC,
          ]);
          const flyDur = 920;

          // Fly the exact polyomino patch from its fixed ring slot onto the buyer's 9x9 quilt!
          if (boughtSlot && eff.fabric) {
            landDelay = flyDur;
            fx.spawnFlyingPatch({
              seatNo: eff.actorSeatNo,
              boardCells: eff.cells,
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
              durationMs: flyDur,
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
                staggerMs: 85,
                durationMs: 860,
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

          fx.spawnCellPulse(cellRects, actorAccent, now + landDelay, 1950);
          fx.spawnRipple(destCenterX, destCenterY, "#fde047", now + landDelay, {
            startR: 10,
            endR: Math.max(38, targetBoard.cellSize * 1.8),
            durationMs: 1000,
          });
          fx.spawnFloatingText(
            now + landDelay,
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
          fx.spawnCellPulse(cellRects, "#fbbf24", now, 1950);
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
            : ["#fde047", "#38bdf8", "#fb7185", "#4ade80"],
          landDelay
        );
        fx.triggerShake(now + landDelay, eff.sevenBySevenEarned ? 12 : 4, 340);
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
          durationMs: 1800,
        });

        const endSp = getTimeBoardSpaceRect(
          tb.x,
          tb.y,
          tb.w,
          tb.h,
          eff.toPos,
          activeTheme
        );
        fx.spawnRipple(endSp.cx, endSp.cy, actorAccent, now + 520, {
          startR: 6,
          endR: 28,
          durationMs: 980,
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
            now + 320,
            `+${stepsMoved} THỜI GIAN`,
            "#fde047",
            endSp.cx,
            endSp.cy - 14,
            { bgHex: "rgba(30, 27, 75, 0.92)", durationMs: 1900 }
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
            fx.spawnRipple(mSp.cx, mSp.cy, "#60a5fa", now + 360, {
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
                startMs: now + 320,
                size: 19,
                staggerMs: 95,
                durationMs: 1080,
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
              fx.spawnRipple(lSp.cx, lSp.cy, "#fbbf24", now + 300, {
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
                startMs: now + 360,
                size: 26,
                durationMs: 1180,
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
              startMs: now + 260,
              size: 18,
              staggerMs: 90,
              durationMs: 1000,
              arcHeight: 54,
            });
          }
          if (targetHud) {
            fx.spawnFloatingText(
              now + 560,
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
            durationMs: 3400,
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
            durationMs: 2850,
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
              ? "Chạm/kéo để đặt thử trên bàn 9×9 rồi bấm Khâu!"
              : `${actorSeat.displayName} nhận ${themeMeta.specialPatchVi}!`,
            bgHex: "rgba(69, 26, 3, 0.96)",
            durationMs: 2850,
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
              durationMs: 2350,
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
              durationMs: 2350,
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
    opponentPreview,
    onChangeSelection,
    onDispatchCommand,
  ]);

  const buildPrePinnedSelection = (
    off: 0 | 1 | 2,
    pv: PatchworkPlayerView,
    seatNo: number | null
  ): PatchworkSelectionState => {
    const seat = pv.seats.find((s) => s.seatNo === seatNo);
    const pid = pv.buyablePatchIds[off];
    const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
    if (seat && patch) {
      const suggestion = findSuggestedPlacement(seat.grid, patch);
      if (suggestion) {
        return {
          ringOffset: off,
          rotation: suggestion.rotation,
          flipped: suggestion.flipped,
          anchorRow: suggestion.row,
          anchorCol: suggestion.col,
        };
      }
      return {
        ringOffset: off,
        rotation: 0,
        flipped: false,
        anchorRow: 0,
        anchorCol: 0,
      };
    }
    return {
      ringOffset: off,
      rotation: 0,
      flipped: false,
      anchorRow: null,
      anchorCol: null,
    };
  };

  // Keyboard shortcuts: 1/2/3 = select patch, R = rotate 90°, F = flip, Enter/Space = sew, Escape = deselect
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
      const cur = stateRef.current;
      if (cur.mode !== "match" || !cur.playerView) return;
      const pv = cur.playerView;
      const isMyTurn =
        pv.step === "ChooseActionStep" && pv.activeSeatNo === cur.viewerSeatNo;

      if (isMyTurn && (e.key === "1" || e.key === "2" || e.key === "3")) {
        const off = (Number(e.key) - 1) as 0 | 1 | 2;
        if (off < pv.buyablePatchIds.length) {
          const cached =
            buyableStatusesCacheRef.current.pv === pv &&
            buyableStatusesCacheRef.current.viewerSeatNo === cur.viewerSeatNo
              ? buyableStatusesCacheRef.current.statuses
              : computeBuyablePatchStatuses(pv, cur.viewerSeatNo);
          const st = cached[off];
          if (st?.playable) {
            e.preventDefault();
            if (cur.soundEnabled) playPatchworkSfx("rotate");
            if (cur.selection?.ringOffset === off) {
              cur.onChangeSelection(null);
            } else {
              cur.onChangeSelection(
                buildPrePinnedSelection(off, pv, cur.viewerSeatNo)
              );
            }
          }
        }
        return;
      }

      if (!cur.selection) return;
      const isLeatherStep =
        pv.step === "PlaceLeatherStep" &&
        pv.activeSeatNo === cur.viewerSeatNo;

      if (isLeatherStep) {
        if (
          (e.key === "Enter" || e.key === " ") &&
          cur.selection.anchorRow !== null &&
          cur.selection.anchorCol !== null
        ) {
          const mySeat = pv.seats.find((s) => s.seatNo === cur.viewerSeatNo);
          if (
            mySeat &&
            canPlaceCellsOnQuilt(
              mySeat.grid,
              [[0, 0]],
              cur.selection.anchorRow,
              cur.selection.anchorCol
            )
          ) {
            e.preventDefault();
            cur.onDispatchCommand({
              type: "PLACE_LEATHER",
              row: cur.selection.anchorRow,
              col: cur.selection.anchorCol,
            });
            cur.onChangeSelection(null);
          }
        }
        return;
      }

      const selPatchId = pv.buyablePatchIds[cur.selection.ringOffset];
      const selPatch = selPatchId ? PATCHWORK_PATCH_MAP[selPatchId] : null;

      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (cur.soundEnabled) playPatchworkSfx("rotate");
        cur.onChangeSelection(
          rotateOrFlipSelection(cur.selection, selPatch, "rotate")
        );
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        if (cur.soundEnabled) playPatchworkSfx("rotate");
        cur.onChangeSelection(
          rotateOrFlipSelection(cur.selection, selPatch, "flip")
        );
      } else if (
        isMyTurn &&
        (e.key === "Enter" || e.key === " ") &&
        cur.selection.anchorRow !== null &&
        cur.selection.anchorCol !== null
      ) {
        const mySeat = pv.seats.find((s) => s.seatNo === cur.viewerSeatNo);
        if (!mySeat || !selPatch) return;
        const transformed = transformPatchCells(
          selPatch.cells,
          cur.selection.rotation,
          cur.selection.flipped
        );
        if (
          mySeat.buttons >= selPatch.cost &&
          canPlaceCellsOnQuilt(
            mySeat.grid,
            transformed,
            cur.selection.anchorRow,
            cur.selection.anchorCol
          )
        ) {
          e.preventDefault();
          cur.onDispatchCommand({
            type: "BUY_PATCH",
            ringOffset: cur.selection.ringOffset,
            row: cur.selection.anchorRow,
            col: cur.selection.anchorCol,
            rotation: cur.selection.rotation,
            flipped: cur.selection.flipped,
          });
          cur.onChangeSelection(null);
        }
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(200, Math.floor(rect.width * dpr));
      const nextH = Math.max(180, Math.floor(rect.height * dpr));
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
    window.visualViewport?.addEventListener("resize", resize);
    document.addEventListener("fullscreenchange", resize);
    document.addEventListener("webkitfullscreenchange", resize);

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
        opponentPreview: curOppPreview,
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
        const speed = Math.max(3.6, Math.min(8.2, Math.abs(diff) * 1.4));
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

      // 3. Match Mode Layout via pure responsive layout calculator
      const boardLayout = computePatchworkBoardLayout(width, height);
      const {
        isCompact,
        pad,
        hudH,
        ringArea,
        myBoard,
        oppBoard,
        toolbarY,
        toolbarH,
      } = boardLayout;
      const ringAreaX = ringArea.x;
      const ringAreaY = ringArea.y;
      const ringAreaW = ringArea.w;
      const ringAreaH = ringArea.h;
      const myBoardX = myBoard.x;
      const myBoardY = myBoard.y;
      const myBoardSize = myBoard.size;
      const oppBoardX = oppBoard.x;
      const oppBoardY = oppBoard.y;
      const oppBoardSize = oppBoard.size;

      const primaryIdx =
        curViewerSeatNo !== null && pv.seats[1].seatNo === curViewerSeatNo
          ? 1
          : 0;
      const oppIdx = primaryIdx === 0 ? 1 : 0;
      const mySeat = pv.seats[primaryIdx];
      const oppSeat = pv.seats[oppIdx];
      const isMyTurn =
        pv.step !== "Finished" && pv.activeSeatNo === curViewerSeatNo;
      const oppPreviewActive =
        !isMyTurn &&
        (pv.step === "ChooseActionStep" || pv.step === "PlaceLeatherStep") &&
        curOppPreview !== null;
      const activePreviewSeat = oppPreviewActive
        ? pv.activeSeatNo === mySeat.seatNo
          ? mySeat
          : oppSeat
        : null;

      // Memoize buyable affordability & 9x9 fit checks once per (playerView, viewerSeatNo)
      if (
        buyableStatusesCacheRef.current.pv !== pv ||
        buyableStatusesCacheRef.current.viewerSeatNo !== curViewerSeatNo
      ) {
        buyableStatusesCacheRef.current = {
          pv,
          viewerSeatNo: curViewerSeatNo,
          statuses: computeBuyablePatchStatuses(pv, curViewerSeatNo),
        };
      }
      const buyableStatuses = buyableStatusesCacheRef.current.statuses;
      const buyableStatusByOffset = new Map(
        buyableStatuses.map((s) => [s.ringOffset, s])
      );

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
        const buyStatus = isBuyable ? buyableStatusByOffset.get(off as 0 | 1 | 2) : undefined;
        const isSelected =
          isBuyable &&
          curSel?.kind !== "leather" &&
          curSel?.ringOffset === off;
        const isOppSelected =
          oppPreviewActive &&
          pv.step === "ChooseActionStep" &&
          curOppPreview?.kind !== "leather" &&
          isBuyable &&
          curOppPreview?.ringOffset === off;
        const isHoveredInspect =
          inspectedPatchRef.current?.offset === off &&
          inspectedPatchRef.current?.patchId === pid;
        const canAfford = buyStatus ? buyStatus.canAfford : mySeat.buttons >= patch.cost;
        const playable = Boolean(buyStatus?.playable);
        const gainsExtraTurn = Boolean(buyStatus?.gainsExtraTurn && playable);

        // Register hit region: buyable tiles click to select (or inspect why blocked), future tiles inspect!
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
                blockedReasonVi: buyStatus?.blockedReasonVi ?? null,
              }
            : {
                type: "inspect-patch",
                ringOffset: off,
                patchId: pid,
                blockedReasonVi: null,
              },
        });

        // Full-size Polyomino piece anchored permanently at its fixed slot center
        const previewSel = isSelected
          ? curSel
          : isOppSelected
            ? curOppPreview
            : null;
        const previewCells = previewSel
          ? transformPatchCells(patch.cells, previewSel.rotation, previewSel.flipped)
          : patch.cells;
        const bb = getPatchBoundingBox(previewCells);
        const scaleBoost = isSelected
          ? 1.2
          : isOppSelected
            ? 1.18
            : isBuyable
              ? 1.12
              : isHoveredInspect
                ? 1.08
                : 1;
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
        const liftY =
          isSelected || isOppSelected
            ? -5
            : isBuyable
              ? -2
              : isHoveredInspect
                ? -2
                : 0;
        const px = sl.cx - drawPW / 2;
        const py = sl.cy - drawPH / 2 + liftY;

        const glowColor = isSelected
          ? "#fde047"
          : isOppSelected
            ? "#38bdf8"
            : playable
              ? "#4ade80"
              : isHoveredInspect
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
              : isHoveredInspect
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
            : isHoveredInspect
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

          // Tiny golden "+1 lượt" lightning dot when buying this tile keeps your turn!
          if (gainsExtraTurn) {
            const bx = Math.min(ringAreaX + ringAreaW - pinR - 2, px + drawPW - 2);
            ctx.fillStyle = "#fde047";
            ctx.strokeStyle = "#090d16";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(bx, pinY, pinR * 0.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#0f172a";
            ctx.font = `900 ${isCompact ? 7 : 8.5}px ${fonts.mono}`;
            ctx.fillText("⚡", bx, pinY + 0.5);
          }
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
          const pawnLerp = Math.min(1, dt * 4.0);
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
        const pulseR = pawnS * (0.48 + Math.sin(now * 0.0032) * 0.05);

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

      // Compute live Time Board landing preview (selected patch -> hovered buyable patch -> hovered ADVANCE)
      let timeBoardPreview: PatchworkTimeBoardPreview | null = null;
      const canAdvance = isMyTurn && pv.step === "ChooseActionStep";
      if (canAdvance) {
        const previewOffset =
          curSel !== null
            ? curSel.ringOffset
            : hoveredBuyableOffsetRef.current;
        if (previewOffset !== null) {
          const st = buyableStatusByOffset.get(previewOffset as 0 | 1 | 2);
          if (st) {
            timeBoardPreview = {
              actorColorIndex: mySeat.colorIndex,
              fromPos: mySeat.timePos,
              toPos: st.landingPos,
              gainsExtraTurn: st.gainsExtraTurn,
              crossedIncomes: st.crossedIncomes,
              crossedLeathers: st.crossedLeathers,
              kind: "buy",
            };
          }
        } else if (hoveredAdvanceRef.current) {
          const advPrev = computeAdvancePreview(
            mySeat,
            oppSeat,
            pv.remainingLeathers
          );
          timeBoardPreview = {
            actorColorIndex: mySeat.colorIndex,
            fromPos: mySeat.timePos,
            toPos: advPrev.targetPos,
            gainsExtraTurn: false,
            crossedIncomes: advPrev.incomeGained > 0 ? 1 : 0,
            crossedLeathers: advPrev.leathersClaimed,
            kind: "advance",
          };
        }
      } else if (
        oppPreviewActive &&
        pv.step === "ChooseActionStep" &&
        activePreviewSeat &&
        curOppPreview &&
        curOppPreview.kind !== "leather"
      ) {
        const oppStatuses = computeBuyablePatchStatuses(
          pv,
          activePreviewSeat.seatNo
        );
        const st = oppStatuses.find(
          (s) => s.ringOffset === curOppPreview.ringOffset
        );
        if (st) {
          timeBoardPreview = {
            actorColorIndex: activePreviewSeat.colorIndex,
            fromPos: activePreviewSeat.timePos,
            toPos: st.landingPos,
            gainsExtraTurn: st.gainsExtraTurn,
            crossedIncomes: st.crossedIncomes,
            crossedLeathers: st.crossedLeathers,
            kind: "buy",
          };
        }
      }

      // Official Spiral Time Board right in the center of the Patch Ring!
      drawPatchworkTimeBoard2D(
        ctx,
        tbX,
        tbY,
        tbSize,
        tbSize,
        pv,
        now,
        animTrackRef.current,
        timeBoardPreview
      );

      // Big Tactile ADVANCE (+X nút) Button directly below the Spiral Time Board inside the Ring!
      const advPrevNow = computeAdvancePreview(
        mySeat,
        oppSeat,
        pv.remainingLeathers
      );
      const advSteps = advPrevNow.stepsMoved;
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

      // Compute active ghost previews on viewer's and opponent's 9x9 linen quilts
      type QuiltGhostSpec = {
        cells: [number, number][];
        anchorRow: number;
        anchorCol: number;
        fabric: (typeof PATCHWORK_PATCH_MAP)[string]["fabric"] | "leather";
        income: number;
        valid: boolean;
      };
      const buildGhostFromSelection = (
        seat: typeof mySeat,
        sel: PatchworkSelectionState,
        anchorOverride?: { row: number; col: number } | null
      ): QuiltGhostSpec | null => {
        if (sel.kind === "leather") {
          const anchorRow = sel.anchorRow ?? anchorOverride?.row ?? null;
          const anchorCol = sel.anchorCol ?? anchorOverride?.col ?? null;
          if (anchorRow === null || anchorCol === null) return null;
          return {
            cells: [[0, 0]],
            anchorRow,
            anchorCol,
            fabric: "leather",
            income: 0,
            valid: canPlaceCellsOnQuilt(
              seat.grid,
              [[0, 0]],
              anchorRow,
              anchorCol
            ),
          };
        }

        const patchId = pv.buyablePatchIds[sel.ringOffset];
        const patch = patchId ? PATCHWORK_PATCH_MAP[patchId] : null;
        if (!patch) return null;
        const transformed = transformPatchCells(
          patch.cells,
          sel.rotation,
          sel.flipped
        );
        const bb = getPatchBoundingBox(transformed);
        const anchorRow =
          sel.anchorRow !== null
            ? sel.anchorRow
            : anchorOverride
              ? Math.max(
                  0,
                  Math.min(
                    PATCHWORK_BOARD_SIZE - bb.rows,
                    anchorOverride.row - Math.floor(bb.rows / 2)
                  )
                )
              : null;
        const anchorCol =
          sel.anchorCol !== null
            ? sel.anchorCol
            : anchorOverride
              ? Math.max(
                  0,
                  Math.min(
                    PATCHWORK_BOARD_SIZE - bb.cols,
                    anchorOverride.col - Math.floor(bb.cols / 2)
                  )
                )
              : null;
        if (anchorRow === null || anchorCol === null) return null;
        const valid =
          seat.buttons >= patch.cost &&
          canPlaceCellsOnQuilt(seat.grid, transformed, anchorRow, anchorCol);
        return {
          cells: transformed,
          anchorRow,
          anchorCol,
          fabric: patch.fabric,
          income: patch.income,
          valid,
        };
      };

      let activeGhost: QuiltGhostSpec | null = null;
      let oppGhost: QuiltGhostSpec | null = null;

      if (isMyTurn && curViewerSeatNo === mySeat.seatNo) {
        if (pv.step === "PlaceLeatherStep") {
          const leatherSel: PatchworkSelectionState = curSel
            ? { ...curSel, kind: "leather" }
            : {
                kind: "leather",
                ringOffset: 0,
                rotation: 0,
                flipped: false,
                anchorRow: null,
                anchorCol: null,
              };
          activeGhost = buildGhostFromSelection(
            mySeat,
            leatherSel,
            hoverCellRef.current
          );
        } else if (pv.step === "ChooseActionStep" && curSel) {
          activeGhost = buildGhostFromSelection(
            mySeat,
            curSel,
            hoverCellRef.current
          );
        }
      } else if (oppPreviewActive && activePreviewSeat && curOppPreview) {
        if (activePreviewSeat.seatNo === mySeat.seatNo) {
          activeGhost = buildGhostFromSelection(mySeat, curOppPreview);
        } else {
          oppGhost = buildGhostFromSelection(oppSeat, curOppPreview);
        }
      }

      if (
        isMyTurn &&
        curViewerSeatNo === mySeat.seatNo &&
        (pv.step === "PlaceLeatherStep" ||
          (pv.step === "ChooseActionStep" && curSel !== null))
      ) {
        const hoverOnGhost =
          activeGhost !== null &&
          hoverCellRef.current !== null &&
          isCellInGhost(
            hoverCellRef.current,
            activeGhost.anchorRow,
            activeGhost.anchorCol,
            activeGhost.cells
          );
        newHitRegions.push({
          id: "viewer-quilt-grid",
          shape: "rect",
          x: myMetrics.gx,
          y: myMetrics.gy,
          width: myMetrics.innerSize,
          height: myMetrics.innerSize,
          cursor: dragQuiltRef.current
            ? "grabbing"
            : hoverOnGhost
              ? "grab"
              : "crosshair",
          data: { type: "quilt-click" },
        });
      }

      drawPatchworkQuiltBoard2D(ctx, myBoardX, myBoardY, myBoardSize, mySeat, {
        isViewer: curViewerSeatNo === mySeat.seatNo,
        isActive: pv.activeSeatNo === mySeat.seatNo && pv.step !== "Finished",
        nowMs: now,
        leatherMode: pv.step === "PlaceLeatherStep",
        hiddenCells: fx.getHiddenBoardCells(mySeat.seatNo, now),
        ghost: activeGhost,
        theme: curTheme,
      });

      drawPatchworkQuiltBoard2D(ctx, oppBoardX, oppBoardY, oppBoardSize, oppSeat, {
        isViewer: false,
        isActive: pv.activeSeatNo === oppSeat.seatNo && pv.step !== "Finished",
        nowMs: now,
        hiddenCells: fx.getHiddenBoardCells(oppSeat.seatNo, now),
        ghost: oppGhost,
        theme: curTheme,
      });

      // Tactile placement toolbar strictly below viewer's 9x9 quilt (regular patch or 1x1 leather)
      if (
        isMyTurn &&
        curViewerSeatNo === mySeat.seatNo &&
        (pv.step === "PlaceLeatherStep" ||
          (pv.step === "ChooseActionStep" && curSel !== null))
      ) {
        const isLeatherBar = pv.step === "PlaceLeatherStep";
        const hasConfirm =
          activeGhost !== null &&
          activeGhost.valid &&
          curSel !== null &&
          curSel.anchorRow !== null &&
          curSel.anchorCol !== null;
        const toolbarBtns = computePlacementToolbarLayout({
          boardX: myBoardX,
          boardSize: myBoardSize,
          toolbarY,
          toolbarH,
          canvasW: width,
          pad,
          hasConfirm,
          showSuggest: isLeatherBar ? true : !hasConfirm,
          isCompact,
          mode: isLeatherBar ? "leather" : "patch",
        });

        for (const b of toolbarBtns) {
          drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 7);
          ctx.fillStyle = b.bg;
          ctx.fill();
          ctx.strokeStyle = b.border;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = b.text;
          ctx.font = `900 ${isCompact ? 9.5 : 10}px ${fonts.mono}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5);

          newHitRegions.push({
            id: b.id,
            shape: "rect",
            x: b.x,
            y: b.y,
            width: b.w,
            height: b.h,
            cursor: "pointer",
            data: { type: b.action },
          });
        }
      }

      // D. Floating Tactical Inspect Tooltip for BOTH blocked buyable tiles (#1..#3) and upcoming ring tiles (#4+)
      const inspected = inspectedPatchRef.current;
      if (inspected) {
        const hPatch = PATCHWORK_PATCH_MAP[inspected.patchId];
        if (hPatch) {
          const buyStatus =
            inspected.offset < 3
              ? buyableStatusByOffset.get(inspected.offset as 0 | 1 | 2)
              : undefined;
          const blockedReason =
            buyStatus?.blockedReasonVi ?? inspected.blockedReasonVi ?? null;
          const tipW = Math.min(width - pad * 2, blockedReason ? 196 : 168);
          const tipH = blockedReason ? 128 : 114;
          const tx = Math.max(
            pad,
            Math.min(width - tipW - pad, inspected.x + 14)
          );
          const ty = Math.max(
            pad,
            Math.min(height - tipH - pad, inspected.y - tipH * 0.5)
          );

          ctx.save();
          ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
          drawRoundedRect(ctx, tx + 3, ty + 4, tipW, tipH, 10);
          ctx.fill();
          drawRoundedRect(ctx, tx, ty, tipW, tipH, 10);
          ctx.fillStyle = "rgba(15, 23, 42, 0.96)";
          ctx.fill();
          ctx.strokeStyle = blockedReason ? "#fb7185" : "#38bdf8";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = blockedReason ? "#fda4af" : "#7dd3fc";
          ctx.font = `900 10px ${fonts.mono}`;
          ctx.fillText(
            `#${inspected.offset + 1} • ${hPatch.nameVi}`,
            tx + 8,
            ty + 14,
            tipW - 16
          );

          const bb = getPatchBoundingBox(hPatch.cells);
          const pcs = Math.min(16, Math.floor(Math.min(78 / bb.cols, 60 / bb.rows)));
          drawPatchworkPolyomino2D(
            ctx,
            tx + 10 + (78 - bb.cols * pcs) / 2,
            ty + 26 + (60 - bb.rows * pcs) / 2,
            pcs,
            hPatch.cells,
            hPatch.fabric,
            hPatch.income,
            { shadow: true, theme: curTheme }
          );

          const rightColX = tx + tipW - 38;
          drawPatchworkPriceTag2D(
            ctx,
            rightColX,
            ty + 44,
            64,
            hPatch.cost,
            hPatch.time,
            { unaffordable: buyStatus ? !buyStatus.canAfford : false, theme: curTheme }
          );
          ctx.textAlign = "center";
          ctx.fillStyle = "#86efac";
          ctx.font = `bold 9.5px ${fonts.mono}`;
          ctx.fillText(
            hPatch.income > 0
              ? `Thu: +${hPatch.income} ${themeMeta.currencyVi}`
              : "Không thu nhập",
            rightColX,
            ty + 72,
            72
          );

          ctx.textAlign = "left";
          if (blockedReason) {
            ctx.fillStyle = "#fca5a5";
            ctx.font = `800 9.5px ${fonts.sans}`;
            ctx.fillText(blockedReason, tx + 8, ty + tipH - 25, tipW - 16);
          }

          ctx.fillStyle = buyStatus?.gainsExtraTurn ? "#4ade80" : "#94a3b8";
          ctx.font = `bold 9.5px ${fonts.sans}`;
          const footerText =
            inspected.offset < 3
              ? buyStatus?.gainsExtraTurn
                ? `${hPatch.cells.length} ô • ⚡ Mua vẫn giữ lượt!`
                : `${hPatch.cells.length} ô • Tới ô #${buyStatus?.landingPos ?? mySeat.timePos}`
              : `${hPatch.cells.length} ô • Còn cách ${inspected.offset - 2} ô mua`;
          ctx.fillText(footerText, tx + 8, ty + tipH - 10, tipW - 16);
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
      window.removeEventListener("orientationchange", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      document.removeEventListener("fullscreenchange", resize);
      document.removeEventListener("webkitfullscreenchange", resize);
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

  const computeCenteredAnchor = (
    sel: NonNullable<PatchworkSelectionState>,
    patchId: string,
    cell: { row: number; col: number }
  ) => {
    const patch = PATCHWORK_PATCH_MAP[patchId];
    if (!patch) return null;
    const transformed = transformPatchCells(
      patch.cells,
      sel.rotation,
      sel.flipped
    );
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
    return { anchorRow, anchorCol, transformed, patch };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = getCanvasLocalPos(e);
    if (!pos) return;

    const cell = getQuiltCellAt(pos.x, pos.y);
    hoverCellRef.current = cell;

    const cur = stateRef.current;
    const drag = dragQuiltRef.current;
    if (
      drag &&
      drag.pointerId === e.pointerId &&
      cur.selection &&
      cur.playerView &&
      cell
    ) {
      if (cur.playerView.step === "PlaceLeatherStep") {
        if (cell.row !== drag.startRow || cell.col !== drag.startCol) {
          drag.moved = true;
        }
        if (
          cur.selection.anchorRow !== cell.row ||
          cur.selection.anchorCol !== cell.col
        ) {
          cur.onChangeSelection({
            kind: "leather",
            ringOffset: 0,
            rotation: 0,
            flipped: false,
            anchorRow: cell.row,
            anchorCol: cell.col,
          });
        }
      } else {
        const pid = cur.playerView.buyablePatchIds[cur.selection.ringOffset];
        const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
        if (patch) {
          const transformed = transformPatchCells(
            patch.cells,
            cur.selection.rotation,
            cur.selection.flipped
          );
          const bb = getPatchBoundingBox(transformed);
          const targetAnchorRow = drag.startedInsideGhost
            ? Math.max(
                0,
                Math.min(
                  PATCHWORK_BOARD_SIZE - bb.rows,
                  cell.row - drag.grabOffsetRow
                )
              )
            : Math.max(
                0,
                Math.min(
                  PATCHWORK_BOARD_SIZE - bb.rows,
                  cell.row - Math.floor(bb.rows / 2)
                )
              );
          const targetAnchorCol = drag.startedInsideGhost
            ? Math.max(
                0,
                Math.min(
                  PATCHWORK_BOARD_SIZE - bb.cols,
                  cell.col - drag.grabOffsetCol
                )
              )
            : Math.max(
                0,
                Math.min(
                  PATCHWORK_BOARD_SIZE - bb.cols,
                  cell.col - Math.floor(bb.cols / 2)
                )
              );

          if (cell.row !== drag.startRow || cell.col !== drag.startCol) {
            drag.moved = true;
          }
          if (
            cur.selection.anchorRow !== targetAnchorRow ||
            cur.selection.anchorCol !== targetAnchorCol
          ) {
            cur.onChangeSelection({
              ...cur.selection,
              anchorRow: targetAnchorRow,
              anchorCol: targetAnchorCol,
            });
          }
        }
      }
      if (canvasRef.current) {
        canvasRef.current.style.cursor = "grabbing";
      }
      return;
    }

    const hit = findHitRegionAtPoint(hitRegionsRef.current, pos.x, pos.y);
    let resolvedCursor = hit?.cursor ?? "default";
    if (hit && hit.data) {
      const d = hit.data as Record<string, unknown>;
      hoveredAdvanceRef.current = d.type === "advance";
      hoveredBuyableOffsetRef.current =
        d.type === "select-patch" ? (d.ringOffset as number) : null;

      if (
        d.type === "quilt-click" &&
        cur.selection &&
        cur.playerView &&
        cell &&
        cur.selection.anchorRow !== null &&
        cur.selection.anchorCol !== null
      ) {
        if (cur.playerView.step === "PlaceLeatherStep") {
          if (
            cell.row === cur.selection.anchorRow &&
            cell.col === cur.selection.anchorCol
          ) {
            resolvedCursor = "grab";
          }
        } else {
          const pid = cur.playerView.buyablePatchIds[cur.selection.ringOffset];
          const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
          if (patch) {
            const transformed = transformPatchCells(
              patch.cells,
              cur.selection.rotation,
              cur.selection.flipped
            );
            if (
              isCellInGhost(
                cell,
                cur.selection.anchorRow,
                cur.selection.anchorCol,
                transformed
              )
            ) {
              resolvedCursor = "grab";
            }
          }
        }
      }

      if (d.type === "inspect-patch") {
        inspectedPatchRef.current = {
          offset: d.ringOffset as number,
          patchId: d.patchId as string,
          x: pos.x,
          y: pos.y,
          blockedReasonVi: (d.blockedReasonVi as string | null) ?? null,
        };
      } else {
        inspectedPatchRef.current = null;
      }
    } else {
      hoveredAdvanceRef.current = false;
      hoveredBuyableOffsetRef.current = null;
      inspectedPatchRef.current = null;
    }

    if (canvasRef.current) {
      canvasRef.current.style.cursor = resolvedCursor;
    }
  };

  const handlePointerLeave = () => {
    hoverCellRef.current = null;
    hoveredAdvanceRef.current = false;
    hoveredBuyableOffsetRef.current = null;
    inspectedPatchRef.current = null;
    dragQuiltRef.current = null;
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const cur = stateRef.current;
    if (cur.mode === "match" && cur.selection && cur.playerView) {
      if (cur.soundEnabled) playPatchworkSfx("rotate");
      const pid = cur.playerView.buyablePatchIds[cur.selection.ringOffset];
      const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
      cur.onChangeSelection(rotateOrFlipSelection(cur.selection, patch, "rotate"));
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
      inspectedPatchRef.current = null;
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
        inspectedPatchRef.current &&
        inspectedPatchRef.current.patchId === patchId
      ) {
        inspectedPatchRef.current = null;
      } else {
        inspectedPatchRef.current = {
          offset: off,
          patchId,
          x: pos.x,
          y: pos.y,
          blockedReasonVi: (data.blockedReasonVi as string | null) ?? null,
        };
      }
      return;
    }

    inspectedPatchRef.current = null;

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
        cur.onChangeSelection(
          buildPrePinnedSelection(off, pv, cur.viewerSeatNo)
        );
      }
      return;
    }

    if ((action === "rotate" || action === "flip") && cur.selection) {
      if (cur.soundEnabled) playPatchworkSfx("rotate");
      const pid = pv.buyablePatchIds[cur.selection.ringOffset];
      const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
      cur.onChangeSelection(rotateOrFlipSelection(cur.selection, patch, action));
      return;
    }

    if (action === "suggest" && mySeat) {
      if (pv.step === "PlaceLeatherStep") {
        const avoid =
          cur.selection?.anchorRow !== null &&
          cur.selection?.anchorRow !== undefined &&
          cur.selection?.anchorCol !== null &&
          cur.selection?.anchorCol !== undefined
            ? { row: cur.selection.anchorRow, col: cur.selection.anchorCol }
            : null;
        const spot = findSuggestedLeatherCell(mySeat.grid, avoid);
        if (spot) {
          if (cur.soundEnabled) playPatchworkSfx("rotate");
          cur.onChangeSelection({
            kind: "leather",
            ringOffset: 0,
            rotation: 0,
            flipped: false,
            anchorRow: spot.row,
            anchorCol: spot.col,
          });
        }
        return;
      }

      if (!cur.selection) return;
      const pid = pv.buyablePatchIds[cur.selection.ringOffset];
      const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
      if (!patch) return;
      const suggestion = findSuggestedPlacement(
        mySeat.grid,
        patch,
        cur.selection.anchorRow !== null && cur.selection.anchorCol !== null
          ? { row: cur.selection.anchorRow, col: cur.selection.anchorCol }
          : null
      );
      if (suggestion) {
        if (cur.soundEnabled) playPatchworkSfx("rotate");
        cur.onChangeSelection({
          ringOffset: cur.selection.ringOffset,
          rotation: suggestion.rotation,
          flipped: suggestion.flipped,
          anchorRow: suggestion.row,
          anchorCol: suggestion.col,
        });
      }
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

      if (pv.step === "PlaceLeatherStep") {
        if (canPlaceCellsOnQuilt(mySeat.grid, [[0, 0]], anchorRow, anchorCol)) {
          cur.onDispatchCommand({
            type: "PLACE_LEATHER",
            row: anchorRow,
            col: anchorCol,
          });
          cur.onChangeSelection(null);
        }
        return;
      }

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
        dragQuiltRef.current = {
          pointerId: e.pointerId,
          startRow: cell.row,
          startCol: cell.col,
          grabOffsetRow: 0,
          grabOffsetCol: 0,
          startedInsideGhost: false,
          moved: true,
        };
        cur.onChangeSelection({
          kind: "leather",
          ringOffset: 0,
          rotation: 0,
          flipped: false,
          anchorRow: cell.row,
          anchorCol: cell.col,
        });
        return;
      }

      if (pv.step === "ChooseActionStep" && cur.selection) {
        const pid = pv.buyablePatchIds[cur.selection.ringOffset];
        const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
        if (!patch) return;

        const transformed = transformPatchCells(
          patch.cells,
          cur.selection.rotation,
          cur.selection.flipped
        );
        const clickedInsideGhost =
          cur.selection.anchorRow !== null &&
          cur.selection.anchorCol !== null &&
          isCellInGhost(
            cell,
            cur.selection.anchorRow,
            cur.selection.anchorCol,
            transformed
          );

        if (
          clickedInsideGhost &&
          cur.selection.anchorRow !== null &&
          cur.selection.anchorCol !== null
        ) {
          dragQuiltRef.current = {
            pointerId: e.pointerId,
            startRow: cell.row,
            startCol: cell.col,
            grabOffsetRow: cell.row - cur.selection.anchorRow,
            grabOffsetCol: cell.col - cur.selection.anchorCol,
            startedInsideGhost: true,
            moved: false,
          };
        } else {
          const centered = computeCenteredAnchor(cur.selection, pid, cell);
          if (!centered) return;
          dragQuiltRef.current = {
            pointerId: e.pointerId,
            startRow: cell.row,
            startCol: cell.col,
            grabOffsetRow: cell.row - centered.anchorRow,
            grabOffsetCol: cell.col - centered.anchorCol,
            startedInsideGhost: false,
            moved: true,
          };
          cur.onChangeSelection({
            ...cur.selection,
            anchorRow: centered.anchorRow,
            anchorCol: centered.anchorCol,
          });
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragQuiltRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragQuiltRef.current = null;

    if (drag.startedInsideGhost && !drag.moved) {
      const cur = stateRef.current;
      if (
        cur.mode === "match" &&
        cur.selection &&
        cur.playerView &&
        cur.playerView.step === "ChooseActionStep" &&
        cur.playerView.activeSeatNo === cur.viewerSeatNo
      ) {
        if (cur.soundEnabled) playPatchworkSfx("rotate");
        const pid = cur.playerView.buyablePatchIds[cur.selection.ringOffset];
        const patch = pid ? PATCHWORK_PATCH_MAP[pid] : null;
        cur.onChangeSelection(
          rotateOrFlipSelection(cur.selection, patch, "rotate")
        );
      }
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragQuiltRef.current?.pointerId === e.pointerId) {
      dragQuiltRef.current = null;
    }
  };

  return (
    <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden border-2 border-amber-500/40 bg-slate-950 shadow-2xl">
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onContextMenu={handleContextMenu}
        className="w-full h-full block touch-none select-none"
      />
    </div>
  );
}
