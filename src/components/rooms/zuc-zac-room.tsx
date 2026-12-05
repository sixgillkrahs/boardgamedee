"use client";

import React from "react";
import { ZucZacCanvas } from "@/components/zuc-zac-canvas";
import {
  ZUC_ZAC_MODES,
  type ZucZacConfig,
  type ZucZacMode,
  type ZucZacPlayerView,
} from "@/cartridges/zuc-zac";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const MODE_KEYS: ZucZacMode[] = ["classic", "attack", "combo", "arena"];

export function ZucZacRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  const zzView: ZucZacPlayerView | null =
    snapshot?.playerView ? (snapshot.playerView as ZucZacPlayerView) : null;
  const cfg = (snapshot?.room.config as ZucZacConfig | undefined) ?? {
    mode: "classic" as ZucZacMode,
    timers: { turnSeconds: 45 },
  };
  const currentMode: ZucZacMode = ZUC_ZAC_MODES[cfg.mode] ? cfg.mode : "classic";

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-1 sm:p-1.5 [@media(max-height:500px)]:p-0.5"
      }`}
    >
      <div className="flex-1 min-h-0 relative w-full h-full overflow-hidden">
        <ZucZacCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={zzView}
          soundEnabled={soundEnabled}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
        />

        {isLobby && snapshot && (
          <div className="absolute inset-x-0 bottom-4 sm:bottom-7 [@media(max-height:500px)]:bottom-1.5 z-20 flex flex-col items-center pointer-events-none px-3">
            <div className="pointer-events-auto w-full max-w-lg [@media(max-height:500px)]:max-w-2xl flex flex-col gap-2.5 [@media(max-height:500px)]:gap-1.5">
              {/* Compact Mode Switcher Bar (Host clickable, Guests view) */}
              <div className="rounded-2xl border-2 border-amber-400/80 bg-slate-950/90 backdrop-blur-md p-3 [@media(max-height:500px)]:p-2 shadow-2xl space-y-2 [@media(max-height:500px)]:space-y-1.5">
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5 [@media(max-height:500px)]:pb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950 shrink-0">
                      ZUC ZAC
                    </span>
                    <span className="text-xs font-extrabold text-amber-200 truncate">
                      {ZUC_ZAC_MODES[currentMode].nameVi}
                    </span>
                  </div>
                  <span className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 text-[11px] font-mono font-black text-emerald-300 shrink-0">
                    {snapshot.seats.length}/6 người
                  </span>
                </div>

                {/* Quick 4-Mode Selector for Host */}
                {snapshot.isHost && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {MODE_KEYS.map((mk) => {
                      const active = currentMode === mk;
                      return (
                        <button
                          key={mk}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "UPDATE_CONFIG",
                              config: { ...cfg, mode: mk },
                            })
                          }
                          className={`rounded-lg border px-1.5 py-1.5 [@media(max-height:500px)]:py-1 text-[10.5px] font-extrabold transition ${
                            active
                              ? "border-amber-300 bg-amber-400 text-slate-950 shadow"
                              : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-amber-400/60"
                          }`}
                        >
                          {ZUC_ZAC_MODES[mk].shortVi}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Player Roster Grid (2 cols on tablet/desktop/landscape so 6 players never overflow!) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 [@media(max-height:500px)]:grid-cols-3 gap-1.5 max-h-[180px] [@media(max-height:500px)]:max-h-[92px] overflow-y-auto pr-0.5">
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
                      Có thể chơi Solo hoặc + Thêm Bot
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

              {/* Action Buttons */}
              {snapshot.isHost ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || snapshot.seats.length >= 6}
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
                  disabled={busy || snapshot.seats.length >= 6}
                  onClick={() => void sendRoomAction({ type: "JOIN" })}
                  className="w-full rounded-xl border-2 border-amber-300 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 px-5 py-2.5 [@media(max-height:500px)]:py-1.5 text-xs font-black uppercase text-slate-950 shadow-lg"
                >
                  Ngồi Vào Bàn
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/60 bg-slate-950/90 px-3 py-2">
                  <span className="text-xs font-semibold text-amber-200">
                    Đang chờ Chủ phòng bắt đầu ván Zuc Zac...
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

        {!isLobby && zzView?.step === "Finished" && (
          <div className="absolute inset-x-0 bottom-4 [@media(max-height:500px)]:bottom-2 z-20 flex justify-center pointer-events-none px-4">
            <div className="pointer-events-auto max-w-md max-h-[85dvh] overflow-y-auto w-full rounded-2xl border-2 border-amber-400 bg-slate-950/95 p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl text-center space-y-2.5">
              <div className="inline-block rounded-md bg-amber-400 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-slate-950">
                TỔNG KẾT ZUC ZAC
              </div>
              <p className="text-sm font-black text-amber-100 leading-snug">
                {zzView.winReasonVi}
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-left text-xs">
                {[...zzView.seats]
                  .sort((a, b) => b.score - a.score)
                  .map((s, idx) => (
                    <div
                      key={s.seatNo}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                        zzView.winnerSeatNos.includes(s.seatNo)
                          ? "border-amber-400 bg-amber-500/20 text-amber-200"
                          : "border-slate-800 bg-slate-900/80 text-slate-300"
                      }`}
                    >
                      <span className="font-bold truncate">
                        #{idx + 1} {s.displayName}
                      </span>
                      <span className="font-mono font-black shrink-0 ml-2">
                        {s.score}đ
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

