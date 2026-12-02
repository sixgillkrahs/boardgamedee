"use client";

import React, { useState } from "react";
import { AzulCanvas } from "@/components/azul-canvas";
import {
  getFactoryCountForSeats,
  type AzulBoardVariant,
  type AzulConfig,
  type AzulPlayerView,
} from "@/cartridges/azul";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

export function AzulRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  const azulView: AzulPlayerView | null = snapshot?.playerView
    ? (snapshot.playerView as AzulPlayerView)
    : null;

  const [animQueueBusy, setAnimQueueBusy] = useState(false);

  const cfg: AzulConfig = {
    boardVariant:
      (snapshot?.room.config?.boardVariant as AzulBoardVariant | undefined) ??
      "standard",
    timers: {
      turnSeconds: snapshot?.room.config?.timers?.turnSeconds ?? 45,
    },
  };

  const updateConfig = (patch: Partial<AzulConfig>) => {
    if (!snapshot) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: {
        ...cfg,
        ...patch,
      },
    });
  };

  const seatCount = snapshot?.seats.length ?? 0;
  const factoryCount = getFactoryCountForSeats(Math.max(2, seatCount));

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-0.5 sm:p-1.5"
      }`}
    >
      <div className="flex-1 min-h-0 h-full relative w-full rounded-xl sm:rounded-2xl overflow-hidden border-[2px] border-sky-900/80 bg-[#071726]">
        <AzulCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbyVariant={cfg.boardVariant}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={azulView}
          soundEnabled={soundEnabled}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
          onAnimQueueBusyChange={setAnimQueueBusy}
        />

        {/* 1. LOBBY FLOATING PALACE PANEL */}
        {(isLobby || !azulView) && snapshot && (
          <div className="absolute inset-x-0 bottom-2 sm:bottom-5 z-20 flex flex-col items-center pointer-events-none px-2 sm:px-4">
            <div className="pointer-events-auto w-full max-w-2xl max-h-[64dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/70 bg-[#0B2239]/95 backdrop-blur-md p-3 sm:p-4 shadow-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-800/70 pb-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-sky-600 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200">
                    AZUL
                  </span>
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-200">
                    Sảnh Chờ Azul ({seatCount}/4 Người Chơi)
                  </span>
                </div>
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  {factoryCount} Đĩa Gốm • 100 Gạch Azulejo
                </span>
              </div>

              {/* Board Variant Selector: Standard Color Wall vs Gray Free-Placement Wall */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ boardVariant: "standard" })}
                  className={`rounded-xl border-2 px-3 py-2 text-left transition cursor-pointer disabled:cursor-default ${
                    cfg.boardVariant === "standard"
                      ? "border-amber-400 bg-sky-900/90 text-white shadow-md"
                      : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-sky-600/60"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Mặt A • Chuẩn Quốc Tế
                  </div>
                  <div className="text-xs font-extrabold">
                    {cfg.boardVariant === "standard" ? "✓ " : ""}Tường Màu Chuẩn
                  </div>
                </button>

                <button
                  type="button"
                  disabled={busy || !snapshot.isHost}
                  onClick={() => updateConfig({ boardVariant: "gray" })}
                  className={`rounded-xl border-2 px-3 py-2 text-left transition cursor-pointer disabled:cursor-default ${
                    cfg.boardVariant === "gray"
                      ? "border-amber-400 bg-indigo-950/90 text-white shadow-md"
                      : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-sky-600/60"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Mặt B • Nâng Cao
                  </div>
                  <div className="text-xs font-extrabold">
                    {cfg.boardVariant === "gray" ? "✓ " : ""}Tường Xám Tự Do
                  </div>
                </button>
              </div>

              {/* Seats List */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {Array.from({ length: 4 }, (_, idx) => {
                  const seat = snapshot.seats[idx];
                  if (!seat) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="rounded-xl border border-dashed border-sky-800/70 bg-slate-950/40 px-2.5 py-2 text-center text-[11px] text-slate-500"
                      >
                        Ghế #{idx + 1} trống
                      </div>
                    );
                  }
                  return (
                    <div
                      key={seat.seatNo}
                      className="rounded-xl border border-sky-700/70 bg-sky-950/70 px-2.5 py-2 flex items-center justify-between gap-1.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">
                          {seat.displayName}
                        </div>
                        <div className="text-[10px] text-sky-300">
                          {seat.isBot
                            ? "🤖 Bot AI"
                            : seat.actorId === snapshot.room.hostActorId
                              ? "👑 Chủ phòng"
                              : "👤 Người chơi"}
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
                  {snapshot.isHost && seatCount < 4 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                      className="rounded-xl border border-sky-500/50 bg-sky-900/60 hover:bg-sky-800/70 px-3 py-2 text-xs font-bold text-sky-100 transition cursor-pointer disabled:opacity-50"
                    >
                      + Thêm Bot AI
                    </button>
                  )}
                  <span className="text-[11px] text-slate-300">
                    Cần 2–4 nghệ nhân
                  </span>
                </div>

                {snapshot.isHost ? (
                  <button
                    type="button"
                    disabled={busy || seatCount < 2}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 px-5 py-2 text-xs sm:text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg transition cursor-pointer disabled:opacity-45"
                  >
                    BẮT ĐẦU VÁN AZUL
                  </button>
                ) : (
                  <span className="rounded-lg bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-amber-200">
                    Đang chờ chủ phòng bắt đầu…
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. MATCH OVER SCOREBOARD & END-GAME BONUS BREAKDOWN (waits for tile animations!) */}
        {!isLobby &&
          azulView &&
          azulView.phase === "match_over" &&
          !animQueueBusy &&
          snapshot && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3">
              <div className="w-full max-w-xl rounded-2xl border-2 border-amber-400 bg-[#0B2239] p-4 sm:p-5 shadow-2xl space-y-4">
                <div className="text-center space-y-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    🏛️ Hoàn Thành Cung Điện Évora
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-white">
                    {azulView.winReasonVi ?? "Kết thúc ván đấu!"}
                  </h2>
                </div>

                <div className="overflow-x-auto rounded-xl border border-sky-800/80 bg-slate-950/50">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-sky-800/70 bg-sky-950/80 text-[10px] uppercase tracking-wider text-sky-300">
                      <tr>
                        <th className="px-3 py-2">Nghệ nhân</th>
                        <th className="px-2 py-2 text-center">Hàng (+2)</th>
                        <th className="px-2 py-2 text-center">Cột (+7)</th>
                        <th className="px-2 py-2 text-center">5 Màu (+10)</th>
                        <th className="px-3 py-2 text-right">Tổng điểm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-900/60">
                      {[...azulView.seats]
                        .sort((a, b) => {
                          if (b.score !== a.score) return b.score - a.score;
                          return (
                            (b.endGameBonus?.rows ?? 0) -
                            (a.endGameBonus?.rows ?? 0)
                          );
                        })
                        .map((s) => {
                          const isWinner = azulView.winnerSeatNos.includes(
                            s.seatNo
                          );
                          const bonus = s.endGameBonus;
                          return (
                            <tr
                              key={s.seatNo}
                              className={
                                isWinner ? "bg-amber-500/15" : "bg-transparent"
                              }
                            >
                              <td className="px-3 py-2.5 font-bold text-white">
                                {isWinner ? "🏆 " : ""}
                                {s.displayName}
                              </td>
                              <td className="px-2 py-2.5 text-center text-sky-200">
                                {bonus ? `${bonus.rows} (+${bonus.rowPoints})` : "—"}
                              </td>
                              <td className="px-2 py-2.5 text-center text-emerald-300">
                                {bonus ? `${bonus.cols} (+${bonus.colPoints})` : "—"}
                              </td>
                              <td className="px-2 py-2.5 text-center text-amber-300">
                                {bonus
                                  ? `${bonus.colors} (+${bonus.colorPoints})`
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
                      onClick={() =>
                        void sendRoomAction({ type: "REMATCH" })
                      }
                      className="rounded-xl border border-sky-600/60 bg-sky-900/60 hover:bg-sky-800/70 px-4 py-2 text-xs font-bold text-sky-100 cursor-pointer"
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

export function AzulConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg: AzulConfig = {
    boardVariant:
      (snapshot?.room.config?.boardVariant as AzulBoardVariant | undefined) ??
      "standard",
    timers: {
      turnSeconds: snapshot?.room.config?.timers?.turnSeconds ?? 45,
    },
  };

  const canEdit = Boolean(snapshot?.isHost && isLobby && !busy);

  const patchConfig = (next: Partial<AzulConfig>) => {
    if (!canEdit) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...next },
    });
  };

  return (
    <div className="space-y-4 text-slate-200">
      <div className="space-y-2">
        <div className="font-bold text-amber-300">Mặt Bảng Cung Điện</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => patchConfig({ boardVariant: "standard" })}
            className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer disabled:opacity-60 ${
              cfg.boardVariant === "standard"
                ? "border-amber-400 bg-sky-900/60 text-white"
                : "border-slate-700 bg-slate-800/60 text-slate-300"
            }`}
          >
            <div className="font-bold">Tường Màu Chuẩn (Mặt A)</div>
            <div className="text-[11px] text-slate-400">
              Vị trí 5 màu cố định theo đường chéo chính thức.
            </div>
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => patchConfig({ boardVariant: "gray" })}
            className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer disabled:opacity-60 ${
              cfg.boardVariant === "gray"
                ? "border-amber-400 bg-indigo-900/60 text-white"
                : "border-slate-700 bg-slate-800/60 text-slate-300"
            }`}
          >
            <div className="font-bold">Tường Xám Tự Do (Mặt B)</div>
            <div className="text-[11px] text-slate-400">
              Tự chọn cột ốp tường (không trùng màu hàng/cột).
            </div>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-amber-300">Thời gian mỗi lượt</span>
          <span className="font-mono font-bold text-sky-300">
            {cfg.timers?.turnSeconds ?? 45} giây
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[30, 45, 60, 90].map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit}
              onClick={() => patchConfig({ timers: { turnSeconds: sec } })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60 ${
                (cfg.timers?.turnSeconds ?? 45) === sec
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-slate-700 bg-slate-800 text-slate-300"
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      {!isLobby && (
        <p className="text-[11px] text-slate-400">
          Cấu hình chỉ có thể thay đổi khi phòng đang ở Sảnh Chờ.
        </p>
      )}
    </div>
  );
}

export function AzulRulesContent() {
  return (
    <div className="space-y-4 text-slate-200 leading-relaxed">
      <section className="rounded-xl border border-sky-800/60 bg-sky-950/35 p-3 space-y-1.5">
        <h3 className="font-extrabold text-amber-300 text-sm">
          1. Mục Tiêu & Thiết Lập Chuẩn (Next Move Games)
        </h3>
        <p>
          Bạn vào vai nghệ nhân lát gạch gốm <strong>Azulejo</strong> cho Cung
          điện Hoàng gia Évora. Bộ game gồm <strong>100 viên gạch</strong> (20
          viên mỗi màu: Xanh Lam, Vàng, Đỏ, Đen, Ngọc Bích) và 1 thẻ{" "}
          <strong>Đi Trước ①</strong>.
        </p>
        <ul className="list-disc pl-5 space-y-1 text-slate-300">
          <li>
            Số Đĩa Gốm (Factory Displays): <strong>5 đĩa</strong> (2 người),{" "}
            <strong>7 đĩa</strong> (3 người), <strong>9 đĩa</strong> (4 người)
            — mỗi đĩa bày 4 gạch mỗi vòng.
          </li>
          <li>
            Nếu túi hết gạch giữa chừng, toàn bộ gạch bỏ trong Nắp Hộp sẽ được
            xáo lại vào túi.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-slate-700/70 bg-slate-800/40 p-3 space-y-1.5">
        <h3 className="font-extrabold text-sky-300 text-sm">
          2. Giai Đoạn 1: Nhặt Gạch (Factory Offer)
        </h3>
        <p>Đến lượt mình, bạn chọn 1 trong 2 cách:</p>
        <ul className="list-disc pl-5 space-y-1 text-slate-300">
          <li>
            <strong>Lấy từ 1 Đĩa Gốm:</strong> Nhặt <em>tất cả</em> gạch cùng 1
            màu trên đĩa đó; các viên màu khác trên đĩa sẽ được đẩy vào{" "}
            <strong>Giữa Bàn</strong>.
          </li>
          <li>
            <strong>Lấy từ Giữa Bàn:</strong> Nhặt <em>tất cả</em> gạch cùng 1
            màu ở giữa bàn. Người <strong>đầu tiên</strong> lấy gạch từ Giữa Bàn
            trong vòng phải nhận thêm thẻ <strong>①</strong> vào{" "}
            <strong>Sàn Vỡ</strong> (-1 điểm), đổi lại sẽ được{" "}
            <strong>đi trước ở vòng sau</strong>.
          </li>
          <li>
            <strong>Xếp vào Hàng Đợi (1–5):</strong> Chọn 1 trong 5 Hàng Đợi
            bên trái để xếp gạch (từ phải sang trái). Mỗi hàng chỉ chứa 1 màu và
            không được xếp màu đã có sẵn trên hàng tương ứng của Tường 5×5. Các
            viên dư tràn ra (hoặc nếu bạn chủ động bỏ) sẽ rơi xuống{" "}
            <strong>Sàn Vỡ</strong>.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-slate-700/70 bg-slate-800/40 p-3 space-y-1.5">
        <h3 className="font-extrabold text-emerald-300 text-sm">
          3. Giai Đoạn 2: Ốp Tường & Tính Điểm Liền Kề
        </h3>
        <p>
          Khi tất cả Đĩa Gốm và Giữa Bàn đã hết gạch, mỗi người xét 5 Hàng Đợi
          từ trên xuống dưới:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-slate-300">
          <li>
            Hàng nào <strong>đã đầy</strong> sẽ đưa <strong>1 viên</strong> sang
            ô màu tương ứng trên <strong>Tường 5×5</strong> (các viên còn lại
            của hàng đó đưa vào Nắp Hộp). Hàng chưa đầy được giữ nguyên cho vòng
            sau.
          </li>
          <li>
            <strong>Tính điểm ngay khi ốp:</strong> Viên đứng lẻ được{" "}
            <strong>+1 điểm</strong>. Nếu nối liền mạch theo hàng ngang hoặc cột
            dọc, bạn cộng đúng số viên trong chuỗi đó. Nếu nối{" "}
            <strong>cả ngang lẫn dọc</strong>, viên mới đặt được tính điểm cho{" "}
            <strong>cả 2 chiều</strong>!
          </li>
          <li>
            <strong>Trừ điểm Sàn Vỡ:</strong> 7 ô sàn trừ lần lượt{" "}
            <code>-1, -1, -2, -2, -2, -3, -3</code> (tối đa -14đ). Điểm tổng
            không bao giờ tụt xuống dưới <code>0</code>.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-3 space-y-1.5">
        <h3 className="font-extrabold text-amber-300 text-sm">
          4. Kết Thúc Ván & Điểm Thưởng Cuối Game
        </h3>
        <p>
          Ván đấu kết thúc ngay sau giai đoạn Ốp Tường mà có ít nhất 1 người
          hoàn thành <strong>1 hàng ngang đủ 5 gạch</strong> trên Tường 5×5:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-amber-100/90">
          <li>
            <strong>+2 điểm</strong> cho mỗi <strong>Hàng ngang</strong> hoàn
            chỉnh (5 gạch).
          </li>
          <li>
            <strong>+7 điểm</strong> cho mỗi <strong>Cột dọc</strong> hoàn chỉnh
            (5 gạch).
          </li>
          <li>
            <strong>+10 điểm</strong> cho mỗi <strong>Màu gạch</strong> bạn đã
            ốp đủ cả 5 viên trên tường.
          </li>
          <li>
            Hòa điểm: Ai hoàn thành nhiều hàng ngang hơn sẽ thắng (nếu vẫn bằng
            thì cùng thắng).
          </li>
        </ul>
      </section>
    </div>
  );
}
