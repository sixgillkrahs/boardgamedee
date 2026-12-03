"use client";

import React, { useEffect, useRef } from "react";
import {
  SUSHI_CARD_META,
  type SushiCard,
  type SushiPlayerView,
} from "@/cartridges/sushi-go";
import {
  drawBambooSushiMat,
  drawPuddingFridge,
  drawSushiCard,
  drawSushiCardBack,
  drawSushiTableBackdrop,
  roundRectPath,
  sortTableauForDisplay,
} from "@/canvas/sushi-go-art";
import {
  sushiAudio,
  SushiFxEngine,
  type SushiAnchor,
} from "@/canvas/sushi-go-fx";

export interface SushiTourRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SushiTourAnchors {
  opponents: SushiTourRect | null;
  conveyor: SushiTourRect | null;
  myMat: SushiTourRect | null;
  handDock: SushiTourRect | null;
}

interface HitCard {
  card: SushiCard;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SushiGoCanvasProps {
  view: SushiPlayerView;
  selectedCardIds: string[];
  chopsticksMode: boolean;
  soundEnabled: boolean;
  onToggleCard: (cardId: string) => void;
  tourAnchorsRef?: React.MutableRefObject<SushiTourAnchors>;
}

export function SushiGoCanvas({
  view,
  selectedCardIds,
  chopsticksMode,
  soundEnabled,
  onToggleCard,
  tourAnchorsRef,
}: SushiGoCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<SushiFxEngine | null>(null);
  const hitCardsRef = useRef<HitCard[]>([]);
  const hoveredCardIdRef = useRef<string | null>(null);
  const seatAnchorsRef = useRef<Map<number, SushiAnchor>>(new Map());
  const lastAnimSeqRef = useRef<number>(0);

  const propsRef = useRef({
    view,
    selectedCardIds,
    chopsticksMode,
    onToggleCard,
  });
  useEffect(() => {
    propsRef.current = { view, selectedCardIds, chopsticksMode, onToggleCard };
  }, [view, selectedCardIds, chopsticksMode, onToggleCard]);

  useEffect(() => {
    sushiAudio.muted = !soundEnabled;
  }, [soundEnabled]);

  // Process server animation events cleanly (with sequence-regression resync for rematches)
  useEffect(() => {
    if (!fxRef.current) fxRef.current = new SushiFxEngine();
    const fx = fxRef.current;

    if (view.animSeq < lastAnimSeqRef.current) {
      lastAnimSeqRef.current = 0;
    }
    if (view.animSeq === lastAnimSeqRef.current) return;

    const fresh = view.recentAnims
      .filter((a) => a.seq > lastAnimSeqRef.current)
      .sort((a, b) => a.seq - b.seq);
    lastAnimSeqRef.current = view.animSeq;

    const nowMs = performance.now();
    const anchors = seatAnchorsRef.current;
    const canvas = canvasRef.current;
    const cw = canvas ? canvas.clientWidth : 900;
    const ch = canvas ? canvas.clientHeight : 650;
    const centerAnchor: SushiAnchor = { x: cw * 0.5, y: ch * 0.43 };

    for (const ev of fresh) {
      if (ev.kind === "REVEAL_TURN" && ev.reveals) {
        let anySpecial = false;
        for (const rev of ev.reveals) {
          const to = anchors.get(rev.seatNo) ?? centerAnchor;
          const from =
            rev.seatNo === view.viewerSeatNo
              ? { x: cw * 0.5, y: ch * 0.84 }
              : { x: to.x, y: to.y - 26 };
          if (rev.usedChopsticks || rev.wasabiTriggered) anySpecial = true;
          fx.spawnRevealBurst(
            from,
            to,
            rev.cards,
            rev.usedChopsticks,
            rev.wasabiTriggered,
            nowMs
          );
        }
        if (ev.passedHands) {
          const seatList = view.seats.map(
            (s) => anchors.get(s.seatNo) ?? centerAnchor
          );
          fx.spawnConveyorPass(seatList, nowMs);
        }
        sushiAudio.playReveal(anySpecial);
      } else if (ev.kind === "ROUND_SCORED" || ev.kind === "MATCH_OVER") {
        sushiAudio.playRoundComplete();
      }
    }
  }, [view.animSeq, view.recentAnims, view.seats, view.viewerSeatNo]);

  // Main 60fps canvas render loop (protected with try/catch/finally so RAF never stalls)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    if (!fxRef.current) fxRef.current = new SushiFxEngine();

    let rafId = 0;
    let alive = true;

    const renderFrame = (nowMs: number) => {
      try {
        const rect = container.getBoundingClientRect();
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(360, Math.floor(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
          canvas.style.width = `${w}px`;
          canvas.style.height = `${h}px`;
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.save();
        ctx.scale(dpr, dpr);

        const {
          view: v,
          selectedCardIds: selIds,
          chopsticksMode: chopMode,
        } = propsRef.current;

        const isMobile = w < 640;
        const padX = isMobile ? 8 : 16;

        // Vertical Layout Zones
        const oppTop = isMobile ? 6 : 10;
        const oppH = Math.max(92, Math.min(182, h * (isMobile ? 0.24 : 0.28)));
        const beltY = oppTop + oppH + (isMobile ? 20 : 28);
        const myMatTop = beltY + (isMobile ? 20 : 28);
        const useTwoRowMobileHand = isMobile && v.myHand.length >= 6;
        const handDockH = useTwoRowMobileHand
          ? Math.max(198, Math.min(238, h * 0.315))
          : Math.max(122, Math.min(188, h * (isMobile ? 0.25 : 0.295)));
        const myMatH = Math.max(88, h - handDockH - myMatTop - (isMobile ? 8 : 14));
        const handTop = h - handDockH;

        // Save Tour Anchors relative to viewport
        if (tourAnchorsRef) {
          tourAnchorsRef.current = {
            opponents: { x: rect.left + padX, y: rect.top + oppTop, w: w - padX * 2, h: oppH },
            conveyor: { x: rect.left + 8, y: rect.top + beltY - 22, w: w - 16, h: 44 },
            myMat: { x: rect.left + padX, y: rect.top + myMatTop, w: w - padX * 2, h: myMatH },
            handDock: { x: rect.left + padX, y: rect.top + handTop - 6, w: w - padX * 2, h: handDockH },
          };
        }

        // 1. Draw warm Japanese cedar tabletop + moving conveyor belt
        drawSushiTableBackdrop(ctx, w, h, nowMs, beltY);

        // Separate viewer vs opponents
        const mySeat =
          v.viewerSeatNo !== null
            ? v.seats.find((s) => s.seatNo === v.viewerSeatNo) ?? null
            : v.seats[0] ?? null;
        const opponents = v.seats.filter((s) => s.seatNo !== mySeat?.seatNo);

        // 2. Draw Opponents' Sushi Mats Row
        const oppCount = Math.max(1, opponents.length);
        const gap = isMobile ? 6 : 12;
        const oppW = (w - padX * 2 - gap * (oppCount - 1)) / oppCount;

        opponents.forEach((opp, idx) => {
          const ox = padX + idx * (oppW + gap);
          const oy = oppTop;

          seatAnchorsRef.current.set(opp.seatNo, {
            x: ox + oppW * 0.5,
            y: oy + oppH * 0.58,
          });

          // Woven 2D cel-shaded bamboo rolling mat (makisu)!
          ctx.save();
          const oppBorderColor = opp.hasPicked
            ? "rgba(52, 211, 153, 0.85)"
            : "rgba(251, 191, 36, 0.45)";
          drawBambooSushiMat(
            ctx,
            ox,
            oy,
            oppW,
            oppH,
            12,
            oppBorderColor,
            opp.hasPicked ? 2.2 : 1.5
          );

          // Header strip
          const hdrH = isMobile ? 26 : 30;
          ctx.fillStyle = "rgba(28, 12, 5, 0.84)";
          roundRectPath(ctx, ox + 2, oy + 2, oppW - 4, hdrH, 10);
          ctx.fill();

          // Name + Score
          ctx.fillStyle = "#fef3c7";
          ctx.font = `800 ${isMobile ? 10 : 12}px "Nunito", "Segoe UI", sans-serif`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          const nameMaxW = Math.max(44, oppW * 0.52);
          ctx.fillText(
            `${opp.isBot ? "🤖 " : ""}${opp.displayName}`,
            ox + 8,
            oy + 2 + hdrH * 0.5,
            nameMaxW
          );

          // Score pill on right
          ctx.textAlign = "right";
          ctx.fillStyle = "#fbbf24";
          ctx.font = `900 ${isMobile ? 10 : 12}px "Segoe UI", sans-serif`;
          ctx.fillText(`${opp.totalScore}đ`, ox + oppW - 8, oy + 2 + hdrH * 0.5);

          // Sub-metrics row: Maki + Wasabi + Status
          const subY = oy + hdrH + (isMobile ? 11 : 14);
          ctx.textAlign = "left";
          ctx.font = `800 ${isMobile ? 9 : 11}px "Segoe UI", sans-serif`;
          ctx.fillStyle = "#fecaca";
          ctx.fillText(`🍙${opp.makiCount}`, ox + 8, subY);
          if (opp.hasUnusedWasabi) {
            ctx.fillStyle = "#bef264";
            ctx.fillText("🔥×3", ox + (isMobile ? 38 : 48), subY);
          }

          // Pick status badge on right
          ctx.textAlign = "right";
          if (v.phase === "picking") {
            ctx.fillStyle = opp.hasPicked ? "#6ee7b7" : "#fde047";
            ctx.font = `900 ${isMobile ? 9 : 10}px "Segoe UI", sans-serif`;
            ctx.fillText(
              opp.hasPicked ? "✓ Đã chọn" : `⏳ ${opp.handCount} lá`,
              ox + oppW - 8,
              subY
            );
          }

          // Pudding Fridge docked on right edge of opponent mat (when mat is wide enough)
          const showOppFridge = oppW >= 150;
          const fridgeH = showOppFridge
            ? Math.max(44, Math.min(76, oppH - hdrH - 20))
            : 0;
          const fridgeW = showOppFridge ? Math.round(fridgeH * 0.78) : 0;
          const cardsZoneW = showOppFridge ? oppW - fridgeW - 18 : oppW - 14;

          if (showOppFridge) {
            const fxPos = ox + oppW - fridgeW - 8;
            const fyPos = oy + hdrH + Math.max(14, (oppH - hdrH - fridgeH) * 0.55);
            drawPuddingFridge(ctx, fxPos, fyPos, fridgeW, fridgeH, opp.puddingCount, false);
          }

          // Opponent's face-up played cards (non-pudding clutter stays minimal, puddings also stay visible!)
          const items = sortTableauForDisplay(opp.tableau).filter(
            (i) => i.type !== "pudding" || !showOppFridge
          );
          const cardAreaY = subY + (isMobile ? 9 : 12);
          const cardAreaH = Math.max(38, oy + oppH - cardAreaY - 6);
          const cwCard = Math.min(isMobile ? 42 : 58, cardAreaH * 0.72);
          const chCard = cwCard * 1.36;

          if (items.length === 0) {
            ctx.textAlign = "center";
            ctx.fillStyle = "rgba(254, 243, 199, 0.55)";
            ctx.font = `700 ${isMobile ? 9 : 11}px "Segoe UI", sans-serif`;
            ctx.fillText(
              opp.puddingCount > 0 ? "Đã cất Pudding vào tủ" : "Chưa ăn món nào",
              ox + cardsZoneW * 0.5 + 6,
              cardAreaY + cardAreaH * 0.48
            );
          } else {
            const availW = Math.max(cwCard, cardsZoneW - cwCard);
            const step =
              items.length > 1
                ? Math.min(cwCard * 0.78, availW / (items.length - 1))
                : 0;
            const totalW = cwCard + step * (items.length - 1);
            const startX = ox + 8 + Math.max(0, (cardsZoneW - totalW) * 0.5);
            const cardY = cardAreaY + Math.max(0, (cardAreaH - chCard) * 0.5);

            items.forEach((item, cIdx) => {
              drawSushiCard(
                ctx,
                item.type,
                startX + cIdx * step,
                cardY,
                cwCard,
                chCard,
                {
                  compact: true,
                  wasabiBoosted: item.wasabiBoosted,
                  wasabiConsumed: item.wasabiConsumed,
                }
              );
            });
          }

          ctx.restore();
        });

        // 3. Center Conveyor Ribbon Status Pill
        ctx.save();
        const remainingSec =
          v.phaseEndsAt > 0
            ? Math.max(0, Math.ceil((v.phaseEndsAt - Date.now()) / 1000))
            : 0;
        const pillText =
          v.phase === "picking"
            ? `VÁN ${v.roundNo}/3 • LƯỢT ${v.turnNo}/${v.initialHandSize} • CHUYỀN ↻${remainingSec > 0 ? ` • ⏱ ${remainingSec}s` : ""}`
            : v.phase === "round_summary"
              ? `✨ KẾT THÚC VÁN ${v.roundNo}/3 • BẢNG ĐIỂM`
              : "🏆 KẾT THÚC ĐẠI TIỆC SUSHI GO!";

        ctx.font = `900 ${isMobile ? 10 : 12}px "Nunito", "Segoe UI", sans-serif`;
        const textW = ctx.measureText(pillText).width;
        const pillW = Math.min(w - 24, textW + 28);
        const pillH = isMobile ? 24 : 28;
        const pillX = (w - pillW) / 2;
        const pillY = beltY - pillH / 2;

        roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
        ctx.fillStyle = "rgba(28, 12, 5, 0.92)";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#f59e0b";
        ctx.stroke();

        ctx.fillStyle = "#fef3c7";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pillText, w / 2, beltY + 0.5, pillW - 14);
        ctx.restore();

        // 4. Viewer's Own Sushi Mat (Bàn Ăn Của Bạn)
        if (mySeat) {
          seatAnchorsRef.current.set(mySeat.seatNo, {
            x: w * 0.5,
            y: myMatTop + myMatH * 0.56,
          });

          ctx.save();
          const mx = padX;
          const my = myMatTop;
          const mw = w - padX * 2;
          const mh = myMatH;

          const myBorderColor = chopMode
            ? "#38bdf8"
            : mySeat.hasUnusedWasabi
              ? "#a3e635"
              : "rgba(251, 191, 36, 0.65)";
          drawBambooSushiMat(ctx, mx, my, mw, mh, 14, myBorderColor, 2.2);

          // Viewer mat header bar
          const hdrH = isMobile ? 24 : 28;
          ctx.fillStyle = "rgba(24, 10, 4, 0.85)";
          roundRectPath(ctx, mx + 2, my + 2, mw - 4, hdrH, 12);
          ctx.fill();

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.font = `900 ${isMobile ? 11 : 13}px "Nunito", "Segoe UI", sans-serif`;
          ctx.fillStyle = "#fde68a";
          ctx.fillText(
            `🍱 Bàn của bạn (${mySeat.displayName})`,
            mx + 10,
            my + 2 + hdrH / 2,
            mw * 0.48
          );

          // Stats pills on right of viewer header
          ctx.textAlign = "right";
          ctx.font = `800 ${isMobile ? 10 : 12}px "Segoe UI", sans-serif`;
          const statsStr = [
            `★ ${mySeat.totalScore}đ`,
            `🍙 ${mySeat.makiCount}`,
            `🍮 ${mySeat.puddingCount}`,
            mySeat.hasUnusedWasabi ? "🔥 Wasabi ×3" : "",
            mySeat.hasChopsticks ? "🥢 Có Đũa" : "",
          ]
            .filter(Boolean)
            .join("  •  ");
          ctx.fillStyle = "#fef3c7";
          ctx.fillText(statsStr, mx + mw - 10, my + 2 + hdrH / 2, mw * 0.54);

          // Viewer's showcase Pudding Fridge on right side of their mat!
          const showMyFridge = mh >= 95;
          const myFridgeH = showMyFridge
            ? Math.max(54, Math.min(isMobile ? 74 : 112, mh - hdrH - 22))
            : 0;
          const myFridgeW = showMyFridge ? Math.round(myFridgeH * 0.78) : 0;
          const myFridgePad = showMyFridge ? myFridgeW + (isMobile ? 22 : 34) : 16;

          if (showMyFridge) {
            const fx = mx + mw - myFridgeW - (isMobile ? 10 : 16);
            const fy = my + hdrH + Math.max(6, (mh - hdrH - myFridgeH) * 0.42);
            drawPuddingFridge(
              ctx,
              fx,
              fy,
              myFridgeW,
              myFridgeH,
              mySeat.puddingCount,
              true
            );
          }

          // Played cards on viewer's mat
          const myItems = sortTableauForDisplay(mySeat.tableau).filter(
            (i) => i.type !== "pudding" || !showMyFridge
          );
          const pendingCount = v.myPendingPick?.cardIds.length ?? 0;
          const cardAreaY = my + hdrH + 6;
          const cardAreaH = Math.max(46, mh - hdrH - 12);
          const cwCard = Math.min(isMobile ? 54 : 74, cardAreaH * 0.72);
          const chCard = cwCard * 1.35;
          const totalVisual = myItems.length + pendingCount;
          const myCardsZoneW = mw - myFridgePad - 12;

          if (totalVisual === 0) {
            ctx.textAlign = "center";
            ctx.fillStyle = "rgba(254, 243, 199, 0.72)";
            ctx.font = `800 ${isMobile ? 11 : 13}px "Nunito", "Segoe UI", sans-serif`;
            ctx.fillText(
              mySeat.puddingCount > 0
                ? "Bánh Pudding đã cất giữ vào tủ lạnh! Chọn thêm món mới!"
                : "Chọn món Sushi bên dưới để đặt lên chiếu tre của bạn!",
              mx + myCardsZoneW / 2,
              cardAreaY + cardAreaH / 2,
              myCardsZoneW - 12
            );
          } else {
            const availW = Math.max(cwCard, myCardsZoneW - cwCard);
            const step =
              totalVisual > 1
                ? Math.min(cwCard + 8, availW / (totalVisual - 1))
                : 0;
            const totalW = cwCard + step * (totalVisual - 1);
            const startX = mx + 12 + Math.max(0, (myCardsZoneW - totalW) / 2);
            const cardY = cardAreaY + Math.max(0, (cardAreaH - chCard) / 2);

            myItems.forEach((item, idx) => {
              drawSushiCard(
                ctx,
                item.type,
                startX + idx * step,
                cardY,
                cwCard,
                chCard,
                {
                  compact: isMobile,
                  wasabiBoosted: item.wasabiBoosted,
                  wasabiConsumed: item.wasabiConsumed,
                }
              );
            });

            // Face-down crimson maple-leaf pending picks
            for (let p = 0; p < pendingCount; p++) {
              const px = startX + (myItems.length + p) * step;
              drawSushiCardBack(ctx, px, cardY, cwCard, chCard);
            }
          }
          ctx.restore();
        }

        // 5. Bottom Hand Fan Dock (Băng Chuyền Trên Tay)
        const hand = v.myHand;
        const hits: HitCard[] = [];

        ctx.save();
        // Subtle dark dock tray behind hand
        const dockGrad = ctx.createLinearGradient(0, handTop - 6, 0, h);
        dockGrad.addColorStop(0, "rgba(18, 8, 4, 0)");
        dockGrad.addColorStop(0.28, "rgba(18, 8, 4, 0.72)");
        dockGrad.addColorStop(1, "rgba(12, 5, 2, 0.94)");
        ctx.fillStyle = dockGrad;
        ctx.fillRect(0, handTop - 6, w, handDockH + 6);

        if (hand.length > 0 && v.phase === "picking") {
          const lockedIds = v.myPendingPick?.cardIds ?? [];
          const hasLocked = lockedIds.length > 0;

          if (useTwoRowMobileHand) {
            const topCount = Math.ceil(hand.length / 2);
            const rows = [hand.slice(0, topCount), hand.slice(topCount)];
            const maxCols = Math.max(rows[0].length, rows[1].length);
            const colGap = 5;
            const rowGap = 6;
            const availRowH = (handDockH - 18 - rowGap) / 2;
            const cardW = Math.min(
              68,
              Math.floor((w - padX * 2 - colGap * (maxCols - 1)) / maxCols),
              Math.floor(availRowH / 1.36)
            );
            const cardH = Math.round(cardW * 1.36);
            const totalGridH = cardH * 2 + rowGap;
            const gridTop = h - totalGridH - 8;

            rows.forEach((rowCards, rIdx) => {
              const rowW = rowCards.length * cardW + Math.max(0, rowCards.length - 1) * colGap;
              const startX = (w - rowW) / 2;
              const rowY = gridTop + rIdx * (cardH + rowGap);

              rowCards.forEach((card, cIdx) => {
                const selIndex = selIds.indexOf(card.id);
                const isLocked = lockedIds.includes(card.id);
                const isSelected = selIndex >= 0 || isLocked;
                const isHovered = hoveredCardIdRef.current === card.id;
                const lift = isSelected ? 7 : 0;

                const cx = startX + cIdx * (cardW + colGap);
                const cy = rowY - lift;

                drawSushiCard(ctx, card.type, cx, cy, cardW, cardH, {
                  selected: isSelected,
                  hovered: isHovered,
                  compact: true,
                  dimmed: hasLocked && !isLocked,
                  selectionBadge:
                    selIndex >= 0
                      ? chopMode
                        ? `#${selIndex + 1}`
                        : "✓"
                      : isLocked
                        ? "🔒"
                        : undefined,
                });

                hits.push({ card, x: cx, y: cy, w: cardW, h: cardH });
              });
            });
          } else {
            const maxCardW = isMobile ? 76 : 104;
            const cardW = Math.min(
              maxCardW,
              Math.max(isMobile ? 54 : 74, (handDockH - 28) * 0.72)
            );
            const cardH = cardW * 1.38;
            const availW = w - padX * 2 - cardW;
            const step =
              hand.length > 1
                ? Math.min(cardW + (isMobile ? 4 : 10), availW / (hand.length - 1))
                : 0;
            const totalW = cardW + step * (hand.length - 1);
            const startX = (w - totalW) / 2;
            const baseY = h - cardH - (isMobile ? 10 : 16);

            hand.forEach((card, idx) => {
              const selIndex = selIds.indexOf(card.id);
              const isLocked = lockedIds.includes(card.id);
              const isSelected = selIndex >= 0 || isLocked;
              const isHovered = hoveredCardIdRef.current === card.id;
              const lift = isSelected ? (isMobile ? 16 : 22) : isHovered ? 12 : 0;

              const cx = startX + idx * step;
              const cy = baseY - lift;

              drawSushiCard(ctx, card.type, cx, cy, cardW, cardH, {
                selected: isSelected,
                hovered: isHovered,
                compact: isMobile && hand.length >= 6,
                dimmed: hasLocked && !isLocked,
                selectionBadge:
                  selIndex >= 0
                    ? chopMode
                      ? `#${selIndex + 1}`
                      : "✓"
                    : isLocked
                      ? "🔒"
                      : undefined,
              });

              hits.push({ card, x: cx, y: cy, w: cardW, h: cardH });
            });
          }

          // Show live info tooltip for hovered or last-selected card right above the hand!
          const focusCardId =
            hoveredCardIdRef.current ??
            (selIds.length > 0 ? selIds[selIds.length - 1] : null);
          const focusCard = focusCardId
            ? hand.find((c) => c.id === focusCardId)
            : null;
          if (focusCard) {
            const meta = SUSHI_CARD_META[focusCard.type];
            const tipText = `${meta.nameVi} (${meta.jpLabel}): ${meta.ruleVi}`;
            ctx.font = `700 ${isMobile ? 10 : 12}px "Nunito", "Segoe UI", sans-serif`;
            const tw = Math.min(w - 24, ctx.measureText(tipText).width + 26);
            const th = isMobile ? 22 : 26;
            const tx = (w - tw) / 2;
            const ty = Math.max(myMatTop + myMatH - 8, handTop - 16);

            roundRectPath(ctx, tx, ty, tw, th, 10);
            ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = meta.accentHex;
            ctx.stroke();

            ctx.fillStyle = "#f8fafc";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(tipText, w / 2, ty + th / 2 + 0.5, tw - 14);
          }
        }
        ctx.restore();

        hitCardsRef.current = hits;

        // 6. Render FX particles, flying reveal cards & banners on top
        fxRef.current?.render(ctx, nowMs);

        ctx.restore();
      } catch (err) {
        console.error("[SushiGoCanvas] renderFrame error:", err);
      } finally {
        if (alive) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      alive = false;
      window.cancelAnimationFrame(rafId);
    };
  }, [tourAnchorsRef]);

  const findHitCard = (clientX: number, clientY: number): HitCard | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const list = hitCardsRef.current;
    // Iterate top-most (right-most) card first!
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
        return c;
      }
    }
    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = findHitCard(e.clientX, e.clientY);
    hoveredCardIdRef.current = hit ? hit.card.id : null;
    if (canvasRef.current) {
      canvasRef.current.style.cursor = hit ? "pointer" : "default";
    }
  };

  const handlePointerLeave = () => {
    hoveredCardIdRef.current = null;
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findHitCard(e.clientX, e.clientY);
    if (!hit) return;
    sushiAudio.playPick();
    onToggleCard(hit.card.id);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none touch-manipulation"
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        className="block w-full h-full"
      />
    </div>
  );
}
