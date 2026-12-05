"use client";

import React from "react";
import { KingOfTokyoDuelCanvas } from "@/components/king-of-tokyo-duel-canvas";
import {
  KOT_SAKUGA_PALETTE,
  SakugaButton,
  useSakugaTheme,
} from "@/components/sakuga-vfx";
import {
  KOT_MONSTER_IDS,
  KOT_MONSTERS,
  type KotPlayerView,
} from "@/cartridges/king-of-tokyo-duel";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const KOT_HTML_INLINE_RE = /(\[!\]|⭐|🏢|⚡|❤️|♥|🐾|🎲)/g;

const KOT_HTML_ICON_SPRITE: Record<
  string,
  { url: string; bgPos: string; bgSize: string; label: string }
> = {
  "[!]": {
    url: "/sprites/kot-duel-dice-pixel.png",
    bgPos: "100% 100%",
    bgSize: "600% 200%",
    label: "Mặt Đặc Biệt",
  },
  "❤️": {
    url: "/sprites/kot-duel-icons-pixel.png",
    bgPos: "0% 0%",
    bgSize: "800% 100%",
    label: "Hồi Máu",
  },
  "♥": {
    url: "/sprites/kot-duel-icons-pixel.png",
    bgPos: "0% 0%",
    bgSize: "800% 100%",
    label: "Máu",
  },
  "⚡": {
    url: "/sprites/kot-duel-icons-pixel.png",
    bgPos: "14.2857% 0%",
    bgSize: "800% 100%",
    label: "Năng Lượng",
  },
  "🎲": {
    url: "/sprites/kot-duel-icons-pixel.png",
    bgPos: "28.5714% 0%",
    bgSize: "800% 100%",
    label: "Xúc Xắc",
  },
  "⭐": {
    url: "/sprites/kot-duel-icons-pixel.png",
    bgPos: "42.8571% 0%",
    bgSize: "800% 100%",
    label: "Danh Vọng",
  },
  "🏢": {
    url: "/sprites/kot-duel-icons-pixel.png",
    bgPos: "57.1429% 0%",
    bgSize: "800% 100%",
    label: "Phá Hủy",
  },
  "🐾": {
    url: "/sprites/kot-duel-icons-pixel.png",
    bgPos: "100% 0%",
    bgSize: "800% 100%",
    label: "Sát Thương",
  },
};

export function renderKotRichText(text: string): React.ReactNode {
  const parts = text.split(KOT_HTML_INLINE_RE);
  return parts.map((part, idx) => {
    const sp = KOT_HTML_ICON_SPRITE[part];
    if (!sp) return <React.Fragment key={idx}>{part}</React.Fragment>;
    return (
      <span
        key={idx}
        role="img"
        aria-label={sp.label}
        title={sp.label}
        className="inline-block align-middle mx-0.5 w-4 h-4 bg-no-repeat"
        style={{
          backgroundImage: `url(${sp.url})`,
          backgroundPosition: sp.bgPos,
          backgroundSize: sp.bgSize,
        }}
      />
    );
  });
}

