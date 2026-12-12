"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { DeadMansDrawCanvas } from "@/components/dead-mans-draw-canvas";
import {
  DMD_CARD_ATLAS_H,
  DMD_CARD_ATLAS_RECTS,
  DMD_CARD_ATLAS_URL,
  DMD_CARD_ATLAS_W,
  DMD_SUIT_ICON_RECTS,
} from "@/canvas/dead-mans-draw-art";
import {
  DMD_SAKUGA_PALETTE,
  SakugaButton,
  useSakugaTheme,
} from "@/components/sakuga-vfx";
import {
  DMD_SUITS,
  DMD_SUIT_META,
  DMD_TRAIT_IDS,
  DMD_TRAIT_META,
  type DmdCard,
  type DmdCommand,
  type DmdConfig,
  type DmdPlayerView,
  type DmdSuit,
  type DmdTraitId,
  type DmdTraitsMode,
} from "@/cartridges/dead-mans-draw";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const TRAITS_MODE_OPTIONS: Array<{ value: DmdTraitsMode; labelVi: string }> = [
  { value: "draft", labelVi: "Chọn 1/3" },
  { value: "random", labelVi: "Ngẫu nhiên" },
  { value: "off", labelVi: "Tắt" },
];

export function DmdSuitIcon({
  suit,
  size = 18,
  className = "",
}: {
  suit: DmdSuit;
  size?: number;
  className?: string;
}) {
  const rect = DMD_SUIT_ICON_RECTS[suit];
  const scale = size / rect.sw;
  return (
    <span
      role="img"
      aria-label={DMD_SUIT_META[suit].nameVi}
      className={`inline-block shrink-0 rounded-[5px] border-[1.5px] border-[#1a110b] bg-[#d8b878] shadow-[1px_1px_0_#1a110b] ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${DMD_CARD_ATLAS_URL})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${DMD_CARD_ATLAS_W * scale}px ${DMD_CARD_ATLAS_H * scale}px`,
        backgroundPosition: `-${rect.sx * scale}px -${rect.sy * scale}px`,
        imageRendering: size < 24 ? "auto" : "pixelated",
      }}
    />
  );
}

