"use client";

import React, { useEffect, useRef } from "react";
import {
  JAIPUR_GOOD_META,
  JAIPUR_GOODS_ORDER,
  type JaipurBonusTier,
  type JaipurGoodType,
  type JaipurPlayerView,
} from "@/cartridges/jaipur";
import {
  drawJaipurBazaarTable,
  drawJaipurBonusToken,
  drawJaipurCamelBonusToken,
  drawJaipurCard,
  drawJaipurCardBack,
  drawJaipurDiscardPile,
  drawJaipurGoodsToken,
  drawJaipurSealOfExcellence,
  drawRoundedRectPath,
} from "@/canvas/jaipur-art";
import {
  clearTransientFlightFx,
  createJaipurFxEngine,
  getJaipurShakeOffset,
  playJaipurSfx,
  renderJaipurForegroundFx,
  spawnJaipurConfetti,
  spawnJaipurSparkles,
  stepJaipurFx,
  triggerJaipurBanner,
  triggerJaipurShake,
  type JaipurFxEngine,
} from "@/canvas/jaipur-fx";

interface HitRect {
  kind: "market" | "goods_pile" | "hand" | "my_camels";
  index?: number;
  good?: JaipurGoodType;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface JaipurLayoutCache {
  w: number;
  h: number;
  cardW: number;
  cardH: number;
  discR: number;
  bonusR: number;
  deckRect: { x: number; y: number; w: number; h: number } | null;
  discardRect: { x: number; y: number; w: number; h: number } | null;
  marketSlots: Map<number, { x: number; y: number; w: number; h: number }>;
  goodsPiles: Map<JaipurGoodType, { x: number; y: number }>;
  goodsTokenPositions: Map<JaipurGoodType, Array<{ x: number; y: number; value: number }>>;
  bonusSlots: Map<JaipurBonusTier, { x: number; y: number }>;
  meHandCardRects: Map<string, { x: number; y: number }>;
  meHandAnchor: { x: number; y: number };
  meCamelAnchor: { x: number; y: number };
  oppHandAnchor: { x: number; y: number };
  oppCamelAnchor: { x: number; y: number };
}

export interface JaipurCanvasProps {
  mode: "lobby" | "match";
  view: JaipurPlayerView | null;
  viewerSeatNo: number | null;
  soundEnabled?: boolean;
  selectedMarketIndices: number[];
  selectedHandIndices: number[];
  giveCamels: number;
  selectedSellGood: JaipurGoodType | null;
  isExchangeMode: boolean;
  canAct: boolean;
  onClickMarketCard?: (marketIndex: number) => void;
  onClickGoodsPile?: (good: JaipurGoodType) => void;
  onClickHandCard?: (handIndex: number) => void;
  onClickMyCamels?: () => void;
}

/**
 * Draws a physical 3D stacked bonus token pile (thickness shrinks as tokens are claimed),
 * matching the official Jaipur tabletop layout.
 */
function drawStackedBonusPile(
  ctx: CanvasRenderingContext2D,
  tier: JaipurBonusTier,
  cx: number,
  cy: number,
  radius: number,
  count: number
) {
  ctx.save();
  if (count <= 0) {
    ctx.globalAlpha = 0.25;
    drawJaipurBonusToken(ctx, tier, cx, cy, radius, null);
    ctx.restore();
    return;
  }

  const stackLayers = Math.min(count, 6);
  const dyPerLayer = Math.max(1.4, radius * 0.085);
  const bottomOffset = (stackLayers - 1) * dyPerLayer * 0.5;

  // Draw lower dark rim discs from bottom to top for realistic 3D coin stack thickness
  for (let i = stackLayers - 1; i >= 1; i--) {
    const ly = cy + bottomOffset - (stackLayers - 1 - i) * dyPerLayer;
    ctx.beginPath();
    ctx.arc(cx, ly, radius, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? "#1E293B" : "#334155";
    ctx.fill();
    ctx.strokeStyle = "#0F172A";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const topY = cy - bottomOffset;
  drawJaipurBonusToken(ctx, tier, cx, topY, radius, null);

  // Subtle compact count badge at bottom-right edge only when needed
  const badgeR = Math.max(6.5, radius * 0.34);
  const bx = cx + radius * 0.72;
  const by = cy + bottomOffset + radius * 0.58;
  ctx.beginPath();
  ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "#FDE68A";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#FEF3C7";
  ctx.font = `900 ${Math.max(8, Math.round(badgeR * 1.15))}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(count), bx, by + 0.5);
  ctx.restore();
}

export function JaipurCanvas({
  mode,
  view,
  viewerSeatNo,
  soundEnabled = true,
  selectedMarketIndices,
  selectedHandIndices,
  giveCamels,
  selectedSellGood,
  isExchangeMode,
  canAct,
  onClickMarketCard,
  onClickGoodsPile,
  onClickHandCard,
  onClickMyCamels,
}: JaipurCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRectsRef = useRef<HitRect[]>([]);
  const hoveredKeyRef = useRef<string | null>(null);
  const hoverLiftMapRef = useRef<Map<string, number>>(new Map());
  const fxRef = useRef<JaipurFxEngine>(createJaipurFxEngine());
  const layoutRef = useRef<JaipurLayoutCache>({
    w: 960,
    h: 620,
    cardW: 90,
    cardH: 128,
    discR: 22,
    bonusR: 24,
    deckRect: null,
    discardRect: null,
    marketSlots: new Map(),
    goodsPiles: new Map(),
    goodsTokenPositions: new Map(),
    bonusSlots: new Map(),
    meHandCardRects: new Map(),
    meHandAnchor: { x: 520, y: 490 },
    meCamelAnchor: { x: 800, y: 490 },
    oppHandAnchor: { x: 520, y: 120 },
    oppCamelAnchor: { x: 800, y: 120 },
  });
  const lastProcessedKeyRef = useRef<string | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevViewRef = useRef<JaipurPlayerView | null>(null);

  const propsRef = useRef({
    mode,
    view,
    viewerSeatNo,
    soundEnabled,
    selectedMarketIndices,
    selectedHandIndices,
    giveCamels,
    selectedSellGood,
    isExchangeMode,
    canAct,
    onClickMarketCard,
    onClickGoodsPile,
    onClickHandCard,
    onClickMyCamels,
  });
  propsRef.current = {
    mode,
    view,
    viewerSeatNo,
    soundEnabled,
    selectedMarketIndices,
    selectedHandIndices,
    giveCamels,
    selectedSellGood,
    isExchangeMode,
    canAct,
    onClickMarketCard,
    onClickGoodsPile,
    onClickHandCard,
    onClickMyCamels,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let lastTs = performance.now();

    const resize = () => {
      const nextW = Math.max(320, Math.floor(container.clientWidth));
      const nextH = Math.max(300, Math.floor(container.clientHeight));
      if (nextW === width && nextH === height) return;
      width = nextW;
      height = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const render = (nowMs: number) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTs) / 1000));
      lastTs = nowMs;
      const t = nowMs / 1000;

      const fx = fxRef.current;
      const {
        mode: curMode,
        view: curView,
        viewerSeatNo: curViewer,
        soundEnabled: curSoundEnabled,
        selectedMarketIndices: selMarket,
        selectedHandIndices: selHand,
        giveCamels: curGiveCamels,
        selectedSellGood: selGood,
        isExchangeMode: curExchangeMode,
        canAct: curCanAct,
      } = propsRef.current;

      if (curMode === "lobby" || !curView) {
        lastProcessedKeyRef.current = null;
        prevPhaseRef.current = null;
        prevViewRef.current = null;
        clearTransientFlightFx(fx);
        stepJaipurFx(fx, dt);

        ctx.save();
        drawJaipurBazaarTable(ctx, width, height, t);
        const hits: HitRect[] = [];
        const cardW = Math.min(108, Math.max(62, width * 0.11));
        const cardH = cardW * 1.42;
        const showcaseTypes = [
          "diamond",
          "gold",
          "camel",
          "cloth",
          "spice",
        ] as const;
        const totalSpan = showcaseTypes.length * (cardW + 12) - 12;
        const startX = (width - totalSpan) / 2;
        const baseY = height * 0.46 - cardH / 2;

        showcaseTypes.forEach((tp, idx) => {
          const bob = Math.sin(t * 1.8 + idx * 0.7) * 5;
          drawJaipurCard(
            ctx,
            tp,
            startX + idx * (cardW + 12),
            baseY + bob,
            cardW,
            cardH
          );
        });

        const tokenR = Math.min(22, Math.max(14, width * 0.025));
        const tokenY = baseY + cardH + tokenR + 24;
        JAIPUR_GOODS_ORDER.forEach((g, idx) => {
          const tx = width * 0.5 + (idx - 2.5) * (tokenR * 2.55);
          drawJaipurGoodsToken(
            ctx,
            g,
            JAIPUR_GOOD_META[g].tokenValues[0],
            tx,
            tokenY,
            tokenR
          );
        });

        ctx.restore();
        hitRectsRef.current = hits;
        rafId = requestAnimationFrame(render);
        return;
      }

      // ================= PRE-COMPUTE TABLETOP GEOMETRY (BEFORE FX DIFF & RENDER) =================
      const isCompact = width < 700;
      const lay = layoutRef.current;
      lay.w = width;
      lay.h = height;

      const me =
        curView.players.find((p) => p.seatNo === curViewer) ??
        curView.players[0];
      const opp =
        curView.players.find((p) => p.seatNo !== me.seatNo) ??
        curView.players[1];
      const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);

      // Compute uniform physical card size across Market, Deck, Discard, Opponent & Self rows
      const rightStartX = width * 0.445;
      const rightEndX = width * 0.962;
      const rightAvailW = Math.max(180, rightEndX - rightStartX);
      const cardGap = Math.max(4, Math.min(10, rightAvailW * 0.015));

      const cardWByWidth = (rightAvailW - cardGap * 4) / 5;
      const cardHByHeight = (height * 0.78) / 3.28;
      const cardW = Math.max(48, Math.min(cardWByWidth, cardHByHeight / 1.42, 134));
      const cardH = cardW * 1.42;
      lay.cardW = cardW;
      lay.cardH = cardH;

      // Exact Market 5-card X anchor (centered cleanly in right playfield)
      const marketRowW = cardW * 5 + cardGap * 4;
      const marketStartX = rightStartX + (rightAvailW - marketRowW) / 2;

      // 3 Vertical Playfield Rows (Opponent Top / Market Middle / Self Bottom)
      const oppPillH = isCompact ? 26 : 30;
      const topSafeY = Math.max(height * 0.045, 22);
      const playTopY = topSafeY + oppPillH + 8;
      const playBotY = height * 0.955;
      const playSpanH = Math.max(cardH * 3 + 12, playBotY - playTopY);
      const rowGapV = Math.max(8, (playSpanH - cardH * 3) / 2);

      const oppRowY = playTopY;
      const marketRowY = oppRowY + cardH + rowGapV;
      const meRowY = marketRowY + cardH + rowGapV;

      // Left token column & bonus row geometry
      const tokColLeft = width * 0.042;
      const tokColRight = width * 0.285;
      const tokColW = Math.max(110, tokColRight - tokColLeft);
      const tokTopY = height * 0.215;
      const tokBotY = height * 0.935;
      const tokRowStep = (tokBotY - tokTopY) / 7;
      const discR = Math.max(
        12,
        Math.min(tokRowStep * 0.47, tokColW * 0.145, 29)
      );
      lay.discR = discR;

      const bonusRowY = tokTopY + 3.5 * tokRowStep;
      const bonusR = Math.max(
        13,
        Math.min(tokRowStep * 0.48, (tokColW - 6) / 8.3, 30)
      );
      lay.bonusR = bonusR;
      const bonusSpan = Math.max(bonusR * 6.3, tokColW - bonusR * 2);
      const bonusStartX = tokColLeft + (tokColW - bonusSpan) / 2;
      const bonusGapX = bonusSpan / 3;

      // Center-left Discard & Draw Deck geometry
      const midColCenterX = (tokColRight + marketStartX) / 2;
      const deckCardW = Math.min(cardW * 0.94, Math.max(46, (marketStartX - tokColRight) * 0.72));
      const deckCardH = deckCardW * 1.42;
      const deckX = midColCenterX - deckCardW / 2;
      const discardY = marketRowY - deckCardH * 0.56;
      const deckY = marketRowY + deckCardH * 0.54;
      lay.discardRect = { x: deckX, y: discardY, w: deckCardW, h: deckCardH };
      lay.deckRect = { x: deckX, y: deckY, w: deckCardW, h: deckCardH };

      // Market slot rectangles + Camel & Hand anchors
      const camelSlotX = marketStartX + 3.45 * (cardW + cardGap);
      lay.marketSlots.clear();
      for (let i = 0; i < 5; i++) {
        lay.marketSlots.set(i, {
          x: marketStartX + i * (cardW + cardGap),
          y: marketRowY,
          w: cardW,
          h: cardH,
        });
      }
      const bonusOrder: JaipurBonusTier[] = [3, 4, 5];
      lay.bonusSlots.clear();
      bonusOrder.forEach((tier, idx) => {
        lay.bonusSlots.set(tier, {
          x: bonusStartX + (idx + 1) * bonusGapX,
          y: bonusRowY,
        });
      });

      const myHand = me.hand ?? [];
      const maxHandSpanW = Math.max(cardW, camelSlotX - marketStartX - cardGap * 2.2);
      const handStep =
        myHand.length > 1
          ? Math.min(cardW * 0.54, (maxHandSpanW - cardW) / (myHand.length - 1))
          : 0;
      const newMeHandRects = new Map<string, { x: number; y: number }>();
      myHand.forEach((card, idx) => {
        newMeHandRects.set(card.id, { x: marketStartX + idx * handStep, y: meRowY });
      });
      lay.meHandAnchor = {
        x: marketStartX + cardW * 0.5 + handStep * Math.max(0, myHand.length - 1) * 0.5,
        y: meRowY + cardH * 0.5,
      };
      lay.meCamelAnchor = { x: camelSlotX + cardW * 0.5, y: meRowY + cardH * 0.5 };

      const rawOppHandCount = Math.min(7, opp.handCount);
      const rawOppHandStep = Math.min(
        cardW * 0.28,
        (cardW * 1.9) / Math.max(1, rawOppHandCount - 1)
      );
      lay.oppHandAnchor = {
        x:
          marketStartX +
          cardW * 0.5 +
          rawOppHandStep * Math.max(0, rawOppHandCount - 1) * 0.5,
        y: oppRowY + cardH * 0.5,
      };
      lay.oppCamelAnchor = { x: camelSlotX + cardW * 0.5, y: oppRowY + cardH * 0.5 };

      // ================= SYNCHRONOUS PRE-DRAW STATE-DIFF FX ORCHESTRATOR =================
      // Runs BEFORE drawing a single pixel of the new view so cards/tokens never teleport before flying!
      const action = curView.lastAction;
      const actionKey = action
        ? `${curView.roundNumber}_${curView.turnNumber}_${curView.phase}_${action.kind}_${action.timestampMs}`
        : `${curView.roundNumber}_${curView.turnNumber}_${curView.phase}`;

      if (lastProcessedKeyRef.current !== actionKey) {
        const prevView = prevViewRef.current;
        if (lastProcessedKeyRef.current !== null && action) {
          clearTransientFlightFx(fx);
          const actorIsMe = action.seatNo === me.seatNo;
          const handAnchor = actorIsMe ? lay.meHandAnchor : lay.oppHandAnchor;
          const camelAnchor = actorIsMe ? lay.meCamelAnchor : lay.oppCamelAnchor;
          const deckFrom = lay.deckRect;
          const discardTo = lay.discardRect;

          const prevMe = prevView?.players.find((p) => p.seatNo === me.seatNo);
          const prevMeHand = prevMe?.hand ?? [];
          const prevMeIds = new Set(prevMeHand.map((c) => c.id));
          const curMeIds = new Set(myHand.map((c) => c.id));
          const addedMeCards = myHand.filter((c) => !prevMeIds.has(c.id));
          const removedMeCards = prevMeHand.filter((c) => !curMeIds.has(c.id));

          if (action.kind === "take_single") {
            playJaipurSfx("take_single", curSoundEnabled);
            const mIdx = action.marketIndices?.[0] ?? 2;
            const slot = lay.marketSlots.get(mIdx) ?? {
              x: marketStartX + 2 * (cardW + cardGap),
              y: marketRowY,
              w: cardW,
              h: cardH,
            };
            const takenType = action.cardsTaken?.[0] ?? "diamond";
            const addedCard = actorIsMe ? addedMeCards[0] : undefined;
            const targetPos =
              addedCard && newMeHandRects.get(addedCard.id)
                ? newMeHandRects.get(addedCard.id)!
                : { x: handAnchor.x - cardW * 0.5, y: handAnchor.y - cardH * 0.5 };

            fx.shockwaves.push({
              x: slot.x + slot.w * 0.5,
              y: slot.y + slot.h * 0.5,
              maxRadius: Math.max(46, slot.w * 0.72),
              color: "#34D399",
              elapsed: 0,
              duration: 0.72,
            });
            fx.flyingCards.push({
              cardType: takenType,
              fromX: slot.x,
              fromY: slot.y,
              toX: targetPos.x,
              toY: targetPos.y,
              w: slot.w,
              h: slot.h,
              arcHeight: 44,
              rotationEnd: actorIsMe ? -0.11 : 0.11,
              elapsed: 0,
              duration: 0.85,
              delay: 0.04,
              revealHandCardId: addedCard?.id,
              destZone: actorIsMe ? "me_hand" : "opp_hand",
              sourceZone: "market",
              showWhileDelayed: true,
            });

            if (curView.market[mIdx]) {
              fx.flyingCards.push({
                cardType: "back",
                fromX: deckFrom.x,
                fromY: deckFrom.y,
                toX: slot.x,
                toY: slot.y,
                w: slot.w,
                h: slot.h,
                arcHeight: 34,
                rotationEnd: 0.08,
                elapsed: 0,
                duration: 0.65,
                delay: 0.48,
                destZone: "market",
                sourceZone: "deck",
              });
              fx.marketFlips.set(mIdx, {
                marketIndex: mIdx,
                elapsed: 0,
                duration: 0.58,
                delay: 1.11,
                mode: "flip",
              });
            }
            triggerJaipurBanner(fx, action.labelVi, "#34D399", 3.8);
          } else if (action.kind === "take_camels") {
            const indices = action.marketIndices ?? [0, 1, 2];
            playJaipurSfx("take_camels", curSoundEnabled, indices.length);
            indices.forEach((mIdx, k) => {
              const slot = lay.marketSlots.get(mIdx) ?? {
                x: marketStartX + k * (cardW + cardGap),
                y: marketRowY,
                w: cardW,
                h: cardH,
              };
              fx.flyingCards.push({
                cardType: "camel",
                fromX: slot.x,
                fromY: slot.y,
                toX: camelSlotX + Math.min(3, k) * Math.max(6, cardW * 0.11),
                toY: actorIsMe ? meRowY : oppRowY,
                w: slot.w,
                h: slot.h,
                arcHeight: 48 + k * 6,
                rotationEnd: (k % 2 === 0 ? 1 : -1) * 0.13,
                elapsed: 0,
                duration: 0.88,
                delay: k * 0.14,
                destZone: actorIsMe ? "me_camels" : "opp_camels",
                sourceZone: "market",
                showWhileDelayed: true,
              });
              if (curView.market[mIdx]) {
                fx.flyingCards.push({
                  cardType: "back",
                  fromX: deckFrom.x,
                  fromY: deckFrom.y,
                  toX: slot.x,
                  toY: slot.y,
                  w: slot.w,
                  h: slot.h,
                  arcHeight: 32,
                  rotationEnd: 0.06,
                  elapsed: 0,
                  duration: 0.62,
                  delay: 0.52 + k * 0.14,
                  destZone: "market",
                  sourceZone: "deck",
                });
                fx.marketFlips.set(mIdx, {
                  marketIndex: mIdx,
                  elapsed: 0,
                  duration: 0.54,
                  delay: 1.12 + k * 0.14,
                  mode: "flip",
                });
              }
            });
            fx.callouts.push({
              x: camelAnchor.x,
              y: camelAnchor.y + (actorIsMe ? -42 : 42),
              text: `+${indices.length} Lạc Đà`,
              color: "#FDE047",
              elapsed: 0,
              duration: 2.6,
              delay: 0.5,
            });
            spawnJaipurSparkles(fx, camelAnchor.x, camelAnchor.y, "#F59E0B", 16);
            triggerJaipurBanner(fx, action.labelVi, "#F59E0B", 4.0);
          } else if (action.kind === "exchange") {
            playJaipurSfx("exchange", curSoundEnabled);
            const indices = action.marketIndices ?? [];
            const taken = action.cardsTaken ?? [];
            const given = action.cardsGiven ?? [];
            const unusedAdded = [...addedMeCards];
            const unusedRemoved = [...removedMeCards];

            indices.forEach((mIdx, k) => {
              const slot = lay.marketSlots.get(mIdx) ?? {
                x: marketStartX + k * (cardW + cardGap),
                y: marketRowY,
                w: cardW,
                h: cardH,
              };
              if (taken[k]) {
                let matchedAdded: (typeof addedMeCards)[number] | undefined;
                if (actorIsMe) {
                  const foundIdx = unusedAdded.findIndex((c) => c.type === taken[k]);
                  if (foundIdx >= 0) {
                    matchedAdded = unusedAdded.splice(foundIdx, 1)[0];
                  }
                }
                const targetPos =
                  matchedAdded && newMeHandRects.get(matchedAdded.id)
                    ? newMeHandRects.get(matchedAdded.id)!
                    : { x: handAnchor.x - cardW * 0.5, y: handAnchor.y - cardH * 0.5 };
                fx.flyingCards.push({
                  cardType: taken[k],
                  fromX: slot.x,
                  fromY: slot.y,
                  toX: targetPos.x,
                  toY: targetPos.y,
                  w: slot.w,
                  h: slot.h,
                  arcHeight: 48,
                  rotationEnd: -0.13,
                  elapsed: 0,
                  duration: 0.88,
                  delay: k * 0.13,
                  revealHandCardId: matchedAdded?.id,
                  destZone: actorIsMe ? "me_hand" : "opp_hand",
                  sourceZone: "market",
                  showWhileDelayed: true,
                });
              }
              if (given[k]) {
                const isCamelGive = given[k] === "camel";
                let originPos = isCamelGive
                  ? { x: camelSlotX, y: actorIsMe ? meRowY : oppRowY }
                  : { x: handAnchor.x - cardW * 0.5, y: handAnchor.y - cardH * 0.5 };
                let fromMeHandExact = false;
                if (actorIsMe && !isCamelGive) {
                  const remIdx = unusedRemoved.findIndex((c) => c.type === given[k]);
                  if (remIdx >= 0) {
                    const remCard = unusedRemoved.splice(remIdx, 1)[0];
                    const prevRect = lay.meHandCardRects.get(remCard.id);
                    if (prevRect) {
                      originPos = prevRect;
                      fromMeHandExact = true;
                    }
                  }
                }
                fx.flyingCards.push({
                  cardType: given[k],
                  fromX: originPos.x,
                  fromY: originPos.y,
                  toX: slot.x,
                  toY: slot.y,
                  w: slot.w,
                  h: slot.h,
                  arcHeight: -34,
                  rotationEnd: 0.13,
                  elapsed: 0,
                  duration: 0.88,
                  delay: 0.36 + k * 0.13,
                  destZone: "market",
                  sourceZone: isCamelGive
                    ? actorIsMe
                      ? "me_camels"
                      : "opp_camels"
                    : actorIsMe
                      ? "me_hand"
                      : "opp_hand",
                  showWhileDelayed: fromMeHandExact,
                });
                fx.marketFlips.set(mIdx, {
                  marketIndex: mIdx,
                  elapsed: 0,
                  duration: 0.38,
                  delay: 1.22 + k * 0.13,
                  mode: "settle",
                });
              }
            });
            fx.shockwaves.push({
              x: marketStartX + marketRowW * 0.5,
              y: marketRowY + cardH * 0.5,
              maxRadius: 105,
              color: "#38BDF8",
              elapsed: 0,
              duration: 0.88,
            });
            triggerJaipurBanner(fx, action.labelVi, "#38BDF8", 4.2);
          } else if (action.kind === "sell" && action.soldGood) {
            const soldCount = action.soldCount ?? 1;
            const pts = action.earnedGoodsPoints ?? 0;
            playJaipurSfx("sell", curSoundEnabled, soldCount);
            if (action.earnedBonusTier) {
              playJaipurSfx("bonus", curSoundEnabled);
            }

            // Beat 1: Sold cards lift one by one from their exact previous hand slots -> Discard Pile
            const flyCardCount = Math.min(5, soldCount);
            fx.prevDiscard = {
              topType: prevView?.topDiscard?.type ?? null,
              count: prevView?.discardCount ?? 0,
              initialPending: flyCardCount,
            };
            const soldRemoved = actorIsMe
              ? removedMeCards.filter((c) => c.type === action.soldGood)
              : [];

            for (let k = 0; k < flyCardCount; k++) {
              const exactPrev =
                actorIsMe && soldRemoved[k]
                  ? lay.meHandCardRects.get(soldRemoved[k].id)
                  : undefined;
              const startX = exactPrev
                ? exactPrev.x
                : handAnchor.x - cardW * 0.5 + (k - 1) * 12;
              const startY = exactPrev ? exactPrev.y : handAnchor.y - cardH * 0.5;
              fx.flyingCards.push({
                cardType: action.soldGood,
                fromX: startX,
                fromY: startY,
                toX: discardTo.x,
                toY: discardTo.y,
                w: discardTo.w,
                h: discardTo.h,
                arcHeight: 46 + k * 6,
                rotationEnd: (k - (flyCardCount - 1) * 0.5) * 0.12,
                elapsed: 0,
                duration: 0.8,
                delay: k * 0.11,
                destZone: "discard",
                sourceZone: actorIsMe ? "me_hand" : "opp_hand",
                showWhileDelayed: Boolean(exactPrev),
              });
            }

            // Beat 2: Earned Goods Tokens peel off their exact fanned slots on the left pile -> acting player
            const prevPileTokens = lay.goodsTokenPositions.get(action.soldGood) ?? [];
            const fallbackPilePos = lay.goodsPiles.get(action.soldGood) ?? {
              x: tokColRight - discR - 2,
              y: tokTopY + 3 * tokRowStep,
            };
            const tokenVals =
              action.earnedTokenValues && action.earnedTokenValues.length > 0
                ? action.earnedTokenValues
                : Array.from(
                    { length: Math.min(soldCount, 5) },
                    () => Math.max(1, Math.round(pts / Math.max(1, soldCount)))
                  );
            tokenVals.forEach((val, idx) => {
              const exactTokPos = prevPileTokens[idx] ?? fallbackPilePos;
              fx.flyingGoodsTokens.push({
                good: action.soldGood!,
                value: val,
                fromX: exactTokPos.x,
                fromY: exactTokPos.y,
                toX: handAnchor.x,
                toY: handAnchor.y,
                radius: discR,
                elapsed: 0,
                duration: 0.92,
                delay: 0.36 + idx * 0.15,
                destSeatNo: action.seatNo,
                showWhileDelayed: true,
              });
            });

            // Beat 3: Earned Secret Bonus Token arcs prominently from middle-left Bonus stack
            if (action.earnedBonusTier) {
              const bPos = lay.bonusSlots.get(action.earnedBonusTier) ?? {
                x: bonusStartX + bonusGapX,
                y: bonusRowY,
              };
              fx.flyingBonusTokens.push({
                tier: action.earnedBonusTier,
                fromX: bPos.x,
                fromY: bPos.y,
                toX: handAnchor.x + 48,
                toY: handAnchor.y,
                radius: bonusR,
                elapsed: 0,
                duration: 1.02,
                delay: 0.64,
                destSeatNo: action.seatNo,
              });
              fx.shockwaves.push({
                x: bPos.x,
                y: bPos.y,
                maxRadius: 76,
                color: "#FDE047",
                elapsed: 0,
                duration: 0.86,
                delay: 0.58,
              });
            }

            const calloutText = action.earnedBonusTier
              ? `+${pts} Rupee  +Thưởng ${action.earnedBonusTier}★`
              : `+${pts} Rupee`;
            fx.callouts.push({
              x: handAnchor.x,
              y: handAnchor.y + (actorIsMe ? -44 : 44),
              text: calloutText,
              color: "#FDE047",
              elapsed: 0,
              duration: 3.0,
              delay: 0.55,
            });
            spawnJaipurSparkles(
              fx,
              fallbackPilePos.x,
              fallbackPilePos.y,
              JAIPUR_GOOD_META[action.soldGood].accentHex,
              16
            );
            spawnJaipurSparkles(fx, handAnchor.x, handAnchor.y, "#FDE047", 18);
            if (soldCount >= 4 || pts >= 14) {
              triggerJaipurShake(fx, 4.0, 0.32);
            }
            triggerJaipurBanner(fx, action.labelVi, "#FACC15", 4.4);
          } else if (action.kind === "round_start") {
            playJaipurSfx("exchange", curSoundEnabled);
            for (let mIdx = 0; mIdx < curView.market.length; mIdx++) {
              fx.marketFlips.set(mIdx, {
                marketIndex: mIdx,
                elapsed: 0,
                duration: 0.62,
                delay: mIdx * 0.16,
                mode: "flip",
              });
            }
            triggerJaipurBanner(fx, action.labelVi, "#FDE047", 4.0);
          }
        }

        if (
          prevPhaseRef.current === "playing" &&
          (curView.phase === "round_over" || curView.phase === "match_over")
        ) {
          playJaipurSfx(
            curView.phase === "match_over" ? "match_win" : "round_win",
            curSoundEnabled
          );
          spawnJaipurConfetti(
            fx,
            width,
            curView.phase === "match_over" ? 85 : 54
          );
          triggerJaipurShake(fx, 3.2, 0.24);
        }

        lastProcessedKeyRef.current = actionKey;
        prevPhaseRef.current = curView.phase;
        prevViewRef.current = curView;
      }

      // Advance FX & compute camera shake right before drawing
      stepJaipurFx(fx, dt);
      const shake = getJaipurShakeOffset(fx);

      ctx.save();
      if (shake.dx !== 0 || shake.dy !== 0) {
        ctx.translate(shake.dx, shake.dy);
      }

      // Draw full-bleed saffron-gold Jaipur board (JAIPUR logo top-left stays 100% unobstructed!)
      drawJaipurBazaarTable(ctx, width, height, t);
      const hits: HitRect[] = [];

      // Pre-compute staged display deltas so cards/tokens/counts never jump before flying animations land!
      const hiddenMeHandIds = new Set<string>();
      let pendingToDiscard = 0;
      let delayedDeckDraws = 0;
      let pendingOppHandIn = 0;
      let delayedOppHandOut = 0;
      let pendingOppCamelsIn = 0;
      let delayedOppCamelsOut = 0;
      let pendingMeCamelsIn = 0;
      let delayedMeCamelsOut = 0;
      for (const c of fx.flyingCards) {
        if (c.revealHandCardId) hiddenMeHandIds.add(c.revealHandCardId);
        if (c.destZone === "discard") pendingToDiscard++;
        if (c.sourceZone === "deck" && c.delay > 0) delayedDeckDraws++;
        if (c.destZone === "opp_hand") pendingOppHandIn++;
        if (c.sourceZone === "opp_hand" && c.delay > 0) delayedOppHandOut++;
        if (c.destZone === "opp_camels") pendingOppCamelsIn++;
        if (c.sourceZone === "opp_camels" && c.delay > 0) delayedOppCamelsOut++;
        if (c.destZone === "me_camels") pendingMeCamelsIn++;
        if (c.sourceZone === "me_camels" && c.delay > 0) delayedMeCamelsOut++;
      }

      let pendingOppPoints = 0;
      for (const tok of fx.flyingGoodsTokens) {
        if (tok.destSeatNo === opp.seatNo) pendingOppPoints += tok.value;
      }
      let pendingOppBonusCount = 0;
      const delayedBonusByTier: Record<JaipurBonusTier, number> = { 3: 0, 4: 0, 5: 0 };
      for (const b of fx.flyingBonusTokens) {
        if (b.destSeatNo === opp.seatNo) pendingOppBonusCount++;
        if (b.delay > 0) delayedBonusByTier[b.tier]++;
      }

      lay.goodsPiles.clear();
      lay.goodsTokenPositions.clear();
      lay.meHandCardRects = newMeHandRects;

      const drawGoodsRow = (good: JaipurGoodType, rowIdx: number) => {
        const cy = tokTopY + (rowIdx + 0.5) * tokRowStep;
        const pile = curView.goodsTokens[good];
        const isSelectedGood = selGood === good;
        const isHovered = curCanAct && hoveredKeyRef.current === `pile_${good}`;
        const rowRightX = tokColRight - discR - 2;

        // Hit box spanning the whole token row for quick-sell click
        hits.push({
          kind: "goods_pile",
          good,
          x: tokColLeft,
          y: cy - discR - 2,
          w: tokColW + 4,
          h: discR * 2 + 4,
        });

        const hasDelayedTokensOnPile = fx.flyingGoodsTokens.some(
          (tok) => tok.good === good && tok.delay > 0
        );
        if (pile.length === 0) {
          lay.goodsPiles.set(good, { x: rowRightX, y: cy });
          lay.goodsTokenPositions.set(good, []);
          if (!hasDelayedTokensOnPile) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(rowRightX, cy, discR * 0.88, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(38, 14, 8, 0.35)";
            ctx.fill();
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = "rgba(254, 202, 202, 0.7)";
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = "#FECACA";
            ctx.font = `900 ${Math.max(8, Math.round(discR * 0.42))}px ui-sans-serif, system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("HẾT", rowRightX, cy + 0.5);
            ctx.restore();
          }
          return;
        }

        // Fan ALL remaining tokens left-to-right with HIGHEST value (pile[0]) on the RIGHT/TOP!
        const count = pile.length;
        const maxLeftX = tokColLeft + discR + 2;
        const availSpan = Math.max(0, rowRightX - maxLeftX);
        const step =
          count > 1 ? Math.min(discR * 0.86, availSpan / (count - 1)) : 0;
        const firstLeftX = rowRightX - step * (count - 1);
        lay.goodsPiles.set(good, { x: rowRightX, y: cy });
        const tokenPositions: Array<{ x: number; y: number; value: number }> = new Array(count);

        // Draw lowest (pile[count-1]) on far left first -> highest (pile[0]) on far right on TOP!
        for (let i = count - 1; i >= 0; i--) {
          const tx = firstLeftX + (count - 1 - i) * step;
          tokenPositions[i] = { x: tx, y: cy, value: pile[i].value };
          const isTopToken = i === 0;
          drawJaipurGoodsToken(
            ctx,
            good,
            pile[i].value,
            tx,
            cy,
            discR,
            isTopToken && (isSelectedGood || isHovered)
          );
        }
        lay.goodsTokenPositions.set(good, tokenPositions);
      };

