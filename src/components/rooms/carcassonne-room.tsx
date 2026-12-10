"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { CarcassonneCanvas } from "@/components/carcassonne-canvas";
import {
  CARCASSONNE_PING_MAP,
  CARCASSONNE_PING_PRESETS,
  MAP_PING_WHEEL_KINDS,
  playCarcassonnePingSfx,
} from "@/canvas/carcassonne-ping";
import {
  CARCASSONNE_COLOR_META,
  CARCASSONNE_COLORS,
  type CarcassonneConfig,
  type CarcassonnePlayerView,
} from "@/cartridges/carcassonne";
import type { RoomPingEvent, RoomPingKind } from "@/platform/event-bus";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

interface FloatingTauntBubble {
  id: string;
  kind: RoomPingKind;
  senderName: string;
  phraseVi: string;
  isMapPing: boolean;
}

interface RadialWheelState {
  sx: number;
  sy: number;
  wx: number;
  wy: number;
}

export function CarcassonneRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  incomingPing,
  incomingPings,
  sendRoomAction,
  sendRoomPing,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const carcView: CarcassonnePlayerView | null = snapshot?.playerView
    ? (snapshot.playerView as CarcassonnePlayerView)
    : null;

  const showLobbyOverlay = isLobby || !carcView;
  const seats = snapshot?.seats ?? [];

  const [pingMenuOpen, setPingMenuOpen] = useState(false);
  const [mapPingMode, setMapPingMode] = useState(false);
  const [pingMuted, setPingMuted] = useState(false);
  const [radialWheel, setRadialWheel] = useState<RadialWheelState | null>(null);
  const [tauntBubbles, setTauntBubbles] = useState<FloatingTauntBubble[]>([]);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(0);
  const [cooldownSecsLeft, setCooldownSecsLeft] = useState<number>(0);
  const [burstRemaining, setBurstRemaining] = useState<number>(3);
  const [cooldownHint, setCooldownHint] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const handledPingIdsRef = useRef<Set<string>>(new Set());
  const bubbleTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = bubbleTimersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  // React to incoming real-time pings (process full queue so rapid bursts never drop)
  useEffect(() => {
    const queue =
      incomingPings && incomingPings.length > 0
        ? incomingPings
        : incomingPing
          ? [incomingPing]
          : [];
    if (queue.length === 0) return;

    const seen = handledPingIdsRef.current;
    const fresh: RoomPingEvent[] = [];
    for (const p of queue) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      fresh.push(p);
    }
    if (seen.size > 48) {
      const keep = Array.from(seen).slice(-32);
      seen.clear();
      for (const id of keep) seen.add(id);
    }
    if (fresh.length === 0 || pingMuted) return;

    for (const p of fresh) {
      playCarcassonnePingSfx(p.kind, soundEnabled);

      const preset =
        CARCASSONNE_PING_MAP[p.kind] ?? CARCASSONNE_PING_PRESETS[0];
      const isMapPing =
        typeof p.wx === "number" && typeof p.wy === "number";
      const bubble: FloatingTauntBubble = {
        id: p.id,
        kind: p.kind,
        senderName: p.senderName,
        phraseVi: p.phraseVi || preset.phraseVi,
        isMapPing,
      };

      setTauntBubbles((prev) => [...prev.slice(-1), bubble]);
      const timer = window.setTimeout(() => {
        bubbleTimersRef.current.delete(timer);
        setTauntBubbles((prev) => prev.filter((b) => b.id !== bubble.id));
      }, 2600);
      bubbleTimersRef.current.add(timer);
    }
  }, [incomingPing, incomingPings, pingMuted, soundEnabled]);

  // Smooth countdown ticker for LoL-style 3-burst cooldown
  useEffect(() => {
    if (cooldownUntilMs <= Date.now()) {
      setCooldownSecsLeft(0);
      return;
    }
    const tick = () => {
      const leftMs = cooldownUntilMs - Date.now();
      if (leftMs <= 0) {
        setCooldownSecsLeft(0);
        setCooldownUntilMs(0);
        setBurstRemaining(3);
        setCooldownHint(null);
      } else {
        setCooldownSecsLeft(Math.ceil(leftMs / 1000));
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [cooldownUntilMs]);

  // Keyboard shortcuts: G toggles Quick Taunt menu, Escape cancels wheel / ping mode
  useEffect(() => {
    if (showLobbyOverlay) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        setPingMenuOpen((v) => !v);
        setRadialWheel(null);
      } else if (e.key === "Escape") {
        setPingMenuOpen(false);
        setRadialWheel(null);
        setMapPingMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showLobbyOverlay]);

  const firePing = useCallback(
    async (opts: {
      kind: RoomPingKind;
      wx?: number;
      wy?: number;
      phraseVi?: string;
    }) => {
      if (!sendRoomPing) return;
      const res = await sendRoomPing(opts);
      if (!res.ok) {
        if (res.retryAfterMs) {
          setCooldownUntilMs(Date.now() + res.retryAfterMs);
          setBurstRemaining(0);
        }
        if (res.error) {
          setCooldownHint(res.error);
          window.setTimeout(() => setCooldownHint(null), 2200);
        }
        return;
      }
      if (typeof res.remaining === "number") {
        setBurstRemaining(res.remaining);
        if (res.remaining === 0) {
          setCooldownUntilMs(Date.now() + 4500);
        }
      }
    },
    [sendRoomPing]
  );

  const handleMapPingRequest = useCallback(
    (pos: { sx: number; sy: number; wx: number; wy: number }) => {
      const rect = stageRef.current?.getBoundingClientRect();
      const maxW = rect?.width ?? 900;
      const maxH = rect?.height ?? 600;
      // Clamp radial wheel safely inside stage viewport
      const sx = Math.max(92, Math.min(maxW - 92, pos.sx));
      const sy = Math.max(96, Math.min(maxH - 96, pos.sy));
      setPingMenuOpen(false);
      setRadialWheel({ sx, sy, wx: pos.wx, wy: pos.wy });
    },
    []
  );

  const handlePickRadialKind = (kind: RoomPingKind) => {
    if (!radialWheel) return;
    const preset = CARCASSONNE_PING_MAP[kind];
    const { wx, wy } = radialWheel;
    setRadialWheel(null);
    setMapPingMode(false);
    void firePing({ kind, wx, wy, phraseVi: preset.shortVi });
  };

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-1.5 sm:p-2"
      }`}
    >
      <div
        ref={stageRef}
        className={`relative w-full ${
          isExpanded
            ? "flex-1 h-full min-h-0"
            : "h-[calc(100dvh-78px)] min-h-[320px]"
        }`}
      >
        <CarcassonneCanvas
          mode={showLobbyOverlay ? "lobby" : "match"}
          lobbySeats={seats}
          isHost={Boolean(snapshot?.isHost)}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={carcView}
          soundEnabled={soundEnabled}
          incomingPing={incomingPing}
          incomingPings={incomingPings}
          pingMuted={pingMuted}
          mapPingMode={mapPingMode}
          onMapPingRequest={handleMapPingRequest}
          onRematch={() => {
            if (!snapshot?.isHost || busy) return;
            void sendRoomAction({ type: "REMATCH" });
          }}
          onDispatchCommand={(cmd) =>
            void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
          }
        />

        {/* TYPE 2: FLOATING TAUNT BUBBLES (Clear of top-right Draw Pile on mobile, pointer-events-none!) */}
        {!showLobbyOverlay && !pingMuted && tauntBubbles.length > 0 && (
          <div className="pointer-events-none absolute top-[112px] sm:top-[68px] left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 w-[min(92vw,380px)]">
            {tauntBubbles.map((b) => {
              const preset =
                CARCASSONNE_PING_MAP[b.kind] ?? CARCASSONNE_PING_PRESETS[0];
              return (
                <div
                  key={b.id}
                  style={{
                    borderColor: preset.color,
                    backgroundColor: "rgba(15, 23, 42, 0.92)",
                  }}
                  className="flex items-center gap-2 rounded-full border-2 px-3.5 py-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.5)] backdrop-blur-md animate-bounce"
                >
                  <span
                    style={{
                      backgroundColor: preset.darkBg,
                      borderColor: preset.color,
                      color: preset.color,
                    }}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-black"
                  >
                    {preset.symbol}
                  </span>
                  <div className="min-w-0 text-xs leading-tight">
                    <span
                      style={{ color: preset.light }}
                      className="font-extrabold mr-1.5"
                    >
                      {b.senderName}:
                    </span>
                    <span className="font-bold text-white">{b.phraseVi}</span>
                    {b.isMapPing && (
                      <span className="ml-1 text-[10px] opacity-80">📍</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ARMED MAP-PING MODE HELPER PILL */}
        {!showLobbyOverlay && mapPingMode && !radialWheel && (
          <div className="pointer-events-none absolute top-[112px] sm:top-[68px] left-1/2 -translate-x-1/2 z-20">
            <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-amber-400/70 bg-slate-950/90 px-3 py-1 text-[11px] font-bold text-amber-200 shadow-lg backdrop-blur">
              <span>🎯 Chạm vào bất kỳ vị trí nào trên bản đồ để Ping</span>
              <button
                type="button"
                onClick={() => setMapPingMode(false)}
                className="rounded-full bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[10px] font-extrabold text-slate-200 cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {/* TYPE 1: RADIAL MAP PING WHEEL (Centered at Alt+Click or Map-Ping Tap) */}
        {!showLobbyOverlay && radialWheel && (
          <div
            onClick={() => setRadialWheel(null)}
            className="absolute inset-0 z-30"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ left: radialWheel.sx, top: radialWheel.sy }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              {/* Soft ring backdrop */}
              <div className="h-[132px] w-[132px] rounded-full border border-amber-400/35 bg-slate-950/70 backdrop-blur-sm shadow-2xl" />

              {/* Center quick "?" button */}
              {(() => {
                const q = CARCASSONNE_PING_MAP.question;
                return (
                  <button
                    type="button"
                    onClick={() => handlePickRadialKind("question")}
                    title={q.phraseVi}
                    style={{
                      borderColor: q.color,
                      backgroundColor: q.darkBg,
                      color: q.color,
                    }}
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-11 w-11 rounded-full border-2 text-lg font-black italic shadow-lg hover:scale-110 transition cursor-pointer"
                  >
                    ?
                  </button>
                );
              })()}

              {/* 4 Outer Radial Buttons (Top, Right, Bottom, Left) */}
              {MAP_PING_WHEEL_KINDS.filter((k) => k !== "question").map(
                (kind, idx) => {
                  const preset = CARCASSONNE_PING_MAP[kind];
                  const angles = [
                    -Math.PI / 2,
                    0,
                    Math.PI / 2,
                    Math.PI,
                  ];
                  const r = 52;
                  const ox = Math.cos(angles[idx]) * r;
                  const oy = Math.sin(angles[idx]) * r;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => handlePickRadialKind(kind)}
                      title={preset.phraseVi}
                      style={{
                        left: `calc(50% + ${ox}px)`,
                        top: `calc(50% + ${oy}px)`,
                        borderColor: preset.color,
                        backgroundColor: preset.darkBg,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 h-10 w-10 rounded-full border-2 flex items-center justify-center text-base shadow-lg hover:scale-110 transition cursor-pointer"
                    >
                      <span>{preset.symbol}</span>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* TYPE 1 + TYPE 2 COMPACT FLOATING PING BAR (Bottom-left beside Zoom Controls) */}
        {!showLobbyOverlay && (
          <div className="absolute left-2.5 bottom-14 sm:left-[126px] sm:bottom-2.5 z-20 flex flex-col items-start gap-1.5">
            {/* Quick Taunt Popover (Type 2) */}
            {pingMenuOpen && (
              <div className="w-[min(90vw,310px)] rounded-2xl border border-amber-400/45 bg-slate-950/95 backdrop-blur-md p-2.5 shadow-2xl space-y-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    😈 Ping / Khịa Nhanh
                  </span>
                  <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                    {cooldownSecsLeft > 0 ? (
                      <span className="text-rose-300 font-bold">
                        Hồi {cooldownSecsLeft}s
                      </span>
                    ) : (
                      <>
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            className={`h-2 w-2 rounded-full ${
                              i < burstRemaining
                                ? "bg-amber-400"
                                : "bg-slate-700"
                            }`}
                          />
                        ))}
                      </>
                    )}
                  </div>
                </div>

                {cooldownHint && (
                  <div className="rounded-lg bg-rose-500/15 border border-rose-400/35 px-2 py-1 text-[10px] font-bold text-rose-200">
                    {cooldownHint}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {CARCASSONNE_PING_PRESETS.map((preset) => (
                    <button
                      key={preset.kind}
                      type="button"
                      disabled={cooldownSecsLeft > 0}
                      onClick={() => {
                        setPingMenuOpen(false);
                        void firePing({
                          kind: preset.kind,
                          phraseVi: preset.phraseVi,
                        });
                      }}
                      style={{ borderColor: `${preset.color}66` }}
                      className="flex items-center gap-1.5 rounded-xl border bg-slate-900/90 hover:bg-slate-800 px-2.5 py-1.5 text-left transition cursor-pointer disabled:opacity-40"
                    >
                      <span
                        style={{ color: preset.color }}
                        className="text-sm font-black shrink-0"
                      >
                        {preset.symbol}
                      </span>
                      <span className="text-[11px] font-bold text-slate-100 truncate">
                        {preset.shortVi}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-1.5 px-1 text-[10px] text-slate-400">
                  <span>Mẹo: Alt + Click lên bản đồ để Ping vị trí</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPingMenuOpen(false);
                      setMapPingMode(true);
                    }}
                    className="shrink-0 rounded-md border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/30 px-2 py-0.5 font-bold text-sky-200 cursor-pointer"
                  >
                    🎯 Chọn trên bàn
                  </button>
                </div>
              </div>
            )}

            {/* Compact Trigger Strip */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/88 backdrop-blur-md p-1 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setPingMenuOpen((v) => !v);
                  setRadialWheel(null);
                }}
                title="Mở bảng Ping / Khịa nhanh (Phím G)"
                className={`h-7 rounded-lg px-2.5 text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer ${
                  pingMenuOpen
                    ? "bg-amber-400 text-slate-950"
                    : "bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 border border-amber-400/35"
                }`}
              >
                <span>😈</span>
                <span>Ping</span>
                {cooldownSecsLeft > 0 && (
                  <span className="font-mono text-[10px] opacity-80">
                    {cooldownSecsLeft}s
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMapPingMode((v) => !v);
                  setPingMenuOpen(false);
                  setRadialWheel(null);
                }}
                title="Ping tọa độ trên bản đồ (hoặc giữ Alt + Click)"
                className={`h-7 w-7 rounded-lg inline-flex items-center justify-center text-xs transition cursor-pointer ${
                  mapPingMode
                    ? "bg-sky-400 text-slate-950 font-black ring-2 ring-sky-300/60"
                    : "bg-slate-800/90 hover:bg-slate-700 text-sky-300 border border-slate-700"
                }`}
              >
                🎯
              </button>

              <button
                type="button"
                onClick={() => {
                  setPingMuted((v) => !v);
                  if (!pingMuted) setTauntBubbles([]);
                }}
                title={pingMuted ? "Bật lại nhận Ping" : "Tắt nhận Ping đối thủ"}
                className={`h-7 w-7 rounded-lg inline-flex items-center justify-center text-xs transition cursor-pointer ${
                  pingMuted
                    ? "bg-rose-500/20 text-rose-300 border border-rose-400/40"
                    : "bg-slate-800/90 hover:bg-slate-700 text-slate-300 border border-slate-700"
                }`}
              >
                {pingMuted ? "🔕" : "🔔"}
              </button>
            </div>
          </div>
        )}

        {showLobbyOverlay && snapshot && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2.5 px-3 pb-3 sm:px-5 sm:pb-5">
            {/* Compact Player Seat Cards with Host Remove/Kick */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 max-w-4xl">
              {seats.map((seat, idx) => {
                const color =
                  CARCASSONNE_COLORS[idx % CARCASSONNE_COLORS.length];
                const meta = CARCASSONNE_COLOR_META[color];
                const isRoomHost = seat.actorId === snapshot.room.hostActorId;
                const canRemove = snapshot.isHost && !isRoomHost;
                return (
                  <div
                    key={seat.seatNo}
                    style={{ borderColor: meta.light }}
                    className="flex items-center gap-2 rounded-xl border bg-slate-950/85 backdrop-blur-md px-3 py-2 shadow-lg"
                  >
                    <span
                      style={{ backgroundColor: meta.fill }}
                      className="h-3 w-3 rounded-full ring-2 ring-white/60 shrink-0"
                    />
                    <span className="text-xs font-bold text-white max-w-[110px] truncate">
                      {seat.displayName}
                    </span>
                    {isRoomHost ? (
                      <span className="rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                        👑 Chủ
                      </span>
                    ) : seat.isBot ? (
                      <span className="rounded bg-sky-500/20 border border-sky-400/40 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                        🤖 Bot
                      </span>
                    ) : (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          seat.connected ? "bg-emerald-400" : "bg-slate-500"
                        }`}
                      />
                    )}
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
                        title={
                          seat.isBot
                            ? `Xóa ${seat.displayName}`
                            : `Kick ${seat.displayName}`
                        }
                        className="ml-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/40 border border-rose-400/40 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 transition cursor-pointer disabled:opacity-40"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Floating Glassmorphic Lobby Action Bar */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-400/30 bg-slate-950/85 backdrop-blur-md px-3 py-2.5 shadow-2xl">
              <span className="px-2 text-[11px] font-bold text-slate-300">
                {seats.length}/5 người chơi
              </span>

              {snapshot.isHost && (
                <>
                  <button
                    type="button"
                    disabled={busy || seats.length >= 5}
                    onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                    className="rounded-xl border border-sky-400/45 bg-sky-500/20 hover:bg-sky-500/35 px-3.5 py-2 text-xs font-bold text-sky-100 transition cursor-pointer disabled:opacity-40"
                  >
                    🤖 + Thêm Bot
                  </button>
                  <button
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-5 py-2 text-xs font-extrabold text-slate-950 shadow-lg transition cursor-pointer disabled:opacity-40"
                  >
                    🔥 BẮT ĐẦU VÁN ĐẤU
                  </button>
                </>
              )}

              {!snapshot.isHost && snapshot.viewerSeatNo === null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "JOIN" })}
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-extrabold text-slate-950 transition cursor-pointer disabled:opacity-40"
                >
                  🪑 Ngồi Vào Bàn
                </button>
              )}

              {!snapshot.isHost && snapshot.viewerSeatNo !== null && (
                <>
                  <span className="text-xs text-amber-200/90 italic px-1">
                    Chờ Chủ phòng bắt đầu…
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "LEAVE" })}
                    className="rounded-xl border border-slate-600 bg-slate-800/80 hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 transition cursor-pointer disabled:opacity-40"
                  >
                    🚪 Rời Bàn
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onOpenDrawer()}
                className="rounded-xl border border-amber-400/35 bg-slate-900/90 hover:bg-slate-800 px-3 py-2 text-xs font-bold text-amber-300 flex items-center gap-1.5 transition cursor-pointer"
              >
                <span>💬 Chat</span>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-mono">
                  {snapshot.messages.length}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function CarcassonneConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {
    enableRiver: true,
    enableAbbot: true,
    enableFarmers: true,
  }) as CarcassonneConfig;

  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const toggle = (key: keyof CarcassonneConfig) => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, [key]: !cfg[key] },
    });
  };

  const rows: Array<{
    key: keyof CarcassonneConfig;
    title: string;
    desc: string;
    accent: string;
  }> = [
    {
      key: "enableRiver",
      title: "🌊 Bản mở rộng Sông (The River — 12 mảnh)",
      desc: "Bắt đầu ván đấu bằng 12 mảnh Sông (Đầu nguồn → Hồ cuối sông) trước khi rút 71 mảnh đất chính.",
      accent: "sky",
    },
    {
      key: "enableAbbot",
      title: "⛪ Tu viện trưởng & Vườn hoa (The Abbot)",
      desc: "Mỗi người thêm 1 Tu viện trưởng có thể đặt vào Tu viện hoặc Vườn hoa, và thu hồi sớm để ghi điểm ngay.",
      accent: "emerald",
    },
    {
      key: "enableFarmers",
      title: "🌾 Luật Nông dân (Fields / Farmers)",
      desc: "Đặt Meeple nằm ngang trên đồng cỏ để ghi +3 điểm cho mỗi Thành hoàn thành tiếp giáp cuối trận.",
      accent: "amber",
    },
  ];

  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const active = Boolean(cfg[r.key]);
        return (
          <div
            key={r.key}
            className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 flex items-center justify-between gap-3"
          >
            <div>
              <div className="font-bold text-white text-xs">{r.title}</div>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                {r.desc}
              </p>
            </div>
            <button
              type="button"
              disabled={!canEdit || busy}
              onClick={() => toggle(r.key)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold border transition ${
                active
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : "border-slate-700 bg-slate-800 text-slate-300"
              } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
            >
              {active ? "Đang bật" : "Tắt"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function CarcassonneRulesContent() {
  return (
    <div className="space-y-4 text-slate-200 leading-relaxed">
      <section className="space-y-1.5">
        <h3 className="font-extrabold text-amber-300 text-sm">
          1. Tổng quan Carcassonne (Bản C3 • 2021)
        </h3>
        <p>
          2–5 người chơi lần lượt rút và ghép <strong>72 mảnh đất</strong> (kèm{" "}
          <strong>12 mảnh Sông</strong> và <strong>Tu viện trưởng</strong>) để
          kiến tạo vùng đất trung cổ miền Nam nước Pháp. Mỗi người có{" "}
          <strong>7 Meeple thường</strong> và <strong>1 Tu viện trưởng</strong>.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="font-extrabold text-sky-300 text-sm">
          2. Trình tự mỗi lượt chơi
        </h3>
        <ol className="list-decimal pl-5 space-y-1">
          <li>
            <strong>Đặt mảnh đất:</strong> Ghép mảnh vừa rút cạnh một mảnh đã
            có sao cho khớp 100% các cạnh (Thành nối Thành, Đường nối Đường,
            Đồng nối Đồng, Sông nối Sông và không ngoặt chữ U). Nhấn{" "}
            <code>R</code> / chuột phải hoặc nút <em>Xoay 90°</em> để xoay.
          </li>
          <li>
            <strong>Đặt Meeple (tùy chọn):</strong> Có thể đặt 1 Meeple vào khu
            vực trên mảnh vừa đặt nếu khu vực liên thông đó chưa có Meeple nào.
            Hoặc <strong>thu hồi Tu viện trưởng</strong> đang đứng trên bản đồ
            để ghi điểm ngay.
          </li>
          <li>
            <strong>Tính điểm công trình hoàn thành:</strong> Ngay khi Đường,
            Thành, Tu viện hoặc Vườn hoa hoàn thành, người có nhiều Meeple nhất
            (hòa cùng nhận trọn điểm) được cộng điểm và nhận lại Meeple về tay.
          </li>
        </ol>
      </section>

      <section className="space-y-1.5">
        <h3 className="font-extrabold text-emerald-300 text-sm">
          3. Bảng tính điểm chuẩn
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>🛣 Đường (Cướp đường):</strong> <strong>1 điểm/mảnh</strong>{" "}
            (cả khi hoàn thành lẫn cuối trận).
          </li>
          <li>
            <strong>🏰 Thành (Hiệp sĩ):</strong> Hoàn thành:{" "}
            <strong>2 điểm/mảnh + 2 điểm/Khiên</strong>. Cuối trận (chưa khép
            kín): <strong>1 điểm/mảnh + 1 điểm/Khiên</strong>.
          </li>
          <li>
            <strong>⛪ Tu viện & 🌸 Vườn hoa:</strong> Bao quanh đủ 8 ô xung
            quanh (3×3) = <strong>9 điểm</strong>. Cuối trận (hoặc khi thu hồi
            Tu viện trưởng) = <strong>1 + số ô kề xung quanh</strong> (1–9 điểm).
          </li>
          <li>
            <strong>🌾 Đồng cỏ (Nông dân — nằm ngang):</strong> Ở lại đến hết
            ván; cuối trận ghi <strong>+3 điểm cho mỗi Thành ĐÃ HOÀN THÀNH</strong>{" "}
            tiếp giáp với cánh đồng đó!
          </li>
        </ul>
      </section>
    </div>
  );
}