export function KingOfTokyoDuelRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  useSakugaTheme(KOT_SAKUGA_PALETTE);

  const kotView: KotPlayerView | null =
    snapshot?.playerView ? (snapshot.playerView as KotPlayerView) : null;

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col lg:flex-row w-full gap-1 overflow-hidden ${
        isExpanded
          ? "p-0"
          : "p-1 sm:p-1.5 [@media(max-height:500px)]:p-0.5"
      }`}
    >
      <div className="flex-1 min-h-0 relative w-full h-full overflow-hidden">
        <KingOfTokyoDuelCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={kotView}
          soundEnabled={soundEnabled}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
        />

        {isLobby && snapshot && (
          <div className="absolute inset-x-0 bottom-5 sm:bottom-8 [@media(max-height:500px)]:bottom-2 z-20 flex flex-col items-center pointer-events-none px-4 [@media(max-height:500px)]:px-3">
            <div className="pointer-events-auto w-full max-w-md [@media(max-height:500px)]:max-w-xl flex flex-col gap-3 [@media(max-height:500px)]:gap-2">
              {/* Kaiju Comic-Sakuga Player Roster Card (flat midnight ink + bold gold border + hard cel shadow) */}
              <div className="rounded-[18px] [@media(max-height:500px)]:rounded-[14px] border-[3px] border-[#facc15] bg-[#121629] p-3.5 [@media(max-height:500px)]:p-2.5 shadow-[6px_7px_0_#090d1c] space-y-2.5 [@media(max-height:500px)]:space-y-1.5">
                <div className="flex items-center justify-between border-b-[2px] border-[#262d4d] pb-2 [@media(max-height:500px)]:pb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border-[2px] border-[#140b18] bg-[#ff2e4c] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#fff6cc]">
                      KAIJU
                    </span>
                    <span className="text-xs font-black uppercase tracking-wider text-[#fde047]">
                      Danh Sách Người Chơi
                    </span>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-0.5 text-[11px] font-black font-mono border-[2px] border-[#140b18] shadow-[2px_2px_0_#090d1c] ${
                      snapshot.seats.length >= 2
                        ? "bg-[#4ade80] text-[#140b18]"
                        : "bg-[#facc15] text-[#140b18]"
                    }`}
                  >
                    {snapshot.seats.length}/2
                  </span>
                </div>

                <div className="space-y-2 [@media(max-height:500px)]:space-y-0 [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 [@media(max-height:500px)]:gap-2">
                  {[0, 1].map((slotIdx) => {
                    const seat = snapshot.seats[slotIdx];
                    if (!seat) {
                      return (
                        <div
                          key={`empty-${slotIdx}`}
                          className="flex items-center gap-2.5 rounded-xl border-[2px] border-dashed border-[#3b456e] bg-[#0b0f21] px-3 py-2.5 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 text-xs text-[#94a3b8]"
                        >
                          <span className="flex h-7 w-7 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6 shrink-0 items-center justify-center rounded-lg border-[2px] border-[#140b18] bg-[#1c2340] font-mono text-[11px] font-black text-[#94a3b8]">
                            #{slotIdx + 1}
                          </span>
                          <span className="italic font-semibold truncate">
                            Đang chờ đối thủ (hoặc thêm Bot)...
                          </span>
                        </div>
                      );
                    }

                    const isRoomHost =
                      seat.actorId === snapshot.room.hostActorId;
                    const isMe = seat.seatNo === snapshot.viewerSeatNo;
                    const canRemove = snapshot.isHost && !isRoomHost;

                    return (
                      <div
                        key={seat.seatNo}
                        className={`flex items-center justify-between gap-2 rounded-xl border-[2.4px] px-3 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 shadow-[3px_4px_0_#090d1c] ${
                          isMe
                            ? "border-[#facc15] bg-[#1c1b33]"
                            : "border-[#323c63] bg-[#161b33]"
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className={`flex h-7 w-7 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6 shrink-0 items-center justify-center rounded-lg border-[2px] border-[#140b18] font-mono text-[11px] font-black ${
                              isMe
                                ? "bg-[#facc15] text-[#140b18]"
                                : seat.isBot
                                  ? "bg-[#38bdf8] text-[#090d1c]"
                                  : "bg-[#f5ebd6] text-[#140b18]"
                            }`}
                          >
                            #{seat.seatNo}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-xs font-black truncate ${
                                  isMe ? "text-[#fde047]" : "text-[#fff6cc]"
                                }`}
                              >
                                {seat.displayName}
                                {isMe ? " (BẠN)" : ""}
                              </span>
                              {isRoomHost ? (
                                <span className="shrink-0 rounded-md border-[1.8px] border-[#140b18] bg-[#f59e0b] px-1.5 py-0.5 text-[9px] font-black text-[#140b18]">
                                  Chủ phòng
                                </span>
                              ) : seat.isBot ? (
                                <span className="shrink-0 rounded-md border-[1.8px] border-[#140b18] bg-[#38bdf8] px-1.5 py-0.5 text-[9px] font-black text-[#090d1c]">
                                  Bot
                                </span>
                              ) : (
                                <span
                                  className={`h-2.5 w-2.5 rounded-full border border-[#140b18] shrink-0 ${
                                    seat.connected
                                      ? "bg-[#4ade80]"
                                      : "bg-[#64748b]"
                                  }`}
                                  title={
                                    seat.connected ? "Trực tuyến" : "Mất kết nối"
                                  }
                                />
                              )}
                            </div>
                          </div>
                        </div>

                        {canRemove ? (
                          <SakugaButton
                            type="button"
                            disabled={busy}
                            preset="quiet"
                            tone={seat.isBot ? "kaiju-ink" : "kaiju-crimson"}
                            onClick={() =>
                              sendRoomAction({
                                type: "REMOVE_SEAT",
                                targetSeatNo: seat.seatNo,
                              })
                            }
                            className="shrink-0 !rounded-lg !border-[2px] px-2.5 py-1 text-[10px] font-black"
                          >
                            {seat.isBot ? "Xóa Bot" : "Kick"}
                          </SakugaButton>
                        ) : (
                          <span className="shrink-0 rounded-lg border-[1.8px] border-[#140b18] bg-[#4ade80] px-2 py-0.5 text-[10px] font-black text-[#140b18]">
                            Sẵn sàng
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons directly below the Player Roster Card */}
              {snapshot.isHost ? (
                <div className="flex items-center gap-2.5">
                  <SakugaButton
                    type="button"
                    disabled={busy || snapshot.seats.length >= 2}
                    preset="pop"
                    tone="kaiju-cyan"
                    sfxWord="pon"
                    sfxStyle={{ col: "#38bdf8", edge: "#090d1c" }}
                    onClick={() => sendRoomAction({ type: "ADD_BOT" })}
                    className="flex-1 px-4 py-3 [@media(max-height:500px)]:py-2 text-xs font-black"
                  >
                    + Thêm Bot
                  </SakugaButton>
                  <SakugaButton
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    preset="impact"
                    tone="kaiju-gold"
                    sfxWord="don"
                    sfxStyle={{ col: "#fde047", edge: "#140b18" }}
                    onClick={() => sendRoomAction({ type: "START_MATCH" })}
                    className="flex-[1.35] px-5 py-3 [@media(max-height:500px)]:py-2 text-xs font-black tracking-wide uppercase"
                  >
                    BẮT ĐẦU GAME
                  </SakugaButton>
                </div>
              ) : snapshot.viewerSeatNo === null ? (
                <SakugaButton
                  type="button"
                  disabled={busy || snapshot.seats.length >= 2}
                  preset="impact"
                  tone="kaiju-gold"
                  sfxWord="don"
                  sfxStyle={{ col: "#fde047", edge: "#140b18" }}
                  onClick={() => sendRoomAction({ type: "JOIN" })}
                  className="w-full px-5 py-3 [@media(max-height:500px)]:py-2 text-xs font-black uppercase"
                >
                  Ngồi Vào Bàn
                </SakugaButton>
              ) : (
                <div className="flex items-center justify-between gap-2.5 rounded-[14px] border-[2.6px] border-[#f59e0b] bg-[#121629] px-3.5 py-2.5 [@media(max-height:500px)]:py-1.5 shadow-[5px_6px_0_#090d1c]">
                  <span className="text-xs font-bold text-[#fde68a] italic">
                    Đang chờ Chủ phòng bắt đầu game...
                  </span>
                  <SakugaButton
                    type="button"
                    disabled={busy}
                    preset="quiet"
                    tone="kaiju-ink"
                    onClick={() => sendRoomAction({ type: "LEAVE" })}
                    className="shrink-0 !rounded-lg !border-[2px] px-3 py-1.5 text-[11px] font-black"
                  >
                    Rời Bàn
                  </SakugaButton>
                </div>
              )}
            </div>
          </div>
        )}

        {!isLobby && kotView?.step === "Finished" && (
          <div className="absolute inset-x-0 bottom-20 [@media(max-height:500px)]:bottom-2.5 z-20 flex justify-center pointer-events-none px-4">
            <div className="pointer-events-auto max-w-md max-h-[90dvh] overflow-y-auto w-full rounded-[18px] border-[3px] border-[#facc15] bg-[#121629] p-4 [@media(max-height:500px)]:p-2.5 shadow-[7px_8px_0_#ff2e4c] text-center space-y-2.5 [@media(max-height:500px)]:space-y-1.5">
              <div className="inline-block rounded-md border-[2px] border-[#140b18] bg-[#ff2e4c] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#fff6cc]">
                VUA TOKYO MỚI
              </div>
              <p className="text-sm font-black text-[#fff6cc] leading-snug">
                {kotView.winReasonVi}
              </p>
              {snapshot?.isHost && (
                <SakugaButton
                  type="button"
                  disabled={busy}
                  preset="impact"
                  tone="kaiju-gold"
                  sfxWord="don"
                  sfxStyle={{ col: "#fde047", edge: "#140b18" }}
                  onClick={() => sendRoomAction({ type: "REMATCH" })}
                  className="w-full px-4 py-2.5 text-xs font-black uppercase"
                >
                  Chơi Ván Mới (Về Sảnh)
                </SakugaButton>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function KingOfTokyoDuelConfigContent({
  snapshot,
  isLobby,
  sendRoomAction,
}: GameConfigModalProps) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border-[2.4px] border-[#f59e0b] bg-[#121629] p-3 shadow-[4px_5px_0_#090d1c] flex items-center justify-between gap-3">
        <div>
          <p className="font-black text-[#fde047]">Thời Gian Mỗi Lượt Kaiju</p>
          <p className="text-[11px] text-[#cbd5e1]">
            Hết giờ hệ thống tự chốt xúc xắc hoặc kết thúc lượt (20–180 giây)
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isLobby && snapshot?.isHost && (
            <SakugaButton
              type="button"
              preset="click"
              tone="kaiju-ink"
              sfxWord="kachi"
              onClick={() =>
                sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...snapshot.room.config,
                    timers: {
                      turnSeconds: Math.max(
                        20,
                        (snapshot.room.config?.timers?.turnSeconds ?? 60) - 15
                      ),
                    },
                  },
                })
              }
              className="w-8 h-8 !rounded-lg !border-[2px] flex items-center justify-center font-black text-sm"
            >
              −
            </SakugaButton>
          )}
          <span className="font-mono font-black text-[#fde047] w-10 text-center">
            {snapshot?.room.config?.timers?.turnSeconds ?? 60}s
          </span>
          {isLobby && snapshot?.isHost && (
            <SakugaButton
              type="button"
              preset="click"
              tone="kaiju-ink"
              sfxWord="kachi"
              onClick={() =>
                sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...snapshot.room.config,
                    timers: {
                      turnSeconds: Math.min(
                        180,
                        (snapshot.room.config?.timers?.turnSeconds ?? 60) + 15
                      ),
                    },
                  },
                })
              }
              className="w-8 h-8 !rounded-lg !border-[2px] flex items-center justify-center font-black text-sm"
            >
              +
            </SakugaButton>
          )}
        </div>
      </div>
      <div className="rounded-xl border-[2.4px] border-[#323c63] bg-[#121629] p-3 shadow-[4px_5px_0_#090d1c] space-y-1.5 text-[#e2e8f0]">
        <p className="font-black text-[#fde047]">
          Thiết lập chuẩn King of Tokyo: Duel
        </p>
        <p>
          • <strong>6 Quái Vật Kaiju bất đối xứng</strong> (12–15 HP) với kỹ
          năng riêng kích hoạt bằng mặt xúc xắc {renderKotRichText("[!]")}.
        </p>
        <p>
          • <strong>Cân bằng lượt đi đầu</strong>: Người đi đầu tung 5 Xúc Xắc
          Đỏ ở Lượt 1; từ Lượt 2 trở đi mỗi bên tung 6 Xúc Xắc Đỏ + tối đa 2 Xúc
          Xắc Trắng (tối đa 3 lần tung/lượt).
        </p>
        <p>
          • <strong>2 Thanh Kéo Co + Token Buzz</strong>: Danh Vọng{" "}
          {renderKotRichText("⭐")} và Phá Hủy {renderKotRichText("🏢")} (-7 đến
          +7) cùng vùng Spotlight (ô 3–6).
        </p>
      </div>
    </div>
  );
}