      // Top 3 Precious rows (Diamond, Gold, Silver)
      drawGoodsRow("diamond", 0);
      drawGoodsRow("gold", 1);
      drawGoodsRow("silver", 2);

      // Middle Row (rowIdx = 3): 4 Bonus Tokens side-by-side [Camel +5, 3★, 4★, 5★]
      drawJaipurCamelBonusToken(ctx, bonusStartX, bonusRowY, bonusR * 0.94);

      bonusOrder.forEach((tier, idx) => {
        const bx = bonusStartX + (idx + 1) * bonusGapX;
        drawStackedBonusPile(
          ctx,
          tier,
          bx,
          bonusRowY,
          bonusR,
          curView.bonusTokenCounts[tier] + delayedBonusByTier[tier]
        );
      });

      // Bottom 3 Common rows (Cloth, Spice, Leather)
      drawGoodsRow("cloth", 4);
      drawGoodsRow("spice", 5);
      drawGoodsRow("leather", 6);

      // --- 2. CENTER-LEFT COLUMN: DISCARD PILE (TOP) + 3D DRAW DECK (BOTTOM) ---
      // Upper Slot: Discard Pile stays at pre-sell state until the first flying sold card actually lands!
      let displayDiscardTop = curView.topDiscard?.type ?? null;
      let displayDiscardCount = curView.discardCount ?? 0;
      if (fx.prevDiscard && pendingToDiscard > 0) {
        if (pendingToDiscard >= fx.prevDiscard.initialPending) {
          displayDiscardTop = fx.prevDiscard.topType;
          displayDiscardCount = fx.prevDiscard.count;
        } else {
          displayDiscardCount = Math.max(1, curView.discardCount - pendingToDiscard);
        }
      }

