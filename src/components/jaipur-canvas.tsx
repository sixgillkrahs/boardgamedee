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

interface HitRect {
  kind: "market" | "goods_pile";
  index?: number;
  good?: JaipurGoodType;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface JaipurCanvasProps {
  mode: "lobby" | "match";
  view: JaipurPlayerView | null;
  viewerSeatNo: number | null;
  selectedMarketIndices: number[];
  selectedSellGood: JaipurGoodType | null;
  canAct: boolean;
  onClickMarketCard?: (marketIndex: number) => void;
  onClickGoodsPile?: (good: JaipurGoodType) => void;
}

export function JaipurCanvas({
  mode,
  view,
  viewerSeatNo,
  selectedMarketIndices,
  selectedSellGood,
  canAct,
  onClickMarketCard,
  onClickGoodsPile,
}: JaipurCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRectsRef = useRef<HitRect[]>([]);
  const hoveredKeyRef = useRef<string | null>(null);

  const propsRef = useRef({
    mode,
    view,
    viewerSeatNo,
    selectedMarketIndices,
    selectedSellGood,
    canAct,
    onClickMarketCard,
    onClickGoodsPile,
  });
  propsRef.current = {
    mode,
    view,
    viewerSeatNo,
    selectedMarketIndices,
    selectedSellGood,
    canAct,
    onClickMarketCard,
    onClickGoodsPile,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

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

      const t = nowMs / 1000;
      const {
        mode: curMode,
        view: curView,
        viewerSeatNo: curViewer,
        selectedMarketIndices: selMarket,
        selectedSellGood: selGood,
        canAct: curCanAct,
      } = propsRef.current;

      drawJaipurBazaarTable(ctx, width, height, t);
      const hits: HitRect[] = [];

      if (curMode === "lobby" || !curView) {
        // Welcoming Jaipur Bazaar Showcase in Lobby
        const cardW = Math.min(110, Math.max(66, width * 0.13));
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
        const baseY = height * 0.44 - cardH / 2;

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

        // Decorative tokens row below
        const tokenR = Math.min(22, Math.max(14, width * 0.028));
        const tokenY = baseY + cardH + tokenR + 28;
        JAIPUR_GOODS_ORDER.forEach((g, idx) => {
          const tx =
            width * 0.5 + (idx - 2.5) * (tokenR * 2.55);
          drawJaipurGoodsToken(
            ctx,
            g,
            JAIPUR_GOOD_META[g].tokenValues[0],
            tx,
            tokenY,
            tokenR
          );
        });

        // Title crest
        ctx.save();
        ctx.fillStyle = "#FEF3C7";
        ctx.font = `900 ${Math.min(34, Math.max(20, Math.round(width * 0.045)))}px Georgia, serif`;
        ctx.textAlign = "center";
        ctx.shadowColor = "rgba(0,0,0,0.7)";
        ctx.shadowBlur = 12;
        ctx.fillText("JAIPUR", width / 2, Math.max(54, baseY - 34));
        ctx.font = `600 ${Math.min(14, Math.max(11, Math.round(width * 0.019)))}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillStyle = "#FDE68A";
        ctx.fillText(
          "Chợ Giao Thương Hoàng Gia • 1v1 • Best of 3 Ấn Tín",
          width / 2,
          Math.max(76, baseY - 12)
        );
        ctx.restore();

        hitRectsRef.current = hits;
        rafId = requestAnimationFrame(render);
        return;
      }

      // ================= MATCH MODE LAYOUT =================
      const isCompact = width < 640;
      const pad = isCompact ? 14 : Math.max(24, Math.round(width * 0.036));

      // Determine top (opponent) and bottom (self) players
      const me =
        curView.players.find((p) => p.seatNo === curViewer) ??
        curView.players[0];
      const opp =
        curView.players.find((p) => p.seatNo !== me.seatNo) ??
        curView.players[1];

      // --- 1. TOP OPPONENT BAR (shifted right on desktop to leave the JAIPUR logo unobstructed!) ---
      const topBarH = isCompact ? 62 : 76;
      const topBarY = pad;
      const oppBarX = isCompact ? pad : Math.round(width * 0.34);
      const oppBarW = width - pad - oppBarX;
      drawRoundedRectPath(ctx, oppBarX, topBarY, oppBarW, topBarH, 14);
      ctx.fillStyle =
        curView.activeSeatNo === opp.seatNo
          ? "rgba(120, 53, 15, 0.72)"
          : "rgba(38, 14, 8, 0.68)";
      ctx.fill();
      ctx.strokeStyle =
        curView.activeSeatNo === opp.seatNo
          ? "#FACC15"
          : "rgba(254, 240, 138, 0.45)";
      ctx.lineWidth = curView.activeSeatNo === opp.seatNo ? 2 : 1.2;
      ctx.stroke();

      // Opponent name & Seals
      ctx.save();
      ctx.fillStyle = "#FEF3C7";
      ctx.font = `800 ${isCompact ? 12 : 13.5}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const oppLabel =
        curView.activeSeatNo === opp.seatNo
          ? `● ${opp.displayName} (Đang đi)`
          : opp.displayName;
      ctx.fillText(oppLabel, oppBarX + 14, topBarY + topBarH * 0.32);

      // Seals of Excellence for opponent
      const sealR = isCompact ? 9 : 10.5;
      for (let s = 0; s < curView.config.sealsToWin; s++) {
        drawJaipurSealOfExcellence(
          ctx,
          oppBarX + 22 + s * (sealR * 2.4),
          topBarY + topBarH * 0.72,
          sealR,
          s < opp.seals
        );
      }

      // Opponent stats: Goods points + Camels
      ctx.fillStyle = "#FDE68A";
      ctx.font = `800 ${isCompact ? 10.5 : 11.5}px ui-monospace, monospace`;
      ctx.fillText(
        `${opp.goodsPoints}₹  •  🐪 ${opp.camelCount}`,
        oppBarX + 22 + curView.config.sealsToWin * (sealR * 2.4) + 10,
        topBarY + topBarH * 0.72
      );

      // Opponent face-down hand fan (centered in right half of opponent bar)
      const oppCardW = isCompact ? 22 : 28;
      const oppCardH = oppCardW * 1.4;
      const oppCount = Math.min(7, opp.handCount);
      const fanStep = isCompact ? 14 : 18;
      const fanSpan = oppCount > 0 ? (oppCount - 1) * fanStep + oppCardW : 0;
      const fanStartX = oppBarX + oppBarW * 0.62 - fanSpan / 2;
      const fanY = topBarY + (topBarH - oppCardH) / 2;
      for (let i = 0; i < oppCount; i++) {
        drawJaipurCardBack(
          ctx,
          fanStartX + i * fanStep,
          fanY,
          oppCardW,
          oppCardH
        );
      }

      // Opponent bonus tokens on right side of top bar
      const oppBonusR = isCompact ? 11 : 13;
      const oppBonusStartX = width - pad - 18;
      opp.bonusTokens.slice(0, 6).forEach((bt, idx) => {
        drawJaipurBonusToken(
          ctx,
          bt.tier,
          oppBonusStartX - idx * (oppBonusR * 1.85),
          topBarY + topBarH / 2,
          oppBonusR,
          bt.value
        );
      });
      ctx.restore();

      // --- 2. MIDDLE BAZAAR AREA ---
      const footerH = isCompact ? 50 : 58;
      const midTop = topBarY + topBarH + (isCompact ? 10 : 14);
      const midBottom = height - pad - footerH - 8;
      const midH = Math.max(170, midBottom - midTop);

      // Column widths: Left Goods Piles | Center Market + Deck | Right Bonus + Camel Token
      const leftColW = isCompact ? Math.min(138, width * 0.34) : Math.min(220, width * 0.25);
      const rightColW = isCompact ? Math.min(76, width * 0.19) : Math.min(126, width * 0.15);
      const centerX = pad + leftColW + (isCompact ? 8 : 16);
      const centerW = Math.max(160, width - pad * 2 - leftColW - rightColW - (isCompact ? 16 : 32));

      // --- 2A. LEFT COLUMN: 6 GOODS TOKEN STACKS ---
      const rowGap = isCompact ? 4 : 6;
      const rowH = (midH - rowGap * 5) / 6;
      const discR = Math.min(rowH * 0.46, isCompact ? 15 : 21);

      JAIPUR_GOODS_ORDER.forEach((good, rowIdx) => {
        const ry = midTop + rowIdx * (rowH + rowGap);
        const pile = curView.goodsTokens[good];
        const meta = JAIPUR_GOOD_META[good];
        const isSelectedGood = selGood === good;
        const isHovered = hoveredKeyRef.current === `pile_${good}`;

        drawRoundedRectPath(ctx, pad, ry, leftColW, rowH, 10);
        ctx.fillStyle = isSelectedGood
          ? "rgba(250, 204, 21, 0.22)"
          : isHovered
            ? "rgba(255, 255, 255, 0.11)"
            : "rgba(15, 7, 8, 0.48)";
        ctx.fill();
        ctx.strokeStyle = isSelectedGood
          ? "#FACC15"
          : pile.length === 0
            ? "rgba(239, 68, 68, 0.55)"
            : "rgba(245, 198, 102, 0.2)";
        ctx.lineWidth = isSelectedGood ? 2 : 1;
        ctx.stroke();

        hits.push({
          kind: "goods_pile",
          good,
          x: pad,
          y: ry,
          w: leftColW,
          h: rowH,
        });

        // Label on left of row
        ctx.save();
        ctx.fillStyle = pile.length === 0 ? "#FCA5A5" : "#FEF3C7";
        ctx.font = `800 ${isCompact ? 9.5 : 11}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(meta.shortVi, pad + 8, ry + rowH * 0.36);

        ctx.fillStyle =
          pile.length === 0 ? "#F87171" : "rgba(253, 230, 138, 0.78)";
        ctx.font = `700 ${isCompact ? 8.5 : 9.5}px ui-monospace, monospace`;
        ctx.fillText(
          pile.length === 0 ? "HẾT" : `${pile.length} xu`,
          pad + 8,
          ry + rowH * 0.72
        );
        ctx.restore();

        // Draw fanned tokens (highest value on top/left!)
        if (pile.length > 0) {
          const maxShow = isCompact ? 5 : 7;
          const shown = pile.slice(0, maxShow);
          const tokAreaLeft = pad + (isCompact ? 52 : 76);
          const tokAreaRight = pad + leftColW - discR - 6;
          const step =
            shown.length > 1
              ? Math.min(
                  discR * 1.42,
                  Math.max(8, (tokAreaRight - tokAreaLeft) / (shown.length - 1))
                )
              : 0;
          // Draw back-to-front so index 0 (highest) is clearly on top!
          for (let k = shown.length - 1; k >= 0; k--) {
            drawJaipurGoodsToken(
              ctx,
              good,
              shown[k].value,
              tokAreaLeft + k * step,
              ry + rowH / 2,
              discR,
              k === 0 && (isSelectedGood || isHovered)
            );
          }
        }
      });

      // --- 2B. CENTER AREA: MARKET 5 CARDS + DECK ---
      const marketBoxH = Math.min(midH * 0.76, isCompact ? 185 : 230);
      const marketBoxY = midTop + (midH - marketBoxH) / 2;

      // Subtle gilded bazaar mat under the 5 market cards
      drawRoundedRectPath(ctx, centerX, marketBoxY, centerW, marketBoxH, 18);
      ctx.fillStyle = "rgba(18, 8, 9, 0.44)";
      ctx.fill();
      ctx.strokeStyle = "rgba(245, 198, 102, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Header inside market mat: Round + Deck + Empty Piles status
      ctx.save();
      ctx.fillStyle = "#FDE68A";
      ctx.font = `800 ${isCompact ? 10 : 12}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `CHỢ JAIPUR • VÁN ${curView.roundNumber}`,
        centerX + 14,
        marketBoxY + 18
      );

      const deckWarn = curView.deckCount <= 6;
      const pilesWarn = curView.emptyGoodsPilesCount >= 2;
      ctx.textAlign = "right";
      ctx.fillStyle = deckWarn || pilesWarn ? "#FCA5A5" : "#FEF3C7";
      ctx.font = `700 ${isCompact ? 9.5 : 11}px ui-monospace, monospace`;
      ctx.fillText(
        `Cọc rút: ${curView.deckCount}  •  Chồng cạn: ${curView.emptyGoodsPilesCount}/3`,
        centerX + centerW - 14,
        marketBoxY + 18
      );
      ctx.restore();

      // Compute card sizes for Deck + 5 Market cards + Discard Pile
      const innerPadX = isCompact ? 8 : 14;
      const gap = isCompact ? 5 : 8;
      const showDeckAndDiscard = !isCompact && centerW >= 460;
      const showDeckOnly = !showDeckAndDiscard && !isCompact && centerW >= 400;
      const slotsCount = showDeckAndDiscard ? 7 : showDeckOnly ? 6 : 5;
      const availW = centerW - innerPadX * 2 - gap * (slotsCount - 1);
      const availH = marketBoxH - 46;
      const cardW = Math.min(availW / slotsCount, availH / 1.42, 110);
      const cardH = cardW * 1.42;
      const rowTotalW = slotsCount * cardW + (slotsCount - 1) * gap;
      const rowStartX = centerX + (centerW - rowTotalW) / 2;
      const rowY = marketBoxY + 32 + (availH - cardH) / 2;

      let marketStartX = rowStartX;
      if (showDeckAndDiscard || showDeckOnly) {
        // Draw deck stack on the left of the 5 market cards
        const deckLayers = Math.min(3, Math.ceil(curView.deckCount / 14));
        for (let d = deckLayers; d >= 0; d--) {
          if (curView.deckCount === 0 && d > 0) continue;
          drawJaipurCardBack(ctx, rowStartX - d * 2, rowY - d * 2, cardW, cardH);
        }
        // Deck count pill
        ctx.save();
        drawRoundedRectPath(
          ctx,
          rowStartX + cardW * 0.22,
          rowY + cardH * 0.38,
          cardW * 0.56,
          cardH * 0.24,
          999
        );
        ctx.fillStyle =
          curView.deckCount <= 6 ? "rgba(185, 28, 28, 0.92)" : "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = "#FEF3C7";
        ctx.font = `900 ${Math.max(12, Math.round(cardW * 0.22))}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(curView.deckCount), rowStartX + cardW / 2, rowY + cardH * 0.5);
        ctx.restore();

        marketStartX = rowStartX + cardW + gap + 2;
      }

      // Draw the 5 Market Cards
      const selSet = new Set(selMarket);
      for (let i = 0; i < curView.market.length; i++) {
        const card = curView.market[i];
        const isSel = selSet.has(i);
        const isHov = curCanAct && hoveredKeyRef.current === `market_${i}`;
        const cx = marketStartX + i * (cardW + gap);
        const cy = rowY - (isSel ? 10 : isHov ? 5 : 0);

        drawJaipurCard(ctx, card.type, cx, cy, cardW, cardH, {
          selected: isSel,
          hovered: isHov,
          badgeText: isSel
            ? card.type === "camel"
              ? "THU ĐÀN"
              : "ĐÃ CHỌN"
            : undefined,
        });

        hits.push({
          kind: "market",
          index: i,
          x: cx,
          y: cy - 6,
          w: cardW,
          h: cardH + 12,
        });
      }

      // Draw Discard Pile (with official 3-stage discard-under stacked cards!) on the right of the 5 market cards
      if (showDeckAndDiscard) {
        const discardX = marketStartX + 5 * (cardW + gap) + 2;
        drawJaipurDiscardPile(
          ctx,
          curView.topDiscard?.type ?? null,
          curView.discardCount ?? 0,
          discardX,
          rowY,
          cardW,
          cardH
        );
      }

      // --- 2C. RIGHT COLUMN: BONUS TOKEN STACKS (3★/4★/5★) + CAMEL BONUS (+5) ---
      const rightX = width - pad - rightColW;
      drawRoundedRectPath(ctx, rightX, midTop, rightColW, midH, 14);
      ctx.fillStyle = "rgba(15, 7, 8, 0.48)";
      ctx.fill();
      ctx.strokeStyle = "rgba(245, 198, 102, 0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = "#FDE68A";
      ctx.font = `800 ${isCompact ? 9 : 10.5}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("THƯỞNG BỘ", rightX + rightColW / 2, midTop + 15);
      ctx.restore();

      const bonusTiers: JaipurBonusTier[] = [5, 4, 3];
      const bonusStepY = (midH - 36) / 4;
      const bRadius = Math.min(bonusStepY * 0.41, rightColW * 0.34, 24);

      bonusTiers.forEach((tier, idx) => {
        const by = midTop + 26 + bonusStepY * (idx + 0.5);
        const count = curView.bonusTokenCounts[tier];
        ctx.save();
        if (count === 0) ctx.globalAlpha = 0.28;
        drawJaipurBonusToken(
          ctx,
          tier,
          rightX + rightColW / 2,
          by,
          bRadius,
          null,
          count
        );
        ctx.restore();
      });

      // Camel Herd +5 Bonus Token at bottom of right column
      const camelTokenY = midTop + 26 + bonusStepY * 3.5;
      drawJaipurCamelBonusToken(
        ctx,
        rightX + rightColW / 2,
        camelTokenY,
        bRadius
      );

      // --- 3. BOTTOM SELF STATUS & LAST ACTION BAR ---
      const botY = height - pad - footerH;
      drawRoundedRectPath(ctx, pad, botY, width - pad * 2, footerH, 14);
      ctx.fillStyle =
        curView.activeSeatNo === me.seatNo
          ? "rgba(146, 64, 14, 0.56)"
          : "rgba(15, 7, 8, 0.56)";
      ctx.fill();
      ctx.strokeStyle =
        curView.activeSeatNo === me.seatNo
          ? "#FACC15"
          : "rgba(245, 198, 102, 0.25)";
      ctx.lineWidth = curView.activeSeatNo === me.seatNo ? 2 : 1;
      ctx.stroke();

      // Self name, Seals, Rupee points, Camel count
      ctx.save();
      ctx.fillStyle = "#FEF3C7";
      ctx.font = `800 ${isCompact ? 11.5 : 13.5}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const meTag =
        curView.activeSeatNo === me.seatNo
          ? `★ ${me.displayName} (Lượt của bạn)`
          : me.displayName;
      ctx.fillText(meTag, pad + 14, botY + footerH * 0.34);

      for (let s = 0; s < curView.config.sealsToWin; s++) {
        drawJaipurSealOfExcellence(
          ctx,
          pad + 22 + s * (sealR * 2.4),
          botY + footerH * 0.72,
          sealR,
          s < me.seals
        );
      }

      ctx.fillStyle = "#FDE68A";
      ctx.font = `800 ${isCompact ? 10.5 : 12}px ui-monospace, monospace`;
      ctx.fillText(
        `${me.knownPoints}₹  •  🐪 ${me.camelCount}  •  Tay ${me.handCount}/7`,
        pad + 22 + curView.config.sealsToWin * (sealR * 2.4) + 10,
        botY + footerH * 0.72
      );

      // Self secret bonus tokens (revealed to self!)
      const selfBonusStartX = width - pad - 18;
      me.bonusTokens.slice(0, 6).forEach((bt, idx) => {
        drawJaipurBonusToken(
          ctx,
          bt.tier,
          selfBonusStartX - idx * (oppBonusR * 1.85),
          botY + footerH / 2,
          oppBonusR,
          bt.value
        );
      });

      // Last action caption in center of bottom bar (desktop)
      if (!isCompact && curView.lastAction) {
        ctx.fillStyle = "rgba(254, 243, 199, 0.82)";
        ctx.font = "600 11.5px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        const msg =
          curView.lastAction.labelVi.length > 64
            ? curView.lastAction.labelVi.slice(0, 63) + "…"
            : curView.lastAction.labelVi;
        ctx.fillText(msg, width * 0.56, botY + footerH / 2);
      }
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
    hoveredKeyRef.current =
      hit.kind === "market" ? `market_${hit.index}` : `pile_${hit.good}`;
    if (canvasRef.current) {
      canvasRef.current.style.cursor = propsRef.current.canAct
        ? "pointer"
        : "default";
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
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full rounded-2xl overflow-hidden border border-amber-500/30 shadow-2xl bg-[#210A0D]"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          hoveredKeyRef.current = null;
        }}
        onClick={handleClick}
        className="absolute inset-0 block w-full h-full"
      />
    </div>
  );
}
