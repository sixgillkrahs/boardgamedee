"use client";

import React, { useEffect, useRef } from "react";
import { DIXIT_WIN_SCORE } from "@/cartridges/dixit/data";
import type { DixitPlayerView } from "@/cartridges/dixit";
import {
  preloadDixitAtlases,
  subscribeDixitAtlas,
} from "@/canvas/dixit-atlas";
import {
  computeDixitTrackPoints,
  drawDixitCard,
  drawDixitCardBack,
  drawDixitMeadowTrack,
  drawDixitTwilightBackdrop,
  drawVoteChip,
  drawWoodenRabbit,
  roundedRectPath,
  type TrackPoint,
} from "@/canvas/dixit-art";
import {
  createDixitFxEngine,
  playDixitSfx,
  renderDixitFireflies,
  renderDixitForegroundFx,
  spawnConfettiShower,
  spawnSparkleBurst,
  stepDixitFx,
  triggerBannerToast,
  type DixitFxEngine,
} from "@/canvas/dixit-fx";

export interface DixitZoomMeta {
  cardId: string;
  slotNo?: number;
  ownerName?: string;
  isStorytellerCard?: boolean;
  voterNames?: string[];
}

export interface DixitCanvasProps {
  view: DixitPlayerView;
  selectedHandCardIds: string[];
  selectedVoteSlotNo: number | null;
  soundEnabled: boolean;
  onSelectHandCard: (cardId: string) => void;
  onSelectTableSlot: (slotNo: number) => void;
  onZoomCard: (meta: DixitZoomMeta) => void;
}

interface HitRect {
  kind: "hand" | "table" | "hand_zoom" | "table_zoom";
  x: number;
  y: number;
  w: number;
  h: number;
  cardId: string;
  slotNo?: number;
}

function drawZoomIconBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  hovered: boolean
) {
  ctx.save();
  ctx.fillStyle = hovered
    ? "rgba(251, 191, 36, 0.96)"
    : "rgba(15, 23, 42, 0.84)";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hovered ? "#fef9c3" : "rgba(254, 243, 199, 0.65)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Magnifying glass vector icon
  const color = hovered ? "#1c1917" : "#fef3c7";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx - 1.5, cy - 1.5, r * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.14, cy + r * 0.14);
  ctx.lineTo(cx + r * 0.44, cy + r * 0.44);
  ctx.stroke();
  ctx.restore();
}