      if (displayDiscardCount === 0 || !displayDiscardTop) {
        ctx.save();
        drawRoundedRectPath(
          ctx,
          deckX,
          discardY,
          deckCardW,
          deckCardH,
          Math.max(6, deckCardW * 0.08)
        );
        ctx.fillStyle = "rgba(255, 244, 214, 0.34)";
        ctx.fill();
        ctx.strokeStyle = "rgba(254, 243, 199, 0.32)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      } else {
        drawJaipurDiscardPile(
          ctx,
          displayDiscardTop,
          displayDiscardCount,
          deckX,
          discardY,
          deckCardW,
          deckCardH
        );
      }

      // Lower Slot: 3D Stacked Draw Deck + crisp white remaining count below (ticks down as cards lift off!)
      const displayDeckCount = curView.deckCount + delayedDeckDraws;
      if (displayDeckCount > 0) {
        const layers = Math.min(7, Math.max(1, Math.ceil(displayDeckCount / 6)));
        const thickness = 1.6;
        // Draw pale card thickness edges underneath
        for (let l = layers; l >= 1; l--) {
          ctx.save();
          drawRoundedRectPath(
            ctx,
            deckX + l * 0.7,
            deckY + l * thickness,
            deckCardW,
            deckCardH,
            Math.max(6, deckCardW * 0.09)
          );
          ctx.fillStyle = l % 2 === 0 ? "#E2E8F0" : "#CBD5E1";
          ctx.fill();
          ctx.strokeStyle = "rgba(30, 41, 59, 0.55)";
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.restore();
        }
        drawJaipurCardBack(ctx, deckX, deckY, deckCardW, deckCardH);
      } else {
        ctx.save();
        drawRoundedRectPath(
          ctx,
          deckX,
          deckY,
          deckCardW,
          deckCardH,
          Math.max(6, deckCardW * 0.08)
        );
        ctx.fillStyle = "rgba(127, 29, 29, 0.32)";
        ctx.fill();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(252, 165, 165, 0.7)";
        ctx.stroke();
        ctx.restore();
      }

