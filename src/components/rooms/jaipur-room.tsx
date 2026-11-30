"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  JAIPUR_GOOD_META,
  JAIPUR_GOODS_ORDER,
  JAIPUR_HAND_LIMIT,
  previewSellReward,
  validateJaipurExchange,
  type JaipurCommand,
  type JaipurConfig,
  type JaipurGoodType,
  type JaipurPlayerView,
} from "@/cartridges/jaipur";
import { JaipurCanvas } from "@/components/jaipur-canvas";
import {
  JAIPUR_BONUS_VALUE_CELL,
  JAIPUR_CUSTOM_ART,
} from "@/canvas/jaipur-art";
import {
  SharedLobbySidebar,
  SidebarDrawerButtons,
} from "./shared-lobby-sidebar";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

export function JaipurRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  sendRoomAction,
  setErrorMsg,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const view: JaipurPlayerView | null = snapshot?.playerView
    ? (snapshot.playerView as JaipurPlayerView)
    : null;
  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;

  const [selectedMarketIndices, setSelectedMarketIndices] = useState<number[]>(
    []
  );
  const [selectedHandIndices, setSelectedHandIndices] = useState<number[]>([]);
  const [giveCamels, setGiveCamels] = useState(0);
  const [sellGood, setSellGood] = useState<JaipurGoodType | null>(null);
  const [sellCount, setSellCount] = useState(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!snapshot?.phaseDeadlineMs) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [snapshot?.phaseDeadlineMs]);

  const remainingSec = useMemo(() => {
    if (!snapshot?.phaseDeadlineMs) return null;
    return Math.max(0, Math.ceil((snapshot.phaseDeadlineMs - nowMs) / 1000));
  }, [snapshot?.phaseDeadlineMs, nowMs]);

  // Reset selections whenever round/turn/phase changes
  useEffect(() => {
    setSelectedMarketIndices([]);
    setSelectedHandIndices([]);
    setGiveCamels(0);
    setSellGood(null);
    setSellCount(0);
  }, [view?.roundNumber, view?.turnNumber, view?.phase]);

  const me = useMemo(() => {
    if (!view || viewerSeatNo === null) return null;
    return view.players.find((p) => p.seatNo === viewerSeatNo) ?? null;
  }, [view, viewerSeatNo]);

  const opp = useMemo(() => {
    if (!view || !me) return null;
    return view.players.find((p) => p.seatNo !== me.seatNo) ?? null;
  }, [view, me]);

  const isMyTurn =
    !isLobby &&
    !!view &&
    view.phase === "playing" &&
    viewerSeatNo !== null &&
    view.activeSeatNo === viewerSeatNo;

  const dispatchCommand = async (command: JaipurCommand) => {
    setErrorMsg(null);
    await sendRoomAction({ type: "MATCH_COMMAND", command });
  };

  // Determine current interaction mode
  const selectedMarketCards = useMemo(() => {
    if (!view) return [];
    return selectedMarketIndices
      .map((i) => ({ index: i, card: view.market[i] }))
      .filter((x) => Boolean(x.card));
  }, [view, selectedMarketIndices]);

  const isCamelsSelected =
    selectedMarketCards.length > 0 &&
    selectedMarketCards.every((x) => x.card.type === "camel");

  const isExchangeMode =
    !isCamelsSelected && selectedMarketCards.length >= 2;

  const isSingleTakeMode =
    !isCamelsSelected && selectedMarketCards.length === 1;

  const myHand = me?.hand ?? [];

  const handCountsByGood = useMemo(() => {
    const counts: Record<JaipurGoodType, number> = {
      diamond: 0,
      gold: 0,
      silver: 0,
      cloth: 0,
      spice: 0,
      leather: 0,
    };
    for (const c of myHand) {
      if (c.type !== "camel") counts[c.type]++;
    }
    return counts;
  }, [myHand]);

  const camelsInMarketCount = useMemo(() => {
    if (!view) return 0;
    return view.market.filter((c) => c.type === "camel").length;
  }, [view]);

  // Live Exchange validation
  const exchangeCheck = useMemo(() => {
    if (!isExchangeMode || !view || !me) return null;
    return validateJaipurExchange({
      market: view.market,
      hand: myHand,
      camelCount: me.camelCount,
      marketIndices: selectedMarketIndices,
      handIndices: selectedHandIndices,
      giveCamels,
    });
  }, [
    isExchangeMode,
    view,
    me,
    myHand,
    selectedMarketIndices,
    selectedHandIndices,
    giveCamels,
  ]);

  // Live Sell preview
  const sellPreview = useMemo(() => {
    if (!sellGood || !view || sellCount <= 0) return null;
    return previewSellReward(
      view.goodsTokens,
      view.bonusTokenCounts,
      sellGood,
      sellCount
    );
  }, [sellGood, view, sellCount]);

  const handleClickMarketCard = (marketIndex: number) => {
    if (!isMyTurn || !view || busy) return;
    const clicked = view.market[marketIndex];
    if (!clicked) return;

    // Clear sell selection when interacting with market
    setSellGood(null);
    setSellCount(0);

    if (clicked.type === "camel") {
      // Toggle selecting ALL camels in market
      const allCamelIndices = view.market
        .map((c, idx) => (c.type === "camel" ? idx : -1))
        .filter((idx) => idx >= 0);
      if (isCamelsSelected) {
        setSelectedMarketIndices([]);
      } else {
        setSelectedMarketIndices(allCamelIndices);
        setSelectedHandIndices([]);
        setGiveCamels(0);
      }
      return;
    }

    // Clicked a non-camel good on Market
    setSelectedHandIndices([]);
    setGiveCamels(0);
    setSelectedMarketIndices((prev) => {
      // If previously camels were selected, start fresh with this good
      const cleaned = prev.filter((i) => view.market[i]?.type !== "camel");
      if (cleaned.includes(marketIndex)) {
        return cleaned.filter((i) => i !== marketIndex);
      }
      return [...cleaned, marketIndex];
    });
  };

  const handleClickGoodsPile = (good: JaipurGoodType) => {
    if (!isMyTurn || busy) return;
    const owned = handCountsByGood[good];
    if (owned < JAIPUR_GOOD_META[good].minSell) {
      setErrorMsg(
        `Bạn có ${owned} lá ${JAIPUR_GOOD_META[good].nameVi} (cần tối thiểu ${JAIPUR_GOOD_META[good].minSell} lá để bán).`
      );
      return;
    }
    setSelectedMarketIndices([]);
    setSelectedHandIndices([]);
    setGiveCamels(0);
    setSellGood(good);
    setSellCount(owned);
  };

  const handleClickHandCard = (handIndex: number) => {
    if (!isMyTurn || busy || !myHand[handIndex]) return;
    const card = myHand[handIndex];
    if (card.type === "camel") return;

    if (isExchangeMode) {
      const takenTypes = new Set(
        selectedMarketCards.map((x) => x.card.type as JaipurGoodType)
      );
      if (takenTypes.has(card.type)) {
        setErrorMsg(
          `Không thể trả lại ${JAIPUR_GOOD_META[card.type].nameVi} khi đang lấy chính loại đó từ Chợ.`
        );
        return;
      }
      setErrorMsg(null);
      setSelectedHandIndices((prev) => {
        if (prev.includes(handIndex)) {
          return prev.filter((i) => i !== handIndex);
        }
        // Cap total given to market count by trimming camels first if needed
        const maxHandGive = selectedMarketIndices.length;
        if (prev.length >= maxHandGive) return prev;
        if (prev.length + 1 + giveCamels > maxHandGive) {
          setGiveCamels(Math.max(0, maxHandGive - (prev.length + 1)));
        }
        return [...prev, handIndex];
      });
      return;
    }

    // Not in Exchange Mode -> Quick-select this good type to SELL!
    setSelectedMarketIndices([]);
    setSelectedHandIndices([]);
    setGiveCamels(0);
    if (sellGood === card.type) {
      setSellGood(null);
      setSellCount(0);
    } else {
      setSellGood(card.type);
      setSellCount(handCountsByGood[card.type]);
    }
  };

  const handleClickMyCamels = () => {
    if (!isMyTurn || busy || !me || me.camelCount <= 0 || !isExchangeMode) {
      return;
    }
    const maxCamelsToGive = Math.min(
      me.camelCount,
      Math.max(0, selectedMarketIndices.length - selectedHandIndices.length)
    );
    if (maxCamelsToGive <= 0) {
      setGiveCamels(0);
      return;
    }
    setGiveCamels((prev) => (prev >= maxCamelsToGive ? 0 : prev + 1));
  };

  const clearSelection = () => {
    setSelectedMarketIndices([]);
    setSelectedHandIndices([]);
    setGiveCamels(0);
    setSellGood(null);
    setSellCount(0);
    setErrorMsg(null);
  };

  const totalGivenCount = selectedHandIndices.length + giveCamels;

  return (
    <main className="relative flex-1 min-h-0 flex flex-col w-full gap-2 p-2 sm:p-2.5 overflow-hidden">
      {/* FULL-WIDTH 2D JAIPUR BAZAAR CANVAS */}
      <div className="relative flex-1 min-h-0 w-full">
        <JaipurCanvas
          mode={isLobby || !view ? "lobby" : "match"}
          view={view}
          viewerSeatNo={viewerSeatNo}
          soundEnabled={soundEnabled}
          selectedMarketIndices={selectedMarketIndices}
          selectedHandIndices={selectedHandIndices}
          giveCamels={giveCamels}
          selectedSellGood={sellGood}
          isExchangeMode={isExchangeMode}
          canAct={isMyTurn && !busy}
          onClickMarketCard={handleClickMarketCard}
          onClickGoodsPile={handleClickGoodsPile}
          onClickHandCard={handleClickHandCard}
          onClickMyCamels={handleClickMyCamels}
        />

        {/* CENTERED FLOATING LOBBY CARD OVER CANVAS (NO RIGHT SIDEBAR!) */}
        {isLobby && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-3 overflow-y-auto">
            <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/55 bg-slate-950/92 p-4 sm:p-5 shadow-2xl space-y-3">
              <SharedLobbySidebar
                snapshot={snapshot}
                busy={busy}
                title="Chợ Hoàng Gia Jaipur (1v1)"
                defaultRequirementHint="Cần đúng 2 thương nhân (có thể thêm 1 Bot AI) để mở phiên chợ Jaipur."
                sendRoomAction={sendRoomAction}
              />
              <div className="rounded-xl border border-amber-500/20 bg-amber-950/25 p-2.5 text-[11px] text-amber-100/85 space-y-1 leading-relaxed">
                <p className="font-bold text-amber-300">Mẹo Nhanh Jaipur</p>
                <p>• <strong>Kim Cương / Vàng / Bạc</strong> phải bán tối thiểu <strong>2 lá</strong>.</p>
                <p>• Bán bộ <strong>3 / 4 / 5+ lá</strong> nhận ngay <strong>Token Thưởng bí mật</strong>.</p>
                <p>• Giữ nhiều <strong>Lạc Đà</strong> hơn cuối ván nhận <strong>+5 Rupee</strong>.</p>
              </div>
              <SidebarDrawerButtons
                messagesCount={snapshot?.messages.length ?? 0}
                onOpenDrawer={onOpenDrawer}
              />
            </div>
          </div>
        )}

          {/* ROUND-OVER / MATCH-OVER SUMMARY OVERLAY */}
          {!isLobby &&
            view &&
            (view.phase === "round_over" || view.phase === "match_over") &&
            view.lastRoundSummary && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/72 backdrop-blur-sm p-3 sm:p-6">
                <div className="w-full max-w-lg rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#3A1214] to-[#1D090B] p-4 sm:p-5 text-amber-50 shadow-2xl space-y-3.5">
                  <div className="text-center space-y-1">
                    <span className="inline-block rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-amber-200">
                      {view.phase === "match_over"
                        ? "Chung Cuộc Jaipur"
                        : `Tổng Kết Ván ${view.lastRoundSummary.roundNumber}`}
                    </span>
                    <h3 className="text-lg sm:text-xl font-black text-amber-100">
                      {view.players.find(
                        (p) => p.seatNo === view.lastRoundSummary!.winnerSeatNo
                      )?.displayName ?? "Người thắng"}{" "}
                      {view.phase === "match_over"
                        ? "trở thành Thương Nhân của Maharaja!"
                        : "giành 1 Ấn Tín Hoàng Gia!"}
                    </h3>
                    <p className="text-xs text-amber-200/80">
                      {view.lastRoundSummary.endReason === "three_piles_empty"
                        ? "Ván kết thúc vì 3 chồng token hàng hóa đã cạn."
                        : "Ván kết thúc vì cọc bài rút đã hết không đủ bù 5 lá Chợ."}
                      {view.lastRoundSummary.tiebreakerUsed === "bonus_tokens" &&
                        " • Phân định hòa bằng số Token Thưởng!"}
                      {view.lastRoundSummary.tiebreakerUsed === "goods_tokens" &&
                        " • Phân định hòa bằng số Token Hàng Hóa!"}
                    </p>
                  </div>

                  {/* Per-player breakdown */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {view.lastRoundSummary.players.map((bp) => {
                      const isWin =
                        bp.seatNo === view.lastRoundSummary!.winnerSeatNo;
                      const pState = view.players.find(
                        (p) => p.seatNo === bp.seatNo
                      );
                      return (
                        <div
                          key={bp.seatNo}
                          className={`rounded-xl border p-3 space-y-1.5 ${
                            isWin
                              ? "border-amber-400 bg-amber-500/15"
                              : "border-amber-200/20 bg-black/30"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black truncate">
                              {isWin ? "[Thắng] " : ""}
                              {bp.displayName}
                            </span>
                            <span className="text-base font-black text-amber-300">
                              {bp.totalPoints}₹
                            </span>
                          </div>
                          <div className="text-[11px] text-amber-100/85 space-y-0.5 font-mono">
                            <div className="flex justify-between">
                              <span>Hàng hóa ({bp.goodsTokenCount} xu)</span>
                              <span>+{bp.goodsPoints}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Thưởng bộ ({bp.bonusTokenCount})</span>
                              <span>+{bp.bonusPoints}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Đàn Lạc Đà ({bp.camelCount})</span>
                              <span
                                className={
                                  bp.camelBonus > 0
                                    ? "text-amber-300 font-bold"
                                    : "text-amber-100/50"
                                }
                              >
                                {bp.camelBonus > 0 ? `+${bp.camelBonus}` : "0"}
                              </span>
                            </div>
                          </div>
                          {bp.bonusTokensRevealed.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {bp.bonusTokensRevealed.map((bt) => {
                                const cell = JAIPUR_BONUS_VALUE_CELL[bt.value];
                                const sheetUrl =
                                  JAIPUR_CUSTOM_ART.bonusValuesSheetUrl;
                                return sheetUrl && cell ? (
                                  <span
                                    key={bt.id}
                                    title={`Token Thưởng ${bt.tier} lá: +${bt.value} Rupee`}
                                    className="inline-block w-7 h-7 rounded-full shadow-md"
                                    style={{
                                      backgroundImage: `url(${sheetUrl})`,
                                      backgroundSize: "300% 300%",
                                      backgroundPosition: `${(cell.col / 2) * 100}% ${(cell.row / 2) * 100}%`,
                                    }}
                                  />
                                ) : (
                                  <span
                                    key={bt.id}
                                    className="rounded-md bg-amber-400/25 border border-amber-300/40 px-1.5 py-0.5 text-[10px] font-black text-amber-100"
                                  >
                                    {bt.tier}★: +{bt.value}₹
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          <div className="pt-1 border-t border-amber-200/15 text-[11px] font-bold text-amber-200">
                            Ấn Tín: {pState?.seals ?? 0} /{" "}
                            {view.config.sealsToWin}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {view.phase === "round_over" && viewerSeatNo !== null && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void dispatchCommand({ type: "START_NEXT_ROUND" })
                      }
                      className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 py-2.5 text-sm font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-50"
                    >
                      Bắt Đầu Ván {view.roundNumber + 1} (Người thua đi trước)
                    </button>
                  )}

                  {view.phase === "match_over" && snapshot?.isHost && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({ type: "START_MATCH" })
                        }
                        className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 py-2.5 text-sm font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-50"
                      >
                        Chơi Trận Mới
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({ type: "REMATCH" })
                        }
                        className="rounded-xl border border-amber-300/45 bg-slate-900/80 hover:bg-slate-800 py-2.5 text-sm font-black text-amber-100 shadow cursor-pointer transition disabled:opacity-50"
                      >
                        Về Phòng Chờ
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
      </div>

      {/* SLIM SINGLE-ROW BOTTOM STATUS & CONTEXTUAL ACTION BAR (MAXIMIZES GOLDEN TABLETOP!) */}
      {!isLobby && view && (
        <div className="shrink-0 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-[#260D10] via-[#341216] to-[#260D10] px-3 py-2 shadow-2xl">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {/* Left: Turn, Timer, Self Score, Seals & Revealed Bonus Tokens */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-black border ${
                  isMyTurn
                    ? "bg-amber-400/20 border-amber-300/70 text-amber-200"
                    : "bg-slate-900/80 border-slate-700 text-slate-300"
                }`}
              >
                {view.phase === "match_over"
                  ? "Kết thúc"
                  : view.phase === "round_over"
                    ? `Tổng kết Ván ${view.roundNumber}`
                    : isMyTurn
                      ? `Lượt bạn • V${view.roundNumber} L${view.turnNumber}`
                      : `Chờ ${
                          view.players.find(
                            (p) => p.seatNo === view.activeSeatNo
                          )?.displayName ?? "đối thủ"
                        }`}
              </span>
              {remainingSec !== null && view.phase === "playing" && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-mono font-black border ${
                    remainingSec <= 10
                      ? "bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse"
                      : "bg-sky-500/15 border-sky-400/40 text-sky-200"
                  }`}
                >
                  {remainingSec}s
                </span>
              )}
              {me && (
                <>
                  <span className="rounded-full bg-amber-500/20 border border-amber-400/45 px-2.5 py-0.5 text-[11px] font-mono font-black text-amber-200">
                    {me.knownPoints}₹ • Ấn Tín {me.seals}/{view.config.sealsToWin}
                  </span>
                  <span className="hidden md:inline rounded-full bg-black/40 border border-amber-400/25 px-2 py-0.5 text-[11px] font-bold text-amber-100/90">
                    Tay {myHand.length}/{JAIPUR_HAND_LIMIT} • Cạn {view.emptyGoodsPilesCount}/3
                  </span>
                  {me.bonusTokens.length > 0 && (
                    <div className="hidden sm:flex items-center gap-1">
                      {me.bonusTokens.slice(0, 5).map((bt) => {
                        const cell =
                          bt.value !== null
                            ? JAIPUR_BONUS_VALUE_CELL[bt.value]
                            : null;
                        const sheetUrl = JAIPUR_CUSTOM_ART.bonusValuesSheetUrl;
                        return sheetUrl && cell ? (
                          <span
                            key={bt.id}
                            title={`Token Thưởng ${bt.tier} lá: +${bt.value} Rupee`}
                            className="inline-block w-6 h-6 rounded-full shadow"
                            style={{
                              backgroundImage: `url(${sheetUrl})`,
                              backgroundSize: "300% 300%",
                              backgroundPosition: `${(cell.col / 2) * 100}% ${(cell.row / 2) * 100}%`,
                            }}
                          />
                        ) : (
                          <span
                            key={bt.id}
                            className="rounded-full bg-amber-400/20 border border-amber-300/40 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
                          >
                            +{bt.value ?? "?"}₹
                          </span>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Center/Right: Contextual Action Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
              {/* 1. TAKE ALL CAMELS */}
              {isCamelsSelected && (
                <button
                  type="button"
                  disabled={!isMyTurn || busy}
                  onClick={() =>
                    void dispatchCommand({ type: "TAKE_ALL_CAMELS" })
                  }
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-40"
                >
                  Thu Toàn Bộ {camelsInMarketCount} Lạc Đà
                </button>
              )}

              {/* 2. TAKE SINGLE GOOD */}
              {isSingleTakeMode && (
                me && me.handCount >= JAIPUR_HAND_LIMIT ? (
                  <span className="text-[11px] font-bold text-rose-300">
                    Tay đầy 7/7 — chọn thêm lá trên Chợ để Đổi, hoặc Bán hàng
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!isMyTurn || busy}
                    onClick={() =>
                      void dispatchCommand({
                        type: "TAKE_SINGLE_GOOD",
                        marketIndex: selectedMarketIndices[0],
                      })
                    }
                    className="rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-40"
                  >
                    Lấy 1{" "}
                    {
                      JAIPUR_GOOD_META[
                        selectedMarketCards[0].card.type as JaipurGoodType
                      ].nameVi
                    }
                  </button>
                )
              )}

              {/* 3. EXCHANGE CARDS */}
              {isExchangeMode && me && (
                <>
                  <span className="text-[11px] font-bold text-amber-100">
                    Trả {totalGivenCount}/{selectedMarketIndices.length}
                  </span>
                  {me.camelCount > 0 && (
                    <div className="inline-flex items-center gap-1 rounded-lg bg-black/50 border border-amber-400/35 px-2 py-1">
                      <span className="text-[11px] font-bold text-amber-200">
                        Lạc Đà
                      </span>
                      <button
                        type="button"
                        disabled={giveCamels <= 0}
                        onClick={() => setGiveCamels((c) => Math.max(0, c - 1))}
                        className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-black text-white cursor-pointer disabled:opacity-35"
                      >
                        −
                      </button>
                      <span className="w-4 text-center text-xs font-mono font-black text-amber-300">
                        {giveCamels}
                      </span>
                      <button
                        type="button"
                        disabled={
                          giveCamels >= me.camelCount ||
                          totalGivenCount >= selectedMarketIndices.length
                        }
                        onClick={() =>
                          setGiveCamels((c) =>
                            Math.min(
                              me.camelCount,
                              selectedMarketIndices.length -
                                selectedHandIndices.length,
                              c + 1
                            )
                          )
                        }
                        className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-black text-white cursor-pointer disabled:opacity-35"
                      >
                        +
                      </button>
                    </div>
                  )}
                  {exchangeCheck && !exchangeCheck.valid && (
                    <span className="text-[11px] text-amber-300 max-w-[260px] truncate">
                      {exchangeCheck.error}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!isMyTurn || busy || !exchangeCheck?.valid}
                    onClick={() =>
                      void dispatchCommand({
                        type: "EXCHANGE_CARDS",
                        marketIndices: selectedMarketIndices,
                        handIndices: selectedHandIndices,
                        giveCamels,
                      })
                    }
                    className="rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-40"
                  >
                    Đổi ({selectedMarketIndices.length} lấy{" "}
                    {selectedMarketIndices.length})
                  </button>
                </>
              )}

              {/* 4. SELL GOODS */}
              {sellGood && (
                <>
                  <div className="inline-flex items-center gap-1 flex-wrap">
                    {Array.from(
                      { length: handCountsByGood[sellGood] },
                      (_, i) => i + 1
                    )
                      .filter((n) => n >= JAIPUR_GOOD_META[sellGood].minSell)
                      .map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setSellCount(n)}
                          className={`rounded-lg px-2 py-1 text-[11px] font-black border cursor-pointer transition ${
                            sellCount === n
                              ? "bg-amber-400 text-slate-950 border-amber-200"
                              : "bg-black/45 text-amber-100 border-amber-400/30 hover:border-amber-300"
                          }`}
                        >
                          {n} lá{n >= 3 ? ` (${n >= 5 ? "5★" : `${n}★`})` : ""}
                        </button>
                      ))}
                  </div>
                  {sellPreview && sellPreview.valid ? (
                    <span className="text-[11px] font-black text-emerald-300">
                      +{sellPreview.goodsPoints}₹
                      {sellPreview.bonusTier && sellPreview.bonusAvailable
                        ? ` + Thưởng ${sellPreview.bonusTier}★`
                        : ""}
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-rose-300">
                      Cần tối thiểu {JAIPUR_GOOD_META[sellGood].minSell} lá
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!isMyTurn || busy || !sellPreview?.valid}
                    onClick={() =>
                      void dispatchCommand({
                        type: "SELL_GOODS",
                        good: sellGood,
                        count: sellCount,
                      })
                    }
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-40"
                  >
                    Bán {sellCount} {JAIPUR_GOOD_META[sellGood].shortVi}
                  </button>
                </>
              )}

              {/* IDLE QUICK CAMEL BUTTON OR HINT */}
              {!isCamelsSelected &&
                !isSingleTakeMode &&
                !isExchangeMode &&
                !sellGood && (
                  <>
                    {isMyTurn && camelsInMarketCount > 0 ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void dispatchCommand({ type: "TAKE_ALL_CAMELS" })
                        }
                        className="rounded-xl border border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/30 px-3 py-1.5 text-xs font-black text-amber-200 cursor-pointer transition"
                      >
                        Thu {camelsInMarketCount} Lạc Đà
                      </button>
                    ) : (
                      <span className="hidden sm:inline text-[11px] text-amber-100/70">
                        Bấm Chợ để Lấy / Đổi • Bấm Tay bài hoặc Xu bên trái để Bán
                      </span>
                    )}
                  </>
                )}

              {(selectedMarketIndices.length > 0 || sellGood !== null) && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="rounded-lg border border-amber-400/35 bg-black/40 hover:bg-black/60 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 cursor-pointer"
                >
                  Hủy
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenDrawer()}
                className="rounded-lg border border-amber-500/35 bg-slate-950/80 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                title="Mở Kênh Chat"
              >
                <span>Chat</span>
                <span className="font-mono text-[10px]">
                  ({snapshot?.messages.length ?? 0})
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export function JaipurConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {
    sealsToWin: 2,
    turnTimerSeconds: 0,
    botDifficulty: "hard",
  }) as JaipurConfig;

  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const updateCfg = (patch: Partial<JaipurConfig>) => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...patch },
    });
  };

  return (
    <div className="space-y-4 text-xs text-slate-200">
      <div className="space-y-2">
        <label className="block font-bold text-amber-300 uppercase tracking-wider text-[11px]">
          Thể Thức Thi Đấu (Số Ấn Tín Để Thắng)
        </label>
        <div className="grid grid-cols-2 gap-2">
          {([2, 1] as const).map((seals) => (
            <button
              key={seals}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => updateCfg({ sealsToWin: seals })}
              className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer disabled:opacity-60 ${
                cfg.sealsToWin === seals
                  ? "border-amber-400 bg-amber-500/20 text-amber-100"
                  : "border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500"
              }`}
            >
              <div className="font-black">
                {seals === 2 ? "Best of 3 (Chuẩn)" : "Đấu Nhanh 1 Ván"}
              </div>
              <div className="text-[11px] opacity-75 mt-0.5">
                {seals === 2 ? "Ai đạt 2 Ấn Tín trước thắng" : "1 Ấn Tín phân thắng bại"}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block font-bold text-amber-300 uppercase tracking-wider text-[11px]">
          Đồng Hồ Mỗi Lượt
        </label>
        <div className="grid grid-cols-3 gap-2">
          {([0, 45, 60] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => updateCfg({ turnTimerSeconds: sec })}
              className={`rounded-xl border px-2.5 py-2 font-bold cursor-pointer disabled:opacity-60 ${
                cfg.turnTimerSeconds === sec
                  ? "border-amber-400 bg-amber-500/20 text-amber-100"
                  : "border-slate-700 bg-slate-900/70 text-slate-300"
              }`}
            >
              {sec === 0 ? "Không giới hạn" : `${sec} giây`}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block font-bold text-amber-300 uppercase tracking-wider text-[11px]">
          Độ Khó Bot AI
        </label>
        <div className="grid grid-cols-2 gap-2">
          {(["normal", "hard"] as const).map((diff) => (
            <button
              key={diff}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => updateCfg({ botDifficulty: diff })}
              className={`rounded-xl border px-3 py-2 font-bold cursor-pointer disabled:opacity-60 ${
                cfg.botDifficulty === diff
                  ? "border-amber-400 bg-amber-500/20 text-amber-100"
                  : "border-slate-700 bg-slate-900/70 text-slate-300"
              }`}
            >
              {diff === "hard" ? "Thương Nhân Lão Luyện" : "Thư Giãn"}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function JaipurRulesContent() {
  return (
    <div className="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
        <h4 className="font-black text-amber-300 mb-1">
          1. Mục Tiêu Trò Chơi
        </h4>
        <p>
          Bạn và đối thủ là 2 thương nhân hàng đầu xứ Jaipur tranh tài qua các
          ván giao thương. Người có nhiều <strong>Rupee</strong> hơn ở cuối ván
          nhận <strong>1 Ấn Tín Hoàng Gia</strong>. Ai giành{" "}
          <strong>2 Ấn Tín trước</strong> sẽ chiến thắng chung cuộc!
        </p>
      </div>

      <div>
        <h4 className="font-black text-amber-300 mb-1.5">
          2. Bộ Bài 55 Lá &amp; 38 Token Hàng Hóa
        </h4>
        <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
          {JAIPUR_GOODS_ORDER.map((g) => {
            const m = JAIPUR_GOOD_META[g];
            return (
              <li key={g}>
                <strong>{m.nameVi}</strong> ({m.deckCount} lá): Token{" "}
                <code>{m.tokenValues.join(", ")}</code>
                {m.minSell === 2 && (
                  <span className="text-amber-300 font-bold">
                    {" "}
                    (bắt buộc bán từ 2 lá trở lên)
                  </span>
                )}
              </li>
            );
          })}
          <li>
            <strong>Lạc Đà</strong> (11 lá): Không nằm trên tay (không tính vào
            giới hạn 7 lá), dùng để đổi nhiều hàng và tranh{" "}
            <strong>+5 Rupee cuối ván</strong>.
          </li>
        </ul>
      </div>

      <div>
        <h4 className="font-black text-amber-300 mb-1.5">
          3. 4 Hành Động Trong Mỗi Lượt (Chọn Đúng 1)
        </h4>
        <ol className="space-y-1.5 list-decimal pl-4 text-xs text-slate-300">
          <li>
            <strong>Lấy 1 lá hàng hóa</strong> từ Chợ (tay bài tối đa{" "}
            <strong>7 lá</strong>). Cọc rút sẽ lật bù 1 lá mới.
          </li>
          <li>
            <strong>Thu toàn bộ Lạc Đà</strong> đang có trên Chợ về đàn của bạn,
            rồi lật bù Chợ cho đủ 5 lá.
          </li>
          <li>
            <strong>Đổi Hàng (2–5 lá)</strong>: Lấy 2+ lá hàng hóa (không lấy
            Lạc Đà) từ Chợ và trả lại đúng số lá tương ứng từ tay và/hoặc đàn
            Lạc Đà. Không được trả cùng loại hàng đang lấy và tay sau đổi không
            vượt quá 7 lá.
          </li>
          <li>
            <strong>Bán Hàng</strong>: Bán 1 loại hàng trên tay lấy các Token
            Hàng Hóa giá trị cao nhất từ trên xuống. Bán{" "}
            <strong>3 / 4 / 5+ lá</strong> nhận thêm{" "}
            <strong>1 Token Thưởng bí mật</strong> (3★: 1–3₹ • 4★: 4–6₹ • 5★:
            8–10₹).
          </li>
        </ol>
      </div>

      <div>
        <h4 className="font-black text-amber-300 mb-1">
          4. Kết Thúc Ván &amp; Phân Định Hòa
        </h4>
        <p className="text-xs text-slate-300">
          Ván kết thúc ngay khi <strong>3 chồng Token Hàng Hóa cạn sạch</strong>{" "}
          hoặc <strong>cọc bài rút hết</strong> không bù đủ 5 lá Chợ. Ai có
          nhiều Lạc Đà hơn nhận <strong>+5 Rupee</strong> (hòa Lạc Đà thì không
          ai nhận). Nếu hòa tổng điểm Rupee: so <strong>số Token Thưởng</strong>{" "}
          → <strong>số Token Hàng Hóa</strong>. Người thua ván trước được đi
          trước ở ván kế tiếp!
        </p>
      </div>
    </div>
  );
}