export function DixitCanvas({
  view,
  selectedHandCardIds,
  selectedVoteSlotNo,
  soundEnabled,
  onSelectHandCard,
  onSelectTableSlot,
  onZoomCard,
}: DixitCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const viewRef = useRef(view);
  const selectedHandRef = useRef(selectedHandCardIds);
  const selectedVoteRef = useRef(selectedVoteSlotNo);
  const soundRef = useRef(soundEnabled);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  useEffect(() => {
    selectedHandRef.current = selectedHandCardIds;
  }, [selectedHandCardIds]);
  useEffect(() => {
    selectedVoteRef.current = selectedVoteSlotNo;
  }, [selectedVoteSlotNo]);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const fxRef = useRef<DixitFxEngine>(createDixitFxEngine(960, 620));
  const hitRectsRef = useRef<HitRect[]>([]);
  const hoveredKeyRef = useRef<string | null>(null);
  const hoverLiftMapRef = useRef<Map<string, number>>(new Map());
  const prevStateRef = useRef<{
    step: DixitPlayerView["step"];
    roundNo: number;
    scores: Record<number, number>;
    submittedCount: number;
    votedCount: number;
  } | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 960, h: 620 });
  const trackPointsRef = useRef<TrackPoint[]>([]);

  // Preload optional WebP sprite sheets once
  useEffect(() => {
    preloadDixitAtlases();
    const unsub = subscribeDixitAtlas(() => {
      // rAF loop continuously renders, so updated sprites appear automatically on next frame
    });
    return unsub;
  }, []);

  // State-diff FX orchestrator
  useEffect(() => {
    const prev = prevStateRef.current;
    const fx = fxRef.current;
    const { w, h } = sizeRef.current;
    const scoresNow: Record<number, number> = {};
    for (const p of view.players) scoresNow[p.seatNo] = p.score;

    const submittedCountNow = view.players.filter(
      (p) => !p.isStoryteller && p.hasSubmitted
    ).length;
    const votedCountNow = view.players.filter(
      (p) => !p.isStoryteller && p.hasVoted
    ).length;

    if (prev) {
      // 1. Storyteller gave a clue
      if (
        prev.step === "StorytellerClueStep" &&
        view.step === "SubmitDecoysStep"
      ) {
        playDixitSfx("clue", soundRef.current);
        triggerBannerToast(
          fx,
          `Gợi ý: "${view.clue ?? ""}"`,
          "#fbbf24",
          3.0
        );
        fx.flyingCards.push({
          cardId: null,
          fromX: w * 0.5 - 45,
          fromY: h * 0.82,
          toX: w * 0.5 - 45,
          toY: h * 0.42,
          w: 90,
          h: 135,
          elapsed: 0,
          duration: 0.45,
          delay: 0,
        });
      }

      // 2. Someone submitted a decoy card
      if (
        view.step === "SubmitDecoysStep" &&
        submittedCountNow > prev.submittedCount
      ) {
        playDixitSfx("card_slide", soundRef.current);
        fx.flyingCards.push({
          cardId: null,
          fromX: w * (0.2 + Math.random() * 0.6),
          fromY: h * 0.85,
          toX: w * 0.5 - 40 + (Math.random() - 0.5) * 80,
          toY: h * 0.42,
          w: 84,
          h: 126,
          elapsed: 0,
          duration: 0.42,
          delay: 0,
        });
      }

      // 3. Transition to Voting -> staggered 3D card flip reveal
      if (prev.step !== "VotingStep" && view.step === "VotingStep") {
        playDixitSfx("card_flip", soundRef.current);
        fx.cardFlips.clear();
        view.tableCards.forEach((tc, idx) => {
          fx.cardFlips.set(tc.slotNo, {
            slotNo: tc.slotNo,
            elapsed: 0,
            duration: 0.48,
            delay: idx * 0.08,
          });
        });
        triggerBannerToast(
          fx,
          "Đã xào và lật bài! Hãy bầu lá của Người kể chuyện",
          "#38bdf8",
          2.6
        );
      }

      // 4. Someone cast a vote
      if (view.step === "VotingStep" && votedCountNow > prev.votedCount) {
        playDixitSfx("vote", soundRef.current);
      }

      // 5. Transition to RoundReveal -> flying vote chips, sparkles, rabbit hops & floating score popups
      if (prev.step !== "RoundRevealStep" && view.step === "RoundRevealStep") {
        playDixitSfx("reveal", soundRef.current);
        const res = view.lastRoundResult;
        if (res) {
          const outcomeLabel =
            res.outcomeType === "ALL_CORRECT"
              ? "Tất cả đều đoán đúng!"
              : res.outcomeType === "NONE_CORRECT"
                ? "Không ai đoán trúng!"
                : "Một gợi ý hoàn hảo!";
          triggerBannerToast(
            fx,
            outcomeLabel,
            res.outcomeType === "MIXED" ? "#fde047" : "#f43f5e",
            3.0
          );

          // Spawn flying vote chips from top track toward center gallery
          const cardCount = Math.max(1, view.tableCards.length);
          const galleryW = Math.min(w - 40, cardCount * 150);
          const startX = (w - galleryW) * 0.5;
          const cardStepW = galleryW / cardCount;
          const tableMidY = h * 0.47;

          let chipIdx = 0;
          for (const tc of view.tableCards) {
            const cardCenterX = startX + (tc.slotNo - 0.5) * cardStepW;
            if (tc.isStorytellerCard) {
              spawnSparkleBurst(fx, cardCenterX, tableMidY, "#fde047", 26);
            }
            for (const voterSeat of tc.voterSeatNos) {
              const vp = view.players.find((p) => p.seatNo === voterSeat);
              if (!vp) continue;
              fx.flyingVotes.push({
                fromX: w * (0.15 + ((voterSeat - 1) / 6) * 0.7),
                fromY: h * 0.14,
                toX: cardCenterX,
                toY: tableMidY + 36,
                colorHex: vp.colorHex,
                lightHex: vp.lightHex,
                label: vp.displayName.slice(0, 1).toUpperCase(),
                elapsed: 0,
                duration: 0.55,
                delay: chipIdx * 0.08,
              });
              chipIdx++;
            }
          }

          // Animate rabbit hops along 0..30 stones
          const pts = trackPointsRef.current;
          for (const b of res.breakdowns) {
            const oldScore = prev.scores[b.seatNo] ?? 0;
            const newScore = scoresNow[b.seatNo] ?? oldScore;
            if (newScore > oldScore) {
              const fromStep = Math.min(DIXIT_WIN_SCORE, oldScore);
              const toStep = Math.min(DIXIT_WIN_SCORE, newScore);
              if (toStep > fromStep) {
                fx.rabbitHops.set(b.seatNo, {
                  seatNo: b.seatNo,
                  fromStep,
                  toStep,
                  currentStep: fromStep,
                  hopProgress: 0,
                  stepDuration: 0.24,
                  delay: 0.32,
                });
              }
              const targetPt = pts[toStep];
              const pObj = view.players.find((p) => p.seatNo === b.seatNo);
              if (targetPt && pObj) {
                fx.floatingTexts.push({
                  x: targetPt.x,
                  y: targetPt.y - 26,
                  text: `+${b.delta}`,
                  color: pObj.lightHex,
                  elapsed: 0,
                  duration: 1.85,
                });
                spawnSparkleBurst(fx, targetPt.x, targetPt.y - 8, pObj.colorHex, 10);
              }
            }
          }
        }
      }

      // 6. New round started
      if (view.roundNo > prev.roundNo && view.step === "StorytellerClueStep") {
        playDixitSfx("card_slide", soundRef.current);
        const stPlayer = view.players.find((p) => p.isStoryteller);
        triggerBannerToast(
          fx,
          `Vòng ${view.roundNo}: ${stPlayer?.displayName ?? "Người kể chuyện"} kể chuyện`,
          "#c084fc",
          2.4
        );
      }

      // 7. Match finished -> confetti shower & victory fanfare
      if (prev.step !== "GameOverStep" && view.step === "GameOverStep") {
        playDixitSfx("win", soundRef.current);
        spawnConfettiShower(fx, w, 70);
        triggerBannerToast(fx, "Kết thúc ván Dixit!", "#fde047", 3.4);
      }
    }

    prevStateRef.current = {
      step: view.step,
      roundNo: view.roundNo,
      scores: scoresNow,
      submittedCount: submittedCountNow,
      votedCount: votedCountNow,
    };
  }, [view]);

  // Main 60 FPS Canvas render loop
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(340, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { w, h };
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const draw = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const timeSec = ts / 1000;

      const { w, h } = sizeRef.current;
      const v = viewRef.current;
      const selHand = selectedHandRef.current;
      const selVote = selectedVoteRef.current;
      const fx = fxRef.current;

      stepDixitFx(fx, dt, w, h, soundRef.current);

      // 1. Dreamy twilight meadow backdrop + background fireflies
      drawDixitTwilightBackdrop(ctx, w, h, timeSec);
      renderDixitFireflies(ctx, fx);

      // 2. Layout zones (proportional so it fits both desktop and compact screens)
      const padX = Math.max(10, Math.min(20, w * 0.02));
      const hasHand = v.myHand.length > 0 && v.step !== "GameOverStep";
      const trackH = Math.max(76, Math.min(104, h * 0.175));
      const trackRect = { x: padX, y: 8, w: w - padX * 2, h: trackH };

      const handZoneH = hasHand ? Math.max(118, Math.min(168, h * 0.275)) : 12;
      const stageTop = trackRect.y + trackRect.h + 10;
      const stageBottom = h - handZoneH - 8;
      const stageH = Math.max(120, stageBottom - stageTop);

      // 3. Winding 0..30 Rabbit Score Track
      const trackPoints = computeDixitTrackPoints(
        trackRect.x,
        trackRect.y,
        trackRect.w,
        trackRect.h
      );
      trackPointsRef.current = trackPoints;
      drawDixitMeadowTrack(ctx, trackPoints, trackRect, timeSec);

      // Draw Wooden Rabbit Meeples along the track (with animated stone-by-stone hops)
      // Group non-hopping rabbits by stone so shared stones neatly fan horizontally
      const stoneGroups = new Map<number, number[]>();
      for (const p of v.players) {
        if (fx.rabbitHops.has(p.seatNo)) continue;
        const step = Math.min(DIXIT_WIN_SCORE, Math.max(0, p.score));
        const list = stoneGroups.get(step) ?? [];
        list.push(p.seatNo);
        stoneGroups.set(step, list);
      }

      const rabbitScale = Math.max(0.68, Math.min(0.95, w / 1080));
      for (const p of v.players) {
        const hop = fx.rabbitHops.get(p.seatNo);
        if (hop && hop.delay <= 0) {
          const fromPt = trackPoints[hop.currentStep] ?? trackPoints[0];
          const nextStep = Math.min(
            DIXIT_WIN_SCORE,
            Math.max(0, hop.currentStep + (hop.toStep >= hop.currentStep ? 1 : -1))
          );
          const toPt = trackPoints[nextStep] ?? fromPt;
          const t = Math.max(0, Math.min(1, hop.hopProgress));
          const rx = fromPt.x + (toPt.x - fromPt.x) * t;
          const arcY = Math.sin(t * Math.PI) * 20;
          const ry = fromPt.y + (toPt.y - fromPt.y) * t - 4 - arcY;
          const squishX = t > 0.85 ? 1.16 : t < 0.15 ? 0.9 : 1;
          const squishY = t > 0.85 ? 0.86 : t < 0.15 ? 1.12 : 1;
          drawWoodenRabbit(
            ctx,
            rx,
            ry,
            rabbitScale * 1.06,
            p.colorHex,
            p.lightHex,
            p.darkHex,
            {
              isStoryteller: p.isStoryteller,
              scoreBadge: p.score,
              squishX,
              squishY,
            }
          );
        } else {
          const step = hop
            ? hop.fromStep
            : Math.min(DIXIT_WIN_SCORE, Math.max(0, p.score));
          const pt = trackPoints[step] ?? trackPoints[0];
          const group = stoneGroups.get(step) ?? [p.seatNo];
          const idxInGroup = Math.max(0, group.indexOf(p.seatNo));
          const offsetX =
            (idxInGroup - (group.length - 1) * 0.5) * (12 * rabbitScale);
          const offsetY = (idxInGroup % 2) * -3;
          drawWoodenRabbit(
            ctx,
            pt.x + offsetX,
            pt.y - 4 + offsetY,
            rabbitScale,
            p.colorHex,
            p.lightHex,
            p.darkHex,
            {
              isStoryteller: p.isStoryteller,
              scoreBadge: p.score,
            }
          );
        }
      }

      // 4. Center Storybook Stage (Clue Ribbon + Table Cards or Waiting Deck)
      const hits: HitRect[] = [];
      const clueRibbonH = 38;
      const clueY = stageTop + 2;
      const stPlayer = v.players.find((p) => p.isStoryteller);

      // Luminous clue ribbon
      const clueDisplay = v.clue
        ? `“${v.clue}”`
        : v.step === "StorytellerClueStep"
          ? `Đang chờ ${stPlayer?.displayName ?? "Người kể chuyện"} chọn tranh & đặt gợi ý...`
          : "";

      if (clueDisplay) {
        ctx.save();
        ctx.font = v.clue
          ? "700 15px Georgia, 'Times New Roman', serif"
          : "600 12.5px system-ui, -apple-system, sans-serif";
        const measuredW = ctx.measureText(clueDisplay).width;
        const ribbonW = Math.min(w - padX * 2 - 24, Math.max(220, measuredW + 64));
        const rx = (w - ribbonW) * 0.5;

        roundedRectPath(ctx, rx, clueY, ribbonW, clueRibbonH, 19);
        const ribGrad = ctx.createLinearGradient(rx, clueY, rx + ribbonW, clueY);
        ribGrad.addColorStop(0, "rgba(49, 46, 129, 0.72)");
        ribGrad.addColorStop(0.5, "rgba(76, 29, 149, 0.84)");
        ribGrad.addColorStop(1, "rgba(49, 46, 129, 0.72)");
        ctx.fillStyle = ribGrad;
        ctx.fill();
        ctx.strokeStyle = v.clue
          ? "rgba(253, 224, 71, 0.72)"
          : "rgba(196, 181, 253, 0.40)";
        ctx.lineWidth = v.clue ? 1.6 : 1.1;
        ctx.stroke();

        ctx.fillStyle = v.clue ? "#fef9c3" : "#e2e8f0";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(
          clueDisplay,
          w * 0.5,
          clueY + clueRibbonH * 0.5 + 0.5,
          ribbonW - 28
        );
        ctx.restore();
      }

      const galleryTop = clueY + clueRibbonH + 10;
      const galleryH = Math.max(96, stageBottom - galleryTop - 6);

      if (
        v.step === "StorytellerClueStep" ||
        v.step === "SubmitDecoysStep"
      ) {
        // Show Draw Deck + Face-Down Submitted Cards gathering in the center
        const maxCardH = Math.min(galleryH - 22, 195);
        const cardW = Math.max(66, Math.round(maxCardH * (2 / 3)));
        const cardH = Math.round(cardW * 1.5);
        const cy = galleryTop + (galleryH - cardH) * 0.5;

        // Draw pile on left of center
        const deckX = w * 0.5 - cardW - 26;
        for (let i = 2; i >= 0; i--) {
          drawDixitCardBack(ctx, deckX - i * 2.5, cy + i * 2, cardW, cardH);
        }
        ctx.save();
        ctx.fillStyle = "rgba(254, 243, 199, 0.85)";
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          `Chồng rút: ${v.drawPileCount} lá`,
          deckX + cardW * 0.5,
          cy + cardH + 16
        );
        ctx.restore();

        // Face-down submitted cards fan on right of center
        const expectedTotal =
          1 + (v.players.length - 1) * v.decoysRequired;
        const submittedCardsCount =
          (v.clue ? 1 : 0) +
          v.players.filter((p) => !p.isStoryteller && p.hasSubmitted).length *
            v.decoysRequired;

        const pileBaseX = w * 0.5 + 26;
        if (submittedCardsCount === 0) {
          ctx.save();
          roundedRectPath(ctx, pileBaseX, cy, cardW, cardH, 10);
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = "rgba(254, 243, 199, 0.30)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = "rgba(226, 232, 240, 0.55)";
          ctx.font = "600 11px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("Chờ bài nộp", pileBaseX + cardW * 0.5, cy + cardH * 0.5);
          ctx.restore();
        } else {
          for (let i = 0; i < submittedCardsCount; i++) {
            const fanAngle = (i - (submittedCardsCount - 1) * 0.5) * 0.08;
            const ox = (i - (submittedCardsCount - 1) * 0.5) * 14;
            ctx.save();
            ctx.translate(pileBaseX + cardW * 0.5 + ox, cy + cardH * 0.5);
            ctx.rotate(fanAngle);
            drawDixitCardBack(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH);
            ctx.restore();
          }
        }
        ctx.save();
        ctx.fillStyle = "rgba(186, 230, 253, 0.9)";
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          `Bài úp trên bàn: ${submittedCardsCount}/${expectedTotal}`,
          pileBaseX + cardW * 0.5,
          cy + cardH + 16
        );
        ctx.restore();
      } else if (v.tableCards.length > 0) {
        // VotingStep / RoundRevealStep / GameOverStep -> Showcase the 4..6 cards LARGE!
        const count = v.tableCards.length;
        const gap = Math.max(10, Math.min(22, w * 0.018));
        const availW = w - padX * 2 - 16;
        const maxWByWidth = (availW - gap * (count - 1)) / count;
        const reserveBottom =
          v.step === "RoundRevealStep" || v.step === "GameOverStep" ? 36 : 16;
        const maxHByHeight = Math.max(84, galleryH - reserveBottom);
        const cardW = Math.max(
          64,
          Math.min(176, Math.floor(Math.min(maxWByWidth, maxHByHeight * (2 / 3))))
        );
        const cardH = Math.round(cardW * 1.5);
        const totalRowW = count * cardW + (count - 1) * gap;
        const startX = (w - totalRowW) * 0.5;
        const baseY = galleryTop + Math.max(4, (galleryH - reserveBottom - cardH) * 0.46);

        const canVote =
          v.step === "VotingStep" &&
          v.viewerSeatNo !== null &&
          v.viewerSeatNo !== v.storytellerSeatNo &&
          v.myVoteSlotNo === null;

        v.tableCards.forEach((tc, idx) => {
          const key = `table_${tc.slotNo}`;
          const isHovered = hoveredKeyRef.current === key;
          const isZoomHovered = hoveredKeyRef.current === `${key}_zoom`;
          const isSelected =
            (v.step === "VotingStep" &&
              (selVote === tc.slotNo || v.myVoteSlotNo === tc.slotNo));

          const targetLift = isSelected ? 12 : isHovered ? 7 : 0;
          const curLift = hoverLiftMapRef.current.get(key) ?? 0;
          const nextLift = curLift + (targetLift - curLift) * Math.min(1, dt * 14);
          hoverLiftMapRef.current.set(key, nextLift);

          const cx = startX + idx * (cardW + gap);
          const cy = baseY - nextLift;

          // Handle 3D flip animation if active
          const flip = fx.cardFlips.get(tc.slotNo);
          let flipScaleX = 1;
          let showBack = false;
          if (flip) {
            if (flip.delay > 0) {
              showBack = true;
            } else {
              const p = Math.min(1, flip.elapsed / flip.duration);
              if (p < 0.5) {
                showBack = true;
                flipScaleX = Math.max(0.04, 1 - p * 2);
              } else {
                showBack = false;
                flipScaleX = Math.max(0.04, (p - 0.5) * 2);
              }
            }
          }

          ctx.save();
          if (flipScaleX !== 1) {
            ctx.translate(cx + cardW * 0.5, cy + cardH * 0.5);
            ctx.scale(flipScaleX, 1);
            ctx.translate(-(cx + cardW * 0.5), -(cy + cardH * 0.5));
          }

          if (showBack) {
            drawDixitCardBack(ctx, cx, cy, cardW, cardH);
          } else {
            drawDixitCard(ctx, tc.cardId, cx, cy, cardW, cardH, {
              selected: isSelected,
              hovered: isHovered,
              isMine: tc.isMine && v.step === "VotingStep",
              isStorytellerCard: tc.isStorytellerCard,
              slotBadge: tc.slotNo,
              disabled: canVote && tc.isMine,
              highlightColor: "#38bdf8",
            });
          }
          ctx.restore();

          // Zoom button badge bottom-right of table card
          const zr = Math.max(10, Math.min(13, cardW * 0.1));
          const zx = cx + cardW - zr - 6;
          const zy = cy + cardH - zr - 6;
          if (!showBack) {
            drawZoomIconBadge(ctx, zx, zy, zr, isZoomHovered);
            hits.push({
              kind: "table_zoom",
              x: zx - zr - 4,
              y: zy - zr - 4,
              w: (zr + 4) * 2,
              h: (zr + 4) * 2,
              cardId: tc.cardId,
              slotNo: tc.slotNo,
            });
          }

          hits.push({
            kind: "table",
            x: cx,
            y: cy,
            w: cardW,
            h: cardH,
            cardId: tc.cardId,
            slotNo: tc.slotNo,
          });

          // Reveal info below card: owner tag + voter chips
          if (
            (v.step === "RoundRevealStep" || v.step === "GameOverStep") &&
            tc.ownerSeatNo !== null
          ) {
            const owner = v.players.find((p) => p.seatNo === tc.ownerSeatNo);
            if (owner) {
              // Colored owner nameplate pill
              const pillW = Math.min(cardW + 6, 128);
              const pillH = 20;
              const px = cx + (cardW - pillW) * 0.5;
              const py = cy + cardH + 6;
              ctx.save();
              roundedRectPath(ctx, px, py, pillW, pillH, 10);
              ctx.fillStyle = tc.isStorytellerCard
                ? "rgba(245, 158, 11, 0.92)"
                : "rgba(15, 23, 42, 0.88)";
              ctx.fill();
              ctx.strokeStyle = tc.isStorytellerCard
                ? "#fef9c3"
                : owner.colorHex;
              ctx.lineWidth = 1.4;
              ctx.stroke();

              // Color dot
              ctx.fillStyle = owner.colorHex;
              ctx.beginPath();
              ctx.arc(px + 10, py + pillH * 0.5, 4, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = tc.isStorytellerCard ? "#1c1917" : "#f8fafc";
              ctx.font = "700 10px system-ui, sans-serif";
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              const tagText = tc.isStorytellerCard
                ? `${owner.displayName} (Kể)`
                : owner.displayName;
              ctx.fillText(
                tagText,
                px + 18,
                py + pillH * 0.5 + 0.5,
                pillW - 24
              );
              ctx.restore();
            }

            // Voter chips stacked cleanly across bottom edge of card
            if (tc.voterSeatNos.length > 0) {
              const chipR = Math.max(9, Math.min(12, cardW * 0.095));
              const spacing = chipR * 2.15;
              const totalChipW = (tc.voterSeatNos.length - 1) * spacing;
              const startChipX = cx + cardW * 0.5 - totalChipW * 0.5;
              const chipY = cy + cardH - chipR - 6;
              tc.voterSeatNos.forEach((vs, vIdx) => {
                const vp = v.players.find((p) => p.seatNo === vs);
                if (!vp) return;
                drawVoteChip(
                  ctx,
                  startChipX + vIdx * spacing,
                  chipY,
                  chipR,
                  vp.colorHex,
                  vp.lightHex,
                  vp.displayName.slice(0, 1).toUpperCase()
                );
              });
            }
          }
        });
      }

      // 5. Bottom Hand Tray (Viewer's 6 or 7 cards)
      if (hasHand) {
        const handCount = v.myHand.length;
        const trayY = h - handZoneH;

        // Subtle curved hand shelf backdrop
        ctx.save();
        const trayGrad = ctx.createLinearGradient(0, trayY, 0, h);
        trayGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
        trayGrad.addColorStop(0.28, "rgba(15, 23, 42, 0.65)");
        trayGrad.addColorStop(1, "rgba(9, 13, 28, 0.92)");
        ctx.fillStyle = trayGrad;
        ctx.fillRect(0, trayY, w, handZoneH);

        ctx.fillStyle = "rgba(203, 213, 225, 0.72)";
        ctx.font = "700 10px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(
          `BÀI TRÊN TAY BẠN (${handCount} LÁ) — Bấm chọn • Bấm kính lúp hoặc bấm đúp để phóng to`,
          padX + 4,
          trayY + 12
        );
        ctx.restore();

        const maxCardH = Math.max(82, handZoneH - 26);
        const handGap = Math.max(6, Math.min(14, w * 0.012));
        const availHandW = w - padX * 2 - 12;
        const maxWByFit = (availHandW - handGap * (handCount - 1)) / handCount;
        const hCardW = Math.max(
          52,
          Math.min(104, Math.floor(Math.min(maxWByFit, maxCardH * (2 / 3))))
        );
        const hCardH = Math.round(hCardW * 1.5);
        const rowW = handCount * hCardW + (handCount - 1) * handGap;
        const startX = (w - rowW) * 0.5;
        const baseY = h - hCardH - 8;

        const canSelectHand =
          (v.step === "StorytellerClueStep" &&
            v.viewerSeatNo === v.storytellerSeatNo) ||
          (v.step === "SubmitDecoysStep" &&
            v.viewerSeatNo !== null &&
            v.viewerSeatNo !== v.storytellerSeatNo &&
            v.mySubmittedCardIds.length === 0);

        v.myHand.forEach((cardId, idx) => {
          const key = `hand_${cardId}`;
          const isSelected = selHand.includes(cardId);
          const isHovered = hoveredKeyRef.current === key;
          const isZoomHovered = hoveredKeyRef.current === `${key}_zoom`;

          const targetLift = isSelected ? 18 : isHovered ? 10 : 0;
          const curLift = hoverLiftMapRef.current.get(key) ?? 0;
          const nextLift = curLift + (targetLift - curLift) * Math.min(1, dt * 15);
          hoverLiftMapRef.current.set(key, nextLift);

          const cx = startX + idx * (hCardW + handGap);
          const cy = baseY - nextLift;

          drawDixitCard(ctx, cardId, cx, cy, hCardW, hCardH, {
            selected: isSelected,
            hovered: isHovered,
            highlightColor: "#fbbf24",
            disabled: !canSelectHand && v.step !== "VotingStep" && v.step !== "RoundRevealStep",
          });

          // Zoom badge bottom-right on each hand card
          const zr = Math.max(8.5, Math.min(11, hCardW * 0.12));
          const zx = cx + hCardW - zr - 4;
          const zy = cy + hCardH - zr - 4;
          drawZoomIconBadge(ctx, zx, zy, zr, isZoomHovered);

          hits.push({
            kind: "hand_zoom",
            x: zx - zr - 3,
            y: zy - zr - 3,
            w: (zr + 3) * 2,
            h: (zr + 3) * 2,
            cardId,
          });
          hits.push({
            kind: "hand",
            x: cx,
            y: cy,
            w: hCardW,
            h: hCardH,
            cardId,
          });
        });
      }

      // 6. Foreground FX (flying cards, vote chips, sparkles, floating score popups, toast)
      renderDixitForegroundFx(ctx, fx, w);

      hitRectsRef.current = hits;
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const findHit = (clientX: number, clientY: number): HitRect | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    // Check zoom badges first so they take priority over card body clicks
    for (const h of hitRectsRef.current) {
      if (
        (h.kind === "hand_zoom" || h.kind === "table_zoom") &&
        x >= h.x &&
        x <= h.x + h.w &&
        y >= h.y &&
        y <= h.y + h.h
      ) {
        return h;
      }
    }
    for (let i = hitRectsRef.current.length - 1; i >= 0; i--) {
      const h = hitRectsRef.current[i];
      if (
        (h.kind === "hand" || h.kind === "table") &&
        x >= h.x &&
        x <= h.x + h.w &&
        y >= h.y &&
        y <= h.y + h.h
      ) {
        return h;
      }
    }
    return null;
  };

  const buildZoomMeta = (hit: HitRect): DixitZoomMeta => {
    const v = viewRef.current;
    if (hit.slotNo !== undefined) {
      const tc = v.tableCards.find((c) => c.slotNo === hit.slotNo);
      const owner =
        tc && tc.ownerSeatNo !== null
          ? v.players.find((p) => p.seatNo === tc.ownerSeatNo)
          : undefined;
      const voterNames = tc
        ? tc.voterSeatNos
            .map((s) => v.players.find((p) => p.seatNo === s)?.displayName)
            .filter((n): n is string => Boolean(n))
        : [];
      return {
        cardId: hit.cardId,
        slotNo: hit.slotNo,
        ownerName: owner?.displayName,
        isStorytellerCard: tc?.isStorytellerCard,
        voterNames,
      };
    }
    return { cardId: hit.cardId };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = findHit(e.clientX, e.clientY);
    if (!hit) {
      hoveredKeyRef.current = null;
      if (canvasRef.current) canvasRef.current.style.cursor = "default";
      return;
    }
    if (hit.kind === "hand_zoom") {
      hoveredKeyRef.current = `hand_${hit.cardId}_zoom`;
    } else if (hit.kind === "table_zoom") {
      hoveredKeyRef.current = `table_${hit.slotNo}_zoom`;
    } else if (hit.kind === "hand") {
      hoveredKeyRef.current = `hand_${hit.cardId}`;
    } else {
      hoveredKeyRef.current = `table_${hit.slotNo}`;
    }
    if (canvasRef.current) canvasRef.current.style.cursor = "pointer";
  };

  const handlePointerLeave = () => {
    hoveredKeyRef.current = null;
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findHit(e.clientX, e.clientY);
    if (!hit) return;

    if (hit.kind === "hand_zoom" || hit.kind === "table_zoom") {
      onZoomCard(buildZoomMeta(hit));
      return;
    }

    if (hit.kind === "hand") {
      onSelectHandCard(hit.cardId);
      return;
    }

    if (hit.kind === "table" && hit.slotNo !== undefined) {
      const v = viewRef.current;
      if (v.step === "VotingStep") {
        onSelectTableSlot(hit.slotNo);
      } else {
        // In RoundRevealStep / GameOverStep, clicking a table card zooms it directly
        onZoomCard(buildZoomMeta(hit));
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findHit(e.clientX, e.clientY);
    if (!hit) return;
    onZoomCard(buildZoomMeta(hit));
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findHit(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    onZoomCard(buildZoomMeta(hit));
  };

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-0 w-full overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
        className="block w-full h-full touch-manipulation"
      />
    </div>
  );
}