      // Deck count right beneath deck (crisp white numeral with soft dark outline)
      ctx.save();
      const deckNumY = deckY + deckCardH + Math.min(20, deckCardH * 0.15);
      ctx.font = `900 ${Math.max(12, Math.round(deckCardW * 0.17))}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "rgba(38, 14, 8, 0.85)";
      const deckText = String(displayDeckCount);
      ctx.strokeText(deckText, midColCenterX, deckNumY);
      ctx.fillStyle = displayDeckCount <= 6 ? "#FCA5A5" : "#FFFFFF";
      ctx.fillText(deckText, midColCenterX, deckNumY);
      ctx.restore();

      // --- 3. SLEEK TOP OPPONENT STATUS STRIP (Above Opponent Cards, Right Side Only!) ---
      const displayOppHandCount = Math.max(
        0,
        Math.min(7, opp.handCount - pendingOppHandIn + delayedOppHandOut)
      );
      const displayOppPoints = Math.max(0, opp.goodsPoints - pendingOppPoints);
      const displayOppBonusTokens =
        pendingOppBonusCount > 0
          ? opp.bonusTokens.slice(0, Math.max(0, opp.bonusTokens.length - pendingOppBonusCount))
          : opp.bonusTokens;

      const oppActive =
        curView.activeSeatNo === opp.seatNo && curView.phase === "playing";
      const oppBarY = topSafeY;
      drawRoundedRectPath(ctx, marketStartX, oppBarY, marketRowW, oppPillH, 10);
      ctx.fillStyle = oppActive
        ? "rgba(120, 53, 15, 0.82)"
        : "rgba(42, 16, 8, 0.68)";
      ctx.fill();
      ctx.strokeStyle = oppActive
        ? `rgba(250, 204, 21, ${(0.68 + 0.32 * pulse).toFixed(3)})`
        : "rgba(254, 240, 138, 0.42)";
      ctx.lineWidth = oppActive ? 2 : 1;
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = "#FEF3C7";
      ctx.font = `800 ${isCompact ? 10.5 : 12}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const oppTitle = oppActive
        ? `${opp.displayName} (Đang đi)`
        : opp.displayName;
      ctx.fillText(oppTitle, marketStartX + 10, oppBarY + oppPillH / 2);

