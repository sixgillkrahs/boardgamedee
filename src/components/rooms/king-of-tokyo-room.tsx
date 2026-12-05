"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  getKotCard,
  KOT_MONSTER_IDS,
  KOT_MONSTERS,
  type KotCardDef,
  type KotCommand,
  type KotConfig,
  type KotDieFace,
  type KotMonsterId,
  type KotPlayerState,
  type KotPlayerView,
} from "@/cartridges/king-of-tokyo";
import {
  KOT_CARD_ART_MAP,
  KOT_CUSTOM_ART,
  type KotTokenKind,
} from "@/canvas/king-of-tokyo-art";
import {
  KingOfTokyoCanvas,
  type KotTourAnchors,
} from "@/components/king-of-tokyo-canvas";
import {
  SharedLobbySidebar,
  SidebarDrawerButtons,
} from "./shared-lobby-sidebar";
import {
  KingOfTokyoSpotlightTour,
  KOT_LOBBY_TOUR_STEPS,
  KOT_MATCH_TOUR_STEPS,
} from "./king-of-tokyo-tour";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

const DIE_FACE_LABELS: Record<KotDieFace, string> = {
  "1": "Số 1",
  "2": "Số 2",
  "3": "Số 3",
  claw: "Vuốt",
  heart: "Tim",
  energy: "Sét ⚡",
};

const ALL_FACES: KotDieFace[] = ["1", "2", "3", "claw", "heart", "energy"];

function hasKeepKey(player: KotPlayerState, key: string): boolean {
  return player.keepCards.some((cid) => getKotCard(cid)?.key === key);
}

function getEffectiveBuyCost(player: KotPlayerState, card: KotCardDef): number {
  const discount = hasKeepKey(player, "alien_metabolism") ? 1 : 0;
  return Math.max(0, card.cost - discount);
}

function KotMonsterSprite({
  monsterId,
  variant = "portrait",
  className = "",
}: {
  monsterId: KotMonsterId;
  variant?: "portrait" | "standee";
  className?: string;
}) {
  const m = KOT_MONSTERS[monsterId];
  const url =
    variant === "standee"
      ? KOT_CUSTOM_ART.monstersStandeesUrl
      : KOT_CUSTOM_ART.monstersSheetUrl;
  const posX = (m.sheetCol / 2) * 100;
  const posY = m.sheetRow * 100;
  return (
    <span
      role="img"
      aria-label={m.name}
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: url ? `url(${url})` : undefined,
        backgroundSize: "300% 200%",
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    />
  );
}

function KotCardArt({
  card,
  className = "",
}: {
  card: KotCardDef;
  className?: string;
}) {
  const slot = KOT_CARD_ART_MAP[card.id];
  if (!slot) return null;
  const isKeep = slot.sheet === "keep";
  const url = isKeep
    ? KOT_CUSTOM_ART.keepCardsSheetUrl
    : KOT_CUSTOM_ART.discardCardsSheetUrl;
  const cols = 10;
  const rows = isKeep ? 5 : 2;
  const posX = (slot.col / (cols - 1)) * 100;
  const posY = rows > 1 ? (slot.row / (rows - 1)) * 100 : 0;
  return (
    <span
      role="img"
      aria-label={card.nameVi}
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: url ? `url(${url})` : undefined,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    />
  );
}

function KotTokenSprite({
  kind,
  className = "h-3.5 w-3.5",
}: {
  kind: KotTokenKind;
  className?: string;
}) {
  const idx =
    kind === "poison" ? 0 : kind === "shrink" ? 1 : kind === "smoke" ? 2 : 3;
  const posX = (idx / 3) * 100;
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: KOT_CUSTOM_ART.tokensSheetUrl
          ? `url(${KOT_CUSTOM_ART.tokensSheetUrl})`
          : undefined,
        backgroundSize: "400% 100%",
        backgroundPosition: `${posX}% 0%`,
      }}
    />
  );
}

function KotEnergyCubeIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-contain bg-center bg-no-repeat align-middle ${className}`}
      style={{
        backgroundImage: KOT_CUSTOM_ART.energyCubeUrl
          ? `url(${KOT_CUSTOM_ART.energyCubeUrl})`
          : undefined,
      }}
    />
  );
}

export function KingOfTokyoRoom({
  snapshot,
  isLobby,
  busy,
  isExpanded,
  sendRoomAction,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const view = (snapshot?.playerView as KotPlayerView | null) ?? null;
  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;
  const [tourOpen, setTourOpen] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<KotCardDef | null>(null);
  const [modifyDieMode, setModifyDieMode] = useState<
    "stretchy" | "plot_twist" | "herd_culler" | "bg_dweller" | null
  >(null);
  const [selectedModifyDieIdx, setSelectedModifyDieIdx] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const tourAnchorsRef = useRef<KotTourAnchors>({});

  // Live countdown for reaction / yield / opportunist / monster-pick windows
  useEffect(() => {
    const deadline = snapshot?.phaseDeadlineMs ?? null;
    const update = () => {
      if (!deadline) {
        setRemainingSec(null);
        return;
      }
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSec(left);
    };
    const t0 = window.setTimeout(update, 0);
    if (!deadline) return () => window.clearTimeout(t0);
    const id = window.setInterval(update, 500);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(id);
    };
  }, [snapshot?.phaseDeadlineMs]);

  const dispatch = (command: KotCommand) => {
    setModifyDieMode(null);
    void sendRoomAction({ type: "MATCH_COMMAND", command });
  };

  const showLobby = isLobby || !view;

  if (showLobby) {
    return (
      <main
        className={`relative flex-1 min-h-0 flex flex-col lg:flex-row w-full gap-2 ${
          isExpanded ? "p-0" : "p-1.5 sm:p-2.5"
        }`}
      >
        <div className="flex-1 min-h-[260px] flex flex-col gap-2">
          <div className="flex-1 min-h-[190px]">
            <KingOfTokyoCanvas
              view={null}
              canInteractDice={false}
              tourAnchorsRef={tourAnchorsRef}
            />
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
            <p className="text-[11px] font-black uppercase tracking-wider text-amber-300 mb-2">
              6 Quái Thú Kaiju (Tự chọn ngay khi bắt đầu trận)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {KOT_MONSTER_IDS.map((mid) => {
                const m = KOT_MONSTERS[mid];
                return (
                  <div
                    key={mid}
                    className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-2 text-center space-y-1"
                  >
                    <div
                      className="mx-auto h-16 w-16 rounded-xl border border-slate-700/80 flex items-center justify-center shadow-inner overflow-hidden"
                      style={{
                        background: `radial-gradient(circle at 50% 45%, ${m.accentHex}55, ${m.secondaryHex}aa)`,
                      }}
                    >
                      <KotMonsterSprite
                        monsterId={mid}
                        variant="standee"
                        className="h-14 w-14 drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]"
                      />
                    </div>
                    <p className="text-xs font-black text-white truncate">
                      {m.name}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {m.titleVi}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <aside
          data-tour="kot-lobby-sidebar"
          className="w-full lg:w-80 shrink-0 rounded-2xl border border-slate-800 bg-slate-900/95 p-3 sm:p-4 shadow-xl flex flex-col justify-between gap-3"
        >
          <SharedLobbySidebar
            snapshot={snapshot}
            busy={busy}
            title={`King of Tokyo (${snapshot?.seats.length ?? 0}/6 Kaiju)`}
            defaultRequirementHint="Cần 2–6 người chơi (có thể thêm Bot AI). Từ 5–6 người sẽ tự mở thêm Tokyo Bay."
            sendRoomAction={sendRoomAction}
          />
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="w-full rounded-xl border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 px-3 py-2 text-xs font-extrabold text-rose-200 transition cursor-pointer"
            >
              Hướng dẫn chơi từng bước
            </button>
            <SidebarDrawerButtons
              messagesCount={snapshot?.messages.length ?? 0}
              onOpenDrawer={onOpenDrawer}
            />
          </div>
        </aside>

        <KingOfTokyoSpotlightTour
          key="lobby"
          open={tourOpen}
          steps={KOT_LOBBY_TOUR_STEPS}
          anchorsRef={tourAnchorsRef}
          onClose={() => setTourOpen(false)}
        />
      </main>
    );
  }

  const me =
    viewerSeatNo !== null
      ? (view.players.find((p) => p.seatNo === viewerSeatNo) ?? null)
      : null;
  const activePlayer =
    view.players.find((p) => p.seatNo === view.activeSeatNo) ?? view.players[0];

  const isMyTurn = me !== null && me.seatNo === view.activeSeatNo && me.alive;
  const isPendingMe =
    me !== null && view.pendingActorSeatNos.includes(me.seatNo);
  const canClickDice =
    !busy &&
    ((view.step === "RollStep" && isMyTurn) ||
      (view.step === "PsychicProbeStep" && isPendingMe));

  const myHit =
    me && view.step === "DamageReactStep"
      ? view.pendingHits.find((h) => h.targetSeatNo === me.seatNo && !h.reactResolved)
      : undefined;

  const myInTokyo =
    me !== null &&
    (view.tokyoCitySeatNo === me.seatNo || view.tokyoBaySeatNo === me.seatNo);

  const opportunistCard =
    view.step === "OpportunistStep" && view.opportunistMarketIndex !== null
      ? (view.marketCards[view.opportunistMarketIndex] ?? null)
      : null;

  const canUseParasitic =
    Boolean(me) &&
    isMyTurn &&
    view.step === "BuyStep" &&
    hasKeepKey(me!, "parasitic_tentacles");
  const canUseMimic =
    Boolean(me) &&
    isMyTurn &&
    (view.step === "RollStep" || view.step === "BuyStep") &&
    me!.keepCards.includes("mimic");
  const canUseHealingRay =
    Boolean(me) &&
    isMyTurn &&
    view.step === "BuyStep" &&
    hasKeepKey(me!, "healing_ray") &&
    me!.energy >= 2;

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full gap-1.5 sm:gap-2 overflow-y-auto lg:overflow-hidden ${
        isExpanded ? "p-1" : "p-1.5 sm:p-2"
      }`}
    >
      {/* 1. TOP MONSTER ROSTER STRIP (2-6 KAIJU) */}
      <section
        data-tour="kot-players"
        className="shrink-0 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5"
      >
        {view.players.map((p) => {
          const inCity = view.tokyoCitySeatNo === p.seatNo;
          const inBay = view.tokyoBaySeatNo === p.seatNo;
          const isAct = p.seatNo === view.activeSeatNo && view.step !== "MatchOver";
          const isMe = p.seatNo === viewerSeatNo;
          const isWait = view.pendingActorSeatNos.includes(p.seatNo);

          return (
            <div
              key={p.seatNo}
              className={`rounded-xl border px-2 py-1.5 transition text-[11px] ${
                !p.alive
                  ? "border-slate-800 bg-slate-950/50 opacity-50"
                  : isWait
                    ? "border-rose-400 bg-rose-950/40 shadow"
                    : isAct
                      ? "border-amber-400 bg-slate-900/95 shadow"
                      : isMe
                        ? "border-sky-500/60 bg-slate-900/85"
                        : "border-slate-800 bg-slate-900/80"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  {p.monsterId ? (
                    <KotMonsterSprite
                      monsterId={p.monsterId}
                      variant="portrait"
                      className="h-6 w-6 rounded-full border border-slate-950 shadow"
                    />
                  ) : (
                    <span className="h-6 w-6 shrink-0 rounded-full flex items-center justify-center text-[9px] font-black text-white border border-slate-950 bg-slate-600">
                      ?
                    </span>
                  )}
                  <span className="font-extrabold text-white truncate">
                    {p.displayName}
                    {isMe ? " (Bạn)" : ""}
                  </span>
                </div>
                {(inCity || inBay) && (
                  <span className="shrink-0 rounded bg-rose-500/25 border border-rose-400/60 px-1 py-0.2 text-[9px] font-black text-rose-200">
                    {inCity ? "CITY" : "BAY"}
                  </span>
                )}
              </div>

              {/* HP / VP / Energy Row */}
              <div className="mt-1 flex items-center justify-between gap-1 font-mono text-[10.5px] font-bold">
                <span
                  className={
                    p.hp <= 3 ? "text-rose-400" : "text-emerald-300"
                  }
                >
                  HP {p.hp}/{p.maxHp}
                </span>
                <span className="text-amber-300">
                  {p.vp}/{view.config.targetVp}★
                </span>
                <span className="inline-flex items-center gap-0.5 text-lime-300">
                  {p.energy}
                  <KotEnergyCubeIcon className="h-3.5 w-3.5" />
                </span>
              </div>

              {/* Status Tokens */}
              {(p.tokens.poison > 0 ||
                p.tokens.shrink > 0 ||
                p.tokens.smoke > 0) && (
                <div className="mt-1 flex flex-wrap gap-1 text-[9px] font-bold">
                  {p.tokens.poison > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-purple-500/25 border border-purple-400/50 px-1 py-0.5 text-purple-200">
                      <KotTokenSprite kind="poison" className="h-3 w-3" />
                      ×{p.tokens.poison}
                    </span>
                  )}
                  {p.tokens.shrink > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-cyan-500/25 border border-cyan-400/50 px-1 py-0.5 text-cyan-200">
                      <KotTokenSprite kind="shrink" className="h-3 w-3" />
                      ×{p.tokens.shrink}
                    </span>
                  )}
                  {p.tokens.smoke > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-slate-600/40 border border-slate-400/50 px-1 py-0.5 text-slate-200">
                      <KotTokenSprite kind="smoke" className="h-3 w-3" />
                      ×{p.tokens.smoke}
                    </span>
                  )}
                </div>
              )}

              {/* Keep Cards Chips */}
              {p.keepCards.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {p.keepCards.map((cid) => {
                    const card = getKotCard(cid);
                    if (!card) return null;
                    const isMimicked =
                      me?.mimicTargetSeatNo === p.seatNo &&
                      me?.mimicTargetCardId === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setInspectedCard(card)}
                        className={`rounded border px-1 py-0.2 text-[9px] font-bold truncate max-w-[110px] cursor-pointer ${
                          isMimicked
                            ? "border-amber-400 bg-amber-500/25 text-amber-200"
                            : "border-slate-700 bg-slate-800/90 hover:border-sky-400 text-slate-200"
                        }`}
                        title={`${card.nameVi}: ${card.summaryVi}`}
                      >
                        {card.nameVi}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Contextual Opponent Target Actions (Healing Ray / Mimic / Parasitic) */}
              {!isMe && p.alive && (canUseHealingRay || canUseMimic || canUseParasitic) && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {canUseHealingRay && p.hp < p.maxHp && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        dispatch({
                          type: "USE_HEALING_RAY",
                          targetSeatNo: p.seatNo,
                        })
                      }
                      className="rounded bg-emerald-500/20 border border-emerald-400/60 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200 hover:bg-emerald-500/35 cursor-pointer"
                    >
                      Trị thương (+1 HP)
                    </button>
                  )}
                  {canUseMimic &&
                    p.keepCards
                      .filter((cid) => cid !== "mimic")
                      .slice(0, 2)
                      .map((cid) => {
                        const c = getKotCard(cid);
                        if (!c) return null;
                        return (
                          <button
                            key={`mimic-${cid}`}
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              dispatch({
                                type: "SET_MIMIC_TARGET",
                                targetSeatNo: p.seatNo,
                                cardId: cid,
                              })
                            }
                            className="rounded bg-amber-500/20 border border-amber-400/60 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-200 hover:bg-amber-500/35 cursor-pointer"
                          >
                            Mimic: {c.nameVi}
                          </button>
                        );
                      })}
                  {canUseParasitic &&
                    p.keepCards.slice(0, 2).map((cid) => {
                      const c = getKotCard(cid);
                      if (!c || !me) return null;
                      const cost = getEffectiveBuyCost(me, c);
                      if (me.energy < cost) return null;
                      return (
                        <button
                          key={`steal-${cid}`}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            dispatch({
                              type: "BUY_OPPONENT_KEEP_CARD",
                              targetSeatNo: p.seatNo,
                              cardId: cid,
                            })
                          }
                          className="rounded bg-fuchsia-500/20 border border-fuchsia-400/60 px-1.5 py-0.5 text-[9.5px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/35 cursor-pointer"
                        >
                          Mua {c.nameVi} ({cost}⚡)
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* 2. MIDDLE HYBRID WORKSPACE: CANVAS ARENA + 3-CARD POWER SHOP */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2">
        {/* Left/Center: 2D Tokyo Arena & Bouncing Dice Canvas */}
        <div className="relative flex-1 min-h-[210px] sm:min-h-[240px]">
          <KingOfTokyoCanvas
            view={view}
            canInteractDice={canClickDice}
            tourAnchorsRef={tourAnchorsRef}
            onClickDie={(dieIndex) => {
              if (view.step === "PsychicProbeStep" && isPendingMe) {
                dispatch({ type: "PSYCHIC_PROBE_REROLL", dieIndex });
              } else if (view.step === "RollStep" && isMyTurn) {
                if (modifyDieMode === "herd_culler") {
                  dispatch({ type: "USE_HERD_CULLER", dieIndex });
                } else if (modifyDieMode === "bg_dweller") {
                  dispatch({ type: "BACKGROUND_DWELLER_REROLL", dieIndex });
                } else if (
                  modifyDieMode === "stretchy" ||
                  modifyDieMode === "plot_twist"
                ) {
                  setSelectedModifyDieIdx(dieIndex);
                } else {
                  dispatch({ type: "TOGGLE_LOCK_DIE", dieIndex });
                }
              }
            }}
          />

          {/* Compact Floating Tour Button */}
          {!tourOpen && (
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="absolute top-2 right-2 z-20 rounded-full border border-rose-400/65 bg-slate-950/90 hover:bg-rose-950/90 px-2.5 py-1 text-[11px] font-extrabold text-rose-200 shadow-lg cursor-pointer"
            >
              Hướng dẫn
            </button>
          )}
        </div>

        {/* Right / Below: 3-Card Power Market */}
        <aside
          data-tour="kot-shop"
          className="w-full lg:w-80 xl:w-88 shrink-0 rounded-2xl border border-slate-800 bg-slate-900/95 p-2.5 flex flex-col gap-2 overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {KOT_CUSTOM_ART.cardBackUrl && (
                <span
                  aria-hidden="true"
                  className="h-7 w-5 shrink-0 rounded bg-cover bg-center shadow border border-lime-400/50"
                  style={{
                    backgroundImage: `url(${KOT_CUSTOM_ART.cardBackUrl})`,
                  }}
                />
              )}
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 truncate">
                Chợ Power Cards ({view.deckCount} lá)
              </h3>
            </div>
            {isMyTurn && view.step === "BuyStep" && me && (
              <button
                type="button"
                disabled={busy || me.energy < 2}
                onClick={() => dispatch({ type: "SWEEP_MARKET" })}
                className="rounded-lg border border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-40 px-2 py-1 text-[10.5px] font-black text-amber-200 cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
              >
                <span>Quét Chợ (2</span>
                <KotEnergyCubeIcon className="h-3 w-3" />
                <span>)</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
            {view.marketCards.map((card, idx) => {
              const cost = me ? getEffectiveBuyCost(me, card) : card.cost;
              const canBuy =
                Boolean(me) &&
                isMyTurn &&
                view.step === "BuyStep" &&
                me!.energy >= cost &&
                !busy;
              const isOppHighlight =
                view.step === "OpportunistStep" &&
                view.opportunistMarketIndex === idx;

              return (
                <div
                  key={`${card.id}-${idx}`}
                  className={`rounded-xl border p-2 text-left flex flex-col justify-between gap-1.5 transition ${
                    isOppHighlight
                      ? "border-amber-400 bg-amber-500/15"
                      : canBuy
                        ? "border-emerald-400/70 bg-slate-950/90"
                        : "border-slate-800 bg-slate-950/70"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectedCard(card)}
                      className="shrink-0 rounded-lg overflow-hidden border border-slate-700/90 shadow-md hover:border-amber-400 transition cursor-pointer"
                      title={`Xem chi tiết ${card.nameVi}`}
                    >
                      <KotCardArt
                        card={card}
                        className="block w-[54px] h-[76px]"
                      />
                    </button>
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectedCard(card)}
                          className="text-left min-w-0 cursor-pointer"
                        >
                          <p className="text-xs font-black text-white leading-tight hover:text-amber-300">
                            {card.nameVi}
                          </p>
                          <span
                            className={`inline-block mt-0.5 rounded px-1.5 py-0.2 text-[9px] font-black uppercase ${
                              card.kind === "keep"
                                ? "bg-sky-500/20 text-sky-300 border border-sky-400/40"
                                : "bg-rose-500/20 text-rose-300 border border-rose-400/40"
                            }`}
                          >
                            {card.kind === "keep" ? "Giữ (Keep)" : "Dùng ngay"}
                          </span>
                        </button>
                        <span className="shrink-0 inline-flex items-center gap-0.5 rounded-lg bg-lime-500/20 border border-lime-400/50 px-1.5 py-0.5 font-mono text-xs font-black text-lime-300">
                          {cost}
                          <KotEnergyCubeIcon className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-300 leading-snug line-clamp-3">
                        {card.summaryVi}
                      </p>
                    </div>
                  </div>
                  {canBuy && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        dispatch({ type: "BUY_MARKET_CARD", marketIndex: idx })
                      }
                      className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 px-2 py-1 text-[11px] font-black text-slate-950 cursor-pointer inline-flex items-center justify-center gap-1"
                    >
                      <span>Mua ({cost}</span>
                      <KotEnergyCubeIcon className="h-3.5 w-3.5" />
                      <span>)</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Made in a Lab top-deck peek */}
          {view.topDeckCardPeek && me && (
            <div className="rounded-xl border border-violet-400/70 bg-violet-950/40 p-2 space-y-1.5">
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => setInspectedCard(view.topDeckCardPeek)}
                  className="shrink-0 rounded-lg overflow-hidden border border-violet-400/60 cursor-pointer"
                >
                  <KotCardArt
                    card={view.topDeckCardPeek}
                    className="block w-[46px] h-[64px]"
                  />
                </button>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black uppercase text-violet-300 truncate">
                      Phòng Lab: {view.topDeckCardPeek.nameVi}
                    </span>
                    <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-black text-lime-300 shrink-0">
                      {getEffectiveBuyCost(me, view.topDeckCardPeek)}
                      <KotEnergyCubeIcon className="h-3 w-3" />
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-300 leading-snug">
                    {view.topDeckCardPeek.summaryVi}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={
                  busy ||
                  me.energy < getEffectiveBuyCost(me, view.topDeckCardPeek)
                }
                onClick={() => dispatch({ type: "BUY_TOP_DECK_CARD" })}
                className="w-full rounded-lg bg-violet-500 hover:bg-violet-400 disabled:opacity-40 px-2 py-1 text-[11px] font-black text-white cursor-pointer"
              >
                Mua trực tiếp lá đỉnh
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* 3. BOTTOM CONTEXTUAL ACTION & REACTION BAR */}
      <section
        data-tour="kot-actions"
        className="shrink-0 rounded-2xl border border-slate-800 bg-slate-900/95 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="rounded-md bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] font-mono text-amber-300">
              Lượt {view.turnNumber}
            </span>
            <span className="text-white truncate">
              {view.step === "MatchOver"
                ? view.winReasonVi
                : view.step === "MonsterPickStep"
                  ? "Chọn Kaiju đại diện cho bạn"
                  : view.step === "YieldTokyoStep"
                    ? "Quyết định Ở lại hay Rút khỏi Tokyo"
                    : view.step === "DamageReactStep"
                      ? "Cửa sổ phòng thủ phản ứng"
                      : view.step === "PsychicProbeStep"
                        ? "Thăm Dò Tâm Linh — chọn xúc xắc ép tung lại"
                        : view.step === "OpportunistStep"
                          ? "Kẻ Cơ Hội — mua thẻ mới vừa lật"
                          : isMyTurn
                            ? view.step === "RollStep"
                              ? `Lượt của bạn: Chạm xúc xắc để giữ (còn ${view.rollsLeft} lần tung)`
                              : "Pha Mua thẻ Power (hoặc bấm Kết thúc lượt)"
                            : `Đang chờ ${activePlayer.displayName}...`}
            </span>
            {remainingSec !== null && (
              <span className="rounded-full bg-rose-500/20 border border-rose-400/60 px-2 py-0.5 font-mono text-[10.5px] font-black text-rose-200">
                {remainingSec}s
              </span>
            )}
          </div>
          {view.lastAction && (
            <p className="text-[11px] text-slate-400 truncate">
              {view.lastAction.labelVi}
            </p>
          )}
        </div>

        {/* Action Buttons per Step */}
        <div className="flex flex-wrap items-center gap-1.5">
          {view.step === "RollStep" && isMyTurn && me && (
            <>
              {(view.rollsLeft > 0 || me.tokens.smoke > 0) && (
                <button
                  type="button"
                  disabled={busy || view.dice.every((d) => d.locked)}
                  onClick={() => dispatch({ type: "REROLL_DICE" })}
                  className="rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 px-3 py-1.5 text-xs font-black text-slate-950 cursor-pointer disabled:cursor-not-allowed"
                >
                  {view.rollsLeft > 0
                    ? `Tung lại (${view.rollsLeft})`
                    : `Dùng Khói tung lại (${me.tokens.smoke})`}
                </button>
              )}

              {hasKeepKey(me, "stretchy") && me.energy >= 2 && (
                <button
                  type="button"
                  onClick={() =>
                    setModifyDieMode(
                      modifyDieMode === "stretchy" ? null : "stretchy"
                    )
                  }
                  className="rounded-xl border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-xs font-bold text-amber-200 cursor-pointer"
                >
                  Co Giãn (2⚡)
                </button>
              )}
              {me.keepCards.includes("plot_twist") && (
                <button
                  type="button"
                  onClick={() =>
                    setModifyDieMode(
                      modifyDieMode === "plot_twist" ? null : "plot_twist"
                    )
                  }
                  className="rounded-xl border border-fuchsia-400/60 bg-fuchsia-500/20 px-2.5 py-1.5 text-xs font-bold text-fuchsia-200 cursor-pointer"
                >
                  Lật Kịch Bản
                </button>
              )}
              {hasKeepKey(me, "herd_culler") && !me.usedHerdCullerThisTurn && (
                <button
                  type="button"
                  onClick={() =>
                    setModifyDieMode(
                      modifyDieMode === "herd_culler" ? null : "herd_culler"
                    )
                  }
                  className="rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-2.5 py-1.5 text-xs font-bold text-cyan-200 cursor-pointer"
                >
                  Đổi sang [1]
                </button>
              )}
              {hasKeepKey(me, "background_dweller") &&
                view.dice.some((d) => d.face === "3") && (
                  <button
                    type="button"
                    onClick={() =>
                      setModifyDieMode(
                        modifyDieMode === "bg_dweller" ? null : "bg_dweller"
                      )
                    }
                    className="rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-200 cursor-pointer"
                  >
                    Tung lại [3]
                  </button>
                )}

              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "CONFIRM_ROLL" })}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 px-3.5 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
              >
                Chốt xúc xắc
              </button>
            </>
          )}

          {view.step === "PsychicProbeStep" && isPendingMe && (
            <button
              type="button"
              disabled={busy}
              onClick={() => dispatch({ type: "PSYCHIC_PROBE_SKIP" })}
              className="rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Bỏ qua Thăm Dò
            </button>
          )}

          {view.step === "DamageReactStep" && isPendingMe && me && myHit && (
            <>
              <span className="text-xs font-black text-rose-300">
                Sắp nhận {myHit.amount} sát thương:
              </span>
              {hasKeepKey(me, "wings") && me.energy >= 2 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => dispatch({ type: "REACT_USE_WINGS" })}
                  className="rounded-xl bg-sky-500 hover:bg-sky-400 px-3 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
                >
                  Đôi Cánh (2⚡ — Chặn hết)
                </button>
              )}
              {hasKeepKey(me, "camouflage") && !myHit.camouflageRolled && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => dispatch({ type: "REACT_USE_CAMOUFLAGE" })}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
                >
                  Tung Ngụy Trang
                </button>
              )}
              {hasKeepKey(me, "rapid_healing") &&
                me.energy >= 2 &&
                !myInTokyo && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => dispatch({ type: "REACT_RAPID_HEAL" })}
                    className="rounded-xl bg-lime-400 hover:bg-lime-300 px-3 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
                  >
                    Hồi Máu Siêu Tốc (2⚡)
                  </button>
                )}
              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "REACT_ACCEPT_DAMAGE" })}
                className="rounded-xl border border-rose-500/60 bg-rose-500/20 hover:bg-rose-500/35 px-3 py-1.5 text-xs font-black text-rose-200 cursor-pointer"
              >
                Chấp nhận sát thương
              </button>
            </>
          )}

          {view.step === "YieldTokyoStep" && isPendingMe && me && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  dispatch({ type: "YIELD_TOKYO", yieldTokyo: false })
                }
                className="rounded-xl border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/35 px-3.5 py-1.5 text-xs font-black text-amber-200 cursor-pointer"
              >
                Ở lại Tokyo
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  dispatch({ type: "YIELD_TOKYO", yieldTokyo: true })
                }
                className="rounded-xl bg-rose-500 hover:bg-rose-400 px-3.5 py-1.5 text-xs font-black text-white cursor-pointer"
              >
                Rút khỏi Tokyo
                {hasKeepKey(me, "jets") ? " (Phản Lực: 0 HP mất)" : ""}
              </button>
            </>
          )}

          {view.step === "OpportunistStep" &&
            isPendingMe &&
            me &&
            opportunistCard && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => dispatch({ type: "OPPORTUNIST_BUY" })}
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
                >
                  Mua ké [{opportunistCard.nameVi}] (
                  {getEffectiveBuyCost(me, opportunistCard)}⚡)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => dispatch({ type: "OPPORTUNIST_SKIP" })}
                  className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Bỏ qua
                </button>
              </>
            )}

          {view.step === "BuyStep" && isMyTurn && me && (
            <>
              {hasKeepKey(me, "rapid_healing") &&
                !myInTokyo &&
                me.energy >= 2 &&
                me.hp < me.maxHp && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => dispatch({ type: "USE_RAPID_HEALING" })}
                    className="rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-200 cursor-pointer"
                  >
                    Hồi +1 Máu (2⚡)
                  </button>
                )}
              {hasKeepKey(me, "metamorph") && me.keepCards.length > 0 && (
                <div className="flex items-center gap-1">
                  {me.keepCards.slice(0, 3).map((cid) => {
                    const c = getKotCard(cid);
                    if (!c) return null;
                    return (
                      <button
                        key={`sell-${cid}`}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          dispatch({ type: "SELL_KEEP_CARD", cardId: cid })
                        }
                        className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 cursor-pointer"
                      >
                        Bán {c.nameVi} (+{c.cost}⚡)
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "END_TURN" })}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 px-4 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
              >
                Kết thúc lượt
              </button>
            </>
          )}

          {view.step === "MatchOver" && snapshot?.isHost && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendRoomAction({ type: "REMATCH" })}
              className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
            >
              Về Phòng Chờ
            </button>
          )}
        </div>
      </section>

      {/* Die Face Picker Popover for Stretchy / Plot Twist */}
      {(modifyDieMode === "stretchy" || modifyDieMode === "plot_twist") &&
        view.step === "RollStep" &&
        isMyTurn && (
          <div className="rounded-xl border border-amber-400/70 bg-slate-950/95 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-200">
              {modifyDieMode === "stretchy" ? "Co Giãn (2⚡)" : "Lật Kịch Bản"} — Chọn
              mặt mới cho xúc xắc #{selectedModifyDieIdx + 1} (chạm xúc xắc trên bàn
              để đổi viên):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_FACES.map((face) => (
                <button
                  key={face}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    dispatch({
                      type:
                        modifyDieMode === "stretchy"
                          ? "USE_STRETCHY"
                          : "USE_PLOT_TWIST",
                      dieIndex: selectedModifyDieIdx,
                      newFace: face,
                    })
                  }
                  className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-amber-400 hover:text-slate-950 px-2.5 py-1 text-xs font-black text-white cursor-pointer"
                >
                  {DIE_FACE_LABELS[face]}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setModifyDieMode(null)}
                className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-400 cursor-pointer"
              >
                Huỷ
              </button>
            </div>
          </div>
        )}

      {/* MONSTER PICK OVERLAY (Simultaneous Kaiju Selection at Match Start) */}
      {view.step === "MonsterPickStep" && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/80 bg-slate-900 p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-black text-amber-300">
                  Chọn Quái Thú Kaiju Của Bạn
                </h3>
                <p className="text-xs text-slate-300">
                  Mỗi người chọn 1 trong 6 Kaiju (không trùng nhau). Khi tất cả
                  chọn xong trận đấu sẽ bắt đầu ngay.
                </p>
              </div>
              {remainingSec !== null && (
                <span className="shrink-0 rounded-full bg-rose-500/20 border border-rose-400 px-2.5 py-1 font-mono text-xs font-black text-rose-200">
                  {remainingSec}s
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {KOT_MONSTER_IDS.map((mid) => {
                const m = KOT_MONSTERS[mid];
                const picker = view.players.find((p) => p.monsterId === mid);
                const pickedByMe = picker?.seatNo === viewerSeatNo;
                const takenByOther = Boolean(picker && !pickedByMe);

                return (
                  <button
                    key={mid}
                    type="button"
                    disabled={busy || takenByOther || me === null}
                    onClick={() =>
                      dispatch({ type: "PICK_MONSTER", monsterId: mid })
                    }
                    className={`rounded-2xl border-2 p-3 text-center space-y-1.5 transition ${
                      pickedByMe
                        ? "border-amber-400 bg-amber-500/15"
                        : takenByOther
                          ? "border-slate-800 bg-slate-950/50 opacity-50 cursor-not-allowed"
                          : "border-slate-700 bg-slate-950/85 hover:border-rose-400 cursor-pointer"
                    }`}
                  >
                    <div
                      className="mx-auto h-24 w-24 rounded-2xl border-2 border-slate-800 flex items-center justify-center shadow-lg overflow-hidden"
                      style={{
                        background: `radial-gradient(circle at 50% 45%, ${m.accentHex}66, ${m.secondaryHex}cc)`,
                      }}
                    >
                      <KotMonsterSprite
                        monsterId={mid}
                        variant="standee"
                        className="h-22 w-22 drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]"
                      />
                    </div>
                    <p className="text-sm font-black text-white">{m.name}</p>
                    <p className="text-[11px] font-bold text-amber-200">
                      {m.titleVi}
                    </p>
                    <p className="text-[10px] text-slate-400">{m.taglineVi}</p>
                    {picker && (
                      <span className="inline-block rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                        {pickedByMe ? "Bạn đã chọn" : picker.displayName}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CARD INSPECTOR MODAL */}
      {inspectedCard && (
        <div
          onClick={() => setInspectedCard(null)}
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border-2 border-amber-400/80 bg-slate-900 p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-start gap-3">
              <div className="shrink-0 rounded-xl overflow-hidden border-2 border-amber-400/60 shadow-xl bg-slate-950">
                <KotCardArt
                  card={inspectedCard}
                  className="block w-[104px] h-[146px]"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-black text-white leading-tight">
                      {inspectedCard.nameVi}
                    </h4>
                    <p className="text-[11px] font-bold text-slate-400">
                      {inspectedCard.nameEn}
                    </p>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-lime-500/20 border border-lime-400/60 px-2 py-1 font-mono text-sm font-black text-lime-300">
                    {inspectedCard.cost}
                    <KotEnergyCubeIcon className="h-4 w-4" />
                  </span>
                </div>
                <span
                  className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${
                    inspectedCard.kind === "keep"
                      ? "bg-sky-500/20 text-sky-300 border border-sky-400/50"
                      : "bg-rose-500/20 text-rose-300 border border-rose-400/50"
                  }`}
                >
                  {inspectedCard.kind === "keep"
                    ? "Thẻ Giữ (Keep — hiệu lực lâu dài)"
                    : "Thẻ Bỏ (Discard — kích hoạt tức thì)"}
                </span>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {inspectedCard.summaryVi}
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedCard(null)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE SPOTLIGHT TOUR */}
      <KingOfTokyoSpotlightTour
        key="match"
        open={tourOpen}
        steps={KOT_MATCH_TOUR_STEPS}
        anchorsRef={tourAnchorsRef}
        onClose={() => setTourOpen(false)}
      />
    </main>
  );
}

export function KingOfTokyoConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {
    targetVp: 20,
    reactionSeconds: 15,
  }) as KotConfig;
  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const patch = (next: Partial<KotConfig>) => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...next },
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="font-extrabold text-amber-300 text-xs">
          Mục Tiêu Điểm Thắng (★)
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([20, 15] as const).map((vp) => (
            <button
              key={vp}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => patch({ targetVp: vp })}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                (cfg.targetVp ?? 20) === vp
                  ? "border-amber-400 bg-amber-500/20 text-white"
                  : "border-slate-700 bg-slate-950/60 text-slate-300"
              } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
            >
              <p className="font-black text-xs">{vp}★</p>
              <p className="text-[10.5px] text-slate-400">
                {vp === 20 ? "Chuẩn 2nd Edition" : "Nhịp độ nhanh"}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="font-extrabold text-sky-300 text-xs">
          Thời Gian Cửa Sổ Phản Ứng (Rút Tokyo / Phòng Thủ / Kẻ Cơ Hội)
        </p>
        <div className="grid grid-cols-3 gap-2">
          {([15, 30, 0] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => patch({ reactionSeconds: sec })}
              className={`rounded-xl border px-2.5 py-2 text-center font-black text-xs transition ${
                (cfg.reactionSeconds ?? 15) === sec
                  ? "border-sky-400 bg-sky-500/20 text-white"
                  : "border-slate-700 bg-slate-950/60 text-slate-300"
              } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
            >
              {sec === 0 ? "Không giới hạn" : `${sec} giây`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function KingOfTokyoRulesContent() {
  return (
    <div className="space-y-3 text-slate-200 leading-relaxed">
      <section className="space-y-1">
        <h3 className="font-extrabold text-amber-300 text-sm">
          1. Mục tiêu chiến thắng
        </h3>
        <p>
          Trở thành quái thú đầu tiên đạt <strong>20★</strong> (hoặc{" "}
          <strong>15★</strong> ở chế độ nhanh) khi vẫn còn sống, HOẶC là quái
          thú cuối cùng sống sót trên đấu trường Tokyo.
        </p>
      </section>

      <section className="space-y-1">
        <h3 className="font-extrabold text-sky-300 text-sm">
          2. Diễn biến mỗi lượt
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Tung xúc xắc (tối đa 3 lần):</strong> Tung 6 viên xúc xắc
            đen (tối đa 8 viên nếu có <em>Mọc Thêm Đầu</em>). Chạm để khóa viên
            muốn giữ và tung lại các viên còn lại.
          </li>
          <li>
            <strong>Giải quyết kết quả:</strong> Bộ ba số{" "}
            <code>1 / 2 / 3</code> cho <code>1★ / 2★ / 3★</code> (+1★ mỗi viên
            dư); <strong>Sét ⚡</strong> cho Năng lượng; <strong>Tim</strong>{" "}
            hồi +1 Máu (chỉ ngoài Tokyo) hoặc giải Độc/Thu nhỏ;{" "}
            <strong>Vuốt</strong> gây sát thương.
          </li>
          <li>
            <strong>Quy tắc Tokyo City &amp; Tokyo Bay:</strong> Vào Tokyo
            nhận +1★, giữ tới đầu lượt kế nhận +2★. Người trong Tokyo đánh tất
            cả kẻ bên ngoài; kẻ bên ngoài đánh người trong Tokyo. Khi bị thương
            trong Tokyo, bạn có thể chọn <strong>Rút khỏi Tokyo</strong> để nhường
            chỗ cho người tấn công. Với 5–6 người có thêm Tokyo Bay (tự đóng khi
            còn ≤ 4 quái thú sống).
          </li>
          <li>
            <strong>Mua thẻ Power Cards:</strong> Dùng Năng lượng mua 1 trong 3
            thẻ mở trên Chợ (hoặc trả 2⚡ để Quét Chợ lật 3 thẻ mới). Bộ bài gồm
            đầy đủ 66 thẻ bản 2nd Edition.
          </li>
        </ul>
      </section>
    </div>
  );
}
