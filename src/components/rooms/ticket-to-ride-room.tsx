"use client";

import React, { useEffect, useState } from "react";
import { TicketToRideCanvas } from "@/components/ticket-to-ride-canvas";
import {
  getCityName,
  TTR_COLOR_LABEL_VI,
  TTR_PLAYER_COLORS,
  TTR_ROUTE_POINTS,
  type TtrConfig,
  type TtrPlayerColor,
  type TtrPlayerView,
  type TtrRouteDef,
  type TtrTicketDef,
  type TtrTrainColor,
} from "@/cartridges/ticket-to-ride";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const CARD_SPRITE_COL: Record<TtrTrainColor | "wild", number> = {
  wild: 0,
  pink: 1,
  white: 2,
  blue: 3,
  yellow: 4,
  orange: 5,
  black: 6,
  red: 7,
  green: 8,
};

const PLAYER_ICON_COL: Record<TtrPlayerColor, number> = {
  red: 0,
  blue: 1,
  green: 2,
  yellow: 3,
  black: 4,
};

function TtrTicketSpriteArt({ spriteIdx }: { spriteIdx: number }) {
  const safeIdx = Math.max(0, Math.min(29, spriteIdx ?? 0));
  const col = safeIdx % 10;
  const row = Math.floor(safeIdx / 10);
  return (
    <div
      className="w-full aspect-[250/161] rounded-md overflow-hidden shadow-sm border border-amber-900/50"
      style={{
        backgroundImage: "url('/sprites/ttr-destinations.webp')",
        backgroundSize: "1000% 300%",
        backgroundPosition: `${(col / 9) * 100}% ${(row / 2) * 100}%`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

function TtrTrainCardThumb({ color }: { color: TtrTrainColor }) {
  const col = CARD_SPRITE_COL[color] ?? 0;
  return (
    <div
      className="w-12 aspect-[250/161] shrink-0 rounded border border-amber-300/40 shadow-sm"
      style={{
        backgroundImage: "url('/sprites/ttr-cards.webp')",
        backgroundSize: "900% 100%",
        backgroundPosition: `${(col / 8) * 100}% 0%`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

function TtrPlayerTrainThumb({
  color,
  className = "w-6 h-6",
}: {
  color: TtrPlayerColor;
  className?: string;
}) {
  const col = PLAYER_ICON_COL[color] ?? 0;
  return (
    <span
      className={`inline-block shrink-0 ${className}`}
      style={{
        backgroundImage: "url('/sprites/ttr-train-icons.webp')",
        backgroundSize: "500% 100%",
        backgroundPosition: `${(col / 4) * 100}% 0%`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

export function TicketToRideRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  const ttrView: TtrPlayerView | null = snapshot?.playerView
    ? (snapshot.playerView as TtrPlayerView)
    : null;

  const [animQueueBusy, setAnimQueueBusy] = useState(false);
  const [highlightedTicket, setHighlightedTicket] =
    useState<TtrTicketDef | null>(null);
  const [ticketsDrawerOpen, setTicketsDrawerOpen] = useState(false);
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [pendingGrayClaim, setPendingGrayClaim] = useState<{
    route: TtrRouteDef;
    payColors: TtrTrainColor[];
  } | null>(null);

  const pendingKey = (ttrView?.myPendingTickets ?? [])
    .map((t) => t.id)
    .join(",");

  // Auto-preselect minimum required tickets whenever new pending tickets arrive
  useEffect(() => {
    if (!ttrView || ttrView.myPendingTickets.length === 0) {
      setSelectedPendingIds([]);
      return;
    }
    const minKeep = ttrView.myMinKeepTickets || 1;
    setSelectedPendingIds(
      ttrView.myPendingTickets.slice(0, minKeep).map((t) => t.id)
    );
  }, [pendingKey, ttrView?.myMinKeepTickets]);

  useEffect(() => {
    setPendingGrayClaim(null);
  }, [ttrView?.turnNo, ttrView?.phase]);

  const cfg: TtrConfig = {
    startingTrains:
      snapshot?.room.config?.startingTrains === 30 ? 30 : 45,
    timers: {
      turnSeconds: snapshot?.room.config?.timers?.turnSeconds ?? 60,
    },
  };

  const updateConfig = (patch: Partial<TtrConfig>) => {
    if (!snapshot) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...patch },
    });
  };

  const handleRequestClaimRoute = (
    route: TtrRouteDef,
    payColors: TtrTrainColor[]
  ) => {
    if (busy || payColors.length === 0) return;
    if (route.color !== "gray" || payColors.length === 1) {
      void sendRoomAction({
        type: "MATCH_COMMAND",
        command: {
          type: "CLAIM_ROUTE",
          routeId: route.id,
          payColor: payColors[0],
        },
      });
      return;
    }
    setPendingGrayClaim({ route, payColors });
  };

  const togglePendingTicket = (ticketId: string) => {
    setSelectedPendingIds((prev) =>
      prev.includes(ticketId)
        ? prev.filter((id) => id !== ticketId)
        : [...prev, ticketId]
    );
  };

  const handleConfirmKeepTickets = () => {
    if (!ttrView || busy) return;
    if (selectedPendingIds.length < ttrView.myMinKeepTickets) return;
    setHighlightedTicket(null);
    void sendRoomAction({
      type: "MATCH_COMMAND",
      command: {
        type: "KEEP_TICKETS",
        ticketIds: selectedPendingIds,
      },
    });
  };

  const seatCount = snapshot?.seats.length ?? 0;
  const completedCount =
    ttrView?.myTickets.filter((t) => t.completed).length ?? 0;
  const showPendingTicketPicker =
    !isLobby &&
    ttrView !== null &&
    ttrView.myPendingTickets.length > 0 &&
    (ttrView.phase === "initial_tickets" ||
      (ttrView.phase === "choosing_tickets" &&
        ttrView.activeSeatNo === snapshot?.viewerSeatNo));

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-0.5 sm:p-1.5"
      }`}
    >
      <div className="flex-1 min-h-0 h-full relative w-full rounded-xl sm:rounded-2xl overflow-hidden border-[2px] border-amber-900/80 bg-[#140D0A]">
        <TicketToRideCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbyTrains={cfg.startingTrains}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={ttrView}
          soundEnabled={soundEnabled}
          highlightedTicket={highlightedTicket}
          onRequestClaimRoute={handleRequestClaimRoute}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
          onAnimQueueBusyChange={setAnimQueueBusy}
        />

        {/* 1. LOBBY FLOATING PANEL */}
        {(isLobby || !ttrView) && snapshot && (
          <div className="absolute inset-x-0 bottom-2 sm:bottom-5 z-20 flex flex-col items-center pointer-events-none px-2 sm:px-4">
            <div className="pointer-events-auto w-full max-w-2xl max-h-[62dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/75 bg-[#1B130D]/95 backdrop-blur-md p-3 sm:p-4 shadow-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/70 pb-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-50">
                    TTR USA
                  </span>
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-200">
                    Sảnh Chờ Ticket to Ride ({seatCount}/5 Người Chơi)
                  </span>
                </div>
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  36 Thành Phố • 100 Tuyến • 30 Vé Đích
                </span>
              </div>

              {/* Starting Trains Selector: 45 Official vs 30 Quick */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ startingTrains: 45 })}
                  className={`rounded-xl border-2 px-3 py-2 text-left transition cursor-pointer disabled:cursor-default ${
                    cfg.startingTrains === 45
                      ? "border-amber-400 bg-amber-900/60 text-white shadow-md"
                      : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-amber-600/60"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Chuẩn Days of Wonder
                  </div>
                  <div className="text-xs font-extrabold">
                    {cfg.startingTrains === 45 ? "✓ " : ""}45 Toa Tàu / Người
                  </div>
                </button>
                <button
                  type="button"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ startingTrains: 30 })}
                  className={`rounded-xl border-2 px-3 py-2 text-left transition cursor-pointer disabled:cursor-default ${
                    cfg.startingTrains === 30
                      ? "border-amber-400 bg-emerald-950/80 text-white shadow-md"
                      : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-amber-600/60"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Chế Độ Chơi Nhanh
                  </div>
                  <div className="text-xs font-extrabold">
                    {cfg.startingTrains === 30 ? "✓ " : ""}30 Toa Tàu / Người
                  </div>
                </button>
              </div>

              {/* Seats List (up to 5) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {Array.from({ length: 5 }, (_, idx) => {
                  const seat = snapshot.seats[idx];
                  if (!seat) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="rounded-xl border border-dashed border-amber-900/70 bg-slate-950/40 px-2 py-2 text-center text-[11px] text-slate-500"
                      >
                        Ghế #{idx + 1} trống
                      </div>
                    );
                  }
                  return (
                    <div
                      key={seat.seatNo}
                      className="rounded-xl border border-amber-800/70 bg-amber-950/45 px-2 py-2 flex items-center justify-between gap-1.5"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <TtrPlayerTrainThumb
                          color={
                            TTR_PLAYER_COLORS[
                              (seat.seatNo - 1) % TTR_PLAYER_COLORS.length
                            ]
                          }
                          className="w-6 h-6"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {seat.displayName}
                          </div>
                          <div className="text-[10px] text-amber-300">
                            {seat.isBot
                              ? "🤖 Bot AI"
                              : seat.actorId === snapshot.room.hostActorId
                                ? "👑 Chủ phòng"
                                : "👤 Hành khách"}
                          </div>
                        </div>
                      </div>
                      {snapshot.isHost && seat.isBot && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "REMOVE_SEAT",
                              targetSeatNo: seat.seatNo,
                            })
                          }
                          className="shrink-0 rounded-md border border-rose-500/40 bg-rose-950/60 px-1.5 py-0.5 text-[10px] font-bold text-rose-300 hover:bg-rose-900/70 cursor-pointer"
                          title="Gỡ Bot"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  {snapshot.isHost && seatCount < 5 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                      className="rounded-xl border border-amber-500/50 bg-amber-900/50 hover:bg-amber-800/60 px-3 py-2 text-xs font-bold text-amber-100 transition cursor-pointer disabled:opacity-50"
                    >
                      + Thêm Bot AI
                    </button>
                  )}
                  <span className="text-[11px] text-slate-300">
                    Cần 2–5 người chơi
                  </span>
                </div>

                {snapshot.isHost ? (
                  <button
                    type="button"
                    disabled={busy || seatCount < 2}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 px-5 py-2 text-xs sm:text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg transition cursor-pointer disabled:opacity-45"
                  >
                    BẮT ĐẦU CHUYẾN TÀU
                  </button>
                ) : (
                  <span className="rounded-lg bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-amber-200">
                    Đang chờ chủ phòng khởi hành…
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. BOTTOM-RIGHT MY DESTINATION TICKETS BUTTON + POPOVER */}
        {!isLobby && ttrView && snapshot?.viewerSeatNo !== null && (
          <div className="absolute right-3 bottom-2.5 z-20 flex flex-col items-end gap-1.5">
            {ticketsDrawerOpen && (
              <div className="w-64 sm:w-72 max-h-[46dvh] overflow-y-auto rounded-xl border-2 border-amber-400/80 bg-[#1B130D]/95 backdrop-blur-md p-2.5 shadow-2xl space-y-1.5">
                <div className="flex items-center justify-between border-b border-amber-900/70 pb-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                    🎫 Vé Đích Của Bạn ({completedCount}/{ttrView.myTickets.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketsDrawerOpen(false);
                      setHighlightedTicket(null);
                    }}
                    className="rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-[10px] text-amber-100/75">
                  Di chuột hoặc chạm vào vé để rọi sáng 2 thành phố trên bản đồ.
                </p>
                {ttrView.myTickets.map((t) => {
                  const isActive = highlightedTicket?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onMouseEnter={() => setHighlightedTicket(t)}
                      onMouseLeave={() =>
                        setHighlightedTicket((cur) =>
                          cur?.id === t.id ? null : cur
                        )
                      }
                      onClick={() =>
                        setHighlightedTicket((cur) =>
                          cur?.id === t.id ? null : t
                        )
                      }
                      className={`w-full rounded-xl border-2 p-1.5 text-left transition space-y-1 cursor-pointer ${
                        isActive
                          ? "border-amber-300 bg-amber-500/25 shadow-md"
                          : t.completed
                            ? "border-emerald-400/70 bg-emerald-950/50"
                            : "border-amber-800/60 bg-slate-900/75 hover:border-amber-500/70"
                      }`}
                    >
                      <div className="relative">
                        <TtrTicketSpriteArt spriteIdx={t.spriteIdx} />
                        {t.completed && (
                          <span className="absolute top-1 left-1 rounded-md bg-emerald-600/95 px-1.5 py-0.5 text-[9px] font-black text-white shadow">
                            ✓ HOÀN THÀNH
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1.5 px-0.5">
                        <span className="text-[11px] font-extrabold text-amber-100 truncate">
                          {getCityName(t.from)} → {getCityName(t.to)}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-black ${
                            t.completed
                              ? "bg-emerald-500/25 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          +{t.points}đ
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setTicketsDrawerOpen((v) => !v)}
              className="rounded-xl border-2 border-amber-400/80 bg-[#2A1C12]/95 hover:bg-[#3A2719] px-2.5 sm:px-3.5 py-2 text-xs font-extrabold text-amber-200 shadow-lg transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>🎫</span>
              <span className="hidden sm:inline">Vé Đích</span>
              <span className="rounded-md bg-amber-500/25 px-1.5 py-0.5 font-mono text-[11px] font-black text-amber-300">
                {completedCount}/{ttrView.myTickets.length}
              </span>
            </button>
          </div>
        )}

        {/* 3. INITIAL / MID-GAME DESTINATION TICKET PICKER (positioned low so map stays visible!) */}
        {showPendingTicketPicker && ttrView && (
          <div className="absolute inset-x-0 bottom-3 z-30 flex justify-center px-2 sm:px-4 pointer-events-none">
            <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border-2 border-amber-400 bg-[#1B130D]/96 backdrop-blur-md p-3.5 sm:p-4 shadow-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-amber-300">
                    🎫 Chọn Vé Đích Muốn Giữ (Tối thiểu {ttrView.myMinKeepTickets} vé)
                  </h3>
                  <p className="text-[11px] text-amber-100/75">
                    Di chuột / chạm vào vé để thấy đường nối 2 thành phố trên bản đồ. Vé không hoàn thành cuối ván sẽ bị trừ điểm!
                  </p>
                </div>
                <span className="rounded-lg bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 text-xs font-black text-amber-200">
                  Đã chọn {selectedPendingIds.length}/{ttrView.myPendingTickets.length}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {ttrView.myPendingTickets.map((t) => {
                  const checked = selectedPendingIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onMouseEnter={() => setHighlightedTicket(t)}
                      onMouseLeave={() =>
                        setHighlightedTicket((cur) =>
                          cur?.id === t.id ? null : cur
                        )
                      }
                      onClick={() => {
                        setHighlightedTicket(t);
                        togglePendingTicket(t.id);
                      }}
                      className={`rounded-xl border-2 p-1.5 text-left transition space-y-1 cursor-pointer ${
                        checked
                          ? "border-emerald-400 bg-emerald-950/65 shadow-lg ring-1 ring-emerald-400/50"
                          : "border-amber-900/70 bg-slate-900/80 opacity-65 hover:opacity-100"
                      }`}
                    >
                      <TtrTicketSpriteArt spriteIdx={t.spriteIdx} />
                      <div className="flex items-center justify-between gap-1 px-0.5">
                        <span
                          className={`text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider truncate ${
                            checked ? "text-emerald-300" : "text-slate-400"
                          }`}
                        >
                          {checked ? "✓ GIỮ VÉ" : "Trả đáy"}
                        </span>
                        <span className="rounded bg-amber-500/25 px-1 py-0.5 font-mono text-[10px] font-black text-amber-300">
                          {t.points}đ
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={
                    busy || selectedPendingIds.length < ttrView.myMinKeepTickets
                  }
                  onClick={handleConfirmKeepTickets}
                  className="rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 px-5 py-2 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg cursor-pointer disabled:opacity-45"
                >
                  Xác Nhận Giữ {selectedPendingIds.length} Vé Đích
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. GRAY ROUTE COLOR PAYMENT PICKER MODAL */}
        {pendingGrayClaim && ttrView && (
          <div
            onClick={() => setPendingGrayClaim(null)}
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border-2 border-amber-400 bg-[#1B130D] p-4 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-amber-300">
                  Chọn màu thẻ để xây tuyến Xám
                </h3>
                <button
                  type="button"
                  onClick={() => setPendingGrayClaim(null)}
                  className="rounded-lg border border-slate-700 px-2 py-0.5 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-amber-100/80">
                <strong>
                  {getCityName(pendingGrayClaim.route.from)} –{" "}
                  {getCityName(pendingGrayClaim.route.to)}
                </strong>{" "}
                ({pendingGrayClaim.route.length} toa • +
                {TTR_ROUTE_POINTS[pendingGrayClaim.route.length]} điểm)
              </p>

              <div className="grid grid-cols-2 gap-2">
                {pendingGrayClaim.payColors.map((col) => {
                  const haveColor = ttrView.myHand.filter(
                    (c) => c === col
                  ).length;
                  const usedColor = Math.min(
                    haveColor,
                    pendingGrayClaim.route.length
                  );
                  const usedWild = Math.max(
                    0,
                    pendingGrayClaim.route.length - usedColor
                  );
                  return (
                    <button
                      key={col}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const routeId = pendingGrayClaim.route.id;
                        setPendingGrayClaim(null);
                        void sendRoomAction({
                          type: "MATCH_COMMAND",
                          command: {
                            type: "CLAIM_ROUTE",
                            routeId,
                            payColor: col,
                          },
                        });
                      }}
                      className="rounded-xl border-2 border-amber-700/70 hover:border-amber-300 bg-slate-900/90 px-2.5 py-2 text-left transition flex items-center gap-2 cursor-pointer"
                    >
                      <TtrTrainCardThumb color={col} />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {TTR_COLOR_LABEL_VI[col]}
                        </div>
                        <div className="text-[10px] text-amber-200/85">
                          {usedWild > 0
                            ? `${usedColor} màu + ${usedWild} Đầu Máy`
                            : `${usedColor} thẻ cùng màu`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 5. MATCH OVER BREAKDOWN SCOREBOARD */}
        {!isLobby &&
          ttrView &&
          ttrView.phase === "match_over" &&
          !animQueueBusy &&
          snapshot && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3">
              <div className="w-full max-w-2xl max-h-[86dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-[#1B130D] p-4 sm:p-5 shadow-2xl space-y-4">
                <div className="text-center space-y-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    🚂 Hoàn Thành Hành Trình Xuyên Mỹ
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-white">
                    {ttrView.winReasonVi ?? "Kết thúc ván đấu!"}
                  </h2>
                </div>

                <div className="overflow-x-auto rounded-xl border border-amber-800/80 bg-slate-950/50">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-amber-900/70 bg-amber-950/70 text-[10px] uppercase tracking-wider text-amber-300">
                      <tr>
                        <th className="px-3 py-2">Hành khách</th>
                        <th className="px-2 py-2 text-center">Tuyến đường</th>
                        <th className="px-2 py-2 text-center">Vé Đích</th>
                        <th className="px-2 py-2 text-center">Dài nhất (+10)</th>
                        <th className="px-3 py-2 text-right">Tổng điểm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-950/80">
                      {[...ttrView.seats]
                        .sort((a, b) => b.score - a.score)
                        .map((s) => {
                          const isWinner = ttrView.winnerSeatNos.includes(
                            s.seatNo
                          );
                          const bd = s.endGameBreakdown;
                          return (
                            <tr
                              key={s.seatNo}
                              className={isWinner ? "bg-amber-500/15" : ""}
                            >
                              <td className="px-3 py-2.5 font-bold text-white">
                                <div className="flex items-center gap-1.5">
                                  <TtrPlayerTrainThumb
                                    color={s.playerColor}
                                    className="w-5 h-5"
                                  />
                                  <span>
                                    {isWinner ? "🏆 " : ""}
                                    {s.displayName}
                                  </span>
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-center text-sky-200">
                                {bd ? `+${bd.routePoints}` : "—"}
                              </td>
                              <td
                                className={`px-2 py-2.5 text-center font-bold ${
                                  (bd?.ticketDelta ?? 0) >= 0
                                    ? "text-emerald-300"
                                    : "text-rose-300"
                                }`}
                              >
                                {bd
                                  ? `${bd.ticketDelta >= 0 ? "+" : ""}${bd.ticketDelta} (${bd.completedTickets.length}/${bd.completedTickets.length + bd.failedTickets.length})`
                                  : "—"}
                              </td>
                              <td className="px-2 py-2.5 text-center text-amber-300">
                                {bd
                                  ? `${bd.longestPathLength} toa${bd.longestPathBonus > 0 ? " (+10)" : ""}`
                                  : "—"}
                              </td>
                              <td className="px-3 py-2.5 text-right font-black text-base text-amber-300">
                                {s.score}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {snapshot.isHost && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "REMATCH" })}
                      className="rounded-xl border border-amber-600/60 bg-amber-950/70 hover:bg-amber-900/70 px-4 py-2 text-xs font-bold text-amber-100 cursor-pointer"
                    >
                      Về Sảnh Chờ
                    </button>
                  )}
                  {snapshot.isHost && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void sendRoomAction({ type: "START_MATCH" })
                      }
                      className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 px-5 py-2 text-xs font-black uppercase tracking-wider text-slate-950 shadow-lg cursor-pointer"
                    >
                      Chơi Ván Mới
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
      </div>
    </main>
  );
}

export function TicketToRideConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg: TtrConfig = {
    startingTrains:
      snapshot?.room.config?.startingTrains === 30 ? 30 : 45,
    timers: {
      turnSeconds: snapshot?.room.config?.timers?.turnSeconds ?? 60,
    },
  };
  const canEdit = Boolean(snapshot?.isHost && isLobby && !busy);
  const patch = (next: Partial<TtrConfig>) => {
    if (!canEdit) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...next },
    });
  };

  return (
    <div className="space-y-4 text-slate-200">
      <div className="space-y-2">
        <div className="font-bold text-amber-300">Số Toa Tàu Khởi Đầu</div>
        <div className="grid grid-cols-2 gap-2">
          {([45, 30] as const).map((n) => (
            <button
              key={n}
              type="button"
              disabled={!canEdit}
              onClick={() => patch({ startingTrains: n })}
              className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer disabled:opacity-60 ${
                cfg.startingTrains === n
                  ? "border-amber-400 bg-amber-900/50 text-white"
                  : "border-slate-700 bg-slate-800/60 text-slate-300"
              }`}
            >
              <div className="font-bold">
                {n === 45 ? "45 Toa (Chuẩn Gốc)" : "30 Toa (Chơi Nhanh)"}
              </div>
              <div className="text-[11px] text-slate-400">
                {n === 45
                  ? "Thời lượng chuẩn Days of Wonder."
                  : "Kết thúc sớm hơn, nhịp độ căng hơn."}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-amber-300">Thời gian mỗi lượt</span>
          <span className="font-mono font-bold text-sky-300">
            {cfg.timers?.turnSeconds ?? 60} giây
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[30, 45, 60, 90, 120].map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit}
              onClick={() => patch({ timers: { turnSeconds: sec } })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60 ${
                (cfg.timers?.turnSeconds ?? 60) === sec
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-slate-700 bg-slate-800 text-slate-300"
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TicketToRideRulesContent() {
  return (
    <div className="space-y-4 text-slate-200 leading-relaxed">
      <section className="rounded-xl border border-amber-700/50 bg-amber-950/30 p-3 space-y-1.5">
        <h3 className="font-extrabold text-amber-300 text-sm">
          1. Khởi Đầu & Bộ Bài Chuẩn (USA)
        </h3>
        <p>
          Mỗi người nhận <strong>45 toa tàu</strong> cùng màu,{" "}
          <strong>4 thẻ Toa Tàu</strong> và <strong>3 Vé Đích</strong> (phải
          chọn giữ <strong>ít nhất 2 vé</strong>). Bộ bài gồm{" "}
          <strong>110 thẻ</strong> (12 thẻ × 8 màu + 14 thẻ{" "}
          <strong>Đầu Máy cầu vồng</strong> đa năng).
        </p>
      </section>

      <section className="rounded-xl border border-slate-700/70 bg-slate-800/40 p-3 space-y-1.5">
        <h3 className="font-extrabold text-sky-300 text-sm">
          2. Ba Hành Động Trong Lượt (chọn đúng 1)
        </h3>
        <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
          <li>
            <strong>Rút Thẻ Toa Tàu (2 lá):</strong> Lấy từ 5 lá ngửa hoặc rút
            úp từ chồng bài. Nếu lấy <strong>Đầu Máy ngửa</strong> thì chỉ được
            lấy đúng <strong>1 lá đó</strong> (và không được lấy Đầu Máy ngửa ở
            lượt rút thứ 2). Hễ có từ <strong>3 Đầu Máy ngửa</strong> trên bàn
            sẽ tự động thay mới cả 5 lá!
          </li>
          <li>
            <strong>Chiếm Tuyến Đường Ray:</strong> Đánh bộ thẻ cùng màu với
            tuyến (tuyến <strong>Xám</strong> dùng màu nào cũng được, Đầu Máy
            thay cho mọi màu) để đặt toa tàu và ăn điểm ngay:{" "}
            <code>1→1đ, 2→2đ, 3→4đ, 4→7đ, 5→10đ, 6→15đ</code>.
          </li>
          <li>
            <strong>Luật Tuyến Đôi:</strong> Trong ván <strong>2–3 người</strong>,
            chỉ 1 bên tuyến đôi được xây (bên còn lại bị khóa). Trong ván{" "}
            <strong>4–5 người</strong>, cả 2 bên đều mở nhưng 1 người không được
            chiếm cả hai.
          </li>
          <li>
            <strong>Rút Vé Đích Mới:</strong> Rút 3 Vé Đích và phải giữ{" "}
            <strong>ít nhất 1 vé</strong>.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-emerald-700/50 bg-emerald-950/25 p-3 space-y-1.5">
        <h3 className="font-extrabold text-emerald-300 text-sm">
          3. Kết Thúc Ván & Tính Điểm Cuối Game
        </h3>
        <ul className="list-disc pl-5 space-y-1 text-emerald-100/90">
          <li>
            Khi có người còn <strong>≤ 2 toa tàu</strong>, tất cả mọi người (kể
            cả người kích hoạt) được đi thêm đúng <strong>1 lượt cuối cùng</strong>.
          </li>
          <li>
            <strong>Vé Đích:</strong> Nối thông 2 thành phố được{" "}
            <strong>+điểm</strong>; không hoàn thành bị{" "}
            <strong>-điểm tương ứng</strong>!
          </li>
          <li>
            <strong>Tuyến Đường Liên Tục Dài Nhất:</strong> Thưởng ngay{" "}
            <strong>+10 điểm</strong> (nếu hòa độ dài thì tất cả người dẫn đầu
            đều được +10đ).
          </li>
        </ul>
      </section>
    </div>
  );
}