      // Seals + Points + Empty Piles indicator on Opponent strip
      const sealR = isCompact ? 7 : 8.5;
      const sealBaseX = marketStartX + marketRowW * 0.44;
      for (let s = 0; s < curView.config.sealsToWin; s++) {
        drawJaipurSealOfExcellence(
          ctx,
          sealBaseX + s * (sealR * 2.3),
          oppBarY + oppPillH / 2,
          sealR,
          s < opp.seals
        );
      }
      ctx.fillStyle = "#FDE68A";
      ctx.font = `800 ${isCompact ? 10 : 11.5}px ui-monospace, monospace`;
      ctx.fillText(
        `${displayOppPoints}₹ • Tay ${displayOppHandCount}/7`,
        sealBaseX + curView.config.sealsToWin * (sealR * 2.3) + 6,
        oppBarY + oppPillH / 2
      );

      // Opponent Bonus Tokens on far right of Opponent strip
      const miniBR = isCompact ? 8 : 9.5;
      displayOppBonusTokens.slice(0, 6).forEach((bt, idx) => {
        drawJaipurBonusToken(
          ctx,
          bt.tier,
          marketStartX + marketRowW - 14 - idx * (miniBR * 1.9),
          oppBarY + oppPillH / 2,
          miniBR,
          bt.value
        );
      });
      ctx.restore();