export function DmdMiniCard({
  card,
  className = "",
}: {
  card: DmdCard;
  className?: string;
}) {
  const rect = DMD_CARD_ATLAS_RECTS[card.suit];
  const tileIdx = Math.round(rect.sx / 120);
  const suitColor = DMD_SUIT_META[card.suit].color;
  return (
    <div
      role="img"
      aria-label={`${DMD_SUIT_META[card.suit].nameVi} ${card.value}`}
      className={`relative shrink-0 overflow-hidden rounded-lg border-[2px] bg-[#1c130b] shadow-[2px_3px_0_#0c0806] ${className}`}
      style={{
        aspectRatio: "120 / 170",
        borderColor: suitColor,
        backgroundImage: `url(${DMD_CARD_ATLAS_URL})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: "1100% 100%",
        backgroundPosition: `${tileIdx * 10}% 0%`,
      }}
    >
      <span
        className="absolute left-0.5 top-0.5 rounded bg-[#16100c]/90 px-1 py-[1px] font-mono text-[10px] sm:text-[11px] font-black leading-none border border-[#1a110b]"
        style={{ color: suitColor }}
      >
        {card.value}
      </span>
    </div>
  );
}

export function DmdTraitGem({
  traitId,
  size = 20,
  className = "",
}: {
  traitId: DmdTraitId;
  size?: number;
  className?: string;
}) {
  const meta = DMD_TRAIT_META[traitId];
  const shapeElement =
    meta.gemShape === "diamond" ? (
      <polygon points="16,2 29,16 16,30 3,16" />
    ) : meta.gemShape === "hex" ? (
      <polygon points="16,2 28,9 28,23 16,30 4,23 4,9" />
    ) : meta.gemShape === "octagon" ? (
      <polygon points="10,2 22,2 30,10 30,22 22,30 10,30 2,22 2,10" />
    ) : meta.gemShape === "teardrop" ? (
      <path d="M16 2 C25 11, 29 21, 16 30 C3 21, 7 11, 16 2 Z" />
    ) : (
      <path d="M4 5 H28 V17 C28 24, 16 30, 16 30 C16 30, 4 24, 4 17 Z" />
    );

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label={meta.nameVi}
      className={`inline-block shrink-0 ${className}`}
    >
      <g
        fill={meta.gemColor}
        stroke="#1a110b"
        strokeWidth="2.4"
        strokeLinejoin="round"
      >
        {shapeElement}
      </g>
      <polygon
        points="16,5 8,14 14,16 18,7"
        fill={meta.gemHighlight}
        opacity="0.88"
      />
    </svg>
  );
}

function estimateBustRisk(view: DmdPlayerView | null): {
  pct: number;
  shortVi: string;
  tone: "safe" | "warn" | "danger";
} {
  if (!view || view.playArea.length === 0) {
    return { pct: 0, shortVi: "An toàn 0%", tone: "safe" };
  }
  const suitsInPlay = new Set(view.playArea.map((c) => c.suit));
  const nextPeek = view.oraclePeekedCards?.[0] ?? view.oraclePeekedCard;
  if (nextPeek) {
    const activeSeat = view.seats.find((s) => s.seatNo === view.activeSeatNo);
    const autoSafe =
      (activeSeat?.trait === "casanova" && nextPeek.suit === "Mermaid") ||
      (activeSeat?.trait === "fisherman" && nextPeek.suit === "Kraken");
    if (!autoSafe && suitsInPlay.has(nextPeek.suit)) {
      return { pct: 100, shortVi: "Tiên Tri: Cháy 100%", tone: "danger" };
    }
    return { pct: 0, shortVi: "Tiên Tri: An toàn", tone: "safe" };
  }

  let visibleInPlaySuitCards = 0;
  let visibleTotalCards = view.playArea.length;
  for (const s of view.seats) {
    visibleTotalCards += s.totalBankedCards;
    for (const suit of suitsInPlay) {
      visibleInPlaySuitCards += s.bank[suit].length;
    }
  }
  visibleInPlaySuitCards += view.playArea.filter((c) => suitsInPlay.has(c.suit)).length;

  const unseenTotal = Math.max(1, 60 - visibleTotalCards);
  const unseenBust = Math.max(0, suitsInPlay.size * 6 - visibleInPlaySuitCards);
  const pct = Math.min(100, Math.round((unseenBust / unseenTotal) * 100));

  if (pct >= 45) return { pct, shortVi: `Cháy ~${pct}%`, tone: "danger" };
  if (pct >= 22) return { pct, shortVi: `Rủi ro ~${pct}%`, tone: "warn" };
  return { pct, shortVi: `An toàn ~${pct}%`, tone: "safe" };
}

export function DeadMansDrawRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded = false,
  sendRoomAction,
}: GameRoomModuleProps) {
  useSakugaTheme(DMD_SAKUGA_PALETTE);

  const [suitsRefOpen, setSuitsRefOpen] = useState(false);
  const [stonesRefOpen, setStonesRefOpen] = useState(false);
  const [oracleTrayDismissed, setOracleTrayDismissed] = useState(false);
  const [logRecapVisible, setLogRecapVisible] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const dmdView: DmdPlayerView | null = snapshot?.playerView
    ? (snapshot.playerView as DmdPlayerView)
    : null;
  const cfg = (snapshot?.room.config as DmdConfig | undefined) ?? {
    timers: { turnSeconds: 45 },
    traitsMode: "draft" as DmdTraitsMode,
  };
  const traitsMode: DmdTraitsMode = cfg.traitsMode ?? "draft";

  const mySeat = dmdView?.seats.find((s) => s.seatNo === snapshot?.viewerSeatNo);
  const activeSeat = dmdView?.seats.find((s) => s.seatNo === dmdView.activeSeatNo);
  const isMyTurn =
    Boolean(dmdView) &&
    dmdView?.activeSeatNo === snapshot?.viewerSeatNo &&
    dmdView?.step !== "Finished";
  const suitsInPlay = useMemo(
    () => new Set(dmdView?.playArea.map((c) => c.suit) ?? []),
    [dmdView?.playArea]
  );
  const risk = useMemo(() => estimateBustRisk(dmdView), [dmdView]);
  const peekCards = useMemo(() => {
    if (!dmdView) return [];
    if (dmdView.oraclePeekedCards && dmdView.oraclePeekedCards.length > 0) {
      return dmdView.oraclePeekedCards;
    }
    return dmdView.oraclePeekedCard ? [dmdView.oraclePeekedCard] : [];
  }, [dmdView]);
  const peekKey = peekCards.map((c) => c.id).join(",");
  const recentLogKey = (dmdView?.recentLogVi ?? []).join("|");
  const visibleLogs = (dmdView?.recentLogVi ?? []).slice(-2);

  useEffect(() => {
    if (peekKey) {
      setOracleTrayDismissed(false);
    }
  }, [peekKey]);

  useEffect(() => {
    if (!recentLogKey) {
      setLogRecapVisible(false);
      return;
    }
    setLogRecapVisible(true);
    const timer = window.setTimeout(() => {
      setLogRecapVisible(false);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [recentLogKey]);

  const dispatchCommand = (cmd: DmdCommand) => {
    if (busy) return;
    void sendRoomAction({ type: "MATCH_COMMAND", command: cmd });
  };

  useEffect(() => {
    if (!suitsRefOpen && !stonesRefOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setSuitsRefOpen(false);
        setStonesRefOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [suitsRefOpen, stonesRefOpen]);

  // Keyboard accessibility: Space / D to Draw, B to Bank (ignored inside inputs)
  useEffect(() => {
    if (isLobby || !dmdView || !isMyTurn || dmdView.step !== "DrawOrBankStep") {
      return;
    }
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
      if (busy) return;
      if ((e.code === "Space" || e.code === "KeyD") && dmdView.drawPileCount > 0) {
        e.preventDefault();
        void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "DRAW" } });
      } else if (e.code === "KeyB" && dmdView.canBank) {
        e.preventDefault();
        void sendRoomAction({ type: "MATCH_COMMAND", command: { type: "BANK" } });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLobby, dmdView, isMyTurn, busy, sendRoomAction]);

  const renderBottomActions = () => {
    if (!dmdView) return null;

    if (dmdView.step === "TraitSelectStep") {
      return (
        <span className="rounded-lg border border-amber-500/45 bg-[#21190e] px-2.5 py-1 text-[11px] font-bold text-[#fde68a] shrink-0 whitespace-nowrap">
          {dmdView.myTraitChoices.length > 0
            ? "Chọn 1 trong 3 Đá Sức Mạnh ở trên"
            : "Đang chờ người chơi khác chọn đá"}
        </span>
      );
    }

    if (dmdView.step === "DrawOrBankStep" && isMyTurn) {
      return (
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <SakugaButton
            type="button"
            disabled={busy || dmdView.drawPileCount === 0}
            preset="swish"
            tone="pirate-gold"
            sfxWord="shu"
            onClick={() => dispatchCommand({ type: "DRAW" })}
            className="px-3 sm:px-4 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 text-[11px] sm:text-xs whitespace-nowrap"
          >
            {dmdView.forcedDrawsRemaining > 0
              ? `Rút bắt buộc (${dmdView.forcedDrawsRemaining})`
              : dmdView.playArea.length === 0
                ? "Rút bài (Space)"
                : `Rút tiếp (${dmdView.playArea.length})`}
          </SakugaButton>

          <SakugaButton
            type="button"
            disabled={busy || !dmdView.canBank}
            preset="pop"
            tone="pirate-emerald"
            sfxWord="pon"
            onClick={() => dispatchCommand({ type: "BANK" })}
            className="px-3 sm:px-4 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 text-[11px] sm:text-xs whitespace-nowrap"
          >
            Thu kho ({dmdView.playArea.length})
          </SakugaButton>
        </div>
      );
    }

    if (dmdView.step === "CannonTargetStep" && isMyTurn) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#f97316]/60 bg-[#21140d] px-2.5 py-1 text-[11px] font-extrabold text-[#fdba74] shrink-0">
          <DmdSuitIcon suit="Cannon" size={15} />
          <span>Chạm trực tiếp lá bài đối thủ phía trên để bắn</span>
        </span>
      );
    }

    if (dmdView.step === "MisfireDiscardStep" && isMyTurn && mySeat) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#f97316]/60 bg-[#21140d] px-2.5 py-1 text-[11px] font-extrabold text-[#fdba74] shrink-0">
          <DmdTraitGem traitId="misfire" size={15} />
          <span>Phản Pháo: Chạm 1 lá trong kho của bạn để tự hủy</span>
        </span>
      );
    }

    if (dmdView.step === "SwordTargetStep" && isMyTurn) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#38bdf8]/60 bg-[#0f1c2b] px-2.5 py-1 text-[11px] font-extrabold text-[#7dd3fc] shrink-0">
          <DmdSuitIcon suit="Sword" size={15} />
          <span>Chạm trực tiếp lá bài đối thủ phía trên để cướp</span>
        </span>
      );
    }

    if (dmdView.step === "HookPickStep" && isMyTurn && mySeat) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#d97706]/60 bg-[#1e1711] px-2.5 py-1 text-[11px] font-extrabold text-[#fde68a] shrink-0">
          <DmdSuitIcon suit="Hook" size={15} />
          <span>
            Chạm trực tiếp lá bài trong kho của bạn để kéo lên
            {dmdView.hookPicksRemaining > 1
              ? ` (còn ${dmdView.hookPicksRemaining})`
              : ""}
          </span>
        </span>
      );
    }

    if (
      dmdView.step === "MapPickStep" &&
      isMyTurn &&
      dmdView.mapChoices.length > 0
    ) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#f59e0b]/60 bg-[#21190e] px-2.5 py-1 text-[11px] font-extrabold text-[#fde047] shrink-0">
          <DmdSuitIcon suit="Map" size={15} />
          <span>Chạm trực tiếp 1 lá từ Mộ bài phía trên</span>
        </span>
      );
    }

    if (dmdView.step === "Finished") {
      return snapshot?.isHost ? (
        <SakugaButton
          type="button"
          disabled={busy}
          preset="impact"
          tone="pirate-gold"
          sfxWord="don"
          onClick={() => void sendRoomAction({ type: "REMATCH" })}
          className="px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs whitespace-nowrap shrink-0"
        >
          Chơi Ván Mới (Về Sảnh)
        </SakugaButton>
      ) : (
        <span className="rounded-lg border border-[#f59e0b]/40 bg-[#21190e] px-2.5 py-1 text-[11px] font-bold text-[#fde68a] shrink-0">
          Chờ chủ phòng mở ván mới
        </span>
      );
    }

    return (
      <span className="rounded-lg border border-[#d97706]/30 bg-[#0e0a08] px-2.5 py-1 text-[11px] font-bold text-slate-300 shrink-0 whitespace-nowrap">
        Đang chờ {activeSeat?.displayName ?? "..."}
      </span>
    );
  };

  return (
    <main
      className={`relative flex-1 min-h-0 h-full w-full flex flex-col gap-1.5 ${
        isExpanded ? "p-0" : "p-1 sm:p-1.5 [@media(max-height:500px)]:p-1"
      }`}
    >
      {/* Full-Width Tabletop Canvas Container (Right Sidebar Removed) */}
      <div className="flex-1 min-h-0 relative w-full overflow-hidden rounded-2xl border-[2.6px] border-[#1a110b] bg-[#16100c] shadow-[4px_5px_0_#0c0806]">
        <DeadMansDrawCanvas
          mode={isLobby ? "lobby" : "match"}
          lobbySeats={snapshot?.seats ?? []}
          viewerSeatNo={snapshot?.viewerSeatNo ?? null}
          playerView={dmdView}
          soundEnabled={soundEnabled}
          busy={busy}
          isExpanded={isExpanded}
          onDispatchCommand={dispatchCommand}
        />

        {/* Centered Floating Lobby Overlay (Replaces Right Sidebar in Lobby) */}
        {(isLobby || !dmdView) && snapshot && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 sm:bottom-4 [@media(max-height:500px)]:bottom-1.5 z-20 flex flex-col items-center px-2.5 sm:px-4">
            <div className="pointer-events-auto w-full max-w-md [@media(max-height:500px)]:max-w-xl rounded-2xl border-[2.6px] border-[#1a110b] bg-[#16120f]/94 p-2.5 sm:p-3 [@media(max-height:500px)]:p-2 shadow-[4px_5px_0_#0c0806] backdrop-blur-sm space-y-2 [@media(max-height:500px)]:space-y-1.5">
              <div className="flex items-center justify-between gap-2 border-b border-[#d97706]/25 pb-1.5 [@media(max-height:500px)]:pb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <DmdSuitIcon suit="Chest" size={20} />
                  <span className="rounded-md border-[1.5px] border-[#1a110b] bg-[#f59e0b] px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#1a110b] shrink-0">
                    DEAD MAN&apos;S DRAW
                  </span>
                  <span className="hidden sm:inline text-[11px] font-bold text-[#fde68a] truncate">
                    2–4 Hải Tặc
                  </span>
                </div>
                <span className="rounded-lg border border-[#d97706]/45 bg-[#21190e] px-2 py-0.5 text-[11px] font-mono font-black text-[#fde047] shrink-0">
                  {snapshot.seats.length}/4 Ghế
                </span>
              </div>

              {/* 17 Power Stones Mode Selector */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#d97706]/30 bg-[#0e0a08]/90 px-2.5 py-1.5 [@media(max-height:500px)]:py-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <DmdTraitGem traitId="mystic" size={16} />
                  <span className="text-[11px] font-bold text-[#fde68a] truncate">
                    17 Đá Sức Mạnh:
                  </span>
                </div>
                {snapshot.isHost ? (
                  <div className="flex items-center gap-1 shrink-0">
                    {TRAITS_MODE_OPTIONS.map((opt) => {
                      const active = traitsMode === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "UPDATE_CONFIG",
                              config: { ...cfg, traitsMode: opt.value },
                            })
                          }
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold transition cursor-pointer ${
                            active
                              ? "border-[#1a110b] bg-[#f59e0b] text-[#1a110b]"
                              : "border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/60"
                          }`}
                        >
                          {opt.labelVi}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <span className="rounded-md border border-amber-500/40 bg-[#21190e] px-2 py-0.5 text-[10px] font-bold text-[#fde68a]">
                    {TRAITS_MODE_OPTIONS.find((o) => o.value === traitsMode)?.labelVi}
                  </span>
                )}
              </div>

              {/* Seat Roster Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 [@media(max-height:500px)]:grid-cols-2 gap-1.5 max-h-[112px] [@media(max-height:500px)]:max-h-[58px] overflow-y-auto pr-0.5">
                {snapshot.seats.map((seat) => {
                  const isRoomHost = seat.actorId === snapshot.room.hostActorId;
                  const isMe = seat.seatNo === snapshot.viewerSeatNo;
                  const canRemove = snapshot.isHost && !isRoomHost;
                  return (
                    <div
                      key={seat.seatNo}
                      className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 [@media(max-height:500px)]:py-0.5 ${
                        isMe
                          ? "border-[#f59e0b]/80 bg-[#f59e0b]/15"
                          : "border-slate-700/80 bg-[#0e0a08]/90"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#261c14] border border-[#d97706]/40 font-mono text-[10px] font-black text-[#fde047]">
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
                          className="shrink-0 rounded-md border border-rose-500/50 bg-rose-950/75 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-800/80 cursor-pointer"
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
                {snapshot.seats.length < 4 && (
                  <div className="flex items-center justify-center rounded-xl border border-dashed border-[#d97706]/35 bg-[#0e0a08]/55 px-2.5 py-1.5 [@media(max-height:500px)]:py-0.5 text-[11px] text-slate-400 italic">
                    Chỗ trống (2–4 người)
                  </div>
                )}
              </div>

              {!snapshot.configValidation.valid &&
                snapshot.configValidation.error && (
                  <p className="text-[11px] font-bold text-[#fdba74] text-center">
                    {snapshot.configValidation.error}
                  </p>
                )}

              {/* Lobby Action Buttons */}
              {snapshot.isHost ? (
                <div className="flex items-center gap-2">
                  <SakugaButton
                    type="button"
                    disabled={busy || snapshot.seats.length >= 4}
                    preset="click"
                    tone="pirate-ink"
                    sfxWord="kachi"
                    onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                    className="flex-1 px-3 py-2 [@media(max-height:500px)]:py-1 text-xs"
                  >
                    + Thêm Bot
                  </SakugaButton>
                  <SakugaButton
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    preset="impact"
                    tone="pirate-gold"
                    sfxWord="don"
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="flex-[1.35] px-4 py-2 [@media(max-height:500px)]:py-1 text-xs"
                  >
                    Bắt Đầu Ván Đấu
                  </SakugaButton>
                </div>
              ) : snapshot.viewerSeatNo === null ? (
                <SakugaButton
                  type="button"
                  disabled={busy || snapshot.seats.length >= 4}
                  preset="pop"
                  tone="pirate-gold"
                  sfxWord="pon"
                  onClick={() => void sendRoomAction({ type: "JOIN" })}
                  className="w-full px-4 py-2 [@media(max-height:500px)]:py-1 text-xs"
                >
                  Ngồi Vào Bàn
                </SakugaButton>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#d97706]/35 bg-[#0e0a08]/85 px-3 py-1.5">
                  <span className="text-xs font-semibold text-[#fde68a]">
                    Đang chờ Chủ phòng bắt đầu...
                  </span>
                  <SakugaButton
                    type="button"
                    disabled={busy}
                    preset="click"
                    tone="pirate-ink"
                    sfxWord="kachi"
                    onClick={() => void sendRoomAction({ type: "LEAVE" })}
                    className="px-2.5 py-1 text-[11px]"
                  >
                    Rời Bàn
                  </SakugaButton>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Opening 3-Stone Draft Overlay (TraitSelectStep) */}
        {!isLobby && dmdView?.step === "TraitSelectStep" && (
          <div className="pointer-events-none absolute inset-0 z-25 flex items-center justify-center p-2 sm:p-4 bg-[#070504]/65 backdrop-blur-[2px]">
            <div className="pointer-events-auto w-full max-w-2xl max-h-[95%] overflow-y-auto rounded-2xl border-[2.6px] border-[#1a110b] bg-[#16120f]/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-[5px_6px_0_#0c0806] space-y-2.5 [@media(max-height:500px)]:space-y-1.5">
              <div className="text-center space-y-0.5">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#1a110b] bg-[#f59e0b] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#1a110b]">
                  <DmdTraitGem traitId="mystic" size={14} />
                  <span>Chọn Viên Đá Sức Mạnh Riêng</span>
                </span>
                <p className="text-[11px] sm:text-xs font-semibold text-[#fde68a]">
                  Chọn 1 trong 3 viên đá để kích hoạt kỹ năng riêng xuyên suốt ván đấu
                </p>
              </div>

              {dmdView.myTraitChoices.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 [@media(max-height:500px)]:grid-cols-3 gap-2 [@media(max-height:500px)]:gap-1.5">
                  {dmdView.myTraitChoices.map((traitId) => {
                    const meta = DMD_TRAIT_META[traitId];
                    return (
                      <div
                        key={traitId}
                        className="flex flex-col justify-between gap-2 [@media(max-height:500px)]:gap-1 rounded-xl border-[2px] border-[#1a110b] bg-[#0e0a08]/95 p-2.5 [@media(max-height:500px)]:p-2 shadow-[2px_3px_0_#0c0806]"
                      >
                        <div className="space-y-1.5 [@media(max-height:500px)]:space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <DmdTraitGem traitId={traitId} size={30} />
                            {meta.suit ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                                <DmdSuitIcon suit={meta.suit} size={15} />
                                <span>{DMD_SUIT_META[meta.suit].shortVi}</span>
                              </span>
                            ) : (
                              <span className="rounded-md border border-rose-500/50 bg-rose-950/75 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                                Cháy bài
                              </span>
                            )}
                          </div>
                          <h3 className="text-xs sm:text-sm font-black text-[#fef08a] leading-tight">
                            {meta.nameVi}
                          </h3>
                          <p className="text-[11px] [@media(max-height:500px)]:text-[10px] text-slate-300 leading-snug">
                            {meta.abilityVi}
                          </p>
                        </div>

                        <SakugaButton
                          type="button"
                          disabled={busy}
                          preset="pop"
                          tone="pirate-gold"
                          sfxWord="kachi"
                          onClick={() =>
                            dispatchCommand({ type: "PICK_TRAIT", traitId })
                          }
                          className="w-full px-2.5 py-1.5 [@media(max-height:500px)]:py-1 text-[11px]"
                        >
                          Chọn Đá Này
                        </SakugaButton>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/40 bg-[#0e0a08] p-3 text-center space-y-2">
                  {mySeat?.trait && (
                    <p className="inline-flex items-center gap-2 text-xs font-extrabold text-[#fef08a]">
                      <DmdTraitGem traitId={mySeat.trait} size={22} />
                      <span>Bạn đã chọn: {DMD_TRAIT_META[mySeat.trait].nameVi}</span>
                    </p>
                  )}
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {dmdView.seats.map((s) => (
                      <span
                        key={s.seatNo}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                          s.traitPicked
                            ? "border-emerald-500/50 bg-emerald-950/60 text-emerald-200"
                            : "border-slate-700 bg-slate-900 text-slate-300"
                        }`}
                      >
                        {s.displayName}: {s.traitPicked ? "Đã chọn" : "Đang chọn"}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigator Full-Discard Scrollable Picker (when Navigator sees > 3 choices) */}
        {!isLobby &&
          isMyTurn &&
          dmdView?.step === "MapPickStep" &&
          dmdView.mapChoices.length > 3 && (
            <div className="pointer-events-none absolute inset-0 z-25 flex items-center justify-center p-2 sm:p-4 bg-[#070504]/70">
              <div className="pointer-events-auto w-full max-w-xl max-h-[90%] overflow-y-auto rounded-2xl border-[2.6px] border-[#1a110b] bg-[#16120f]/96 p-3 sm:p-4 shadow-[5px_6px_0_#0c0806] space-y-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#d97706]/30 pb-1.5">
                  <div className="flex items-center gap-2">
                    <DmdTraitGem traitId="navigator" size={22} />
                    <DmdSuitIcon suit="Map" size={18} />
                    <span className="text-xs font-black text-[#fde047]">
                      Hoa Tiêu Huyền Thoại — Chọn 1 lá từ toàn bộ Mộ bài ({dmdView.mapChoices.length})
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 [@media(max-height:500px)]:grid-cols-4 gap-1.5">
                  {dmdView.mapChoices.map((card) => {
                    const bust = suitsInPlay.has(card.suit);
                    return (
                      <SakugaButton
                        key={card.id}
                        type="button"
                        disabled={busy}
                        preset="pop"
                        tone={bust ? "pirate-crimson" : "pirate-emerald"}
                        sfxWord="zuza"
                        onClick={() =>
                          dispatchCommand({ type: "MAP_PICK", cardId: card.id })
                        }
                        className="flex flex-col items-start gap-1 !rounded-xl !border-[2px] p-2 text-left"
                      >
                        <div className="flex items-center gap-1.5 w-full">
                          <DmdSuitIcon suit={card.suit} size={18} />
                          <span className="text-[11px] font-black truncate">
                            {DMD_SUIT_META[card.suit].shortVi} {card.value}
                          </span>
                        </div>
                        <span className="text-[9.5px] font-bold opacity-90">
                          {bust ? "Cháy bài" : "Đánh ngay"}
                        </span>
                      </SakugaButton>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        {/* Side-by-Side Tiên Tri / Đá Huyền Bí Peek Card Tray (never overlapped by Play Area) */}
        {!isLobby &&
          dmdView &&
          peekCards.length > 0 &&
          !oracleTrayDismissed &&
          dmdView.step === "DrawOrBankStep" && (
            <div className="pointer-events-none absolute right-2 sm:right-3 max-sm:left-1/2 max-sm:-translate-x-1/2 max-sm:right-auto bottom-2 z-20 flex justify-center">
              <div className="pointer-events-auto max-w-[94vw] rounded-2xl border-[2.4px] border-[#c084fc] bg-[#160e22]/96 p-2 sm:p-2.5 [@media(max-height:500px)]:p-1.5 shadow-[4px_5px_0_#0c0806] backdrop-blur-sm space-y-1.5 [@media(max-height:500px)]:space-y-1">
                <div className="flex items-center justify-between gap-3 border-b border-purple-400/30 pb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <DmdSuitIcon suit="Oracle" size={16} />
                    {mySeat?.trait === "mystic" && (
                      <DmdTraitGem traitId="mystic" size={15} />
                    )}
                    <span className="text-[11px] font-black text-purple-200 truncate">
                      {peekCards.length > 1
                        ? `Tiên Tri soi ${peekCards.length} lá kế tiếp`
                        : "Tiên Tri soi lá kế tiếp"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOracleTrayDismissed(true)}
                    className="rounded-md border border-purple-500/40 bg-purple-950/70 px-1.5 py-0.5 text-[10px] font-bold text-purple-200 hover:text-white cursor-pointer shrink-0"
                  >
                    Ẩn
                  </button>
                </div>

                <div className="flex items-start justify-center gap-1.5 sm:gap-2">
                  {peekCards.map((pc, idx) => {
                    const autoBanked =
                      (mySeat?.trait === "casanova" && pc.suit === "Mermaid") ||
                      (mySeat?.trait === "fisherman" && pc.suit === "Kraken");
                    const bustNow = !autoBanked && suitsInPlay.has(pc.suit);
                    const priorDupIdx = !autoBanked
                      ? peekCards.findIndex((other, j) => {
                          if (j >= idx) return false;
                          const otherAuto =
                            (mySeat?.trait === "casanova" && other.suit === "Mermaid") ||
                            (mySeat?.trait === "fisherman" && other.suit === "Kraken");
                          return !otherAuto && other.suit === pc.suit;
                        })
                      : -1;

                    const statusLabel = autoBanked
                      ? "Cất kho"
                      : bustNow
                        ? "Cháy bài!"
                        : priorDupIdx >= 0
                          ? `Trùng #${priorDupIdx + 1}`
                          : "An toàn";

                    const statusClass = autoBanked
                      ? "bg-cyan-950/90 text-cyan-200 border-cyan-400/60"
                      : bustNow
                        ? "bg-rose-950/90 text-rose-200 border-rose-400/70"
                        : priorDupIdx >= 0
                          ? "bg-amber-950/90 text-amber-200 border-amber-400/70"
                          : "bg-emerald-950/90 text-emerald-200 border-emerald-400/60";

                    return (
                      <React.Fragment key={pc.id}>
                        <div className="flex flex-col items-center gap-1 min-w-[54px] sm:min-w-[68px]">
                          <span className="text-[9.5px] font-mono font-black text-purple-300 leading-none">
                            {idx === 0 ? "#1 Kế" : `#${idx + 1}`}
                          </span>
                          <DmdMiniCard
                            card={pc}
                            className="w-[50px] sm:w-[64px] [@media(max-height:500px)]:w-[44px]"
                          />
                          <span className="text-[10px] font-extrabold text-slate-100 leading-none whitespace-nowrap">
                            {DMD_SUIT_META[pc.suit].shortVi} {pc.value}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold leading-none whitespace-nowrap ${statusClass}`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        {idx < peekCards.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="self-center text-xs font-black text-purple-400/80 pb-5"
                          >
                            &gt;
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        {/* Centered End-of-Match Victory Overlay */}
        {!isLobby && dmdView?.step === "Finished" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 sm:bottom-5 [@media(max-height:500px)]:bottom-2 z-20 flex justify-center px-3">
            <div className="pointer-events-auto w-full max-w-md max-h-[82dvh] overflow-y-auto rounded-2xl border-[2.6px] border-[#1a110b] bg-[#16120f]/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-[4px_5px_0_#0c0806] text-center space-y-2.5 [@media(max-height:500px)]:space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#1a110b] bg-[#f59e0b] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#1a110b]">
                <DmdSuitIcon suit="Chest" size={16} />
                <span>Tổng Kết Kho Báu</span>
              </div>
              <p className="text-xs sm:text-sm font-black text-[#fef08a] leading-snug">
                {dmdView.winReasonVi}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-left text-xs">
                {[...dmdView.seats]
                  .sort((a, b) => b.score - a.score)
                  .map((s, idx) => {
                    const isWin = dmdView.winnerSeatNos.includes(s.seatNo);
                    return (
                      <div
                        key={s.seatNo}
                        className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 ${
                          isWin
                            ? "border-[#f59e0b] bg-[#f59e0b]/20 text-[#fde68a]"
                            : "border-slate-800 bg-[#0e0a08]/90 text-slate-300"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 font-bold truncate min-w-0">
                          {s.trait && <DmdTraitGem traitId={s.trait} size={15} />}
                          <span className="truncate">
                            #{idx + 1} {s.displayName}
                          </span>
                        </span>
                        <span className="font-mono font-black shrink-0 text-[#fde047]">
                          {s.score}đ ({s.totalBankedCards} lá)
                        </span>
                      </div>
                    );
                  })}
              </div>
              {snapshot?.isHost && (
                <SakugaButton
                  type="button"
                  disabled={busy}
                  preset="impact"
                  tone="pirate-gold"
                  sfxWord="don"
                  onClick={() => void sendRoomAction({ type: "REMATCH" })}
                  className="w-full px-4 py-2 text-xs"
                >
                  Chơi Ván Mới (Về Sảnh)
                </SakugaButton>
              )}
            </div>
          </div>
        )}

        {/* Popover Reference: 10 Suits OR Active Player Stones */}
        {!isLobby && (suitsRefOpen || stonesRefOpen) && dmdView && (
          <div
            ref={popoverRef}
            className="absolute right-2 bottom-2 z-30 w-[min(92vw,390px)] max-h-[68dvh] overflow-y-auto rounded-2xl border-[2.4px] border-[#1a110b] bg-[#16120f]/96 p-3 shadow-[4px_5px_0_#0c0806] space-y-2"
          >
            {stonesRefOpen ? (
              <>
                <div className="flex items-center justify-between border-b border-[#d97706]/30 pb-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#fde047]">
                    Đá Sức Mạnh Trên Bàn Chơi
                  </span>
                  <button
                    type="button"
                    onClick={() => setStonesRefOpen(false)}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
                <div className="space-y-1.5">
                  {dmdView.seats.map((s) => {
                    const meta = s.trait ? DMD_TRAIT_META[s.trait] : null;
                    return (
                      <div
                        key={s.seatNo}
                        className="rounded-xl border border-slate-800 bg-[#0e0a08]/90 p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-amber-200">
                            {s.displayName}
                            {s.seatNo === dmdView.viewerSeatNo ? " (Bạn)" : ""}
                          </span>
                          {meta && meta.suit && (
                            <DmdSuitIcon suit={meta.suit} size={16} />
                          )}
                        </div>
                        {meta ? (
                          <div className="flex items-start gap-2">
                            <DmdTraitGem traitId={meta.id} size={22} />
                            <div className="min-w-0">
                              <p className="text-[11px] font-black text-slate-100">
                                {meta.nameVi}
                              </p>
                              <p className="text-[10.5px] text-slate-400 leading-snug">
                                {meta.abilityVi}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[10.5px] text-slate-500">
                            {dmdView.traitsMode === "off"
                              ? "Chế độ cơ bản (Không dùng Đá Sức Mạnh)"
                              : "Chưa chọn Đá Sức Mạnh"}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-[#d97706]/30 pb-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#fde047]">
                    10 Nhóm Kho Báu &amp; Kỹ Năng
                  </span>
                  <button
                    type="button"
                    onClick={() => setSuitsRefOpen(false)}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {DMD_SUITS.map((suit) => {
                    const m = DMD_SUIT_META[suit];
                    return (
                      <div
                        key={suit}
                        className="rounded-xl border border-slate-800 bg-[#0e0a08]/90 p-2 space-y-1"
                      >
                        <div className="flex items-center gap-1.5">
                          <DmdSuitIcon suit={suit} size={22} />
                          <span className="text-xs font-extrabold text-slate-100 truncate">
                            {m.nameVi}
                          </span>
                          <span className="ml-auto text-[10px] font-mono text-amber-300 shrink-0">
                            {m.minVal}–{m.maxVal}
                          </span>
                        </div>
                        <p className="text-[10.5px] leading-snug text-slate-400">
                          {m.abilityVi}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Auto-Dismissing Concise Turn Event Recap (Anchor saves, Cannon/Sword steals) */}
      {!isLobby && logRecapVisible && visibleLogs.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="shrink-0 w-full rounded-xl border-[2px] border-[#1a110b] bg-[#161c28]/95 px-2.5 py-1 shadow-[3px_3px_0_#0c0806] flex items-center justify-between gap-2 text-[10.5px] sm:text-[11px]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 min-w-0">
            {visibleLogs.map((line, idx) => (
              <span
                key={`${idx}-${line}`}
                className={`truncate font-bold ${
                  line.includes("Mỏ Neo")
                    ? "text-sky-200"
                    : idx === visibleLogs.length - 1
                      ? "text-[#fde68a]"
                      : "text-slate-300"
                }`}
              >
                {idx > 0 && (
                  <span className="hidden sm:inline text-slate-500 mr-2">|</span>
                )}
                {line}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setLogRecapVisible(false)}
            className="shrink-0 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            Ẩn
          </button>
        </div>
      )}

      {/* Slim Bottom Match Control Bar (Replaces Right Sidebar in Active Match) */}
      {!isLobby && dmdView && (
        <section
          aria-label="Bảng điều khiển lượt chơi Dead Man's Draw"
          className="shrink-0 w-full rounded-2xl border-[2.4px] border-[#1a110b] bg-[#16120f]/95 px-2.5 py-2 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1.5 shadow-[4px_4px_0_#0c0806] flex flex-col sm:flex-row [@media(max-height:500px)]:flex-row sm:items-center [@media(max-height:500px)]:items-center justify-between gap-2"
        >
          {/* Left Status & Card/Stone Badges Cluster */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="rounded-lg border border-[#d97706]/45 bg-[#261c14] px-2 py-1 text-[10.5px] font-mono font-bold text-[#fde68a] shrink-0">
              Lượt {dmdView.turnNumber} | Rút {dmdView.drawPileCount} | Mộ{" "}
              {dmdView.discardPileCount}
            </span>

            <span
              className={`rounded-lg px-2 py-1 text-[11px] font-extrabold shrink-0 ${
                dmdView.step === "Finished"
                  ? "bg-amber-500/20 text-amber-200 border border-amber-500/50"
                  : isMyTurn
                    ? "bg-[#f59e0b] text-[#1a110b] border border-[#1a110b]"
                    : "bg-[#0e0a08] text-slate-300 border border-slate-700"
              }`}
            >
              {dmdView.step === "Finished"
                ? "Kết thúc ván"
                : dmdView.step === "TraitSelectStep"
                  ? "Chọn Đá Sức Mạnh"
                  : isMyTurn
                    ? "Lượt của bạn"
                    : `Lượt ${activeSeat?.displayName ?? "..."}`}
            </span>

            {/* Equipped Power Stone / Table Stones Toggle */}
            {dmdView.traitsMode !== "off" && (
              <button
                type="button"
                onClick={() => {
                  setSuitsRefOpen(false);
                  setStonesRefOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d97706]/55 bg-[#21190e] hover:bg-[#2d2214] px-2 py-1 text-[10.5px] font-bold text-[#fef08a] transition cursor-pointer shrink-0"
                title="Xem Đá Sức Mạnh của các người chơi trên bàn"
              >
                {mySeat?.trait ? (
                  <>
                    <DmdTraitGem traitId={mySeat.trait} size={15} />
                    <span>{DMD_TRAIT_META[mySeat.trait].shortVi}</span>
                  </>
                ) : (
                  <>
                    <DmdTraitGem traitId="mystic" size={15} />
                    <span>Đá Bàn Chơi</span>
                  </>
                )}
              </button>
            )}

            {/* Live Bust Risk Meter */}
            {dmdView.step !== "Finished" && dmdView.step !== "TraitSelectStep" && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0e0a08] px-2 py-1 shrink-0">
                <span className="text-[10.5px] font-bold text-slate-300">
                  {suitsInPlay.size}/10
                </span>
                <div className="w-12 h-1.5 rounded-full bg-[#261c14] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      risk.tone === "danger"
                        ? "bg-rose-500"
                        : risk.tone === "warn"
                          ? "bg-amber-400"
                          : "bg-emerald-400"
                    }`}
                    style={{ width: `${Math.max(6, risk.pct)}%` }}
                  />
                </div>
                <span
                  className={`text-[10.5px] font-extrabold ${
                    risk.tone === "danger"
                      ? "text-rose-300"
                      : risk.tone === "warn"
                        ? "text-amber-300"
                        : "text-emerald-300"
                  }`}
                >
                  {risk.shortVi}
                </span>
              </div>
            )}

            {/* Contextual Card-Art & Trait Status Chips */}
            {dmdView.forcedDrawsRemaining > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-rose-500/60 bg-rose-950/85 px-2 py-0.5 text-[10.5px] font-bold text-rose-200 shrink-0">
                <DmdSuitIcon suit="Kraken" size={16} />
                <span>Rút +{dmdView.forcedDrawsRemaining}</span>
              </span>
            )}
            {dmdView.hasKeyAndChestInPlay && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/60 bg-amber-950/85 px-2 py-0.5 text-[10.5px] font-bold text-amber-200 shrink-0">
                <DmdSuitIcon suit="Key" size={15} />
                <DmdSuitIcon suit="Chest" size={15} />
                <span>
                  {activeSeat?.trait === "plunderer"
                    ? "Cướp từ kho đối thủ"
                    : `+${Math.min(
                        dmdView.playArea.length *
                          (activeSeat?.trait === "treasure_hunter" ? 2 : 1),
                        dmdView.discardPileCount
                      )} Mộ`}
                </span>
              </span>
            )}
            {dmdView.protectedPlayIndices.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/50 bg-sky-950/80 px-2 py-0.5 text-[10.5px] font-bold text-sky-200 shrink-0">
                <DmdSuitIcon suit="Anchor" size={16} />
                <span>Bảo vệ {dmdView.protectedPlayIndices.length}</span>
              </span>
            )}
            {peekCards.length > 0 && (
              <button
                type="button"
                onClick={() => setOracleTrayDismissed((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-purple-400/70 bg-purple-950/85 hover:bg-purple-900/90 px-2 py-0.5 text-[10.5px] font-bold text-purple-100 transition cursor-pointer shrink-0"
                title="Bật/Ẩn khay xem bài Tiên Tri"
              >
                <DmdSuitIcon suit="Oracle" size={15} />
                {peekCards.map((pc, idx) => (
                  <span key={pc.id} className="inline-flex items-center gap-1">
                    {idx > 0 && <span className="opacity-50">&gt;</span>}
                    <DmdSuitIcon suit={pc.suit} size={14} />
                    <span>
                      {DMD_SUIT_META[pc.suit].shortVi} {pc.value}
                    </span>
                  </span>
                ))}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setStonesRefOpen(false);
                setSuitsRefOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d97706]/45 bg-[#21190e] hover:bg-[#2d2214] px-2 py-1 text-[10.5px] font-bold text-[#fde68a] transition cursor-pointer shrink-0"
              title="Tra cứu kỹ năng 10 nhóm kho báu"
            >
              <DmdSuitIcon suit="Map" size={15} />
              <span>10 Nhóm</span>
            </button>
          </div>

          {/* Right Action Controls Cluster */}
          {renderBottomActions()}
        </section>
      )}
    </main>
  );
}

export function DeadMansDrawConfigContent({
  snapshot,
  isLobby,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config as DmdConfig | undefined) ?? {
    timers: { turnSeconds: 45 },
    traitsMode: "draft" as DmdTraitsMode,
  };
  const traitsMode: DmdTraitsMode = cfg.traitsMode ?? "draft";

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-amber-500/30 bg-slate-950/60 p-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-amber-300">Thời Gian Mỗi Lượt Chơi</p>
          <p className="text-[11px] text-slate-400">
            Hết giờ hệ thống tự động dừng thu bài hoặc rút bài (15–180 giây)
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isLobby && snapshot?.isHost && (
            <button
              type="button"
              onClick={() =>
                sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...snapshot.room.config,
                    timers: {
                      turnSeconds: Math.max(
                        15,
                        (snapshot.room.config?.timers?.turnSeconds ?? 45) - 15
                      ),
                    },
                  },
                })
              }
              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 font-bold text-white cursor-pointer"
            >
              -
            </button>
          )}
          <span className="font-mono font-bold text-amber-300 w-10 text-center">
            {snapshot?.room.config?.timers?.turnSeconds ?? 45}s
          </span>
          {isLobby && snapshot?.isHost && (
            <button
              type="button"
              onClick={() =>
                sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...snapshot.room.config,
                    timers: {
                      turnSeconds: Math.min(
                        180,
                        (snapshot.room.config?.timers?.turnSeconds ?? 45) + 15
                      ),
                    },
                  },
                })
              }
              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 font-bold text-white cursor-pointer"
            >
              +
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-amber-500/30 bg-slate-950/60 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <DmdTraitGem traitId="mystic" size={18} />
            <p className="font-bold text-amber-300">
              Bộ 17 Lá Đá Sức Mạnh Riêng (Trait Cards)
            </p>
          </div>
        </div>
        <p className="text-[11px] text-slate-400">
          Mỗi người chơi sở hữu 1 viên đá kỹ năng bất đối xứng biến đổi luật gốc của nhóm bài.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {TRAITS_MODE_OPTIONS.map((opt) => {
            const active = traitsMode === opt.value;
            return isLobby && snapshot?.isHost ? (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  void sendRoomAction({
                    type: "UPDATE_CONFIG",
                    config: { ...cfg, traitsMode: opt.value },
                  })
                }
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  active
                    ? "border-amber-300 bg-amber-400 text-slate-950"
                    : "border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/60"
                }`}
              >
                {opt.labelVi}
              </button>
            ) : (
              active && (
                <span
                  key={opt.value}
                  className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-200"
                >
                  Đang bật: {opt.labelVi}
                </span>
              )
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 text-slate-300">
        <p className="font-bold text-amber-300">
          Thiết lập chuẩn Dead Man&apos;s Draw (2–4 Hải Tặc)
        </p>
        <p>
          - <strong>60 Lá Kho Báu (10 nhóm x 6 lá)</strong>: 50 lá trộn vào Bộ
          bài rút, 10 lá nhỏ nhất (9 lá số 2 và 1 Tiên Cá số 4) đặt sẵn vào Mộ
          bài.
        </p>
        <p>
          - <strong>Tính điểm cuối trận</strong>: Chỉ tính{" "}
          <strong>lá có giá trị cao nhất</strong> trong mỗi nhóm kho báu bạn giữ
          được (cộng thêm +5 điểm nếu giữ Đá Vảy Vàng và có Tiên Cá).
        </p>
      </div>
    </div>
  );
}

export function DeadMansDrawRulesContent() {
  return (
    <div className="space-y-3 text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2">
        <p className="font-bold text-amber-300 text-xs">
          1. Luật Cốt Lõi: Cược May Rủi &amp; Cháy Bài (Bust)
        </p>
        <p>
          - Bộ bài gồm <strong>60 lá thuộc 10 nhóm kho báu</strong> (9 nhóm giá
          trị 2–7, riêng <strong>Tiên Cá</strong> giá trị 4–9). 10 lá thấp nhất
          khởi đầu nằm sẵn trong <strong>Mộ bài (Discard Pile)</strong>, 50 lá
          còn lại nằm trong <strong>Bộ bài rút</strong>.
        </p>
        <p>
          - Trong lượt của mình, bạn lần lượt <strong>Rút bài</strong> lên Khu
          Vực Lật Bài (hoặc dùng phím tắt <code>Space</code> / <code>D</code>).
          Nếu lá mới rút <strong>KHÁC nhóm</strong> với các lá đang có, kỹ năng
          của nó lập tức kích hoạt! Bạn có thể tiếp tục rút hoặc bấm{" "}
          <strong>Thu Kho</strong> (<code>B</code>) để cất toàn bộ vào kho an
          toàn.
        </p>
        <p>
          - Nếu rút (hoặc cướp/kéo/đào) phải lá <strong>TRÙNG nhóm</strong> đã
          có trên bàn, bạn bị{" "}
          <strong className="text-rose-300">CHÁY BÀI (Bust)</strong>: mất toàn
          bộ bài trên bàn xuống Mộ bài và mất lượt (trừ các lá rút trước{" "}
          <strong>Mỏ Neo</strong> hoặc được Đá Sức Mạnh bảo vệ).
        </p>
        <p>
          - Khi Bộ bài rút cạn sạch, ván đấu kết thúc. Mỗi người cộng{" "}
          <strong>duy nhất lá cao nhất trong từng nhóm</strong> tại Kho Báu — ai
          tổng điểm cao nhất thắng!
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2">
        <p className="font-bold text-sky-300 text-xs">
          2. Chi Tiết Kỹ Năng 10 Nhóm Kho Báu
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DMD_SUITS.map((suit) => {
            const m = DMD_SUIT_META[suit];
            return (
              <div
                key={suit}
                className="rounded-lg border border-slate-800 bg-slate-900/80 p-2 space-y-1"
              >
                <p className="font-bold text-slate-100 flex items-center gap-2">
                  <DmdSuitIcon suit={suit} size={24} />
                  <span>{m.nameVi}</span>
                  <span className="text-[10px] text-amber-300 font-mono">
                    ({m.minVal}–{m.maxVal})
                  </span>
                </p>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {m.abilityVi}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2">
        <p className="font-bold text-amber-300 text-xs">
          3. 17 Viên Đá Sức Mạnh Riêng (Trait Cards)
        </p>
        <p className="text-[11px] text-slate-400">
          Đầu trận mỗi người chọn 1 trong 3 viên đá ngẫu nhiên (hoặc nhận ngẫu nhiên / tắt trong Cấu hình) để sở hữu năng lực đặc biệt suốt ván đấu:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DMD_TRAIT_IDS.map((traitId) => {
            const meta = DMD_TRAIT_META[traitId];
            return (
              <div
                key={traitId}
                className="rounded-lg border border-slate-800 bg-slate-900/80 p-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-bold text-slate-100">
                    <DmdTraitGem traitId={traitId} size={22} />
                    <span>{meta.nameVi}</span>
                  </span>
                  {meta.suit ? (
                    <DmdSuitIcon suit={meta.suit} size={18} />
                  ) : (
                    <span className="text-[10px] font-bold text-rose-300">
                      Cháy bài
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {meta.abilityVi}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
