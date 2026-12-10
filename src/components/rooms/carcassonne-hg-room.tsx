"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CarcassonneHgCanvas, type HgTourAnchors } from "@/components/carcassonne-hg-canvas";
import { CarcassonneHgTour } from "@/components/rooms/carcassonne-hg-tour";
import {
  CARCASSONNE_PING_MAP,
  CARCASSONNE_PING_PRESETS,
  MAP_PING_WHEEL_KINDS,
} from "@/canvas/carcassonne-ping";
import {
  HG_COLOR_META,
  HG_COLORS,
  type CarcassonneHgCommand,
  type CarcassonneHgConfig,
  type CarcassonneHgPlayerView,
} from "@/cartridges/carcassonne-hg";
import type { RoomPingKind } from "@/platform/event-bus";
import type { LobbySeatItem } from "@/components/werewolf-canvas";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

interface ActiveTauntBubble {
  id: string;
  senderName: string;
  symbol: string;
  text: string;
  color: string;
  light: string;
  isMapPing: boolean;
}

const PING_COOLDOWN_MS = 10_000;

export function CarcassonneHgRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded = false,
  incomingPing = null,
  incomingPings,
  sendRoomAction,
  sendRoomPing,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const hgView = useMemo(
    () =>
      !isLobby && snapshot?.playerView
        ? (snapshot.playerView as CarcassonneHgPlayerView)
        : null,
    [isLobby, snapshot]
  );

  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const tourAnchorsRef = useRef<HgTourAnchors>({});
  const [tourOpen, setTourOpen] = useState(false);

  const [toolsOpen, setToolsOpen] = useState(false);
  const [pingMenuOpen, setPingMenuOpen] = useState(false);
  const [mapPingMode, setMapPingMode] = useState(false);
  const [pingMuted, setPingMuted] = useState(false);
  const [tauntBubbles, setTauntBubbles] = useState<ActiveTauntBubble[]>([]);
  const [cooldownUntilMs, setCooldownUntilMs] = useState(0);
  const [cooldownHint, setCooldownHint] = useState<string | null>(null);
  const [, setClockTick] = useState(0);
  const [radialWheel, setRadialWheel] = useState<{
    sx: number;
    sy: number;
    wx: number;
    wy: number;
  } | null>(null);

  const burstTimesRef = useRef<number[]>([]);
  const shownPingIdsRef = useRef<Set<string>>(new Set());
  const bubbleTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = bubbleTimersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const queue =
      incomingPings && incomingPings.length > 0
        ? incomingPings
        : incomingPing
          ? [incomingPing]
          : [];
    if (queue.length === 0) return;

    const seen = shownPingIdsRef.current;
    const fresh: typeof queue = [];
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
      const preset = CARCASSONNE_PING_MAP[p.kind];
      const bubble: ActiveTauntBubble = {
        id: p.id,
        senderName: p.senderName,
        symbol: preset?.symbol ?? "📍",
        text: p.phraseVi || preset?.phraseVi || "",
        color: preset?.color ?? "#facc15",
        light: preset?.light ?? "#fef08a",
        isMapPing: typeof p.wx === "number",
      };
      setTauntBubbles((prev) => [...prev.slice(-2), bubble]);
      const t = window.setTimeout(() => {
        bubbleTimersRef.current.delete(t);
        setTauntBubbles((prev) => prev.filter((b) => b.id !== bubble.id));
      }, 3600);
      bubbleTimersRef.current.add(t);
    }
  }, [incomingPing, incomingPings, pingMuted]);

  useEffect(() => {
    const now = Date.now();
    if (cooldownUntilMs <= now) return;
    const iv = window.setInterval(() => {
      const rem = cooldownUntilMs - Date.now();
      setClockTick((t) => t + 1);
      if (rem <= 0) setCooldownHint(null);
    }, 250);
    return () => window.clearInterval(iv);
  }, [cooldownUntilMs]);

  useEffect(() => {
    if (isLobby || !sendRoomPing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.key === "Escape") {
        setToolsOpen(false);
        setPingMenuOpen(false);
        setRadialWheel(null);
        setMapPingMode(false);
      } else if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        setPingMenuOpen((v) => {
          const next = !v;
          if (next) setToolsOpen(true);
          return next;
        });
        setRadialWheel(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLobby, sendRoomPing]);

  const firePing = useCallback(
    async (opts: {
      kind: RoomPingKind;
      phraseVi: string;
      wx?: number;
      wy?: number;
    }) => {
      if (!sendRoomPing) return;
      const now = Date.now();
      if (now < cooldownUntilMs) {
        const secs = Math.max(1, Math.ceil((cooldownUntilMs - now) / 1000));
        setCooldownHint(`Đợi ${secs}s rồi Ping tiếp nhé!`);
        return;
      }
      burstTimesRef.current = burstTimesRef.current.filter(
        (t) => now - t < 15_000
      );
      if (burstTimesRef.current.length >= 4) {
        const until = now + PING_COOLDOWN_MS;
        setCooldownUntilMs(until);
        setCooldownHint("Ping hơi gắt — nghỉ 10s nhé!");
        return;
      }
      burstTimesRef.current.push(now);
      await sendRoomPing(opts);
    },
    [cooldownUntilMs, sendRoomPing]
  );

  const cooldownSecsLeft = Math.max(
    0,
    Math.ceil((cooldownUntilMs - Date.now()) / 1000)
  );

  const seats = snapshot?.seats ?? [];

  const dispatchCommand = (cmd: CarcassonneHgCommand) => {
    void sendRoomAction({ type: "MATCH_COMMAND", command: cmd });
  };

  if (!snapshot) return null;

  return (
    <main className="relative flex-1 min-h-0 h-full w-full overflow-hidden bg-slate-950 select-none">
      <div ref={canvasBoxRef} className="relative h-full w-full">
        <CarcassonneHgCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbySeats={seats}
          isHost={snapshot.isHost}
          viewerSeatNo={snapshot.viewerSeatNo}
          playerView={hgView}
          soundEnabled={soundEnabled}
          incomingPing={incomingPing}
          incomingPings={incomingPings}
          pingMuted={pingMuted}
          mapPingMode={mapPingMode}
          tourAnchorsRef={tourAnchorsRef}
          onMapPingRequest={({ sx, sy, wx, wy }) => {
            setMapPingMode(false);
            setPingMenuOpen(false);
            setRadialWheel({ sx, sy, wx, wy });
          }}
          onRematch={() => void sendRoomAction({ type: "REMATCH" })}
          onDispatchCommand={dispatchCommand}
        />

        {/* Floating Tutorial Button in Lobby */}
        {isLobby && (
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="absolute right-3 top-2.5 z-30 inline-flex items-center gap-1 rounded-xl border border-amber-400/55 bg-slate-950/90 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-black text-amber-200 shadow-lg backdrop-blur-md transition cursor-pointer"
            title="Xem hướng dẫn tương tác từng bước"
          >
            <span>🎓</span>
            <span>Hướng dẫn</span>
          </button>
        )}

        {/* Active Incoming Ping / Taunt Toasts */}
        {!isLobby && !pingMuted && tauntBubbles.length > 0 && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 w-[min(92vw,340px)]">
            {tauntBubbles.map((b) => (
              <div
                key={b.id}
                style={{ borderColor: b.color }}
                className="flex items-center gap-2 rounded-2xl border-2 bg-slate-950/92 px-3 py-1.5 shadow-2xl backdrop-blur-md animate-[popIn_0.22s_ease-out]"
              >
                <span style={{ color: b.color }} className="text-base font-black">
                  {b.symbol}
                </span>
                <div className="min-w-0 leading-tight">
                  <div
                    style={{ color: b.light }}
                    className="text-[10.5px] font-black uppercase tracking-wide truncate"
                  >
                    {b.senderName} {b.isMapPing ? "📍" : ""}
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {b.text}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Map Ping Mode Banner */}
        {!isLobby && mapPingMode && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-xl border border-sky-400/70 bg-slate-950/92 px-3 py-1.5 text-xs font-bold text-sky-200 shadow-xl">
            <span>🎯 Chạm vào vị trí bất kỳ trên bàn để Ping đồng đội!</span>
            <button
              type="button"
              onClick={() => setMapPingMode(false)}
              className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 cursor-pointer"
            >
              Huỷ
            </button>
          </div>
        )}

        {/* Radial Ping Wheel overlay */}
        {!isLobby && radialWheel && (
          <div
            className="fixed inset-0 z-40"
            onClick={() => setRadialWheel(null)}
          >
            <div
              style={{ left: radialWheel.sx, top: radialWheel.sy }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-44 w-44 rounded-full border border-amber-400/40 bg-slate-950/80 backdrop-blur-md shadow-2xl">
                <button
                  type="button"
                  onClick={() => setRadialWheel(null)}
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-slate-800 border border-slate-600 text-xs font-black text-slate-300 cursor-pointer"
                >
                  ✕
                </button>
                {MAP_PING_WHEEL_KINDS.map((kind, idx) => {
                  const preset = CARCASSONNE_PING_MAP[kind];
                  const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / MAP_PING_WHEEL_KINDS.length;
                  const rx = Math.round(Math.cos(ang) * 62);
                  const ry = Math.round(Math.sin(ang) * 62);
                  return (
                    <button
                      key={kind}
                      type="button"
                      style={{
                        transform: `translate(calc(-50% + ${rx}px), calc(-50% + ${ry}px))`,
                        borderColor: preset.color,
                      }}
                      onClick={() => {
                        const rw = radialWheel;
                        setRadialWheel(null);
                        void firePing({
                          kind,
                          phraseVi: preset.phraseVi,
                          wx: rw.wx,
                          wy: rw.wy,
                        });
                      }}
                      className="absolute left-1/2 top-1/2 h-11 w-11 rounded-full border-2 bg-slate-900 hover:scale-110 transition flex items-center justify-center text-base shadow-lg cursor-pointer"
                      title={preset.shortVi}
                    >
                      {preset.symbol}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Match Floating Quick-Ping / Taunt + Tutorial Strip (collapsed behind '>' at left edge by default) */}
        {!isLobby && (
          <div className="absolute left-0 z-30 flex flex-col items-start gap-2 top-[58px] sm:top-[64px] [@media(max-height:500px)]:top-[46px]">
            {!toolsOpen ? (
              <button
                type="button"
                onClick={() => setToolsOpen(true)}
                aria-label="Mở Hướng dẫn và Ping"
                aria-expanded={false}
                title="Mở Hướng dẫn & Ping"
                className="h-8 w-7 rounded-r-xl border-y border-r border-amber-400/55 bg-slate-950/90 hover:bg-slate-800 text-amber-200 text-sm font-black shadow-xl backdrop-blur-md flex items-center justify-center transition cursor-pointer"
              >
                &gt;
              </button>
            ) : (
              <>
                <div className="rounded-r-xl border-y border-r border-slate-700/80 bg-slate-950/90 backdrop-blur-md p-1 pl-1.5 shadow-xl flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      setPingMenuOpen(false);
                    }}
                    aria-label="Thu gọn Hướng dẫn và Ping"
                    aria-expanded={true}
                    title="Thu gọn"
                    className="h-7 w-6 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-amber-200 text-xs font-black flex items-center justify-center cursor-pointer"
                  >
                    &lt;
                  </button>
                  <button
                    type="button"
                    onClick={() => setTourOpen(true)}
                    title="Xem hướng dẫn tương tác từng bước"
                    className="h-7 rounded-lg px-2 text-[11px] font-black inline-flex items-center gap-1 bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/45 transition cursor-pointer"
                  >
                    <span>🎓</span>
                    <span>Hướng dẫn</span>
                  </button>
                  {sendRoomPing && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setPingMenuOpen((v) => !v);
                          setRadialWheel(null);
                        }}
                        title="Bảng Ping nhanh (Phím G)"
                        className={`h-7 rounded-lg px-2 text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer ${
                          pingMenuOpen
                            ? "bg-amber-400 text-slate-950"
                            : "bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 border border-amber-400/35"
                        }`}
                      >
                        <span>😈</span>
                        <span className="hidden sm:inline">Ping</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMapPingMode((v) => !v);
                          setPingMenuOpen(false);
                          setRadialWheel(null);
                        }}
                        title="Ping tọa độ trên bản đồ"
                        className={`h-7 w-7 rounded-lg inline-flex items-center justify-center text-xs transition cursor-pointer ${
                          mapPingMode
                            ? "bg-sky-400 text-slate-950 font-black"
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
                        title={pingMuted ? "Bật nhận Ping" : "Tắt nhận Ping"}
                        className={`h-7 w-7 rounded-lg inline-flex items-center justify-center text-xs transition cursor-pointer ${
                          pingMuted
                            ? "bg-rose-500/20 text-rose-300 border border-rose-400/40"
                            : "bg-slate-800/90 hover:bg-slate-700 text-slate-300 border border-slate-700"
                        }`}
                      >
                        {pingMuted ? "🔕" : "🔔"}
                      </button>
                    </>
                  )}
                </div>

                {pingMenuOpen && sendRoomPing && (
                  <div className="ml-2 w-[min(86vw,256px)] rounded-2xl border border-amber-400/35 bg-slate-950/94 backdrop-blur-md p-2.5 shadow-2xl space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-black uppercase tracking-wide text-amber-300">
                        😈 Ping / Khịa nhanh
                      </span>
                      {cooldownSecsLeft > 0 && (
                        <span className="text-[10px] font-mono text-rose-300">
                          {cooldownSecsLeft}s
                        </span>
                      )}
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
                          <span style={{ color: preset.color }} className="text-sm font-black shrink-0">
                            {preset.symbol}
                          </span>
                          <span className="text-[11px] font-bold text-slate-100 truncate">
                            {preset.shortVi}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-1.5 px-1 text-[10px] text-slate-400">
                      <span>Mẹo: Alt+Click bản đồ</span>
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
              </>
            )}
          </div>
        )}

        {/* Lobby Interactive Overlay Bar */}
        {isLobby && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 sm:bottom-5 z-20 flex flex-col items-center gap-2 px-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 max-w-[96vw]">
              {seats.map((seat, i) => {
                const c = HG_COLORS[i % HG_COLORS.length];
                const meta = HG_COLOR_META[c];
                const canRemove =
                  snapshot.isHost &&
                  seat.seatNo !== snapshot.viewerSeatNo &&
                  (seat.isBot || snapshot.room.status === "lobby");
                return (
                  <div
                    key={seat.seatNo}
                    style={{ borderColor: meta.stroke }}
                    className="flex items-center gap-1.5 rounded-xl border bg-slate-950/88 backdrop-blur-md px-2.5 py-1 text-[11px] font-bold text-slate-100 shadow-lg"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.fill }}
                    />
                    <span className="max-w-[92px] truncate">{seat.displayName}</span>
                    {seat.seatNo === snapshot.viewerSeatNo && (
                      <span className="text-[10px] text-amber-300">(Bạn)</span>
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
                        className="ml-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/40 border border-rose-400/40 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 cursor-pointer disabled:opacity-40"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-400/35 bg-slate-950/88 backdrop-blur-md px-3 py-2 shadow-2xl">
              <span className="px-1.5 text-[11px] font-bold text-slate-300">
                {seats.length}/5 Bộ lạc
              </span>

              {snapshot.isHost && (
                <>
                  <button
                    type="button"
                    disabled={busy || seats.length >= 5}
                    onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                    className="min-h-[36px] rounded-xl border border-sky-400/45 bg-sky-500/20 hover:bg-sky-500/35 px-3 py-1.5 text-xs font-bold text-sky-100 transition cursor-pointer disabled:opacity-40"
                  >
                    🤖 + Thêm Bot
                  </button>
                  <button
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="min-h-[36px] rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-4 py-1.5 text-xs font-extrabold text-slate-950 shadow-lg transition cursor-pointer disabled:opacity-40"
                  >
                    🔥 BẮT ĐẦU
                  </button>
                </>
              )}

              {!snapshot.isHost && snapshot.viewerSeatNo === null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "JOIN" })}
                  className="min-h-[36px] rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-1.5 text-xs font-extrabold text-slate-950 cursor-pointer disabled:opacity-40"
                >
                  🪑 Ngồi Vào Bàn
                </button>
              )}

              {!snapshot.isHost && snapshot.viewerSeatNo !== null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "LEAVE" })}
                  className="min-h-[36px] rounded-xl border border-slate-600 bg-slate-800/80 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-40"
                >
                  🚪 Rời Bàn
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenDrawer()}
                className="min-h-[36px] rounded-xl border border-amber-400/35 bg-slate-900/90 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-amber-300 flex items-center gap-1.5 cursor-pointer"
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

      <CarcassonneHgTour
        open={tourOpen}
        isLobby={isLobby}
        anchorsRef={tourAnchorsRef}
        canvasBoxRef={canvasBoxRef}
        onClose={() => setTourOpen(false)}
      />
    </main>
  );
}

export function CarcassonneHgConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {
    enableMenhirTiles: true,
    enableHuts: true,
    enableHunters: true,
  }) as CarcassonneHgConfig;

  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const toggle = (key: keyof CarcassonneHgConfig) => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, [key]: !cfg[key] },
    });
  };

  const rows: Array<{
    key: keyof CarcassonneHgConfig;
    title: string;
    desc: string;
  }> = [
    {
      key: "enableMenhirTiles",
      title: "🪨 16 Mảnh Menhir Đặc Biệt",
      desc: "Hoàn thành khu Rừng chứa Đá Dựng (Menhir) trên mảnh thường sẽ được thưởng rút thêm 1 mảnh Menhir đặc biệt ngay lập tức.",
    },
    {
      key: "enableHuts",
      title: "⛺ Chòi Câu Cá (Fishing Huts — 3/người)",
      desc: "Đặt Chòi lên Hệ thống sông (Sông & Hồ liên thông). Cuối trận đội chiếm ưu thế ăn 1đ mỗi con Cá + thưởng Bè Gỗ.",
    },
    {
      key: "enableHunters",
      title: "🏹 Thợ Săn Đồng Cỏ (Hunters)",
      desc: "Đặt Thành viên nằm xuống Đồng cỏ để săn Ma Mút (+3đ), Bò Rừng (+2đ), Hươu (+1đ). Cẩn thận Hổ (-1 Hươu/con)!",
    },
  ];

  return (
    <div data-sakuga-native="true" className="space-y-3 text-[#1d1a4a]">
      {rows.map((r) => {
        const active = Boolean(cfg[r.key]);
        return (
          <div
            key={r.key}
            className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#d7d3ff] flex items-center justify-between gap-3"
          >
            <div>
              <div className="font-black text-[#1d1a4a] text-xs">{r.title}</div>
              <p className="text-[11px] text-[#5e588c] font-semibold mt-0.5 leading-snug">
                {r.desc}
              </p>
            </div>
            <button
              type="button"
              disabled={!canEdit || busy}
              onClick={() => toggle(r.key)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-black border-[2px] border-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] transition ${
                active
                  ? "bg-[#dffbe9] text-[#15803d]"
                  : "bg-[#f1eeff] text-[#5e588c]"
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

export function CarcassonneHgRulesContent() {
  return (
    <div data-sakuga-native="true" className="space-y-3 text-[#1d1a4a] text-xs leading-relaxed">
      <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#fef9c3] p-3 shadow-[3px_3px_0_#d7d3ff]">
        <h4 className="font-black text-[#92400e] text-sm mb-1">
          🏕️ Tổng Quan (Bản Ấn Phẩm Thứ 2 — 95 Mảnh)
        </h4>
        <p className="font-semibold text-[#1d1a4a]">
          Xây dựng thảo nguyên thời tiền sử qua <strong>79 mảnh đất chính</strong> và{" "}
          <strong>16 mảnh thưởng Menhir</strong>. Mỗi người có{" "}
          <strong>6 Thành viên</strong> (đặt vào Rừng, Sông hoặc nằm làm Thợ Săn) và{" "}
          <strong>3 Chòi Câu Cá</strong> (đặt ở Hệ thống sông).
        </p>
      </div>

      <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#d7d3ff] space-y-1.5">
        <h4 className="font-black text-[#0369a1]">⏱️ Trình Tự 1 Lượt</h4>
        <ol className="list-decimal list-inside space-y-1 font-medium text-[#1d1a4a]">
          <li><strong>Rút & Đặt mảnh:</strong> Đặt mảnh nối khớp Rừng-Rừng, Sông-Sông, Cỏ-Cỏ.</li>
          <li><strong>Đặt quân (hoặc Thu hồi Shaman):</strong> Chọn 1 vùng trống trên mảnh vừa đặt để đặt Thành viên hoặc Chòi Cá.</li>
          <li><strong>Tính điểm hoàn thành:</strong> Rừng hoặc Đoạn sông đóng kín 2 đầu ghi điểm & trả Thành viên về tay.</li>
        </ol>
      </div>

      <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#d7d3ff]">
        <h4 className="font-black text-[#047857] mb-1.5">
          🏆 Bảng Điểm Trong Trận & Cuối Trận
        </h4>
        <ul className="space-y-1 text-[11.5px] font-medium text-[#1d1a4a]">
          <li><strong>🌲 Khu Rừng hoàn chỉnh:</strong> 2đ mỗi mảnh + 3đ mỗi mảnh có Nấm vàng. Có Đá Dựng (Menhir) trên mảnh thường → được rút ngay 1 mảnh Menhir thưởng!</li>
          <li><strong>🌊 Đoạn Sông hoàn chỉnh:</strong> 1đ mỗi mảnh + 1đ mỗi con Cá ở 2 hồ hai đầu đoạn sông.</li>
          <li><strong>⛺ Chòi Câu Cá (Cuối trận):</strong> Ai nhiều Chòi nhất trên toàn Hệ thống sông (Sông + Hồ nối nhau) ăn 1đ mỗi con Cá trong hệ thống đó (+1đ/Hồ nếu có Bè Gỗ Menhir).</li>
          <li><strong>🏹 Thợ Săn Đồng Cỏ (Cuối trận):</strong> Ai nhiều Thợ Săn nhất trên đồng cỏ liên thông ăn: Voi Ma Mút (+3đ), Bò Rừng (+2đ), Hươu (+1đ). Mỗi Hổ ăn bớt 1 con Hươu (trừ khi có Lửa Rừng!).</li>
          <li><strong>✨ Mảnh Menhir Đặc Biệt:</strong> Bẫy Thú (ăn ngay thú 8 ô xung quanh), Bẫy Hố (x2 thú 8 ô xung quanh cuối trận), Thuyền Độc Mộc (+2đ/Hồ ngay), Lửa Rừng (xua toàn bộ Hổ), Pháp Sư (thu hồi 1 quân bất kỳ).</li>
        </ul>
      </div>
    </div>
  );
}
