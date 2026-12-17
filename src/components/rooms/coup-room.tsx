"use client";

import React, { useEffect, useState } from "react";
import { CoupActionIconCanvas, CoupCanvas } from "@/components/coup-canvas";
import {
  SakugaButton,
  COUP_SAKUGA_PALETTE,
  useSakugaTheme,
} from "@/components/sakuga-vfx";
import {
  COUP_CHARACTER_META,
  COUP_CHARACTERS,
  type CoupCharacter,
  type CoupPlayerView,
} from "@/cartridges/coup";
import type { GameRoomModuleProps } from "./types";

export function CoupRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  useSakugaTheme(COUP_SAKUGA_PALETTE);

  const coupView: CoupPlayerView | null =
    snapshot?.playerView ? (snapshot.playerView as CoupPlayerView) : null;

  const [selectedTargetSeatNo, setSelectedTargetSeatNo] = useState<
    number | null
  >(null);
  const [roleCardRevealed, setRoleCardRevealed] = useState(true);

  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;
  const livingOpponents =
    coupView?.seats.filter(
      (s) => s.alive && s.seatNo !== viewerSeatNo
    ) ?? [];

  // Auto-select sole opponent when down to 1v1; clear selection if target dies or turn changes
  useEffect(() => {
    if (
      coupView?.step === "TurnActionStep" &&
      coupView.activeSeatNo === viewerSeatNo &&
      livingOpponents.length === 1
    ) {
      setSelectedTargetSeatNo(livingOpponents[0].seatNo);
    } else {
      setSelectedTargetSeatNo(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coupView?.turnNumber, coupView?.step, coupView?.activeSeatNo, livingOpponents.length, viewerSeatNo]);

  // Keyboard shortcuts during Coup match: 1..7 actions on turn, Space/P = Pass, X = Challenge, H = toggle cards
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
      if (e.key === "h" || e.key === "H") {
        if (!isLobby && coupView) {
          e.preventDefault();
          setRoleCardRevealed((prev) => !prev);
        }
        return;
      }
      if (isLobby || !coupView || busy) return;
      const mySeat = coupView.seats.find((s) => s.seatNo === viewerSeatNo);
      if (!mySeat?.alive) return;

      const isMyTurn = coupView.activeSeatNo === viewerSeatNo;
      const mustCoup = mySeat.coins >= 10;
      const validTarget =
        selectedTargetSeatNo !== null &&
        selectedTargetSeatNo !== viewerSeatNo &&
        livingOpponents.some((o) => o.seatNo === selectedTargetSeatNo);

      if (coupView.step === "TurnActionStep" && isMyTurn) {
        if (e.key === "1" && !mustCoup) {
          e.preventDefault();
          void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "DECLARE_ACTION", action: "INCOME" } });
        } else if (e.key === "2" && !mustCoup) {
          e.preventDefault();
          void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "DECLARE_ACTION", action: "FOREIGN_AID" } });
        } else if (e.key === "3" && !mustCoup) {
          e.preventDefault();
          void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "DECLARE_ACTION", action: "TAX" } });
        } else if (e.key === "4" && !mustCoup && mySeat.coins >= 3 && validTarget) {
          e.preventDefault();
          void sendRoomAction({
            type: "MATCH_COMMAND",
            command: { type: "DECLARE_ACTION", action: "ASSASSINATE", targetSeatNo: selectedTargetSeatNo },
          });
        } else if (e.key === "5" && !mustCoup) {
          e.preventDefault();
          void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "DECLARE_ACTION", action: "EXCHANGE" } });
        } else if (e.key === "6" && !mustCoup && validTarget) {
          e.preventDefault();
          void sendRoomAction({
            type: "MATCH_COMMAND",
            command: { type: "DECLARE_ACTION", action: "STEAL", targetSeatNo: selectedTargetSeatNo },
          });
        } else if (e.key === "7" && mySeat.coins >= 7 && validTarget) {
          e.preventDefault();
          void sendRoomAction({
            type: "MATCH_COMMAND",
            command: { type: "DECLARE_ACTION", action: "COUP", targetSeatNo: selectedTargetSeatNo },
          });
        }
      } else if (
        (coupView.step === "ReactionWindowStep" &&
          coupView.pendingAction?.actorSeatNo !== viewerSeatNo) ||
        (coupView.step === "BlockChallengeStep" &&
          coupView.pendingBlock?.blockerSeatNo !== viewerSeatNo)
      ) {
        if ((e.key === " " || e.key === "p" || e.key === "P") && !mySeat.hasPassedReaction) {
          e.preventDefault();
          void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "PASS" } });
        } else if (
          (e.key === "x" || e.key === "X") &&
          (coupView.step === "BlockChallengeStep" || Boolean(coupView.pendingAction?.claimedCharacter))
        ) {
          e.preventDefault();
          void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "CHALLENGE" } });
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLobby, coupView, busy, viewerSeatNo, selectedTargetSeatNo, livingOpponents, sendRoomAction]);

  const targetSeatObj =
    selectedTargetSeatNo !== null
      ? coupView?.seats.find((s) => s.seatNo === selectedTargetSeatNo) ??
        snapshot?.seats.find((s) => s.seatNo === selectedTargetSeatNo) ??
        null
      : null;

  const mySeat =
    !isLobby && coupView
      ? coupView.seats.find((s) => s.seatNo === viewerSeatNo) ?? null
      : null;
  const myAlive = mySeat?.alive ?? false;
  const myCoins = mySeat?.coins ?? 0;
  const isMyTurn = Boolean(coupView && coupView.activeSeatNo === viewerSeatNo);
  const mustCoup = myCoins >= 10;
  const pending = coupView?.pendingAction ?? null;
  const block = coupView?.pendingBlock ?? null;
  const hasLiveRole = (ch: CoupCharacter) =>
    Boolean(mySeat?.cards.some((c) => !c.revealed && c.character === ch));

  const showTurnDock = Boolean(
    !isLobby && coupView?.step === "TurnActionStep" && myAlive && isMyTurn
  );
  const showReactionDock = Boolean(
    !isLobby &&
      coupView?.step === "ReactionWindowStep" &&
      myAlive &&
      pending &&
      pending.actorSeatNo !== viewerSeatNo
  );
  const showBlockChallengeDock = Boolean(
    !isLobby &&
      coupView?.step === "BlockChallengeStep" &&
      myAlive &&
      block &&
      block.blockerSeatNo !== viewerSeatNo
  );
  const showRematchDock = Boolean(
    !isLobby && coupView?.step === "Finished" && snapshot?.isHost
  );
  const hasBottomDock =
    showTurnDock ||
    showReactionDock ||
    showBlockChallengeDock ||
    showRematchDock;

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-0.5 sm:p-1.5"
      }`}
    >
      <div className="flex-1 min-h-0 relative w-full">
        <CoupCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={viewerSeatNo}
          playerView={coupView}
          selectedTargetSeatNo={selectedTargetSeatNo}
          onSelectSeat={(seatNo) => setSelectedTargetSeatNo(seatNo)}
          cardsRevealed={roleCardRevealed}
          onToggleCardsRevealed={() => setRoleCardRevealed((prev) => !prev)}
          hasBottomDock={hasBottomDock}
          soundEnabled={soundEnabled}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
        />

        {/* ============================================================== */}
        {/* 1. FLOATING LOBBY OVERLAY (NO SIDEBAR, FULL-BLEED CANVAS)      */}
        {/* ============================================================== */}
        {(isLobby || !coupView) && snapshot && (
          <div className="absolute inset-x-0 bottom-2 sm:bottom-5 [@media(max-height:500px)]:bottom-1 z-20 flex justify-center pointer-events-none px-2 sm:px-3">
            <div className="pointer-events-auto w-full max-w-md [@media(max-height:500px)]:max-w-2xl max-h-[82dvh] [@media(max-height:500px)]:max-h-[90dvh] overflow-y-auto rounded-2xl border border-purple-400/45 bg-slate-950/92 backdrop-blur-md p-2.5 sm:p-3.5 [@media(max-height:500px)]:p-2 shadow-2xl grid grid-cols-1 [@media(max-height:500px)]:grid-cols-2 gap-2.5">
              {/* Left/Top: Title, Readiness & Host Controls */}
              <div className="flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-400">
                    Bảng Điều Khiển Sảnh Chờ
                  </span>
                  <h2 className="text-sm font-bold text-slate-100 mt-0.5">
                    Coup: Đảo Chính ({snapshot.seats.length}/6 người chơi)
                  </h2>
                  <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                    {snapshot.configValidation.valid
                      ? "✓ Đã đủ số lượng người chơi hợp lệ, sẵn sàng bắt đầu ván đấu!"
                      : snapshot.configValidation.error ??
                        "Cần từ 3 đến 6 người chơi (hoặc thêm Bot) để bắt đầu Coup."}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 pt-1">
                  {snapshot.isHost && (
                    <>
                      <SakugaButton
                        type="button"
                        preset="pop"
                        tone="kaiju-cyan"
                        sfxWord="pon"
                        disabled={busy || snapshot.seats.length >= 6}
                        onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                        className="w-full min-h-[38px] !rounded-xl !border-[1.5px] !border-sky-500/45 !bg-sky-500/15 hover:!bg-sky-500/25 px-3 py-2 text-xs font-semibold !text-sky-200"
                      >
                        🤖 + Thêm Bot Vào Bàn
                      </SakugaButton>
                      <SakugaButton
                        type="button"
                        preset="impact"
                        tone="kaiju-gold"
                        sfxWord="don"
                        disabled={busy || !snapshot.configValidation.valid}
                        onClick={() =>
                          void sendRoomAction({ type: "START_MATCH" })
                        }
                        className="w-full min-h-[40px] !rounded-xl !border-[2px] !bg-gradient-to-r !from-amber-500 !to-orange-500 hover:!from-amber-400 hover:!to-orange-400 px-4 py-2 text-xs font-bold !text-slate-950 shadow-lg"
                      >
                        🔥 BẮT ĐẦU VÁN ĐẤU
                      </SakugaButton>
                    </>
                  )}
                  {!snapshot.isHost && snapshot.viewerSeatNo === null && (
                    <SakugaButton
                      type="button"
                      preset="pop"
                      tone="kaiju-gold"
                      sfxWord="pon"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "JOIN" })}
                      className="w-full min-h-[38px] !rounded-xl px-3 py-2 text-xs font-extrabold"
                    >
                      🪑 Ngồi Vào Bàn
                    </SakugaButton>
                  )}
                  {!snapshot.isHost && snapshot.viewerSeatNo !== null && (
                    <div className="space-y-1.5">
                      <span className="block text-[11px] text-slate-400 italic">
                        Đang chờ Chủ phòng bắt đầu ván đấu...
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void sendRoomAction({ type: "LEAVE" })}
                        className="w-full rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 transition cursor-pointer disabled:opacity-50"
                      >
                        🚪 Rời Khỏi Bàn
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right/Bottom: Seat Roster */}
              {snapshot.seats.length > 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-2 space-y-1.5 flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Danh Sách Ghế Ngồi ({snapshot.seats.length})
                    </span>
                  </div>
                  <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                    {snapshot.seats.map((seat) => {
                      const isRoomHost =
                        seat.actorId === snapshot.room.hostActorId;
                      const canRemove = snapshot.isHost && !isRoomHost;
                      return (
                        <div
                          key={seat.seatNo}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-950/80 px-2.5 py-1.5"
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold text-slate-500 shrink-0">
                              #{seat.seatNo}
                            </span>
                            <span className="text-xs font-semibold text-slate-100 truncate">
                              {seat.displayName}
                            </span>
                            {isRoomHost ? (
                              <span className="shrink-0 rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                                👑 Chủ
                              </span>
                            ) : seat.isBot ? (
                              <span className="shrink-0 rounded bg-sky-500/15 border border-sky-500/35 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                                🤖 Bot
                              </span>
                            ) : (
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  seat.connected
                                    ? "bg-emerald-400"
                                    : "bg-slate-600"
                                }`}
                              />
                            )}
                          </div>

                          {canRemove && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void sendRoomAction({
                                  type: "REMOVE_SEAT",
                                  targetSeatNo: seat.seatNo,
                                })
                              }
                              className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold transition cursor-pointer disabled:opacity-40 ${
                                seat.isBot
                                  ? "border border-slate-700 bg-slate-800 hover:bg-amber-500/20 text-slate-300"
                                  : "border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/30 text-rose-300"
                              }`}
                            >
                              {seat.isBot ? "✕ Xóa" : "Kick"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 2. COMPACT FLOATING HUD PILL WHEN WAITING / SPECTATING         */}
        {/* ============================================================== */}
        {!isLobby &&
          coupView &&
          !hasBottomDock &&
          coupView.step !== "LoseInfluenceStep" &&
          coupView.step !== "ExchangePickStep" && (
            <div className="absolute right-2 bottom-2 [@media(max-height:500px)]:right-1.5 [@media(max-height:500px)]:bottom-1.5 z-20 flex items-center gap-1.5 rounded-xl border border-slate-700/85 bg-slate-950/90 backdrop-blur-md px-2.5 py-1.5 shadow-xl text-xs">
              <span className="font-bold text-slate-300 hidden sm:inline">
                {myAlive
                  ? "Đang chờ người chơi khác..."
                  : coupView.step === "Finished"
                    ? "Trận đấu kết thúc"
                    : "Đang theo dõi"}
              </span>
              {mySeat && (
                <button
                  type="button"
                  onClick={() => setRoleCardRevealed((v) => !v)}
                  title="Phím tắt H"
                  className="rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[10.5px] font-bold text-slate-200 cursor-pointer"
                >
                  {roleCardRevealed ? "Ẩn bài" : "Xem bài"}
                </button>
              )}
              {mySeat && (
                <span className="rounded-md bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                  {myCoins} ISK
                </span>
              )}
            </div>
          )}

        {/* ============================================================== */}
        {/* 3. FLOATING BOTTOM ACTION / REACTION / REMATCH DOCK            */}
        {/* ============================================================== */}
        {!isLobby && coupView && hasBottomDock && (
          <div className="absolute inset-x-0 bottom-1.5 sm:bottom-2 [@media(max-height:500px)]:bottom-1 z-20 flex justify-center px-1.5 sm:px-3 pointer-events-none">
            <div className="pointer-events-auto w-full max-w-3xl max-h-[42dvh] [@media(max-height:500px)]:max-h-[44dvh] overflow-y-auto rounded-2xl border border-purple-400/50 bg-slate-950/92 backdrop-blur-md p-2 sm:p-2.5 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1 shadow-2xl space-y-1.5 [@media(max-height:500px)]:space-y-1">
              {/* Top Strip: Status + Target Selector Chips + Hide/Show Cards + Coins */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800 pb-1.5 [@media(max-height:500px)]:pb-1">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-300 shrink-0">
                    {showRematchDock
                      ? "🏆 Kết thúc"
                      : showTurnDock
                        ? "👑 Lượt bạn"
                        : showReactionDock
                          ? "⚡ Phản ứng"
                          : "🛡️ Phản ứng chặn"}
                  </span>

                  {showTurnDock && livingOpponents.length > 0 && (
                    <div className="flex flex-nowrap sm:flex-wrap items-center gap-1 overflow-x-auto max-w-full pb-0.5">
                      <span className="text-[10px] font-bold text-slate-400 shrink-0">
                        Mục tiêu:
                      </span>
                      {livingOpponents.map((opp) => {
                        const active = selectedTargetSeatNo === opp.seatNo;
                        const aliveCards = opp.cards.filter(
                          (c) => !c.revealed
                        ).length;
                        return (
                          <button
                            key={opp.seatNo}
                            type="button"
                            onClick={() => setSelectedTargetSeatNo(opp.seatNo)}
                            className={`shrink-0 rounded-lg border px-1.5 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                              active
                                ? "border-sky-400 bg-sky-500/25 text-sky-100"
                                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                            }`}
                          >
                            {opp.displayName} ({opp.coins}🪙,{aliveCards}♥)
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {!showTurnDock && coupView.lastChallengeBannerVi && (
                    <span className="text-[11px] text-slate-200 truncate">
                      {coupView.lastChallengeBannerVi}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {mySeat && (
                    <button
                      type="button"
                      onClick={() => setRoleCardRevealed((v) => !v)}
                      title="Phím tắt H"
                      className="rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-200 cursor-pointer"
                    >
                      {roleCardRevealed ? "Ẩn bài" : "Xem bài"}
                    </button>
                  )}
                  {mySeat && (
                    <span className="rounded-md bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      {myCoins} ISK
                    </span>
                  )}
                </div>
              </div>

              {showTurnDock && mustCoup && (
                <div className="rounded-lg border border-rose-500/60 bg-rose-950/55 px-2.5 py-1 text-[11px] font-bold text-rose-200">
                  ⚠️ Bạn đang giữ {myCoins} xu (≥10 xu) — Bắt buộc phải Đảo Chính!
                </div>
              )}

              {/* 1. TurnActionStep Grid */}
              {showTurnDock && (
                <div className="grid grid-cols-2 sm:grid-cols-4 [@media(max-height:500px)]:grid-cols-4 gap-1.5 [@media(max-height:500px)]:gap-1 [&>button]:min-h-[34px] [&>button]:py-1.5 [@media(max-height:500px)]:[&>button]:min-h-[28px] [@media(max-height:500px)]:[&>button]:py-0.5">
                  {!mustCoup && (
                    <>
                      <SakugaButton
                        type="button"
                        preset="click"
                        tone="kaiju-ink"
                        sfxWord={null}
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({
                            type: "MATCH_COMMAND",
                            command: {
                              type: "DECLARE_ACTION",
                              action: "INCOME",
                            },
                          })
                        }
                        className="flex items-center justify-center gap-1.5 !rounded-xl !border !border-slate-700 !bg-slate-800 hover:!bg-slate-700 px-2 py-1.5 text-[11px] font-bold !text-slate-100 min-h-[34px]"
                      >
                        <CoupActionIconCanvas kind="INCOME" size={16} />
                        <span className="truncate">+1 Thu Nhập</span>
                      </SakugaButton>

                      <SakugaButton
                        type="button"
                        preset="pop"
                        tone="kaiju-gold"
                        sfxWord={null}
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({
                            type: "MATCH_COMMAND",
                            command: {
                              type: "DECLARE_ACTION",
                              action: "FOREIGN_AID",
                            },
                          })
                        }
                        className="flex items-center justify-center gap-1.5 !rounded-xl !border !border-amber-500/45 !bg-amber-500/15 hover:!bg-amber-500/25 px-2 py-1.5 text-[11px] font-bold !text-amber-200 min-h-[34px]"
                      >
                        <CoupActionIconCanvas kind="FOREIGN_AID" size={16} />
                        <span className="truncate">+2 Viện Trợ</span>
                      </SakugaButton>

                      <SakugaButton
                        type="button"
                        preset="pop"
                        tone="accent"
                        sfxWord="pon"
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({
                            type: "MATCH_COMMAND",
                            command: { type: "DECLARE_ACTION", action: "TAX" },
                          })
                        }
                        className="flex items-center justify-between gap-1 !rounded-xl !border !border-pink-500/50 !bg-pink-600/20 hover:!bg-pink-600/35 px-2 py-1.5 text-[11px] font-bold !text-pink-100 min-h-[34px]"
                      >
                        <span className="flex items-center gap-1 min-w-0">
                          <CoupActionIconCanvas kind="Duke" size={16} />
                          <span className="truncate">Thu Thuế (+3)</span>
                        </span>
                        {hasLiveRole("Duke") && (
                          <span className="shrink-0 rounded bg-emerald-500/30 px-1 py-0.5 text-[8.5px] font-black text-emerald-100">
                            Thật✓
                          </span>
                        )}
                      </SakugaButton>

                      <SakugaButton
                        type="button"
                        preset="impact"
                        tone="kaiju-ink"
                        sfxWord="zuza"
                        disabled={
                          busy ||
                          myCoins < 3 ||
                          !targetSeatObj ||
                          targetSeatObj.seatNo === viewerSeatNo
                        }
                        onClick={() =>
                          void sendRoomAction({
                            type: "MATCH_COMMAND",
                            command: {
                              type: "DECLARE_ACTION",
                              action: "ASSASSINATE",
                              targetSeatNo: selectedTargetSeatNo,
                            },
                          })
                        }
                        className="flex items-center justify-between gap-1 !rounded-xl !border !border-slate-500/60 !bg-slate-800/90 hover:!bg-slate-700 px-2 py-1.5 text-[11px] font-bold !text-slate-100 min-h-[34px]"
                      >
                        <span className="flex items-center gap-1 min-w-0">
                          <CoupActionIconCanvas kind="Assassin" size={16} />
                          <span className="truncate">Ám Sát (-3)</span>
                        </span>
                        {hasLiveRole("Assassin") && (
                          <span className="shrink-0 rounded bg-emerald-500/30 px-1 py-0.5 text-[8.5px] font-black text-emerald-100">
                            Thật✓
                          </span>
                        )}
                      </SakugaButton>

                      <SakugaButton
                        type="button"
                        preset="swish"
                        tone="uno-green"
                        sfxWord="shu"
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({
                            type: "MATCH_COMMAND",
                            command: {
                              type: "DECLARE_ACTION",
                              action: "EXCHANGE",
                            },
                          })
                        }
                        className="flex items-center justify-between gap-1 !rounded-xl !border !border-lime-500/50 !bg-lime-600/20 hover:!bg-lime-600/35 px-2 py-1.5 text-[11px] font-bold !text-lime-100 min-h-[34px]"
                      >
                        <span className="flex items-center gap-1 min-w-0">
                          <CoupActionIconCanvas kind="Ambassador" size={16} />
                          <span className="truncate">Đổi Bài</span>
                        </span>
                        {hasLiveRole("Ambassador") && (
                          <span className="shrink-0 rounded bg-emerald-500/30 px-1 py-0.5 text-[8.5px] font-black text-emerald-100">
                            Thật✓
                          </span>
                        )}
                      </SakugaButton>

                      <SakugaButton
                        type="button"
                        preset="click"
                        tone="kaiju-cyan"
                        sfxWord="kachi"
                        disabled={
                          busy ||
                          !targetSeatObj ||
                          targetSeatObj.seatNo === viewerSeatNo
                        }
                        onClick={() =>
                          void sendRoomAction({
                            type: "MATCH_COMMAND",
                            command: {
                              type: "DECLARE_ACTION",
                              action: "STEAL",
                              targetSeatNo: selectedTargetSeatNo,
                            },
                          })
                        }
                        className="flex items-center justify-between gap-1 !rounded-xl !border !border-sky-500/50 !bg-sky-600/20 hover:!bg-sky-600/35 px-2 py-1.5 text-[11px] font-bold !text-sky-100 min-h-[34px]"
                      >
                        <span className="flex items-center gap-1 min-w-0">
                          <CoupActionIconCanvas kind="Captain" size={16} />
                          <span className="truncate">Cướp (+2)</span>
                        </span>
                        {hasLiveRole("Captain") && (
                          <span className="shrink-0 rounded bg-emerald-500/30 px-1 py-0.5 text-[8.5px] font-black text-emerald-100">
                            Thật✓
                          </span>
                        )}
                      </SakugaButton>
                    </>
                  )}

                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="kaiju-gold"
                    sfxWord="don"
                    disabled={
                      busy ||
                      myCoins < 7 ||
                      !targetSeatObj ||
                      targetSeatObj.seatNo === viewerSeatNo
                    }
                    onClick={() =>
                      void sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: {
                          type: "DECLARE_ACTION",
                          action: "COUP",
                          targetSeatNo: selectedTargetSeatNo,
                        },
                      })
                    }
                    className={`${
                      mustCoup ? "col-span-full" : "col-span-2"
                    } flex items-center justify-center gap-1.5 !rounded-xl !border-[2px] !bg-gradient-to-r !from-amber-500 !to-red-500 hover:!from-amber-400 hover:!to-red-400 px-3 py-1.5 text-[11.5px] font-extrabold !text-slate-950 shadow min-h-[34px]`}
                  >
                    <CoupActionIconCanvas kind="COUP" size={16} />
                    <span className="truncate">
                      Đảo Chính (-7 xu)
                      {targetSeatObj ? ` → ${targetSeatObj.displayName}` : ""}
                    </span>
                  </SakugaButton>
                </div>
              )}

              {/* 2. ReactionWindowStep */}
              {showReactionDock && pending && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {pending.claimedCharacter && (
                    <SakugaButton
                      type="button"
                      preset="impact"
                      tone="kaiju-crimson"
                      sfxWord="don"
                      disabled={busy}
                      onClick={() =>
                        void sendRoomAction({
                          type: "MATCH_COMMAND",
                          command: { type: "CHALLENGE" },
                        })
                      }
                      className="flex items-center justify-center gap-1.5 !rounded-xl !bg-rose-600 hover:!bg-rose-500 px-3 py-1.5 text-xs font-bold !text-white min-h-[36px]"
                    >
                      <CoupActionIconCanvas kind="CHALLENGE" size={16} />
                      <span>
                        Bắt Bài (Không tin có{" "}
                        {COUP_CHARACTER_META[pending.claimedCharacter].titleVi}!)
                      </span>
                    </SakugaButton>
                  )}

                  {pending.type === "FOREIGN_AID" && (
                    <SakugaButton
                      type="button"
                      preset="pop"
                      tone="accent"
                      sfxWord="kachi"
                      disabled={busy}
                      onClick={() =>
                        void sendRoomAction({
                          type: "MATCH_COMMAND",
                          command: { type: "BLOCK", character: "Duke" },
                        })
                      }
                      className="flex items-center gap-1.5 !rounded-xl !bg-pink-600 hover:!bg-pink-500 px-3 py-1.5 text-xs font-bold !text-white min-h-[36px]"
                    >
                      <CoupActionIconCanvas kind="Duke" size={18} />
                      <span>Chặn Viện Trợ (Duke)</span>
                      {hasLiveRole("Duke") && (
                        <span className="rounded bg-emerald-500/30 px-1 py-0.5 text-[9px] font-black text-emerald-100">
                          Thật✓
                        </span>
                      )}
                    </SakugaButton>
                  )}

                  {pending.type === "ASSASSINATE" &&
                    pending.targetSeatNo === viewerSeatNo && (
                      <SakugaButton
                        type="button"
                        preset="pop"
                        tone="kaiju-crimson"
                        sfxWord="kachi"
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({
                            type: "MATCH_COMMAND",
                            command: { type: "BLOCK", character: "Contessa" },
                          })
                        }
                        className="flex items-center gap-1.5 !rounded-xl !bg-red-600 hover:!bg-red-500 px-3 py-1.5 text-xs font-bold !text-white min-h-[36px]"
                      >
                        <CoupActionIconCanvas kind="Contessa" size={18} />
                        <span>Chặn Ám Sát (Contessa)</span>
                        {hasLiveRole("Contessa") && (
                          <span className="rounded bg-emerald-500/30 px-1 py-0.5 text-[9px] font-black text-emerald-100">
                            Thật✓
                          </span>
                        )}
                      </SakugaButton>
                    )}

                  {pending.type === "STEAL" &&
                    pending.targetSeatNo === viewerSeatNo && (
                      <>
                        <SakugaButton
                          type="button"
                          preset="pop"
                          tone="kaiju-cyan"
                          sfxWord="kachi"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "MATCH_COMMAND",
                              command: { type: "BLOCK", character: "Captain" },
                            })
                          }
                          className="flex items-center gap-1.5 !rounded-xl !bg-sky-600 hover:!bg-sky-500 px-3 py-1.5 text-xs font-bold !text-white min-h-[36px]"
                        >
                          <CoupActionIconCanvas kind="Captain" size={18} />
                          <span>Chặn Cướp (Captain)</span>
                          {hasLiveRole("Captain") && (
                            <span className="rounded bg-emerald-500/30 px-1 py-0.5 text-[9px] font-black text-emerald-100">
                              Thật✓
                            </span>
                          )}
                        </SakugaButton>
                        <SakugaButton
                          type="button"
                          preset="pop"
                          tone="uno-green"
                          sfxWord="kachi"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "MATCH_COMMAND",
                              command: {
                                type: "BLOCK",
                                character: "Ambassador",
                              },
                            })
                          }
                          className="flex items-center gap-1.5 !rounded-xl !bg-lime-600 hover:!bg-lime-500 px-3 py-1.5 text-xs font-bold !text-slate-950 min-h-[36px]"
                        >
                          <CoupActionIconCanvas kind="Ambassador" size={18} />
                          <span>Chặn Cướp (Ambassador)</span>
                          {hasLiveRole("Ambassador") && (
                            <span className="rounded bg-emerald-900/80 px-1 py-0.5 text-[9px] font-black text-emerald-100">
                              Thật✓
                            </span>
                          )}
                        </SakugaButton>
                      </>
                    )}

                  <SakugaButton
                    type="button"
                    preset="quiet"
                    tone="kaiju-ink"
                    sfxWord={null}
                    disabled={busy || mySeat?.hasPassedReaction}
                    onClick={() =>
                      void sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: { type: "PASS" },
                      })
                    }
                    className="flex items-center justify-center gap-1.5 !rounded-xl !border !border-slate-700 !bg-slate-800 hover:!bg-slate-700 px-3.5 py-1.5 text-xs font-semibold !text-slate-200 min-h-[36px]"
                  >
                    <CoupActionIconCanvas kind="PASS" size={16} />
                    <span>
                      {mySeat?.hasPassedReaction
                        ? "Đã cho qua"
                        : "Cho Qua (Space)"}
                    </span>
                  </SakugaButton>
                </div>
              )}

              {/* 3. BlockChallengeStep */}
              {showBlockChallengeDock && block && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="kaiju-crimson"
                    sfxWord="don"
                    disabled={busy}
                    onClick={() =>
                      void sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: { type: "CHALLENGE" },
                      })
                    }
                    className="flex items-center justify-center gap-1.5 !rounded-xl !bg-rose-600 hover:!bg-rose-500 px-3 py-1.5 text-xs font-bold !text-white min-h-[36px]"
                  >
                    <CoupActionIconCanvas kind="CHALLENGE" size={16} />
                    <span>
                      Bắt Bài Cú Chặn (Không tin có{" "}
                      {COUP_CHARACTER_META[block.claimedCharacter].titleVi}!)
                    </span>
                  </SakugaButton>
                  <SakugaButton
                    type="button"
                    preset="quiet"
                    tone="kaiju-ink"
                    sfxWord={null}
                    disabled={busy || mySeat?.hasPassedReaction}
                    onClick={() =>
                      void sendRoomAction({
                        type: "MATCH_COMMAND",
                        command: { type: "PASS" },
                      })
                    }
                    className="flex items-center justify-center gap-1.5 !rounded-xl !border !border-slate-700 !bg-slate-800 hover:!bg-slate-700 px-3.5 py-1.5 text-xs font-semibold !text-slate-200 min-h-[36px]"
                  >
                    <CoupActionIconCanvas kind="PASS" size={16} />
                    <span>
                      {mySeat?.hasPassedReaction
                        ? "Đã chấp nhận"
                        : "Chấp nhận bị Chặn"}
                    </span>
                  </SakugaButton>
                </div>
              )}

              {/* 4. Finished / Rematch */}
              {showRematchDock && (
                <SakugaButton
                  type="button"
                  preset="impact"
                  tone="kaiju-gold"
                  sfxWord="don"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "REMATCH" })}
                  className="w-full !rounded-xl !bg-gradient-to-r !from-amber-500 !to-orange-500 hover:!from-amber-400 hover:!to-orange-400 px-4 py-2 text-xs font-bold !text-slate-950 shadow-lg min-h-[38px]"
                >
                  🔄 Chơi Ván Mới (Về Sảnh Chờ)
                </SakugaButton>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function CoupConfigContent() {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
        <p className="font-bold text-amber-300">
          Bộ Bài Triều Đình (15 Lá • 5 Nhân vật x 3)
        </p>
        {COUP_CHARACTERS.map((ch) => {
          const meta = COUP_CHARACTER_META[ch];
          return (
            <div
              key={ch}
              className="rounded-lg border border-slate-800/80 bg-slate-900/70 p-2 flex items-center justify-between gap-2"
            >
              <div>
                <p className="font-bold text-slate-100">{meta.nameVi}</p>
                <p className="text-[11px] text-slate-400">
                  Chủ động: {meta.actionVi} • Chặn: {meta.blockVi}
                </p>
              </div>
              <span className="font-mono font-bold text-amber-300">3 lá</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CoupRulesContent() {
  return (
    <>
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-1.5 leading-relaxed text-slate-300">
        <p className="font-bold text-amber-300 text-xs">
          1. Mục tiêu & Khởi đầu ván đấu
        </p>
        <p>
          • Bộ bài Triều đình gồm <strong>15 lá bài</strong> (5 Nhân vật × 3 lá
          mỗi nhân vật). Khi bắt đầu, mỗi người chơi nhận{" "}
          <strong>2 lá bài úp</strong> (Quyền lực / Influence) và{" "}
          <strong>2 đồng xu 1 ISK</strong>.
        </p>
        <p>
          • Mỗi khi mất 1 Quyền lực, bạn phải chọn{" "}
          <strong>lật ngửa 1 lá bài</strong>. Ai mất cả 2 lá bài sẽ bị loại.
          Người cuối cùng còn lá bài úp trên bàn là người chiến thắng!
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/75 overflow-hidden">
        <div className="bg-slate-900/90 px-3.5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-1">
          <span className="font-extrabold text-amber-300 uppercase tracking-wider">
            2. Bảng Tham Chiếu Hành Động (PLAY — Take One Action)
          </span>
          <span className="text-[11px] text-rose-300 font-semibold">
            * Có từ 10+ xu bắt buộc phải Đảo Chính (Coup)
          </span>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[520px] divide-y divide-slate-800/80">
            <div className="grid grid-cols-12 gap-2 px-3.5 py-2 bg-slate-900/40 font-bold text-[11px] uppercase tracking-wider text-slate-400">
              <div className="col-span-3">Nhân vật</div>
              <div className="col-span-3">Hành động</div>
              <div className="col-span-3">Hiệu ứng</div>
              <div className="col-span-3">Chặn (Counter)</div>
            </div>

            {(
              [
                {
                  icon: "INCOME" as const,
                  action: "Income (Thu Nhập)",
                  effect: "Lấy +1 xu từ Kho Bạc",
                  counter: "✕ Không thể chặn / bắt bài",
                },
                {
                  icon: "FOREIGN_AID" as const,
                  action: "Foreign Aid (Viện Trợ)",
                  effect: "Lấy +2 xu từ Kho Bạc",
                  counter: "Bị chặn bởi Duke",
                },
                {
                  icon: "COUP" as const,
                  action: "Coup (Đảo Chính)",
                  effect: "Trả 7 xu • Chọn 1 người mất ngay 1 lá bài",
                  counter: "✕ Không thể chặn / bắt bài",
                },
              ] as const
            ).map((g) => (
              <div
                key={g.action}
                className="grid grid-cols-12 gap-2 px-3.5 py-2.5 items-center text-slate-200"
              >
                <div className="col-span-3 flex items-center gap-2 text-slate-400 font-mono">
                  <CoupActionIconCanvas kind={g.icon} size={20} />
                  <span>— Chung —</span>
                </div>
                <div className="col-span-3 font-bold text-slate-100">
                  {g.action}
                </div>
                <div className="col-span-3 text-slate-300">{g.effect}</div>
                <div className="col-span-3 text-slate-400">{g.counter}</div>
              </div>
            ))}

            {(
              [
                {
                  char: "Duke" as const,
                  badgeBg: "bg-pink-700/85 border-pink-500/60 text-white",
                  action: "Tax (Thu Thuế)",
                  effect: "Lấy +3 xu từ Kho Bạc",
                  counter: "Chặn Foreign Aid (Viện Trợ)",
                },
                {
                  char: "Assassin" as const,
                  badgeBg: "bg-slate-700/90 border-slate-500/60 text-white",
                  action: "Assassinate (Ám Sát)",
                  effect: "Trả 3 xu • Chọn 1 người mất 1 lá bài",
                  counter: "✕ Không có kỹ năng chặn",
                },
                {
                  char: "Ambassador" as const,
                  badgeBg: "bg-lime-500/85 border-lime-300/70 text-slate-950",
                  action: "Exchange (Đổi Bài)",
                  effect:
                    "Rút 2 lá từ Bộ bài, chọn lá giữ lại rồi trả 2 lá về Bộ bài",
                  counter: "Chặn Steal (Cướp Xu)",
                },
                {
                  char: "Captain" as const,
                  badgeBg: "bg-sky-600/85 border-sky-400/60 text-white",
                  action: "Steal (Cướp Xu)",
                  effect: "Cướp tối đa 2 xu từ 1 người chơi khác",
                  counter: "Chặn Steal (Cướp Xu)",
                },
                {
                  char: "Contessa" as const,
                  badgeBg: "bg-red-700/85 border-red-500/60 text-white",
                  action: "✕ Không có",
                  effect: "✕",
                  counter: "Chặn Assassinate (Ám Sát)",
                },
              ] as const
            ).map((row) => (
              <div
                key={row.char}
                className="grid grid-cols-12 gap-2 px-3.5 py-2.5 items-center"
              >
                <div className="col-span-3">
                  <div
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 font-extrabold ${row.badgeBg}`}
                  >
                    <CoupActionIconCanvas kind={row.char} size={20} />
                    <span>{row.char}</span>
                  </div>
                </div>
                <div className="col-span-3 font-bold text-slate-100">
                  {row.action}
                </div>
                <div className="col-span-3 text-slate-300">{row.effect}</div>
                <div className="col-span-3 text-amber-200 font-medium">
                  {row.counter}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2 leading-relaxed text-slate-300">
        <p className="font-bold text-amber-300 text-xs">
          3. Luật Nói Dối (Bluff), Bắt Bài (Challenge) & Mất 2 Lá Cùng Lúc
        </p>
        <p>
          • <strong>Quyền nói dối</strong>: Bạn có thể tuyên bố thực hiện hành
          động hoặc chặn bằng bất kỳ Nhân vật nào dù trên tay có thật hay không.
        </p>
        <p>
          • <strong>Bắt bài (Challenge)</strong>: Khi một người tuyên bố Nhân
          vật (để hành động hoặc chặn), bất kỳ người chơi nào khác cũng có thể
          bấm <strong>Bắt Bài</strong>:
        </p>
        <p className="pl-3">
          – Nếu người bị bắt bài <strong>nói dối</strong> (không có lá đó):
          Người nói dối mất 1 lá bài và hành động/cú chặn bị huỷ ngay lập tức.
        </p>
        <p className="pl-3">
          – Nếu người bị bắt bài <strong>có thật</strong> lá đó: Người bắt bài
          sai phải mất 1 lá bài! Người có thật sẽ trả lá bài vừa lộ về Bộ bài,
          rút 1 lá mới và hành động/cú chặn vẫn được thực thi.
        </p>
        <p>
          • <strong>Nguy cơ mất 2 lá bài cùng lúc</strong>: Nếu bạn bị Sát Thủ
          Ám Sát mà cố tình <strong>Bắt bài sai</strong> (họ có Sát Thủ thật)
          hoặc <strong>Nói dối có Contessa để chặn rồi bị lật tẩy</strong>, bạn
          sẽ mất 1 lá vì thua Bắt bài + 1 lá vì đòn Ám Sát vẫn giáng xuống (tổng
          cộng mất cả 2 lá bài)!
        </p>
      </div>
    </>
  );
}
