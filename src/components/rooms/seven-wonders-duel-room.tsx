"use client";

import React, { useEffect, useState } from "react";
import { SevenWondersDuelCanvas } from "@/components/seven-wonders-duel-canvas";
import {
  SakugaButton,
  SWD_SAKUGA_PALETTE,
  useSakugaTheme,
} from "@/components/sakuga-vfx";
import {
  ALL_CARDS_BY_ID,
  ALL_DIVINITIES_BY_ID,
  ALL_PROGRESS_TOKENS_BY_ID,
  ALL_WONDERS_BY_ID,
  CARD_COLOR_META,
  MYTHOLOGY_META,
  RESOURCE_META,
  SCIENCE_META,
  countDistinctScience,
  getDiscardCoinsValue,
  getPlayerScienceCounts,
  quoteCardBuild,
  quoteDivinityActivation,
  quoteWonderBuild,
  type DivinityId,
  type MilitaryTokenKey,
  type ResourceType,
  type ScienceSymbol,
  type SwdDraftMode,
  type SwdPlayerView,
} from "@/cartridges/seven-wonders-duel";
import { describeCardEffectVi } from "@/canvas/seven-wonders-duel-art";
import {
  getBuildingCardCssStyle,
  getDivinityCssStyle,
  getProgressTokenCssStyle,
  getWonderCssStyle,
} from "@/canvas/seven-wonders-duel-atlas";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

function formatCostVi(
  cost: Partial<Record<ResourceType | "coins", number>>
): string {
  const parts: string[] = [];
  if (cost.coins && cost.coins > 0) parts.push(`${cost.coins} xu`);
  for (const r of ["wood", "clay", "stone", "glass", "papyrus"] as ResourceType[]) {
    const n = cost[r] ?? 0;
    if (n > 0) parts.push(`${n} ${RESOURCE_META[r].nameVi}`);
  }
  return parts.length > 0 ? parts.join(" + ") : "Miễn phí";
}

