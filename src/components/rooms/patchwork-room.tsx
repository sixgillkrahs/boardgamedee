"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  PatchworkCanvas,
  type PatchworkSelectionState,
} from "@/components/patchwork-canvas";
import {
  PATCHWORK_THEME_META,
  type PatchworkPlayerView,
  type PatchworkThemeId,
} from "@/cartridges/patchwork";
import { PATCHWORK_TIMEBOARD_URLS } from "@/canvas/patchwork-art";
import { findSuggestedLeatherCell } from "@/canvas/patchwork-layout";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const PATCHWORK_THEME_IDS: readonly PatchworkThemeId[] = [
  "classic",
  "americana",
  "halloween",
];

function resolvePatchworkTheme(raw: unknown): PatchworkThemeId {
  if (raw === "americana" || raw === "halloween") return raw;
  return "classic";
}

export function PatchworkRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  livePreview,
  sendRoomAction,
  sendLivePreview,
}: GameRoomModuleProps) {
  const pwView: PatchworkPlayerView | null =
    snapshot?.playerView ? (snapshot.playerView as PatchworkPlayerView) : null;

  const roomConfig = (snapshot?.room.config ?? {}) as {
    theme?: PatchworkThemeId;
    timers?: { turnSeconds?: number; leatherSeconds?: number };
  };
  const activeTheme: PatchworkThemeId = resolvePatchworkTheme(
    pwView?.config?.theme ?? roomConfig.theme
  );
  const themeMeta = PATCHWORK_THEME_META[activeTheme];

  const [selection, setSelection] = useState<PatchworkSelectionState | null>(
    null
  );
  const [showRulesModal, setShowRulesModal] = useState(false);

  const previewSyncRef = useRef<{
    timer: number | null;
    lastSentMs: number;
    lastKey: string;
    hasSentActive: boolean;
  }>({
    timer: null,
    lastSentMs: 0,
    lastKey: "",
    hasSentActive: false,
  });

  const mySeatNo = snapshot?.viewerSeatNo ?? null;

  useEffect(() => {
    if (
      !isLobby &&
      pwView &&
      pwView.step === "PlaceLeatherStep" &&
      mySeatNo !== null &&
      pwView.activeSeatNo === mySeatNo
    ) {
      const mySeat = pwView.seats.find((s) => s.seatNo === mySeatNo);
      const spot = mySeat ? findSuggestedLeatherCell(mySeat.grid) : null;
      setSelection({
        kind: "leather",
        ringOffset: 0,
        rotation: 0,
        flipped: false,
        anchorRow: spot?.row ?? null,
        anchorCol: spot?.col ?? null,
      });
    } else {
      setSelection(null);
    }
  }, [
    isLobby,
    pwView?.turnNumber,
    pwView?.step,
    pwView?.activeSeatNo,
    pwView?.pendingLeatherCount,
    mySeatNo,
  ]);

  const isMyPlacementTurn = Boolean(
    !isLobby &&
      pwView &&
      (pwView.step === "ChooseActionStep" ||
        pwView.step === "PlaceLeatherStep") &&
      mySeatNo !== null &&
      pwView.activeSeatNo === mySeatNo
  );

  // Throttled zero-DB live preview broadcast so opponent sees our patch/leather trials in real time!
  useEffect(() => {
    if (!sendLivePreview || mySeatNo === null) return;
    const sync = previewSyncRef.current;

    if (sync.timer !== null) {
      window.clearTimeout(sync.timer);
      sync.timer = null;
    }

    if (!isMyPlacementTurn || !selection || !pwView) {
      if (sync.hasSentActive) {
        sync.hasSentActive = false;
        sync.lastKey = "";
        sendLivePreview({
          cartridgeId: "patchwork",
          actorSeatNo: mySeatNo,
          preview: null,
        });
      }
      return;
    }

    const kind = selection.kind ?? "patch";
    const payload = {
      turnNumber: pwView.turnNumber,
      step: pwView.step,
      kind,
      ringOffset: selection.ringOffset,
      rotation: selection.rotation,
      flipped: selection.flipped,
      anchorRow: selection.anchorRow,
      anchorCol: selection.anchorCol,
    };
    const structuralKey = `${pwView.turnNumber}:${pwView.step}:${kind}:${selection.ringOffset}:${selection.rotation}:${selection.flipped ? 1 : 0}`;
    const isStructuralChange = sync.lastKey !== structuralKey;
    const now = Date.now();
    const elapsed = now - sync.lastSentMs;

    const emitNow = () => {
      sync.lastSentMs = Date.now();
      sync.lastKey = structuralKey;
      sync.hasSentActive = true;
      sendLivePreview({
        cartridgeId: "patchwork",
        actorSeatNo: mySeatNo,
        preview: payload,
      });
    };

    if (isStructuralChange || elapsed >= 70) {
      emitNow();
    } else {
      sync.timer = window.setTimeout(() => {
        sync.timer = null;
        emitNow();
      }, 70 - elapsed);
    }

    return () => {
      if (sync.timer !== null) {
        window.clearTimeout(sync.timer);
        sync.timer = null;
      }
    };
  }, [
    isMyPlacementTurn,
    selection,
    pwView?.turnNumber,
    pwView?.step,
    mySeatNo,
    sendLivePreview,
    pwView,
  ]);

  // Clear live preview cleanly on unmount
  useEffect(() => {
    return () => {
      const sync = previewSyncRef.current;
      if (sync.timer !== null) {
        window.clearTimeout(sync.timer);
        sync.timer = null;
      }
    };
  }, []);

  let opponentPreview: PatchworkSelectionState | null = null;
  if (
    !isLobby &&
    pwView &&
    (pwView.step === "ChooseActionStep" ||
      pwView.step === "PlaceLeatherStep") &&
    livePreview &&
    livePreview.cartridgeId === "patchwork" &&
    livePreview.preview !== null &&
    livePreview.actorSeatNo !== mySeatNo &&
    livePreview.actorSeatNo === pwView.activeSeatNo &&
    Number(livePreview.preview.turnNumber) === pwView.turnNumber &&
    (livePreview.preview.step === undefined ||
      livePreview.preview.step === pwView.step)
  ) {
    const raw = livePreview.preview;
    const anchorRow =
      typeof raw.anchorRow === "number" && Number.isFinite(raw.anchorRow)
        ? raw.anchorRow
        : null;
    const anchorCol =
      typeof raw.anchorCol === "number" && Number.isFinite(raw.anchorCol)
        ? raw.anchorCol
        : null;

    if (pwView.step === "PlaceLeatherStep" && raw.kind === "leather") {
      opponentPreview = {
        kind: "leather",
        ringOffset: 0,
        rotation: 0,
        flipped: false,
        anchorRow,
        anchorCol,
      };
    } else if (pwView.step === "ChooseActionStep" && raw.kind !== "leather") {
      const off = Number(raw.ringOffset);
      const rot = Number(raw.rotation);
      if (
        (off === 0 || off === 1 || off === 2) &&
        (rot === 0 || rot === 1 || rot === 2 || rot === 3)
      ) {
        opponentPreview = {
          kind: "patch",
          ringOffset: off,
          rotation: rot,
          flipped: Boolean(raw.flipped),
          anchorRow,
          anchorCol,
        };
      }
    }
  }

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-1 sm:p-1.5"
      }`}
    >
      <div className="relative flex-1 min-h-0 w-full">
        <div className="absolute inset-0">
          <PatchworkCanvas
            mode={isLobby ? "lobby" : "match"}
            lobbySeats={snapshot?.seats ?? []}
            viewerSeatNo={snapshot?.viewerSeatNo ?? null}
            playerView={pwView}
            theme={activeTheme}
            soundEnabled={soundEnabled}
            selection={selection}
            opponentPreview={opponentPreview}
            onChangeSelection={setSelection}
            onDispatchCommand={(cmd) =>
              void sendRoomAction({ type: "MATCH_COMMAND", command: cmd })
            }
          />
        </div>

        {/* Compact Quick Rules Button during active match */}
        {!isLobby && pwView && (
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="absolute right-2 top-2 [@media(max-height:500px)]:right-1.5 [@media(max-height:500px)]:top-1.5 z-20 inline-flex items-center gap-1 rounded-full border border-amber-400/65 bg-slate-950/88 hover:bg-amber-500/20 px-2.5 py-1 [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-0.5 text-[10.5px] sm:text-xs font-extrabold text-amber-200 shadow-lg backdrop-blur-sm transition cursor-pointer"
            title="Luật chơi & Phím tắt Patchwork"
          >
            <span>?</span>
            <span className="[@media(max-height:500px)]:hidden">Luật</span>
          </button>
        )}

        {/* Floating Lobby Overlay (Full-screen responsive tabletop — Desktop, Portrait & Landscape Phone) */}
        {isLobby && snapshot && (
          <div className="absolute inset-x-0 bottom-2 sm:bottom-5 [@media(max-height:500px)]:bottom-1 z-20 flex flex-col items-center pointer-events-none px-2 sm:px-3">
            <div className="pointer-events-auto w-full max-w-md [@media(max-height:500px)]:max-w-lg max-h-[calc(100dvh-70px)] [@media(max-height:500px)]:max-h-[90dvh] overflow-y-auto flex flex-col gap-2 sm:gap-2.5 [@media(max-height:500px)]:gap-1.5">
              {/* 3-Theme Time Board Selector */}
              <div className="rounded-2xl border border-amber-400/45 bg-slate-950/88 backdrop-blur-md p-2.5 sm:p-3 [@media(max-height:500px)]:p-2 shadow-2xl space-y-1.5 sm:space-y-2 [@media(max-height:500px)]:space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] sm:text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    Bàn Thời Gian
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-300 truncate">
                    {themeMeta.nameVi} • {themeMeta.subtitleVi}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {PATCHWORK_THEME_IDS.map((tid) => {
                    const meta = PATCHWORK_THEME_META[tid];
                    const selected = activeTheme === tid;
                    const canSwitch = Boolean(snapshot.isHost && !busy);
                    return (
                      <button
                        key={tid}
                        type="button"
                        disabled={!canSwitch}
                        onClick={() =>
                          void sendRoomAction({
                            type: "UPDATE_CONFIG",
                            config: {
                              ...roomConfig,
                              theme: tid,
                            },
                          })
                        }
                        className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2 rounded-xl border px-1.5 sm:px-2 py-1.5 text-center sm:text-left transition cursor-pointer disabled:cursor-default ${
                          selected
                            ? "border-amber-400 bg-amber-500/20 text-amber-200 shadow-sm"
                            : "border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-slate-500 disabled:opacity-65"
                        }`}
                      >
                        <img
                          src={PATCHWORK_TIMEBOARD_URLS[tid]}
                          alt={meta.nameVi}
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-md object-cover border border-white/15 shrink-0"
                        />
                        <span className="text-[10.5px] sm:text-[11px] font-extrabold leading-tight">
                          {meta.nameVi}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Player Roster Card */}
              <div className="rounded-2xl border border-amber-400/45 bg-slate-950/86 backdrop-blur-md p-3 shadow-2xl space-y-2">
                <div className="flex items-center justify-between border-b border-slate-700/50 pb-1.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Danh Sách Người Chơi
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold font-mono border ${
                      snapshot.seats.length >= 2
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                        : "border-amber-400/50 bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {snapshot.seats.length}/2
                  </span>
                </div>

                <div className="space-y-1.5">
                  {[0, 1].map((slotIdx) => {
                    const seat = snapshot.seats[slotIdx];
                    if (!seat) {
                      return (
                        <div
                          key={`empty-${slotIdx}`}
                          className="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-700/70 bg-slate-900/50 px-3 py-2 text-xs text-slate-400"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] font-bold text-slate-500">
                            #{slotIdx + 1}
                          </span>
                          <span className="italic">
                            Đang chờ đối thủ vào phòng (hoặc thêm Bot)...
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
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 transition ${
                          isMe
                            ? "border-amber-400/60 bg-amber-500/12"
                            : "border-slate-700/70 bg-slate-900/80"
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className="h-3 w-3 rounded-full shrink-0 border border-slate-950"
                            style={{
                              backgroundColor:
                                slotIdx === 0
                                  ? themeMeta.p1Accent
                                  : themeMeta.p2Accent,
                            }}
                          />
                          <span
                            className={`text-xs font-extrabold truncate ${
                              isMe ? "text-amber-200" : "text-slate-100"
                            }`}
                          >
                            {seat.displayName}
                            {isMe ? " (BẠN)" : ""}
                          </span>
                          {isRoomHost ? (
                            <span className="shrink-0 rounded bg-amber-500/20 border border-amber-400/45 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                              Chủ phòng
                            </span>
                          ) : seat.isBot ? (
                            <span className="shrink-0 rounded bg-sky-500/20 border border-sky-400/40 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                              Bot
                            </span>
                          ) : (
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                seat.connected
                                  ? "bg-emerald-400"
                                  : "bg-slate-500"
                              }`}
                              title={
                                seat.connected ? "Trực tuyến" : "Mất kết nối"
                              }
                            />
                          )}
                        </div>

                        {canRemove ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              sendRoomAction({
                                type: "REMOVE_SEAT",
                                targetSeatNo: seat.seatNo,
                              })
                            }
                            className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition cursor-pointer disabled:opacity-40 ${
                              seat.isBot
                                ? "border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/30 text-amber-200"
                                : "border border-rose-500/50 bg-rose-500/20 hover:bg-rose-500/35 text-rose-200"
                            }`}
                          >
                            {seat.isBot ? "Xóa Bot" : "Kick"}
                          </button>
                        ) : (
                          <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            Sẵn sàng
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              {snapshot.isHost ? (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={busy || snapshot.seats.length >= 2}
                    onClick={() => sendRoomAction({ type: "ADD_BOT" })}
                    className="flex-1 rounded-xl border border-sky-400/55 bg-slate-950/88 hover:bg-sky-950/90 backdrop-blur-md px-4 py-2.5 text-xs font-extrabold text-sky-200 shadow-xl transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    + Thêm Bot
                  </button>
                  <button
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    onClick={() => sendRoomAction({ type: "START_MATCH" })}
                    className="flex-[1.35] rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 px-5 py-2.5 text-xs font-black tracking-wide text-slate-950 shadow-xl shadow-orange-500/25 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    BẮT ĐẦU GAME
                  </button>
                </div>
              ) : snapshot.viewerSeatNo === null ? (
                <button
                  type="button"
                  disabled={busy || snapshot.seats.length >= 2}
                  onClick={() => sendRoomAction({ type: "JOIN" })}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 px-5 py-2.5 text-xs font-black text-slate-950 shadow-xl transition cursor-pointer disabled:opacity-40"
                >
                  Ngồi Vào Bàn
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-700/60 bg-slate-950/85 backdrop-blur-md px-3.5 py-2.5 shadow-xl">
                  <span className="text-xs font-medium text-slate-300 italic">
                    Đang chờ Chủ phòng bắt đầu game...
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => sendRoomAction({ type: "LEAVE" })}
                    className="shrink-0 rounded-lg border border-slate-600 bg-slate-800/90 hover:bg-slate-700 px-3 py-1.5 text-[11px] font-bold text-slate-200 transition cursor-pointer disabled:opacity-40"
                  >
                    Rời Bàn
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Floating Match Finished Overlay */}
        {!isLobby && pwView?.step === "Finished" && (
          <div className="absolute inset-x-0 bottom-4 sm:bottom-8 [@media(max-height:500px)]:bottom-2 z-20 flex justify-center pointer-events-none px-3 sm:px-4">
            <div className="pointer-events-auto max-w-md w-full max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-400/60 bg-slate-950/92 backdrop-blur-md p-3.5 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl text-center space-y-2.5 sm:space-y-3 [@media(max-height:500px)]:space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                KẾT THÚC VÁN PATCHWORK
              </div>
              <p className="text-sm font-bold text-slate-100 leading-snug">
                {pwView.winReasonVi}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {pwView.seats.map((seat) => {
                  const isWin = pwView.winnerSeatNos.includes(seat.seatNo);
                  return (
                    <div
                      key={seat.seatNo}
                      className={`rounded-xl border p-2 ${
                        isWin
                          ? "border-amber-400 bg-amber-500/15"
                          : "border-slate-700 bg-slate-900/80"
                      }`}
                    >
                      <div className="font-extrabold text-slate-100 truncate">
                        {seat.displayName}
                      </div>
                      <div className="font-mono font-black text-amber-300 text-sm">
                        {seat.projectedScore >= 0 ? "+" : ""}
                        {seat.projectedScore} điểm
                      </div>
                      <div className="text-[10.5px] text-slate-400 font-mono">
                        {seat.buttons} {themeMeta.currencyVi} • {seat.emptyCells} ô trống
                      </div>
                    </div>
                  );
                })}
              </div>
              {snapshot?.isHost && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => sendRoomAction({ type: "REMATCH" })}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition cursor-pointer disabled:opacity-40"
                >
                  Chơi Ván Mới (Về Sảnh)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Quick Rules & Controls Modal */}
        {showRulesModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3"
            onClick={() => setShowRulesModal(false)}
          >
            <div
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-400/60 bg-slate-950 p-4 [@media(max-height:500px)]:p-3 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h2 className="text-sm font-black uppercase tracking-wider text-amber-300">
                  Luật Chơi &amp; Điều Khiển Patchwork
                </h2>
                <button
                  type="button"
                  onClick={() => setShowRulesModal(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
              <PatchworkRulesContent />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function PatchworkConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {}) as {
    theme?: PatchworkThemeId;
    timers?: { turnSeconds?: number; leatherSeconds?: number };
  };
  const currentTheme = resolvePatchworkTheme(cfg.theme);
  const turnSeconds = cfg.timers?.turnSeconds ?? 75;
  const canEdit = Boolean(isLobby && snapshot?.isHost);

  return (
    <div className="space-y-4 text-xs text-slate-200">
      <div className="space-y-1.5">
        <label className="font-bold text-amber-300 block">
          Bàn Thời Gian &amp; Chủ đề
        </label>
        <div className="grid grid-cols-3 gap-2">
          {PATCHWORK_THEME_IDS.map((tid) => {
            const meta = PATCHWORK_THEME_META[tid];
            const active = currentTheme === tid;
            return (
              <button
                key={tid}
                type="button"
                disabled={!canEdit || busy}
                onClick={() =>
                  void sendRoomAction({
                    type: "UPDATE_CONFIG",
                    config: {
                      ...cfg,
                      theme: tid,
                    },
                  })
                }
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition cursor-pointer disabled:opacity-50 ${
                  active
                    ? "border-amber-400 bg-amber-500/20 text-amber-200"
                    : "border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300"
                }`}
              >
                <img
                  src={PATCHWORK_TIMEBOARD_URLS[tid]}
                  alt={meta.nameVi}
                  className="w-16 h-16 rounded-lg object-cover border border-white/15"
                />
                <span className="font-bold text-[11px]">{meta.nameVi}</span>
                <span className="text-[10px] text-slate-400 leading-tight">
                  {meta.subtitleVi}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="font-bold text-amber-300 block">
          Thời gian suy nghĩ mỗi lượt (giây)
        </label>
        <div className="flex flex-wrap gap-2">
          {[45, 75, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit || busy}
              onClick={() =>
                void sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...cfg,
                    theme: currentTheme,
                    timers: {
                      turnSeconds: sec,
                      leatherSeconds: 30,
                    },
                  },
                })
              }
              className={`rounded-lg border px-3 py-1.5 font-mono font-bold transition cursor-pointer disabled:opacity-50 ${
                turnSeconds === sec
                  ? "border-amber-400 bg-amber-500/25 text-amber-200"
                  : "border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300"
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-slate-400 leading-relaxed">
        Luật chuẩn Uwe Rosenberg: 2 người chơi, khởi đầu 5 đơn vị, 33 mảnh vải
        polyomino, bàn thời gian 54 ô (9 mốc thu hoạch, 5 miếng thưởng 1×1) và
        huy hiệu thưởng 7×7 (+7 điểm).
      </p>
    </div>
  );
}

export function PatchworkRulesContent() {
  return (
    <div className="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
      <section className="space-y-1.5">
        <h3 className="text-sm font-black uppercase tracking-wider text-amber-300">
          1. Mục tiêu & Cách đi lượt
        </h3>
        <p>
          Hai nghệ nhân thi khâu kín tấm chăn <strong>9×9</strong> trước khi cả
          hai về tới ô <strong>53</strong> trên Bàn Thời Gian. Người đang đứng{" "}
          <strong>phía sau hơn</strong> trên Bàn Thời Gian sẽ luôn được đi lượt
          tiếp theo (có thể đi liên tiếp nhiều lượt!). Nếu đứng cùng ô, người{" "}
          <strong>nằm bên trên</strong> (mới đi tới sau) sẽ đi tiếp.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-sm font-black uppercase tracking-wider text-amber-300">
          2. Hai lựa chọn trong lượt của bạn
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Mua &amp; Khâu 1 Mảnh Vải:</strong> Chọn 1 trong{" "}
            <strong>3 mảnh vải</strong> đứng ngay sau quân gỗ cuộn chỉ, trả đủ{" "}
            <strong>Nút áo</strong>, xoay (<code>R</code>) / lật (<code>F</code>)
            tùy ý để đặt vừa khung 9×9 không chồng chéo, sau đó tiến quân thời
            gian theo số đồng hồ cát ghi trên mảnh vải.
          </li>
          <li>
            <strong>Tiến Lên &amp; Nhận Nút Áo:</strong> Di chuyển quân thời
            gian vượt lên đúng 1 ô trước đối thủ và nhận{" "}
            <strong>+1 Nút áo cho mỗi ô di chuyển</strong>.
          </li>
        </ul>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-sm font-black uppercase tracking-wider text-amber-300">
          3. Mốc đặc biệt &amp; Tính điểm cuối ván
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Thu Hoạch Nút Áo (9 mốc nút xanh):</strong> Mỗi khi vượt qua
            ô có nút xanh, bạn nhận thêm nút áo bằng tổng số nút in trên các mảnh
            vải đã khâu trên chăn của mình.
          </li>
          <li>
            <strong>Miếng Da 1×1 (5 ô):</strong> Người đầu tiên đi qua ô có miếng
            da nâu sẽ nhận và phải đặt ngay lên 1 ô trống bất kỳ trên chăn 9×9.
          </li>
          <li>
            <strong>Huy hiệu 7×7 (+7 điểm):</strong> Người đầu tiên lấp kín 1
            khối vuông <strong>7×7</strong> liên tiếp trên chăn nhận ngay +7 điểm.
          </li>
          <li>
            <strong>Điểm tổng kết:</strong>{" "}
            <code>Số Nút Áo + (7 nếu có 7×7) − 2 × Số Ô Trống</code>. Hòa điểm
            thì người về ô 53 trước thắng.
          </li>
        </ul>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-sm font-black uppercase tracking-wider text-amber-300">
          4. Thao tác nhanh &amp; Phím tắt
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Chuột &amp; Cảm ứng:</strong> Chọn mảnh vải để đặt lên chăn,{" "}
            <strong>chạm/click vào trong mảnh</strong> để xoay 90°, kéo để di
            chuyển, rồi bấm <strong>Khâu!</strong> (hoặc <code>Enter</code>) để
            đặt.
          </li>
          <li>
            <strong>Phím tắt nhanh:</strong> Nhấn <code>1</code>/<code>2</code>/
            <code>3</code> chọn nhanh mảnh mua, <code>R</code> xoay,{" "}
            <code>F</code> lật, <code>Enter</code>/<code>Space</code> khâu ngay,{" "}
            <code>Esc</code> hủy.
          </li>
        </ul>
      </section>
    </div>
  );
}
