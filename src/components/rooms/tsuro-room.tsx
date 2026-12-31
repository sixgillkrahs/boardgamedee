"use client";

import React, { useEffect, useState } from "react";
import { TsuroCanvas } from "@/components/tsuro-canvas";
import type { TsuroConfig, TsuroPlayerView } from "@/cartridges/tsuro";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

export function TsuroRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  const view: TsuroPlayerView | null =
    snapshot?.playerView ? (snapshot.playerView as TsuroPlayerView) : null;

  // Delay the summary panel so players can watch the final pawn move
  const [showSummary, setShowSummary] = useState(false);
  useEffect(() => {
    if (view?.step !== "Finished") {
      setShowSummary(false);
      return;
    }
    const timer = window.setTimeout(() => setShowSummary(true), 1800);
    return () => window.clearTimeout(timer);
  }, [view?.step]);

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-1 sm:p-1.5 [@media(max-height:500px)]:p-0.5"
      }`}
    >
      <div className="flex-1 min-h-0 relative w-full h-full overflow-hidden rounded-xl">
        <TsuroCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={view}
          soundEnabled={soundEnabled}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
        />

        {isLobby && snapshot && (
          <div className="absolute inset-x-0 bottom-4 sm:bottom-7 [@media(max-height:500px)]:bottom-1.5 z-20 flex flex-col items-center pointer-events-none px-3">
            <div className="pointer-events-auto w-full max-w-lg [@media(max-height:500px)]:max-w-2xl flex flex-col gap-2.5 [@media(max-height:500px)]:gap-1.5">
              <div className="rounded-2xl border-2 border-amber-400/80 bg-slate-950/90 backdrop-blur-md p-3 [@media(max-height:500px)]:p-2 shadow-2xl space-y-2 [@media(max-height:500px)]:space-y-1.5">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5 [@media(max-height:500px)]:pb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950 shrink-0">
                      TSURO
                    </span>
                    <span className="text-xs font-extrabold text-amber-200 truncate">
                      Đường Đi 6×6
                    </span>
                  </div>
                  <span className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 text-[11px] font-mono font-black text-emerald-300 shrink-0">
                    {snapshot.seats.length}/8 người
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 [@media(max-height:500px)]:grid-cols-3 gap-1.5 max-h-[150px] [@media(max-height:500px)]:max-h-[92px] overflow-y-auto pr-0.5">
                  {snapshot.seats.map((seat) => {
                    const isRoomHost = seat.actorId === snapshot.room.hostActorId;
                    const isMe = seat.seatNo === snapshot.viewerSeatNo;
                    const canRemove = snapshot.isHost && !isRoomHost;
                    return (
                      <div
                        key={seat.seatNo}
                        className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 [@media(max-height:500px)]:py-1 ${
                          isMe
                            ? "border-amber-400/80 bg-amber-500/15"
                            : "border-slate-700/80 bg-slate-900/85"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-[10px] font-black text-amber-300">
                            #{seat.seatNo}
                          </span>
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {seat.displayName}
                            {isMe ? " (Bạn)" : ""}
                          </span>
                          {seat.isBot && (
                            <span className="rounded bg-sky-500/20 border border-sky-400/40 px-1 text-[9px] font-black text-sky-300 shrink-0">
                              Bot
                            </span>
                          )}
                        </div>
                        {canRemove ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void sendRoomAction({
                                type: "REMOVE_SEAT",
                                targetSeatNo: seat.seatNo,
                              })
                            }
                            className="shrink-0 rounded-md border border-rose-500/50 bg-rose-950/70 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-800/80"
                          >
                            Xóa
                          </button>
                        ) : (
                          <span className="shrink-0 text-[10px] font-bold text-emerald-400">
                            {isRoomHost ? "Chủ" : "Sẵn"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {snapshot.seats.length < 2 && (
                    <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/50 px-2.5 py-1.5 text-[11px] text-slate-400 italic">
                      Cần ít nhất 2 người (hoặc + Thêm Bot)
                    </div>
                  )}
                </div>

                {!snapshot.configValidation.valid &&
                  snapshot.configValidation.error && (
                    <p className="text-[11px] font-bold text-rose-300 text-center">
                      {snapshot.configValidation.error}
                    </p>
                  )}
              </div>

              {snapshot.isHost ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || snapshot.seats.length >= 8}
                    onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                    className="flex-1 rounded-xl border-2 border-sky-400 bg-sky-500/90 hover:bg-sky-400 disabled:opacity-40 px-4 py-2.5 [@media(max-height:500px)]:py-1.5 text-xs font-black text-slate-950 shadow-lg transition"
                  >
                    + Thêm Bot
                  </button>
                  <button
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="flex-[1.4] rounded-xl border-2 border-amber-300 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 px-5 py-2.5 [@media(max-height:500px)]:py-1.5 text-xs font-black uppercase tracking-wide text-slate-950 shadow-lg transition"
                  >
                    BẮT ĐẦU GAME
                  </button>
                </div>
              ) : snapshot.viewerSeatNo === null ? (
                <button
                  type="button"
                  disabled={busy || snapshot.seats.length >= 8}
                  onClick={() => void sendRoomAction({ type: "JOIN" })}
                  className="w-full rounded-xl border-2 border-amber-300 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 px-5 py-2.5 [@media(max-height:500px)]:py-1.5 text-xs font-black uppercase text-slate-950 shadow-lg"
                >
                  Ngồi Vào Bàn
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/60 bg-slate-950/90 px-3 py-2">
                  <span className="text-xs font-semibold text-amber-200">
                    Đang chờ Chủ phòng bắt đầu ván Tsuro...
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "LEAVE" })}
                    className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
                  >
                    Rời Bàn
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {!isLobby && view?.step === "Finished" && showSummary && (
          <div className="absolute inset-x-0 bottom-4 [@media(max-height:500px)]:bottom-2 z-20 flex justify-center pointer-events-none px-4">
            <div className="pointer-events-auto max-w-md max-h-[85dvh] overflow-y-auto w-full rounded-2xl border-2 border-amber-400 bg-slate-950/95 p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl text-center space-y-2.5">
              <div className="inline-block rounded-md bg-amber-400 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950">
                TỔNG KẾT TSURO
              </div>
              <p className="text-sm font-black text-amber-100 leading-snug">
                {view.winReasonVi}
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-left text-xs">
                {view.seats.map((s) => (
                  <div
                    key={s.seatNo}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                      view.winnerSeatNos.includes(s.seatNo)
                        ? "border-amber-400 bg-amber-500/20 text-amber-200"
                        : "border-slate-800 bg-slate-900/80 text-slate-300"
                    }`}
                  >
                    <span className="font-bold truncate">
                      #{s.seatNo} {s.displayName}
                    </span>
                    <span className="font-mono font-black shrink-0 ml-2">
                      {view.winnerSeatNos.includes(s.seatNo)
                        ? "Thắng"
                        : s.alive
                          ? "Còn sống"
                          : "Bị loại"}
                    </span>
                  </div>
                ))}
              </div>
              {snapshot?.isHost && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "REMATCH" })}
                  className="w-full rounded-xl border-2 border-amber-300 bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-black uppercase text-slate-950 shadow"
                >
                  Chơi Ván Mới (Về Sảnh)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function TsuroConfigContent({
  snapshot,
  isLobby,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config as TsuroConfig | undefined) ?? {
    timers: { turnSeconds: 45 },
  };
  const turnSeconds = cfg.timers?.turnSeconds ?? 45;

  return (
    <div data-sakuga-native="true" className="space-y-3 text-xs text-[#1d1a4a]">
      <div className="rounded-2xl border-[2.4px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_5px_0_#d7d3ff] space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-md border-[1.8px] border-[#1d1a4a] bg-[#ff5fa8] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
            Bàn chơi
          </span>
          <p className="font-black text-[#1d1a4a] uppercase tracking-wider">
            Thiết Lập Tsuro: Đường Đi
          </p>
        </div>
        <p className="text-[11px] font-semibold text-[#5e588c] leading-snug">
          2–8 người chơi • Bàn 6×6 • 35 mảnh đường duy nhất • Mỗi người cầm 3 mảnh.
          Đặt mảnh đường để dẫn quân đi, đẩy quân đối thủ ra khỏi bàn hoặc va chạm.
          Người trụ lại cuối cùng chiến thắng.
        </p>
      </div>

      <div className="rounded-2xl border-[2.4px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_5px_0_#d7d3ff] flex items-center justify-between gap-3">
        <div>
          <p className="font-black text-[#1d1a4a]">Thời Gian Mỗi Lượt</p>
          <p className="text-[11px] font-semibold text-[#5e588c]">
            Hết giờ hệ thống tự đặt mảnh đường an toàn nhất (15–180 giây)
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isLobby && snapshot?.isHost && (
            <button
              type="button"
              onClick={() =>
                void sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...cfg,
                    timers: { turnSeconds: Math.max(15, turnSeconds - 15) },
                  },
                })
              }
              className="w-8 h-8 rounded-lg border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] font-black text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] cursor-pointer"
            >
              -
            </button>
          )}
          <span className="font-mono font-black text-[#1d1a4a] rounded-lg border-[2px] border-[#1d1a4a] bg-[#fef08a] px-2.5 py-1 text-center">
            {turnSeconds}s
          </span>
          {isLobby && snapshot?.isHost && (
            <button
              type="button"
              onClick={() =>
                void sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...cfg,
                    timers: { turnSeconds: Math.min(180, turnSeconds + 15) },
                  },
                })
              }
              className="w-8 h-8 rounded-lg border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] font-black text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] cursor-pointer"
            >
              +
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TsuroRulesContent() {
  const rules: { title: string; body: string }[] = [
    {
      title: "1. Mục tiêu",
      body: "Dẫn quân của bạn đi an toàn trên bàn 6×6. Người cuối cùng còn quân trên bàn sẽ chiến thắng.",
    },
    {
      title: "2. Chọn vị trí & Lượt chơi",
      body: "Mỗi người cầm 3 mảnh đường và lần lượt chọn 1 chốt trên viền bàn làm vị trí xuất phát. Đến lượt, bạn úp mảnh đường vào ô trống ngay trước quân của mình (được xoay 0°/90°/180°/270°).",
    },
    {
      title: "3. Di chuyển",
      body: "Sau khi đặt mảnh, quân của bạn đi theo đường vẽ trên mảnh đó. Mọi quân khác đang đứng sát cạnh mảnh vừa đặt cũng tự động đi theo đường của chúng.",
    },
    {
      title: "4. Bị loại",
      body: "Quân đi ra khỏi mép bàn sẽ bị loại. Nếu hai quân dừng ở cùng một điểm trên bàn, cả hai cùng bị loại. Mảnh trên tay người bị loại được xáo trở lại chồng bài.",
    },
    {
      title: "5. Rút bài",
      body: "Sau mỗi lượt, mọi người còn sống rút thêm mảnh để đủ 3 mảnh trên tay (nếu chồng bài còn).",
    },
    {
      title: "6. Không tự sát",
      body: "Nếu còn nước đi giúp quân của bạn ở lại trên bàn, bạn không được đặt mảnh khiến quân mình bị loại. Chỉ khi mọi nước đi đều loại quân mình thì mới được chọn.",
    },
    {
      title: "7. Kết thúc",
      body: "Ván đấu kết thúc khi chỉ còn 1 quân trên bàn. Nếu tất cả quân còn lại cùng bị loại trong một lượt, những người đó đồng chiến thắng.",
    },
  ];
  return (
    <div className="space-y-3">
      {rules.map((r) => (
        <div
          key={r.title}
          className="rounded-2xl border-[2px] border-[#1d1a4a] bg-white p-3.5 shadow-[3px_3px_0_#d7d3ff]"
        >
          <h3 className="font-black text-sm text-[#1d1a4a] mb-1">{r.title}</h3>
          <p className="text-xs font-semibold text-[#5e588c] leading-relaxed">
            {r.body}
          </p>
        </div>
      ))}
    </div>
  );
}
