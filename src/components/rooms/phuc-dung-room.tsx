"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  PhucDungCanvas,
  type PhucDungTourAnchors,
} from "@/components/phuc-dung-canvas";
import { PhucDungTour } from "@/components/rooms/phuc-dung-tour";
import {
  ACTION_LABEL_VI,
  PHUC_DUNG_ACHIEVEMENT_COLUMNS,
  PHUC_DUNG_CONSTRUCTION_TILES,
  PHUC_DUNG_DEVELOPMENT_ROWS,
  PHUC_DUNG_EVENTS,
  PHUC_DUNG_EXECUTIVE_SPACES,
  PHUC_DUNG_MANAGER_CARDS,
  PHUC_DUNG_PLAYER_COLORS,
  PHUC_DUNG_REPUTATION_TRACK,
  PHUC_DUNG_SPRITE_MANIFEST,
  type AchievementColumnId,
  type DevelopmentRewardType,
  type GateId,
  type PhucDungCommand,
  type PhucDungConfig,
  type PhucDungPlayerView,
  type WorkshopId,
} from "@/cartridges/phuc-dung";
import type { LobbySeatItem } from "@/components/werewolf-canvas";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const TILE_BY_ID = new Map(
  PHUC_DUNG_CONSTRUCTION_TILES.map((t) => [t.id, t])
);
const MANAGER_BY_ID = new Map(PHUC_DUNG_MANAGER_CARDS.map((c) => [c.id, c]));
const EVENT_BY_ID = new Map(PHUC_DUNG_EVENTS.map((e) => [e.id, e]));
const COLOR_BY_ID = new Map(PHUC_DUNG_PLAYER_COLORS.map((c) => [c.id, c]));

const REWARD_LABEL_VI: Record<DevelopmentRewardType, string> = {
  manager: "🃏 Rút 1 Thẻ Quản Lý",
  manager_2: "🃏🃏 Rút 2 Thẻ Quản Lý",
  rep_up: "⭐ Tăng +1 Danh Tiếng",
  breakthrough: "⚡ Đột Phá (bỏ qua màu gốm)",
  swap_workers: "🔄 Hoán Đổi 2 Nhân Công",
  move_or_recall_worker: "🚶 Điều Chuyển / Thu Hồi Quân",
};