export function ZucZacConfigContent({
  snapshot,
  isLobby,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config as ZucZacConfig | undefined) ?? {
    mode: "classic" as ZucZacMode,
    timers: { turnSeconds: 45 },
  };
  const currentMode: ZucZacMode = ZUC_ZAC_MODES[cfg.mode] ? cfg.mode : "classic";

  return (
    <div data-sakuga-native="true" className="space-y-3 text-xs text-[#1d1a4a]">
      <div className="rounded-2xl border-[2.4px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_5px_0_#d7d3ff] space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-md border-[1.8px] border-[#1d1a4a] bg-[#ff5fa8] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
            Chế độ
          </span>
          <p className="font-black text-[#1d1a4a] uppercase tracking-wider">
            Chế Độ Chơi Zuc Zac
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MODE_KEYS.map((mk) => {
            const meta = ZUC_ZAC_MODES[mk];
            const active = currentMode === mk;
            return (
              <button
                key={mk}
                type="button"
                disabled={!isLobby || !snapshot?.isHost}
                onClick={() =>
                  void sendRoomAction({
                    type: "UPDATE_CONFIG",
                    config: { ...cfg, mode: mk },
                  })
                }
                className={`rounded-xl border-[2px] border-[#1d1a4a] p-2.5 text-left transition cursor-pointer disabled:cursor-default ${
                  active
                    ? "bg-[#fef08a] text-[#1d1a4a] shadow-[3px_3px_0_#1d1a4a]"
                    : "bg-[#fbfaff] text-[#1d1a4a] hover:bg-[#f1eeff]"
                }`}
              >
                <div className="font-black text-xs">{meta.nameVi}</div>
                <p className="text-[11px] text-[#5e588c] font-semibold mt-0.5 leading-snug">
                  {meta.descVi}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border-[2.4px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_5px_0_#d7d3ff] flex items-center justify-between gap-3">
        <div>
          <p className="font-black text-[#1d1a4a]">Thời Gian Mỗi Lượt</p>
          <p className="text-[11px] font-semibold text-[#5e588c]">
            Hết giờ hệ thống tự lấy bài cao điểm nhất hoặc chịu phạt (15–180 giây)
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
                    timers: {
                      turnSeconds: Math.max(15, (cfg.timers?.turnSeconds ?? 45) - 15),
                    },
                  },
                })
              }
              className="w-8 h-8 rounded-lg border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] font-black text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] cursor-pointer"
            >
              -
            </button>
          )}
          <span className="font-mono font-black text-[#1d1a4a] rounded-lg border-[2px] border-[#1d1a4a] bg-[#fef08a] px-2.5 py-1 text-center">
            {cfg.timers?.turnSeconds ?? 45}s
          </span>
          {isLobby && snapshot?.isHost && (
            <button
              type="button"
              onClick={() =>
                void sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...cfg,
                    timers: {
                      turnSeconds: Math.min(180, (cfg.timers?.turnSeconds ?? 45) + 15),
                    },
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

export function ZucZacRulesContent() {
  return (
    <div data-sakuga-native="true" className="space-y-3 text-[#363166] leading-relaxed">
      <div className="rounded-2xl border-[2.4px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_5px_0_#d7d3ff] space-y-2">
        <p className="font-black text-[#b45309] text-xs uppercase tracking-wider">
          1. Thành Phần & Thiết Lập Chuẩn Zuc Zac
        </p>
        <ul className="list-disc pl-4 space-y-1 text-[11.5px] font-medium">
          <li>
            <strong className="text-[#1d1a4a]">5 viên xúc xắc 6 mặt</strong>,{" "}
            <strong className="text-[#1d1a4a]">38 lá bài mục tiêu</strong> (từ 4đ đến 22đ) và{" "}
            <strong className="text-[#1d1a4a]">15 token xu</strong> (5 Xu Vàng +15đ & 10 Xu Đỏ -5đ).
          </li>
          <li>
            Đầu ván, bày ngửa <strong className="text-[#1d1a4a]">7 lá bài</strong> ra giữa bàn; 31 lá còn lại làm chồng bài rút.
          </li>
        </ul>
      </div>

      <div className="rounded-2xl border-[2.4px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_5px_0_#d7d3ff] space-y-2">
        <p className="font-black text-[#047857] text-xs uppercase tracking-wider">
          2. Diễn Biến Một Lượt Chơi
        </p>
        <ol className="list-decimal pl-4 space-y-1.5 text-[11.5px] font-medium">
          <li>
            <strong className="text-[#1d1a4a]">Tung 5 xúc xắc (tối đa 3 lần):</strong> Sau lần 1 và lần 2, bấm trực tiếp vào từng viên xúc xắc để{" "}
            <strong className="text-[#1d1a4a]">GIỮ</strong> các mặt ưng ý rồi bấm{" "}
            <strong className="text-[#1d1a4a]">Tung lại</strong> những viên còn lại.
          </li>
          <li>
            <strong className="text-[#1d1a4a]">Lấy lá bài mục tiêu:</strong> Mọi lá bài trên bàn khớp với 5 xúc xắc hiện tại sẽ phát sáng viền xanh lá. Bấm vào 1 lá bài bất kỳ đang sáng để thu thập ngay (có thể lấy ngay từ lần tung 1 hoặc 2) và lật bổ sung lá mới.
          </li>
          <li>
            <strong className="text-[#1d1a4a]">Jackpot ZUC ZAC (+15đ):</strong> Nếu tung ra cả{" "}
            <strong className="text-[#1d1a4a]">5 mặt giống hệt nhau</strong>, bạn lập tức nhận thưởng 1{" "}
            <strong className="text-[#1d1a4a]">Xu Vàng (+15 điểm)</strong> từ ngân hàng!
          </li>
          <li>
            <strong className="text-[#1d1a4a]">Trượt lượt (-5đ & +1 bài ra bàn):</strong> Nếu sau 3 lần tung không khớp lá nào (hoặc tự bỏ lượt), bạn nhận{" "}
            <strong className="text-[#1d1a4a]">1 Xu Đỏ (-5 điểm)</strong> và lật thêm 1 lá bài mới đặt lên bàn.
          </li>
        </ol>
      </div>

      <div className="rounded-2xl border-[2.4px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_5px_0_#d7d3ff] space-y-2">
        <p className="font-black text-[#5a4fd8] text-xs uppercase tracking-wider">
          3. 4 Chế Độ Chơi Tích Hợp & Điều Kiện Kết Thúc
        </p>
        <ul className="list-disc pl-4 space-y-1 text-[11.5px] font-medium">
          <li>
            <strong className="text-[#1d1a4a]">Cơ Bản (Classic):</strong> Chơi 1–6 người, thi gom điểm cao nhất.
          </li>
          <li>
            <strong className="text-[#1d1a4a]">Tấn Công (Cướp Bài):</strong> Ngoài lấy bài trên bàn, bạn có thể bấm nút{" "}
            <strong className="text-[#1d1a4a]">CƯỚP</strong> trên thẻ đối thủ nếu 5 xúc xắc khớp lá bài trên cùng của họ.
          </li>
          <li>
            <strong className="text-[#1d1a4a]">Combo Mở Rộng:</strong> Một bộ 5 xúc xắc khớp nhiều lá có thể ăn tối đa{" "}
            <strong className="text-[#1d1a4a]">2 lá/lượt</strong> và nhận thêm{" "}
            <strong className="text-[#1d1a4a]">+3đ Combo</strong>.
          </li>
          <li>
            <strong className="text-[#1d1a4a]">Đấu Trường Sinh Tử:</strong> Mỗi người có 3 mạng; trượt lượt mất 1 mạng. Ai trụ lại cuối cùng hoặc cao điểm nhất khi hết bài sẽ thắng.
          </li>
          <li>
            <strong className="text-[#1d1a4a]">Kết thúc ván:</strong> Khi chồng rút hết bài, bàn chạm mốc{" "}
            <strong className="text-[#1d1a4a]">12 lá</strong>, hoặc hết Xu Đỏ phạt. Tổng điểm = Điểm bài + 15×Xu Vàng - 5×Xu Đỏ (+ thưởng Combo).
          </li>
        </ul>
      </div>
    </div>
  );
}
