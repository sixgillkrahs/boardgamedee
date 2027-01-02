"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  seaSaltPaperCartridge,
  type SSPCommand,
  type SSPConfig,
  type SSPPlayerView,
} from "@/cartridges/sea-salt-paper";
import { SeaSaltPaperCanvas } from "@/components/sea-salt-paper-canvas";
import {
  SharedLobbySidebar,
  SidebarDrawerButtons,
} from "./shared-lobby-sidebar";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const DEFAULT_CONFIG: SSPConfig = seaSaltPaperCartridge.defaultConfig(2);

export function SeaSaltPaperRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  sendRoomAction,
  setErrorMsg,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const view: SSPPlayerView | null = snapshot?.playerView
    ? (snapshot.playerView as SSPPlayerView)
    : null;
  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;

  const [selectedHandIndices, setSelectedHandIndices] = useState<number[]>([]);
  const [selectedPile, setSelectedPile] = useState<0 | 1>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!snapshot?.phaseDeadlineMs) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [snapshot?.phaseDeadlineMs]);

  const remainingSec = useMemo(() => {
    if (!snapshot?.phaseDeadlineMs) return null;
    return Math.max(0, Math.ceil((snapshot.phaseDeadlineMs - nowMs) / 1000));
  }, [snapshot?.phaseDeadlineMs, nowMs]);

  useEffect(() => {
    setSelectedHandIndices([]);
    setSelectedPile(0);
  }, [view?.roundNumber, view?.turnNumber, view?.phase]);

  const me = useMemo(() => {
    if (!view || viewerSeatNo === null) return null;
    return view.players.find((p) => p.seatNo === viewerSeatNo) ?? null;
  }, [view, viewerSeatNo]);

  const opponentSeatNo = useMemo(() => {
    if (!view || viewerSeatNo === null) return null;
    return view.players.find((p) => p.seatNo !== viewerSeatNo)?.seatNo ?? null;
  }, [view, viewerSeatNo]);

  const canAct =
    !isLobby &&
    !!view &&
    view.isMyTurn &&
    (view.phase === "drawing" ||
      view.phase === "playing" ||
      view.phase === "last_chance_turns");

  const dispatchCommand = async (command: SSPCommand) => {
    setErrorMsg(null);
    try {
      await sendRoomAction({ type: "MATCH_COMMAND", command });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Lệnh không thực hiện được.";
      setErrorMsg(msg);
    }
  };

  const handleDiscardPileClick = (pile: 0 | 1) => {
    if (!canAct || !view) return;
    setSelectedPile(pile);
    setErrorMsg(null);
  };

  const handleHandCardClick = (handIndex: number) => {
    if (!canAct || !view || busy || !me) return;
    const card = view.myHand[handIndex];
    if (!card) return;

    if (selectedHandIndices.includes(handIndex)) {
      setSelectedHandIndices(selectedHandIndices.filter((i) => i !== handIndex));
      setErrorMsg(null);
      return;
    }
    if (selectedHandIndices.length >= 2) return;

    const next = [...selectedHandIndices, handIndex];
    const otherCard = view.myHand[next[0]];
    if (!otherCard) return;

    const validPair =
      card.subtype === otherCard.subtype ||
      (card.subtype === "swimmer_shark" &&
        otherCard.subtype === "swimmer_shark");

    if (!validPair) {
      const msg = "Hai lá này không tạo thành cặp Duo hợp lệ.";
      setErrorMsg(msg);
      setSelectedHandIndices([handIndex]);
      return;
    }

    const effect: {
      discardPile?: 0 | 1;
      cardId?: string;
      targetSeatNo?: number;
    } = {};
    let blocked = false;
    if (card.subtype === "crab") {
      const pile = view.discardPiles[selectedPile];
      const topId = pile[pile.length - 1]?.id;
      if (!topId) {
        const msg = "Kho bãi từ bỏ đã chọn đang rỗng.";
        setErrorMsg(msg);
        setSelectedHandIndices([]);
        return;
      }
      effect.discardPile = selectedPile;
      effect.cardId = topId;
    } else if (card.subtype === "swimmer_shark") {
      const target = opponentSeatNo;
      if (target === null || target === viewerSeatNo) {
        const msg = "Không tìm thấy đối thủ để cướp bài.";
        setErrorMsg(msg);
        setSelectedHandIndices([]);
        return;
      }
      effect.targetSeatNo = target;
    }

    void dispatchCommand({
      type: "PLAY_DUO",
      cardIds: [otherCard.id, card.id] as [string, string],
      effect,
    });
    setSelectedHandIndices([]);
    setErrorMsg(null);
  };

  const handleDraw = (keepIndex: 0 | 1) => {
    if (!canAct || !view) return;
    void dispatchCommand({
      type: "DRAW_FROM_DECK",
      keepIndex,
      discardPile: selectedPile,
    });
  };

  const handleRescue = () => {
    if (!canAct || !view) return;
    void dispatchCommand({ type: "RESCUE_FROM_DISCARD", discardPile: selectedPile });
  };

  const handleEndRound = (choice: "stop" | "last_chance") => {
    if (!canAct || !view || view.phase !== "playing") return;
    void dispatchCommand({ type: "END_ROUND", choice });
  };

  const handleEndTurn = () => {
    if (!canAct || !view || view.phase !== "playing" && view.phase !== "last_chance_turns") return;
    void dispatchCommand({ type: "END_TURN" });
  };

  const handleStartNextRound = () => {
    if (!view) return;
    void dispatchCommand({ type: "START_NEXT_ROUND" });
  };

  const phaseLabel =
    view?.phase === "drawing" ? "RÚT BÀI"
      : view?.phase === "playing" ? "CHẠI ĐỘ"
        : view?.phase === "last_chance_turns" ? "LẦU CUỐI"
          : view?.phase === "round_over" ? "KẾT THÚC VÁN"
            : view?.phase === "match_over" ? "KẾT THÚC TRẬN"
              : "ĐANG CHỜ";

  return (
    <main className="relative flex-1 min-h-0 flex flex-col w-full gap-2 p-2 sm:p-2.5 overflow-hidden">
      <div className="flex min-h-0 flex-1 gap-2">
        <aside className="hidden w-64 shrink-0 flex-col gap-2 lg:flex">
          <SharedLobbySidebar
            snapshot={snapshot}
            busy={busy}
            title={isLobby ? "SÁO, MUỐI & GIẤY" : "Sảnh chờ Sáo, Muối & Giấy"}
            defaultRequirementHint="Cần 2–4 người chơi để bắt đầu ván Sáo, Muối & Giấy."
            sendRoomAction={sendRoomAction}
          />
          <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 [@media(max-height:500px)]:p-2 space-y-2 [@media(max-height:500px)]:space-y-1.5">
            <div className="font-bold text-cyan-300 text-[11px] uppercase tracking-wider mb-1">
              Thông tin bàn
            </div>
            {snapshot?.seats.map((seat) => (
              <div
                key={seat.seatNo}
                className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs"
              >
                <span className="font-mono text-[10px] font-bold text-slate-500">
                  #{seat.seatNo}
                </span>
                <span className="min-w-0 truncate text-slate-100">
                  {seat.displayName}
                </span>
                {seat.actorId === snapshot.room.hostActorId ? (
                  <span className="rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                    👑 Chủ
                  </span>
                ) : (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      seat.connected ? "bg-emerald-400" : "bg-slate-600"
                    }`}
                  />
                )}
              </div>
            ))}
            <div className="text-[11px] text-slate-400 text-center">
              2–4 người • 58 bài
            </div>
          </div>
          <SidebarDrawerButtons
            messagesCount={snapshot?.messages.length ?? 0}
            onOpenDrawer={onOpenDrawer}
          />
        </aside>

        <div className="relative flex-1 min-h-0 w-full overflow-hidden">
          <SeaSaltPaperCanvas
            mode={isLobby || !view ? "lobby" : "match"}
            view={view}
            viewerSeatNo={viewerSeatNo}
            soundEnabled={soundEnabled}
            selectedHandIndices={selectedHandIndices}
            selectedPile={selectedPile}
            canAct={canAct}
            onHandCardClick={handleHandCardClick}
            onDiscardPileClick={handleDiscardPileClick}
            onEndRound={handleEndRound}
            onEndTurn={handleEndTurn}
            onDraw={handleDraw}
            onRescue={handleRescue}
            onStartNextRound={handleStartNextRound}
          />

          {isLobby && snapshot?.viewerSeatNo === null && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-3 overflow-y-auto lg:hidden">
              <div className="w-full max-w-md rounded-2xl border-2 border-cyan-400/55 bg-slate-950/90 p-4 shadow-2xl space-y-3">
                <SharedLobbySidebar
                  snapshot={snapshot}
                  busy={busy}
                  title="SÁO, MUỐI & GIẤY"
                  defaultRequirementHint="Cần 2–4 người chơi để bắt đầu ván Sáo, Muối & Giấy."
                  sendRoomAction={sendRoomAction}
                />
                <div className="rounded-xl border border-cyan-500/20 bg-cyan-950/25 p-2.5 text-[11px] text-cyan-100/90 space-y-1 leading-relaxed">
                  <p className="font-bold text-cyan-300">Sáo, Muối & Giấy</p>
                  <p>
                    • 2–4 người chơi • Bộ bài 58 lá (4 Duo, 4 Thu thập, 4
                    Nhân số, 4 Thiên nga).
                  </p>
                  <p>
                    • Rút 2 bài, giữ 1, bỏ 1 vào 1 trong 2 kho bãi.
                  </p>
                  <p>
                    • Đặt cặp Duo để kích hoạt hiệu ứng; dừng ván khi có ≥ 7
                    điểm.
                  </p>
                </div>
                <SidebarDrawerButtons
                  messagesCount={snapshot?.messages.length ?? 0}
                  onOpenDrawer={onOpenDrawer}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {view && (
        <div className="shrink-0 rounded-2xl border border-cyan-500/35 bg-gradient-to-r from-[#072329] via-[#0f3a3e] to-[#072329] px-3 py-2 shadow-2xl [@media(max-height:500px)]:px-2 [@media(max-height:500px)]:py-1.5">
          <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-between gap-1.5">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-black border ${
                  canAct && view.isMyTurn
                    ? "bg-amber-400/20 border-amber-300/70 text-amber-200"
                    : "bg-slate-900/80 border-slate-700 text-slate-300"
                }`}
              >
                {view.phase === "match_over"
                  ? "Kết thúc"
                  : view.phase === "round_over"
                    ? `Tổng kết Ván ${view.roundNumber}`
                    : view.isMyTurn
                      ? `Lượt bạn • V${view.roundNumber} L${view.turnNumber}`
                      : `Đang chờ ${
                          view.players.find(
                            (p) => p.seatNo === view.activeSeatNo
                          )?.displayName ?? "đối thủ"
                        }`}
              </span>
              {remainingSec !== null &&
                (view.phase === "playing" ||
                  view.phase === "last_chance_turns") && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-mono font-black border ${
                      remainingSec <= 10
                        ? "bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse"
                        : "bg-cyan-500/15 border-cyan-400/40 text-cyan-200"
                    }`}
                  >
                    {remainingSec}s
                  </span>
                )}
              {me && (
                <>
                  <span className="rounded-full bg-cyan-500/20 border border-cyan-400/45 px-2 py-0.5 text-[11px] font-mono font-black text-cyan-200">
                    {me.totalScore}₹ • Ván {view.myRoundPoints}
                  </span>
                  <span className="hidden sm:inline rounded-full bg-black/40 border border-cyan-400/25 px-2 py-0.5 text-[11px] font-bold text-cyan-100/90">
                    Tay {view.myHand.length} • Đuo {view.myPlayedDuos.length}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-end min-w-0">
              {([0, 1] as const).map((i) => (
                <button
                  key={i}
                  type="button"
                  disabled={busy || !canAct}
                  onClick={() => handleDiscardPileClick(i)}
                  className={`rounded-xl border px-2 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50 transition ${
                    selectedPile === i
                      ? "border-cyan-400 bg-cyan-500/25 text-cyan-100 shadow"
                      : "border-slate-700 bg-slate-900/80 text-slate-300 hover:border-cyan-500"
                  }`}
                >
                  Kho bãi {i + 1}
                </button>
              ))}
              {(view.phase === "drawing" ||
                view.phase === "playing" ||
                view.phase === "last_chance_turns") && (
                <>
                  <button
                    type="button"
                    disabled={busy || !canAct}
                    onClick={() => handleDraw(0)}
                    className="rounded-xl border border-cyan-400 bg-cyan-500/20 hover:bg-cyan-500/30 px-2.5 py-1.5 text-xs font-bold text-cyan-200 cursor-pointer transition disabled:opacity-50"
                  >
                    Rút & giữ lá 1
                  </button>
                  <button
                    type="button"
                    disabled={busy || !canAct}
                    onClick={() => handleDraw(1)}
                    className="rounded-xl border border-cyan-400 bg-cyan-500/20 hover:bg-cyan-500/30 px-2.5 py-1.5 text-xs font-bold text-cyan-200 cursor-pointer transition disabled:opacity-50"
                  >
                    Rút & giữ lá 2
                  </button>
                  <button
                    type="button"
                    disabled={busy || !canAct}
                    onClick={handleRescue}
                    className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 hover:bg-emerald-950/60 px-2 py-1.5 text-xs font-bold text-emerald-300 cursor-pointer transition disabled:opacity-50"
                  >
                    Lấy từ kho bãi
                  </button>
                </>
              )}

              <span className="hidden sm:inline text-[11px] text-cyan-200/90">
                Chọn 2 lá cùng bộ để đặt Duo
              </span>

              {view.canEndRound && view.isMyTurn && view.phase === "playing" && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleEndRound("stop")}
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-50"
                  >
                    STOP (tính điểm)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleEndRound("last_chance")}
                    className="rounded-xl bg-gradient-to-r from-purple-400 to-rose-500 hover:from-purple-300 hover:to-rose-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-50"
                  >
                    LAST CHANCE
                  </button>
                </>
              )}

              {view.isMyTurn &&
                (view.phase === "playing" || view.phase === "last_chance_turns") && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleEndTurn}
                    className="rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 px-2.5 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-50"
                  >
                    {view.phase === "last_chance_turns"
                      ? "Kết thúc lượt cuối"
                      : "Kết thúc lượt"}
                  </button>
                )}

              {view.phase === "round_over" && view.isMyTurn && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStartNextRound}
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer transition disabled:opacity-50"
                >
                  Tiếp theo (bắt đầu ván mới)
                </button>
              )}

              {view.phase === "match_over" && (
                <>
                  <div className="flex items-center gap-1 text-[11px] font-bold text-amber-300 shrink-0">
                    Trận này kết thúc:{" "}
                    <span className="truncate">
                      {view.winnerSeatNo !== null
                        ? view.players.find(
                            (p) => p.seatNo === view.winnerSeatNo
                          )?.displayName ?? "—"
                        : "—"}
                    </span>
                    thắng
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStartNextRound}
                    className="rounded-xl border border-amber-300 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-1.5 text-xs font-bold text-amber-300 cursor-pointer transition disabled:opacity-50"
                  >
                    Chơi lại
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export function SeaSaltPaperConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg =
    (snapshot?.room.config ?? DEFAULT_CONFIG) as SSPConfig;
  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const updateCfg = (patch: Partial<SSPConfig>) => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...patch },
    });
  };

  return (
    <div className="space-y-4 text-xs text-slate-200">
      <div className="space-y-2">
        <label className="block font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
          Số Người Chơi
        </label>
        <div className="grid grid-cols-3 gap-2">
          {([2, 3, 4] as const).map((mp) => (
            <button
              key={mp}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => updateCfg({ maxPlayers: mp })}
              className={`rounded-xl border px-2.5 py-2 font-bold cursor-pointer disabled:opacity-60 ${
                cfg.maxPlayers === mp
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                  : "border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500"
              }`}
            >
              {mp} người
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
          Đồng Hồ Mỗi Lượt
        </label>
        <div className="grid grid-cols-3 gap-2">
          {([0, 45, 60] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => updateCfg({ turnTimerSeconds: sec })}
              className={`rounded-xl border px-2 py-2 font-bold cursor-pointer disabled:opacity-60 ${
                cfg.turnTimerSeconds === sec
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                  : "border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500"
              }`}
            >
              {sec === 0 ? "Không giới hạn" : `${sec} giây`}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 space-y-1.5">
        <div className="font-bold text-cyan-300 text-[11px] uppercase tracking-wider mb-1">
          Mẹo nhanh
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed">
          Rút 2 bài, giữ 1, bỏ 1 vào kho bãi 1 hoặc 2. Đặt cặp Duo cùng bộ (hoặc
          2 Cá Mập) để kích hoạt hiệu ứng: Còng lấy từ kho bãi, Tàu chơi thêm
          lượt, Cá rút thêm 1 lá, Cá Mập cướp đối thủ. Dừng ván khi có ít nhất 7
          điểm.
        </p>
      </div>
    </div>
  );
}

export function SeaSaltPaperRulesContent() {
  return (
    <div className="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
        <h4 className="font-black text-cyan-300 mb-1">1. Mục tiêu trò chơi</h4>
        <p>
          2–4 người chơi thu thập bộ bài biển, đặt cặp Duo để kích hoạt hiệu ứng,
          và chọn đúng lúc kết thúc ván. Đạt{" "}
          <strong>40/35/30 điểm</strong> với 2/3/4 người sẽ thắng; đặt đủ{" "}
          <strong>4 Thiên nga</strong> trước mặt là thắng tức thì.
        </p>
      </div>

      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
        <h4 className="font-black text-cyan-300 mb-1.5">
          2. Bộ bài 58 lá & thành phần
        </h4>
        <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
          <li>Còng (8 lá), Tàu (8 lá), Cá (8 cá), Cá Mập & Ngư Sư (6 lá): 4 bộ Duo.</li>
          <li>Vỏ (6 lá), Bạch Tuộc (5 lá), Penguin (3 lá), Thuyền Viên (2 lá): 4 bộ Thu thập.</li>
          <li>Hải Lan (2 lá), Cá Vành (2 lá), Đoàn Penguin (2 lá), Đô Đốc (2 lá): 4 bộ Nhân số.</li>
          <li>Thiên nga (4 lá): 4 lá trước mặt thắng tức thì.</li>
        </ul>
      </div>

      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
        <h4 className="font-black text-cyan-300 mb-1.5">3. Lượt chơi</h4>
        <ol className="space-y-1.5 list-decimal pl-4 text-xs text-slate-300">
          <li>
            <strong>Rút bài:</strong> Rút 2 bài từ chồng, giữ 1 lá, bỏ 1 lá vào
            1 trong 2 kho bãi từ bỏ.
          </li>
          <li>
            <strong>Lấy từ kho bãi:</strong> Lấy bài trên cùng của 1 kho bãi từ
            bỏ.
          </li>
          <li>
            <strong>Đặt Duo:</strong> Khi có 2 lá cùng bộ (hoặc 2 Cá Mập) trên
            tay, đặt cặp Duo ra trước mặt để kích hoạt hiệu ứng.
          </li>
        </ol>
      </div>

      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
        <h4 className="font-black text-cyan-300 mb-1.5">4. Hiệu ứng Duo</h4>
        <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
          <li><strong>Còng:</strong> lấy 1 bài từ 1 kho bãi từ bỏ đã chọn.</li>
          <li><strong>Tàu:</strong> chơi thêm 1 lượt ngay.</li>
          <li><strong>Cá:</strong> rút thêm 1 bài từ chồng vào tay.</li>
          <li>
            <strong>Cá Mập / Ngư Sư:</strong> cướp ngẫu nhiên 1 bài từ tay một
            đối thủ.
          </li>
        </ul>
      </div>

      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
        <h4 className="font-black text-cyan-300 mb-1.5">5. Kết thúc ván & điểm</h4>
        <p className="text-xs text-slate-300">
          Khi tay bài + cặp Duo đã đặt đạt ít nhất <strong>7 điểm</strong>, có
          thể <strong>STOP</strong> (mọi người tính điểm) hoặc <strong>LAST
          CHANCE</strong> (đối thủ mỗi người 1 lượt cuối; người báo cược thắng
          cộng điểm ván + màu bonus, thua chỉ cộng màu bonus).
        </p>
        <p className="text-xs text-slate-300">
          Màu bonus = 1 điểm mỗi lá của màu phổ biến nhất. Thu thập: Vỏ 0/0/2/4/6/8/10,
          Bạch Tuộc 0/0/3/6/9/12, Penguin 0/1/3/5, Thuyền Viên 0/0/5 (theo số
          lá). Nhân số: Hải Lan mỗi Tàu, Cá Vành mỗi Cá, Đoàn Penguin mỗi Penguin
          ×2, Đô Đốc mỗi Thuyền Viên ×3. Thiên nga: 1 điểm mỗi lá của màu tiếp
          theo phổ biến nhất (không lặp màu).
        </p>
      </div>

      <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
        <h4 className="font-black text-cyan-300 mb-1.5">6. Thắng chung cuộc</h4>
        <p className="text-xs text-slate-300">
          Người đạt <strong>40 điểm (2 người)</strong>, <strong>35 điểm (3
          người)</strong> hoặc <strong>30 điểm (4 người)</strong> trước sẽ thắng
          trận.
        </p>
      </div>
    </div>
  );
}