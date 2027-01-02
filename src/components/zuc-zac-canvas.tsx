"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  ParticleSystem,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawZucZacAttackTopCardPill2D,
  drawZucZacCard2D,
  drawZucZacCoin2D,
  drawZucZacDie2D,
  drawZucZacLobbyBg2D,
  drawZucZacTableBg2D,
  getZucZacCardBgImage,
  getZucZacCoverImage,
  getZucZacDiceSheetImage,
  getZucZacNumberSheetImage,
  getZucZacSumClusterImage,
  getZucZacTableBgImage,
  playZucZacSfx,
} from "@/canvas/zuc-zac-art";
import { ZucZacFxManager, type ZucZacFxAnchors } from "@/canvas/zuc-zac-fx";
import {
  getZucZacCard,
  ZUC_ZAC_MODES,
  type ZucZacCommand,
  type ZucZacPlayerView,
} from "@/cartridges/zuc-zac";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

interface ZucZacCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: ZucZacPlayerView | null;
  soundEnabled?: boolean;
  onDispatchCommand: (cmd: ZucZacCommand) => void;
}

function drawActionButton2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  opts: {
    fill: string;
    border?: string;
    textColor: string;
    hovered?: boolean;
    disabled?: boolean;
    fontSize?: number;
  }
) {
  const fonts = getCanvasFontFamilies();
  const r = Math.min(11, Math.round(h * 0.28));
  const offY = opts.disabled ? 2 : opts.hovered ? 4 : 3;
  const dy = opts.hovered && !opts.disabled ? -1 : 0;

  drawRoundedRect(ctx, x, y + offY, w, h, r);
  ctx.fillStyle = "rgba(4, 10, 20, 0.72)";
  ctx.fill();

  drawRoundedRect(ctx, x, y + dy, w, h, r);
  ctx.fillStyle = opts.fill;
  ctx.fill();
  ctx.strokeStyle = opts.border ?? "#0f172a";
  ctx.lineWidth = opts.hovered && !opts.disabled ? 2.4 : 1.8;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.textColor;
  ctx.font = `900 ${opts.fontSize ?? Math.max(11, Math.min(14, Math.round(h * 0.36)))}px ${fonts.sans}`;
  ctx.fillText(label, x + w / 2, y + dy + h / 2 + 0.5, w - 12);
}

