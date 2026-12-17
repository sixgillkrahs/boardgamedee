"use client";

import React, { useEffect, useState } from "react";
import { UnoCanvas } from "@/components/uno-canvas";
import {
  SakugaButton,
  UNO_SAKUGA_PALETTE,
  useSakugaTheme,
} from "@/components/sakuga-vfx";
import { UNO_COLOR_HEX } from "@/canvas/uno-art";
import { countUnoHandColors } from "@/canvas/uno-layout";
import {
  getUnoCardNameVi,
  getUnoColorsForSide,
  UNO_COLOR_LABEL_VI,
  type UnoCard,
  type UnoColor,
  type UnoConfig,
  type UnoFlipSide,
  type UnoMode,
  type UnoPlayerView,
  type UnoStackingMode,
} from "@/cartridges/uno";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const STACKING_LABELS: Record<UnoStackingMode, string> = {
  off: "Tắt (Chuẩn)",
  same_only: "Cùng loại (+2/+4)",
  progressive: "+4 đè +2",
};

const STACKING_ORDER: UnoStackingMode[] = ["off", "same_only", "progressive"];
const TARGET_SCORE_ORDER: Array<0 | 100 | 200 | 500> = [0, 100, 200, 500];

export function UnoRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  useSakugaTheme(UNO_SAKUGA_PALETTE);

  const unoView: UnoPlayerView | null =
    snapshot?.playerView ? (snapshot.playerView as UnoPlayerView) : null;

  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [dismissedRevealKey, setDismissedRevealKey] = useState<string | null>(
    null
  );
  const [animQueueBusy, setAnimQueueBusy] = useState<boolean>(false);
  const [dockHeight, setDockHeight] = useState<number>(170);

  // Clear pending wild modal when turn or phase changes
  useEffect(() => {
    setPendingWildCard(null);
  }, [unoView?.turnNo, unoView?.phase]);

  // Allow Escape to cancel non-mandatory Wild Color modal
  useEffect(() => {
    if (!pendingWildCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPendingWildCard(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingWildCard]);

  const cfg: UnoConfig = {
    mode: (snapshot?.room.config?.mode as UnoMode | undefined) ?? "classic",
    targetScore: snapshot?.room.config?.targetScore ?? 0,
    sevenZeroRule: snapshot?.room.config?.sevenZeroRule ?? true,
    stackingMode: snapshot?.room.config?.stackingMode ?? "off",
    jumpInRule: snapshot?.room.config?.jumpInRule ?? false,
    drawMode: snapshot?.room.config?.drawMode ?? "draw_one",
    wd4ChallengeEnabled: snapshot?.room.config?.wd4ChallengeEnabled ?? true,
    timers: {
      turnSeconds: snapshot?.room.config?.timers?.turnSeconds ?? 35,
    },
  };
  const isFlipConfig = cfg.mode === "flip";
  const activeSide: UnoFlipSide = unoView?.activeSide ?? "light";
  const activeSideColors = getUnoColorsForSide(activeSide);

  const updateConfig = (patch: Partial<UnoConfig>) => {
    if (!snapshot) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: {
        ...cfg,
        ...patch,
      },
    });
  };

  const handleCardClick = (card: UnoCard, isJumpIn: boolean) => {
    if (busy || !unoView) return;
    if (isJumpIn) {
      void sendRoomAction({
        type: "MATCH_COMMAND",
        command: { type: "JUMP_IN", cardId: card.id },
      });
      return;
    }
    if (card.color === "wild") {
      setPendingWildCard(card);
      return;
    }
    void sendRoomAction({
      type: "MATCH_COMMAND",
      command: { type: "PLAY_CARD", cardId: card.id },
    });
  };

  const handleChooseWildColor = (color: UnoColor) => {
    if (!unoView) return;
    if (
      unoView.phase === "awaiting_opening_color" &&
      unoView.activeSeatNo === snapshot?.viewerSeatNo
    ) {
      void sendRoomAction({
        type: "MATCH_COMMAND",
        command: { type: "CHOOSE_OPENING_COLOR", color },
      });
      return;
    }
    if (pendingWildCard) {
      const cardId = pendingWildCard.id;
      setPendingWildCard(null);
      void sendRoomAction({
        type: "MATCH_COMMAND",
        command: {
          type: "PLAY_CARD",
          cardId,
          chosenColor: color,
        },
      });
    }
  };

  const isMyOpeningColor =
    !isLobby &&
    unoView?.phase === "awaiting_opening_color" &&
    unoView.activeSeatNo === snapshot?.viewerSeatNo;

  const isMyDrawnDecision =
    !isLobby &&
    unoView?.phase === "drawn_card_decision" &&
    unoView.activeSeatNo === snapshot?.viewerSeatNo &&
    unoView.drawnPlayableCardId !== null;

  const drawnCard = isMyDrawnDecision
    ? unoView?.myHand.find((c) => c.id === unoView.drawnPlayableCardId) ?? null
    : null;

  const isMySwapPick =
    !isLobby &&
    unoView?.phase === "awaiting_swap_target" &&
    unoView.pendingSwapActorSeatNo === snapshot?.viewerSeatNo;

  const isMyWd4Challenge =
    !isLobby &&
    unoView?.phase === "awaiting_wd4_challenge" &&
    unoView.pendingWd4Challenge?.targetSeatNo === snapshot?.viewerSeatNo;

  const revealKey = unoView?.lastChallengeReveal?.revealedHand
    ? `${unoView.turnNo}-${unoView.lastChallengeReveal.actorSeatNo}-${unoView.lastChallengeReveal.wasGuilty}`
    : null;

  const handColorCounts = countUnoHandColors(
    unoView?.myHand ?? [],
    activeSideColors
  );
  const maxHandColorCount = Math.max(
    0,
    ...activeSideColors.map((col) => handColorCounts[col] ?? 0)
  );

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-0.5 sm:p-1.5"
      }`}
    >
      <div className="flex-1 min-h-0 h-full relative w-full rounded-xl sm:rounded-2xl overflow-hidden border-[2px] border-[#2A253D] bg-[#12101A]">
        <UnoCanvas
          mode={isLobby ? "lobby" : "match"}
          matchId={snapshot?.room.activeMatchId ?? null}
          lobbyMode={cfg.mode ?? "classic"}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={unoView}
          phaseDeadlineMs={snapshot?.phaseDeadlineMs ?? null}
          soundEnabled={soundEnabled}
          onCardClick={handleCardClick}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
          onAnimQueueBusyChange={setAnimQueueBusy}
          onDockHeightChange={setDockHeight}
        />

        {/* 1. LOBBY FLOATING COMIC PANEL */}
        {(isLobby || !unoView) && snapshot && (
          <div className="absolute inset-x-0 bottom-2 sm:bottom-5 [@media(max-height:500px)]:bottom-1 z-20 flex flex-col items-center pointer-events-none px-2 sm:px-4">
            <div
              className={`pointer-events-auto w-full max-w-2xl max-h-[68dvh] [@media(max-height:500px)]:max-h-[90dvh] overflow-y-auto rounded-[18px] border-[3px] bg-[#1A1624] p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-[6px_7px_0_#0B0A12] space-y-2.5 sm:space-y-3 [@media(max-height:500px)]:space-y-1.5 ${
                isFlipConfig ? "border-[#3AE4F2]" : "border-[#ECD407]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2px] border-[#312B45] pb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md border-[2px] border-[#14141A] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                      isFlipConfig
                        ? "bg-[#7B2CBF] text-[#3AE4F2]"
                        : "bg-[#D72600] text-[#F8E334]"
                    }`}
                  >
                    {isFlipConfig ? "UNO FLIP!" : "UNO 7–0"}
                  </span>
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#F8E334]">
                    Sảnh Chờ UNO ({snapshot.seats.length}/10 Người Chơi)
                  </span>
                </div>
                <span
                  className={`rounded-lg border-[2px] border-[#14141A] px-2 py-0.5 text-[10px] font-black text-white ${
                    isFlipConfig ? "bg-[#E2298B]" : "bg-[#379711]"
                  }`}
                >
                  {isFlipConfig ? "112 Lá 2 Mặt Sáng/Tối" : "108 Lá Chuẩn"}
                </span>
              </div>

              {/* Game Mode Selector: Classic 108 vs UNO Flip! 112 Double-Sided */}
              <div className="grid grid-cols-2 gap-1.5">
                <SakugaButton
                  type="button"
                  preset="click"
                  tone={!isFlipConfig ? "uno-red" : "uno-dark"}
                  sfxWord="kachi"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ mode: "classic" })}
                  className="!rounded-xl !border-[2.2px] px-2.5 py-2 text-left"
                >
                  <div className="text-[10px] font-black uppercase opacity-85">
                    Chế Độ Cổ Điển
                  </div>
                  <div className="text-xs font-black">
                    {!isFlipConfig ? "✓ " : ""}UNO Classic (108 lá)
                  </div>
                </SakugaButton>
                <SakugaButton
                  type="button"
                  preset="pop"
                  tone={isFlipConfig ? "uno-blue" : "uno-dark"}
                  sfxWord="pon"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ mode: "flip" })}
                  className={`!rounded-xl !border-[2.2px] px-2.5 py-2 text-left ${
                    isFlipConfig ? "!bg-[#7B2CBF] !text-white !border-[#3AE4F2]" : ""
                  }`}
                >
                  <div className="text-[10px] font-black uppercase opacity-85">
                    2 Mặt Sáng / Tối 🌙
                  </div>
                  <div className="text-xs font-black">
                    {isFlipConfig ? "✓ " : ""}UNO Flip! (112 lá)
                  </div>
                </SakugaButton>
              </div>

              {/* Quick Lobby Rule Toggles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <SakugaButton
                  type="button"
                  preset="click"
                  tone={cfg.sevenZeroRule ? "uno-yellow" : "uno-dark"}
                  sfxWord="kachi"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ sevenZeroRule: !cfg.sevenZeroRule })}
                  className="!rounded-xl !border-[2.2px] px-2.5 py-2 text-left"
                >
                  <div className="text-[10px] font-black uppercase opacity-80">
                    {isFlipConfig ? "Luật Lá 7" : "Luật 7–0"}
                  </div>
                  <div className="text-xs font-black">
                    {cfg.sevenZeroRule
                      ? isFlipConfig
                        ? "✓ BẬT (7 Đổi Bài)"
                        : "✓ BẬT (0 Xoay / 7 Đổi)"
                      : "Tắt"}
                  </div>
                </SakugaButton>

                <SakugaButton
                  type="button"
                  preset="click"
                  tone={cfg.stackingMode !== "off" ? "uno-red" : "uno-dark"}
                  sfxWord="kachi"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => {
                    const nextIdx =
                      (STACKING_ORDER.indexOf(cfg.stackingMode) + 1) %
                      STACKING_ORDER.length;
                    updateConfig({ stackingMode: STACKING_ORDER[nextIdx] });
                  }}
                  className="!rounded-xl !border-[2.2px] px-2.5 py-2 text-left"
                >
                  <div className="text-[10px] font-black uppercase opacity-80">
                    Cộng Dồn +2/+4
                  </div>
                  <div className="text-xs font-black truncate">
                    {STACKING_LABELS[cfg.stackingMode]}
                  </div>
                </SakugaButton>

                <SakugaButton
                  type="button"
                  preset="click"
                  tone={cfg.jumpInRule ? "uno-blue" : "uno-dark"}
                  sfxWord="kachi"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ jumpInRule: !cfg.jumpInRule })}
                  className="!rounded-xl !border-[2.2px] px-2.5 py-2 text-left"
                >
                  <div className="text-[10px] font-black uppercase opacity-80">
                    Nhảy Cóc
                  </div>
                  <div className="text-xs font-black">
                    {cfg.jumpInRule ? "✓ BẬT" : "Tắt"}
                  </div>
                </SakugaButton>

                <SakugaButton
                  type="button"
                  preset="click"
                  tone={cfg.targetScore > 0 ? "uno-green" : "uno-dark"}
                  sfxWord="kachi"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => {
                    const nextIdx =
                      (TARGET_SCORE_ORDER.indexOf(cfg.targetScore) + 1) %
                      TARGET_SCORE_ORDER.length;
                    updateConfig({ targetScore: TARGET_SCORE_ORDER[nextIdx] });
                  }}
                  className="!rounded-xl !border-[2.2px] px-2.5 py-2 text-left"
                >
                  <div className="text-[10px] font-black uppercase opacity-80">
                    Kiểu Thắng
                  </div>
                  <div className="text-xs font-black">
                    {cfg.targetScore === 0
                      ? "1 Ván Nhanh"
                      : `Đua ${cfg.targetScore}đ`}
                  </div>
                </SakugaButton>
              </div>

              {/* Seated Players */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {snapshot.seats.map((seat) => {
                  const isRoomHost = seat.actorId === snapshot.room.hostActorId;
                  const canRemove = snapshot.isHost && !isRoomHost;
                  const isMe = seat.seatNo === snapshot.viewerSeatNo;
                  return (
                    <div
                      key={seat.seatNo}
                      className={`flex items-center justify-between gap-1.5 rounded-xl border-[2px] px-2.5 py-1.5 shadow-[2px_3px_0_#0B0A12] ${
                        isMe
                          ? "border-[#ECD407] bg-[#262038]"
                          : "border-[#383252] bg-[#211C30]"
                      }`}
                    >
                      <span className="text-xs font-black text-[#FFF8DC] truncate">
                        <span className="text-[#F8E334] font-mono mr-1">
                          #{seat.seatNo}
                        </span>
                        {seat.displayName}{" "}
                        <span className="text-[10px] text-[#A5A1C2]">
                          {isRoomHost ? "(Host)" : seat.isBot ? "(Bot)" : ""}
                        </span>
                      </span>
                      {canRemove && (
                        <SakugaButton
                          type="button"
                          preset="quiet"
                          tone="uno-red"
                          disabled={busy}
                          onClick={() =>
                            sendRoomAction({
                              type: "REMOVE_SEAT",
                              targetSeatNo: seat.seatNo,
                            })
                          }
                          className="shrink-0 !rounded-md !border-[1.8px] px-1.5 py-0.5 text-[10px] font-black !shadow-none"
                        >
                          ✕
                        </SakugaButton>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Lobby Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {snapshot.isHost ? (
                  <>
                    {snapshot.seats.length < 10 && (
                      <SakugaButton
                        type="button"
                        preset="pop"
                        tone="uno-blue"
                        sfxWord="pon"
                        sfxStyle={{ col: "#38BDF8", edge: "#14141A" }}
                        disabled={busy}
                        onClick={() => sendRoomAction({ type: "ADD_BOT" })}
                        className="px-4 py-2 text-xs font-black"
                      >
                        + Thêm Bot
                      </SakugaButton>
                    )}
                    <SakugaButton
                      type="button"
                      preset="impact"
                      tone="uno-yellow"
                      sfxWord="don"
                      sfxStyle={{ col: "#F8E334", edge: "#14141A" }}
                      disabled={busy || !snapshot.configValidation.valid}
                      onClick={() => sendRoomAction({ type: "START_MATCH" })}
                      className="px-5 py-2 text-xs font-black uppercase tracking-wider"
                    >
                      BẮT ĐẦU GAME
                    </SakugaButton>
                  </>
                ) : snapshot.viewerSeatNo === null ? (
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="uno-yellow"
                    sfxWord="don"
                    disabled={busy || snapshot.seats.length >= 10}
                    onClick={() => sendRoomAction({ type: "JOIN" })}
                    className="px-5 py-2 text-xs font-black uppercase"
                  >
                    Ngồi Vào Bàn
                  </SakugaButton>
                ) : (
                  <span className="text-xs font-bold text-[#F8E334] italic">
                    Đang chờ Chủ phòng bắt đầu ván UNO...
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. FLOATING CALL UNO / CATCH UNO / DRAWN-CARD DECISION BAR ABOVE HAND */}
        {!isLobby &&
          unoView &&
          (unoView.canCallUno ||
            unoView.canCatchUnoSeatNo !== null ||
            isMyDrawnDecision) && (
            <div
              className="absolute inset-x-0 z-20 flex justify-center pointer-events-none px-2"
              style={{ bottom: dockHeight + 8 }}
            >
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
                {unoView.canCallUno && (
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="uno-red"
                    sfxWord="don"
                    sfxStyle={{ col: "#F8E334", edge: "#14141A" }}
                    disabled={busy}
                    onClick={() =>
                      sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: { type: "CALL_UNO" },
                      })
                    }
                    className="px-5 py-2 text-sm font-black italic uppercase tracking-wider"
                  >
                    HÔ UNO!
                  </SakugaButton>
                )}

                {unoView.canCatchUnoSeatNo !== null && (
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="uno-red"
                    sfxWord={null}
                    disabled={busy}
                    onClick={() =>
                      sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: {
                          type: "CATCH_UNO",
                          targetSeatNo: unoView.canCatchUnoSeatNo!,
                        },
                      })
                    }
                    className="px-4 py-2 text-xs font-black uppercase"
                  >
                    BẮT QUÊN UNO! (+2)
                  </SakugaButton>
                )}

                {isMyDrawnDecision && drawnCard && (
                  <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-[3px] border-[#ECD407] bg-[#1A1624] px-3 py-2 shadow-[5px_6px_0_#0B0A12]">
                    <SakugaButton
                      type="button"
                      preset="swish"
                      tone="uno-green"
                      sfxWord={null}
                      disabled={busy}
                      onClick={() => handleCardClick(drawnCard, false)}
                      className="px-3.5 py-1.5 text-xs font-black"
                    >
                      Đánh {getUnoCardNameVi(drawnCard)}
                    </SakugaButton>
                    <SakugaButton
                      type="button"
                      preset="quiet"
                      tone="uno-blue"
                      disabled={busy}
                      onClick={() =>
                        sendRoomAction({
                          type: "MATCH_COMMAND",
                          command: { type: "PASS_DRAWN_CARD" },
                        })
                      }
                      className="px-3.5 py-1.5 text-xs font-black"
                    >
                      Giữ &amp; Bỏ Qua
                    </SakugaButton>
                  </div>
                )}
              </div>
            </div>
          )}

        {/* 3. WILD COLOR PICKER MODAL (Light Side R/Y/G/B or Dark Side Pink/Teal/Orange/Purple!) */}
        {!isLobby &&
          !animQueueBusy &&
          (pendingWildCard !== null || isMyOpeningColor) && (
          <div className="absolute inset-0 z-30 bg-[#0B0A12]/78 flex items-center justify-center p-3 sm:p-4">
            <div
              className={`w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[18px] border-[3px] bg-[#1A1624] p-4 sm:p-5 [@media(max-height:500px)]:p-3 shadow-[7px_8px_0_#0B0A12] space-y-3 sm:space-y-3.5 [@media(max-height:500px)]:space-y-2 text-center ${
                activeSide === "dark" ? "border-[#3AE4F2]" : "border-[#ECD407]"
              }`}
            >
              <div className="space-y-1">
                <span
                  className={`inline-block rounded-md border-[2px] border-[#14141A] px-2 py-0.5 text-[10px] font-black uppercase ${
                    activeSide === "dark"
                      ? "bg-[#7B2CBF] text-[#3AE4F2]"
                      : "bg-[#D72600] text-[#F8E334]"
                  }`}
                >
                  {isMyOpeningColor
                    ? "CHỌN MÀU MỞ BÀN"
                    : pendingWildCard
                      ? getUnoCardNameVi(pendingWildCard).toUpperCase()
                      : activeSide === "dark"
                        ? "🌙 CHỌN MÀU MẶT TỐI"
                        : "☀️ CHỌN MÀU ĐỔI"}
                </span>
                <h3 className="text-sm sm:text-base font-black text-[#FFF8DC]">
                  Chọn Màu Tiếp Theo Cho Bàn Chơi
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-2.5 [@media(max-height:500px)]:gap-2">
                {activeSideColors.map((col) => {
                  const tone =
                    col === "red"
                      ? "uno-red"
                      : col === "yellow"
                        ? "uno-yellow"
                        : col === "green"
                          ? "uno-green"
                          : col === "blue"
                            ? "uno-blue"
                            : "uno-dark";
                  const isDarkCol =
                    col === "pink" ||
                    col === "teal" ||
                    col === "orange" ||
                    col === "purple";
                  const countInHand = handColorCounts[col] ?? 0;
                  const isTopColor =
                    maxHandColorCount > 0 && countInHand === maxHandColorCount;
                  return (
                    <SakugaButton
                      key={col}
                      type="button"
                      preset="pop"
                      tone={tone}
                      sfxWord="pon"
                      sfxStyle={{
                        col: UNO_COLOR_HEX[col].light,
                        edge: "#14141A",
                      }}
                      disabled={busy}
                      onClick={() => handleChooseWildColor(col)}
                      style={
                        isDarkCol
                          ? {
                              backgroundColor: UNO_COLOR_HEX[col].main,
                              color: "#FFFFFF",
                              borderColor: "#14141A",
                            }
                          : undefined
                      }
                      className={`py-3 [@media(max-height:500px)]:py-2 text-sm font-black uppercase tracking-wider flex flex-col items-center justify-center gap-0.5 ${
                        isTopColor ? "ring-2 ring-white/85 ring-offset-1 ring-offset-[#1A1624]" : ""
                      }`}
                    >
                      <span>
                        {isTopColor ? "★ " : ""}
                        {UNO_COLOR_LABEL_VI[col]}
                      </span>
                      <span className="text-[10px] font-bold normal-case opacity-90">
                        {countInHand} lá trên tay
                      </span>
                    </SakugaButton>
                  );
                })}
              </div>

              {!isMyOpeningColor && (
                <SakugaButton
                  type="button"
                  preset="quiet"
                  tone="uno-dark"
                  onClick={() => setPendingWildCard(null)}
                  className="w-full py-2 [@media(max-height:500px)]:py-1.5 text-xs font-black"
                >
                  Hủy chọn (Esc)
                </SakugaButton>
              )}
            </div>
          </div>
        )}

        {/* 4. RULE 7: SWAP HANDS TARGET PICKER (3+ Players) */}
        {isMySwapPick && unoView && (
          <div className="absolute top-24 sm:top-28 [@media(max-height:500px)]:top-12 inset-x-0 z-30 flex justify-center pointer-events-none px-3">
            <div className="pointer-events-auto w-full max-w-md max-h-[80dvh] overflow-y-auto rounded-[18px] border-[3px] border-[#38BDF8] bg-[#161B2E] p-3.5 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-[6px_7px_0_#0B0A12] space-y-2.5 text-center">
              <p className="text-xs sm:text-sm font-black text-[#F8E334]">
                LÁ 7 — CHỌN NGƯỜI CHƠI ĐỂ ĐỔI BÀI!
              </p>
              <p className="text-[11px] font-semibold text-[#CBD5E1]">
                Bấm chọn 1 đối thủ bên dưới (hoặc bấm trực tiếp vào ghế trên bàn)
                để hoán đổi toàn bộ bài trên tay.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {unoView.seats
                  .filter((s) => s.seatNo !== snapshot?.viewerSeatNo)
                  .map((seat) => (
                    <SakugaButton
                      key={seat.seatNo}
                      type="button"
                      preset="swish"
                      tone="uno-blue"
                      sfxWord={null}
                      disabled={busy}
                      onClick={() =>
                        sendRoomAction({
                          type: "MATCH_COMMAND",
                          command: {
                            type: "CHOOSE_SWAP_TARGET",
                            targetSeatNo: seat.seatNo,
                          },
                        })
                      }
                      className="px-3.5 py-2 text-xs font-black"
                    >
                      ⇄ {seat.displayName} ({seat.handCount} lá)
                    </SakugaButton>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. OFFICIAL WILD DRAW CHALLENGE MODAL (Classic +4, Flip Light +2, Flip Dark Draw-Color) */}
        {!animQueueBusy && isMyWd4Challenge && unoView?.pendingWd4Challenge && (() => {
          const ch = unoView.pendingWd4Challenge;
          const chKind = ch.kind ?? "wild_draw4";
          const cardTitle =
            chKind === "wild_draw2"
              ? "ĐỔI MÀU +2!"
              : chKind === "wild_draw_color"
                ? "WILD RÚT ĐẾN ĐÚNG MÀU!"
                : "ĐỔI MÀU +4!";
          const acceptLabel =
            chKind === "wild_draw2"
              ? "Nhận Rút +2"
              : chKind === "wild_draw_color"
                ? `Rút Tới Màu ${UNO_COLOR_LABEL_VI[ch.chosenColor]}`
                : "Nhận Rút +4";
          const winDesc =
            chKind === "wild_draw2"
              ? "họ rút 2"
              : chKind === "wild_draw_color"
                ? "họ phải rút tới đúng màu"
                : "họ rút 4";
          const loseDesc =
            chKind === "wild_draw2"
              ? "bạn rút 4"
              : chKind === "wild_draw_color"
                ? "bạn rút tới màu + thêm 2 lá phạt"
                : "bạn rút 6";
          return (
            <div className="absolute inset-0 z-30 bg-[#0B0A12]/80 flex items-center justify-center p-3 sm:p-4">
              <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-[18px] border-[3px] border-[#D72600] bg-[#1A1624] p-4 sm:p-5 [@media(max-height:500px)]:p-3 shadow-[7px_8px_0_#ECD407] space-y-3 [@media(max-height:500px)]:space-y-2 text-center">
                <span className="inline-block rounded-md border-[2px] border-[#14141A] bg-[#D72600] px-2.5 py-0.5 text-[10px] font-black uppercase text-[#F8E334]">
                  BỊ ĐÁNH {cardTitle}
                </span>
                <h3 className="text-sm sm:text-base font-black text-[#FFF8DC]">
                  {unoView.seats.find((s) => s.seatNo === ch.actorSeatNo)
                    ?.displayName ?? "Đối thủ"}{" "}
                  đổi sang màu{" "}
                  <span style={{ color: UNO_COLOR_HEX[ch.chosenColor].light }}>
                    {UNO_COLOR_LABEL_VI[ch.chosenColor]}
                  </span>
                </h3>
                <p className="text-xs font-semibold text-[#CBD5E1] leading-relaxed">
                  Bạn có nghi họ vẫn còn lá màu{" "}
                  <strong
                    style={{
                      color: UNO_COLOR_HEX[ch.previousActiveColor].light,
                    }}
                  >
                    {UNO_COLOR_LABEL_VI[ch.previousActiveColor]}
                  </strong>{" "}
                  trên tay? Thách đấu đúng: <strong>{winDesc}</strong> &amp; bạn
                  đi tiếp. Thách đấu sai: <strong>{loseDesc}</strong>!
                </p>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <SakugaButton
                    type="button"
                    preset="quiet"
                    tone="uno-blue"
                    disabled={busy}
                    onClick={() =>
                      sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: {
                          type: "RESPOND_WD4_CHALLENGE",
                          challenge: false,
                        },
                      })
                    }
                    className="py-2.5 text-xs font-black"
                  >
                    {acceptLabel}
                  </SakugaButton>
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="uno-red"
                    sfxWord={null}
                    disabled={busy}
                    onClick={() =>
                      sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: {
                          type: "RESPOND_WD4_CHALLENGE",
                          challenge: true,
                        },
                      })
                    }
                    className="py-2.5 text-xs font-black uppercase"
                  >
                    THÁCH ĐẤU!
                  </SakugaButton>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 6. PRIVATE CHALLENGE HAND REVEAL TOAST (Shown ONLY to the Challenger!) */}
        {!isLobby &&
          unoView?.lastChallengeReveal?.revealedHand &&
          revealKey !== dismissedRevealKey && (
            <div className="absolute top-24 [@media(max-height:500px)]:top-10 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,460px)]">
              <div className="max-h-[75dvh] overflow-y-auto rounded-2xl border-[3px] border-[#ECD407] bg-[#1A1624] p-3 [@media(max-height:500px)]:p-2.5 shadow-[5px_6px_0_#0B0A12] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#F8E334]">
                    {unoView.lastChallengeReveal.wasGuilty
                      ? "✓ BẮT BÀI THÀNH CÔNG! Bài đối thủ lúc đánh +4:"
                      : "✕ THÁCH ĐẤU THẤT BẠI (Đối thủ đánh hợp lệ):"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDismissedRevealKey(revealKey)}
                    className="rounded-md border border-[#443C5E] bg-[#28223A] px-2 py-0.5 text-[10px] font-black text-white cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {unoView.lastChallengeReveal.revealedHand.map((c) => (
                    <span
                      key={c.id}
                      className="rounded-md border-[1.8px] border-[#14141A] px-2 py-0.5 text-[11px] font-black"
                      style={{
                        backgroundColor: UNO_COLOR_HEX[c.color].main,
                        color: c.color === "yellow" ? "#14141A" : "#FFFFFF",
                      }}
                    >
                      {getUnoCardNameVi(c)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

        {/* 7. ROUND OVER / MATCH OVER SCOREBOARD OVERLAY */}
        {!isLobby &&
          !animQueueBusy &&
          unoView &&
          (unoView.phase === "round_over" || unoView.phase === "match_over") && (
            <div className="absolute inset-0 z-30 bg-[#0B0A12]/80 flex items-center justify-center p-3 sm:p-4">
              <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-[18px] border-[3px] border-[#ECD407] bg-[#1A1624] p-4 sm:p-5 [@media(max-height:500px)]:p-3 shadow-[8px_9px_0_#D72600] space-y-3.5 [@media(max-height:500px)]:space-y-2 text-center">
                <span className="inline-block rounded-md border-[2px] border-[#14141A] bg-[#D72600] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#F8E334]">
                  {unoView.phase === "match_over"
                    ? "NHÀ VÔ ĐỊCH UNO"
                    : `KẾT THÚC VÁN ${unoView.roundNo}`}
                </span>
                <p className="text-sm sm:text-base font-black text-[#FFF8DC] leading-snug">
                  {unoView.winReasonVi}
                </p>

                <div className="space-y-1.5 text-left">
                  {[...unoView.seats]
                    .sort((a, b) => b.score - a.score || a.handCount - b.handCount)
                    .map((seat) => (
                      <div
                        key={seat.seatNo}
                        className="flex items-center justify-between rounded-xl border-[2px] border-[#332D4A] bg-[#241E36] px-3 py-1.5 text-xs font-black"
                      >
                        <span className="text-[#FFF8DC] truncate">
                          {seat.seatNo === unoView.roundWinnerSeatNo ? "👑 " : ""}
                          {seat.displayName}
                        </span>
                        <span className="font-mono text-[#F8E334] shrink-0">
                          {unoView.config.targetScore > 0
                            ? `${seat.score}/${unoView.config.targetScore}đ`
                            : `${seat.handCount} lá còn lại`}
                        </span>
                      </div>
                    ))}
                </div>

                {unoView.phase === "round_over" ? (
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="uno-yellow"
                    sfxWord="don"
                    disabled={busy}
                    onClick={() =>
                      sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: { type: "START_NEXT_ROUND" },
                      })
                    }
                    className="w-full py-2.5 text-xs font-black uppercase"
                  >
                    Sang Ván {unoView.roundNo + 1} →
                  </SakugaButton>
                ) : snapshot?.isHost ? (
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="uno-yellow"
                    sfxWord="don"
                    disabled={busy}
                    onClick={() => sendRoomAction({ type: "REMATCH" })}
                    className="w-full py-2.5 text-xs font-black uppercase"
                  >
                    Chơi Ván Mới (Về Sảnh)
                  </SakugaButton>
                ) : null}
              </div>
            </div>
          )}
      </div>
    </main>
  );
}

export function UnoConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg: UnoConfig = {
    mode: (snapshot?.room.config?.mode as UnoMode | undefined) ?? "classic",
    targetScore: snapshot?.room.config?.targetScore ?? 0,
    sevenZeroRule: snapshot?.room.config?.sevenZeroRule ?? true,
    stackingMode: snapshot?.room.config?.stackingMode ?? "off",
    jumpInRule: snapshot?.room.config?.jumpInRule ?? false,
    drawMode: snapshot?.room.config?.drawMode ?? "draw_one",
    wd4ChallengeEnabled: snapshot?.room.config?.wd4ChallengeEnabled ?? true,
    timers: {
      turnSeconds: snapshot?.room.config?.timers?.turnSeconds ?? 35,
    },
  };
  const isFlip = cfg.mode === "flip";
  const canEdit = Boolean(isLobby && snapshot?.isHost && !busy);

  const patchConfig = (patch: Partial<UnoConfig>) => {
    if (!canEdit || !snapshot) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...patch },
    });
  };

  return (
    <div className="space-y-3 text-slate-200">
      <div className="rounded-xl border-[2px] border-[#3AE4F2] bg-[#1A1624] p-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-black text-[#3AE4F2]">Chế Độ Bộ Bài (Classic / UNO Flip!)</p>
          <p className="text-[11px] text-slate-300">
            <strong>Classic:</strong> 108 lá cổ điển (0–9, +2, +4).{" "}
            <strong>UNO Flip!:</strong> 112 lá 2 mặt Sáng/Tối (1–9, +1/+5, Cấm Tất Cả, Lật Bàn &amp; Wild Rút Màu).
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => patchConfig({ mode: isFlip ? "classic" : "flip" })}
          className={`shrink-0 rounded-lg border-[2px] border-[#14141A] px-3 py-1 text-xs font-black cursor-pointer disabled:opacity-50 ${
            isFlip
              ? "bg-[#7B2CBF] text-[#3AE4F2]"
              : "bg-[#D72600] text-[#F8E334]"
          }`}
        >
          {isFlip ? "UNO Flip! (112 lá)" : "Classic (108 lá)"}
        </button>
      </div>

      <div className="rounded-xl border-[2px] border-[#ECD407] bg-[#1A1624] p-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-black text-[#F8E334]">Luật 7–0 (Mặc Định Bật)</p>
          <p className="text-[11px] text-slate-300">
            Đánh lá <strong>0</strong> xoay bài cả bàn theo chiều chơi • Đánh lá{" "}
            <strong>7</strong> đổi bài với 1 người bất kỳ.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => patchConfig({ sevenZeroRule: !cfg.sevenZeroRule })}
          className={`shrink-0 rounded-lg border-[2px] border-[#14141A] px-3 py-1 text-xs font-black cursor-pointer disabled:opacity-50 ${
            cfg.sevenZeroRule
              ? "bg-[#ECD407] text-[#14141A]"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          {cfg.sevenZeroRule ? "Đang Bật" : "Đang Tắt"}
        </button>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#1A1624] p-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-white">Cộng Dồn Phạt (+2 / +4)</p>
          <p className="text-[11px] text-slate-400">
            Chuẩn Mattel tắt cộng dồn (bật thách đấu +4). Bật cộng dồn cho phép
            chồng bài phạt sang người kế tiếp.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => {
            const idx = (STACKING_ORDER.indexOf(cfg.stackingMode) + 1) % STACKING_ORDER.length;
            patchConfig({ stackingMode: STACKING_ORDER[idx] });
          }}
          className="shrink-0 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-bold text-amber-300 cursor-pointer disabled:opacity-50"
        >
          {STACKING_LABELS[cfg.stackingMode]}
        </button>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#1A1624] p-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-white">Nhảy Cóc (Jump-In)</p>
          <p className="text-[11px] text-slate-400">
            Có lá giống hệt cả màu lẫn số/ký hiệu với lá trên đỉnh có thể đánh
            chen ngang ngoài lượt.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => patchConfig({ jumpInRule: !cfg.jumpInRule })}
          className={`shrink-0 rounded-lg px-3 py-1 text-xs font-bold cursor-pointer disabled:opacity-50 ${
            cfg.jumpInRule
              ? "bg-[#0956BF] text-white"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          {cfg.jumpInRule ? "Đang Bật" : "Đang Tắt"}
        </button>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#1A1624] p-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-white">Kiểu Rút Bài</p>
          <p className="text-[11px] text-slate-400">
            Chuẩn Mattel rút đúng 1 lá; tùy chọn rút liên tục đến khi có lá đánh
            được.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() =>
            patchConfig({
              drawMode:
                cfg.drawMode === "draw_one" ? "draw_to_match" : "draw_one",
            })
          }
          className="shrink-0 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-bold text-sky-300 cursor-pointer disabled:opacity-50"
        >
          {cfg.drawMode === "draw_one" ? "Rút 1 Lá (Chuẩn)" : "Rút Tới Khi Đánh Được"}
        </button>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#1A1624] p-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-white">Chế Độ Điểm Mục Tiêu</p>
          <p className="text-[11px] text-slate-400">
            Chơi nhanh 1 ván thắng ngay hoặc tích lũy điểm bài thừa tới 100 /
            200 / 500 điểm chuẩn Mattel.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => {
            const idx =
              (TARGET_SCORE_ORDER.indexOf(cfg.targetScore) + 1) %
              TARGET_SCORE_ORDER.length;
            patchConfig({ targetScore: TARGET_SCORE_ORDER[idx] });
          }}
          className="shrink-0 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-bold text-emerald-300 cursor-pointer disabled:opacity-50"
        >
          {cfg.targetScore === 0 ? "1 Ván Nhanh" : `${cfg.targetScore} điểm`}
        </button>
      </div>
    </div>
  );
}

export function UnoRulesContent() {
  return (
    <div className="space-y-3 text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-amber-400/50 bg-[#1A1624] p-3.5 space-y-1.5">
        <p className="font-black text-[#F8E334] text-xs uppercase tracking-wider">
          1. Luật 7–0 Đặc Biệt (Bật Mặc Định)
        </p>
        <p>
          • <strong>Đánh Lá 0 (bất kỳ màu nào):</strong> Toàn bộ người chơi trên
          bàn <strong>chuyền nguyên bộ bài trên tay</strong> cho người kế tiếp
          theo đúng chiều chơi hiện tại (↻ hoặc ↺).
        </p>
        <p>
          • <strong>Đánh Lá 7 (bất kỳ màu nào):</strong> Bạn được{" "}
          <strong>chọn 1 người chơi bất kỳ</strong> để hoán đổi toàn bộ bài trên
          tay với nhau (bàn 2 người tự đổi ngay với đối thủ).
        </p>
        <p className="text-[11px] text-slate-400">
          * Nếu đánh lá 0 hoặc lá 7 làm lá cuối cùng trên tay → bạn thắng ngay
          lập tức mà không phải xoay/đổi bài.
        </p>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3.5 space-y-1.5">
        <p className="font-black text-sky-300 text-xs uppercase tracking-wider">
          2. Bộ Bài 108 Lá &amp; Luật Đánh Chuẩn Mattel
        </p>
        <p>
          • Mỗi người được chia <strong>7 lá</strong>. Đến lượt, đánh 1 lá khớp{" "}
          <strong>Màu</strong>, khớp <strong>Số/Biểu tượng</strong>, hoặc đánh
          lá <strong>Wild / Wild +4</strong>.
        </p>
        <p>
          • Nếu không đánh (hoặc không muốn đánh), rút 1 lá từ Bộ Rút; nếu lá
          vừa rút đánh được, bạn có quyền đánh ngay hoặc Giữ &amp; Bỏ qua.
        </p>
        <p>
          • <strong>Luật 2 Người Chơi:</strong> Lá <strong>Đảo Chiều (Reverse)</strong>{" "}
          hoạt động như <strong>Cấm Lượt (Skip)</strong> — bạn được đi tiếp ngay!
        </p>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3.5 space-y-1.5">
        <p className="font-black text-rose-300 text-xs uppercase tracking-wider">
          3. Thách Đấu Wild +4 &amp; Hô &quot;UNO!&quot;
        </p>
        <p>
          • <strong>Thách Đấu +4 (khi tắt Cộng Dồn):</strong> Lá Wild +4 chuẩn
          chỉ được đánh khi bạn không có lá nào cùng <strong>màu hiện tại</strong>.
          Người bị nhắm có thể bấm <strong>THÁCH ĐẤU</strong> để xem riêng bài
          người đánh: nếu người đánh nói dối (có màu trùng) thì{" "}
          <strong>người đánh rút 4</strong>; nếu hợp lệ thì{" "}
          <strong>người thách đấu rút 6</strong> và mất lượt!
        </p>
        <p>
          • <strong>Hô &quot;UNO!&quot;:</strong> Khi còn 2 lá chuẩn bị xuống 1
          lá (hoặc ngay khi còn 1 lá), hãy bấm <strong>HÔ UNO!</strong> Nếu bị
          đối thủ bấm <strong>BẮT QUÊN UNO!</strong> trước khi người kế tiếp bắt
          đầu lượt, bạn sẽ bị phạt <strong>+2 lá</strong>.
        </p>
      </div>

      <div className="rounded-xl border border-[#3AE4F2]/50 bg-[#170F2B] p-3.5 space-y-1.5">
        <p className="font-black text-[#3AE4F2] text-xs uppercase tracking-wider">
          4. Chế Độ UNO Flip! (112 Lá 2 Mặt Sáng / Tối Chuẩn Mattel)
        </p>
        <p>
          • <strong>Lá Lật Bài (Flip ⟲):</strong> Khi đánh lá <strong>Flip</strong>,
          cả Chồng Bỏ, Bộ Rút và toàn bộ bài trên tay mọi người lập tức{" "}
          <strong>lật sang mặt đối diện</strong> (Mặt Sáng ☀️ ↔ Mặt Tối 🌙)!
        </p>
        <p>
          • <strong>Mặt Sáng (Đỏ / Vàng / Xanh lá / Xanh dương):</strong> Số 1–9,{" "}
          <strong>Rút +1</strong>, Cấm Lượt, Đảo Chiều, <strong>Flip</strong>,{" "}
          Wild &amp; <strong>Wild +2</strong> (có Thách đấu +2/+4).
        </p>
        <p>
          • <strong>Mặt Tối (Hồng / Ngọc Lam / Cam / Tím):</strong> Số 1–9,{" "}
          <strong>Rút +5</strong>, <strong>Cấm Tất Cả</strong> (mọi đối thủ mất
          lượt — bạn đi tiếp ngay!), Đảo Chiều, <strong>Flip</strong>, Wild &amp;{" "}
          <strong>Wild Rút Đến Đúng Màu</strong> (người kế tiếp phải rút liên tục
          cho đến khi rút trúng màu đã gọi!).
        </p>
        <p className="text-[11px] text-slate-300">
          * Bộ bài chuẩn 112 lá chỉ gồm số 1–9 (không có số 0); khi bật Luật 7–0,
          đánh <strong>Lá 7</strong> trên cả Mặt Sáng lẫn Mặt Tối đều được đổi
          bài với 1 người bất kỳ!
        </p>
      </div>
    </div>
  );
}