function SpriteCard({
  sheetUrl,
  index,
  cols,
  rows,
  className = "",
  title,
}: {
  sheetUrl: string;
  index: number;
  cols: number;
  rows: number;
  className?: string;
  title?: string;
}) {
  const col = index % cols;
  const row = Math.floor(index / cols);
  const posX = cols > 1 ? (col / (cols - 1)) * 100 : 0;
  const posY = rows > 1 ? (row / (rows - 1)) * 100 : 0;
  return (
    <div
      title={title}
      className={`bg-no-repeat overflow-hidden ${className}`}
      style={{
        backgroundImage: `url(${sheetUrl})`,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    />
  );
}

export function PhucDungRoom({
  snapshot,
  isLobby,
  busy,
  isExpanded = false,
  sendRoomAction,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const view = useMemo(
    () =>
      !isLobby && snapshot?.playerView
        ? (snapshot.playerView as PhucDungPlayerView)
        : null,
    [isLobby, snapshot]
  );

  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const tourAnchorsRef = useRef<PhucDungTourAnchors>({});
  const [tourOpen, setTourOpen] = useState(false);
  const [matOpen, setMatOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [inspectTileId, setInspectTileId] = useState<number | null>(null);
  const [inspectManagerId, setInspectManagerId] = useState<number | null>(null);
  const [deployWithArtisan, setDeployWithArtisan] = useState(false);
  const [swapSelection, setSwapSelection] = useState<string[]>([]);
  const [moveWorkerId, setMoveWorkerId] = useState<string | null>(null);
  const [keepSelection, setKeepSelection] = useState<string[]>([]);

  const dispatchCommand = (cmd: PhucDungCommand) => {
    void sendRoomAction({ type: "MATCH_COMMAND", command: cmd });
  };

  const seats = snapshot?.seats ?? [];
  const lobbySeats: LobbySeatItem[] = seats.map((s) => ({
    seatNo: s.seatNo,
    actorId: s.actorId,
    displayName: s.displayName,
    avatarSeed: s.avatarSeed,
    isBot: s.isBot,
    connected: s.connected,
  }));
  const roomCfg = (snapshot?.room.config ?? {
    setupMode: "standard",
  }) as PhucDungConfig;

  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;
  const activeEvent = view
    ? (EVENT_BY_ID.get(view.activeEventId) ?? PHUC_DUNG_EVENTS[0])
    : PHUC_DUNG_EVENTS[0];
  const isMyTurn = Boolean(
    view && viewerSeatNo !== null && view.activeSeatNo === viewerSeatNo
  );
  const myPlayer = useMemo(
    () =>
      view && viewerSeatNo !== null
        ? (view.players.find((p) => p.seatNo === viewerSeatNo) ?? null)
        : null,
    [view, viewerSeatNo]
  );

  const boardWorkers = useMemo(() => {
    if (!view) return [];
    const list: Array<{
      id: string;
      ownerSeatNo: number;
      isArtisan: boolean;
      isGate: boolean;
      locLabel: string;
    }> = [];
    for (const gate of view.gates) {
      gate.entrance.forEach((w) =>
        list.push({ ...w, isGate: true, locLabel: `${gate.labelVi} (Cổng)` })
      );
      gate.collaborated.forEach((w) =>
        list.push({ ...w, isGate: true, locLabel: `${gate.labelVi} (Hợp tác)` })
      );
    }
    for (const pl of view.players) {
      pl.executiveWorkers.forEach((w) =>
        list.push({ ...w, isGate: false, locLabel: `Ban Điều Hành (${pl.displayName})` })
      );
    }
    return list;
  }, [view]);

  const heightCls = isExpanded ? "h-[100dvh]" : "h-[calc(100dvh-52px)]";

  return (
    <main
      className={`relative w-full ${heightCls} min-h-0 flex flex-col overflow-hidden bg-stone-950 text-amber-50`}
    >
      {/* Top HUD Bar */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 [@media(max-height:500px)]:py-1 border-b border-amber-500/30 bg-stone-950/95">
        <div className="flex items-center gap-1.5 min-w-0">
          {view ? (
            <>
              <span className="rounded-lg bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[11px] font-extrabold text-amber-300 whitespace-nowrap">
                Vòng {view.round}/3 • {activeEvent.era}
              </span>
              <button
                type="button"
                onClick={() => setEventModalOpen(true)}
                className="min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-lg border border-rose-400/40 bg-rose-950/50 hover:bg-rose-900/60 px-2.5 py-0.5 text-[11px] font-bold text-rose-200 truncate max-w-[175px] sm:max-w-[260px] cursor-pointer"
                title={activeEvent.effectVi}
              >
                📜 {activeEvent.titleVi} ({activeEvent.movesPerTurn}B / {activeEvent.managerLimit}QL)
              </button>
            </>
          ) : (
            <span className="text-xs font-extrabold text-amber-300">
              🏛️ Phục Dựng • Điện Kiến Trung
            </span>
          )}
        </div>

        {/* Compact Seat Status Pills (Desktop only; hidden in mobile landscape <=500px height) */}
        {view && (
          <div className="hidden lg:flex [@media(max-height:500px)]:hidden items-center gap-1.5 overflow-x-auto">
            {view.players.map((pl) => {
              const c = COLOR_BY_ID.get(pl.colorId) ?? PHUC_DUNG_PLAYER_COLORS[0];
              const isActive = view.activeSeatNo === pl.seatNo;
              const compAp = pl.completedConstructionIds.reduce(
                (s, id) => s + (TILE_BY_ID.get(id)?.ap ?? 0),
                0
              );
              return (
                <div
                  key={pl.seatNo}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] ${
                    isActive
                      ? "border-amber-300 bg-amber-500/20 shadow-[0_0_8px_rgba(251,191,36,0.35)]"
                      : "border-stone-700 bg-stone-900/80"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: c.fill }}
                  />
                  <span className="font-bold truncate max-w-[76px]">
                    {pl.displayName}
                  </span>
                  {view.firstPlayerTokenSeatNo === pl.seatNo && (
                    <span title="Đi đầu (3 AP)">👑</span>
                  )}
                  <span className="font-mono text-amber-200">
                    👷{pl.readyWorkers}
                    {pl.artisansReady > 0 ? `+★${pl.artisansReady}` : ""}
                  </span>
                  <span className="font-mono text-sky-200">
                    ⭐{pl.reputationIndex}
                  </span>
                  <span className="font-mono text-emerald-300">
                    {compAp}đ
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {view && myPlayer && (
            <button
              type="button"
              onClick={() => setMatOpen(true)}
              className="min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 text-xs font-bold text-amber-200 cursor-pointer"
            >
              📋 Bảng ({myPlayer.handCount} thẻ)
            </button>
          )}
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1 text-xs font-bold text-emerald-200 cursor-pointer"
          >
            🎓 Hướng dẫn
          </button>
          <button
            type="button"
            onClick={onOpenDrawer}
            className="min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl border border-amber-400/35 bg-stone-900 hover:bg-stone-800 px-2.5 py-1 text-xs font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
          >
            <span>💬</span>
            <span className="font-mono text-[11px]">
              {snapshot?.messages.length ?? 0}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Area: Canvas + Action Dock */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row [@media(max-height:500px)]:flex-row relative">
        {/* Canvas Viewport */}
        <div ref={canvasBoxRef} className="flex-1 min-h-0 min-w-0 relative">
          <PhucDungCanvas
            isLobby={isLobby}
            lobbySeats={lobbySeats}
            setupMode={roomCfg.setupMode ?? "standard"}
            playerView={view}
            viewerSeatNo={viewerSeatNo}
            deployWithArtisan={deployWithArtisan}
            selectedMoveWorkerId={moveWorkerId}
            tourAnchorsRef={tourAnchorsRef}
            onDispatchCommand={dispatchCommand}
            onInspectTile={(tid) => setInspectTileId(tid)}
          />

          {/* Compact seat bar overlay in portrait/tablet (hidden on desktop >=lg and short landscape <=500px) */}
          {view && (
            <div className="lg:hidden [@media(max-height:500px)]:hidden absolute top-1.5 left-1.5 right-1.5 flex items-center gap-1 overflow-x-auto pointer-events-none">
              {view.players.map((pl) => {
                const c = COLOR_BY_ID.get(pl.colorId) ?? PHUC_DUNG_PLAYER_COLORS[0];
                const isActive = view.activeSeatNo === pl.seatNo;
                return (
                  <div
                    key={pl.seatNo}
                    className={`shrink-0 flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] backdrop-blur-sm ${
                      isActive
                        ? "border-amber-300 bg-amber-950/90 text-amber-100"
                        : "border-stone-700/80 bg-stone-950/80 text-stone-200"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: c.fill }}
                    />
                    <span className="font-bold max-w-[56px] truncate">
                      {pl.displayName}
                    </span>
                    <span className="font-mono">👷{pl.readyWorkers}</span>
                    <span className="font-mono">⭐{pl.reputationIndex}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right / Bottom Action Dock */}
        {isLobby && snapshot ? (
          <div className="shrink-0 border-t lg:border-t-0 lg:border-l [@media(max-height:500px)]:border-t-0 [@media(max-height:500px)]:border-l border-amber-500/25 bg-stone-950/95 p-3 lg:w-[300px] [@media(max-height:500px)]:w-[240px] flex flex-col justify-between gap-2 overflow-y-auto">
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                Phòng Chờ ({seats.length}/4 Ghế)
              </div>
              <p className="text-[11px] text-stone-300 leading-snug">
                {snapshot.configValidation.valid
                  ? "✓ Sẵn sàng khởi công phục dựng Điện Kiến Trung!"
                  : snapshot.configValidation.error ?? "Cần 2–4 người chơi."}
              </p>
              <div className="space-y-1">
                {seats.map((s, idx) => (
                  <div
                    key={s.seatNo}
                    className="flex items-center justify-between rounded-lg border border-stone-800 bg-stone-900/90 px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-2 font-semibold truncate">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            PHUC_DUNG_PLAYER_COLORS[idx % 4].fill,
                        }}
                      />
                      {s.displayName}
                      {s.isBot && (
                        <span className="text-[10px] text-sky-300">BOT</span>
                      )}
                    </span>
                    {snapshot.isHost && s.seatNo !== viewerSeatNo && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void sendRoomAction({
                            type: "REMOVE_SEAT",
                            targetSeatNo: s.seatNo,
                          })
                        }
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-xs text-rose-400 hover:text-rose-300 rounded-lg cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap lg:flex-col gap-2">
              {snapshot.isHost && (
                <>
                  <button
                    type="button"
                    disabled={busy || seats.length >= 4}
                    onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                    className="min-h-[40px] flex-1 rounded-xl border border-sky-400/45 bg-sky-500/20 hover:bg-sky-500/30 px-3 py-1.5 text-xs font-bold text-sky-100 cursor-pointer disabled:opacity-40"
                  >
                    🤖 + Thêm Bot
                  </button>
                  <button
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    onClick={() =>
                      void sendRoomAction({ type: "START_MATCH" })
                    }
                    className="min-h-[40px] flex-1 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-4 py-1.5 text-xs font-extrabold text-stone-950 shadow-lg cursor-pointer disabled:opacity-40"
                  >
                    🏛️ BẮT ĐẦU CHƠI
                  </button>
                </>
              )}
              {!snapshot.isHost && snapshot.viewerSeatNo === null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "JOIN" })}
                  className="min-h-[40px] w-full rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-1.5 text-xs font-extrabold text-stone-950 cursor-pointer"
                >
                  🪑 Ngồi Vào Bàn
                </button>
              )}
              {!snapshot.isHost && snapshot.viewerSeatNo !== null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "LEAVE" })}
                  className="min-h-[40px] w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs font-semibold text-stone-200 cursor-pointer"
                >
                  🚪 Rời Bàn
                </button>
              )}
            </div>
          </div>
        ) : (
          view &&
          view.phase !== "finished" && (
            <aside className="shrink-0 border-t lg:border-t-0 lg:border-l [@media(max-height:500px)]:border-t-0 [@media(max-height:500px)]:border-l border-amber-500/30 bg-stone-950/95 p-2.5 lg:w-[320px] [@media(max-height:500px)]:w-[260px] max-h-[38dvh] lg:max-h-none [@media(max-height:500px)]:max-h-none overflow-y-auto space-y-2">
              <ActionPromptDock
                view={view}
                myPlayer={myPlayer}
                viewerSeatNo={viewerSeatNo}
                isMyTurn={isMyTurn}
                busy={busy}
                activeEvent={activeEvent}
                deployWithArtisan={deployWithArtisan}
                setDeployWithArtisan={setDeployWithArtisan}
                swapSelection={swapSelection}
                setSwapSelection={setSwapSelection}
                moveWorkerId={moveWorkerId}
                setMoveWorkerId={setMoveWorkerId}
                keepSelection={keepSelection}
                setKeepSelection={setKeepSelection}
                boardWorkers={boardWorkers}
                onDispatch={dispatchCommand}
              />
            </aside>
          )
        )}
      </div>

      {/* Personal Mat Modal (Manager Hand, Executive Dept, Achievements A-E, Completed Gallery) */}
      {matOpen && view && myPlayer && (
        <div
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3"
          onClick={() => setMatOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-stone-950 p-4 [@media(max-height:500px)]:p-2.5 space-y-4 [@media(max-height:500px)]:space-y-2.5 text-amber-50 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2">
              <h3 className="text-sm font-extrabold text-amber-300">
                📋 Bảng Cá Nhân — {myPlayer.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setMatOpen(false)}
                className="min-h-[40px] rounded-lg border border-stone-700 px-3 text-xs font-bold cursor-pointer"
              >
                Đóng ✕
              </button>
            </div>

            {/* Worker & Token Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-xl border border-stone-800 bg-stone-900 p-2">
                <div className="text-stone-400 text-[10px]">Nhân công sẵn sàng</div>
                <div className="font-extrabold text-amber-200">
                  👷 {myPlayer.readyWorkers} (Khóa: {myPlayer.lockedWorkers} • Nghỉ: {myPlayer.restingWorkers})
                </div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-stone-900 p-2">
                <div className="text-stone-400 text-[10px]">Nghệ nhân</div>
                <div className="font-extrabold text-yellow-300">
                  ★ {myPlayer.artisansReady} (3 AP/quân)
                </div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-stone-900 p-2">
                <div className="text-stone-400 text-[10px]">Danh tiếng / Phát triển</div>
                <div className="font-extrabold text-sky-300">
                  ⭐ Bậc {myPlayer.reputationIndex} (×{PHUC_DUNG_REPUTATION_TRACK[myPlayer.reputationIndex] ?? 0}) • PT {myPlayer.developmentRow}/9
                </div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-stone-900 p-2">
                <div className="text-stone-400 text-[10px]">Ban Điều Hành</div>
                <div className="font-extrabold text-emerald-300">
                  Ô {myPlayer.executiveTokenIndex + 1}/8 ({ACTION_LABEL_VI[PHUC_DUNG_EXECUTIVE_SPACES[myPlayer.executiveTokenIndex]]})
                </div>
              </div>
            </div>

            {/* 5 Achievement Columns A-E */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-amber-300">
                  🏆 5 Cột Thành Tựu (Token Nâng Cấp chưa gắn: {myPlayer.unassignedUpgradeTokens})
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {PHUC_DUNG_ACHIEVEMENT_COLUMNS.map((col) => {
                  const count = myPlayer.upgradeTokens[col.id];
                  const canAssign = isMyTurn && myPlayer.unassignedUpgradeTokens > 0;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={!canAssign || busy}
                      onClick={() =>
                        dispatchCommand({
                          type: "ASSIGN_UPGRADE_TOKEN",
                          column: col.id,
                        })
                      }
                      className={`min-h-[44px] rounded-xl border p-2 text-left transition ${
                        canAssign
                          ? "border-amber-400 bg-amber-500/20 hover:bg-amber-500/30 cursor-pointer"
                          : "border-stone-800 bg-stone-900/80"
                      }`}
                    >
                      <div className="flex items-center justify-between font-extrabold text-xs text-amber-200">
                        <span>Cột {col.id} ({col.baseValueLabel})</span>
                        <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px]">
                          ×{count}
                        </span>
                      </div>
                      <p className="text-[10px] text-stone-400 mt-1 leading-tight">
                        {col.formulaVi}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Private Manager Cards Hand */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-amber-300">
                🃏 Thẻ Quản Lý Trên Tay ({myPlayer.handManagerIds?.length ?? 0})
              </h4>
              {myPlayer.handManagerIds && myPlayer.handManagerIds.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {myPlayer.handManagerIds.map((cardId) => {
                    const card = MANAGER_BY_ID.get(cardId);
                    if (!card) return null;
                    const canPlay =
                      isMyTurn &&
                      view.pending.type === "choose_step" &&
                      view.workerPlacedThisTurn &&
                      view.managersPlayedThisTurn < activeEvent.managerLimit;
                    return (
                      <div
                        key={cardId}
                        className="rounded-xl border border-stone-700 bg-stone-900 p-2 flex flex-col gap-1.5"
                      >
                        <div className="flex gap-2 items-start">
                          <button
                            type="button"
                            onClick={() => setInspectManagerId(cardId)}
                            className="shrink-0 rounded border border-amber-500/40 cursor-pointer hover:border-amber-300"
                            title="Phóng to Thẻ Quản Lý"
                          >
                            <SpriteCard
                              sheetUrl={PHUC_DUNG_SPRITE_MANIFEST.managerFront.url}
                              index={card.index}
                              cols={PHUC_DUNG_SPRITE_MANIFEST.managerFront.cols}
                              rows={PHUC_DUNG_SPRITE_MANIFEST.managerFront.rows}
                              className="w-12 h-16 rounded"
                            />
                          </button>
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold text-amber-200 leading-tight">
                              {card.titleVi}
                            </div>
                            <p className="text-[10px] text-stone-300 mt-0.5 leading-snug">
                              {card.abilitySummaryVi}
                            </p>
                          </div>
                        </div>
                        {canPlay && (
                          <div className="flex gap-1.5">
                            {!card.isRedEndgame && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  dispatchCommand({
                                    type: "PLAY_MANAGER_CARD",
                                    cardId,
                                    mode: "ability",
                                  });
                                  setMatOpen(false);
                                }}
                                className="min-h-[36px] flex-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-[11px] font-extrabold cursor-pointer"
                              >
                                Dùng Năng Lực
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                dispatchCommand({
                                  type: "PLAY_MANAGER_CARD",
                                  cardId,
                                  mode: "extra_move",
                                });
                                setMatOpen(false);
                              }}
                              className="min-h-[36px] flex-1 rounded-lg border border-purple-400/50 bg-purple-500/20 hover:bg-purple-500/35 text-purple-100 text-[11px] font-bold cursor-pointer"
                            >
                              +1 Di chuyển
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-stone-400">Chưa có Thẻ Quản Lý trên tay.</p>
              )}
            </div>

            {/* Completed Construction Tiles (Full-Color Điện Kiến Trung Back Faces!) */}
            {myPlayer.completedConstructionIds.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-emerald-300">
                  🏛️ Công Trình Đã Hoàn Thành ({myPlayer.completedConstructionIds.length})
                </h4>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {myPlayer.completedConstructionIds.map((tid) => {
                    const def = TILE_BY_ID.get(tid);
                    if (!def) return null;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => setInspectTileId(tid)}
                        className="rounded-xl border border-emerald-500/40 bg-stone-900 p-1 text-center cursor-pointer"
                      >
                        <SpriteCard
                          sheetUrl={PHUC_DUNG_SPRITE_MANIFEST.constructionBack.url}
                          index={def.index}
                          cols={PHUC_DUNG_SPRITE_MANIFEST.constructionBack.cols}
                          rows={PHUC_DUNG_SPRITE_MANIFEST.constructionBack.rows}
                          className="w-full aspect-[280/336] rounded-lg"
                        />
                        <div className="text-[10px] font-bold text-emerald-200 mt-1">
                          {def.code} • {def.ap} AP
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Event Card Inspect Modal */}
      {eventModalOpen && view && (
        <div
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3"
          onClick={() => setEventModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-stone-950 p-4 [@media(max-height:500px)]:p-2.5 space-y-3 text-amber-50"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-amber-300">
                📜 Sự Kiện Vòng {view.round} ({activeEvent.era})
              </h3>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-lg border border-stone-700 px-3 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <SpriteCard
              sheetUrl={PHUC_DUNG_SPRITE_MANIFEST.eventsSheet.url}
              index={activeEvent.index}
              cols={PHUC_DUNG_SPRITE_MANIFEST.eventsSheet.cols}
              rows={PHUC_DUNG_SPRITE_MANIFEST.eventsSheet.rows}
              className="w-full aspect-[480/400] rounded-xl border border-amber-500/40"
            />
            <div className="text-xs space-y-1">
              <div className="font-bold text-amber-200">{activeEvent.titleVi}</div>
              <p className="text-stone-300">{activeEvent.effectVi}</p>
            </div>
          </div>
        </div>
      )}

      {/* Construction Tile Inspect Modal */}
      {inspectTileId !== null && (
        <div
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-3"
          onClick={() => setInspectTileId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-stone-950 p-4 [@media(max-height:500px)]:p-2.5 space-y-3 text-amber-50"
          >
            {(() => {
              const def = TILE_BY_ID.get(inspectTileId);
              if (!def) return null;
              return (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-amber-300">
                      🏛️ {def.code} • {def.ap} Điểm Thành Tựu ({def.slots.length} ô)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setInspectTileId(null)}
                      className="min-h-[40px] min-w-[40px] rounded-lg border border-stone-700 px-3 text-xs font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <SpriteCard
                      sheetUrl={PHUC_DUNG_SPRITE_MANIFEST.constructionFront.url}
                      index={def.index}
                      cols={PHUC_DUNG_SPRITE_MANIFEST.constructionFront.cols}
                      rows={PHUC_DUNG_SPRITE_MANIFEST.constructionFront.rows}
                      className="w-full aspect-[280/336] rounded-xl border border-amber-500/40"
                    />
                    <SpriteCard
                      sheetUrl={PHUC_DUNG_SPRITE_MANIFEST.constructionBack.url}
                      index={def.index}
                      cols={PHUC_DUNG_SPRITE_MANIFEST.constructionBack.cols}
                      rows={PHUC_DUNG_SPRITE_MANIFEST.constructionBack.rows}
                      className="w-full aspect-[280/336] rounded-xl border border-emerald-500/40"
                    />
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Manager Card Inspect Modal */}
      {inspectManagerId !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3"
          onClick={() => setInspectManagerId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-purple-400 bg-stone-950 p-4 [@media(max-height:500px)]:p-2.5 space-y-3 text-amber-50"
          >
            {(() => {
              const card = MANAGER_BY_ID.get(inspectManagerId);
              if (!card) return null;
              return (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-amber-200">
                      🃏 {card.titleVi}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setInspectManagerId(null)}
                      className="min-h-[40px] min-w-[40px] rounded-lg border border-stone-700 px-2 text-xs font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <SpriteCard
                    sheetUrl={PHUC_DUNG_SPRITE_MANIFEST.managerFront.url}
                    index={card.index}
                    cols={PHUC_DUNG_SPRITE_MANIFEST.managerFront.cols}
                    rows={PHUC_DUNG_SPRITE_MANIFEST.managerFront.rows}
                    className="w-full aspect-[240/336] rounded-xl border border-amber-500/40"
                  />
                  <p className="text-xs text-stone-200 leading-snug">
                    {card.abilitySummaryVi}
                  </p>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* End-of-Match 6-Line Scorepad Overlay */}
      {view && view.phase === "finished" && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-3">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-stone-950 p-4 [@media(max-height:500px)]:p-2.5 space-y-3 text-amber-50 shadow-2xl animate-in fade-in duration-300">
            <div className="relative h-24 sm:h-28 [@media(max-height:500px)]:h-16 rounded-xl overflow-hidden border border-amber-500/40">
              <img
                src={PHUC_DUNG_SPRITE_MANIFEST.cover}
                alt="Điện Kiến Trung hoàn thiện"
                className="w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/50 to-transparent flex flex-col items-center justify-end pb-2 text-center px-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  Khánh Thành Điện Kiến Trung • Tổng Kết 6 Dòng
                </div>
                <h2 className="text-base sm:text-lg font-black text-amber-100">
                  🏆 Chiến Thắng:{" "}
                  {view.winnerSeatNos
                    .map(
                      (sn) =>
                        view.players.find((p) => p.seatNo === sn)?.displayName ??
                        `Ghế ${sn}`
                    )
                    .join(" & ")}
                </h2>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-700 text-amber-300">
                    <th className="py-1.5 text-left">Hạng mục điểm</th>
                    {view.players.map((pl) => (
                      <th key={pl.seatNo} className="py-1.5 text-right px-2">
                        {pl.displayName}
                        {view.winnerSeatNos.includes(pl.seatNo) ? " 🏆" : ""}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80 font-mono">
                  <tr>
                    <td className="py-1.5 font-sans text-stone-200">1. Thẻ Công Trình</td>
                    {view.players.map((pl) => (
                      <td key={pl.seatNo} className="py-1.5 text-right px-2">
                        {pl.scoreBreakdown?.constructionAp ?? 0}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-stone-200">2. Nghệ Nhân (×3)</td>
                    {view.players.map((pl) => (
                      <td key={pl.seatNo} className="py-1.5 text-right px-2">
                        {pl.scoreBreakdown?.artisanAp ?? 0}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-stone-200">3. Đi Đầu (×3)</td>
                    {view.players.map((pl) => (
                      <td key={pl.seatNo} className="py-1.5 text-right px-2">
                        {pl.scoreBreakdown?.firstPlayerAp ?? 0}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-stone-200">4. Phóng Viên Đỏ</td>
                    {view.players.map((pl) => (
                      <td key={pl.seatNo} className="py-1.5 text-right px-2">
                        {pl.scoreBreakdown?.redManagerAp ?? 0}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-stone-200">5. Đỉnh Phát Triển</td>
                    {view.players.map((pl) => (
                      <td key={pl.seatNo} className="py-1.5 text-right px-2">
                        {pl.scoreBreakdown?.summitAp ?? 0}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans text-stone-200">6. Thành Tựu (A–E)</td>
                    {view.players.map((pl) => (
                      <td key={pl.seatNo} className="py-1.5 text-right px-2">
                        {pl.scoreBreakdown?.achievementTotalAp ?? 0}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-t-2 border-amber-400/60 bg-amber-500/10 font-black text-amber-200 text-sm">
                    <td className="py-2 font-sans">Tổng Điểm Thành Tựu (AP)</td>
                    {view.players.map((pl) => (
                      <td key={pl.seatNo} className="py-2 text-right px-2">
                        {pl.scoreBreakdown?.totalAp ?? 0}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {snapshot?.isHost && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "REMATCH" })}
                  className="min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 px-6 py-2 text-xs font-extrabold text-stone-950 cursor-pointer"
                >
                  🔄 Chơi Ván Mới
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <PhucDungTour
        open={tourOpen}
        isLobby={isLobby}
        anchorsRef={tourAnchorsRef}
        canvasBoxRef={canvasBoxRef}
        onClose={() => setTourOpen(false)}
      />
    </main>
  );
}

function ActionPromptDock({
  view,
  myPlayer,
  viewerSeatNo,
  isMyTurn,
  busy,
  activeEvent,
  deployWithArtisan,
  setDeployWithArtisan,
  swapSelection,
  setSwapSelection,
  moveWorkerId,
  setMoveWorkerId,
  keepSelection,
  setKeepSelection,
  boardWorkers,
  onDispatch,
}: {
  view: PhucDungPlayerView;
  myPlayer: PhucDungPlayerView["players"][number] | null;
  viewerSeatNo: number | null;
  isMyTurn: boolean;
  busy: boolean;
  activeEvent: (typeof PHUC_DUNG_EVENTS)[number];
  deployWithArtisan: boolean;
  setDeployWithArtisan: (v: boolean) => void;
  swapSelection: string[];
  setSwapSelection: React.Dispatch<React.SetStateAction<string[]>>;
  moveWorkerId: string | null;
  setMoveWorkerId: React.Dispatch<React.SetStateAction<string | null>>;
  keepSelection: string[];
  setKeepSelection: React.Dispatch<React.SetStateAction<string[]>>;
  boardWorkers: Array<{
    id: string;
    ownerSeatNo: number;
    isArtisan: boolean;
    isGate: boolean;
    locLabel: string;
  }>;
  onDispatch: (cmd: PhucDungCommand) => void;
}) {
  const activeSeatPlayer = view.players.find((p) => p.seatNo === view.activeSeatNo);
  const p = view.pending;

  if (!isMyTurn) {
    return (
      <div className="space-y-1.5 text-xs">
        <div className="font-bold text-amber-300">
          ⏳ Đang chờ: {activeSeatPlayer?.displayName ?? "..."}
        </div>
        <p className="text-[11px] text-stone-400">
          {p.type === "collaborate"
            ? "Đang chọn hành động Hợp Tác Thi Công."
            : p.type === "construction_recall"
              ? "Đang chọn thu hồi Nhân công từ Công Trình."
              : p.type === "return_keep"
                ? "Đang chọn giữ Nhân công cuối vòng."
                : "Đang thực hiện nước đi..."}
        </p>
      </div>
    );
  }

  if (p.type === "none") {
    const canArtisan = Boolean(myPlayer && myPlayer.artisansReady > 0);
    const hasDeployable = Boolean(
      myPlayer && (myPlayer.readyWorkers > 0 || canArtisan)
    );
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          🎯 Lượt của bạn: Đặt Nhân Công
        </div>
        {myPlayer && myPlayer.unassignedUpgradeTokens > 0 && (
          <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/40 p-2 space-y-1">
            <div className="text-[11px] font-bold text-emerald-200">
              Bạn có {myPlayer.unassignedUpgradeTokens} Token Nâng Cấp chưa gắn:
            </div>
            <div className="flex flex-wrap gap-1">
              {(["A", "B", "C", "D", "E"] as AchievementColumnId[]).map((col) => (
                <button
                  key={col}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onDispatch({ type: "ASSIGN_UPGRADE_TOKEN", column: col })
                  }
                  className="min-h-[36px] rounded-lg bg-emerald-400 hover:bg-emerald-300 px-2.5 text-[11px] font-extrabold text-stone-950 cursor-pointer"
                >
                  Cột {col}
                </button>
              ))}
            </div>
          </div>
        )}

        {canArtisan && (
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setDeployWithArtisan(false)}
              className={`min-h-[38px] flex-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                !deployWithArtisan
                  ? "border-amber-300 bg-amber-500/25 text-amber-100"
                  : "border-stone-700 bg-stone-900 text-stone-300"
              }`}
            >
              👷 Nhân công ({myPlayer?.readyWorkers ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setDeployWithArtisan(true)}
              className={`min-h-[38px] flex-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                deployWithArtisan
                  ? "border-yellow-300 bg-yellow-500/25 text-yellow-100"
                  : "border-stone-700 bg-stone-900 text-stone-300"
              }`}
            >
              ★ Nghệ nhân ({myPlayer?.artisansReady ?? 0})
            </button>
          </div>
        )}

        <p className="text-[11px] text-stone-300 leading-snug">
          Chạm vào <strong>1 trong 6 cổng Xưởng Gốm</strong> trên bàn cờ hoặc chọn đặt vào{" "}
          <strong>Ban Điều Hành</strong>:
        </p>

        <div className="grid grid-cols-2 gap-1.5">
          {view.gates.map((g) => {
            const full = g.entrance.length + g.collaborated.length >= 5;
            return (
              <button
                key={g.id}
                type="button"
                disabled={busy || full || !hasDeployable}
                onClick={() =>
                  onDispatch({
                    type: "PLACE_WORKER",
                    target: g.id,
                    useArtisan: deployWithArtisan && canArtisan,
                  })
                }
                className="min-h-[40px] rounded-xl border border-amber-500/40 bg-stone-900 hover:bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-100 disabled:opacity-40 cursor-pointer"
              >
                {g.labelVi} ({g.entrance.length + g.collaborated.length}/5)
              </button>
            );
          })}
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={busy || !hasDeployable}
            onClick={() =>
              onDispatch({
                type: "PLACE_WORKER",
                target: "executive",
                useArtisan: deployWithArtisan && canArtisan,
              })
            }
            className="min-h-[40px] flex-1 rounded-xl border border-purple-400/50 bg-purple-500/20 hover:bg-purple-500/35 px-2.5 text-[11px] font-bold text-purple-100 disabled:opacity-40 cursor-pointer"
          >
            🏛️ Ban Điều Hành
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDispatch({ type: "PASS_TURN" })}
            className="min-h-[40px] rounded-xl border border-stone-600 bg-stone-800 hover:bg-stone-700 px-3 text-[11px] font-bold text-stone-200 cursor-pointer"
          >
            ⏭️ Pass
          </button>
        </div>
      </div>
    );
  }

  if (p.type === "choose_step") {
    const gate =
      p.target !== "executive"
        ? view.gates.find((g) => g.id === p.target)
        : null;
    const canPlayMgr =
      Boolean(myPlayer?.handManagerIds?.length) &&
      view.managersPlayedThisTurn < activeEvent.managerLimit;

    return (
      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-extrabold text-amber-300">
            ⚙️ Xoay Xưởng ({p.remainingSteps} bước còn lại)
          </span>
        </div>

        {p.remainingSteps > 0 ? (
          p.target === "executive" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onDispatch({
                  type: "MOVE_PRODUCTION_TOKEN",
                  workshopId: "executive",
                })
              }
              className="min-h-[42px] w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs cursor-pointer"
            >
              ➡️ Bước tiếp trên Ban Điều Hành
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {gate?.sides.map((s) => (
                <button
                  key={s.workshopId}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onDispatch({
                      type: "MOVE_PRODUCTION_TOKEN",
                      workshopId: s.workshopId,
                    })
                  }
                  className="min-h-[42px] rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs cursor-pointer"
                >
                  ↻ Xưởng {s.workshopId}
                </button>
              ))}
            </div>
          )
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => onDispatch({ type: "END_TURN" })}
            className="min-h-[42px] w-full rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-extrabold text-xs cursor-pointer"
          >
            ✓ Kết Thúc Lượt
          </button>
        )}

        {canPlayMgr && myPlayer?.handManagerIds && (
          <div className="pt-1 border-t border-stone-800 space-y-1.5">
            <div className="text-[11px] font-bold text-purple-200">
              🃏 Thẻ Quản Lý ({view.managersPlayedThisTurn}/{activeEvent.managerLimit} đã dùng):
            </div>
            <div className="space-y-1">
              {myPlayer.handManagerIds.map((cid) => {
                const c = MANAGER_BY_ID.get(cid);
                if (!c) return null;
                return (
                  <div
                    key={cid}
                    className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 flex items-center justify-between gap-1"
                  >
                    <span className="text-[11px] font-bold truncate">
                      {c.titleVi}
                    </span>
                    <div className="flex gap-1 shrink-0">
                      {!c.isRedEndgame && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onDispatch({
                              type: "PLAY_MANAGER_CARD",
                              cardId: cid,
                              mode: "ability",
                            })
                          }
                          className="min-h-[32px] rounded bg-amber-400 px-2 text-[10px] font-extrabold text-stone-950 cursor-pointer"
                        >
                          Năng lực
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onDispatch({
                            type: "PLAY_MANAGER_CARD",
                            cardId: cid,
                            mode: "extra_move",
                          })
                        }
                        className="min-h-[32px] rounded bg-purple-500/30 border border-purple-400/50 px-2 text-[10px] font-bold text-purple-100 cursor-pointer"
                      >
                        +1 Bước
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (p.type === "construction_action") {
    const filter = p.ceramicOrBreakthrough;
    const canArtisan = Boolean(myPlayer && myPlayer.artisansReady > 0);
    const hasWorker = Boolean(myPlayer && (myPlayer.readyWorkers > 0 || canArtisan));
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-emerald-300">
          🏗️ Thi Công ({ACTION_LABEL_VI[filter]})
        </div>
        <div className="space-y-1.5">
          {view.openConstructionIds.map((tid) => {
            const def = TILE_BY_ID.get(tid);
            const cState = view.constructions[tid];
            if (!def || !cState) return null;
            const advWorkers = cState.workers.filter((w) => {
              if (w.ownerSeatNo !== viewerSeatNo) return false;
              const nextSlot = def.slots[w.slotIndex + 1];
              return (
                nextSlot &&
                (filter === "breakthrough" || nextSlot.ceramic === filter)
              );
            });
            const canStart =
              hasWorker &&
              (filter === "breakthrough" || def.slots[0]?.ceramic === filter);
            if (!canStart && advWorkers.length === 0) return null;
            return (
              <div
                key={tid}
                className="rounded-xl border border-emerald-500/40 bg-stone-900 p-2 space-y-1"
              >
                <div className="flex justify-between font-bold text-emerald-200">
                  <span>{def.code}</span>
                  <span>{def.ap} AP</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {advWorkers.map((w) => (
                    <button
                      key={w.workerId}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onDispatch({
                          type: "RESOLVE_CONSTRUCTION",
                          mode: "advance",
                          tileId: tid,
                          workerId: w.workerId,
                        })
                      }
                      className="min-h-[36px] rounded-lg bg-emerald-400 hover:bg-emerald-300 px-2.5 text-[11px] font-extrabold text-stone-950 cursor-pointer"
                    >
                      ⬆️ Đẩy ô {w.slotIndex + 2}/{def.slots.length}
                    </button>
                  ))}
                  {canStart && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onDispatch({
                          type: "RESOLVE_CONSTRUCTION",
                          mode: "start",
                          tileId: tid,
                          useArtisan: myPlayer!.readyWorkers === 0 && canArtisan,
                        })
                      }
                      className="min-h-[36px] rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 text-[11px] font-extrabold text-stone-950 cursor-pointer"
                    >
                      ➕ Khởi công ô 1
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onDispatch({ type: "RESOLVE_CONSTRUCTION", mode: "skip" })
          }
          className="min-h-[38px] w-full rounded-xl border border-stone-600 bg-stone-800 text-[11px] font-bold cursor-pointer"
        >
          Bỏ qua thi công
        </button>
      </div>
    );
  }

  if (p.type === "development_reward") {
    const rowDef = PHUC_DUNG_DEVELOPMENT_ROWS.find((r) => r.row === p.row);
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          🏛️ Chọn Thưởng Phát Triển (Bậc {p.row})
        </div>
        <div className="space-y-1.5">
          {rowDef?.choices.map((choice, idx) => (
            <button
              key={idx}
              type="button"
              disabled={busy}
              onClick={() =>
                onDispatch({
                  type: "CHOOSE_DEVELOPMENT_REWARD",
                  choiceIndex: idx,
                })
              }
              className="min-h-[40px] w-full rounded-xl bg-amber-400 hover:bg-amber-300 px-3 text-left text-xs font-extrabold text-stone-950 cursor-pointer"
            >
              {REWARD_LABEL_VI[choice]}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (p.type === "assign_upgrade_token") {
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-emerald-300">
          🏆 Gắn Token Nâng Cấp vào Cột Thành Tựu
        </div>
        <div className="space-y-1.5">
          {PHUC_DUNG_ACHIEVEMENT_COLUMNS.map((col) => (
            <button
              key={col.id}
              type="button"
              disabled={busy}
              onClick={() =>
                onDispatch({ type: "ASSIGN_UPGRADE_TOKEN", column: col.id })
              }
              className="min-h-[40px] w-full rounded-xl border border-amber-400/50 bg-stone-900 hover:bg-amber-500/20 px-2.5 py-1.5 text-left cursor-pointer"
            >
              <div className="flex justify-between font-bold text-amber-200">
                <span>{col.nameVi} ({col.baseValueLabel})</span>
                <span>×{myPlayer?.upgradeTokens[col.id] ?? 0}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (p.type === "collaborate") {
    const w = p.queue[0];
    const gate = view.gates.find((g) => g.id === p.gateId);
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          🤝 Hợp Tác Thi Công ({gate?.labelVi})
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onDispatch({
                type: "RESOLVE_COLLABORATE",
                workerId: w.id,
                choice: "gain_reputation",
              })
            }
            className="min-h-[40px] rounded-xl bg-sky-400 hover:bg-sky-300 px-3 text-xs font-extrabold text-stone-950 cursor-pointer"
          >
            ⭐ Nhận +1 Danh Tiếng
          </button>
          {gate?.sides.map((s) => (
            <button
              key={s.workshopId}
              type="button"
              disabled={busy}
              onClick={() =>
                onDispatch({
                  type: "RESOLVE_COLLABORATE",
                  workerId: w.id,
                  choice: "move_token",
                  workshopId: s.workshopId,
                })
              }
              className="min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 px-3 text-xs font-extrabold text-stone-950 cursor-pointer"
            >
              ↻ Xoay Xưởng {s.workshopId} (+1 bước)
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (p.type === "construction_recall") {
    const w = p.pendingWorkers[0];
    const tile = TILE_BY_ID.get(p.tileId);
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          👷 Thu Hồi Quân từ {tile?.code}
        </div>
        <p className="text-[11px] text-stone-300">
          Công trình đã hoàn thành bởi đối thủ. Bạn có muốn trả 1 Danh tiếng để lấy ngay Nhân công về tay?
        </p>
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={busy || (myPlayer?.reputationIndex ?? 0) < 1}
            onClick={() =>
              onDispatch({
                type: "RESOLVE_CONSTRUCTION_RECALL",
                workerId: w.workerId,
                payReputation: true,
              })
            }
            className="min-h-[40px] flex-1 rounded-xl bg-amber-400 text-stone-950 font-extrabold text-[11px] disabled:opacity-40 cursor-pointer"
          >
            ⭐ Trả 1 Danh tiếng
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onDispatch({
                type: "RESOLVE_CONSTRUCTION_RECALL",
                workerId: w.workerId,
                payReputation: false,
              })
            }
            className="min-h-[40px] flex-1 rounded-xl border border-stone-600 bg-stone-800 text-[11px] font-bold cursor-pointer"
          >
            Về Nghỉ ngơi
          </button>
        </div>
      </div>
    );
  }

  if (p.type === "draw_manager") {
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-purple-300">
          🃏 Rút Thẻ Quản Lý ({p.remaining} thẻ)
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onDispatch({ type: "DRAW_MANAGER_CARD", source: "deck" })
          }
          className="min-h-[40px] w-full rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-extrabold text-xs cursor-pointer"
        >
          🂠 Rút Ngẫu Nhiên Từ Chồng Bài ({view.managerDeckCount})
        </button>
        <div className="space-y-1.5">
          {view.openManagerIds.map((cid) => {
            const c = MANAGER_BY_ID.get(cid);
            if (!c) return null;
            return (
              <button
                key={cid}
                type="button"
                disabled={busy}
                onClick={() =>
                  onDispatch({
                    type: "DRAW_MANAGER_CARD",
                    source: "open",
                    cardId: cid,
                  })
                }
                className="min-h-[44px] w-full rounded-xl border border-purple-400/40 bg-stone-900 hover:bg-purple-500/20 p-1.5 flex items-center gap-2 text-left cursor-pointer"
              >
                <SpriteCard
                  sheetUrl={PHUC_DUNG_SPRITE_MANIFEST.managerFront.url}
                  index={c.index}
                  cols={PHUC_DUNG_SPRITE_MANIFEST.managerFront.cols}
                  rows={PHUC_DUNG_SPRITE_MANIFEST.managerFront.rows}
                  className="w-8 h-11 rounded shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-bold text-amber-200 text-[11px]">
                    {c.titleVi}
                  </div>
                  <div className="text-[10px] text-stone-400 truncate">
                    {c.abilitySummaryVi}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (p.type === "swap_workers") {
    const gateWorkers = boardWorkers.filter((w) => w.isGate);
    const toggleId = (id: string) => {
      setSwapSelection((prev) =>
        prev.includes(id)
          ? prev.filter((x) => x !== id)
          : prev.length >= 2
            ? [prev[1], id]
            : [...prev, id]
      );
    };
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          🔄 Hoán Đổi 2 Nhân Công Trên Cổng ({swapSelection.length}/2)
        </div>
        <div className="max-h-36 overflow-y-auto space-y-1">
          {gateWorkers.map((w) => {
            const picked = swapSelection.includes(w.id);
            const owner = view.players.find((pl) => pl.seatNo === w.ownerSeatNo);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => toggleId(w.id)}
                className={`min-h-[36px] w-full rounded-lg border px-2 py-1 text-left text-[11px] cursor-pointer ${
                  picked
                    ? "border-amber-300 bg-amber-500/25 font-bold"
                    : "border-stone-700 bg-stone-900"
                }`}
              >
                {owner?.displayName} • {w.locLabel}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={busy || swapSelection.length !== 2}
            onClick={() => {
              onDispatch({
                type: "RESOLVE_SWAP_WORKERS",
                workerAId: swapSelection[0],
                workerBId: swapSelection[1],
              });
              setSwapSelection([]);
            }}
            className="min-h-[38px] flex-1 rounded-xl bg-amber-400 text-stone-950 font-extrabold disabled:opacity-40 cursor-pointer"
          >
            Hoán Đổi
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setSwapSelection([]);
              onDispatch({ type: "RESOLVE_SWAP_WORKERS", skip: true });
            }}
            className="min-h-[38px] rounded-xl border border-stone-600 px-3 font-bold cursor-pointer"
          >
            Bỏ qua
          </button>
        </div>
      </div>
    );
  }

  if (p.type === "move_or_recall_worker") {
    const myBoardWorkers = boardWorkers.filter(
      (w) => w.ownerSeatNo === viewerSeatNo
    );
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          🚶 Điều Chuyển / Thu Hồi Nhân Công
        </div>
        {(myPlayer?.restingWorkers ?? 0) > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onDispatch({
                type: "RESOLVE_MOVE_OR_RECALL_WORKER",
                mode: "recall_rest",
              })
            }
            className="min-h-[38px] w-full rounded-xl bg-emerald-400 text-stone-950 font-extrabold text-[11px] cursor-pointer"
          >
            ↩️ Gọi 1 Nhân công từ Nghỉ ngơi về tay ({myPlayer?.restingWorkers})
          </button>
        )}
        {myBoardWorkers.map((w) => (
          <div
            key={w.id}
            className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 space-y-1"
          >
            <div className="text-[11px] font-bold">{w.locLabel}</div>
            <div className="flex gap-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMoveWorkerId(null);
                  onDispatch({
                    type: "RESOLVE_MOVE_OR_RECALL_WORKER",
                    mode: "recall_gate",
                    workerId: w.id,
                  });
                }}
                className="min-h-[34px] flex-1 rounded bg-sky-500/25 border border-sky-400/50 text-[10px] font-bold cursor-pointer"
              >
                Thu hồi về tay
              </button>
              <button
                type="button"
                onClick={() =>
                  setMoveWorkerId((cur) => (cur === w.id ? null : w.id))
                }
                className={`min-h-[34px] flex-1 rounded text-[10px] font-bold cursor-pointer ${
                  moveWorkerId === w.id
                    ? "bg-amber-400 text-stone-950"
                    : "bg-stone-800 border border-stone-600"
                }`}
              >
                {moveWorkerId === w.id ? "Chọn cổng đích…" : "Chuyển cổng"}
              </button>
            </div>
            {moveWorkerId === w.id && (
              <div className="grid grid-cols-3 gap-1 pt-1">
                {view.gates
                  .filter((g) => g.entrance.length + g.collaborated.length < 5)
                  .map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setMoveWorkerId(null);
                        onDispatch({
                          type: "RESOLVE_MOVE_OR_RECALL_WORKER",
                          mode: "relocate_gate",
                          workerId: w.id,
                          targetGateId: g.id as GateId,
                        });
                      }}
                      className="min-h-[32px] rounded bg-amber-400 text-stone-950 font-bold text-[10px] cursor-pointer"
                    >
                      {g.id}
                    </button>
                  ))}
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setMoveWorkerId(null);
            onDispatch({ type: "RESOLVE_MOVE_OR_RECALL_WORKER", mode: "skip" });
          }}
          className="min-h-[38px] w-full rounded-xl border border-stone-600 bg-stone-800 font-bold cursor-pointer"
        >
          Bỏ qua
        </button>
      </div>
    );
  }

  if (p.type === "adjust_tokens") {
    const targets: Array<{ id: WorkshopId | "executive"; label: string }> = [
      { id: "A", label: "Xưởng A" },
      { id: "B", label: "Xưởng B" },
      { id: "C", label: "Xưởng C" },
      { id: "D", label: "Xưởng D" },
      { id: "E", label: "Xưởng E" },
      { id: "executive", label: "Ban ĐH" },
    ];
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          🎛️ Điều Chỉnh Token Sản Xuất (còn {p.remaining} lần)
        </div>
        <div className="space-y-1">
          {targets.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between rounded-lg border border-stone-800 bg-stone-900 px-2 py-1"
            >
              <span className="font-bold text-[11px]">{t.label}</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onDispatch({
                      type: "RESOLVE_ADJUST_TOKENS",
                      target: t.id,
                      delta: -1,
                    })
                  }
                  className="min-h-[32px] min-w-[34px] rounded bg-stone-800 border border-stone-600 font-bold cursor-pointer"
                >
                  −1
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onDispatch({
                      type: "RESOLVE_ADJUST_TOKENS",
                      target: t.id,
                      delta: 1,
                    })
                  }
                  className="min-h-[32px] min-w-[34px] rounded bg-amber-400 text-stone-950 font-extrabold cursor-pointer"
                >
                  +1
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onDispatch({ type: "RESOLVE_ADJUST_TOKENS", done: true })
          }
          className="min-h-[38px] w-full rounded-xl bg-emerald-400 text-stone-950 font-extrabold cursor-pointer"
        >
          ✓ Hoàn Tất Điều Chỉnh
        </button>
      </div>
    );
  }

  if (p.type === "return_keep") {
    const myNonArtisans = boardWorkers.filter(
      (w) => w.ownerSeatNo === viewerSeatNo && !w.isArtisan
    );
    const maxKeep = myPlayer?.reputationIndex ?? 0;
    const toggleKeep = (id: string) => {
      setKeepSelection((prev) =>
        prev.includes(id)
          ? prev.filter((x) => x !== id)
          : prev.length < maxKeep
            ? [...prev, id]
            : prev
      );
    };
    return (
      <div className="space-y-2 text-xs">
        <div className="font-extrabold text-amber-300">
          🔄 Thu Hồi Cuối Vòng (Giữ tối đa {maxKeep} quân • 1 ⭐/quân)
        </div>
        <div className="space-y-1 max-h-36 overflow-y-auto">
          {myNonArtisans.map((w) => {
            const kept = keepSelection.includes(w.id);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => toggleKeep(w.id)}
                className={`min-h-[36px] w-full rounded-lg border px-2 py-1 text-left text-[11px] cursor-pointer ${
                  kept
                    ? "border-amber-300 bg-amber-500/25 font-bold"
                    : "border-stone-700 bg-stone-900"
                }`}
              >
                {kept ? "✓ Giữ lại (-1 ⭐): " : "Thu hồi về tay: "}
                {w.locLabel}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const payload = keepSelection.filter((id) =>
              myNonArtisans.some((w) => w.id === id)
            );
            setKeepSelection([]);
            onDispatch({
              type: "RESOLVE_RETURN_KEEP",
              keepWorkerIds: payload,
            });
          }}
          className="min-h-[40px] w-full rounded-xl bg-emerald-400 text-stone-950 font-extrabold cursor-pointer"
        >
          ✓ Xác Nhận ({keepSelection.length} quân giữ lại)
        </button>
      </div>
    );
  }

  return null;
}

export function PhucDungConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {
    setupMode: "standard",
  }) as PhucDungConfig;
  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const setMode = (setupMode: "standard" | "variable") => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { setupMode },
    });
  };

  return (
    <div data-sakuga-native="true" className="space-y-3 text-[#1d1a4a]">
      {[
        {
          mode: "standard" as const,
          title: "🏛️ Bố Cục Chuẩn (Standard Setup)",
          desc: "4 Xưởng Gốm phụ B, C, D, E cố định ở 4 góc không xoay. Dễ làm quen cho ván đầu tiên.",
        },
        {
          mode: "variable" as const,
          title: "🎲 Bố Cục Biến Đổi (Variable Setup)",
          desc: "Xáo trộn vị trí & hướng xoay 90° của 4 Xưởng Gốm phụ mỗi ván, tạo điểm ảnh hưởng & nhịp rondel mới.",
        },
      ].map((opt) => {
        const active = cfg.setupMode === opt.mode;
        return (
          <button
            key={opt.mode}
            type="button"
            disabled={!canEdit || busy}
            onClick={() => setMode(opt.mode)}
            className={`w-full text-left rounded-xl border-[2px] border-[#1d1a4a] p-3 shadow-[3px_3px_0_#d7d3ff] flex items-center justify-between gap-3 transition ${
              active ? "bg-[#fef9c3]" : "bg-white"
            } ${canEdit ? "cursor-pointer" : "opacity-70"}`}
          >
            <div>
              <div className="font-black text-xs text-[#1d1a4a]">{opt.title}</div>
              <p className="text-[11px] text-[#5e588c] font-semibold mt-0.5">
                {opt.desc}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-black border-[2px] border-[#1d1a4a] ${
                active ? "bg-[#dffbe9] text-[#15803d]" : "bg-[#f1eeff] text-[#5e588c]"
              }`}
            >
              {active ? "Đang chọn" : "Chọn"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function PhucDungRulesContent() {
  return (
    <div
      data-sakuga-native="true"
      className="space-y-3 text-[#1d1a4a] text-xs leading-relaxed"
    >
      <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#fef9c3] p-3 shadow-[3px_3px_0_#d7d3ff]">
        <h4 className="font-black text-[#92400e] text-sm mb-1">
          🏛️ Tổng Quan • Phục Dựng (Điện Kiến Trung)
        </h4>
        <p className="font-semibold">
          2–4 đơn vị thi công cùng tranh tài qua <strong>3 Vòng (2019–2024)</strong>.
          Đặt Nhân công vào 6 cổng giao điểm của <strong>5 Xưởng Gốm</strong> (hoặc{" "}
          <strong>Ban Điều Hành</strong>) để di chuyển Token Sản Xuất theo vòng rondel,
          thu thập gốm màu khảm và hoàn thành <strong>24 Thẻ Công Trình</strong>.
        </p>
      </div>

      <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#d7d3ff] space-y-1">
        <h4 className="font-black text-[#0369a1]">⚙️ Nhịp 1 Lượt & Hợp Tác Thi Công</h4>
        <ul className="list-disc list-inside space-y-1 font-medium">
          <li>
            <strong>Đặt Nhân công:</strong> Cổng chứa tối đa 5 quân. Quân cũ ở cửa cổng bị đẩy vào khu{" "}
            <strong>Hợp Tác Thi Công</strong>.
          </li>
          <li>
            <strong>Di chuyển Token Sản Xuất:</strong> Đi tuần tự từng bước (`X2` hoặc `X3` theo Thẻ Sự Kiện), thực hiện xong ô này mới đi ô tiếp theo.
          </li>
          <li>
            <strong>Hợp Tác Thi Công:</strong> Cuối lượt, mỗi Nhân công trong khu Hợp Tác (trừ <strong>Nghệ Nhân</strong>) giúp chủ nhân chọn xoay 1 bước Xưởng kề hoặc +1 Danh tiếng.
          </li>
          <li>
            <strong>Thẻ Quản Lý:</strong> Dùng sau khi đặt quân (giới hạn theo Sự Kiện), chọn Năng lực riêng hoặc <strong>+1 Di chuyển & Hành động</strong>.
          </li>
        </ul>
      </div>

      <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#d7d3ff] space-y-1">
        <h4 className="font-black text-[#047857]">🏆 Kết Thúc Vòng & 6 Dòng Điểm (Scorepad)</h4>
        <ul className="list-disc list-inside space-y-1 font-medium">
          <li>
            <strong>Giai đoạn Nghệ Nhân:</strong> Tổng hợp chấm vàng tại từng xưởng; ai cao nhất duy nhất nhận 1 <strong>Nghệ Nhân</strong> (hòa không ai nhận!). Thắng Xưởng Chính A lấy Token Đi Đầu (3 AP).
          </li>
          <li>
            <strong>Giai đoạn Trả Lương & Thu Hồi:</strong> Bắt buộc trả 1 Danh tiếng/Nghệ Nhân. Quân hoàn thành công trình về Nghỉ ngơi (đối thủ trên thẻ được trả 1 Danh tiếng để thu hồi sớm).
          </li>
          <li>
            <strong>6 Dòng Điểm Cuối Trận:</strong> (1) Thẻ Công Trình hoàn thành + (2) Nghệ Nhân ×3 + (3) Đi Đầu ×3 + (4) Phóng Viên Đỏ trên tay + (5) Đỉnh Khu Phát Triển (7/4/2/1) + (6) 5 Cột Thành Tựu A–E nhân theo Token Nâng Cấp.
          </li>
        </ul>
      </div>
    </div>
  );
}