      // --- 4. ROW 1 (TOP RIGHT): OPPONENT HAND (LEFT) + OPPONENT CAMEL HERD (RIGHT) ---
      const oppHandStep = Math.min(
        cardW * 0.28,
        (cardW * 1.9) / Math.max(1, displayOppHandCount - 1)
      );
      for (let i = 0; i < displayOppHandCount; i++) {
        drawJaipurCardBack(ctx, marketStartX + i * oppHandStep, oppRowY, cardW, cardH);
      }

      // Opponent Camel Herd aligned cleanly with Market slot 4 (right side!)
      const displayOppCamels = Math.max(
        0,
        opp.camelCount - pendingOppCamelsIn + delayedOppCamelsOut
      );
      if (displayOppCamels > 0) {
        const showC = Math.min(4, displayOppCamels);
        const cStep = Math.max(6, cardW * 0.11);
        for (let c = 0; c < showC; c++) {
          drawJaipurCard(ctx, "camel", camelSlotX + c * cStep, oppRowY, cardW, cardH);
        }
        // Count pill bottom-right of opponent camel herd
        const cPillX = camelSlotX + (showC - 1) * cStep + cardW - 24;
        const cPillY = oppRowY + cardH - 18;
        ctx.save();
        drawRoundedRectPath(ctx, cPillX, cPillY, 26, 16, 8);
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fill();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "#FEF3C7";
        ctx.font = "900 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`x${displayOppCamels}`, cPillX + 13, cPillY + 8.5);
        ctx.restore();
      }

