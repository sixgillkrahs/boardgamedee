"use client";

import React, { useEffect, useState } from "react";
import type { RoomVoiceController } from "@/platform/use-room-voice";

function MicIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

function MicOffIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="2" x2="22" y1="2" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

function HeadphonesIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

function VolumeOffSmallIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" x2="16" y1="9" y2="15" />
      <line x1="16" x2="22" y1="9" y2="15" />
    </svg>
  );
}

function VolumeOnSmallIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    </svg>
  );
}

export function RoomVoiceHeaderControl({
  voice,
  myActorId,
}: {
  voice: RoomVoiceController;
  myActorId: string | null;
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);

  useEffect(() => {
    if (!popoverOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopoverOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popoverOpen]);

  const activeCount = voice.participants.length;
  const anySpeaking = voice.participants.some((p) => p.speaking);
  const micLive = voice.joined && voice.hasMic && !voice.muted;
  const hasFailedPeer =
    voice.joined && Object.values(voice.peerStates).includes("failed");

  const handleJoinClick = async () => {
    await voice.joinVoice();
    setPopoverOpen(true);
  };

  return (
    <div className="relative flex items-center">
      {!voice.joined ? (
        <button
          type="button"
          disabled={voice.connecting}
          onClick={() => void handleJoinClick()}
          className="relative w-7 h-7 sm:w-auto sm:h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#e8e2ff] sm:px-2 text-xs font-extrabold text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer inline-flex items-center justify-center gap-1 disabled:opacity-60"
          title={
            activeCount > 0
              ? `Tham gia đàm thoại phòng (${activeCount} người đang bật)`
              : "Bật đàm thoại phòng (Mic)"
          }
          aria-label="Tham gia đàm thoại phòng"
        >
          <MicIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#5a4fd8]" />
          <span className="hidden lg:inline">Thoại</span>
          {activeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#22c55e] border border-[#1d1a4a] text-[#052e16] text-[9px] font-mono font-black leading-none inline-flex items-center justify-center">
              {activeCount}
            </span>
          )}
        </button>
      ) : (
        <div className="inline-flex items-center rounded-xl border-[2px] border-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              if (!voice.hasMic || voice.pttMode) {
                setPopoverOpen((v) => !v);
              } else {
                voice.toggleMute();
              }
            }}
            className={`relative h-7 sm:h-8 [@media(max-height:500px)]:h-7 px-1.5 sm:px-2 inline-flex items-center justify-center gap-1 text-[11px] font-black transition cursor-pointer ${
              micLive
                ? "bg-[#22c55e] hover:bg-[#16a34a] text-[#052e16]"
                : "bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b]"
            }`}
            title={
              !voice.hasMic
                ? "Chế độ Chỉ nghe (chưa có mic) — bấm mở bảng thoại"
                : voice.pttMode
                  ? "Đang ở chế độ Giữ Space để nói — bấm mở bảng thoại"
                  : voice.muted
                    ? "Đang tắt mic — bấm để bật mic"
                    : "Đang mở mic — bấm để tắt mic"
            }
            aria-label={voice.muted ? "Bật mic" : "Tắt mic"}
          >
            {voice.isSpeaking && (
              <span className="absolute inset-0 bg-white/30 animate-pulse pointer-events-none" />
            )}
            {micLive ? (
              <MicIcon className="relative h-3.5 w-3.5 shrink-0" />
            ) : (
              <MicOffIcon className="relative h-3.5 w-3.5 shrink-0" />
            )}
            <span className="hidden md:inline relative">
              {!voice.hasMic
                ? "Chỉ nghe"
                : voice.pttMode
                  ? voice.pttActive
                    ? "Đang nói"
                    : "PTT"
                  : voice.muted
                    ? "Đã tắt"
                    : "Mở mic"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPopoverOpen((v) => !v)}
            className="h-7 sm:h-8 [@media(max-height:500px)]:h-7 border-l-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#ede9fe] px-1.5 text-[10px] font-mono font-black text-[#1d1a4a] inline-flex items-center gap-1 cursor-pointer"
            title="Mở bảng điều khiển đàm thoại phòng"
            aria-label="Mở bảng điều khiển đàm thoại phòng"
          >
            <span
              className={`h-2 w-2 rounded-full border border-[#1d1a4a] ${
                anySpeaking ? "bg-[#22c55e] animate-ping" : "bg-[#22c55e]"
              }`}
            />
            <span>{Math.max(1, activeCount)}</span>
          </button>
        </div>
      )}

      {popoverOpen && (
        <>
          <div
            onClick={() => setPopoverOpen(false)}
            className="fixed inset-0 z-40"
            aria-hidden="true"
          />
          <div className="fixed top-[54px] [@media(max-height:500px)]:top-[44px] right-2 sm:right-4 z-50 w-[min(19.5rem,calc(100vw-1rem))] max-h-[82dvh] overflow-y-auto rounded-[18px] border-[3px] border-[#1d1a4a] bg-[#f7f5ff] text-[#1d1a4a] shadow-[6px_7px_0_#1d1a4a] p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b-[2px] border-[#1d1a4a]/15">
              <div className="flex items-center gap-1.5 min-w-0">
                <HeadphonesIcon className="h-4 w-4 text-[#5a4fd8] shrink-0" />
                <span className="font-black text-sm truncate">
                  Đàm Thoại Phòng ({activeCount})
                </span>
              </div>
              {voice.joined ? (
                <button
                  type="button"
                  onClick={() => {
                    void voice.leaveVoice();
                    setPopoverOpen(false);
                  }}
                  className="shrink-0 rounded-lg border-[2px] border-[#1d1a4a] bg-[#fee2e2] hover:bg-[#fecaca] px-2.5 py-1 text-[11px] font-black text-[#991b1b] shadow-[1.5px_1.5px_0_#1d1a4a] cursor-pointer"
                >
                  Rời thoại
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPopoverOpen(false)}
                  className="shrink-0 rounded-lg border-[2px] border-[#1d1a4a] bg-white px-2 py-0.5 text-[11px] font-black cursor-pointer"
                >
                  Đóng
                </button>
              )}
            </div>

            {voice.noticeVi && (
              <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#fef08a] px-2.5 py-2 text-[11px] font-bold text-[#1d1a4a] flex items-start justify-between gap-2">
                <span className="leading-snug">{voice.noticeVi}</span>
                <button
                  type="button"
                  onClick={voice.clearNotice}
                  className="shrink-0 font-black text-[#1d1a4a]/70 hover:text-[#1d1a4a] cursor-pointer"
                  aria-label="Ẩn thông báo"
                >
                  x
                </button>
              </div>
            )}

            {voice.joined && voice.audioBlocked && (
              <button
                type="button"
                onClick={voice.unlockAudio}
                className="w-full min-h-[38px] rounded-xl border-[2px] border-[#1d1a4a] bg-[#fde047] hover:bg-[#facc15] px-3 py-1.5 text-[11px] font-black text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] cursor-pointer"
              >
                Bấm để bật phát loa thoại trên trình duyệt
              </button>
            )}

            {hasFailedPeer && (
              <div className="rounded-xl border-[2px] border-[#991b1b] bg-[#fee2e2] px-2.5 py-2 text-[11px] font-bold text-[#991b1b] leading-snug">
                Mạng di động/Wi-Fi đang chặn kết nối P2P trực tiếp. Hãy thử cùng Wi-Fi hoặc cấu hình TURN qua biến môi trường NEXT_PUBLIC_ICE_SERVERS_JSON trên Vercel.
              </div>
            )}

            {voice.joined && (
              <>
                {/* Mode switch: Thoai tu do vs Giu de noi (PTT) */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border-[2px] border-[#1d1a4a] bg-white p-1">
                  <button
                    type="button"
                    disabled={!voice.hasMic}
                    onClick={() => voice.setPttMode(false)}
                    className={`min-h-[34px] rounded-lg px-2 text-[11px] font-black transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      !voice.pttMode
                        ? "bg-[#5a4fd8] text-white shadow-[1.5px_1.5px_0_#1d1a4a]"
                        : "text-[#1d1a4a] hover:bg-[#f4f1ff]"
                    }`}
                  >
                    Thoại tự do
                  </button>
                  <button
                    type="button"
                    disabled={!voice.hasMic}
                    onClick={() => voice.setPttMode(true)}
                    className={`min-h-[34px] rounded-lg px-2 text-[11px] font-black transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      voice.pttMode
                        ? "bg-[#5a4fd8] text-white shadow-[1.5px_1.5px_0_#1d1a4a]"
                        : "text-[#1d1a4a] hover:bg-[#f4f1ff]"
                    }`}
                  >
                    Giữ để nói (PTT)
                  </button>
                </div>

                {/* Primary Audio Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!voice.hasMic}
                    onClick={voice.toggleMute}
                    className={`min-h-[40px] rounded-xl border-[2px] border-[#1d1a4a] px-2.5 py-1.5 font-black inline-flex items-center justify-center gap-1.5 shadow-[2px_2px_0_#1d1a4a] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      !voice.muted && voice.hasMic
                        ? "bg-[#dcfce7] text-[#166534] hover:bg-[#bbf7d0]"
                        : "bg-[#fee2e2] text-[#991b1b] hover:bg-[#fecaca]"
                    }`}
                  >
                    {!voice.muted && voice.hasMic ? (
                      <>
                        <MicIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Đang mở mic</span>
                      </>
                    ) : (
                      <>
                        <MicOffIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{voice.hasMic ? "Đang tắt mic" : "Chỉ nghe"}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={voice.toggleDeafen}
                    className={`min-h-[40px] rounded-xl border-[2px] border-[#1d1a4a] px-2.5 py-1.5 font-black inline-flex items-center justify-center gap-1.5 shadow-[2px_2px_0_#1d1a4a] transition cursor-pointer ${
                      !voice.deafened
                        ? "bg-white text-[#1d1a4a] hover:bg-[#ede9fe]"
                        : "bg-[#fef3c7] text-[#92400e] hover:bg-[#fde68a]"
                    }`}
                  >
                    {voice.deafened ? (
                      <>
                        <VolumeOffSmallIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Đã tắt loa</span>
                      </>
                    ) : (
                      <>
                        <VolumeOnSmallIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>Đang nghe</span>
                      </>
                    )}
                  </button>
                </div>

                {voice.pttMode && voice.hasMic && (
                  <p className="text-[11px] font-semibold text-[#475569] leading-snug">
                    Giữ phím <strong>Space</strong> trên máy tính hoặc giữ nút{" "}
                    <strong>Giữ để nói</strong> ở góc dưới trái trên điện thoại.
                  </p>
                )}

                {/* Local Mic Level Meter + Device Selector + Speaker Test */}
                <div className="rounded-xl border-[2px] border-[#1d1a4a]/20 bg-white p-2 space-y-2">
                  {voice.hasMic && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-extrabold text-[#475569]">
                        <span>Mức thu micro</span>
                        <span className="font-mono text-[#1d1a4a]">
                          {voice.muted ? "Đã tắt" : `${voice.localMicLevel}%`}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#e2e8f0] overflow-hidden border border-[#1d1a4a]/25">
                        <div
                          className="h-full bg-[#22c55e] transition-all duration-100"
                          style={{
                            width: `${voice.muted ? 0 : voice.localMicLevel}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    {voice.hasMic && voice.audioInputDevices.length > 0 && (
                      <select
                        value={voice.selectedDeviceId}
                        onChange={(e) =>
                          void voice.selectAudioInput(e.target.value)
                        }
                        aria-label="Chọn micro"
                        className="min-w-0 flex-1 h-8 rounded-lg border-[1.8px] border-[#1d1a4a] bg-[#fbfaff] px-2 text-[11px] font-bold text-[#1d1a4a] truncate cursor-pointer"
                      >
                        {voice.audioInputDevices.map((dev) => (
                          <option key={dev.deviceId} value={dev.deviceId}>
                            {dev.label}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={voice.playTestTone}
                      className="shrink-0 h-8 rounded-lg border-[1.8px] border-[#1d1a4a] bg-[#fef08a] hover:bg-[#fde047] px-2.5 text-[11px] font-black text-[#1d1a4a] inline-flex items-center gap-1 cursor-pointer"
                      title="Phát âm thanh kiểm tra loa"
                    >
                      <VolumeOnSmallIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Thử loa</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Participant Roster */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#5a4fd8]">
                Thành viên trong kênh thoại
              </div>
              {voice.participants.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-white/70 px-3 py-2 text-[11px] font-semibold text-[#64748b] text-center">
                  Chưa có ai trong kênh thoại.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {voice.participants.map((p) => {
                    const isSelf = p.actorId === myActorId;
                    const peerMutedLocally = voice.localMutedPeers.has(p.actorId);
                    const peerStatus = voice.peerStates[p.actorId];
                    const peerStat = voice.peerAudioStats[p.actorId];
                    const rxKb = peerStat
                      ? Math.round(peerStat.bytesReceived / 1024)
                      : 0;
                    return (
                      <div
                        key={p.actorId}
                        className={`flex items-center justify-between gap-2 rounded-xl border-[2px] px-2.5 py-1.5 ${
                          p.speaking
                            ? "border-[#16a34a] bg-[#dcfce7]"
                            : "border-[#1d1a4a]/20 bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full border border-[#1d1a4a] ${
                              p.speaking
                                ? "bg-[#22c55e] animate-pulse"
                                : p.muted
                                  ? "bg-[#fca5a5]"
                                  : "bg-[#93c5fd]"
                            }`}
                          />
                          <span className="font-extrabold text-xs truncate">
                            {p.displayName}
                          </span>
                          {isSelf && (
                            <span className="rounded bg-[#fef08a] border border-[#1d1a4a] px-1 py-0.2 text-[9px] font-black">
                              Bạn
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!isSelf && voice.joined && peerStatus && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-black ${
                                peerStatus === "connected"
                                  ? "bg-[#dcfce7] text-[#166534]"
                                  : peerStatus === "failed"
                                    ? "bg-[#fee2e2] text-[#991b1b]"
                                    : "bg-[#fef3c7] text-[#92400e]"
                              }`}
                              title={
                                peerStat
                                  ? `Gửi ${Math.round(peerStat.bytesSent / 1024)}KB / Nhận ${rxKb}KB`
                                  : undefined
                              }
                            >
                              {peerStatus === "connected"
                                ? peerStat && peerStat.bytesReceived > 0
                                  ? `Đã nối (${rxKb}KB)`
                                  : "Đã nối"
                                : peerStatus === "failed"
                                  ? "Chặn P2P"
                                  : "Đang nối…"}
                            </span>
                          )}
                          {p.muted ? (
                            <span className="rounded-md bg-[#fee2e2] px-1.5 py-0.5 text-[9.5px] font-black text-[#991b1b]">
                              Tắt mic
                            </span>
                          ) : p.speaking ? (
                            <span className="rounded-md bg-[#22c55e] px-1.5 py-0.5 text-[9.5px] font-black text-[#052e16]">
                              Đang nói
                            </span>
                          ) : null}

                          {!isSelf && voice.joined && (
                            <button
                              type="button"
                              onClick={() => voice.toggleLocalMutePeer(p.actorId)}
                              className={`w-7 h-7 rounded-lg border border-[#1d1a4a] inline-flex items-center justify-center cursor-pointer ${
                                peerMutedLocally
                                  ? "bg-[#fee2e2] text-[#991b1b]"
                                  : "bg-[#f8fafc] hover:bg-[#e2e8f0] text-[#1d1a4a]"
                              }`}
                              title={
                                peerMutedLocally
                                  ? `Bỏ tắt tiếng ${p.displayName}`
                                  : `Tắt tiếng riêng ${p.displayName}`
                              }
                            >
                              {peerMutedLocally ? (
                                <VolumeOffSmallIcon className="h-3.5 w-3.5" />
                              ) : (
                                <VolumeOnSmallIcon className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function RoomVoiceExpandedButton({
  voice,
}: {
  voice: RoomVoiceController;
}) {
  const micLive = voice.joined && voice.hasMic && !voice.muted;
  return (
    <button
      type="button"
      disabled={voice.connecting}
      onClick={() => {
        if (!voice.joined) {
          void voice.joinVoice();
        } else if (voice.hasMic) {
          voice.toggleMute();
        } else {
          void voice.leaveVoice();
        }
      }}
      className={`h-7 w-7 rounded-lg border-[2px] border-[#1d1a4a] inline-flex items-center justify-center shadow-[1.5px_1.5px_0_#1d1a4a] cursor-pointer ${
        !voice.joined
          ? "bg-[#fbfaff] hover:bg-[#ede9fe] text-[#5a4fd8]"
          : micLive
            ? "bg-[#22c55e] hover:bg-[#16a34a] text-[#052e16]"
            : "bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b]"
      }`}
      title={
        !voice.joined
          ? "Tham gia đàm thoại phòng"
          : micLive
            ? "Đang mở mic (bấm để tắt)"
            : voice.hasMic
              ? "Đang tắt mic (bấm để mở)"
              : "Thoát chế độ Chỉ nghe"
      }
      aria-label="Đàm thoại phòng"
    >
      {!voice.joined || micLive ? (
        <MicIcon className="h-3.5 w-3.5" />
      ) : (
        <MicOffIcon className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

export function RoomVoiceFloatingHud({
  voice,
  myActorId,
}: {
  voice: RoomVoiceController;
  myActorId: string | null;
}) {
  const speakingPeers = voice.participants.filter(
    (p) => p.speaking && p.actorId !== myActorId
  );

  const showPtt = voice.joined && voice.pttMode && voice.hasMic;
  const showUnlock = voice.joined && voice.audioBlocked;
  if (!showPtt && !showUnlock && speakingPeers.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.625rem,env(safe-area-inset-left))] z-30 flex flex-col items-start gap-1.5">
      {showUnlock && (
        <button
          type="button"
          onClick={voice.unlockAudio}
          className="pointer-events-auto min-h-[38px] px-3 rounded-xl border-[2px] border-[#1d1a4a] bg-[#fde047] hover:bg-[#facc15] text-[#1d1a4a] shadow-[3px_3px_0_#1d1a4a] text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
        >
          <VolumeOnSmallIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Bấm để bật phát loa thoại</span>
        </button>
      )}
      {speakingPeers.length > 0 && (
        <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#052e16]/90 text-[#bbf7d0] px-2.5 py-1 shadow-[3px_3px_0_#1d1a4a] inline-flex items-center gap-1.5 text-[11px] font-black max-w-[calc(100vw-1.5rem)]">
          <VolumeOnSmallIcon className="h-3.5 w-3.5 text-[#4ade80] shrink-0" />
          <span className="truncate">
            Đang nói: {speakingPeers.map((p) => p.displayName).join(", ")}
          </span>
        </div>
      )}

      {showPtt && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            voice.setPttPressed(true);
          }}
          onPointerUp={() => voice.setPttPressed(false)}
          onPointerCancel={() => voice.setPttPressed(false)}
          onPointerLeave={() => voice.setPttPressed(false)}
          className={`pointer-events-auto min-h-[42px] px-3.5 rounded-xl border-[2.5px] border-[#1d1a4a] shadow-[3px_3px_0_#1d1a4a] font-black text-xs inline-flex items-center gap-1.5 touch-none select-none cursor-pointer transition ${
            voice.pttActive
              ? "bg-[#22c55e] text-[#052e16] scale-95"
              : "bg-[#fef08a] text-[#1d1a4a] hover:bg-[#fde047]"
          }`}
        >
          <MicIcon className="h-4 w-4 shrink-0" />
          <span>{voice.pttActive ? "Đang giữ nói…" : "Giữ để nói"}</span>
        </button>
      )}
    </div>
  );
}