export function KingOfTokyoDuelRulesContent() {
  return (
    <>
      {/* 1. 3 Cách Chiến Thắng */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2.5 leading-relaxed text-slate-300">
        <p className="font-extrabold text-orange-300 text-xs uppercase tracking-wider">
          1. Mục Tiêu — 3 Cách Chiến Thắng Tức Thì
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="rounded-lg border border-rose-500/30 bg-slate-900/85 p-2.5 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-5 h-5 shrink-0 bg-no-repeat"
                style={{
                  backgroundImage: "url(/sprites/kot-duel-icons-pixel.png)",
                  backgroundPosition: "85.7143% 0%",
                  backgroundSize: "800% 100%",
                }}
              />
              <strong className="text-rose-300 text-xs">Hạ Gục KO</strong>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              Đánh tụt Máu (HP) đối thủ về <strong>0</strong>.
            </p>
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-slate-900/85 p-2.5 space-y-1">
            <div className="flex items-center gap-1.5">
              <span
                className="inline-block w-5 h-5 shrink-0 bg-no-repeat"
                style={{
                  backgroundImage: "url(/sprites/kot-duel-icons-pixel.png)",
                  backgroundPosition: "42.8571% 0%",
                  backgroundSize: "800% 100%",
                }}
              />
              <span
                className="inline-block w-5 h-5 shrink-0 bg-no-repeat"
                style={{
                  backgroundImage: "url(/sprites/kot-duel-icons-pixel.png)",
                  backgroundPosition: "57.1429% 0%",
                  backgroundSize: "800% 100%",
                }}
              />
              <strong className="text-amber-300 text-xs">
                Chạm Ô Đích (Ô 7)
              </strong>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              Kéo dấu mốc <strong>Danh Vọng</strong> hoặc{" "}
              <strong>Phá Hủy</strong> chạm ô cuối cùng (ô số 7) về phía bạn.
            </p>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-slate-900/85 p-2.5 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className="inline-block w-5 h-5 shrink-0 bg-no-repeat"
                style={{
                  backgroundImage: "url(/sprites/kot-duel-icons-pixel.png)",
                  backgroundPosition: "71.4286% 0%",
                  backgroundSize: "800% 100%",
                }}
              />
              <strong className="text-emerald-300 text-xs">
                Spotlight Kép
              </strong>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug">
              Đưa <strong>cả hai</strong> dấu mốc Danh Vọng và Phá Hủy cùng vào{" "}
              <strong>Vùng Spotlight (ô 3–6)</strong> bên phía bạn.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Diễn Biến 1 Lượt Chơi */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2 leading-relaxed text-slate-300">
        <p className="font-extrabold text-sky-300 text-xs uppercase tracking-wider">
          2. Trình Tự 1 Lượt Chơi (3 Bước)
        </p>
        <ol className="space-y-1.5 text-[11.5px]">
          <li>
            <strong className="text-slate-100">Bước 1 — Tung Xúc Xắc:</strong>{" "}
            Lượt đầu tiên người đi trước tung <strong>5 Xúc Xắc Đỏ</strong>; mọi
            lượt sau tung <strong>6 Xúc Xắc Đỏ</strong>. Mỗi lượt được tung tối
            đa <strong>3 lần</strong> (bấm vào từng viên để khóa/mở khóa trước
            khi tung lại). Nếu có <strong>Token Xúc Xắc</strong> (giữ tối đa 2),
            bạn có thể bấm dùng để tung thêm <strong>Xúc Xắc Trắng</strong> (tối
            đa 8 viên/lượt).
          </li>
          <li>
            <strong className="text-slate-100">Bước 2 — Chốt Kết Quả:</strong>{" "}
            Bấm <strong>Chốt xúc xắc</strong> để thực thi toàn bộ sát thương,
            hồi máu, thu{" "}
            <img
              src="/sprites/kot-duel-energy-cube-pixel.png"
              alt="Năng lượng"
              className="inline-block w-3.5 h-3.5 align-middle mx-0.5"
            />
            <strong>Năng Lượng</strong>, kéo thanh Danh Vọng / Phá Hủy và kích
            hoạt kỹ năng Kaiju.
          </li>
          <li>
            <strong className="text-slate-100">
              Bước 3 — Mua Thẻ Sức Mạnh & Kết Thúc Lượt:
            </strong>{" "}
            Dùng{" "}
            <img
              src="/sprites/kot-duel-energy-cube-pixel.png"
              alt="Năng lượng"
              className="inline-block w-3.5 h-3.5 align-middle mx-0.5"
            />
            <strong>Năng Lượng</strong> mua thẻ trên 3 ô chợ (hoặc trả{" "}
            <strong>2 Năng Lượng</strong> để đổi 3 thẻ mới). Thẻ{" "}
            <strong>Bỏ Đi</strong> có tác dụng ngay; thẻ <strong>Giữ</strong>{" "}
            cho hiệu ứng vĩnh viễn suốt trận.
          </li>
        </ol>
      </div>

      {/* 3. Ý Nghĩa 6 Mặt Xúc Xắc */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="font-extrabold text-rose-300 text-xs uppercase tracking-wider">
            3. Ý Nghĩa 6 Mặt Xúc Xắc
          </p>
          <span className="text-[10px] text-slate-400">
            6 viên Đỏ (chính) + tối đa 2 viên Trắng (thêm)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            {
              face: "claw",
              bgPos: "0% 100%",
              title: "Vuốt (Sát Thương)",
              desc: "Mỗi mặt gây 1 sát thương trực tiếp lên đối thủ.",
            },
            {
              face: "heal",
              bgPos: "20% 100%",
              title: "Trái Tim (Hồi Máu)",
              desc: "Mỗi mặt hồi 1 HP (không vượt quá máu tối đa).",
            },
            {
              face: "energy",
              bgPos: "40% 100%",
              title: "Năng Lượng",
              desc: "Mỗi mặt nhận 1 khối Năng Lượng xanh để mua thẻ.",
            },
            {
              face: "star",
              bgPos: "60% 100%",
              title: "Danh Vọng",
              desc: "Cần từ 3 mặt kéo 1 bước; mỗi mặt dư thêm +1 bước.",
            },
            {
              face: "building",
              bgPos: "80% 100%",
              title: "Phá Hủy",
              desc: "Cần từ 3 mặt kéo 1 bước; mỗi mặt dư thêm +1 bước.",
            },
            {
              face: "special",
              bgPos: "100% 100%",
              title: "Kỹ Năng Đặc Biệt",
              desc: "Kích hoạt năng lực riêng của Quái Vật bạn đang cầm.",
            },
          ].map((item) => (
            <div
              key={item.face}
              className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-900/85 p-2"
            >
              <span
                className="inline-block w-7 h-7 shrink-0 rounded bg-no-repeat mt-0.5"
                style={{
                  backgroundImage: "url(/sprites/kot-duel-dice-pixel.png)",
                  backgroundPosition: item.bgPos,
                  backgroundSize: "600% 200%",
                }}
              />
              <div className="min-w-0">
                <div className="font-bold text-slate-100 text-[11.5px]">
                  {item.title}
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Cơ Chế Token Buzz */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2 leading-relaxed text-slate-300">
        <div className="flex items-center justify-between gap-2">
          <p className="font-extrabold text-emerald-300 text-xs uppercase tracking-wider">
            4. Cơ Chế Token Buzz Trên Bàn Đấu
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className="inline-block w-11 h-7 bg-no-repeat"
              style={{
                backgroundImage: "url(/sprites/kot-duel-buzz-tiles-pixel.png)",
                backgroundPosition: "33.333% 0%",
                backgroundSize: "400% 300%",
              }}
            />
            <span
              className="inline-block w-11 h-7 bg-no-repeat"
              style={{
                backgroundImage: "url(/sprites/kot-duel-buzz-tiles-pixel.png)",
                backgroundPosition: "100% 0%",
                backgroundSize: "400% 300%",
              }}
            />
          </div>
        </div>
        <ul className="space-y-1 text-[11.5px] list-disc pl-4">
          <li>
            Nhiều Thẻ Sức Mạnh có <strong>biểu tượng linh vật Buzz</strong> ở
            góc trên bên trái. Khi mua thẻ đó, nếu miếng Token Buzz tương ứng
            chưa ở trên bàn, bạn được{" "}
            <strong>đặt mới miếng Buzz (2 ô hoặc 3 ô)</strong> lên thanh Danh
            Vọng hoặc Phá Hủy.
          </li>
          <li>
            Nếu miếng Token Buzz đó <strong>đã nằm trên bàn</strong> (dù do bạn
            hay đối thủ đặt trước đó), người vừa mua thẻ có quyền{" "}
            <strong>nhấc và di chuyển</strong> sang vị trí mới —{" "}
            <strong>ngoại trừ</strong> khi quân cờ <strong>Danh Vọng</strong>{" "}
            hoặc <strong>Phá Hủy</strong> đang đứng đè lên bất kỳ ô nào của
            miếng Buzz đó (lúc này miếng Buzz bị <strong>khóa cố định</strong>,
            không thể di chuyển).
          </li>
          <li>
            Chỉ được đặt Token Buzz lên các <strong>ô trống</strong> (không
            chồng lên Buzz khác, không đè lên ô đang có quân cờ đứng và không
            che 2 ô đích thắng). Miếng Buzz nằm <strong>bền vững</strong>: mỗi
            khi quân cờ bước qua ô có biểu tượng, người đi lượt lập tức nhận
            thưởng {renderKotRichText("🐾 / ❤️ / ⚡ / 🎲")} tương ứng.
          </li>
        </ul>
      </div>

      {/* 5. 6 Quái Vật Kaiju */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2.5">
        <p className="font-extrabold text-amber-300 text-xs uppercase tracking-wider">
          5. 6 Quái Vật Kaiju & Kỹ Năng Độc Quyền (Kích hoạt bằng{" "}
          {renderKotRichText("[!]")})
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {KOT_MONSTER_IDS.map((mid, idx) => {
            const m = KOT_MONSTERS[mid];
            const bgX = `${(idx / 5) * 100}%`;
            return (
              <div
                key={mid}
                className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-900/85 p-2"
              >
                <span
                  className="inline-block w-11 h-11 shrink-0 rounded-lg border border-slate-700 bg-no-repeat"
                  style={{
                    backgroundImage:
                      "url(/sprites/kot-duel-monsters-pixel.png)",
                    backgroundPosition: `${bgX} 0%`,
                    backgroundSize: "600% 100%",
                  }}
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-slate-100 text-xs truncate">
                      {m.name}
                    </span>
                    <span className="inline-flex items-center gap-0.5 shrink-0 text-[10px] text-rose-300 font-mono font-bold">
                      {renderKotRichText("❤️")}
                      {m.maxHp}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    <strong className="text-amber-300">{m.powerNameVi}:</strong>{" "}
                    {renderKotRichText(m.powerDescVi)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