      // --- 5. ROW 2 (MIDDLE RIGHT): THE 5 MARKET CARDS DIRECTLY ON THE GOLDEN CARPET ---
      const selSet = new Set(selMarket);
      for (let i = 0; i < curView.market.length; i++) {
        const card = curView.market[i];
        const isSel = selSet.has(i);
        const isHov = curCanAct && hoveredKeyRef.current === `market_${i}`;
        const liftKey = `market_${i}`;
        const targetLift = isSel ? 12 : isHov ? 6 : 0;
        const prevLift = hoverLiftMapRef.current.get(liftKey) ?? 0;
        const smoothLift = prevLift + (targetLift - prevLift) * Math.min(1, dt * 15);
        hoverLiftMapRef.current.set(liftKey, smoothLift);

        const cx = marketStartX + i * (cardW + cardGap);
        const cy = marketRowY - smoothLift;

        const flip = fx.marketFlips.get(i);
        if (flip) {
          if (flip.delay > 0) {
            ctx.save();
            drawRoundedRectPath(ctx, cx, marketRowY, cardW, cardH, 10);
            ctx.fillStyle = "rgba(255, 244, 214, 0.24)";
            ctx.fill();
            ctx.restore();
          } else if (flip.mode === "settle") {
            const p = Math.min(1, flip.elapsed / flip.duration);
            const pop = 1 + Math.sin(p * Math.PI) * 0.08;
            ctx.save();
            ctx.translate(cx + cardW / 2, cy + cardH / 2);
            ctx.scale(pop, pop);
            drawJaipurCard(ctx, card.type, -cardW / 2, -cardH / 2, cardW, cardH, {
              selected: isSel,
              hovered: isHov,
            });
            ctx.restore();
          } else {
            const p = Math.min(1, flip.elapsed / flip.duration);
            const showBack = p < 0.5;
            const scaleX = Math.max(0.05, Math.abs(Math.cos(p * Math.PI)));
            ctx.save();
            ctx.translate(cx + cardW / 2, cy + cardH / 2);
            ctx.scale(scaleX, 1 + Math.sin(p * Math.PI) * 0.07);
            if (showBack) {
              drawJaipurCardBack(ctx, -cardW / 2, -cardH / 2, cardW, cardH);
            } else {
              drawJaipurCard(ctx, card.type, -cardW / 2, -cardH / 2, cardW, cardH, {
                selected: isSel,
                hovered: isHov,
              });
            }
            ctx.restore();
          }
        } else {
          drawJaipurCard(ctx, card.type, cx, cy, cardW, cardH, {
            selected: isSel,
            hovered: isHov,
            badgeText: isSel
              ? card.type === "camel"
                ? "THU ĐÀN"
                : "ĐÃ CHỌN"
              : undefined,
          });
        }

        hits.push({
          kind: "market",
          index: i,
          x: cx,
          y: cy - 6,
          w: cardW,
          h: cardH + 12,
        });
      }