export function SevenWondersDuelRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  useSakugaTheme(SWD_SAKUGA_PALETTE);

  const view: SwdPlayerView | null = snapshot?.playerView
    ? (snapshot.playerView as SwdPlayerView)
    : null;

  const roomConfig = (snapshot?.room.config ?? {}) as {
    draftMode?: SwdDraftMode;
    pantheon?: boolean;
    timers?: { turnSeconds?: number; draftSeconds?: number };
  };
  const draftMode: SwdDraftMode =
    (view?.config?.draftMode ?? roomConfig.draftMode) === "random"
      ? "random"
      : "snake";
  const pantheonEnabled =
    (view?.config?.pantheon ?? roomConfig.pantheon) !== false;

  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedPantheonSlot, setSelectedPantheonSlot] = useState<number | null>(
    null
  );
  const [selectedOfferingIndices, setSelectedOfferingIndices] = useState<
    number[]
  >([]);
  const [wonderPickerOpen, setWonderPickerOpen] = useState(false);
  const [cityDrawerOpen, setCityDrawerOpen] = useState(false);

  // Local state for 2-step Pantheon modals (PlaceDivinity & Isis)
  const [chosenPlaceDiv, setChosenPlaceDiv] = useState<DivinityId | null>(null);
  const [isisCardId, setIsisCardId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSlot(null);
    setSelectedPantheonSlot(null);
    setSelectedOfferingIndices([]);
    setWonderPickerOpen(false);
    setChosenPlaceDiv(null);
    setIsisCardId(null);
  }, [view?.turnNumber, view?.step, view?.age]);

  // Keyboard shortcuts during match: Esc = close drawers/pickers/selection, C = toggle City & Wonders Drawer
  useEffect(() => {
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
      if (e.key === "Escape") {
        if (cityDrawerOpen) {
          setCityDrawerOpen(false);
        } else if (wonderPickerOpen) {
          setWonderPickerOpen(false);
        } else if (selectedSlot !== null || selectedPantheonSlot !== null) {
          setSelectedSlot(null);
          setSelectedPantheonSlot(null);
        }
      } else if ((e.key === "c" || e.key === "C") && !isLobby && view) {
        e.preventDefault();
        setCityDrawerOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isLobby, view, cityDrawerOpen, wonderPickerOpen, selectedSlot, selectedPantheonSlot]);

  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;
  const viewerIsSeat0 =
    !view || viewerSeatNo === null
      ? true
      : view.players[0].seatNo === viewerSeatNo;
  const viewerPlayer = view
    ? viewerIsSeat0
      ? view.players[0]
      : view.players[1]
    : null;
  const oppPlayer = view
    ? viewerIsSeat0
      ? view.players[1]
      : view.players[0]
    : null;

  const selectedCard =
    view && selectedSlot !== null && view.pyramid[selectedSlot]?.cardId
      ? ALL_CARDS_BY_ID[view.pyramid[selectedSlot].cardId!] ?? null
      : null;

  const selectedCardQuote =
    selectedCard && viewerPlayer && oppPlayer
      ? quoteCardBuild(viewerPlayer, oppPlayer, selectedCard)
      : null;

  const selectedPantheonObj =
    view && selectedPantheonSlot !== null
      ? view.pantheonSlots[selectedPantheonSlot]
      : null;
  const selectedDivinityDef =
    selectedPantheonObj?.revealed && selectedPantheonObj.divinityId
      ? ALL_DIVINITIES_BY_ID[selectedPantheonObj.divinityId]
      : null;
  const selectedDivinityQuote =
    selectedDivinityDef && viewerPlayer && selectedPantheonSlot !== null
      ? quoteDivinityActivation({
          player: viewerPlayer,
          playerIsSeat0: viewerIsSeat0,
          slotIndex: selectedPantheonSlot,
          divinityId: selectedDivinityDef.id,
          useOfferingIndices: selectedOfferingIndices,
        })
      : null;

  const unbuiltWonders =
    view && viewerPlayer && view.totalBuiltWonders < 7
      ? viewerPlayer.wonders.filter((w) => !w.built && !w.discardedByLimit)
      : [];

  const dispatch = (command: Record<string, unknown>) =>
    void sendRoomAction({ type: "MATCH_COMMAND", command });

  const canStart = Boolean(
    snapshot?.isHost && snapshot.seats.length === 2 && !busy
  );

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-0.5 sm:p-1.5"
      }`}
    >
      <div className="flex-1 min-h-0 relative w-full">
        <SevenWondersDuelCanvas
          mode={isLobby ? "lobby" : "match"}
          playerView={view}
          viewerSeatNo={viewerSeatNo}
          phaseDeadlineMs={snapshot?.phaseDeadlineMs ?? null}
          soundEnabled={soundEnabled}
          selectedSlotIndex={selectedSlot}
          onSelectSlot={(idx) => {
            setSelectedSlot(idx);
            setWonderPickerOpen(false);
          }}
          selectedPantheonSlot={selectedPantheonSlot}
          onSelectPantheonSlot={(idx) => {
            setSelectedPantheonSlot(idx);
            setSelectedOfferingIndices([]);
          }}
          onQuickSelectWonder={() => {
            if (selectedSlot !== null && unbuiltWonders.length > 0) {
              setWonderPickerOpen(true);
            }
          }}
        />

        {/* Quick Mobile/Desktop City, Wonders & Discard Inspector Button (hidden when bottom dock is open so it never collides) */}
        {!isLobby && view && selectedSlot === null && selectedPantheonSlot === null && (
          <div className="absolute right-2 bottom-2 [@media(max-height:500px)]:right-1.5 [@media(max-height:500px)]:bottom-1.5 z-20 flex items-center gap-1.5">
            <SakugaButton
              type="button"
              preset="click"
              tone="kaiju-ink"
              sfxWord={null}
              onClick={() => setCityDrawerOpen((v) => !v)}
              className="!rounded-xl !border-[1.8px] !px-2.5 !py-1.5 text-[11px] font-extrabold shadow-lg"
            >
              {cityDrawerOpen ? "Đóng Thành Phố" : "Thành Phố & Kỳ Quan"}
            </SakugaButton>
          </div>
        )}

        {/* ============================================================== */}
        {/* FLOATING LOBBY OVERLAY (Responsive Portrait + Side-by-Side Landscape) */}
        {/* ============================================================== */}
        {isLobby && snapshot && (
          <div className="absolute inset-x-0 bottom-2 sm:bottom-5 [@media(max-height:500px)]:bottom-1 z-20 flex flex-col items-center pointer-events-none px-2 sm:px-3">
            <div className="pointer-events-auto w-full max-w-md [@media(max-height:500px)]:max-w-2xl max-h-[82dvh] [@media(max-height:500px)]:max-h-[92dvh] overflow-y-auto grid grid-cols-1 [@media(max-height:500px)]:grid-cols-2 gap-2 [@media(max-height:500px)]:gap-2">
              {/* Expansion + Draft Mode Selector */}
              <div className="rounded-2xl border border-amber-400/45 bg-slate-950/90 backdrop-blur-md p-2.5 sm:p-3 [@media(max-height:500px)]:p-2 shadow-2xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    Bản Mở Rộng Pantheon
                  </span>
                  <button
                    type="button"
                    disabled={!snapshot.isHost || busy}
                    onClick={() =>
                      void sendRoomAction({
                        type: "UPDATE_CONFIG",
                        config: { ...roomConfig, pantheon: !pantheonEnabled },
                      })
                    }
                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-black border transition cursor-pointer disabled:cursor-default ${
                      pantheonEnabled
                        ? "border-purple-400 bg-purple-500/25 text-purple-200"
                        : "border-slate-600 bg-slate-800 text-slate-300"
                    }`}
                  >
                    {pantheonEnabled
                      ? "Đang Bật (15 Thần + 5 Đại Đền)"
                      : "Đang Tắt (Bản Gốc)"}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  {(
                    [
                      {
                        id: "snake" as const,
                        label: "Draft Chuẩn (1-2-1)",
                        sub: "2 vòng chọn 8 Kỳ Quan",
                      },
                      {
                        id: "random" as const,
                        label: "Vào Trận Nhanh",
                        sub: "Chia sẵn 4 Kỳ Quan mỗi bên",
                      },
                    ] as const
                  ).map((opt) => {
                    const active = draftMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!snapshot.isHost || busy}
                        onClick={() =>
                          void sendRoomAction({
                            type: "UPDATE_CONFIG",
                            config: { ...roomConfig, draftMode: opt.id },
                          })
                        }
                        className={`rounded-xl border px-2 py-1.5 sm:px-2.5 sm:py-2 text-left transition cursor-pointer disabled:cursor-default ${
                          active
                            ? "border-amber-400 bg-amber-500/20 text-amber-200"
                            : "border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-slate-500 disabled:opacity-65"
                        }`}
                      >
                        <div className="text-[11px] font-extrabold">
                          {opt.label}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 leading-tight">
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Player Roster Card */}
              <div className="rounded-2xl border border-amber-400/45 bg-slate-950/90 backdrop-blur-md p-2.5 sm:p-3 [@media(max-height:500px)]:p-2 shadow-2xl space-y-2 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between border-b border-slate-700/50 pb-1">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      Danh Sách Người Chơi
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold font-mono border ${
                        snapshot.seats.length === 2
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
                            className="flex items-center gap-2 rounded-xl border border-dashed border-slate-700/70 bg-slate-900/50 px-2.5 py-1.5 text-[11px] text-slate-400"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] font-bold text-slate-500">
                              #{slotIdx + 1}
                            </span>
                            <span className="italic truncate">
                              Chờ đối thủ (hoặc thêm Bot AI)...
                            </span>
                          </div>
                        );
                      }
                      const isRoomHost = seat.actorId === snapshot.room.hostActorId;
                      const isMe = seat.seatNo === snapshot.viewerSeatNo;
                      const canRemove = snapshot.isHost && !isRoomHost;
                      return (
                        <div
                          key={seat.seatNo}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                            isMe
                              ? "border-amber-400/60 bg-amber-500/12"
                              : "border-slate-700/70 bg-slate-900/80"
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                                slotIdx === 0 ? "bg-sky-400" : "bg-amber-400"
                              }`}
                            />
                            <span className="text-xs font-extrabold text-slate-100 truncate">
                              {seat.displayName}
                            </span>
                            {isRoomHost && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-300 shrink-0">
                                Chủ phòng
                              </span>
                            )}
                            {seat.isBot && (
                              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-sky-300 shrink-0">
                                BOT
                              </span>
                            )}
                          </div>
                          {canRemove && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void sendRoomAction({
                                  type: "REMOVE_SEAT",
                                  seatNo: seat.seatNo,
                                })
                              }
                              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer shrink-0"
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {snapshot.isHost && snapshot.seats.length < 2 && (
                    <SakugaButton
                      type="button"
                      preset="pop"
                      tone="kaiju-cyan"
                      sfxWord="pon"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                      className="flex-1 min-h-[38px] !rounded-xl !border-[2px] py-1.5 px-2 text-xs font-extrabold"
                    >
                      + Thêm Bot AI
                    </SakugaButton>
                  )}
                  {snapshot.isHost ? (
                    <SakugaButton
                      type="button"
                      preset="impact"
                      tone="kaiju-gold"
                      sfxWord="don"
                      disabled={!canStart}
                      onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                      className="flex-1 min-h-[38px] !rounded-xl !border-[2px] py-1.5 px-2 text-xs font-black"
                    >
                      Bắt Đầu Trận Đấu
                    </SakugaButton>
                  ) : (
                    <div className="flex-1 text-center text-[11px] font-bold text-slate-300 py-1.5">
                      Đang chờ Chủ phòng bắt đầu trận đấu...
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* BOTTOM PANTHEON DIVINITY ACTION DOCK (AGE II & III)            */}
        {/* ============================================================== */}
        {!isLobby &&
          view &&
          view.step === "TurnStep" &&
          view.isMyTurn &&
          selectedPantheonSlot !== null &&
          selectedDivinityDef &&
          selectedDivinityQuote &&
          viewerPlayer && (
            <div className="absolute inset-x-0 bottom-2 [@media(max-height:500px)]:bottom-1 z-20 flex justify-center px-2 sm:px-3 pointer-events-none">
              <div className="pointer-events-auto w-full max-w-xl max-h-[82dvh] overflow-y-auto rounded-2xl border-2 border-purple-400/80 bg-slate-950/95 backdrop-blur-md p-2.5 sm:p-3 [@media(max-height:500px)]:p-2 shadow-2xl space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-12 shrink-0 aspect-[144/256] rounded-md border border-slate-950 shadow-md"
                      style={getDivinityCssStyle(selectedDivinityDef.id)}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-black text-purple-200">
                        {selectedDivinityDef.nameVi}{" "}
                        <span className="text-[11px] font-normal text-slate-400">
                          ({selectedDivinityDef.name})
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-200 mt-0.5">
                        {selectedDivinityDef.summaryVi}
                      </p>
                      <div className="text-[10px] font-bold text-amber-300 mt-1">
                        Giá ô #{selectedPantheonSlot + 1}:{" "}
                        {selectedDivinityQuote.baseSlotCost} xu
                        {selectedDivinityQuote.sanctuaryDiscount > 0
                          ? ` • Thánh Điện -${selectedDivinityQuote.sanctuaryDiscount}`
                          : ""}
                        {selectedDivinityQuote.offeringDiscount > 0
                          ? ` • Cúng Tế -${selectedDivinityQuote.offeringDiscount}`
                          : ""}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPantheonSlot(null)}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-300 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* Offering Tokens Toggle Chips */}
                {viewerPlayer.offeringTokens.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold text-slate-400">
                      Dùng Token Cúng Tế:
                    </span>
                    {viewerPlayer.offeringTokens.map((val, idx) => {
                      const active = selectedOfferingIndices.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setSelectedOfferingIndices((prev) =>
                              prev.includes(idx)
                                ? prev.filter((x) => x !== idx)
                                : [...prev, idx]
                            )
                          }
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black cursor-pointer ${
                            active
                              ? "border-amber-300 bg-amber-500/30 text-amber-100"
                              : "border-slate-700 bg-slate-900 text-slate-300"
                          }`}
                        >
                          -{val} xu {active ? "✓" : ""}
                        </button>
                      );
                    })}
                  </div>
                )}

                <SakugaButton
                  type="button"
                  preset="impact"
                  tone="uno-blue"
                  sfxWord="don"
                  disabled={busy || !selectedDivinityQuote.affordable}
                  onClick={() =>
                    dispatch({
                      type: "ACTIVATE_DIVINITY",
                      slotIndex: selectedPantheonSlot,
                      useOfferingIndices: selectedOfferingIndices,
                    })
                  }
                  className="w-full min-h-[40px] !rounded-xl !border-[2px] !bg-gradient-to-r !from-purple-600 !to-fuchsia-600 hover:!from-purple-500 hover:!to-fuchsia-500 py-2 text-xs font-black text-white shadow-lg"
                >
                  {selectedDivinityQuote.affordable
                    ? `Triệu Hồi ${selectedDivinityDef.nameVi} (${
                        selectedDivinityQuote.totalCoins === 0
                          ? "Miễn phí"
                          : `Trả ${selectedDivinityQuote.totalCoins} xu`
                      })`
                    : `Không đủ xu (cần ${selectedDivinityQuote.totalCoins} xu)`}
                </SakugaButton>
              </div>
            </div>
          )}

        {/* ============================================================== */}
        {/* BOTTOM CARD ACTION DOCK (WHEN ACCESSIBLE PYRAMID CARD SELECTED) */}
        {/* ============================================================== */}
        {!isLobby &&
          view &&
          view.step === "TurnStep" &&
          view.isMyTurn &&
          selectedSlot !== null &&
          selectedCard &&
          selectedCardQuote &&
          viewerPlayer &&
          oppPlayer && (
            <div className="absolute inset-x-0 bottom-2 [@media(max-height:500px)]:bottom-1 z-20 flex justify-center px-2 sm:px-3 pointer-events-none">
              <div className="pointer-events-auto w-full max-w-2xl max-h-[82dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/80 bg-slate-950/94 backdrop-blur-md p-2.5 sm:p-3 [@media(max-height:500px)]:p-2 shadow-2xl space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className="w-11 shrink-0 aspect-[144/222] rounded-md border border-slate-950 shadow-md"
                      style={
                        getBuildingCardCssStyle(selectedCard.id) ?? undefined
                      }
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="inline-block w-3 h-3 rounded-sm border border-white/30"
                          style={{
                            backgroundColor:
                              CARD_COLOR_META[selectedCard.color].fill,
                          }}
                        />
                        <span className="text-sm font-black text-amber-200">
                          {selectedCard.nameVi}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">
                          ({selectedCard.name})
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-200 mt-0.5">
                        {selectedCard.grandTempleMythology
                          ? `Đại Đền ${MYTHOLOGY_META[selectedCard.grandTempleMythology].nameVi} • Miễn phí nếu có Token Thần Thoại cùng loại (1/2/3 Đại Đền = 5/12/21 ĐV)`
                          : describeCardEffectVi(selectedCard)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSlot(null)}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-300 hover:bg-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 min-[520px]:grid-cols-3 gap-1.5 sm:gap-2">
                  <SakugaButton
                    type="button"
                    preset="impact"
                    tone="uno-green"
                    sfxWord="don"
                    disabled={busy || !selectedCardQuote.affordable}
                    onClick={() =>
                      dispatch({ type: "BUILD_CARD", slotIndex: selectedSlot })
                    }
                    className="!rounded-xl !border-[2px] !border-emerald-400/70 !bg-emerald-700/45 hover:!bg-emerald-600/55 px-3 py-2 text-left min-h-[42px]"
                  >
                    <div className="text-xs font-black text-emerald-200">
                      Xây Công Trình
                    </div>
                    <div className="text-[10px] font-bold text-emerald-300/90 mt-0.5 leading-tight">
                      {selectedCardQuote.viaGrandTempleToken
                        ? "Miễn phí (Token Thần Thoại)"
                        : selectedCardQuote.viaChain
                          ? "Miễn phí (Liên Kết Chain)"
                          : selectedCardQuote.viaEngineering
                            ? "1 xu (Kỹ Thuật Công Trình)"
                            : selectedCardQuote.totalCoins === 0
                              ? "Miễn phí (0 xu)"
                              : selectedCardQuote.affordable
                                ? `Trả ${selectedCardQuote.totalCoins} xu${
                                    selectedCardQuote.tradingCoins > 0
                                      ? ` (${selectedCardQuote.tradingCoins} giao thương)`
                                      : ""
                                  }`
                                : `Thiếu xu (cần ${selectedCardQuote.totalCoins} xu)`}
                    </div>
                  </SakugaButton>

                  <SakugaButton
                    type="button"
                    preset="pop"
                    tone="kaiju-gold"
                    sfxWord="pon"
                    disabled={busy}
                    onClick={() =>
                      dispatch({
                        type: "DISCARD_CARD",
                        slotIndex: selectedSlot,
                      })
                    }
                    className="!rounded-xl !border-[2px] !border-amber-400/70 !bg-amber-600/30 hover:!bg-amber-500/40 px-3 py-2 text-left min-h-[42px]"
                  >
                    <div className="text-xs font-black text-amber-200">
                      Bỏ Thẻ Lấy Xu
                    </div>
                    <div className="text-[10px] font-bold text-amber-300/90 mt-0.5 leading-tight">
                      Nhận ngay +{getDiscardCoinsValue(viewerPlayer)} xu (2 + số
                      thẻ Vàng)
                    </div>
                  </SakugaButton>

                  <SakugaButton
                    type="button"
                    preset="click"
                    tone="kaiju-cyan"
                    sfxWord="kachi"
                    disabled={busy || unbuiltWonders.length === 0}
                    onClick={() => setWonderPickerOpen((v) => !v)}
                    className={`!rounded-xl !border-[2px] px-3 py-2 text-left min-h-[42px] ${
                      wonderPickerOpen
                        ? "!border-yellow-300 !bg-yellow-500/30"
                        : "!border-sky-400/70 !bg-sky-600/25 hover:!bg-sky-500/35"
                    }`}
                  >
                    <div className="text-xs font-black text-sky-200">
                      Xây Kỳ Quan ({unbuiltWonders.length})
                    </div>
                    <div className="text-[10px] font-bold text-sky-300/90 mt-0.5 leading-tight">
                      {view.totalBuiltWonders >= 7
                        ? "Đã đủ tối đa 7 Kỳ Quan"
                        : "Dùng thẻ này làm nền Kỳ Quan"}
                    </div>
                  </SakugaButton>
                </div>

                {wonderPickerOpen && unbuiltWonders.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-slate-700/70">
                    {unbuiltWonders.map((ws) => {
                      const wDef = ALL_WONDERS_BY_ID[ws.wonderId];
                      if (!wDef) return null;
                      const wq = quoteWonderBuild(viewerPlayer, oppPlayer, wDef);
                      return (
                        <button
                          key={ws.wonderId}
                          type="button"
                          disabled={busy || !wq.affordable}
                          onClick={() =>
                            dispatch({
                              type: "BUILD_WONDER",
                              slotIndex: selectedSlot,
                              wonderId: ws.wonderId,
                            })
                          }
                          className="flex items-center gap-2.5 rounded-xl border border-amber-500/50 bg-slate-900/90 hover:bg-amber-500/20 disabled:opacity-40 p-2 text-left transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          <div
                            className="w-20 shrink-0 aspect-[320/208] rounded-md border border-slate-950 shadow"
                            style={getWonderCssStyle(ws.wonderId) ?? undefined}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-extrabold text-amber-200 truncate">
                                {wDef.nameVi}
                              </span>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black ${
                                  wq.affordable
                                    ? "bg-emerald-500/25 text-emerald-300"
                                    : "bg-rose-500/25 text-rose-300"
                                }`}
                              >
                                {wq.totalCoins === 0
                                  ? "Miễn phí"
                                  : `${wq.totalCoins} xu`}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                              {wDef.summaryVi}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

        {/* ============================================================== */}
        {/* PANTHEON: PLACE DIVINITY STEP MODAL (AGE I)                    */}
        {/* ============================================================== */}
        {!isLobby && view && view.step === "PlaceDivinityStep" && (
          <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
            <div className="w-full max-w-2xl rounded-2xl border-2 border-purple-400/80 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-2.5 sm:space-y-3 [@media(max-height:500px)]:space-y-2 max-h-[90dvh] overflow-y-auto">
              <h2 className="text-base font-black text-purple-200">
                Đặt Thần Linh Vào Đền Pantheon
              </h2>
              {view.isMyTurn && view.placeDivinityOffer ? (
                <>
                  <p className="text-xs text-slate-300">
                    Bước 1: Chọn 1 trong 2 vị Thần{" "}
                    <strong>
                      {MYTHOLOGY_META[view.placeDivinityOffer.mythology].nameVi}
                    </strong>{" "}
                    bên dưới, rồi Bước 2: chọn ô trống trong Đền Pantheon (vị trí
                    ảnh hưởng giá triệu hồi cho 2 bên ở Kỷ Nguyên II!):
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {view.placeDivinityOffer.options.map((did) => {
                      const def = ALL_DIVINITIES_BY_ID[did];
                      const active =
                        (chosenPlaceDiv ?? view.placeDivinityOffer!.options[0]) ===
                        did;
                      return (
                        <button
                          key={did}
                          type="button"
                          onClick={() => setChosenPlaceDiv(did)}
                          className={`flex items-start gap-3 rounded-xl border-2 p-2.5 text-left transition cursor-pointer ${
                            active
                              ? "border-amber-400 bg-purple-500/25"
                              : "border-slate-700 bg-slate-950/90 hover:border-purple-400"
                          }`}
                        >
                          <div
                            className="w-16 shrink-0 aspect-[144/256] rounded-lg border border-slate-950 shadow"
                            style={getDivinityCssStyle(did)}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-black text-amber-200">
                              {def.nameVi}
                            </div>
                            <div className="text-[11px] text-slate-200 mt-1 leading-snug">
                              {def.summaryVi}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-extrabold text-amber-300">
                      Chọn ô trống trong Đền Pantheon:
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {view.pantheonSlots.map((ps) => {
                        const occupied = ps.mythology !== null;
                        const myCost = viewerIsSeat0
                          ? 3 + ps.slotIndex
                          : 8 - ps.slotIndex;
                        const oppCost = viewerIsSeat0
                          ? 8 - ps.slotIndex
                          : 3 + ps.slotIndex;
                        return (
                          <button
                            key={ps.slotIndex}
                            type="button"
                            disabled={occupied || busy}
                            onClick={() =>
                              dispatch({
                                type: "PLACE_DIVINITY",
                                divinityId:
                                  chosenPlaceDiv ??
                                  view.placeDivinityOffer!.options[0],
                                slotIndex: ps.slotIndex,
                              })
                            }
                            className="rounded-xl border border-purple-400/60 bg-slate-950 hover:bg-purple-500/25 disabled:opacity-35 p-2 text-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <div className="text-xs font-black text-amber-200">
                              Ô #{ps.slotIndex + 1}
                            </div>
                            <div className="text-[10px] font-bold text-emerald-300 mt-0.5">
                              Bạn: {myCost}xu
                            </div>
                            <div className="text-[10px] text-rose-300">
                              Địch: {oppCost}xu
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-300">
                  Đang chờ đối thủ bí mật đặt 1 vị Thần vào Đền Pantheon...
                </p>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PANTHEON: DIVINITY EFFECT INTERACTIVE MODAL                    */}
        {/* ============================================================== */}
        {!isLobby &&
          view &&
          view.step === "DivinityEffectStep" &&
          view.divinityEffectPrompt &&
          viewerPlayer &&
          oppPlayer && (
            <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
              <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-purple-400/80 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-2.5 sm:space-y-3 [@media(max-height:500px)]:space-y-2">
                {(() => {
                  const p = view.divinityEffectPrompt!;
                  if (p.kind === "enki") {
                    return (
                      <>
                        <h2 className="text-base font-black text-emerald-300">
                          Thần Enki — Chọn 1 trong 2 Token Tiến Bộ
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {p.tokens.map((tid) => {
                            const def = ALL_PROGRESS_TOKENS_BY_ID[tid];
                            return (
                              <button
                                key={tid}
                                type="button"
                                disabled={!view.isMyTurn || busy}
                                onClick={() =>
                                  dispatch({
                                    type: "RESOLVE_DIVINITY_EFFECT",
                                    tokenId: tid,
                                  })
                                }
                                className="flex items-center gap-3 rounded-xl border border-emerald-500/50 bg-slate-950 hover:bg-emerald-500/20 p-2.5 text-left cursor-pointer"
                              >
                                <div
                                  className="w-14 h-14 shrink-0 rounded-full"
                                  style={getProgressTokenCssStyle(tid)}
                                />
                                <div>
                                  <div className="text-sm font-black text-emerald-200">
                                    {def.nameVi}
                                  </div>
                                  <div className="text-xs text-slate-300">
                                    {def.summaryVi}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  }
                  if (p.kind === "nisaba") {
                    return (
                      <>
                        <h2 className="text-base font-black text-emerald-300">
                          Nữ Thần Nisaba — Sao Chép 1 Biểu Tượng Khoa Học Đối Thủ
                        </h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {p.symbols.map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              disabled={!view.isMyTurn || busy}
                              onClick={() =>
                                dispatch({
                                  type: "RESOLVE_DIVINITY_EFFECT",
                                  scienceSymbol: sym,
                                })
                              }
                              className="rounded-xl border border-emerald-400/60 bg-slate-950 hover:bg-emerald-500/25 p-3 text-center text-xs font-black text-emerald-200 cursor-pointer"
                            >
                              {SCIENCE_META[sym].nameVi}
                            </button>
                          ))}
                        </div>
                      </>
                    );
                  }
                  if (p.kind === "baal") {
                    return (
                      <>
                        <h2 className="text-base font-black text-amber-300">
                          Thần Baal — Cướp 1 Công Trình Nâu/Xám Của Đối Thủ
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {p.cardIds.map((cid, i) => {
                            const c = ALL_CARDS_BY_ID[cid];
                            if (!c) return null;
                            return (
                              <button
                                key={`${cid}-${i}`}
                                type="button"
                                disabled={!view.isMyTurn || busy}
                                onClick={() =>
                                  dispatch({
                                    type: "RESOLVE_DIVINITY_EFFECT",
                                    cardId: cid,
                                  })
                                }
                                className="flex items-center gap-2.5 rounded-xl border border-amber-500/50 bg-slate-950 hover:bg-amber-500/20 p-2 text-left cursor-pointer"
                              >
                                <div
                                  className="w-11 shrink-0 aspect-[144/222] rounded-md"
                                  style={getBuildingCardCssStyle(cid) ?? undefined}
                                />
                                <div>
                                  <div className="text-xs font-black text-amber-200">
                                    {c.nameVi}
                                  </div>
                                  <div className="text-[11px] text-slate-300">
                                    {describeCardEffectVi(c)}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  }
                  if (p.kind === "zeus") {
                    const remaining = view.pyramid.filter((s) => !s.taken);
                    return (
                      <>
                        <h2 className="text-base font-black text-sky-300">
                          Thần Zeus — Chọn 1 Lá Bài Trên Kim Tự Tháp Để Đánh Tan
                        </h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {remaining.map((s) => {
                            const c = s.cardId ? ALL_CARDS_BY_ID[s.cardId] : null;
                            return (
                              <button
                                key={s.slotIndex}
                                type="button"
                                disabled={!view.isMyTurn || busy}
                                onClick={() =>
                                  dispatch({
                                    type: "RESOLVE_DIVINITY_EFFECT",
                                    slotIndex: s.slotIndex,
                                  })
                                }
                                className="rounded-xl border border-sky-400/50 bg-slate-950 hover:bg-sky-500/20 p-2 text-left text-xs cursor-pointer"
                              >
                                <div className="font-black text-sky-200">
                                  {c ? c.nameVi : `Thẻ úp (Hàng ${s.row + 1})`}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  Ô #{s.slotIndex + 1}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  }
                  if (p.kind === "anubis") {
                    const builtList = view.players.flatMap((pl) =>
                      pl.wonders
                        .filter((w) => w.built)
                        .map((w) => ({ owner: pl, slot: w }))
                    );
                    return (
                      <>
                        <h2 className="text-base font-black text-amber-300">
                          Thần Anubis — Chọn 1 Kỳ Quan Đã Xây Để Hủy Bỏ
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {builtList.map(({ owner, slot }) => {
                            const wDef = ALL_WONDERS_BY_ID[slot.wonderId];
                            if (!wDef) return null;
                            return (
                              <button
                                key={`${owner.seatNo}-${slot.wonderId}`}
                                type="button"
                                disabled={!view.isMyTurn || busy}
                                onClick={() =>
                                  dispatch({
                                    type: "RESOLVE_DIVINITY_EFFECT",
                                    ownerSeatNo: owner.seatNo,
                                    wonderId: slot.wonderId,
                                  })
                                }
                                className="flex items-center gap-2.5 rounded-xl border border-amber-500/50 bg-slate-950 hover:bg-rose-500/20 p-2 text-left cursor-pointer"
                              >
                                <div
                                  className="w-20 shrink-0 aspect-[320/208] rounded-md"
                                  style={
                                    getWonderCssStyle(slot.wonderId) ?? undefined
                                  }
                                />
                                <div>
                                  <div className="text-xs font-black text-amber-200">
                                    {wDef.nameVi}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    Của {owner.displayName}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  }
                  if (p.kind === "isis") {
                    const chosenCard = isisCardId ?? view.discardPile[0];
                    return (
                      <>
                        <h2 className="text-base font-black text-amber-300">
                          Nữ Thần Isis — Xây Miễn Phí 1 Kỳ Quan Từ Chồng Bài Bỏ
                        </h2>
                        <div className="text-xs text-slate-300">
                          1. Chọn thẻ lót từ chồng bài bỏ:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {view.discardPile.map((cid, i) => {
                            const c = ALL_CARDS_BY_ID[cid];
                            return (
                              <button
                                key={`${cid}-${i}`}
                                type="button"
                                onClick={() => setIsisCardId(cid)}
                                className={`rounded-lg border px-2 py-1 text-[11px] font-bold cursor-pointer ${
                                  chosenCard === cid
                                    ? "border-amber-400 bg-amber-500/25 text-amber-200"
                                    : "border-slate-700 bg-slate-950 text-slate-300"
                                }`}
                              >
                                {c?.nameVi ?? cid}
                              </button>
                            );
                          })}
                        </div>
                        <div className="text-xs text-slate-300">
                          2. Chọn Kỳ Quan chưa xây để hoàn thành miễn phí:
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {unbuiltWonders.map((ws) => {
                            const wDef = ALL_WONDERS_BY_ID[ws.wonderId];
                            if (!wDef) return null;
                            return (
                              <button
                                key={ws.wonderId}
                                type="button"
                                disabled={!view.isMyTurn || busy || !chosenCard}
                                onClick={() =>
                                  dispatch({
                                    type: "RESOLVE_DIVINITY_EFFECT",
                                    cardId: chosenCard,
                                    wonderId: ws.wonderId,
                                  })
                                }
                                className="flex items-center gap-2.5 rounded-xl border border-amber-400/60 bg-slate-950 hover:bg-amber-500/20 p-2 text-left cursor-pointer"
                              >
                                <div
                                  className="w-20 shrink-0 aspect-[320/208] rounded-md"
                                  style={
                                    getWonderCssStyle(ws.wonderId) ?? undefined
                                  }
                                />
                                <div>
                                  <div className="text-xs font-black text-amber-200">
                                    {wDef.nameVi}
                                  </div>
                                  <div className="text-[10px] text-slate-300">
                                    {wDef.summaryVi}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  }
                  if (p.kind === "ra") {
                    const oppUnbuilt = oppPlayer.wonders.filter(
                      (w) => !w.built && !w.discardedByLimit
                    );
                    return (
                      <>
                        <h2 className="text-base font-black text-amber-300">
                          Thần Ra — Cướp 1 Kỳ Quan Chưa Xây Của Đối Thủ
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {oppUnbuilt.map((ws) => {
                            const wDef = ALL_WONDERS_BY_ID[ws.wonderId];
                            if (!wDef) return null;
                            return (
                              <button
                                key={ws.wonderId}
                                type="button"
                                disabled={!view.isMyTurn || busy}
                                onClick={() =>
                                  dispatch({
                                    type: "RESOLVE_DIVINITY_EFFECT",
                                    wonderId: ws.wonderId,
                                  })
                                }
                                className="flex items-center gap-2.5 rounded-xl border border-amber-400/60 bg-slate-950 hover:bg-amber-500/20 p-2 text-left cursor-pointer"
                              >
                                <div
                                  className="w-20 shrink-0 aspect-[320/208] rounded-md"
                                  style={
                                    getWonderCssStyle(ws.wonderId) ?? undefined
                                  }
                                />
                                <div>
                                  <div className="text-xs font-black text-amber-200">
                                    {wDef.nameVi}
                                  </div>
                                  <div className="text-[10px] text-slate-300">
                                    {wDef.summaryVi}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  }
                  if (p.kind === "neptune") {
                    const labels: Record<MilitaryTokenKey, string> = {
                      s1_2: `Token -2 xu bên ${view.players[0].displayName}`,
                      s1_5: `Token -5 xu bên ${view.players[0].displayName}`,
                      s2_2: `Token -2 xu bên ${view.players[1].displayName}`,
                      s2_5: `Token -5 xu bên ${view.players[1].displayName}`,
                    };
                    return (
                      <>
                        <h2 className="text-base font-black text-rose-300">
                          Thần Biển Neptune — Kích Hoạt Hoặc Gỡ Bỏ 1 Token Quân Sự
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {p.tokens.map((tk) => (
                            <button
                              key={tk}
                              type="button"
                              disabled={!view.isMyTurn || busy}
                              onClick={() =>
                                dispatch({
                                  type: "RESOLVE_DIVINITY_EFFECT",
                                  militaryToken: tk,
                                })
                              }
                              className="rounded-xl border border-rose-500/60 bg-slate-950 hover:bg-rose-500/20 p-3 text-left text-xs font-black text-rose-200 cursor-pointer"
                            >
                              {labels[tk]}
                            </button>
                          ))}
                        </div>
                      </>
                    );
                  }
                  // gate / divine_theater
                  return (
                    <>
                      <h2 className="text-base font-black text-purple-200">
                        {p.kind === "gate"
                          ? "Cánh Cổng Thần Giới — Triệu Hồi Miễn Phí 1 Vị Thần"
                          : "Nhà Hát Thần Linh — Triệu Hồi Miễn Phí 1 Vị Thần"}
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {p.divinities.map((did) => {
                          const def = ALL_DIVINITIES_BY_ID[did];
                          return (
                            <button
                              key={did}
                              type="button"
                              disabled={!view.isMyTurn || busy}
                              onClick={() =>
                                dispatch({
                                  type: "RESOLVE_DIVINITY_EFFECT",
                                  divinityId: did,
                                })
                              }
                              className="flex items-start gap-2.5 rounded-xl border border-purple-400/55 bg-slate-950 hover:bg-purple-500/20 p-2.5 text-left cursor-pointer"
                            >
                              <div
                                className="w-14 shrink-0 aspect-[144/256] rounded-md border border-slate-950"
                                style={getDivinityCssStyle(did)}
                              />
                              <div>
                                <div className="text-xs font-black text-amber-200">
                                  {def.nameVi}
                                </div>
                                <div className="text-[11px] text-slate-200 mt-0.5 leading-snug">
                                  {def.summaryVi}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          )}

        {/* ============================================================== */}
        {/* WONDER DRAFT OVERLAY MODAL                                     */}
        {/* ============================================================== */}
        {!isLobby && view && view.step === "WonderDraftStep" && (
          <div className="absolute inset-0 z-30 bg-slate-950/78 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
            <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-400/70 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-2.5 sm:space-y-3 [@media(max-height:500px)]:space-y-2 max-h-[90dvh] overflow-y-auto">
              <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-2">
                <div>
                  <h2 className="text-base font-black text-amber-300">
                    Chọn Kỳ Quan — Vòng Draft {view.draftBatch}/2
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {view.isMyTurn
                      ? `Đến lượt bạn chọn ${view.draftPicksLeftInTurn} Kỳ Quan!`
                      : `Đang chờ ${
                          view.players.find((p) => p.seatNo === view.activeSeatNo)
                            ?.displayName ?? "đối thủ"
                        } chọn Kỳ Quan...`}
                  </p>
                </div>
                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-black text-amber-200">
                  Còn {view.draftOffer.length} Kỳ Quan
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {view.draftOffer.map((wid) => {
                  const wDef = ALL_WONDERS_BY_ID[wid];
                  if (!wDef) return null;
                  return (
                    <button
                      key={wid}
                      type="button"
                      disabled={!view.isMyTurn || busy}
                      onClick={() =>
                        dispatch({ type: "DRAFT_WONDER", wonderId: wid })
                      }
                      className="group rounded-xl border-2 border-amber-500/50 bg-slate-950/90 hover:border-amber-300 hover:bg-amber-500/15 disabled:opacity-60 p-2.5 text-left transition cursor-pointer disabled:cursor-default space-y-2"
                    >
                      <div className="relative w-full aspect-[320/208] rounded-lg overflow-hidden border-2 border-slate-950 shadow-lg">
                        <div
                          className="w-full h-full transition-transform duration-200 group-hover:scale-[1.03]"
                          style={getWonderCssStyle(wid) ?? undefined}
                        />
                        <div className="absolute inset-x-0 bottom-[6%] flex justify-center pointer-events-none">
                          <span className="text-[11px] font-black text-slate-900 tracking-tight">
                            {wDef.nameVi}
                          </span>
                        </div>
                      </div>
                      <div className="px-0.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-amber-200">
                            {wDef.nameVi}
                          </span>
                          <span className="text-[10px] font-bold text-amber-300/90">
                            {formatCostVi(wDef.cost)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-200 leading-snug">
                          {wDef.summaryVi}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800 text-[11px]">
                {view.players.map((pl) => (
                  <div
                    key={pl.seatNo}
                    className="rounded-xl bg-slate-950/70 border border-slate-800 p-2"
                  >
                    <div className="font-extrabold text-slate-200 mb-1">
                      {pl.displayName} ({pl.wonders.length}/4)
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {pl.wonders.map((ws) => (
                        <span
                          key={ws.wonderId}
                          className="rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-200"
                        >
                          {ALL_WONDERS_BY_ID[ws.wonderId]?.nameVi}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PROGRESS TOKEN & GREAT LIBRARY MODALS                          */}
        {/* ============================================================== */}
        {!isLobby &&
          view &&
          (view.step === "ChooseProgressTokenStep" ||
            view.step === "GreatLibraryStep") && (
            <div className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
              <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-emerald-400/75 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-2.5 sm:space-y-3">
                <h2 className="text-base font-black text-emerald-300">
                  {view.step === "GreatLibraryStep"
                    ? "Đại Thư Viện Alexandria — Chọn 1 trong 3 Token Tiến Bộ"
                    : "Ghép Cặp Khoa Học — Chọn 1 Token Tiến Bộ"}
                </h2>
                <p className="text-xs text-slate-300">
                  {view.isMyTurn
                    ? "Hãy chọn 1 Token Tiến Bộ để nhận sức mạnh vĩnh viễn cho thành phố:"
                    : "Đang chờ đối thủ chọn Token Tiến Bộ..."}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(view.step === "GreatLibraryStep"
                    ? view.libraryOffer
                    : view.boardProgressTokens
                  ).map((tid) => {
                    const def = ALL_PROGRESS_TOKENS_BY_ID[tid];
                    if (!def) return null;
                    return (
                      <button
                        key={tid}
                        type="button"
                        disabled={!view.isMyTurn || busy}
                        onClick={() =>
                          dispatch({
                            type:
                              view.step === "GreatLibraryStep"
                                ? "PICK_LIBRARY_TOKEN"
                                : "PICK_PROGRESS_TOKEN",
                            tokenId: tid,
                          })
                        }
                        className="flex items-center gap-3 rounded-xl border border-emerald-500/50 bg-slate-950/90 hover:bg-emerald-500/20 disabled:opacity-55 p-2.5 text-left transition cursor-pointer"
                      >
                        <div
                          className="w-14 h-14 shrink-0 rounded-full drop-shadow-md"
                          style={getProgressTokenCssStyle(tid)}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-black text-emerald-200">
                            {def.nameVi}{" "}
                            <span className="text-[11px] font-normal text-slate-400">
                              ({def.name})
                            </span>
                          </div>
                          <div className="text-xs text-slate-200 mt-0.5 leading-snug">
                            {def.summaryVi}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        {/* ============================================================== */}
        {/* MAUSOLEUM / HADES (BUILD FROM DISCARD) MODAL                   */}
        {/* ============================================================== */}
        {!isLobby && view && view.step === "MausoleumStep" && (
          <div className="absolute inset-0 z-30 bg-slate-950/78 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
            <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-purple-400/75 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-2.5 sm:space-y-3">
              <h2 className="text-base font-black text-purple-200">
                Xây Miễn Phí 1 Thẻ Từ Chồng Bài Bỏ
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {view.discardPile.map((cid, idx) => {
                  const card = ALL_CARDS_BY_ID[cid];
                  if (!card) return null;
                  return (
                    <button
                      key={`${cid}-${idx}`}
                      type="button"
                      disabled={!view.isMyTurn || busy}
                      onClick={() =>
                        dispatch({ type: "MAUSOLEUM_BUILD", cardId: cid })
                      }
                      className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-950/90 hover:border-purple-400 p-2 text-left transition cursor-pointer"
                    >
                      <div
                        className="w-11 shrink-0 aspect-[144/222] rounded-md border border-slate-950 shadow"
                        style={getBuildingCardCssStyle(cid) ?? undefined}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-amber-200">
                          {card.nameVi}
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          {describeCardEffectVi(card)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* DESTROY OPPONENT BROWN/GREY CARD MODAL                         */}
        {/* ============================================================== */}
        {!isLobby && view && view.step === "DestroyCardStep" && oppPlayer && (
          <div className="absolute inset-0 z-30 bg-slate-950/78 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
            <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-rose-400/75 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-2.5 sm:space-y-3">
              <h2 className="text-base font-black text-rose-300">
                Phá Hủy 1 Thẻ{" "}
                {view.destroyTargetColor === "brown"
                  ? "Nâu (Nguyên Liệu Thô)"
                  : "Xám (Hàng Thủ Công)"}{" "}
                Của Đối Thủ
              </h2>
              <div className="grid grid-cols-1 gap-2">
                {oppPlayer.cards
                  .filter(
                    (cid) =>
                      ALL_CARDS_BY_ID[cid]?.color === view.destroyTargetColor
                  )
                  .map((cid, idx) => {
                    const card = ALL_CARDS_BY_ID[cid];
                    if (!card) return null;
                    return (
                      <button
                        key={`${cid}-${idx}`}
                        type="button"
                        disabled={!view.isMyTurn || busy}
                        onClick={() =>
                          dispatch({
                            type: "DESTROY_OPPONENT_CARD",
                            cardId: cid,
                          })
                        }
                        className="flex items-center gap-2.5 rounded-xl border border-rose-500/50 bg-slate-950/90 hover:bg-rose-500/20 p-2.5 text-left transition cursor-pointer"
                      >
                        <div
                          className="w-11 shrink-0 aspect-[144/222] rounded-md border border-slate-950 shadow"
                          style={getBuildingCardCssStyle(cid) ?? undefined}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-black text-rose-200">
                            {card.nameVi}
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5">
                            {describeCardEffectVi(card)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* CHOOSE NEXT AGE STARTER MODAL                                  */}
        {/* ============================================================== */}
        {!isLobby && view && view.step === "ChooseAgeStarterStep" && (
          <div className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
            <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/75 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-2.5 sm:space-y-3 text-center">
              <h2 className="text-base font-black text-amber-300">
                Bước Sang Kỷ Nguyên {view.age === 2 ? "II" : "III"}
              </h2>
              <p className="text-xs text-slate-300">
                {view.isMyTurn
                  ? "Bạn có quyền quyết định ai đi lượt đầu tiên của Kỷ Nguyên mới:"
                  : "Đang chờ đối thủ quyết định ai đi trước Kỷ Nguyên mới..."}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {view.players.map((pl) => (
                  <button
                    key={pl.seatNo}
                    type="button"
                    disabled={!view.isMyTurn || busy}
                    onClick={() =>
                      dispatch({
                        type: "CHOOSE_AGE_STARTER",
                        starterSeatNo: pl.seatNo,
                      })
                    }
                    className="rounded-xl border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/30 disabled:opacity-50 py-3 px-2 text-xs font-black text-amber-200 transition cursor-pointer"
                  >
                    {pl.displayName} đi trước
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* CITY, WONDERS & DISCARD INSPECTOR DRAWER                       */}
        {/* ============================================================== */}
        {!isLobby && view && cityDrawerOpen && (
          <div
            onClick={() => setCityDrawerOpen(false)}
            className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-3"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-400/50 bg-slate-900/96 p-3 sm:p-4 [@media(max-height:500px)]:p-2.5 shadow-2xl space-y-3 sm:space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-700 pb-2">
                <span className="font-black text-sm text-amber-300">
                  Thành Phố, Kỳ Quan & Chồng Bài Bỏ ({view.discardPile.length})
                </span>
                <button
                  type="button"
                  onClick={() => setCityDrawerOpen(false)}
                  className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  Đóng ✕
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {view.players.map((pl, idx) => (
                  <div
                    key={pl.seatNo}
                    className="rounded-xl border border-slate-700 bg-slate-950/80 p-2.5 sm:p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-amber-200">
                        {pl.displayName}
                      </span>
                      <span className="font-mono font-bold text-slate-300">
                        {pl.coins}
                        {pl.astarteCoins > 0 ? `+${pl.astarteCoins}*` : ""} xu •{" "}
                        {view.liveScores[idx].total} ĐV
                      </span>
                    </div>

                    {/* Wonders Roster (especially helpful in Portrait where Opponent Wonders aren't shown on canvas) */}
                    <div className="space-y-1">
                      <div className="font-extrabold text-[10px] uppercase tracking-wider text-amber-300/90">
                        Kỳ Quan ({pl.wonders.filter((w) => w.built).length}/{pl.wonders.length})
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {pl.wonders.map((ws) => {
                          const wDef = ALL_WONDERS_BY_ID[ws.wonderId];
                          if (!wDef) return null;
                          return (
                            <div
                              key={ws.wonderId}
                              className={`flex items-center gap-1.5 rounded-lg border p-1 ${
                                ws.built
                                  ? "border-amber-400/60 bg-amber-500/12"
                                  : ws.discardedByLimit
                                    ? "border-slate-800 bg-slate-900/50 opacity-50"
                                    : "border-slate-700/80 bg-slate-900/75"
                              }`}
                            >
                              <div
                                className="w-11 shrink-0 aspect-[320/208] rounded border border-slate-950"
                                style={getWonderCssStyle(ws.wonderId) ?? undefined}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-[10px] font-black text-amber-100 truncate">
                                  {wDef.nameVi}
                                </div>
                                <div className="text-[9px] font-bold mt-0.5">
                                  {ws.built ? (
                                    <span className="text-amber-300">ĐÃ XÂY</span>
                                  ) : ws.discardedByLimit ? (
                                    <span className="text-rose-300">ĐÃ LOẠI</span>
                                  ) : (
                                    <span className="text-slate-400">{formatCostVi(wDef.cost)}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Owned Progress Tokens */}
                    {pl.progressTokens.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pl.progressTokens.map((tid) => {
                          const pDef = ALL_PROGRESS_TOKENS_BY_ID[tid];
                          return (
                            <div
                              key={tid}
                              title={pDef.summaryVi}
                              className="flex items-center gap-1 rounded-full border border-emerald-500/50 bg-emerald-950/80 px-2 py-0.5 text-[10px] font-bold text-emerald-200"
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0"
                                style={getProgressTokenCssStyle(tid)}
                              />
                              <span>{pDef.nameVi}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {view.config.pantheon &&
                      (pl.mythologyTokens.length > 0 ||
                        pl.offeringTokens.length > 0 ||
                        pl.activatedDivinities.length > 0) && (
                        <div className="flex flex-wrap gap-1 text-[10px]">
                          {pl.mythologyTokens.map((m, mi) => (
                            <span
                              key={`${m}-${mi}`}
                              className="rounded px-1.5 py-0.5 font-bold text-white"
                              style={{ backgroundColor: MYTHOLOGY_META[m].color }}
                            >
                              TT {MYTHOLOGY_META[m].shortVi}
                            </span>
                          ))}
                          {pl.offeringTokens.map((o, oi) => (
                            <span
                              key={`o-${oi}`}
                              className="rounded bg-amber-600/80 px-1.5 py-0.5 font-bold text-white"
                            >
                              Cúng -{o}xu
                            </span>
                          ))}
                          {pl.activatedDivinities.map((d, di) => (
                            <span
                              key={`${d}-${di}`}
                              className="rounded bg-purple-700/80 px-1.5 py-0.5 font-bold text-purple-100"
                            >
                              {ALL_DIVINITIES_BY_ID[d]?.nameVi}
                            </span>
                          ))}
                        </div>
                      )}
                    {/* Science Symbols Breakdown */}
                    {(() => {
                      const sciCounts = getPlayerScienceCounts(pl);
                      const ownedSyms = (
                        Object.keys(sciCounts) as ScienceSymbol[]
                      ).filter((sym) => sciCounts[sym] > 0);
                      return (
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                          <span className="font-bold text-emerald-300">
                            Khoa học ({countDistinctScience(pl)}/6):
                          </span>
                          {ownedSyms.length === 0 ? (
                            <span className="italic text-slate-500">Chưa có</span>
                          ) : (
                            ownedSyms.map((sym) => (
                              <span
                                key={sym}
                                className={`rounded px-1.5 py-0.5 font-extrabold ${
                                  sciCounts[sym] >= 2
                                    ? "border border-amber-300/70 bg-emerald-800 text-amber-200"
                                    : "border border-emerald-400/50 bg-emerald-950/90 text-emerald-200"
                                }`}
                              >
                                {SCIENCE_META[sym].nameVi} x{sciCounts[sym]}
                              </span>
                            ))
                          )}
                        </div>
                      );
                    })()}
                    <div className="flex flex-wrap gap-1">
                      {pl.cards.map((cid, ci) => {
                        const c = ALL_CARDS_BY_ID[cid];
                        if (!c) return null;
                        return (
                          <span
                            key={`${cid}-${ci}`}
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                            style={{
                              backgroundColor: CARD_COLOR_META[c.color].fill,
                            }}
                          >
                            {c.nameVi}
                            {c.science
                              ? ` (${SCIENCE_META[c.science].nameVi})`
                              : ""}
                          </span>
                        );
                      })}
                      {pl.cards.length === 0 && (
                        <span className="italic text-slate-500">
                          Chưa xây công trình nào.
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <div className="font-extrabold text-slate-300 mb-1.5">
                  Chồng Bài Bỏ ({view.discardPile.length} lá):
                </div>
                <div className="flex flex-wrap gap-1">
                  {view.discardPile.map((cid, i) => {
                    const c = ALL_CARDS_BY_ID[cid];
                    if (!c) return null;
                    return (
                      <span
                        key={`${cid}-${i}`}
                        className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200"
                      >
                        {c.nameVi}
                      </span>
                    );
                  })}
                  {view.discardPile.length === 0 && (
                    <span className="italic text-slate-500">Trống.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* END-OF-GAME VICTORY SCOREBOARD MODAL                           */}
        {/* ============================================================== */}
        {!isLobby && view && view.step === "GameOverStep" && view.finalScores && (
          <div className="absolute inset-0 z-30 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
            <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-slate-900/96 p-3.5 sm:p-5 [@media(max-height:500px)]:p-3 shadow-2xl space-y-3 sm:space-y-4">
              <div className="text-center space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-widest text-amber-400">
                  {view.victoryType === "military"
                    ? "THẮNG QUÂN SỰ TUYỆT ĐỐI"
                    : view.victoryType === "science"
                      ? "THẮNG KHOA HỌC TUYỆT ĐỐI"
                      : view.victoryType === "draw"
                        ? "HÒA TUYỆT ĐỐI"
                        : "THẮNG ĐIỂM DÂN SỰ"}
                </div>
                <h2 className="text-xl font-black text-white">
                  {view.winnerSeatNo !== null
                    ? `${
                        view.players.find((p) => p.seatNo === view.winnerSeatNo)
                          ?.displayName ?? "Người chiến thắng"
                      } Chiến Thắng!`
                    : "Hai Đế Chế Bất Phân Thắng Bại!"}
                </h2>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-700 text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-950 text-amber-300">
                    <tr>
                      <th className="px-3 py-2">Hạng Mục Điểm</th>
                      <th className="px-3 py-2 text-right">
                        {view.finalScores[0].displayName}
                      </th>
                      <th className="px-3 py-2 text-right">
                        {view.finalScores[1].displayName}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-slate-900/80 text-slate-200">
                    {(
                      [
                        ["Công Trình Xanh Dương", "blue"],
                        ["Công Trình Khoa Học", "green"],
                        ["Công Trình Thương Mại", "yellow"],
                        [
                          view.config.pantheon
                            ? "Đại Đền Thờ (5/12/21)"
                            : "Hội Phường (Guild)",
                          "purple",
                        ],
                        ["Kỳ Quan Đã Xây", "wonders"],
                        ["Token Tiến Bộ", "progress"],
                        ["Thần Linh Pantheon", "pantheon"],
                        ["Kho Bạc (1 ĐV / 3 xu)", "treasury"],
                        ["Thế Trận Quân Sự", "military"],
                      ] as const
                    ).map(([label, key]) => (
                      <tr key={key}>
                        <td className="px-3 py-1.5">{label}</td>
                        <td className="px-3 py-1.5 text-right font-mono font-bold">
                          {view.finalScores![0][key]}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono font-bold">
                          {view.finalScores![1][key]}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-amber-500/15 font-black text-amber-200">
                      <td className="px-3 py-2">TỔNG ĐIỂM VINH QUANG</td>
                      <td className="px-3 py-2 text-right font-mono text-sm">
                        {view.finalScores[0].total}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-sm">
                        {view.finalScores[1].total}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {snapshot?.isHost && (
                <SakugaButton
                  type="button"
                  preset="impact"
                  tone="kaiju-gold"
                  sfxWord="don"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "RESET_ROOM" })}
                  className="w-full min-h-[40px] !rounded-xl !border-[2px] py-2.5 text-xs font-black shadow-lg"
                >
                  Chơi Ván Mới (Quay Về Sảnh)
                </SakugaButton>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function SevenWondersDuelConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {}) as {
    draftMode?: SwdDraftMode;
    pantheon?: boolean;
    timers?: { turnSeconds?: number; draftSeconds?: number };
  };
  const draftMode: SwdDraftMode = cfg.draftMode === "random" ? "random" : "snake";
  const pantheon = cfg.pantheon !== false;
  const turnSeconds = cfg.timers?.turnSeconds ?? 90;
  const canEdit = Boolean(snapshot?.isHost && isLobby && !busy);

  return (
    <div className="space-y-3 text-xs text-slate-200">
      <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3 flex items-center justify-between gap-2">
        <div>
          <div className="font-extrabold text-purple-300">
            Bản Mở Rộng Pantheon
          </div>
          <div className="text-[11px] text-slate-400">
            Thêm 15 Thần Linh, Cánh Cổng Thần Giới, 5 Đại Đền Thờ, 2 Kỳ Quan & 3 Token Tiến Bộ mới.
          </div>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() =>
            void sendRoomAction({
              type: "UPDATE_CONFIG",
              config: { ...cfg, pantheon: !pantheon },
            })
          }
          className={`shrink-0 rounded-lg border px-3 py-1.5 font-black cursor-pointer disabled:cursor-default ${
            pantheon
              ? "border-purple-400 bg-purple-500/25 text-purple-200"
              : "border-slate-700 bg-slate-900 text-slate-300"
          }`}
        >
          {pantheon ? "Đang Bật" : "Đang Tắt"}
        </button>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3 space-y-2">
        <div className="font-extrabold text-amber-300">Chế Độ Draft Kỳ Quan</div>
        <div className="grid grid-cols-2 gap-2">
          {(["snake", "random"] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={!canEdit}
              onClick={() =>
                void sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: { ...cfg, draftMode: m },
                })
              }
              className={`rounded-lg border px-2.5 py-2 font-bold cursor-pointer disabled:cursor-default ${
                draftMode === m
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-slate-700 bg-slate-900 text-slate-300"
              }`}
            >
              {m === "snake" ? "Draft Chuẩn (1-2-1)" : "Chia Ngẫu Nhiên"}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-extrabold text-amber-300">Thời Gian Mỗi Lượt</span>
          <span className="font-mono font-bold text-amber-200">{turnSeconds}s</span>
        </div>
        <div className="flex gap-2">
          {[60, 90, 120, 180].map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit}
              onClick={() =>
                void sendRoomAction({
                  type: "UPDATE_CONFIG",
                  config: {
                    ...cfg,
                    timers: { ...(cfg.timers ?? {}), turnSeconds: sec },
                  },
                })
              }
              className={`flex-1 rounded-lg border py-1.5 font-mono font-bold cursor-pointer disabled:cursor-default ${
                turnSeconds === sec
                  ? "border-amber-400 bg-amber-500/20 text-amber-200"
                  : "border-slate-700 bg-slate-900 text-slate-300"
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

export function SevenWondersDuelRulesContent() {
  return (
    <div className="space-y-3 text-xs text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 space-y-1">
        <h3 className="font-black text-amber-300">1. Ba Con Đường Chiến Thắng</h3>
        <ul className="list-disc pl-4 space-y-1">
          <li>
            <strong>Thắng Quân Sự Tuyệt Đối:</strong> Đẩy quân Khiên về sát thủ đô đối phương (mốc ±9) để thắng ngay lập tức.
          </li>
          <li>
            <strong>Thắng Khoa Học Tuyệt Đối:</strong> Thu thập đủ <strong>6 biểu tượng Khoa Học khác nhau</strong> (gồm cả Cán Cân từ Luật Pháp / Ishtar & biểu tượng sao chép từ Nisaba).
          </li>
          <li>
            <strong>Thắng Điểm Dân Sự:</strong> Cộng tổng Điểm Vinh Quang sau hết Kỷ Nguyên III.
          </li>
        </ul>
      </div>

      <div className="rounded-xl border border-purple-500/40 bg-purple-500/10 p-3 space-y-1">
        <h3 className="font-black text-purple-300">2. Bản Mở Rộng Pantheon</h3>
        <ul className="list-disc pl-4 space-y-1">
          <li>
            <strong>Kỷ Nguyên I (Token Thần Thoại):</strong> 5 thẻ úp ở Hàng 4 mang Token Thần Thoại. Khi lật mở, bạn thu thập Token, bốc 2 vị Thần cùng thần thoại và bí mật đặt 1 vị vào 6 ô Đền Pantheon (giá triệu hồi bất đối xứng: 3–8 xu bên mình tương ứng 8–3 xu bên địch).
          </li>
          <li>
            <strong>Kỷ Nguyên II & III (Triệu Hồi Thần Linh):</strong> Toàn bộ Thần Linh lộ diện cùng <em>Cánh Cổng Thần Giới</em>. Thay vì lấy lá bài Kim Tự Tháp, bạn có thể trả xu (giảm bằng Token Cúng Tế & Thánh Điện Pantheon) để triệu hồi 1 vị Thần!
          </li>
          <li>
            <strong>Đại Đền Thờ (Kỷ Nguyên III):</strong> Thay thế Hội Phường; xây miễn phí nếu sở hữu Token Thần Thoại tương ứng và ghi <strong>5 / 12 / 21 ĐV</strong> cho 1 / 2 / 3 Đại Đền.
          </li>
        </ul>
      </div>
    </div>
  );
}
