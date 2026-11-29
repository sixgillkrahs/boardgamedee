"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type {
  DixitConfig,
  DixitPhaseTimerSec,
  DixitPlayerView,
} from "@/cartridges/dixit";
import {
  DIXIT_RABBIT_STYLES,
  DIXIT_WIN_SCORE,
  getDixitCardDef,
} from "@/cartridges/dixit/data";
import { drawDixitCard } from "@/canvas/dixit-art";
import {
  getDixitCardCssStyle,
  preloadDixitAtlases,
  subscribeDixitAtlas,
} from "@/canvas/dixit-atlas";
import { DixitCanvas, type DixitZoomMeta } from "@/components/dixit-canvas";
import type {
  GameConfigModalProps,
  GameRoomModuleProps,
} from "@/components/rooms/types";

/**
 * Renders a razor-sharp Dixit card preview in React modals/drawers
 * (uses real WebP sprite sheet if present, otherwise renders crisp procedural Canvas art).
 */
function DixitCardPreview({
  cardId,
  width,
  height,
  className = "",
}: {
  cardId: string;
  width: number;
  height: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [atlasTick, setAtlasTick] = useState(0);

  useEffect(() => {
    preloadDixitAtlases();
    return subscribeDixitAtlas(() => setAtlasTick((t) => t + 1));
  }, []);

  const cssSprite = useMemo(
    () => getDixitCardCssStyle(cardId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cardId, atlasTick]
  );

  useEffect(() => {
    if (cssSprite) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    drawDixitCard(ctx, cardId, 0, 0, width, height);
  }, [cardId, width, height, cssSprite]);

  if (cssSprite) {
    return (
      <div
        className={`rounded-xl border border-amber-200/40 bg-indigo-950 shadow-xl ${className}`}
        style={{
          width,
          height,
          ...cssSprite,
          backgroundRepeat: "no-repeat",
        }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block rounded-xl shadow-xl ${className}`}
    />
  );
}

export function DixitRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  sendRoomAction,
}: GameRoomModuleProps) {
  const view = snapshot?.playerView as DixitPlayerView | null | undefined;
  const isHost = Boolean(snapshot?.isHost);
  const viewerSeat = snapshot?.viewerSeatNo ?? null;

  const [selectedHandCardIds, setSelectedHandCardIds] = useState<string[]>([]);
  const [clueInput, setClueInput] = useState("");
  const [selectedVoteSlotNo, setSelectedVoteSlotNo] = useState<number | null>(
    null
  );
  const [zoomMeta, setZoomMeta] = useState<DixitZoomMeta | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Reset local selections whenever step or round changes
  const phaseKey = view ? `${view.roundNo}_${view.step}` : "lobby";
  useEffect(() => {
    setSelectedHandCardIds([]);
    setSelectedVoteSlotNo(null);
    if (view?.step !== "StorytellerClueStep") {
      setClueInput("");
    }
  }, [phaseKey, view?.step]);

  // Live countdown ticker when phase timer is enabled
  useEffect(() => {
    if (!snapshot?.phaseDeadlineMs) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [snapshot?.phaseDeadlineMs]);

  const remainingSec = useMemo(() => {
    if (!snapshot?.phaseDeadlineMs) return null;
    const ms = snapshot.phaseDeadlineMs - nowMs;
    return Math.max(0, Math.ceil(ms / 1000));
  }, [snapshot?.phaseDeadlineMs, nowMs]);

  // Close zoom lightbox on Escape
  useEffect(() => {
    if (!zoomMeta) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomMeta(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomMeta]);

  const sendMatchCommand = async (command: Record<string, unknown>) => {
    await sendRoomAction({ type: "MATCH_COMMAND", command });
  };

  // ==================== LOBBY VIEW ====================
  if (isLobby || !view) {
    const seats = snapshot?.seats ?? [];
    const cfg = (snapshot?.room.config as Partial<DixitConfig> | undefined) ?? {
      phaseTimerSec: 0,
    };
    const currentTimer: DixitPhaseTimerSec =
      cfg.phaseTimerSec === 60 || cfg.phaseTimerSec === 90
        ? cfg.phaseTimerSec
        : 0;
    const isSeated = viewerSeat !== null;
    const canStart =
      isHost && seats.length >= 3 && seats.length <= 6 && !busy;

    return (
      <div
        className="relative flex-1 min-h-0 overflow-hidden bg-cover bg-no-repeat"
        style={{
          backgroundImage: "url('/sprites/dixit/lobby-bg.webp')",
          backgroundPosition: "center 62%",
        }}
      >
        {/* Warm twilight scrim scoped strictly inside the Lobby viewport */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/55 via-slate-950/38 to-slate-950/75" />
        <div className="relative z-10 h-full overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-4xl space-y-5">
          {/* Hero Lobby Header */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-300/35 bg-slate-950/65 backdrop-blur-md p-5 sm:p-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/35 bg-amber-400/10 px-3 py-0.5 text-[11px] font-bold text-amber-200">
                  Dixit Classic • 3-6 Người Chơi • Đường Chạy Thỏ 0-30
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-50">
                  Phòng Kể Chuyện Dixit
                </h1>
                <p className="text-xs sm:text-sm text-indigo-200/85 max-w-xl leading-relaxed">
                  Mỗi lượt một Người kể chuyện chọn lá tranh siêu thực và đưa ra
                  gợi ý mơ hồ vừa đủ để một phần người chơi đoán đúng. Hỗ trợ
                  luật 3 người nộp 2 lá mồi chuẩn hộp gốc và Bot thông minh theo
                  chủ đề.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {!isSeated ? (
                  <button
                    type="button"
                    disabled={busy || seats.length >= 6}
                    onClick={() => void sendRoomAction({ type: "JOIN" })}
                    className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition cursor-pointer"
                  >
                    Vào ghế chơi
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "LEAVE" })}
                    className="rounded-xl border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 px-3.5 py-2 text-xs font-bold text-rose-200 transition cursor-pointer"
                  >
                    Rời ghế
                  </button>
                )}

                {isHost && (
                  <>
                    <button
                      type="button"
                      disabled={busy || seats.length >= 6}
                      onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                      className="rounded-xl border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-45 px-3.5 py-2 text-xs font-bold text-sky-200 transition cursor-pointer"
                    >
                      + Thêm Bot
                    </button>
                    <button
                      type="button"
                      disabled={!canStart}
                      onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                      className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 px-5 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition cursor-pointer"
                    >
                      Bắt đầu ván ({seats.length}/6)
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Seat Roster (3..6 Wooden Rabbits) */}
          <div className="rounded-2xl border border-amber-200/25 bg-slate-950/65 backdrop-blur-md p-4 sm:p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-amber-100">
                Danh sách người chơi ({seats.length}/6 ghế — tối thiểu 3 ghế)
              </h2>
              <span className="text-[11px] text-indigo-300/80">
                {seats.length === 3
                  ? "Chế độ 3 người: tay 7 lá, mỗi người đoán nộp 2 lá mồi"
                  : "Chế độ 4-6 người: tay 6 lá, mỗi người đoán nộp 1 lá mồi"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {DIXIT_RABBIT_STYLES.map((style, idx) => {
                const seat = seats[idx];
                return (
                  <div
                    key={style.seatIndex}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition ${
                      seat
                        ? "border-indigo-400/30 bg-indigo-950/55"
                        : "border-slate-800 bg-slate-900/40 opacity-65"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-full border-2 border-slate-950 shadow shrink-0"
                        style={{
                          background: `radial-gradient(circle at 30% 30%, ${style.lightHex}, ${style.colorHex})`,
                        }}
                        title={style.nameVi}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {seat ? seat.displayName : `Ghế trống #${idx + 1}`}
                        </div>
                        <div className="text-[10px] text-indigo-300/80 flex items-center gap-1.5">
                          <span>{style.nameVi}</span>
                          {seat?.isBot && (
                            <span className="rounded bg-sky-500/20 px-1.5 py-0.2 text-sky-300 font-semibold">
                              BOT
                            </span>
                          )}
                          {seat &&
                            snapshot?.room.hostActorId === seat.actorId && (
                              <span className="rounded bg-amber-400/20 px-1.5 py-0.2 text-amber-200 font-semibold">
                                Chủ phòng
                              </span>
                            )}
                        </div>
                      </div>
                    </div>

                    {isHost &&
                      seat &&
                      seat.actorId !== snapshot?.room.hostActorId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "REMOVE_SEAT",
                              targetSeatNo: seat.seatNo,
                            })
                          }
                          className="rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/25 px-2 py-1 text-[10px] font-bold text-rose-200 cursor-pointer"
                        >
                          Xóa
                        </button>
                      )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Timer Config in Lobby */}
          <div className="rounded-2xl border border-amber-200/25 bg-slate-950/65 backdrop-blur-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
            <div>
              <h3 className="text-sm font-bold text-amber-100">
                Đồng hồ giới hạn thời gian mỗi pha
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Mặc định Tắt để thoải mái suy nghĩ câu gợi ý cùng bạn bè. Hết
                giờ hệ thống tự chọn nước hợp lệ.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {([0, 60, 90] as const).map((sec) => {
                const active = currentTimer === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost || busy}
                    onClick={() =>
                      void sendRoomAction({
                        type: "UPDATE_CONFIG",
                        config: { phaseTimerSec: sec },
                      })
                    }
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer disabled:cursor-default ${
                      active
                        ? "border-amber-300 bg-amber-400/20 text-amber-200"
                        : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {sec === 0 ? "Tắt (Thoải mái)" : `${sec} giây/pha`}
                  </button>
                );
              })}
            </div>
          </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== ACTIVE MATCH VIEW ====================
  const isStoryteller =
    viewerSeat !== null && viewerSeat === view.storytellerSeatNo;
  const myPlayer = view.players.find((p) => p.seatNo === viewerSeat) ?? null;
  const storytellerPlayer =
    view.players.find((p) => p.seatNo === view.storytellerSeatNo) ?? null;

  const handleSelectHandCard = (cardId: string) => {
    if (view.step === "StorytellerClueStep" && isStoryteller) {
      setSelectedHandCardIds((prev) => (prev[0] === cardId ? [] : [cardId]));
      return;
    }
    if (
      view.step === "SubmitDecoysStep" &&
      viewerSeat !== null &&
      !isStoryteller &&
      view.mySubmittedCardIds.length === 0
    ) {
      setSelectedHandCardIds((prev) => {
        if (prev.includes(cardId)) {
          return prev.filter((id) => id !== cardId);
        }
        if (view.decoysRequired === 1) {
          return [cardId];
        }
        if (prev.length >= view.decoysRequired) {
          return [...prev.slice(1), cardId];
        }
        return [...prev, cardId];
      });
    }
  };

  const handleSelectTableSlot = (slotNo: number) => {
    if (
      view.step !== "VotingStep" ||
      viewerSeat === null ||
      isStoryteller ||
      view.myVoteSlotNo !== null
    ) {
      return;
    }
    const card = view.tableCards.find((c) => c.slotNo === slotNo);
    if (!card || card.isMine) return;
    setSelectedVoteSlotNo((prev) => (prev === slotNo ? null : slotNo));
  };

  const canSubmitClue =
    view.step === "StorytellerClueStep" &&
    isStoryteller &&
    selectedHandCardIds.length === 1 &&
    clueInput.trim().length > 0 &&
    !busy;

  const canSubmitDecoy =
    view.step === "SubmitDecoysStep" &&
    viewerSeat !== null &&
    !isStoryteller &&
    view.mySubmittedCardIds.length === 0 &&
    selectedHandCardIds.length === view.decoysRequired &&
    !busy;

  const canCastVote =
    view.step === "VotingStep" &&
    viewerSeat !== null &&
    !isStoryteller &&
    view.myVoteSlotNo === null &&
    selectedVoteSlotNo !== null &&
    !busy;

  const stepTitleVi: Record<DixitPlayerView["step"], string> = {
    StorytellerClueStep: "Kể chuyện",
    SubmitDecoysStep: "Nộp bài mồi",
    VotingStep: "Bỏ phiếu",
    RoundRevealStep: "Công bố & Cộng điểm",
    GameOverStep: "Tổng kết trận",
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col bg-[#0b1026] overflow-hidden">
      {/* Compact Top Player Status Strip */}
      <div className="shrink-0 border-b border-indigo-400/20 bg-slate-950/85 px-2.5 sm:px-3.5 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="shrink-0 rounded-lg border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-200">
            Vòng {view.roundNo} • {stepTitleVi[view.step]}
          </span>

          {remainingSec !== null && (
            <span
              className={`shrink-0 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${
                remainingSec <= 12
                  ? "border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse"
                  : "border-sky-400/35 bg-sky-500/15 text-sky-200"
              }`}
            >
              {remainingSec}s
            </span>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {view.players.map((p) => {
              const statusBadge =
                view.step === "StorytellerClueStep"
                  ? p.isStoryteller
                    ? "Đang kể"
                    : "Chờ"
                  : view.step === "SubmitDecoysStep"
                    ? p.isStoryteller
                      ? "Kể chuyện"
                      : p.hasSubmitted
                        ? "Đã nộp"
                        : "Đang chọn"
                    : view.step === "VotingStep"
                      ? p.isStoryteller
                        ? "Kể chuyện"
                        : p.hasVoted
                          ? "Đã bầu"
                          : "Đang bầu"
                      : view.step === "RoundRevealStep"
                        ? p.isReadyNextRound
                          ? "Sẵn sàng"
                          : "Đang xem"
                        : "";

              return (
                <div
                  key={p.seatNo}
                  className={`shrink-0 flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] ${
                    p.isStoryteller
                      ? "border-amber-300/60 bg-amber-400/15 text-amber-100"
                      : p.seatNo === viewerSeat
                        ? "border-sky-400/50 bg-sky-500/15 text-sky-100"
                        : "border-slate-700/80 bg-slate-900/75 text-slate-200"
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.colorHex }}
                  />
                  <span className="font-bold max-w-20 truncate">
                    {p.displayName}
                  </span>
                  <span className="font-extrabold text-amber-300">
                    {p.score}
                  </span>
                  {statusBadge && (
                    <span className="hidden md:inline rounded bg-slate-950/65 px-1.5 py-0.2 text-[10px] text-slate-300">
                      {statusBadge}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="shrink-0 rounded-lg border border-indigo-400/35 bg-indigo-950/75 hover:bg-indigo-900/80 px-2.5 py-1 text-[11px] font-bold text-indigo-100 transition cursor-pointer"
        >
          Lịch sử ({view.history.length})
        </button>
      </div>

      {/* Main 60 FPS Interactive Fairytale Canvas */}
      <DixitCanvas
        view={view}
        selectedHandCardIds={selectedHandCardIds}
        selectedVoteSlotNo={selectedVoteSlotNo}
        soundEnabled={soundEnabled}
        onSelectHandCard={handleSelectHandCard}
        onSelectTableSlot={handleSelectTableSlot}
        onZoomCard={setZoomMeta}
      />

      {/* Bottom Context-Aware Action Dock */}
      {view.step !== "GameOverStep" && (
        <div className="shrink-0 border-t border-indigo-400/25 bg-slate-950/92 backdrop-blur-md px-3 py-2.5">
          <div className="mx-auto max-w-4xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {view.step === "StorytellerClueStep" && (
              <>
                {isStoryteller ? (
                  <>
                    <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                      <span className="shrink-0 rounded-lg border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">
                        {selectedHandCardIds[0]
                          ? `Đã chọn lá #${getDixitCardDef(selectedHandCardIds[0])?.number ?? "?"}`
                          : "Bước 1: Chọn 1 lá trên tay"}
                      </span>
                      <input
                        type="text"
                        value={clueInput}
                        maxLength={120}
                        onChange={(e) => setClueInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && canSubmitClue) {
                            void sendMatchCommand({
                              type: "STORYTELLER_SUBMIT",
                              cardId: selectedHandCardIds[0],
                              clue: clueInput.trim(),
                            });
                          }
                        }}
                        placeholder="Bước 2: Nhập từ, câu thơ hoặc gợi ý siêu thực..."
                        className="flex-1 min-w-0 rounded-xl border border-indigo-400/35 bg-indigo-950/70 px-3 py-1.5 text-xs text-white placeholder:text-indigo-300/55 focus:outline-none focus:border-amber-300"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!canSubmitClue}
                      onClick={() =>
                        void sendMatchCommand({
                          type: "STORYTELLER_SUBMIT",
                          cardId: selectedHandCardIds[0],
                          clue: clueInput.trim(),
                        })
                      }
                      className="shrink-0 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 px-4 py-2 text-xs font-extrabold text-slate-950 shadow transition cursor-pointer"
                    >
                      Xác nhận kể chuyện
                    </button>
                  </>
                ) : (
                  <div className="text-xs text-indigo-200/90">
                    Đang chờ{" "}
                    <strong className="text-amber-200">
                      {storytellerPlayer?.displayName}
                    </strong>{" "}
                    chọn lá tranh và đưa ra gợi ý. Bạn có thể bấm kính lúp để
                    xem trước các lá trên tay.
                  </div>
                )}
              </>
            )}

            {view.step === "SubmitDecoysStep" && (
              <>
                {isStoryteller ? (
                  <div className="text-xs text-indigo-200/90">
                    Gợi ý của bạn:{" "}
                    <strong className="text-amber-200">“{view.clue}”</strong> —
                    Đang chờ các người chơi khác nộp bài mồi...
                  </div>
                ) : view.mySubmittedCardIds.length > 0 ? (
                  <div className="text-xs text-emerald-300 font-semibold">
                    Bạn đã nộp {view.mySubmittedCardIds.length} lá bài mồi. Đang
                    chờ những người còn lại hoàn tất...
                  </div>
                ) : (
                  <>
                    <div className="text-xs text-indigo-100">
                      Chọn{" "}
                      <strong className="text-amber-300">
                        {view.decoysRequired} lá bài mồi
                      </strong>{" "}
                      trên tay khớp với gợi ý{" "}
                      <strong className="text-amber-200">“{view.clue}”</strong>{" "}
                      (Đã chọn {selectedHandCardIds.length}/
                      {view.decoysRequired})
                    </div>
                    <button
                      type="button"
                      disabled={!canSubmitDecoy}
                      onClick={() =>
                        void sendMatchCommand({
                          type: "SUBMIT_DECOY",
                          cardIds: selectedHandCardIds,
                        })
                      }
                      className="shrink-0 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-45 px-4 py-2 text-xs font-extrabold text-slate-950 shadow transition cursor-pointer"
                    >
                      Nộp {view.decoysRequired} lá bài mồi
                    </button>
                  </>
                )}
              </>
            )}

            {view.step === "VotingStep" && (
              <>
                {isStoryteller ? (
                  <div className="text-xs text-indigo-200/90">
                    Các lá bài đã được xào ngẫu nhiên! Đang chờ mọi người bỏ
                    phiếu tìm lá thật của bạn...
                  </div>
                ) : view.myVoteSlotNo !== null ? (
                  <div className="text-xs text-emerald-300 font-semibold">
                    Bạn đã bỏ phiếu cho lá{" "}
                    <strong className="text-amber-200">
                      #{view.myVoteSlotNo}
                    </strong>
                    . Đang chờ những người chơi khác...
                  </div>
                ) : (
                  <>
                    <div className="text-xs text-indigo-100">
                      Bấm chọn 1 lá trên bàn (không chọn lá của bạn) mà bạn tin
                      là của{" "}
                      <strong className="text-amber-200">
                        {storytellerPlayer?.displayName}
                      </strong>
                      {selectedVoteSlotNo !== null && (
                        <span className="ml-2 rounded bg-sky-500/25 px-2 py-0.5 font-bold text-sky-200">
                          Đang chọn lá #{selectedVoteSlotNo}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!canCastVote}
                      onClick={() =>
                        selectedVoteSlotNo !== null &&
                        void sendMatchCommand({
                          type: "CAST_VOTE",
                          slotNo: selectedVoteSlotNo,
                        })
                      }
                      className="shrink-0 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 px-4 py-2 text-xs font-extrabold text-slate-950 shadow transition cursor-pointer"
                    >
                      Xác nhận bỏ phiếu
                    </button>
                  </>
                )}
              </>
            )}

            {view.step === "RoundRevealStep" && (
              <>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="text-xs font-bold text-amber-100">
                    {view.lastActionSummary}
                  </div>
                  {view.lastRoundResult && (
                    <div className="flex flex-wrap gap-1.5">
                      {view.lastRoundResult.breakdowns.map((b) => {
                        const p = view.players.find(
                          (pl) => pl.seatNo === b.seatNo
                        );
                        if (!p) return null;
                        return (
                          <span
                            key={b.seatNo}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-200"
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: p.colorHex }}
                            />
                            <span className="font-semibold">
                              {p.displayName}:
                            </span>
                            <span
                              className={
                                b.delta > 0
                                  ? "font-extrabold text-emerald-300"
                                  : "font-bold text-slate-400"
                              }
                            >
                              +{b.delta}
                            </span>
                            {b.decoyBonus > 0 && (
                              <span className="text-amber-300">
                                ({b.decoyBonus} lừa)
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {myPlayer && !myPlayer.isReadyNextRound && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void sendMatchCommand({ type: "READY_NEXT_ROUND" })
                      }
                      className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 px-4 py-2 text-xs font-extrabold text-slate-950 shadow transition cursor-pointer"
                    >
                      {view.willEndAfterReveal
                        ? "Xem bảng vinh danh"
                        : "Sẵn sàng vòng mới"}
                    </button>
                  )}
                  {myPlayer?.isReadyNextRound && (
                    <span className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200">
                      Đã sẵn sàng — chờ người khác...
                    </span>
                  )}
                  {isHost && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void sendMatchCommand({ type: "FORCE_NEXT_ROUND" })
                      }
                      className="rounded-xl border border-indigo-400/40 bg-indigo-500/20 hover:bg-indigo-500/35 px-3 py-2 text-xs font-bold text-indigo-100 transition cursor-pointer"
                    >
                      {view.willEndAfterReveal ? "Tổng kết ngay" : "Qua vòng ngay"}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Game Over Victory Podium Overlay */}
      {view.step === "GameOverStep" && (
        <div className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-amber-300/40 bg-gradient-to-b from-indigo-950 to-slate-950 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <div className="inline-block rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-0.5 text-[11px] font-bold text-amber-200">
                {view.endReason === "SCORE_30"
                  ? `Chạm mốc ${DIXIT_WIN_SCORE} điểm`
                  : "Chồng bài rút đã cạn"}
              </div>
              <h2 className="text-2xl font-extrabold text-amber-100">
                Vinh Danh Người Kể Chuyện
              </h2>
              <p className="text-xs text-indigo-200/90">
                Chiến thắng:{" "}
                <strong className="text-amber-300">
                  {view.winnerSeatNos
                    .map(
                      (s) =>
                        view.players.find((p) => p.seatNo === s)?.displayName ??
                        `Ghế ${s}`
                    )
                    .join(" & ")}
                </strong>
              </p>
            </div>

            <div className="space-y-1.5">
              {[...view.players]
                .sort((a, b) => b.score - a.score)
                .map((p, idx) => {
                  const isWinner = view.winnerSeatNos.includes(p.seatNo);
                  return (
                    <div
                      key={p.seatNo}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs ${
                        isWinner
                          ? "border-amber-300/60 bg-amber-400/15 text-amber-100"
                          : "border-slate-800 bg-slate-900/70 text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 text-center font-extrabold text-slate-400">
                          #{idx + 1}
                        </span>
                        <span
                          className="w-3.5 h-3.5 rounded-full"
                          style={{ backgroundColor: p.colorHex }}
                        />
                        <span className="font-bold">{p.displayName}</span>
                        <span className="text-[10px] text-slate-400">
                          ({p.rabbitNameVi})
                        </span>
                      </div>
                      <span className="font-extrabold text-sm text-amber-300">
                        {p.score} điểm
                      </span>
                    </div>
                  );
                })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="rounded-xl border border-indigo-400/40 bg-indigo-500/20 hover:bg-indigo-500/35 px-4 py-2 text-xs font-bold text-indigo-100 cursor-pointer"
              >
                Xem lịch sử {view.history.length} vòng
              </button>
              {isHost && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                  >
                    Chơi ván mới
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void sendRoomAction({ type: "REMATCH" })
                    }
                    className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    Về phòng chờ
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Crisp Card Zoom Lightbox */}
      {zoomMeta && (
        <div
          onClick={() => setZoomMeta(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-3 max-w-md w-full"
          >
            <DixitCardPreview cardId={zoomMeta.cardId} width={300} height={450} />
            <div className="w-full rounded-xl border border-amber-300/30 bg-slate-900/95 px-4 py-3 text-center space-y-1">
              <div className="text-sm font-bold text-amber-100">
                {getDixitCardDef(zoomMeta.cardId)?.titleVi ?? zoomMeta.cardId}
                <span className="ml-2 text-xs text-slate-400">
                  (#{String(getDixitCardDef(zoomMeta.cardId)?.number ?? 0).padStart(2, "0")})
                </span>
              </div>
              {zoomMeta.ownerName && (
                <div className="text-xs text-indigo-200">
                  Chủ lá bài:{" "}
                  <strong className="text-amber-300">
                    {zoomMeta.ownerName}
                    {zoomMeta.isStorytellerCard ? " (Người kể chuyện)" : ""}
                  </strong>
                </div>
              )}
              {zoomMeta.voterNames && zoomMeta.voterNames.length > 0 && (
                <div className="text-[11px] text-sky-300">
                  Phiếu bầu: {zoomMeta.voterNames.join(", ")}
                </div>
              )}
              <button
                type="button"
                onClick={() => setZoomMeta(null)}
                className="mt-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-1 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Đóng (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Round History Slide-Over Drawer */}
      {historyOpen && (
        <div
          onClick={() => setHistoryOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-slate-950 border-l border-indigo-400/25 flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-extrabold text-amber-100">
                  Lịch Sử Các Vòng Đã Kể
                </h3>
                <p className="text-[11px] text-slate-400">
                  Bấm vào tranh để soi phóng to
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {view.history.length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-10">
                  Chưa có vòng nào hoàn tất.
                </div>
              ) : (
                [...view.history].reverse().map((entry) => {
                  const st = view.players.find(
                    (p) => p.seatNo === entry.storytellerSeatNo
                  );
                  const outcomeBadge =
                    entry.outcomeType === "ALL_CORRECT"
                      ? { text: "Quá dễ (Tất cả đúng)", cls: "bg-rose-500/20 text-rose-200" }
                      : entry.outcomeType === "NONE_CORRECT"
                        ? { text: "Quá khó (Không ai đúng)", cls: "bg-rose-500/20 text-rose-200" }
                        : { text: "Gợi ý chuẩn xác", cls: "bg-emerald-500/20 text-emerald-200" };

                  return (
                    <div
                      key={entry.roundNo}
                      className="rounded-xl border border-indigo-400/20 bg-indigo-950/35 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-amber-200">
                          Vòng {entry.roundNo} • {st?.displayName ?? "Người kể"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${outcomeBadge.cls}`}
                        >
                          {outcomeBadge.text}
                        </span>
                      </div>
                      <div className="text-xs italic text-amber-50">
                        “{entry.clue}”
                      </div>
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setZoomMeta({
                              cardId: entry.storytellerCardId,
                              slotNo: entry.storytellerSlotNo,
                              ownerName: st?.displayName,
                              isStorytellerCard: true,
                            })
                          }
                          className="shrink-0 cursor-pointer hover:scale-105 transition"
                        >
                          <DixitCardPreview
                            cardId={entry.storytellerCardId}
                            width={64}
                            height={96}
                          />
                        </button>
                        <div className="flex-1 flex flex-wrap gap-1">
                          {entry.breakdowns.map((b) => {
                            const p = view.players.find(
                              (pl) => pl.seatNo === b.seatNo
                            );
                            if (!p) return null;
                            return (
                              <span
                                key={b.seatNo}
                                className="rounded border border-slate-800 bg-slate-900/90 px-1.5 py-0.5 text-[10px] text-slate-300"
                              >
                                {p.displayName}:{" "}
                                <strong
                                  className={
                                    b.delta > 0
                                      ? "text-emerald-300"
                                      : "text-slate-500"
                                  }
                                >
                                  +{b.delta}
                                </strong>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function DixitConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const isHost = Boolean(snapshot?.isHost);
  const cfg = (snapshot?.room.config as Partial<DixitConfig> | undefined) ?? {
    phaseTimerSec: 0,
  };
  const timer: DixitPhaseTimerSec =
    cfg.phaseTimerSec === 60 || cfg.phaseTimerSec === 90
      ? cfg.phaseTimerSec
      : 0;

  return (
    <div className="space-y-4 text-xs text-slate-200">
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5">
        <div className="font-bold text-amber-200">
          Thời gian tối đa mỗi pha (Kể chuyện / Nộp bài mồi / Bỏ phiếu)
        </div>
        <p className="text-[11px] text-slate-400">
          Chỉ Chủ phòng được chỉnh khi đang ở Phòng chờ. Khi hết giờ, hệ thống
          tự động chọn một nước đi hợp lệ để không làm kẹt ván.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {([0, 60, 90] as const).map((sec) => {
            const active = timer === sec;
            return (
              <button
                key={sec}
                type="button"
                disabled={!isHost || !isLobby || busy}
                onClick={() =>
                  void sendRoomAction({
                    type: "UPDATE_CONFIG",
                    config: { phaseTimerSec: sec },
                  })
                }
                className={`rounded-lg border px-3 py-2 font-bold transition cursor-pointer disabled:cursor-default ${
                  active
                    ? "border-amber-400 bg-amber-400/20 text-amber-200"
                    : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                }`}
              >
                {sec === 0 ? "Tắt" : `${sec} giây`}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5 text-[11px] text-slate-300">
        <div className="font-bold text-sky-300">Quy chuẩn hộp gốc Dixit Classic</div>
        <div>• Số người chơi: 3-6 người (hỗ trợ thêm Bot thông minh theo chủ đề).</div>
        <div>• Chế độ 3 người: tay 7 lá, mỗi người đoán nộp 2 lá mồi (bàn có 5 lá).</div>
        <div>• Chế độ 4-6 người: tay 6 lá, mỗi người đoán nộp 1 lá mồi.</div>
        <div>• Kết thúc: chạm 30 điểm cuối vòng hoặc cạn chồng bài rút (không xào lại bài bỏ).</div>
      </div>
    </div>
  );
}

export function DixitRulesContent() {
  return (
    <div className="space-y-4 text-xs text-slate-200 leading-relaxed">
      <section className="space-y-1.5">
        <h3 className="font-bold text-sm text-amber-300">
          1. Mục tiêu trò chơi
        </h3>
        <p>
          <strong>Dixit Classic</strong> là trò chơi kể chuyện bằng hình ảnh
          siêu thực dành cho <strong>3-6 người chơi</strong>. Người chơi nào dẫn
          chú thỏ gỗ chạm mốc <strong>30 điểm</strong> trước (hoặc có điểm cao
          nhất khi chồng bài 84 lá không đủ chia vòng mới) sẽ giành chiến thắng.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="font-bold text-sm text-amber-300">
          2. Diễn biến một vòng chơi
        </h3>
        <ol className="list-decimal pl-5 space-y-1.5 text-slate-300">
          <li>
            <strong>Kể chuyện</strong>: Người kể chuyện chọn 1 lá trên tay và
            nhập một gợi ý (từ đơn, câu thơ, tên phim, câu nói...) liên tưởng
            đến bức tranh đó.
          </li>
          <li>
            <strong>Nộp bài mồi</strong>: Mỗi người chơi khác bí mật chọn{" "}
            <strong>1 lá bài</strong> trên tay (riêng bàn{" "}
            <strong>3 người</strong> mỗi người chọn <strong>2 lá</strong>) sao
            cho khớp nhất với gợi ý để đánh lừa đối thủ.
          </li>
          <li>
            <strong>Bỏ phiếu</strong>: Toàn bộ các lá đã nộp được xào ngẫu
            nhiên và lật ngửa đánh số 1..N. Trừ Người kể chuyện, mọi người bí
            mật bỏ phiếu cho lá mà mình tin là của Người kể chuyện (không được
            tự bầu lá của mình).
          </li>
          <li>
            <strong>Công bố &amp; Cộng điểm</strong>: Lật chủ nhân từng lá, mở
            phiếu bầu và cho thỏ gỗ nhảy điểm trên đồng cỏ 0-30. Cuối vòng mọi
            người rút lại cho đủ 6 lá (hoặc 7 lá ở bàn 3 người).
          </li>
        </ol>
      </section>

      <section className="space-y-1.5">
        <h3 className="font-bold text-sm text-amber-300">
          3. Bảng tính điểm chuẩn hộp gốc
        </h3>
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1.5 text-slate-300">
          <div>
            • <strong>Quá dễ (tất cả đoán đúng) hoặc Quá khó (không ai đoán đúng)</strong>:
            Người kể chuyện <strong>0 điểm</strong>, tất cả người chơi khác{" "}
            <strong className="text-emerald-300">+2 điểm</strong>.
          </div>
          <div>
            • <strong>Vừa tầm (có người đúng, có người sai)</strong>: Người kể
            chuyện <strong className="text-emerald-300">+3 điểm</strong> và mỗi
            người đoán đúng{" "}
            <strong className="text-emerald-300">+3 điểm</strong>.
          </div>
          <div>
            • <strong>Điểm đánh lừa (Bonus)</strong>: Ngoài điểm trên, mỗi người
            đoán nhận thêm <strong className="text-amber-300">+1 điểm</strong>{" "}
            cho mỗi phiếu bầu rơi vào lá bài mồi của mình (áp dụng cả khi không
            ai đoán trúng lá Người kể chuyện).
          </div>
        </div>
      </section>

      <section className="space-y-1.5">
        <h3 className="font-bold text-sm text-sky-300">
          4. Nạp bộ ảnh bài thật (Drop-in Sprite Sheets)
        </h3>
        <p className="text-slate-300">
          Game hỗ trợ nạp trực tiếp 7 sprite sheet WebP (4 cột x 3 hàng = 12
          lá/sheet) tại{" "}
          <code className="text-amber-200">
            public/sprites/dixit/sheet-1.webp .. sheet-7.webp
          </code>{" "}
          và mặt sau{" "}
          <code className="text-amber-200">public/sprites/dixit/back.webp</code>
          . Khi có 84 ảnh nguồn trong{" "}
          <code className="text-amber-200">images/dixit/</code>, chỉ cần chạy{" "}
          <code className="text-sky-300">python scripts/pack-dixit-sheets.py</code>{" "}
          là toàn bộ lá bài thật sẽ hiển thị tự động.
        </p>
      </section>
    </div>
  );
}