      // --- 6. ROW 3 (BOTTOM RIGHT): YOUR INTERACTIVE FACE-UP HAND + YOUR CAMEL HERD ---
      const selHandSet = new Set(selHand);
      const takenTypesInExchange = curExchangeMode
        ? new Set(
            selMarket
              .map((mi) => curView.market[mi]?.type)
              .filter((tp): tp is JaipurGoodType => Boolean(tp && tp !== "camel"))
          )
        : null;

      const visibleMeCardsCount = myHand.filter((c) => !hiddenMeHandIds.has(c.id)).length;
      if (visibleMeCardsCount === 0) {
        ctx.save();
        drawRoundedRectPath(ctx, marketStartX, meRowY, cardW, cardH, 10);
        ctx.fillStyle = "rgba(255, 244, 214, 0.24)";
        ctx.fill();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(254, 243, 199, 0.5)";
        ctx.stroke();
        if (myHand.length === 0) {
          ctx.fillStyle = "rgba(254, 243, 199, 0.85)";
          ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("Tay trống", marketStartX + cardW / 2, meRowY + cardH / 2);
        }
        ctx.restore();
      }
      if (myHand.length > 0) {
        myHand.forEach((card, idx) => {
          // Keep newly taken/exchanged cards hidden until their flying card lands right in this slot!
          if (hiddenMeHandIds.has(card.id)) return;

          const isExSel = curExchangeMode && selHandSet.has(idx);
          const isSellSel = !curExchangeMode && selGood !== null && card.type === selGood;
          const isSelected = isExSel || isSellSel;
          const isForbidden =
            curExchangeMode &&
            card.type !== "camel" &&
            Boolean(takenTypesInExchange?.has(card.type));
          const isHov =
            curCanAct && !isForbidden && hoveredKeyRef.current === `hand_${idx}`;

          const liftKey = `hand_${idx}`;
          const targetLift = isSelected ? 15 : isHov ? 8 : 0;
          const prevLift = hoverLiftMapRef.current.get(liftKey) ?? 0;
          const smoothLift = prevLift + (targetLift - prevLift) * Math.min(1, dt * 15);
          hoverLiftMapRef.current.set(liftKey, smoothLift);

          const hx = marketStartX + idx * handStep;
          const hy = meRowY - smoothLift;

          drawJaipurCard(ctx, card.type, hx, hy, cardW, cardH, {
            selected: isSelected,
            hovered: isHov,
            dimmed: isForbidden,
            badgeText: isExSel ? "TRẢ" : isSellSel ? "BÁN" : undefined,
          });

          // Last card gets full width hit target; overlapped left cards get crisp visible slice hit target!
          const hitW = idx === myHand.length - 1 ? cardW : Math.max(handStep, 22);
          hits.push({
            kind: "hand",
            index: idx,
            x: hx,
            y: hy - 6,
            w: hitW,
            h: cardH + 14,
          });
        });
      }

      // Your Camel Herd (bottom-right, directly clickable in Exchange Mode!)
      const displayMeCamels = Math.max(
        0,
        me.camelCount - pendingMeCamelsIn + delayedMeCamelsOut
      );
      if (displayMeCamels > 0) {
        const showC = Math.min(4, displayMeCamels);
        const cStep = Math.max(6, cardW * 0.11);
        const isCamelHov =
          curCanAct && curExchangeMode && hoveredKeyRef.current === "my_camels";
        const isCamelSel = curExchangeMode && curGiveCamels > 0;
        const camelLift = isCamelSel ? 10 : isCamelHov ? 5 : 0;

        for (let c = 0; c < showC; c++) {
          const isTop = c === showC - 1;
          drawJaipurCard(
            ctx,
            "camel",
            camelSlotX + c * cStep,
            meRowY - camelLift,
            cardW,
            cardH,
            isTop
              ? {
                  selected: isCamelSel,
                  hovered: isCamelHov,
                  badgeText: isCamelSel ? `TRẢ ${curGiveCamels}` : undefined,
                }
              : undefined
          );
        }

        // Count pill bottom-right of your camel herd
        const cPillX = camelSlotX + (showC - 1) * cStep + cardW - 26;
        const cPillY = meRowY - camelLift + cardH - 18;
        ctx.save();
        drawRoundedRectPath(ctx, cPillX, cPillY, 28, 16, 8);
        ctx.fillStyle = isCamelSel ? "#F59E0B" : "rgba(15, 23, 42, 0.92)";
        ctx.fill();
        ctx.strokeStyle = "#FEF3C7";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = isCamelSel ? "#1C1917" : "#FEF3C7";
        ctx.font = "900 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`x${displayMeCamels}`, cPillX + 14, cPillY + 8.5);
        ctx.restore();

        hits.push({
          kind: "my_camels",
          x: camelSlotX,
          y: meRowY - camelLift - 4,
          w: cardW + (showC - 1) * cStep,
          h: cardH + 10,
        });
      }

      // --- 7. FOREGROUND 60 FPS FX (flying cards, tokens, sparkles, callouts, banner) ---
      renderJaipurForegroundFx(ctx, fx, width);

      ctx.restore();
      hitRectsRef.current = hits;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const findHitAt = (clientX: number, clientY: number): HitRect | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (let i = hitRectsRef.current.length - 1; i >= 0; i--) {
      const h = hitRectsRef.current[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        return h;
      }
    }
    return null;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findHitAt(e.clientX, e.clientY);
    if (!hit) {
      hoveredKeyRef.current = null;
      if (canvasRef.current) canvasRef.current.style.cursor = "default";
      return;
    }
    if (hit.kind === "market") hoveredKeyRef.current = `market_${hit.index}`;
    else if (hit.kind === "hand") hoveredKeyRef.current = `hand_${hit.index}`;
    else if (hit.kind === "my_camels") hoveredKeyRef.current = "my_camels";
    else hoveredKeyRef.current = `pile_${hit.good}`;

    const clickable =
      propsRef.current.canAct &&
      (hit.kind !== "my_camels" || propsRef.current.isExchangeMode);
    if (canvasRef.current) {
      canvasRef.current.style.cursor = clickable ? "pointer" : "default";
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!propsRef.current.canAct) return;
    const hit = findHitAt(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.kind === "market" && hit.index !== undefined) {
      propsRef.current.onClickMarketCard?.(hit.index);
    } else if (hit.kind === "goods_pile" && hit.good) {
      propsRef.current.onClickGoodsPile?.(hit.good);
    } else if (hit.kind === "hand" && hit.index !== undefined) {
      propsRef.current.onClickHandCard?.(hit.index);
    } else if (hit.kind === "my_camels") {
      propsRef.current.onClickMyCamels?.();
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full rounded-2xl overflow-hidden border border-amber-500/35 shadow-2xl bg-[#6B2D0E]"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          hoveredKeyRef.current = null;
        }}
        onClick={handleClick}
        className="absolute inset-0 block w-full h-full touch-manipulation"
      />
    </div>
  );
}
