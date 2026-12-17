"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  lerp,
  ParticleSystem,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawCoupActionIcon2D,
  drawCoupCard2D,
  drawCoupCenterTreasuryAndDeck2D,
  drawCoupCoin2D,
  drawCoupCoinStack2D,
  drawCoupDystopianBackgroundAndTable2D,
  type CoupIconKind,
} from "@/canvas/coup-cards";
import { getCoupCoinPixelSprite } from "@/canvas/coup-atlas";
import {
  fireCoupSakugaAnim,
  playCoupSfx,
  type CoupSakugaEventKind,
} from "@/canvas/coup-fx";
import {
  computeCoupExchangeModal,
  computeCoupLoseModal,
  computeCoupTableLayout,
} from "@/canvas/coup-layout";
import { computeCardDealProgress } from "@/canvas/role-cards";
import {
  ACTION_LABEL_VI,
  COUP_CHARACTER_META,
  type CoupCommand,
  type CoupPlayerView,
} from "@/cartridges/coup";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

export function CoupActionIconCanvas({
  kind,
  size = 24,
  className = "",
}: {
  kind: CoupIconKind;
  size?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const renderIcon = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);
      drawCoupActionIcon2D(ctx, size * 0.5, size * 0.5, size * 0.9, kind);
      ctx.restore();
    };

    renderIcon();
    getCoupCoinPixelSprite(renderIcon);
  }, [kind, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 ${className}`}
    />
  );
}

interface CoupCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: CoupPlayerView | null;
  selectedTargetSeatNo: number | null;
  onSelectSeat: (seatNo: number) => void;
  cardsRevealed: boolean;
  onToggleCardsRevealed: () => void;
  hasBottomDock?: boolean;
  soundEnabled?: boolean;
  onDispatchCommand: (cmd: CoupCommand) => void;
}

export function CoupCanvas({
  mode,
  lobbySeats,
  viewerSeatNo,
  playerView,
  selectedTargetSeatNo,
  onSelectSeat,
  cardsRevealed,
  onToggleCardsRevealed,
  hasBottomDock = false,
  soundEnabled = true,
  onDispatchCommand,
}: CoupCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<{ w: number; h: number; dpr: number }>({
    w: 900,
    h: 600,
    dpr: 1,
  });
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredRegionIdRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleSystem>(new ParticleSystem());
  const seatPositionsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const centerPosRef = useRef<{ x: number; y: number }>({ x: 450, y: 280 });

  // Animation timers & edge-trigger keys
  const dealStartRef = useRef<number | null>(null);
  const lastMatchKeyRef = useRef<string>("");
  const transferStartRef = useRef<number | null>(null);
  const lastTransferKeyRef = useRef<string>("");
  const exchangeStartRef = useRef<number | null>(null);
  const lastExchangeKeyRef = useRef<string>("");
  const exchangeModalStartRef = useRef<number | null>(null);
  const wasInExchangeStepRef = useRef<boolean>(false);
  const lastStepKeyRef = useRef<string>("");
  const lastBannerKeyRef = useRef<string>("");
  const cardLiftProgressRef = useRef<number[]>([1, 1, 0, 0]);

  const [exchangeSelected, setExchangeSelected] = useState<number[]>([0, 1]);

  useEffect(() => {
    if (
      playerView?.step === "ExchangePickStep" &&
      playerView.exchangeKeepCount > 0
    ) {
      setExchangeSelected(
        Array.from({ length: playerView.exchangeKeepCount }, (_, i) => i)
      );
    }
  }, [playerView?.step, playerView?.turnNumber, playerView?.exchangeKeepCount]);

  const stateRef = useRef({
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    selectedTargetSeatNo,
    onSelectSeat,
    cardsRevealed,
    onToggleCardsRevealed,
    hasBottomDock,
    soundEnabled,
    onDispatchCommand,
    exchangeSelected,
    setExchangeSelected,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      selectedTargetSeatNo,
      onSelectSeat,
      cardsRevealed,
      onToggleCardsRevealed,
      hasBottomDock,
      soundEnabled,
      onDispatchCommand,
      exchangeSelected,
      setExchangeSelected,
    };

    const resolvePt = (seatNo?: number | null) => {
      if (seatNo !== undefined && seatNo !== null) {
        const pos = seatPositionsRef.current.get(seatNo);
        if (pos) return pos;
      }
      return centerPosRef.current;
    };

    const triggerSakuga = (kind: CoupSakugaEventKind, seatNo?: number | null) => {
      try {
        fireCoupSakugaAnim(kind, canvasRef.current, resolvePt(seatNo));
      } catch {
        // Guard overlay VFX
      }
    };

    if (mode === "match" && playerView) {
      const mKey = `coup-${playerView.seats.length}`;
      if (lastMatchKeyRef.current !== mKey) {
        lastMatchKeyRef.current = mKey;
        dealStartRef.current = performance.now();
      }

      if (playerView.lastTransfer) {
        const t = playerView.lastTransfer;
        const tKey = `${t.atTurn}-${t.action}-${t.from}-${t.to}-${t.amount}`;
        if (lastTransferKeyRef.current !== tKey) {
          lastTransferKeyRef.current = tKey;
          transferStartRef.current = performance.now();
          if (t.action === "COUP") {
            playCoupSfx("coup", soundEnabled);
            triggerSakuga("coup", typeof t.to === "number" ? t.to : playerView.pendingAction?.targetSeatNo);
          } else if (t.action === "ASSASSINATE") {
            playCoupSfx("assassinate", soundEnabled);
            triggerSakuga("assassinate", playerView.pendingAction?.targetSeatNo);
          } else if (t.action === "TAX") {
            playCoupSfx("tax", soundEnabled);
            triggerSakuga("coin", typeof t.to === "number" ? t.to : null);
          } else if (t.action === "STEAL") {
            playCoupSfx("steal", soundEnabled);
            triggerSakuga("coin", typeof t.to === "number" ? t.to : null);
          } else {
            playCoupSfx("coin", soundEnabled);
            triggerSakuga("coin", typeof t.to === "number" ? t.to : null);
          }
        }
      }

      if (playerView.lastCardExchange) {
        const ex = playerView.lastCardExchange;
        const exKey = `${ex.atTurn}-${ex.seatNo}-${ex.phase}-${ex.count}-${ex.revealedCharacter ?? ""}`;
        if (lastExchangeKeyRef.current !== exKey) {
          lastExchangeKeyRef.current = exKey;
          exchangeStartRef.current = performance.now();
          playCoupSfx("exchange", soundEnabled);
          triggerSakuga("exchange", ex.seatNo);
        }
      }

      const stepKey = `${playerView.turnNumber}-${playerView.step}-${playerView.activeLossTarget?.seatNo ?? ""}-${playerView.pendingBlock?.blockerSeatNo ?? ""}`;
      if (lastStepKeyRef.current !== stepKey) {
        const hadPrev = lastStepKeyRef.current !== "";
        lastStepKeyRef.current = stepKey;
        if (hadPrev) {
          if (playerView.step === "BlockChallengeStep" && playerView.pendingBlock) {
            playCoupSfx("block", soundEnabled);
            triggerSakuga("block", playerView.pendingBlock.blockerSeatNo);
          } else if (playerView.step === "LoseInfluenceStep" && playerView.activeLossTarget) {
            playCoupSfx("lose", soundEnabled);
            triggerSakuga("lose", playerView.activeLossTarget.seatNo);
          } else if (playerView.step === "Finished") {
            playCoupSfx("win", soundEnabled);
            triggerSakuga("win", playerView.winnerSeatNo);
          }
        }
      }

      const bKey = playerView.lastChallengeBannerVi
        ? `${playerView.turnNumber}-${playerView.lastChallengeBannerVi}`
        : "";
      if (bKey && lastBannerKeyRef.current !== bKey) {
        lastBannerKeyRef.current = bKey;
        if (playerView.lastChallengeBannerVi?.toLowerCase().includes("bắt bài")) {
          playCoupSfx("challenge", soundEnabled);
          triggerSakuga("challenge", playerView.activeLossTarget?.seatNo ?? null);
        }
      }

      const inExchangeStep = playerView.step === "ExchangePickStep";
      if (inExchangeStep && !wasInExchangeStepRef.current) {
        wasInExchangeStepRef.current = true;
        exchangeModalStartRef.current = performance.now();
      } else if (!inExchangeStep) {
        wasInExchangeStepRef.current = false;
      }
    } else {
      lastMatchKeyRef.current = "";
      dealStartRef.current = null;
      lastTransferKeyRef.current = "";
      transferStartRef.current = null;
      lastExchangeKeyRef.current = "";
      exchangeStartRef.current = null;
      lastStepKeyRef.current = "";
      lastBannerKeyRef.current = "";
      wasInExchangeStepRef.current = false;
      exchangeModalStartRef.current = null;
    }
  }, [
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    selectedTargetSeatNo,
    onSelectSeat,
    cardsRevealed,
    onToggleCardsRevealed,
    hasBottomDock,
    soundEnabled,
    onDispatchCommand,
    exchangeSelected,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let resizeRafId = 0;
    let alive = true;
    let lastTime = performance.now();

    const updateSize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = Math.max(300, container.clientWidth);
      const cssH = Math.max(240, container.clientHeight);
      sizeRef.current = { w: cssW, h: cssH, dpr };
      const targetW = Math.floor(cssW * dpr);
      const targetH = Math.floor(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateSize();
    const observer = new ResizeObserver(() => {
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(updateSize);
    });
    observer.observe(container);

    const renderFrame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const { w: width, h: height, dpr } = sizeRef.current;
      const {
        mode: curMode,
        lobbySeats: curLobbySeats,
        viewerSeatNo: curViewerSeatNo,
        playerView: pv,
        selectedTargetSeatNo: curTarget,
        cardsRevealed: isCardsOpen,
        hasBottomDock: curHasBottomDock,
        exchangeSelected: curExchangeSel,
      } = stateRef.current;

      ctx.save();
      try {
        ctx.scale(dpr, dpr);
        const fonts = getCanvasFontFamilies();

        const seatsToRender =
          curMode === "match" && pv
            ? pv.seats
            : curLobbySeats.map((s) => ({
                seatNo: s.seatNo,
                actorId: s.actorId,
                displayName: s.displayName,
                coins: 2,
                alive: true,
                cards: [
                  { character: null, revealed: false },
                  { character: null, revealed: false },
                ],
                hasPassedReaction: false,
              }));

        const activeSeatObj = pv?.seats.find(
          (s) => s.seatNo === pv.activeSeatNo
        );
        const pendingActorObj = pv?.pendingAction
          ? pv.seats.find((s) => s.seatNo === pv.pendingAction?.actorSeatNo)
          : null;
        const pendingTargetObj = pv?.pendingAction?.targetSeatNo
          ? pv.seats.find((s) => s.seatNo === pv.pendingAction?.targetSeatNo)
          : null;
        const blockerObj = pv?.pendingBlock
          ? pv.seats.find((s) => s.seatNo === pv.pendingBlock?.blockerSeatNo)
          : null;

        let bannerText: string | null = null;
        if (curMode === "match" && pv) {
          if (pv.step === "Finished") {
            bannerText = pv.winReasonVi ?? "Ván đấu đã kết thúc!";
          } else if (pv.step === "TurnActionStep") {
            bannerText = `Lượt ${activeSeatObj?.displayName ?? ""} • Chọn hành động hoặc tuyên bố Nhân vật`;
          } else if (pv.step === "ReactionWindowStep" && pv.pendingAction) {
            const tStr = pendingTargetObj
              ? ` → ${pendingTargetObj.displayName}`
              : "";
            bannerText = `${pendingActorObj?.displayName ?? ""} dùng ${ACTION_LABEL_VI[pv.pendingAction.type]}${tStr} • Bắt bài hay Chặn?`;
          } else if (pv.step === "BlockChallengeStep" && pv.pendingBlock) {
            bannerText = `${blockerObj?.displayName ?? ""} nhận ${COUP_CHARACTER_META[pv.pendingBlock.claimedCharacter].nameVi} để CHẶN! Bắt bài hay Cho qua?`;
          } else if (pv.step === "LoseInfluenceStep" && pv.activeLossTarget) {
            const loser = pv.seats.find(
              (s) => s.seatNo === pv.activeLossTarget?.seatNo
            );
            bannerText = `${loser?.displayName ?? ""} phải chọn lật bỏ 1 lá (${pv.activeLossTarget.reasonVi})`;
          } else if (pv.step === "ExchangePickStep") {
            bannerText = `Đại Sứ ${activeSeatObj?.displayName ?? ""} đang chọn bài giữ lại từ Bộ bài Triều đình`;
          }
        }

        const viewerIdx =
          curViewerSeatNo !== null
            ? seatsToRender.findIndex((s) => s.seatNo === curViewerSeatNo)
            : -1;

        const layout = computeCoupTableLayout({
          width,
          height,
          seatCount: seatsToRender.length,
          viewerIndex: viewerIdx,
          hasBanner: Boolean(bannerText),
          isMatch: curMode === "match" && Boolean(pv),
          hasBottomDock: curHasBottomDock,
        });

        const {
          uiScale,
          centerX,
          centerY,
          tableRx,
          tableRy,
          timerR,
          deckOrigin,
          treasuryOrigin,
        } = layout;
        centerPosRef.current = { x: centerX, y: centerY };

        // 1 & 2. Cached 16-bit Pixel Skylines + High-Council Table
        drawCoupDystopianBackgroundAndTable2D(
          ctx,
          width,
          height,
          centerX,
          centerY,
          tableRx,
          tableRy,
          now
        );

        // 3. Ambient Gold Spark Particles
        const particles = particlesRef.current;
        if (Math.random() < 0.25) {
          particles.spawn({
            x: centerX + (Math.random() - 0.5) * tableRx * 1.6,
            y: centerY + (Math.random() - 0.5) * tableRy * 1.4,
            vx: (Math.random() - 0.5) * 14,
            vy: -12 - Math.random() * 16,
            radius: 1.3 + Math.random() * 1.5,
            color: Math.random() > 0.4 ? "#fde047" : "#c084fc",
            life: 1.3 + Math.random() * 0.9,
            maxLife: 2.2,
          });
        }
        particles.update(dt);
        particles.draw(ctx);

        // 4. Central 2D Court Deck, Treasury Coins & Phase Timer Ring
        const centerScale =
          layout.mode === "desktop"
            ? Math.min(uiScale, Math.max(0.55, tableRx / 160))
            : Math.min(uiScale, Math.max(0.38, (tableRx - layout.cardW - 18) / 145));
        drawCoupCenterTreasuryAndDeck2D(
          ctx,
          centerX,
          centerY,
          pv?.courtDeckCount ?? 15,
          now,
          centerScale
        );

        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.beginPath();
        ctx.arc(centerX, centerY, timerR, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = Math.max(2.8, 3.6 * centerScale);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.beginPath();
        ctx.arc(centerX, centerY, timerR, 0, Math.PI * 2);
        ctx.stroke();

        let remSec: number | null = null;
        if (curMode === "match" && pv?.phaseDeadlineMs) {
          const diffMs = Math.max(0, pv.phaseDeadlineMs - Date.now());
          remSec = Math.ceil(diffMs / 1000);
          const totalSec =
            pv.step === "TurnActionStep"
              ? pv.config.timers.turnActionSeconds
              : pv.step === "ReactionWindowStep" ||
                  pv.step === "BlockChallengeStep"
                ? pv.config.timers.reactionWindowSeconds
                : pv.step === "LoseInfluenceStep"
                  ? pv.config.timers.loseInfluenceSeconds
                  : pv.config.timers.exchangeSeconds;
          const prog = Math.max(0, Math.min(1, diffMs / (totalSec * 1000)));
          ctx.strokeStyle = remSec <= 4 ? "#ef4444" : "#f59e0b";
          ctx.beginPath();
          ctx.arc(
            centerX,
            centerY,
            timerR,
            -Math.PI / 2,
            -Math.PI / 2 + prog * Math.PI * 2
          );
          ctx.stroke();
        } else {
          ctx.strokeStyle = "#a855f7";
          ctx.beginPath();
          ctx.arc(centerX, centerY, timerR, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (curMode === "lobby") {
          ctx.fillStyle = "#fde047";
          ctx.font = `bold ${Math.max(9, Math.round(11 * centerScale))}px ${fonts.sans}`;
          ctx.fillText("SẢNH CHỜ", centerX, centerY - 4);
          ctx.fillStyle = "#cbd5e1";
          ctx.font = `600 ${Math.max(8.5, Math.round(10 * centerScale))}px ${fonts.sans}`;
          ctx.fillText(`${curLobbySeats.length}/6`, centerX, centerY + 9);
        } else if (pv?.step === "Finished") {
          ctx.fillStyle = "#fde047";
          ctx.font = `bold ${Math.max(9, Math.round(11 * centerScale))}px ${fonts.sans}`;
          ctx.fillText("THẮNG LỢI", centerX, centerY);
        } else {
          ctx.fillStyle = remSec !== null && remSec <= 4 ? "#fca5a5" : "#f8fafc";
          ctx.font = `bold ${Math.max(13, Math.round(19 * centerScale))}px ${fonts.sans}`;
          ctx.fillText(
            remSec !== null ? `${remSec}s` : "--",
            centerX,
            centerY - 4
          );
          ctx.fillStyle = "#c084fc";
          ctx.font = `bold ${Math.max(7.5, Math.round(9.5 * centerScale))}px ${fonts.sans}`;
          ctx.fillText(`LƯỢT ${pv?.turnNumber ?? 1}`, centerX, centerY + timerR * 0.42);
        }
        ctx.restore();

        // 5. Top Status Banner
        if (bannerText && layout.banner) {
          const b = layout.banner;
          ctx.save();
          drawRoundedRect(ctx, b.x, b.y, b.w, b.h, Math.round(b.h / 2));
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          ctx.fill();
          ctx.strokeStyle = "rgba(192, 132, 252, 0.45)";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = "#f8fafc";
          ctx.font = `600 ${b.fontSize}px ${fonts.sans}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(bannerText, width / 2, b.y + b.h / 2 + 0.5, b.w - 18);
          ctx.restore();
        }

        // 6. Seats around the Table
        const newHitRegions: HitRegion[] = [];
        const seatPositions = new Map<number, { x: number; y: number }>();
        seatsToRender.forEach((seat, idx) => {
          const sl = layout.seats[idx];
          seatPositions.set(seat.seatNo, { x: sl.x, y: sl.y });
        });
        seatPositionsRef.current = seatPositions;

        const visualTargetNo =
          pv?.pendingAction?.targetSeatNo ?? curTarget ?? null;
        const visualOriginNo =
          pv?.pendingAction?.actorSeatNo ??
          pv?.activeSeatNo ??
          curViewerSeatNo ??
          null;

        if (
          visualTargetNo !== null &&
          visualOriginNo !== null &&
          visualTargetNo !== visualOriginNo &&
          seatPositions.has(visualTargetNo) &&
          seatPositions.has(visualOriginNo)
        ) {
          const fromP = seatPositions.get(visualOriginNo)!;
          const toP = seatPositions.get(visualTargetNo)!;
          ctx.save();
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 2.4;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -(now / 24);
          ctx.beginPath();
          ctx.moveTo(fromP.x, fromP.y);
          ctx.lineTo(toP.x, toP.y);
          ctx.stroke();
          ctx.restore();
        }

        const dealElapsedSec =
          dealStartRef.current !== null
            ? (now - dealStartRef.current) / 1000
            : 999;

        seatsToRender.forEach((seat, seatIdx) => {
          const sl = layout.seats[seatIdx];
          const pos = { x: sl.x, y: sl.y };
          const sCardW = sl.cardW;
          const sCardH = sl.cardH;
          const isMe = seat.seatNo === curViewerSeatNo;
          const isActiveTurn =
            curMode === "match" && pv?.activeSeatNo === seat.seatNo;
          const isSelected = seat.seatNo === curTarget;
          const isPendingTarget =
            curMode === "match" &&
            pv?.pendingAction?.targetSeatNo === seat.seatNo;

          const cardGap = Math.max(4, Math.round(6 * uiScale));
          const cardsGroupW = sCardW * 2 + cardGap;

          newHitRegions.push({
            id: `seat-${seat.seatNo}`,
            shape: "rect",
            x: pos.x - sl.stationW / 2,
            y: pos.y - sCardH / 2 - 8,
            width: sl.stationW,
            height: sl.stationH,
            cursor: (seat.alive && !isMe) || (isMe && curMode === "match") ? "pointer" : "default",
            data: {
              type: isMe ? "toggle-my-cards" : "seat",
              seatNo: seat.seatNo,
              disabled: !seat.alive || isMe,
            },
          });

          ctx.save();

          if (isActiveTurn || isSelected || isPendingTarget) {
            const pulse = 1 + Math.sin(now / 180) * 0.045;
            drawRoundedRect(
              ctx,
              pos.x - (sl.stationW * 0.51) * pulse,
              pos.y - (sCardH * 0.57) * pulse,
              sl.stationW * 1.02 * pulse,
              (sCardH + layout.plateH + 14) * pulse,
              12
            );
            ctx.strokeStyle = isPendingTarget
              ? "#ef4444"
              : isSelected
                ? "#38bdf8"
                : "#fde047";
            ctx.lineWidth = 2.4;
            ctx.stroke();
          }

          // 2 Influence Cards
          const coinsOnLeft = layout.mode !== "desktop" && pos.x < centerX - 24;
          const cardShiftX = coinsOnLeft
            ? Math.round(7 * uiScale)
            : -Math.round(8 * uiScale);
          for (let cIdx = 0; cIdx < 2; cIdx++) {
            const cardObj = seat.cards[cIdx] ?? {
              character: null,
              revealed: false,
            };
            const targetCardX =
              pos.x - cardsGroupW / 2 + cardShiftX + cIdx * (sCardW + cardGap);
            const targetCardY = pos.y - sCardH / 2;

            let drawX = targetCardX;
            let drawY = targetCardY;
            if (curMode === "match") {
              const deal = computeCardDealProgress(
                dealElapsedSec,
                seatIdx * 2 + cIdx,
                seatsToRender.length * 2
              );
              drawX = lerp(deckOrigin.x, targetCardX, deal.flightT);
              drawY = lerp(deckOrigin.y, targetCardY, deal.flightT);
            }

            const visibleChar =
              cardObj.revealed ||
              pv?.step === "Finished" ||
              (isMe && isCardsOpen)
                ? cardObj.character
                : null;

            drawCoupCard2D(
              ctx,
              drawX,
              drawY,
              sCardW,
              sCardH,
              visibleChar,
              cardObj.revealed,
              isSelected
            );
          }

          // Coin Stack placed outward on left-side seats on mobile so it never touches the center deck
          const coinStackX = coinsOnLeft
            ? Math.max(
                layout.coinR + 8,
                pos.x - cardsGroupW / 2 + cardShiftX - Math.round(12 * uiScale)
              )
            : Math.min(
                width - layout.coinR - 6,
                pos.x + cardsGroupW / 2 + cardShiftX + Math.round(12 * uiScale)
              );
          const coinStackY = pos.y - Math.round(4 * uiScale);
          drawCoupCoinStack2D(
            ctx,
            coinStackX,
            coinStackY,
            seat.coins,
            layout.coinR
          );

          // Name Plate
          const nameText = isMe
            ? `${seat.displayName} (Bạn)`
            : seat.displayName;
          const pFont = layout.mode === "desktop" ? 11 : 9.5;
          const plateW = Math.max(
            76,
            Math.min(layout.mode === "desktop" ? 152 : 118, nameText.length * 6.2 + 18)
          );
          const plateX = Math.max(4, Math.min(width - plateW - 4, pos.x - plateW / 2));
          const plateY = pos.y + sCardH / 2 + 5;

          drawRoundedRect(ctx, plateX, plateY, plateW, layout.plateH, 6);
          ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
          ctx.fill();
          ctx.strokeStyle = isActiveTurn
            ? "#fde047"
            : isMe
              ? "#38bdf8"
              : "#334155";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = !seat.alive
            ? "#64748b"
            : isActiveTurn
              ? "#fde047"
              : isMe
                ? "#7dd3fc"
                : "#f8fafc";
          ctx.font = `bold ${pFont}px ${fonts.sans}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(
            nameText,
            plateX + plateW / 2,
            plateY + layout.plateH / 2 + 0.5,
            plateW - 10
          );

          // Claim Emblem above acting/blocking seat
          const seatClaimIcon: CoupIconKind | null =
            curMode === "match" && pv
              ? pv.pendingBlock?.blockerSeatNo === seat.seatNo
                ? pv.pendingBlock.claimedCharacter
                : pv.pendingAction?.actorSeatNo === seat.seatNo
                  ? (pv.pendingAction.claimedCharacter ?? pv.pendingAction.type)
                  : null
              : null;

          if (seatClaimIcon) {
            const emCx = pos.x - 8;
            const emCy = Math.max(
              (layout.banner ? layout.banner.y + layout.banner.h : 0) + 14,
              pos.y - sCardH / 2 - 15
            );
            const emR = layout.mode === "desktop" ? 14 : 11;
            ctx.save();
            ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(emCx, emCy, emR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            drawCoupActionIcon2D(ctx, emCx, emCy, emR * 1.45, seatClaimIcon);
            ctx.restore();
          }

          let subTag: string | null = null;
          let subCol = "#94a3b8";
          if (!seat.alive) {
            subTag = "Đã bị loại";
            subCol = "#ef4444";
          } else if (isActiveTurn && pv?.step === "TurnActionStep") {
            subTag = "👑 Đang đến lượt";
            subCol = "#fde047";
          } else if (
            (pv?.step === "ReactionWindowStep" ||
              pv?.step === "BlockChallengeStep") &&
            seat.hasPassedReaction
          ) {
            subTag = "✓ Cho qua";
            subCol = "#34d399";
          } else if (isMe && curMode === "match") {
            subTag = isCardsOpen ? "Chạm để úp" : "Chạm để xem";
            subCol = "#38bdf8";
          }

          if (subTag) {
            ctx.fillStyle = subCol;
            ctx.font = `bold ${layout.mode === "desktop" ? 9.5 : 8.5}px ${fonts.sans}`;
            ctx.fillText(
              subTag,
              plateX + plateW / 2,
              Math.min(height - layout.bottomDockReserve - 6, plateY + layout.plateH + 9)
            );
          }

          ctx.restore();
        });

        // 7. Flying Gold Coins on Coin Transfer
        const transferElapsed =
          transferStartRef.current !== null
            ? (now - transferStartRef.current) / 1000
            : 999;

        if (curMode === "match" && pv?.lastTransfer && transferElapsed < 1.1) {
          const tr = pv.lastTransfer;
          const fromPos =
            tr.from === "treasury"
              ? treasuryOrigin
              : seatPositions.get(tr.from) ?? { x: centerX, y: centerY };
          const toPos =
            tr.to === "treasury"
              ? treasuryOrigin
              : seatPositions.get(tr.to) ?? { x: centerX, y: centerY };

          const coinCount = Math.min(7, Math.max(1, tr.amount));
          for (let c = 0; c < coinCount; c++) {
            const stagger = c * 0.08;
            const t = Math.max(
              0,
              Math.min(1, (transferElapsed - stagger) / 0.65)
            );
            if (t <= 0 || t >= 1) continue;
            const ease = 1 - Math.pow(1 - t, 3);
            const arcLift = Math.sin(ease * Math.PI) * 34;
            const cx = lerp(fromPos.x, toPos.x, ease);
            const cy = lerp(fromPos.y, toPos.y, ease) - arcLift;
            drawCoupCoin2D(ctx, cx, cy, Math.max(8, layout.coinR));
          }
        }

        // 7.2. Card Exchange Effects
        const exchangeElapsed =
          exchangeStartRef.current !== null
            ? (now - exchangeStartRef.current) / 1000
            : 999;

        if (curMode === "match" && pv?.step === "ExchangePickStep") {
          const ambPos = seatPositions.get(pv.activeSeatNo);
          if (ambPos) {
            ctx.save();
            ctx.strokeStyle = "rgba(181, 219, 24, 0.65)";
            ctx.lineWidth = 2;
            ctx.setLineDash([7, 6]);
            ctx.lineDashOffset = -(now / 20);
            const midX = (deckOrigin.x + ambPos.x) * 0.5;
            const midY = (deckOrigin.y + ambPos.y) * 0.5;
            const dx = ambPos.x - deckOrigin.x;
            const dy = ambPos.y - deckOrigin.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len;
            const ny = dx / len;

            ctx.beginPath();
            ctx.moveTo(deckOrigin.x, deckOrigin.y);
            ctx.quadraticCurveTo(midX + nx * 30, midY + ny * 30, ambPos.x, ambPos.y);
            ctx.stroke();

            ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
            ctx.lineDashOffset = now / 20;
            ctx.beginPath();
            ctx.moveTo(ambPos.x, ambPos.y);
            ctx.quadraticCurveTo(midX - nx * 30, midY - ny * 30, deckOrigin.x, deckOrigin.y);
            ctx.stroke();
            ctx.setLineDash([]);

            for (let i = 0; i < 2; i++) {
              const ang = now / 340 + i * Math.PI;
              const ox = ambPos.x + Math.cos(ang) * 34;
              const oy = ambPos.y - 28 + Math.sin(ang) * 10;
              ctx.save();
              ctx.translate(ox, oy);
              ctx.rotate(Math.sin(ang) * 0.22);
              drawCoupCard2D(ctx, -11, -15, 22, 30, null, false, true);
              ctx.restore();
            }
            ctx.restore();
          }
        }

        if (
          curMode === "match" &&
          pv?.lastCardExchange &&
          exchangeElapsed < 1.65
        ) {
          const ex = pv.lastCardExchange;
          const seatPos = seatPositions.get(ex.seatNo) ?? {
            x: centerX,
            y: centerY,
          };
          const flyW = Math.round(36 * uiScale);
          const flyH = Math.round(50 * uiScale);
          const dx = seatPos.x - deckOrigin.x;
          const dy = seatPos.y - deckOrigin.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / len;
          const ny = dx / len;

          ctx.save();
          if (ex.phase === "DRAW") {
            const count = Math.max(1, ex.count);
            for (let i = 0; i < count; i++) {
              const stagger = i * 0.14;
              const t = Math.max(
                0,
                Math.min(1, (exchangeElapsed - stagger) / 0.72)
              );
              if (t <= 0 || t >= 1) continue;
              const ease = 1 - Math.pow(1 - t, 3);
              const curve = Math.sin(ease * Math.PI) * (32 + i * 12);
              const cx = lerp(deckOrigin.x, seatPos.x, ease) + nx * curve;
              const cy = lerp(deckOrigin.y, seatPos.y, ease) + ny * curve;
              const rot = (1 - ease) * (i % 2 === 0 ? -0.45 : 0.45);

              ctx.strokeStyle = `rgba(181, 219, 24, ${(1 - ease) * 0.75})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(cx, cy, 20 + ease * 8, 0, Math.PI * 2);
              ctx.stroke();

              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(rot);
              drawCoupCard2D(ctx, -flyW / 2, -flyH / 2, flyW, flyH, null, false, true);
              ctx.restore();
            }
          } else if (ex.phase === "RETURN") {
            const count = Math.max(1, ex.count);
            for (let i = 0; i < count; i++) {
              const stagger = i * 0.11;
              const t = Math.max(
                0,
                Math.min(1, (exchangeElapsed - stagger) / 0.76)
              );
              if (t > 0 && t < 1) {
                const ease = 1 - Math.pow(1 - t, 3);
                const curve = Math.sin(ease * Math.PI) * (34 + i * 10);
                const retX = lerp(seatPos.x, deckOrigin.x, ease) - nx * curve;
                const retY = lerp(seatPos.y, deckOrigin.y, ease) - ny * curve;
                const rot = Math.sin(ease * Math.PI * 2) * 0.35;

                ctx.strokeStyle = `rgba(181, 219, 24, ${(1 - ease) * 0.7})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(seatPos.x, seatPos.y);
                ctx.quadraticCurveTo(
                  (seatPos.x + deckOrigin.x) * 0.5 - nx * curve,
                  (seatPos.y + deckOrigin.y) * 0.5 - ny * curve,
                  retX,
                  retY
                );
                ctx.stroke();

                ctx.save();
                ctx.translate(retX, retY);
                ctx.rotate(rot);
                drawCoupCard2D(ctx, -flyW / 2, -flyH / 2, flyW, flyH, null, false, true);
                ctx.restore();

                const drawX = lerp(deckOrigin.x, seatPos.x, ease) + nx * curve;
                const drawY = lerp(deckOrigin.y, seatPos.y, ease) + ny * curve;
                ctx.save();
                ctx.translate(drawX, drawY);
                ctx.rotate(-rot);
                drawCoupCard2D(ctx, -flyW / 2, -flyH / 2, flyW, flyH, null, false, true);
                ctx.restore();
              }
            }

            if (exchangeElapsed > 0.58) {
              const shufT = Math.min(1, (exchangeElapsed - 0.58) / 1.02);
              const fanSpread = Math.sin(shufT * Math.PI * 2) * (1 - shufT) * 24;

              ctx.strokeStyle = `rgba(181, 219, 24, ${(1 - shufT) * 0.85})`;
              ctx.lineWidth = 2.5 * (1 - shufT * 0.5);
              ctx.beginPath();
              ctx.arc(deckOrigin.x, deckOrigin.y, 18 + shufT * 48, 0, Math.PI * 2);
              ctx.stroke();

              for (const dir of [-1, 0, 1]) {
                ctx.save();
                ctx.translate(deckOrigin.x + dir * fanSpread, deckOrigin.y);
                ctx.rotate(dir * (fanSpread / 72));
                drawCoupCard2D(ctx, -20, -28, 40, 56, null, false, dir === 0);
                ctx.restore();
              }
            }
          } else if (ex.phase === "CHALLENGE_SWAP") {
            if (exchangeElapsed < 0.78) {
              const t = exchangeElapsed / 0.78;
              const ease = 1 - Math.pow(1 - t, 3);
              const curve = Math.sin(ease * Math.PI) * 32;
              const cx = lerp(seatPos.x, deckOrigin.x, ease) - nx * curve;
              const cy = lerp(seatPos.y, deckOrigin.y, ease) - ny * curve;

              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate((1 - ease) * 0.25);
              drawCoupCard2D(
                ctx,
                -flyW / 2,
                -flyH / 2,
                flyW,
                flyH,
                ex.revealedCharacter ?? null,
                false,
                true
              );
              ctx.restore();
            } else {
              const t = Math.min(1, (exchangeElapsed - 0.78) / 0.85);
              const ease = 1 - Math.pow(1 - t, 3);
              const curve = Math.sin(ease * Math.PI) * 32;
              const cx = lerp(deckOrigin.x, seatPos.x, ease) + nx * curve;
              const cy = lerp(deckOrigin.y, seatPos.y, ease) + ny * curve;

              ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - t) * 0.85})`;
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(deckOrigin.x, deckOrigin.y, 18 + t * 44, 0, Math.PI * 2);
              ctx.stroke();

              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate((1 - ease) * -0.3);
              drawCoupCard2D(ctx, -flyW / 2, -flyH / 2, flyW, flyH, null, false, true);
              ctx.restore();
            }
          }
          ctx.restore();
        }

        // 7.5. Desktop Corner Large 2D Hand Dock (omitted on Portrait/Landscape where bottom seat is enlarged)
        if (layout.cornerHandDock && pv && curViewerSeatNo !== null) {
          const mySeat = pv.seats.find((s) => s.seatNo === curViewerSeatNo);
          if (mySeat) {
            const hd = layout.cornerHandDock;
            newHitRegions.push({
              id: "my-hand-dock",
              shape: "rect",
              x: hd.x,
              y: hd.y,
              width: hd.w,
              height: hd.h,
              cursor: "pointer",
              data: { type: "toggle-my-cards" },
            });

            ctx.save();
            drawRoundedRect(ctx, hd.x, hd.y, hd.w, hd.h, 14);
            ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
            ctx.fill();
            ctx.strokeStyle = "rgba(192, 132, 252, 0.45)";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = "#e2e8f0";
            ctx.font = `bold 10px ${fonts.sans}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(
              isCardsOpen ? "2 LÁ CỦA BẠN (Bấm úp)" : "2 LÁ BÍ MẬT (Bấm xem)",
              hd.x + hd.w / 2,
              hd.y + hd.headerH * 0.55
            );

            mySeat.cards.forEach((c, idx) => {
              const cxCard = hd.x + hd.pad + idx * (hd.cardW + hd.pad);
              const cyCard = hd.y + hd.headerH;
              const charToDraw = c.revealed || isCardsOpen ? c.character : null;
              drawCoupCard2D(
                ctx,
                cxCard,
                cyCard,
                hd.cardW,
                hd.cardH,
                charToDraw,
                c.revealed,
                false
              );
            });
            ctx.restore();
          }
        }

        // 8. Responsive `LoseInfluenceStep` Modal
        if (
          curMode === "match" &&
          pv?.step === "LoseInfluenceStep" &&
          pv.activeLossTarget?.seatNo === curViewerSeatNo
        ) {
          const mySeat = pv.seats.find((s) => s.seatNo === curViewerSeatNo);
          if (mySeat) {
            const lm = computeCoupLoseModal(width, height);
            ctx.save();
            ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
            ctx.fillRect(0, 0, width, height);

            drawRoundedRect(ctx, lm.modal.x, lm.modal.y, lm.modal.w, lm.modal.h, 20);
            ctx.fillStyle = "#0f172a";
            ctx.fill();
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = 2.5;
            ctx.stroke();

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#fca5a5";
            ctx.font = `bold ${lm.fontSize}px ${fonts.sans}`;
            ctx.fillText(
              "CHỌN 1 LÁ BÀI QUYỀN LỰC ĐỂ LẬT BỎ",
              centerX,
              lm.titleY,
              lm.modal.w - 20
            );

            ctx.fillStyle = "#cbd5e1";
            ctx.font = `${Math.max(9.5, lm.fontSize - 1.5)}px ${fonts.sans}`;
            ctx.fillText(
              pv.activeLossTarget.reasonVi,
              centerX,
              lm.subY,
              lm.modal.w - 20
            );

            mySeat.cards.forEach((card, idx) => {
              const rect = lm.cards[idx];
              if (!rect) return;
              const canPick = !card.revealed;

              if (canPick) {
                newHitRegions.push({
                  id: `lose-card-${idx}`,
                  shape: "rect",
                  x: rect.x,
                  y: rect.y,
                  width: rect.w,
                  height: rect.h + 24,
                  cursor: "pointer",
                  data: { type: "lose-card", cardIndex: idx },
                });
              }

              drawCoupCard2D(
                ctx,
                rect.x,
                rect.y,
                rect.w,
                rect.h,
                card.character,
                card.revealed,
                canPick
              );

              ctx.fillStyle = canPick ? "#fde047" : "#64748b";
              ctx.font = `bold ${lm.fontSize < 12 ? 9.5 : 11}px ${fonts.sans}`;
              ctx.fillText(
                canPick ? "Chạm để bỏ lá này" : "Đã mất",
                rect.x + rect.w / 2,
                lm.labelY
              );
            });

            ctx.restore();
          }
        }

        // 9. Responsive `ExchangePickStep` Modal
        if (
          curMode === "match" &&
          pv?.step === "ExchangePickStep" &&
          pv.activeSeatNo === curViewerSeatNo &&
          pv.exchangePool.length > 0
        ) {
          const pool = pv.exchangePool;
          const keepCount = pv.exchangeKeepCount;
          const em = computeCoupExchangeModal(width, height, pool.length);

          ctx.save();
          ctx.fillStyle = "rgba(2, 6, 23, 0.84)";
          ctx.fillRect(0, 0, width, height);

          const modalElapsed =
            exchangeModalStartRef.current !== null
              ? (now - exchangeModalStartRef.current) / 1000
              : 999;

          drawRoundedRect(ctx, em.modal.x, em.modal.y, em.modal.w, em.modal.h, 20);
          ctx.fillStyle = "#0f172a";
          ctx.fill();
          ctx.strokeStyle = "#b5db18";
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#d9f99d";
          ctx.font = `bold ${em.fontSize}px ${fonts.sans}`;
          ctx.fillText(
            `🔄 ĐẠI SỨ • CHỌN GIỮ ĐÚNG ${keepCount} LÁ BÀI`,
            centerX,
            em.titleY,
            em.modal.w - 20
          );

          ctx.fillStyle = "#94a3b8";
          ctx.font = `${Math.max(9, em.fontSize - 2)}px ${fonts.sans}`;
          ctx.fillText(
            "Chạm vào lá bài để chuyển đổi giữa [Giữ trên tay] và [Trả về Bộ bài]",
            centerX,
            em.subY,
            em.modal.w - 20
          );

          pool.forEach((ch, idx) => {
            const box = em.cards[idx];
            if (!box) return;
            const isPicked = curExchangeSel.includes(idx);

            const curLift = cardLiftProgressRef.current[idx] ?? (isPicked ? 1 : 0);
            const nextLift = lerp(curLift, isPicked ? 1 : 0, Math.min(1, dt * 12));
            cardLiftProgressRef.current[idx] = nextLift;

            const stagger = idx * 0.1;
            const dealT = Math.max(0, Math.min(1, (modalElapsed - stagger) / 0.52));
            const dealEase = 1 - Math.pow(1 - dealT, 3);

            const liftOffsetY = lerp(5, -10, nextLift);
            const dealFromX = centerX - box.w / 2;
            const dealFromY = em.modal.y + 12;
            const cxCard = lerp(dealFromX, box.x, dealEase);
            const cyCard = lerp(dealFromY, box.y + liftOffsetY, dealEase);

            const flipAngle = (1 - dealEase) * Math.PI;
            const flipScaleX = Math.max(0.08, Math.abs(Math.cos(flipAngle)));
            const showFront = dealEase >= 0.5;
            const cardScale = lerp(0.96, 1.04, nextLift);

            newHitRegions.push({
              id: `exchange-card-${idx}`,
              shape: "rect",
              x: box.x,
              y: box.y - 12,
              width: box.w,
              height: box.h + em.badgeH + 18,
              cursor: "pointer",
              data: { type: "toggle-exchange-card", index: idx, keepCount },
            });

            ctx.save();
            ctx.translate(cxCard + box.w / 2, cyCard + box.h / 2);
            ctx.scale(flipScaleX * cardScale, cardScale);
            ctx.globalAlpha = lerp(0.76, 1, nextLift);

            drawCoupCard2D(
              ctx,
              -box.w / 2,
              -box.h / 2,
              box.w,
              box.h,
              showFront ? ch : null,
              false,
              isPicked
            );
            ctx.restore();

            const badgeY = cyCard + box.h + 5;
            drawRoundedRect(
              ctx,
              box.x + box.w * 0.04,
              badgeY,
              box.w * 0.92,
              em.badgeH,
              8
            );
            ctx.fillStyle = isPicked ? "#65a30d" : "#1e293b";
            ctx.fill();
            ctx.strokeStyle = isPicked ? "#d9f99d" : "#475569";
            ctx.lineWidth = 1.1;
            ctx.stroke();

            ctx.fillStyle = isPicked ? "#ffffff" : "#94a3b8";
            ctx.font = `bold ${box.w < 54 ? 8.5 : 9.5}px ${fonts.sans}`;
            ctx.fillText(
              isPicked ? "⬆ GIỮ LẠI" : "↩ Trả lại",
              box.x + box.w / 2,
              badgeY + em.badgeH / 2 + 0.5
            );
          });

          const btn = em.confirmBtn;
          const canSubmit = curExchangeSel.length === keepCount;
          if (canSubmit) {
            newHitRegions.push({
              id: "confirm-exchange-btn",
              shape: "rect",
              x: btn.x,
              y: btn.y,
              width: btn.w,
              height: btn.h,
              cursor: "pointer",
              data: { type: "submit-exchange" },
            });
          }

          drawRoundedRect(ctx, btn.x, btn.y, btn.w, btn.h, 11);
          ctx.fillStyle = canSubmit ? "#b5db18" : "#334155";
          ctx.fill();
          ctx.fillStyle = canSubmit ? "#1a2e05" : "#94a3b8";
          ctx.font = `bold ${em.fontSize < 12 ? 10.5 : 12}px ${fonts.sans}`;
          ctx.fillText(
            `🔄 XÁC NHẬN ĐỔI BÀI (${curExchangeSel.length}/${keepCount} LÁ)`,
            centerX,
            btn.y + btn.h / 2 + 0.5
          );

          ctx.restore();
        }

        hitRegionsRef.current = newHitRegions;
      } catch {
        // Guard against transient render error so 60fps loop never stalls
      } finally {
        ctx.restore();
        if (alive) {
          rafId = requestAnimationFrame(renderFrame);
        }
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      observer.disconnect();
    };
  }, []);

  const getLogicalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || e.pointerType === "touch") return;
    const { x, y } = getLogicalCoords(e);
    const region = findHitRegionAtPoint(hitRegionsRef.current, x, y);
    hoveredRegionIdRef.current = region?.id ?? null;
    canvas.style.cursor = region?.cursor ?? "default";
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLogicalCoords(e);
    const region = findHitRegionAtPoint(hitRegionsRef.current, x, y);
    if (!region || !region.data) return;

    const d = region.data;
    if (d.type === "seat") {
      if (d.disabled) return;
      playCoupSfx("click", stateRef.current.soundEnabled);
      stateRef.current.onSelectSeat(d.seatNo);
    } else if (d.type === "toggle-my-cards") {
      playCoupSfx("click", stateRef.current.soundEnabled);
      stateRef.current.onToggleCardsRevealed();
    } else if (d.type === "lose-card") {
      playCoupSfx("lose", stateRef.current.soundEnabled);
      stateRef.current.onDispatchCommand({
        type: "LOSE_INFLUENCE",
        cardIndex: d.cardIndex,
      });
    } else if (d.type === "toggle-exchange-card") {
      playCoupSfx("click", stateRef.current.soundEnabled);
      const idx = d.index as number;
      const keepCount = d.keepCount as number;
      stateRef.current.setExchangeSelected((prev) => {
        if (prev.includes(idx)) {
          return prev.filter((item) => item !== idx);
        }
        if (prev.length >= keepCount) {
          return [...prev.slice(1), idx];
        }
        return [...prev, idx];
      });
    } else if (d.type === "submit-exchange") {
      playCoupSfx("exchange", stateRef.current.soundEnabled);
      stateRef.current.onDispatchCommand({
        type: "EXCHANGE_KEEP",
        keepIndices: stateRef.current.exchangeSelected,
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 select-none overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          hoveredRegionIdRef.current = null;
          if (canvasRef.current) canvasRef.current.style.cursor = "default";
        }}
        onPointerDown={handlePointerDown}
        className="absolute inset-0 w-full h-full block touch-none select-none"
      />
    </div>
  );
}