export function ZucZacCanvas({
  mode,
  lobbySeats,
  viewerSeatNo,
  playerView,
  soundEnabled = true,
  onDispatchCommand,
}: ZucZacCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleSystem>(new ParticleSystem());
  const fxRef = useRef<ZucZacFxManager>(new ZucZacFxManager());
  const anchorsRef = useRef<ZucZacFxAnchors>({
    deckOrigin: { x: 400, y: 24 },
    goldBank: { x: 640, y: 24 },
    redBank: { x: 720, y: 24 },
    diceCenter: { x: 400, y: 580 },
    tableCenter: { x: 400, y: 320 },
    cardRects: new Map(),
    seatCenters: new Map(),
  });
  const rollStartMsRef = useRef<number>(0);
  const rollSeedRef = useRef<number>(1);
  const landedDiceRef = useRef<Set<number>>(new Set());
  const prevTableCardIdsRef = useRef<Set<string>>(new Set());
  const lastAnimIdRef = useRef<number>(0);
  const toastRef = useRef<{ text: string; tone: "gold" | "emerald" | "rose"; untilMs: number } | null>(null);
  const inspectedCardIdRef = useRef<string | null>(null);

  const stateRef = useRef({
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    soundEnabled,
    onDispatchCommand,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      soundEnabled,
      onDispatchCommand,
    };

    if (mode === "lobby" || !playerView) {
      toastRef.current = null;
      fxRef.current.reset();
      prevTableCardIdsRef.current.clear();
      lastAnimIdRef.current = 0;
      return;
    }

    const now = performance.now();
    // Cleanly reset stale animations/toast on fresh match start (turn 1, before first roll)
    if (playerView.turnNumber === 1 && !playerView.hasRolledThisTurn && !playerView.lastAnim) {
      toastRef.current = null;
      lastAnimIdRef.current = 0;
    }

    // Detect newly dealt / flipped table cards and animate them smoothly from the deck!
    const prevSet = prevTableCardIdsRef.current;
    const newlyDealt = playerView.tableCards.filter((id) => !prevSet.has(id));
    if (newlyDealt.length > 0) {
      fxRef.current.registerDealtCards(
        newlyDealt,
        anchorsRef.current.deckOrigin,
        now,
        newlyDealt.length >= 5 ? 55 : 40
      );
    }
    prevTableCardIdsRef.current = new Set(playerView.tableCards);

    const anim = playerView.lastAnim;
    if (anim && anim.id !== lastAnimIdRef.current) {
      lastAnimIdRef.current = anim.id;

      if (anim.kind === "ROLL") {
        const alreadyRolling =
          rollStartMsRef.current > 0 && now - rollStartMsRef.current < 260;
        if (!alreadyRolling) {
          rollStartMsRef.current = now;
          rollSeedRef.current = anim.id * 31 + 7;
          landedDiceRef.current = new Set();
          playZucZacSfx("roll", soundEnabled);
        }
      } else if (anim.kind === "ZUC_ZAC") {
        rollStartMsRef.current = now;
        rollSeedRef.current = anim.id * 37 + 11;
        landedDiceRef.current = new Set();
        playZucZacSfx("zuc_zac", soundEnabled);
        toastRef.current = { text: anim.textVi, tone: "gold", untilMs: now + 9000 };
      } else if (anim.kind === "CLAIM" || anim.kind === "COMBO") {
        playZucZacSfx("claim", soundEnabled);
        toastRef.current = { text: anim.textVi, tone: "emerald", untilMs: now + 6500 };
      } else if (anim.kind === "STEAL") {
        playZucZacSfx("steal", soundEnabled);
        toastRef.current = { text: anim.textVi, tone: "gold", untilMs: now + 7500 };
      } else if (anim.kind === "BUST") {
        playZucZacSfx("bust", soundEnabled);
        toastRef.current = { text: anim.textVi, tone: "rose", untilMs: now + 6500 };
      } else if (anim.kind === "WIN") {
        playZucZacSfx("win", soundEnabled);
        toastRef.current = { text: anim.textVi, tone: "gold", untilMs: now + 12000 };
      }

      fxRef.current.triggerAnim(anim, anchorsRef.current, particlesRef.current, now);
    }
  }, [mode, lobbySeats, viewerSeatNo, playerView, soundEnabled, onDispatchCommand]);

  useEffect(() => {
    getZucZacCoverImage();
    getZucZacTableBgImage();
    getZucZacCardBgImage();
    getZucZacDiceSheetImage();
    getZucZacNumberSheetImage();
    getZucZacSumClusterImage();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let resizeRaf = 0;
    let lastTime = performance.now();

    const syncSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(200, Math.floor(rect.width * dpr));
      const nextH = Math.max(200, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    const scheduleResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        syncSize();
      });
    };

    syncSize();
    const observer = new ResizeObserver(scheduleResize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      syncSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const isLandscape = width > height && height <= 500;
      const isDesktop = width >= 820 && height > 500;
      const fonts = getCanvasFontFamilies();
      const { mode: curMode, viewerSeatNo: curViewer, playerView: pv } = stateRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);

      const newHitRegions: HitRegion[] = [];
      const particles = particlesRef.current;

      if (curMode === "lobby" || !pv) {
        // --- LOBBY FULL-BLEED ART + TITLE ---
        drawZucZacLobbyBg2D(ctx, width, height);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const titleSize = isLandscape
          ? Math.min(28, Math.max(18, Math.round(width * 0.036)))
          : Math.min(42, Math.max(24, Math.round(width * 0.055)));
        const titleY = isLandscape ? Math.max(24, height * 0.11) : height * 0.11;
        ctx.font = `900 ${titleSize}px ${fonts.sans}`;
        ctx.lineJoin = "round";
        ctx.lineWidth = isLandscape ? 5 : 7;
        ctx.strokeStyle = "rgba(6, 12, 24, 0.92)";
        ctx.strokeText("ZUC ZAC", width * 0.5, titleY);
        ctx.fillStyle = "#fde047";
        ctx.fillText("ZUC ZAC", width * 0.5, titleY);

        const sub = "5 Xúc Xắc • 38 Lá Bài Mục Tiêu • Xu Vàng +15đ • 4 Chế Độ Tiệc Tùng";
        const subY = isLandscape ? titleY + 26 : titleY + 34;
        ctx.font = `700 ${isLandscape ? 10.5 : 12.5}px ${fonts.sans}`;
        const subH = isLandscape ? 20 : 24;
        const subW = Math.min(width - 24, ctx.measureText(sub).width + 26);
        drawRoundedRect(ctx, width * 0.5 - subW / 2, subY - subH / 2, subW, subH, 999);
        ctx.fillStyle = "rgba(6, 14, 24, 0.78)";
        ctx.fill();
        ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "#fef9c3";
        ctx.fillText(sub, width * 0.5, subY + 0.5, subW - 14);
      } else {
        // --- ACTIVE MATCH TABLETOP ---
        const shake = fxRef.current.getShakeOffset(now);
        if (shake.x !== 0 || shake.y !== 0) {
          ctx.translate(shake.x, shake.y);
        }
        drawZucZacTableBg2D(ctx, width, height);

        const isMyTurn = pv.activeSeatNo === curViewer && pv.step !== "Finished";
        const matchSet = new Set(pv.matchingTableCardIds);
        const isComboSecond = pv.comboClaimedIds.length === 1;
        const activeSeat = pv.seats.find((s) => s.seatNo === pv.activeSeatNo);
        const modeMeta = ZUC_ZAC_MODES[pv.mode];
        anchorsRef.current.tableCenter = { x: width / 2, y: height / 2 };

        // Compute live dice tumble state + staggered landing spark bursts + lock spring-pop!
        const computeDieVisual = (
          idx: number,
          die: (typeof pv.dice)[number],
          dieCenterX: number,
          dieCenterY: number
        ) => {
          const popScale = fxRef.current.getDiePopScale(idx, now);
          if (die.locked || !pv.hasRolledThisTurn || rollStartMsRef.current === 0) {
            return {
              face: die.value,
              anim:
                popScale !== 1
                  ? { angle: 0, scaleX: popScale, scaleY: popScale, jumpY: 0 }
                  : undefined,
            };
          }
          const elapsed = Math.max(0, now - rollStartMsRef.current);
          const airDur = 280 + idx * 46;
          const settleDur = 155;
          if (elapsed >= airDur + settleDur) {
            return {
              face: die.value,
              anim:
                popScale !== 1
                  ? { angle: 0, scaleX: popScale, scaleY: popScale, jumpY: 0 }
                  : undefined,
            };
          }
          const dir = idx % 2 === 0 ? 1 : -1;
          if (elapsed < airDur) {
            const p = elapsed / airDur;
            const cycle = Math.floor(elapsed / 50);
            const face = ((rollSeedRef.current + idx * 3 + cycle) % 6) + 1;
            return {
              face,
              anim: {
                angle: (1 - p) * dir * Math.PI * 2.4,
                scaleX: (0.7 + 0.3 * Math.abs(Math.cos(p * Math.PI * 4.5))) * popScale,
                scaleY: (1 + 0.16 * Math.sin(p * Math.PI)) * popScale,
                jumpY: -Math.sin(p * Math.PI) * 21,
              },
            };
          }
          if (!landedDiceRef.current.has(idx)) {
            landedDiceRef.current.add(idx);
            fxRef.current.triggerDieLandBurst(dieCenterX, dieCenterY, particles, now);
          }
          const sp = (elapsed - airDur) / settleDur;
          const squash = Math.sin(sp * Math.PI) * (1 - sp) * 0.16;
          return {
            face: die.value,
            anim: {
              angle: Math.sin(sp * Math.PI * 2) * (1 - sp) * 0.11 * dir,
              scaleX: (1 + squash) * popScale,
              scaleY: (1 - squash) * popScale,
              jumpY: -Math.sin(sp * Math.PI) * 5 * (1 - sp),
            },
          };
        };

        // Shared helper: render a table cards grid cleanly inside any bounding rect
        const drawTableCardsGrid = (
          gx: number,
          gy: number,
          gw: number,
          gh: number,
          preferredCols: number
        ) => {
          const cards = pv.tableCards;
          const count = cards.length;
          if (count === 0) return;

          const cols =
            count <= 8
              ? preferredCols
              : preferredCols === 3
                ? count <= 9
                  ? 3
                  : 4
                : count <= 10
                  ? 5
                  : 6;
          const rows = Math.ceil(count / cols);
          const gap = isLandscape ? 6 : 8;
          const cardAspect = 600 / 840; // exact 5:7 physical Zuc Zac card aspect ratio!
          const maxW = (gw - (cols - 1) * gap) / cols;
          const maxH = (gh - (rows - 1) * gap) / rows;
          const cw = Math.max(58, Math.min(maxW, maxH * cardAspect));
          const ch = Math.max(66, Math.min(maxH, cw / cardAspect));
          const actualCw = Math.min(maxW, ch * cardAspect);
          const actualCh = ch;

          const totalH = rows * actualCh + (rows - 1) * gap;
          const startY = gy + Math.max(0, Math.floor((gh - totalH) / 2));

          cards.forEach((cardId, idx) => {
            const r = Math.floor(idx / cols);
            const c = idx % cols;
            const rowCount =
              r === rows - 1 && count % cols !== 0 ? count % cols : cols;
            const rowW = rowCount * actualCw + (rowCount - 1) * gap;
            const rowStartX = gx + Math.floor((gw - rowW) / 2);
            const cx = rowStartX + c * (actualCw + gap);
            const cy = startY + r * (actualCh + gap);

            const def = getZucZacCard(cardId);
            const isMatch = isMyTurn && pv.hasRolledThisTurn && matchSet.has(cardId);
            const rId = `zz-card-${cardId}`;
            const hov = hoveredIdRef.current === rId;

            anchorsRef.current.cardRects.set(cardId, {
              x: cx,
              y: cy,
              w: actualCw,
              h: actualCh,
            });

            newHitRegions.push({
              id: rId,
              shape: "rect",
              x: cx,
              y: cy,
              width: actualCw,
              height: actualCh,
              cursor: isMatch ? "pointer" : "help",
              data: isMatch
                ? { type: "claim-card", cardId }
                : { type: "inspect-card", cardId },
            });

            const deal = fxRef.current.getCardDealTransform(cardId, cx, cy, now);
            if (deal) {
              ctx.save();
              ctx.globalAlpha = deal.alpha;
              ctx.translate(deal.x + actualCw / 2, deal.y + actualCh / 2);
              ctx.rotate(deal.angle);
              ctx.scale(deal.scale, deal.scale);
              drawZucZacCard2D(ctx, -actualCw / 2, -actualCh / 2, actualCw, actualCh, def, {
                matching: isMatch,
                hovered: hov,
                isComboSecond,
                nowMs: now,
                compact: isLandscape,
              });
              ctx.restore();
            } else {
              drawZucZacCard2D(ctx, cx, cy, actualCw, actualCh, def, {
                matching: isMatch,
                hovered: hov,
                isComboSecond,
                nowMs: now,
                compact: isLandscape,
              });
            }
          });
        };

        // Shared helper: render Dice Row + Primary Action Buttons inside a Dock rect
        const drawDiceAndActionsDock = (
          dx: number,
          dy: number,
          dw: number,
          dh: number,
          opts: { inlineDesktop?: boolean }
        ) => {
          drawRoundedRect(ctx, dx, dy, dw, dh, 14);
          ctx.fillStyle = "rgba(8, 20, 32, 0.9)";
          ctx.fill();
          ctx.strokeStyle = isMyTurn
            ? pv.isFiveOfAKind
              ? "#fde047"
              : "rgba(52, 211, 153, 0.65)"
            : "rgba(148, 163, 184, 0.28)";
          ctx.lineWidth = isMyTurn ? 2 : 1.2;
          ctx.stroke();

          const canToggle =
            isMyTurn &&
            pv.hasRolledThisTurn &&
            pv.rollsLeft > 0 &&
            pv.comboClaimedIds.length === 0;
          const canRoll =
            isMyTurn &&
            pv.rollsLeft > 0 &&
            pv.comboClaimedIds.length === 0 &&
            (!pv.hasRolledThisTurn || pv.dice.some((d) => !d.locked));
          const hasAnyClaim =
            pv.matchingTableCardIds.length > 0 || pv.stealableSeatNos.length > 0;

          if (opts.inlineDesktop) {
            // Desktop: Left = 5 big dice + roll indicator; Right = big primary action buttons!
            const dieSize = Math.min(60, Math.max(46, dh - 20));
            const dieGap = 10;
            const diceRowW = 5 * dieSize + 4 * dieGap;
            const actionsW = Math.min(340, dw - diceRowW - 44);
            const totalContentW = diceRowW + 22 + actionsW;
            const startX = dx + Math.round((dw - totalContentW) / 2);
            const dieY = dy + Math.round((dh - dieSize) / 2);

            anchorsRef.current.diceCenter = {
              x: startX + diceRowW / 2,
              y: dieY + dieSize / 2,
            };

            pv.dice.forEach((die, idx) => {
              const x = startX + idx * (dieSize + dieGap);
              const rId = `zz-die-${idx}`;
              const hov = hoveredIdRef.current === rId;
              if (canToggle) {
                newHitRegions.push({
                  id: rId,
                  shape: "rect",
                  x,
                  y: dieY - 4,
                  width: dieSize,
                  height: dieSize + 8,
                  cursor: "pointer",
                  data: { type: "toggle-lock", dieIndex: idx },
                });
              }
              const vis = computeDieVisual(idx, die, x + dieSize / 2, dieY + dieSize / 2);
              drawZucZacDie2D(ctx, x, dieY, dieSize, vis.face, {
                locked: die.locked,
                hovered: canToggle && hov,
                dimmed: !pv.hasRolledThisTurn,
                jackpotGlow: pv.isFiveOfAKind,
                anim: vis.anim,
              });
            });

            const actX = startX + diceRowW + 22;
            const btnH = 42;
            const btnY = dy + Math.round((dh - btnH) / 2);

            if (isMyTurn) {
              if (pv.canFinishCombo) {
                const finId = "zz-btn-finish-combo";
                newHitRegions.push({
                  id: finId,
                  shape: "rect",
                  x: actX,
                  y: btnY,
                  width: actionsW,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "finish-combo" },
                });
                drawActionButton2D(ctx, actX, btnY, actionsW, btnH, "XONG LƯỢT (ĐỦ 1 LÁ)", {
                  fill: "#4ade80",
                  textColor: "#052e16",
                  hovered: hoveredIdRef.current === finId,
                });
              } else if (!pv.hasRolledThisTurn) {
                const rId = "zz-btn-roll";
                newHitRegions.push({
                  id: rId,
                  shape: "rect",
                  x: actX,
                  y: btnY,
                  width: actionsW,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "roll" },
                });
                drawActionButton2D(ctx, actX, btnY, actionsW, btnH, "TUNG 5 XÚC XẮC (3 LẦN)", {
                  fill: "#facc15",
                  border: "#78350f",
                  textColor: "#1c1917",
                  hovered: hoveredIdRef.current === rId,
                });
              } else {
                const gap = 8;
                const wRoll = canRoll ? Math.round(actionsW * 0.56) : 0;
                const wBust = canRoll ? actionsW - wRoll - gap : actionsW;

                if (canRoll) {
                  const rId = "zz-btn-roll";
                  newHitRegions.push({
                    id: rId,
                    shape: "rect",
                    x: actX,
                    y: btnY,
                    width: wRoll,
                    height: btnH,
                    cursor: "pointer",
                    data: { type: "roll" },
                  });
                  drawActionButton2D(
                    ctx,
                    actX,
                    btnY,
                    wRoll,
                    btnH,
                    `TUNG LẠI (${pv.rollsLeft})`,
                    {
                      fill: "#38bdf8",
                      textColor: "#082f49",
                      hovered: hoveredIdRef.current === rId,
                    }
                  );
                }

                const bustX = canRoll ? actX + wRoll + gap : actX;
                const bId = "zz-btn-bust";
                newHitRegions.push({
                  id: bId,
                  shape: "rect",
                  x: bustX,
                  y: btnY,
                  width: wBust,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "bust" },
                });
                const bustLabel =
                  pv.mode === "arena"
                    ? hasAnyClaim
                      ? "Bỏ lượt (-1 mạng)"
                      : "TRƯỢT (-1 MẠNG)"
                    : hasAnyClaim
                      ? "Bỏ lượt (-5đ)"
                      : "TRƯỢT (-5đ & +1 BÀI)";
                drawActionButton2D(ctx, bustX, btnY, wBust, btnH, bustLabel, {
                  fill: !hasAnyClaim && !canRoll ? "#ef4444" : "#334155",
                  border: !hasAnyClaim && !canRoll ? "#fecaca" : "#64748b",
                  textColor: "#ffffff",
                  hovered: hoveredIdRef.current === bId,
                  fontSize: 11.5,
                });
              }
            } else {
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = pv.step === "Finished" ? "#fde047" : "#cbd5e1";
              ctx.font = `800 13px ${fonts.sans}`;
              ctx.fillText(
                pv.step === "Finished"
                  ? "TRẬN ĐẤU KẾT THÚC"
                  : `Đang tới lượt ${activeSeat?.displayName ?? "..."}`,
                actX + actionsW / 2,
                dy + dh / 2 + 0.5,
                actionsW
              );
            }
          } else {
            // Stacked Dice Row (top) + Action Buttons Row (bottom) for Mobile Landscape Left Column & Mobile Portrait Bottom Dock!
            const padIn = 6;
            const btnH = isLandscape ? 34 : 40;
            const dieGap = 5;
            const availDieW = dw - padIn * 2;
            const maxDieH = dh - btnH - 16;
            const dieSize = Math.max(
              30,
              Math.min(54, maxDieH, Math.floor((availDieW - 4 * dieGap) / 5))
            );
            const diceRowW = 5 * dieSize + 4 * dieGap;
            const startX = dx + Math.round((dw - diceRowW) / 2);
            const dieY = dy + Math.max(5, Math.round((dh - btnH - 8 - dieSize) / 2));

            anchorsRef.current.diceCenter = {
              x: startX + diceRowW / 2,
              y: dieY + dieSize / 2,
            };

            pv.dice.forEach((die, idx) => {
              const x = startX + idx * (dieSize + dieGap);
              const rId = `zz-die-${idx}`;
              const hov = hoveredIdRef.current === rId;
              if (canToggle) {
                newHitRegions.push({
                  id: rId,
                  shape: "rect",
                  x: x - 2,
                  y: dieY - 3,
                  width: dieSize + 4,
                  height: dieSize + 6,
                  cursor: "pointer",
                  data: { type: "toggle-lock", dieIndex: idx },
                });
              }
              const vis = computeDieVisual(idx, die, x + dieSize / 2, dieY + dieSize / 2);
              drawZucZacDie2D(ctx, x, dieY, dieSize, vis.face, {
                locked: die.locked,
                hovered: canToggle && hov,
                dimmed: !pv.hasRolledThisTurn,
                jackpotGlow: pv.isFiveOfAKind,
                anim: vis.anim,
              });
            });

            const btnY = dy + dh - btnH - 5;
            const btnW = dw - padIn * 2;
            const btnX = dx + padIn;

            if (isMyTurn) {
              if (pv.canFinishCombo) {
                const finId = "zz-btn-finish-combo";
                newHitRegions.push({
                  id: finId,
                  shape: "rect",
                  x: btnX,
                  y: btnY,
                  width: btnW,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "finish-combo" },
                });
                drawActionButton2D(ctx, btnX, btnY, btnW, btnH, "XONG LƯỢT COMBO", {
                  fill: "#4ade80",
                  textColor: "#052e16",
                  hovered: hoveredIdRef.current === finId,
                });
              } else if (!pv.hasRolledThisTurn) {
                const rId = "zz-btn-roll";
                newHitRegions.push({
                  id: rId,
                  shape: "rect",
                  x: btnX,
                  y: btnY,
                  width: btnW,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "roll" },
                });
                drawActionButton2D(ctx, btnX, btnY, btnW, btnH, "TUNG 5 XÚC XẮC", {
                  fill: "#facc15",
                  border: "#78350f",
                  textColor: "#1c1917",
                  hovered: hoveredIdRef.current === rId,
                });
              } else {
                const gap = 6;
                const wRoll = canRoll ? Math.round((btnW - gap) * 0.56) : 0;
                const wBust = canRoll ? btnW - gap - wRoll : btnW;
                if (canRoll) {
                  const rId = "zz-btn-roll";
                  newHitRegions.push({
                    id: rId,
                    shape: "rect",
                    x: btnX,
                    y: btnY,
                    width: wRoll,
                    height: btnH,
                    cursor: "pointer",
                    data: { type: "roll" },
                  });
                  drawActionButton2D(
                    ctx,
                    btnX,
                    btnY,
                    wRoll,
                    btnH,
                    `Tung lại (${pv.rollsLeft})`,
                    {
                      fill: "#38bdf8",
                      textColor: "#082f49",
                      hovered: hoveredIdRef.current === rId,
                      fontSize: isLandscape ? 11 : 12.5,
                    }
                  );
                }
                const bustX = canRoll ? btnX + wRoll + gap : btnX;
                const bId = "zz-btn-bust";
                newHitRegions.push({
                  id: bId,
                  shape: "rect",
                  x: bustX,
                  y: btnY,
                  width: wBust,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "bust" },
                });
                const bustLabel =
                  pv.mode === "arena"
                    ? "Trượt (-1 mạng)"
                    : !hasAnyClaim && !canRoll
                      ? "TRƯỢT (-5đ)"
                      : "Bỏ (-5đ)";
                drawActionButton2D(ctx, bustX, btnY, wBust, btnH, bustLabel, {
                  fill: !hasAnyClaim && !canRoll ? "#ef4444" : "#334155",
                  border: !hasAnyClaim && !canRoll ? "#fecaca" : "#64748b",
                  textColor: "#ffffff",
                  hovered: hoveredIdRef.current === bId,
                  fontSize: isLandscape ? 10.5 : 12,
                });
              }
            } else {
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = pv.step === "Finished" ? "#fde047" : "#cbd5e1";
              ctx.font = `800 11.5px ${fonts.sans}`;
              ctx.fillText(
                pv.step === "Finished"
                  ? "VÁN ĐẤU KẾT THÚC"
                  : `Lượt của ${activeSeat?.displayName ?? "..."}`,
                btnX + btnW / 2,
                btnY + btnH / 2 + 0.5,
                btnW
              );
            }
          }
        };

        // Shared helper: render a compact player tile (works in Desktop strip, Landscape left rail, and Portrait top strip!)
        const drawPlayerTile = (
          seat: (typeof pv.seats)[number],
          px: number,
          py: number,
          pw: number,
          ph: number
        ) => {
          const isActive = seat.seatNo === pv.activeSeatNo && pv.step !== "Finished";
          const isMe = seat.seatNo === curViewer;
          const isWinner = pv.winnerSeatNos.includes(seat.seatNo);
          const canSteal = isMyTurn && seat.canBeStolen && seat.topCardId !== null;
          const topCard = seat.topCardId ? getZucZacCard(seat.topCardId) : null;
          anchorsRef.current.seatCenters.set(seat.seatNo, {
            x: px + pw / 2,
            y: py + ph / 2,
          });
          const flash = fxRef.current.getSeatFlash(seat.seatNo, now);

          drawRoundedRect(ctx, px, py, pw, ph, 10);
          ctx.fillStyle = seat.eliminated
            ? "rgba(30, 41, 59, 0.55)"
            : isWinner
              ? "rgba(120, 53, 15, 0.78)"
              : isActive
                ? "rgba(15, 38, 52, 0.96)"
                : "rgba(9, 20, 32, 0.86)";
          ctx.fill();
          if (flash) {
            ctx.save();
            ctx.globalAlpha = flash.alpha * 0.28;
            ctx.fillStyle = flash.color;
            ctx.fill();
            ctx.restore();
          }
          ctx.strokeStyle = flash
            ? flash.color
            : canSteal
              ? "#fb7185"
              : isWinner || isActive
                ? "#facc15"
                : isMe
                  ? "rgba(52, 211, 153, 0.55)"
                  : "rgba(148, 163, 184, 0.26)";
          ctx.lineWidth = flash || canSteal || isActive || isWinner ? 2.4 : 1.1;
          ctx.stroke();

          // Name & Score
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = seat.eliminated
            ? "#94a3b8"
            : isActive
              ? "#fde047"
              : isMe
                ? "#6ee7b7"
                : "#f8fafc";
          ctx.font = `900 ${ph < 42 ? 10.5 : 11.5}px ${fonts.sans}`;
          ctx.fillText(
            `${isActive ? "▶ " : ""}${seat.displayName}${isMe ? " (BẠN)" : ""}`,
            px + 8,
            py + Math.min(13, ph * 0.3),
            pw - 56
          );

          // Score pill right-aligned
          ctx.textAlign = "right";
          ctx.fillStyle = seat.score < 0 ? "#fca5a5" : "#fde047";
          ctx.font = `900 ${ph < 42 ? 12 : 13.5}px ${fonts.mono}`;
          ctx.fillText(`${seat.score}đ`, px + pw - 8, py + Math.min(13, ph * 0.3));

          // Bottom metadata row: Card count, Gold/Red tokens, Arena lives, or Attack STEAL / Top-Card Dice Hint pill!
          const botY = py + ph - Math.min(13, ph * 0.3);
          if (canSteal && topCard) {
            const stId = `zz-steal-${seat.seatNo}`;
            const stHov = hoveredIdRef.current === stId;
            const stW = pw - 12;
            const stH = Math.max(19, Math.min(24, Math.round(ph * 0.44)));
            const stY = py + ph - stH - 4;
            newHitRegions.push({
              id: stId,
              shape: "rect",
              x: px + 6,
              y: stY,
              width: stW,
              height: stH,
              cursor: "pointer",
              data: { type: "steal-card", targetSeatNo: seat.seatNo },
            });
            drawZucZacAttackTopCardPill2D(ctx, px + 6, stY, stW, stH, topCard, {
              canSteal: true,
              hovered: stHov,
            });
          } else if (pv.mode === "attack" && topCard) {
            const pillH = Math.max(18, Math.min(22, Math.round(ph * 0.42)));
            const pillY = py + ph - pillH - 4;
            const countText = `${seat.claimedCards.length} lá`;
            ctx.textAlign = "left";
            ctx.fillStyle = "#94a3b8";
            ctx.font = `700 9.5px ${fonts.sans}`;
            const countW = Math.ceil(ctx.measureText(countText).width) + 6;
            ctx.fillText(countText, px + 8, pillY + pillH / 2 + 0.5);

            const pillX = px + 8 + countW;
            const pillW = Math.max(64, pw - 14 - countW);
            const inspId = `zz-top-insp-${seat.seatNo}`;
            const inspHov = hoveredIdRef.current === inspId;
            newHitRegions.push({
              id: inspId,
              shape: "rect",
              x: pillX,
              y: pillY,
              width: pillW,
              height: pillH,
              cursor: "pointer",
              data: { type: "inspect-card", cardId: topCard.id },
            });
            drawZucZacAttackTopCardPill2D(ctx, pillX, pillY, pillW, pillH, topCard, {
              canSteal: false,
              hovered: inspHov,
            });
          } else {
            ctx.textAlign = "left";
            ctx.fillStyle = "#94a3b8";
            ctx.font = `700 9.5px ${fonts.sans}`;
            const parts = [`${seat.claimedCards.length} lá`];
            if (pv.mode === "arena") parts.push(`${seat.lives} mạng`);
            if (seat.goldTokens > 0) parts.push(`Vàng×${seat.goldTokens}`);
            if (seat.redTokens > 0) parts.push(`Đỏ×${seat.redTokens}`);
            ctx.fillText(parts.join(" • "), px + 8, botY, pw - 16);
          }
        };

        // =================================================================
        // LAYOUT BRANCH 1: DESKTOP (>= 820 x > 500)
        // =================================================================
        if (isDesktop) {
          const pad = 12;
          // 1. Top Compact Status Strip
          const barH = 38;
          drawRoundedRect(ctx, pad, 8, width - pad * 2, barH, 12);
          ctx.fillStyle = "rgba(8, 20, 32, 0.88)";
          ctx.fill();
          ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 12.5px ${fonts.sans}`;
          ctx.fillText(
            `ZUC ZAC • ${modeMeta.shortVi.toUpperCase()}`,
            pad + 12,
            8 + barH / 2 + 0.5
          );

          ctx.fillStyle = "#cbd5e1";
          ctx.font = `700 11.5px ${fonts.sans}`;
          ctx.fillText(
            `Chồng bài: ${pv.deckCount} lá   •   Trên bàn: ${pv.tableCards.length}/12 lá`,
            pad + 220,
            8 + barH / 2 + 0.5
          );

          // Gold & Red coin bank counters on right side of top strip
          const rightEnd = width - pad - 14;
          anchorsRef.current.deckOrigin = { x: pad + 260, y: 8 + barH / 2 };
          anchorsRef.current.goldBank = { x: rightEnd - 155, y: 8 + barH / 2 };
          anchorsRef.current.redBank = { x: rightEnd - 72, y: 8 + barH / 2 };
          drawZucZacCoin2D(ctx, rightEnd - 155, 8 + barH / 2, 11, "gold");
          ctx.textAlign = "left";
          ctx.fillStyle = "#fef08a";
          ctx.font = `800 11.5px ${fonts.mono}`;
          ctx.fillText(`×${pv.goldSupply}`, rightEnd - 140, 8 + barH / 2 + 0.5);

          drawZucZacCoin2D(ctx, rightEnd - 72, 8 + barH / 2, 11, "red");
          ctx.fillStyle = "#fecaca";
          ctx.fillText(`×${pv.redSupply}`, rightEnd - 57, 8 + barH / 2 + 0.5);

          // 2. Player Scoreboard Row
          const pTop = 54;
          const pH = pv.mode === "attack" ? 56 : 48;
          const pGap = 8;
          const pCols = pv.seats.length;
          const pW = Math.min(260, Math.floor((width - pad * 2 - (pCols - 1) * pGap) / pCols));
          const pTotalW = pCols * pW + (pCols - 1) * pGap;
          const pStartX = Math.round((width - pTotalW) / 2);
          pv.seats.forEach((seat, idx) => {
            drawPlayerTile(seat, pStartX + idx * (pW + pGap), pTop, pW, pH);
          });

          // 3. Bottom Velvet Dice & Action Dock
          const dockH = 82;
          const dockY = height - dockH - 10;
          const dockW = Math.min(780, width - pad * 2);
          const dockX = Math.round((width - dockW) / 2);
          drawDiceAndActionsDock(dockX, dockY, dockW, dockH, { inlineDesktop: true });

          // 4. Center Spacious Target Cards Grid
          const gridTop = pTop + pH + 10;
          const gridH = Math.max(180, dockY - gridTop - 10);
          drawTableCardsGrid(pad + 6, gridTop, width - (pad + 6) * 2, gridH, 4);

        // =================================================================
        // LAYOUT BRANCH 2: MOBILE LANDSCAPE (h <= 500 && w > h) — 2-COLUMN SIDE-BY-SIDE ARENA!
        // =================================================================
        } else if (isLandscape) {
          const pad = 6;
          const colGap = 7;
          const innerH = height - pad * 2;
          const leftW = Math.max(216, Math.min(286, Math.round(width * 0.34)));
          const leftX = pad;
          const rightX = leftX + leftW + colGap;
          const rightW = Math.max(280, width - rightX - pad);

          // Left Top: Compact Info Bar (Deck, Table X/12, Gold/Red Coins)
          const infoH = 26;
          drawRoundedRect(ctx, leftX, pad, leftW, infoH, 8);
          ctx.fillStyle = "rgba(8, 20, 32, 0.9)";
          ctx.fill();
          ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 9.5px ${fonts.sans}`;
          ctx.fillText(
            `Rút:${pv.deckCount} • Bàn:${pv.tableCards.length}/12`,
            leftX + 7,
            pad + infoH / 2 + 0.5
          );

          anchorsRef.current.deckOrigin = { x: leftX + 44, y: pad + infoH / 2 };
          anchorsRef.current.goldBank = { x: leftX + leftW - 76, y: pad + infoH / 2 };
          anchorsRef.current.redBank = { x: leftX + leftW - 32, y: pad + infoH / 2 };
          drawZucZacCoin2D(ctx, leftX + leftW - 76, pad + infoH / 2, 8, "gold");
          ctx.fillStyle = "#fef08a";
          ctx.font = `800 9.5px ${fonts.mono}`;
          ctx.fillText(`×${pv.goldSupply}`, leftX + leftW - 65, pad + infoH / 2 + 0.5);

          drawZucZacCoin2D(ctx, leftX + leftW - 32, pad + infoH / 2, 8, "red");
          ctx.fillStyle = "#fecaca";
          ctx.fillText(`×${pv.redSupply}`, leftX + leftW - 21, pad + infoH / 2 + 0.5);

          // Left Bottom: Big Dice & Action Dock!
          const dockH = Math.min(104, Math.max(88, Math.round(innerH * 0.32)));
          const dockY = height - pad - dockH;
          drawDiceAndActionsDock(leftX, dockY, leftW, dockH, { inlineDesktop: false });

          // Left Middle: Player Tiles (1-2 cols depending on player count)
          const pTop = pad + infoH + 5;
          const pAvailH = Math.max(60, dockY - pTop - 5);
          const pGap = 4;
          const pCols = pv.seats.length >= 4 ? 2 : 1;
          const pRows = Math.ceil(pv.seats.length / pCols);
          const pTileW = (leftW - (pCols - 1) * pGap) / pCols;
          const pTileH = Math.min(
            pv.mode === "attack" ? 58 : 54,
            Math.floor((pAvailH - (pRows - 1) * pGap) / pRows)
          );
          pv.seats.forEach((seat, idx) => {
            const r = Math.floor(idx / pCols);
            const c = idx % pCols;
            drawPlayerTile(
              seat,
              leftX + c * (pTileW + pGap),
              pTop + r * (pTileH + pGap),
              pTileW,
              pTileH
            );
          });

          // Right Side: HUGE Table Cards Grid filling 66% of the landscape viewport!
          const hdrH = 16;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle =
            isMyTurn && pv.matchingTableCardIds.length > 0 ? "#6ee7b7" : "#cbd5e1";
          ctx.font = `900 10px ${fonts.sans}`;
          ctx.fillText(
            isMyTurn && pv.hasRolledThisTurn
              ? pv.matchingTableCardIds.length > 0
                ? `CHỌN LÁ BÀI SÁNG XANH ĐỂ LẤY (${pv.matchingTableCardIds.length} LÁ KHỚP)`
                : pv.rollsLeft > 0
                  ? "Bấm xúc xắc để GIỮ rồi Tung lại!"
                  : "Không khớp lá nào — Bấm Trượt lượt"
              : `BÀN MỤC TIÊU (${pv.tableCards.length}/12 LÁ) • ${modeMeta.shortVi.toUpperCase()}`,
            rightX + rightW / 2,
            pad + 8,
            rightW - 8
          );
          drawTableCardsGrid(rightX, pad + hdrH + 2, rightW, innerH - hdrH - 2, 4);

        // =================================================================
        // LAYOUT BRANCH 3: MOBILE PORTRAIT (w < 640 && h >= w) — STACKED THUMB-FRIENDLY ARENA!
        // =================================================================
        } else {
          const pad = 8;
          const innerW = width - pad * 2;

          // 1. Top Status Bar
          const infoH = 30;
          drawRoundedRect(ctx, pad, 6, innerW, infoH, 9);
          ctx.fillStyle = "rgba(8, 20, 32, 0.9)";
          ctx.fill();
          ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
          ctx.lineWidth = 1.1;
          ctx.stroke();

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 10.5px ${fonts.sans}`;
          ctx.fillText(
            `${modeMeta.shortVi} • Rút:${pv.deckCount} • Bàn:${pv.tableCards.length}/12`,
            pad + 8,
            6 + infoH / 2 + 0.5
          );
          anchorsRef.current.deckOrigin = { x: pad + 90, y: 6 + infoH / 2 };
          anchorsRef.current.goldBank = { x: pad + innerW - 76, y: 6 + infoH / 2 };
          anchorsRef.current.redBank = { x: pad + innerW - 30, y: 6 + infoH / 2 };
          drawZucZacCoin2D(ctx, pad + innerW - 76, 6 + infoH / 2, 9, "gold");
          ctx.fillStyle = "#fef08a";
          ctx.font = `800 10px ${fonts.mono}`;
          ctx.fillText(`×${pv.goldSupply}`, pad + innerW - 64, 6 + infoH / 2 + 0.5);
          drawZucZacCoin2D(ctx, pad + innerW - 30, 6 + infoH / 2, 9, "red");
          ctx.fillStyle = "#fecaca";
          ctx.fillText(`×${pv.redSupply}`, pad + innerW - 18, 6 + infoH / 2 + 0.5);

          // 2. Compact Player Tiles Grid (2 cols for <= 4 players, 3 cols for 5-6)
          const pTop = 42;
          const pCols = pv.seats.length === 1 ? 1 : pv.seats.length <= 4 ? 2 : 3;
          const pRows = Math.ceil(pv.seats.length / pCols);
          const pGap = 5;
          const pTileW = (innerW - (pCols - 1) * pGap) / pCols;
          const pTileH =
            pv.mode === "attack"
              ? pRows === 1
                ? 56
                : 48
              : pRows === 1
                ? 46
                : 40;
          pv.seats.forEach((seat, idx) => {
            const r = Math.floor(idx / pCols);
            const c = idx % pCols;
            drawPlayerTile(
              seat,
              pad + c * (pTileW + pGap),
              pTop + r * (pTileH + pGap),
              pTileW,
              pTileH
            );
          });
          const pBottom = pTop + pRows * pTileH + (pRows - 1) * pGap;

          // 3. Bottom Thumb-Friendly Dice & Action Dock
          const dockH = 114;
          const dockY = height - dockH - 8;
          drawDiceAndActionsDock(pad, dockY, innerW, dockH, { inlineDesktop: false });

          // 4. Center Target Cards Grid
          const gridTop = pBottom + 8;
          const gridH = Math.max(160, dockY - gridTop - 8);
          drawTableCardsGrid(pad, gridTop, innerW, gridH, 3);
        }

        // Auto-hiding floating event toast (never blocks clicks, crisp contrast!)
        const toast = toastRef.current;
        if (toast && now < toast.untilMs) {
          const fade = Math.min(1, (toast.untilMs - now) / 600);
          ctx.save();
          ctx.globalAlpha = fade;
          const tFont = isLandscape ? 11 : 12;
          ctx.font = `800 ${tFont}px ${fonts.sans}`;
          const tw = Math.min(width - 28, ctx.measureText(toast.text).width + 28);
          const th = 26;
          const tx = Math.round((width - tw) / 2);
          const ty = isDesktop ? 106 : isLandscape ? 6 : height - 152;
          drawRoundedRect(ctx, tx, ty, tw, th, 999);
          ctx.fillStyle =
            toast.tone === "gold"
              ? "rgba(120, 53, 15, 0.95)"
              : toast.tone === "rose"
                ? "rgba(136, 19, 55, 0.95)"
                : "rgba(6, 78, 59, 0.95)";
          ctx.fill();
          ctx.strokeStyle =
            toast.tone === "gold"
              ? "#fde047"
              : toast.tone === "rose"
                ? "#fb7185"
                : "#34d399";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffffff";
          ctx.fillText(toast.text, tx + tw / 2, ty + th / 2 + 0.5, tw - 16);
          ctx.restore();
        }

        // Card Info Lightbox when user taps a non-matching card to read its full Vietnamese rule!
        if (inspectedCardIdRef.current) {
          const inspCard = getZucZacCard(inspectedCardIdRef.current);
          newHitRegions.length = 0;
          newHitRegions.push({
            id: "zz-close-inspect",
            shape: "rect",
            x: 0,
            y: 0,
            width,
            height,
            cursor: "pointer",
            data: { type: "close-inspect" },
          });

          ctx.save();
          ctx.fillStyle = "rgba(4, 10, 20, 0.78)";
          ctx.fillRect(0, 0, width, height);

          const modalW = Math.min(340, width - 28);
          const modalH = isLandscape ? Math.min(220, height - 24) : 250;
          const mx = Math.round((width - modalW) / 2);
          const my = Math.round((height - modalH) / 2);

          drawRoundedRect(ctx, mx, my, modalW, modalH, 16);
          ctx.fillStyle = "#0f172a";
          ctx.fill();
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 2.4;
          ctx.stroke();

          const previewW = isLandscape ? 102 : 114;
          const previewH = Math.round(previewW * (840 / 600));
          drawZucZacCard2D(ctx, mx + 14, my + Math.round((modalH - previewH) / 2), previewW, previewH, inspCard, {
            matching: false,
            hovered: false,
            nowMs: now,
          });

          const tx = mx + 14 + previewW + 14;
          const tw = modalW - previewW - 38;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 15px ${fonts.sans}`;
          ctx.fillText(inspCard.nameVi, tx, my + 32, tw);

          ctx.fillStyle = "#34d399";
          ctx.font = `800 12px ${fonts.mono}`;
          ctx.fillText(`Điểm thưởng: +${inspCard.points}đ`, tx, my + 54, tw);

          // Wrap Vietnamese description
          const words = inspCard.descVi.split(/\s+/);
          const lines: string[] = [];
          let cur = "";
          ctx.font = `600 11.5px ${fonts.sans}`;
          for (const word of words) {
            const cand = cur ? `${cur} ${word}` : word;
            if (ctx.measureText(cand).width <= tw || !cur) cur = cand;
            else {
              lines.push(cur);
              cur = word;
            }
          }
          if (cur) lines.push(cur);
          ctx.fillStyle = "#e2e8f0";
          lines.slice(0, 5).forEach((ln, li) => {
            ctx.fillText(ln, tx, my + 82 + li * 17, tw);
          });

          drawActionButton2D(ctx, tx, my + modalH - 46, tw, 34, "Đóng", {
            fill: "#334155",
            border: "#94a3b8",
            textColor: "#f8fafc",
            hovered: false,
          });
          ctx.restore();
        }

        // Victory confetti
        if (pv.step === "Finished" && Math.random() < 0.38) {
          particles.spawn({
            x: Math.random() * width,
            y: -6,
            vx: (Math.random() - 0.5) * 45,
            vy: 55 + Math.random() * 75,
            radius: 2.5 + Math.random() * 2.5,
            color: ["#fde047", "#34d399", "#38bdf8", "#fb7185"][
              Math.floor(Math.random() * 4)
            ],
            life: 2.4,
            maxLife: 2.4,
          });
        }
      }

      particles.update(dt);
      particles.draw(ctx);
      fxRef.current.render(ctx, particles, width, height, now);

      hitRegionsRef.current = newHitRegions;
      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      observer.disconnect();
    };
  }, []);

  const getPointerCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getPointerCoords(e);
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    hoveredIdRef.current = hit?.id ?? null;
    e.currentTarget.style.cursor = hit?.cursor ?? "default";
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getPointerCoords(e);
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    if (!hit?.data) return;
    const data = hit.data as Record<string, unknown>;
    const dispatch = stateRef.current.onDispatchCommand;

    if (data.type === "roll") {
      rollStartMsRef.current = performance.now();
      rollSeedRef.current = Math.floor(Math.random() * 10000) + 1;
      landedDiceRef.current = new Set();
      playZucZacSfx("roll", stateRef.current.soundEnabled);
      dispatch({ type: "ROLL_DICE" });
    } else if (data.type === "toggle-lock") {
      const dieIndex = Number(data.dieIndex);
      const curDie = stateRef.current.playerView?.dice[dieIndex];
      const cx = hit.shape === "rect" ? hit.x + hit.width / 2 : pt.x;
      const cy = hit.shape === "rect" ? hit.y + hit.height / 2 : pt.y;
      fxRef.current.triggerDieLockPop(
        dieIndex,
        cx,
        cy,
        !(curDie?.locked ?? false),
        particlesRef.current,
        performance.now()
      );
      playZucZacSfx("lock", stateRef.current.soundEnabled);
      dispatch({ type: "TOGGLE_LOCK", dieIndex });
    } else if (data.type === "claim-card") {
      inspectedCardIdRef.current = null;
      dispatch({ type: "CLAIM_CARD", cardId: String(data.cardId) });
    } else if (data.type === "steal-card") {
      inspectedCardIdRef.current = null;
      dispatch({ type: "STEAL_CARD", targetSeatNo: Number(data.targetSeatNo) });
    } else if (data.type === "finish-combo") {
      dispatch({ type: "FINISH_COMBO" });
    } else if (data.type === "bust") {
      dispatch({ type: "BUST_TURN" });
    } else if (data.type === "inspect-card") {
      inspectedCardIdRef.current = String(data.cardId);
    } else if (data.type === "close-inspect") {
      inspectedCardIdRef.current = null;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={handleMouseMove}
      onClick={handleClick}
      onMouseLeave={() => {
        hoveredIdRef.current = null;
      }}
      className="absolute inset-0 w-full h-full block select-none"
    />
  );
}
