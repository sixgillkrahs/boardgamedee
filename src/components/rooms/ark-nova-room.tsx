"use client";

import React, { useMemo, useState } from "react";
import {
  ARK_MAPS,
  BUILDING_SPECS,
  getAnimalPlayCost,
  getAppealIncome,
  getAppealTargetForConservation,
  getBuildingAdjacencyFlags,
  getFinalScoringCard,
  getZooCard,
  type ArkActionId,
  type ArkAnimalCard,
  type ArkBuildingKind,
  type ArkCommand,
  type ArkConfig,
  type ArkConservationRewardId,
  type ArkContinent,
  type ArkMapId,
  type ArkMapSelection,
  type ArkPlayerView,
  type ArkPublicPlayerView,
  type ArkUniversityId,
  type ArkZooCard,
  type HexCoord,
} from "@/cartridges/ark-nova";
import { getArkSpriteBgStyle } from "@/canvas/ark-nova-atlas";
import {
  ArkCylinderIcon,
  ArkTokenIcon,
  getArkCardBgStyle,
  getArkProjectPhotoStyle,
  type ArkCardBgPanel,
  type ArkTokenId,
} from "@/canvas/ark-nova-tokens";
import {
  ArkNovaCanvas,
  type ArkBuildPreviewState,
} from "@/components/ark-nova-canvas";
import {
  ArkAssociationBoardGraphic,
  ArkBreakTrackBar,
  ArkBuildingsHelpSidebar,
  ArkConservationTrack,
  ArkReputationTrack,
  ArkZooBoardRightStrip,
} from "@/components/ark-nova-tracks";
import { ArkZooCardView } from "@/components/ark-nova-card";
import type { GameRoomModuleProps } from "./types";

const ACTION_META: Record<
  ArkActionId,
  { nameVi: string; shortVi: string; color: string; descI: string; descII: string }
> = {
  cards: {
    nameVi: "Thẻ Bài (Cards)",
    shortVi: "CARDS",
    color: "from-sky-600 to-blue-700 border-sky-400/60",
    descI: "Đẩy Break +2 • Rút bài chồng úp (Mức 5: Chộp Nhanh Display)",
    descII: "Rút mạnh hơn từ Display trong tầm Danh Tiếng • Chộp Nhanh từ mức 3+",
  },
  build: {
    nameVi: "Xây Dựng (Build)",
    shortVi: "BUILD",
    color: "from-amber-600 to-orange-700 border-amber-400/60",
    descI: "Xây 1 công trình cỡ ≤ sức mạnh (2$ mỗi ô)",
    descII: "Xây nhiều công trình tổng cỡ ≤ sức mạnh • Mở Nhà Bò Sát & Vườn Chim",
  },
  animals: {
    nameVi: "Động Vật (Animals)",
    shortVi: "ANIMALS",
    color: "from-emerald-600 to-green-700 border-emerald-400/60",
    descI: "Mức 2–4: thả 1 loài • Mức 5+: thả 2 loài từ tay",
    descII: "Mức 4+: thả 2 loài • Thả trực tiếp từ Display • Mức 5+: +1 Danh Tiếng",
  },
  sponsors: {
    nameVi: "Nhà Tài Trợ (Sponsors)",
    shortVi: "SPONSORS",
    color: "from-indigo-600 to-violet-700 border-indigo-400/60",
    descI: "Chơi 1 Nhà Tài Trợ cấp ≤ sức mạnh HOẶC Đẩy Break lấy 1× Tiền",
    descII: "Chơi nhiều Nhà Tài Trợ tổng cấp ≤ sức mạnh+1 HOẶC Đẩy Break lấy 2× Tiền",
  },
  association: {
    nameVi: "Hiệp Hội (Association)",
    shortVi: "ASSOC",
    color: "from-rose-600 to-pink-700 border-rose-400/60",
    descI: "2:+2 Danh Tiếng • 3:Đối Tác • 4:Đại Học • 5:Dự Án Bảo Tồn",
    descII: "Mở rộng 4 Đối Tác / 3 Đại Học • Quyên Góp (+1 Bảo Tồn) • Làm lại nhiệm vụ",
  },
};

const CONTINENT_VI: Record<ArkContinent, string> = {
  africa: "Châu Phi",
  americas: "Châu Mỹ",
  asia: "Châu Á",
  australia: "Châu Úc",
  europe: "Châu Âu",
};

const UNIVERSITY_VI: Record<ArkUniversityId, { name: string; bonus: string }> = {
  science_2: { name: "Đại Học Khoa Học", bonus: "+2 Khoa Học" },
  reputation_2_hand_5: {
    name: "Đại Học Truyền Thông",
    bonus: "+2 Danh Tiếng • Giới hạn tay 5 lá",
  },
  science_1_reputation_1: {
    name: "Đại Học Bảo Tồn",
    bonus: "+1 Khoa Học • +1 Danh Tiếng",
  },
};

const REWARD_VI: Record<ArkConservationRewardId, string> = {
  upgrade_action: "⬆ Nâng cấp 1 thẻ Hành Động (Mặt II)",
  extra_worker: "👷 +1 Nhân sự Hiệp Hội vĩnh viễn",
  partner_zoo_free: "🌍 Nhận miễn phí 1 Sở Thú Đối Tác",
  snap_free: "🃏 Chộp miễn phí 1 lá từ Display",
  money_5_per_break: "💰 +5 Tiền mỗi kỳ Break",
  x_token_3: "✖ Nhận ngay +3 X-Token",
  money_12: "💵 Nhận ngay +12 Tiền",
};

const BUILDING_ORDER: ArkBuildingKind[] = [
  "enclosure_1",
  "enclosure_2",
  "enclosure_3",
  "enclosure_4",
  "enclosure_5",
  "kiosk",
  "pavilion",
  "petting_zoo",
  "reptile_house",
  "large_bird_aviary",
];

function ZooCardTile({
  card,
  selected,
  badge,
  onClick,
  onInspect,
}: {
  card: ArkZooCard;
  selected?: boolean;
  compact?: boolean;
  badge?: string;
  onClick?: () => void;
  onInspect?: () => void;
}) {
  return (
    <ArkZooCardView
      card={card}
      variant="hand"
      selected={selected}
      badge={badge}
      onClick={onClick}
      onInspect={onInspect}
    />
  );
}

export function ArkNovaRoom({
  snapshot,
  isLobby,
  busy,
  isExpanded,
  sendRoomAction,
}: GameRoomModuleProps) {
  const view = (snapshot?.playerView ?? null) as ArkPlayerView | null;
  const config = (snapshot?.room.config ?? {
    mapSelection: "random_asymmetric",
    setupMode: "standard",
    interactiveEffects: true,
    soloDifficulty: "standard",
    turnTimerSeconds: null,
  }) as ArkConfig;

  const [activeTab, setActiveTab] = useState<"zoo" | "board" | "played">("zoo");
  const [inspectedSeatNo, setInspectedSeatNo] = useState<number | null>(null);
  const [selectedActionId, setSelectedActionId] = useState<ArkActionId | null>(
    null
  );
  const [xSpend, setXSpend] = useState(0);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedDisplaySlot, setSelectedDisplaySlot] = useState<number | null>(
    null
  );
  const [selectedEnclosureId, setSelectedEnclosureId] = useState<string | null>(
    null
  );
  const [buildPreview, setBuildPreview] = useState<ArkBuildPreviewState | null>(
    null
  );
  const [setupSelection, setSetupSelection] = useState<string[]>([]);
  const [multiDiscardSel, setMultiDiscardSel] = useState<string[]>([]);
  const [assocTask, setAssocTask] = useState<
    "reputation" | "partner_zoo" | "university" | "conservation_project"
  >("reputation");
  const [assocContinent, setAssocContinent] = useState<ArkContinent>("africa");
  const [assocUniversity, setAssocUniversity] =
    useState<ArkUniversityId>("science_2");
  const [assocProjectId, setAssocProjectId] = useState<string>("");
  const [assocProjectFromHand, setAssocProjectFromHand] = useState(false);
  const [assocTierIndex, setAssocTierIndex] = useState<0 | 1 | 2>(0);
  const [assocReleaseAnimalId, setAssocReleaseAnimalId] = useState<string>("");
  const [assocDonate, setAssocDonate] = useState(false);
  const [inspectedCardModal, setInspectedCardModal] =
    useState<ArkZooCard | null>(null);
  const [interactiveTargetSeat, setInteractiveTargetSeat] = useState<
    number | null
  >(null);
  const [interactiveTargetAction, setInteractiveTargetAction] =
    useState<ArkActionId>("animals");

  const viewerSeatNo = snapshot?.viewerSeatNo ?? view?.viewerSeatNo ?? null;
  const myPlayer: ArkPublicPlayerView | null = useMemo(() => {
    if (!view || viewerSeatNo === null) return view?.players[0] ?? null;
    return view.players.find((p) => p.seatNo === viewerSeatNo) ?? view.players[0] ?? null;
  }, [view, viewerSeatNo]);

  const inspectedPlayer: ArkPublicPlayerView | null = useMemo(() => {
    if (!view) return null;
    if (inspectedSeatNo !== null) {
      return (
        view.players.find((p) => p.seatNo === inspectedSeatNo) ?? myPlayer
      );
    }
    return myPlayer;
  }, [view, inspectedSeatNo, myPlayer]);

  const isViewingSelf =
    Boolean(myPlayer && inspectedPlayer && myPlayer.seatNo === inspectedPlayer.seatNo);

  const isMyTurn = Boolean(
    view &&
      view.phase === "playing" &&
      viewerSeatNo !== null &&
      view.activeSeatNo === viewerSeatNo &&
      (!view.activePendingChoice ||
        view.activePendingChoice.seatNo === viewerSeatNo)
  );

  const activePending = view?.activePendingChoice ?? null;
  const isMyPending = Boolean(
    activePending && viewerSeatNo !== null && activePending.seatNo === viewerSeatNo
  );

  const dispatch = (command: ArkCommand) => {
    void sendRoomAction({ type: "MATCH_COMMAND", command });
  };

  const resetActionUi = () => {
    setSelectedActionId(null);
    setXSpend(0);
    setSelectedCardId(null);
    setSelectedDisplaySlot(null);
    setSelectedEnclosureId(null);
    setBuildPreview(null);
    setMultiDiscardSel([]);
  };

  const buildSlot = myPlayer?.actionOrder.find((s) => s.id === "build");
  const buildUpgraded = Boolean(buildSlot?.upgraded);

  // Eligible enclosures when selecting an Animal card
  const eligibleEnclosureIds = useMemo(() => {
    if (!myPlayer || !selectedCardId) return [];
    const card = getZooCard(selectedCardId);
    if (!card || card.kind !== "animal") return [];
    return myPlayer.buildings
      .filter((b) => {
        if (
          card.specialEnclosure &&
          b.kind === card.specialEnclosure &&
          b.usedCapacity + (card.specialSlotSize ?? 1) <= b.maxCapacity
        ) {
          return true;
        }
        if (!b.kind.startsWith("enclosure_")) return false;
        if (b.occupantCardIds.length > 0) return false;
        if (b.size < card.enclosureSize) return false;
        const ignoreHabitatAdj = myPlayer.playedSponsorIds.some((id) => {
          const sp = getZooCard(id);
          return sp?.kind === "sponsor" && sp.passiveKey === "diversity_researcher";
        });
        const adj = getBuildingAdjacencyFlags(myPlayer.mapId, b);
        if (!ignoreHabitatAdj && card.needsWaterAdj && !adj.adjacentWater) return false;
        if (!ignoreHabitatAdj && card.needsRockAdj && !adj.adjacentRock) return false;
        return true;
      })
      .map((b) => b.id);
  }, [myPlayer, selectedCardId]);

  const handleConfirmBuildPreview = () => {
    if (!buildPreview?.anchor) return;
    if (isMyPending && activePending?.type === "continue_build") {
      dispatch({
        type: "CONTINUE_BUILD_PLACE",
        buildingKind: buildPreview.kind,
        variantIndex: buildPreview.variantIndex,
        rotation: buildPreview.rotation,
        flipped: buildPreview.flipped,
        anchor: buildPreview.anchor,
      });
    } else {
      dispatch({
        type: "ACTION_BUILD",
        xTokensSpent: xSpend,
        buildingKind: buildPreview.kind,
        variantIndex: buildPreview.variantIndex,
        rotation: buildPreview.rotation,
        flipped: buildPreview.flipped,
        anchor: buildPreview.anchor,
      });
    }
    setBuildPreview(null);
    setSelectedActionId(null);
    setXSpend(0);
  };

  const startBuildPreview = (kind: ArkBuildingKind) => {
    setActiveTab("zoo");
    setInspectedSeatNo(myPlayer?.seatNo ?? null);
    setBuildPreview({
      kind,
      variantIndex: 0,
      rotation: 0,
      flipped: false,
      anchor: null,
    });
  };

  const getSlotStrength = (id: ArkActionId): number => {
    if (!myPlayer) return 1;
    const idx = myPlayer.actionOrder.findIndex((s) => s.id === id);
    if (idx < 0) return 1;
    const slot = myPlayer.actionOrder[idx];
    return Math.max(
      1,
      idx +
        1 +
        xSpend -
        slot.constrictionTokens * 2 +
        (slot.multiplierActive ? 2 : 0)
    );
  };

  const updateLobbyConfig = (patch: Partial<ArkConfig>) => {
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...config, ...patch },
    });
  };

  const myHandCards: ArkZooCard[] = useMemo(() => {
    return (myPlayer?.handCardIds ?? [])
      .map((id) => getZooCard(id))
      .filter((c): c is ArkZooCard => Boolean(c));
  }, [myPlayer?.handCardIds]);

  const selectedZooCard = selectedCardId ? getZooCard(selectedCardId) : null;

  return (
    <main
      className={`relative flex-1 min-h-0 flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0" : "p-0.5 sm:p-1.5"
      }`}
      style={{
        backgroundImage: "url(/sprites/ark-nova-table-bg.webp)",
        backgroundRepeat: "repeat",
        backgroundSize: "512px auto",
      }}
    >
      {/* MOBILE/TABLET (< lg) COMPACT STATUS BAR + VIEW SWITCHER */}
      {!isLobby && view && myPlayer && (
        <div className="lg:hidden shrink-0 mb-1 flex flex-wrap items-center justify-between gap-1 rounded-xl border border-amber-900/60 bg-slate-950/88 backdrop-blur-md px-2 py-1">
          {/* Players scoreboard pills */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {view.players.map((p, pIdx) => {
              const target = getAppealTargetForConservation(p.conservation);
              const score = p.appeal - target;
              const isAct = view.activeSeatNo === p.seatNo;
              const isInsp = inspectedPlayer?.seatNo === p.seatNo;
              return (
                <button
                  key={p.seatNo}
                  type="button"
                  onClick={() => {
                    setInspectedSeatNo(p.seatNo);
                    setActiveTab("zoo");
                  }}
                  className={`shrink-0 rounded-lg border px-2 py-0.5 text-left transition cursor-pointer ${
                    isInsp
                      ? "border-emerald-400 bg-emerald-950/80"
                      : isAct
                        ? "border-amber-400/70 bg-amber-950/40"
                        : "border-slate-700 bg-slate-950/70 hover:border-slate-500"
                  }`}
                >
                  <div className="flex items-center gap-1 text-[10px] font-extrabold">
                    <ArkCylinderIcon playerIndex={pIdx} size={14} />
                    <span
                      className={
                        isAct ? "text-amber-300" : "text-slate-100"
                      }
                    >
                      {isAct ? "▶ " : ""}
                      {p.displayName}
                    </span>
                    <span className="font-mono text-[9.5px] text-emerald-300">
                      ({score >= 0 ? `+${score}` : score})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9.5px] font-mono text-slate-300">
                    <span className="inline-flex items-center gap-0.5" title="Sức Hút / Mục tiêu">
                      <ArkTokenIcon id="appeal_ticket" size={12} />
                      {p.appeal}/{target}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-emerald-300" title="Bảo Tồn">
                      <ArkTokenIcon id="conservation_shield" size={12} />
                      {p.conservation}
                    </span>
                    <span className="text-amber-300" title="Tiền">
                      {p.money}$
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-sky-300" title="Danh Tiếng">
                      <ArkTokenIcon id="reputation_cap" size={12} />
                      {p.reputation}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-rose-300" title="X-Token">
                      <ArkTokenIcon id="x_token" size={12} className="invert" />
                      {p.xTokens}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Break / Solo Counter + Navigation Tabs */}
          <div className="flex items-center gap-1 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-mono font-extrabold text-amber-200">
              <ArkTokenIcon id="break_mug" size={13} className="invert" />
              {view.isSolo
                ? `${view.soloTurnsRemaining}/27 • ${view.breakRemaining}`
                : `${view.breakRemaining}/${view.breakMax}`}
            </span>

            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[10.5px] font-bold">
              <button
                type="button"
                onClick={() => setActiveTab("zoo")}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  activeTab === "zoo"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                🗺️ Sở Thú
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("board")}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  activeTab === "board"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                🏛️ Bảng Chung
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("played")}
                className={`px-2 py-0.5 rounded-md cursor-pointer ${
                  activeTab === "played"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                📋 Đã Chơi ({inspectedPlayer?.playedAnimalIds.length ?? 0}/
                {inspectedPlayer?.playedSponsorIds.length ?? 0})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN BGA-STYLE 2-COLUMN + RIGHT SCOREBOARD WORKSPACE */}
      <div className="flex-1 min-h-0 flex gap-1.5 relative w-full">
        {/* LEFT COLUMN (Desktop: 6-Card Folder Display + Reputation Track + Zoo Board) */}
        <div
          className={`flex-1 min-w-0 min-h-0 flex flex-col gap-1 ${
            !isLobby && view ? "lg:flex-[52]" : ""
          }`}
        >
          {/* DESKTOP TOP-LEFT: 6 MANILA FOLDER DISPLAY SLOTS (1..6) */}
          {!isLobby && view && myPlayer && (
            <div className="hidden lg:grid grid-cols-6 gap-1 shrink-0">
              {view.displayCardIds.map((cid, idx) => {
                const card = cid ? getZooCard(cid) : null;
                const repLimit =
                  myPlayer.reputation >= 12
                    ? 5
                    : myPlayer.reputation >= 9
                      ? 4
                      : myPlayer.reputation >= 6
                        ? 3
                        : myPlayer.reputation >= 3
                          ? 2
                          : 1;
                const inReach = idx <= repLimit;
                const isSel = selectedDisplaySlot === idx;
                return (
                  <div
                    key={`folder-${idx}`}
                    onClick={() => {
                      if (!card) return;
                      setSelectedDisplaySlot(idx);
                      setSelectedCardId(cid);
                    }}
                    className={`relative rounded-t-lg rounded-b-md border transition cursor-pointer overflow-hidden shadow-md flex flex-col ${
                      isSel
                        ? "border-amber-300 ring-2 ring-amber-300 bg-[#E9CE93]"
                        : inReach
                          ? "border-amber-800/70 bg-[#DFC388] hover:border-amber-400"
                          : "border-amber-900/50 bg-[#CBB077]/85 opacity-85 hover:opacity-100"
                    }`}
                  >
                    {/* Manila folder top bar with dark brown number tab 1..6 */}
                    <div className="flex items-center justify-between bg-[#C7A665] px-1.5 py-0.5 border-b border-amber-900/35">
                      <span className="text-[9px] font-black text-amber-950 truncate">
                        {card ? card.nameVi : `Ô ${idx + 1}`}
                      </span>
                      <span className="shrink-0 ml-1 rounded-sm bg-[#3E2414] px-1 text-[9.5px] font-mono font-black text-amber-100">
                        {idx + 1}
                      </span>
                    </div>
                    {card ? (
                      <div
                        style={getArkCardBgStyle(
                          card.kind === "animal"
                            ? 4
                            : card.kind === "sponsor"
                              ? 6
                              : 5
                        )}
                        className="p-1 flex items-center gap-1 min-h-[54px]"
                      >
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedCardModal(card);
                          }}
                          className="shrink-0 w-9 h-9 rounded-md border border-slate-900/40 bg-slate-950 cursor-help"
                          style={
                            ((card.kind === "animal" ||
                              card.kind === "sponsor") &&
                            card.customArtUrl
                              ? {
                                  backgroundImage: `url(${card.customArtUrl})`,
                                  backgroundSize: "cover",
                                  backgroundPosition: "center",
                                }
                              : null) ??
                            (card.kind === "project"
                              ? getArkProjectPhotoStyle(card.id)
                              : null) ??
                            getArkSpriteBgStyle(card.spriteKey)
                          }
                          title="Bấm xem chi tiết lá bài"
                        />
                        <div className="min-w-0 flex-1 text-[8.5px] leading-tight space-y-0.5 font-extrabold text-slate-900">
                          {card.kind === "animal" && (
                            <>
                              <div className="flex items-center gap-0.5 flex-wrap">
                                <span className="rounded bg-slate-900 px-1 text-amber-300">
                                  {card.cost}$
                                </span>
                                <span>C{card.enclosureSize}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="inline-flex items-center gap-0.5">
                                  <ArkTokenIcon id="appeal_ticket" size={10} />
                                  {card.appeal}
                                </span>
                                {card.conservation > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-emerald-900">
                                    <ArkTokenIcon
                                      id="conservation_shield"
                                      size={10}
                                    />
                                    {card.conservation}
                                  </span>
                                )}
                              </div>
                            </>
                          )}
                          {card.kind === "sponsor" && (
                            <>
                              <div className="text-sky-950">Cấp {card.level}</div>
                              <div className="truncate text-[8px] text-slate-700">
                                Tài Trợ
                              </div>
                            </>
                          )}
                          {card.kind === "project" && (
                            <>
                              <div className="text-emerald-950">Dự Án</div>
                              <div className="text-[8px] text-emerald-900">
                                +{card.tiers.map((t) => t.conservationReward).join("/")}🌿
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="min-h-[54px] flex items-center justify-center text-[9px] text-amber-950/60">
                        Trống
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* DESKTOP REPUTATION TRACK (1..15) DIRECTLY UNDER THE 6 FOLDERS */}
          {!isLobby && view && (
            <div className="hidden lg:block shrink-0">
              <ArkReputationTrack
                players={view.players}
                viewerSeatNo={viewerSeatNo}
                compact
              />
            </div>
          )}

          {/* ZOO BOARD AREA: LEFT BUILDINGS-HELP + CENTER 58-HEX CANVAS + RIGHT PARTNER/UNI STRIP */}
          <div className="flex-1 min-h-0 flex gap-1 relative w-full">
            {!isLobby && view && myPlayer && (activeTab === "zoo" || true) && (
              <div
                className={`h-full shrink-0 ${
                  activeTab !== "zoo" ? "hidden lg:block" : "block"
                }`}
              >
                <ArkBuildingsHelpSidebar
                  buildUpgraded={buildUpgraded}
                  maxBuildableSize={
                    isMyPending && activePending?.type === "continue_build"
                      ? activePending.remainingSize
                      : getSlotStrength("build")
                  }
                  playerMoney={myPlayer.money}
                  canInteract={
                    isMyTurn &&
                    (!isMyPending || activePending?.type === "continue_build")
                  }
                  selectedKind={buildPreview?.kind ?? null}
                  alreadyBuiltKinds={
                    isMyPending && activePending?.type === "continue_build"
                      ? activePending.alreadyBuiltKinds
                      : []
                  }
                  onPickBuilding={(kind) => {
                    if (!isMyPending) setSelectedActionId("build");
                    startBuildPreview(kind);
                  }}
                />
              </div>
            )}

            <div className="flex-1 min-w-0 min-h-0 relative w-full h-full">
              <ArkNovaCanvas
                mode={isLobby || !view ? "lobby" : "match"}
                inspectedPlayer={inspectedPlayer}
                isViewingSelf={isViewingSelf}
                buildUpgraded={buildUpgraded}
                buildPreview={buildPreview}
                eligibleEnclosureIds={eligibleEnclosureIds}
                selectedEnclosureId={selectedEnclosureId}
                onSelectAnchor={(coord: HexCoord) =>
                  setBuildPreview((prev) =>
                    prev ? { ...prev, anchor: coord } : null
                  )
                }
                onRotatePreview={() =>
                  setBuildPreview((prev) =>
                    prev ? { ...prev, rotation: (prev.rotation + 1) % 6 } : null
                  )
                }
                onFlipPreview={() =>
                  setBuildPreview((prev) =>
                    prev ? { ...prev, flipped: !prev.flipped } : null
                  )
                }
                onCycleVariantPreview={() =>
                  setBuildPreview((prev) =>
                    prev
                      ? {
                          ...prev,
                          variantIndex:
                            (prev.variantIndex + 1) %
                            BUILDING_SPECS[prev.kind].variants.length,
                        }
                      : null
                  )
                }
                onConfirmBuildPreview={handleConfirmBuildPreview}
                onCancelBuildPreview={() => setBuildPreview(null)}
                onSelectEnclosure={(encId) => setSelectedEnclosureId(encId)}
              />
            </div>

            {/* Right Edge of Player Zoo Board: Partner Zoos (4) + Universities (3) */}
            {!isLobby && view && inspectedPlayer && (
              <div
                className={`h-full shrink-0 ${
                  activeTab !== "zoo" ? "hidden lg:flex" : "flex"
                }`}
              >
                <ArkZooBoardRightStrip player={inspectedPlayer} />
              </div>
            )}
          </div>
        </div>

        {/* DESKTOP RIGHT COLUMN: CONSERVATION + ASSOCIATION + ACTIVE PROJECTS + PARCHMENT PLAYED MAT */}
        {!isLobby && view && myPlayer && inspectedPlayer && (
          <div className="hidden lg:flex lg:flex-[44] min-w-0 min-h-0 flex-col gap-1.5 overflow-y-auto pr-0.5">
            {/* 1. Conservation Track (0..10+ dark wood banner) */}
            <div className="shrink-0">
              <ArkConservationTrack
                players={view.players}
                viewerSeatNo={viewerSeatNo}
                compact
              />
            </div>

            {/* 2. Association Board with Left White Ready-Workers Tray (exact BGA match!) */}
            <div className="shrink-0 flex items-stretch gap-1">
              <div
                className="w-8 shrink-0 rounded-lg border border-slate-900/60 bg-slate-100/95 shadow flex flex-col items-center justify-evenly py-1"
                title="Nhân sự Hiệp Hội sẵn sàng của từng người chơi"
              >
                {view.players.map((p, pIdx) => (
                  <div
                    key={p.seatNo}
                    className="flex flex-col items-center leading-none"
                    title={`${p.displayName}: ${p.workersAvailable}/${p.workersTotal} nhân sự rảnh`}
                  >
                    <ArkCylinderIcon playerIndex={pIdx} size={16} />
                    <span className="text-[9px] font-mono font-black text-slate-900">
                      {p.workersAvailable}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex-1 min-w-0">
                <ArkAssociationBoardGraphic
                  association={view.association}
                  players={view.players}
                  viewerSeatNo={viewerSeatNo}
                  onSelectTask={(sel) => {
                    if (!isMyTurn || isMyPending) return;
                    setSelectedActionId("association");
                    setAssocTask(sel.task);
                    if (sel.continent) setAssocContinent(sel.continent);
                    if (sel.universityId) setAssocUniversity(sel.universityId);
                    if (sel.donate !== undefined) setAssocDonate(sel.donate);
                  }}
                />
              </div>
            </div>

            {/* 3. Active Conservation Projects Horizontal Row directly under Association Board */}
            <div className="shrink-0 grid grid-cols-3 gap-1">
              {view.association.activeProjects.map((slot) => {
                const pCard = getZooCard(slot.cardId);
                if (!pCard || pCard.kind !== "project") return null;
                const photoStyle = getArkProjectPhotoStyle(pCard.id);
                return (
                  <div
                    key={slot.cardId}
                    onClick={() => setInspectedCardModal(pCard)}
                    style={getArkCardBgStyle(5)}
                    className="rounded-lg border-2 border-emerald-800/80 p-1 shadow cursor-pointer hover:border-amber-300 flex flex-col gap-1"
                    title={`${pCard.nameVi}: ${pCard.descriptionVi}`}
                  >
                    <div className="flex items-center gap-1">
                      <div
                        className="shrink-0 w-9 h-7 rounded border border-slate-900/40 bg-slate-950"
                        style={photoStyle ?? getArkSpriteBgStyle(pCard.spriteKey)}
                      />
                      <span className="text-[9px] font-black text-emerald-950 leading-tight line-clamp-2">
                        {pCard.nameVi}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-0.5">
                      {pCard.tiers.map((tier, tIdx) => {
                        const ownerSeat = slot.tierOwners[tIdx];
                        const ownerIdx = ownerSeat
                          ? view.players.findIndex((pl) => pl.seatNo === ownerSeat)
                          : -1;
                        return (
                          <span
                            key={tIdx}
                            className={`flex-1 inline-flex items-center justify-center gap-0.5 rounded px-0.5 py-0.5 text-[8.5px] font-mono font-black border ${
                              ownerSeat
                                ? "border-amber-600 bg-amber-100 text-amber-950"
                                : "border-emerald-700/50 bg-white/75 text-emerald-950"
                            }`}
                          >
                            {ownerIdx >= 0 ? (
                              <ArkCylinderIcon playerIndex={ownerIdx} size={11} />
                            ) : (
                              <span>{tier.requiredCount}</span>
                            )}
                            <span>+{tier.conservationReward}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 4. Compact Break Track & 6-Step Strip */}
            <div className="shrink-0">
              <ArkBreakTrackBar
                breakMax={view.breakMax}
                breakRemaining={view.breakRemaining}
                breakCount={view.breakCount}
                isSolo={view.isSolo}
                soloTurnsRemaining={view.soloTurnsRemaining}
                soloBreakSchedule={view.soloBreakSchedule}
              />
            </div>

            {/* 5. Bottom-Right Crumpled Parchment Played-Cards Mat (Animals | Sponsors + Final Scoring) */}
            <div className="flex-1 min-h-[150px] rounded-xl border-2 border-amber-900/50 bg-[#ECE8BE] shadow-inner p-2 grid grid-cols-2 gap-2 overflow-y-auto">
              {/* Left Parchment Column: Played Animals */}
              <div className="rounded-lg bg-[#F7F6E5]/85 border border-amber-900/20 p-1.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between border-b border-amber-900/20 pb-1">
                  <span className="text-[10px] font-black text-emerald-950">
                    🦁 Động Vật ({inspectedPlayer.playedAnimalIds.length})
                  </span>
                  <span className="text-[9px] font-bold text-slate-600 truncate max-w-[90px]">
                    {inspectedPlayer.displayName}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {inspectedPlayer.playedAnimalIds.length === 0 ? (
                    <span className="text-[10px] text-slate-500 italic">
                      Chưa có động vật nào
                    </span>
                  ) : (
                    inspectedPlayer.playedAnimalIds.map((id) => {
                      const c = getZooCard(id);
                      if (!c) return null;
                      return (
                        <ZooCardTile
                          key={id}
                          card={c}
                          compact
                          onInspect={() => setInspectedCardModal(c)}
                        />
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Parchment Column: Played Sponsors + Secret Final Scoring */}
              <div className="rounded-lg bg-[#F7F6E5]/85 border border-amber-900/20 p-1.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between border-b border-amber-900/20 pb-1">
                  <span className="text-[10px] font-black text-sky-950">
                    💼 Nhà Tài Trợ ({inspectedPlayer.playedSponsorIds.length})
                  </span>
                  {isViewingSelf && inspectedPlayer.finalScoringCardIds && (
                    <span className="text-[9px] font-black text-amber-800">
                      🏆 {inspectedPlayer.finalScoringCardIds.length} Cuối Ván
                    </span>
                  )}
                </div>

                {isViewingSelf && inspectedPlayer.finalScoringCardIds && (
                  <div className="flex flex-col gap-1">
                    {inspectedPlayer.finalScoringCardIds.map((fsId) => {
                      const fs = getFinalScoringCard(fsId);
                      if (!fs) return null;
                      return (
                        <div
                          key={fsId}
                          style={getArkCardBgStyle(2)}
                          className="rounded-lg border border-amber-700/70 p-1 flex items-center gap-1.5 shadow-sm"
                          title={fs.descriptionVi}
                        >
                          <div
                            className="shrink-0 w-9 h-7 rounded border border-slate-900/35 bg-slate-950"
                            style={
                              getArkProjectPhotoStyle(fsId) ??
                              getArkSpriteBgStyle(fs.spriteKey)
                            }
                          />
                          <div className="min-w-0">
                            <p className="text-[9.5px] font-black text-amber-950 truncate">
                              🏆 {fs.nameVi}
                            </p>
                            <p className="text-[8.5px] font-semibold text-slate-700 line-clamp-1">
                              {fs.descriptionVi}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {inspectedPlayer.playedSponsorIds.length === 0 ? (
                    <span className="text-[10px] text-slate-500 italic">
                      Chưa có nhà tài trợ nào
                    </span>
                  ) : (
                    inspectedPlayer.playedSponsorIds.map((id) => {
                      const c = getZooCard(id);
                      if (!c) return null;
                      return (
                        <ZooCardTile
                          key={id}
                          card={c}
                          compact
                          onInspect={() => setInspectedCardModal(c)}
                        />
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FAR-RIGHT DESKTOP PLAYER SUMMARY SIDEBAR (Exact BGA right strip) */}
        {!isLobby && view && myPlayer && (
          <div className="hidden lg:flex w-[142px] xl:w-[158px] shrink-0 flex-col gap-1.5 overflow-y-auto">
            {/* Compact Deck & Break Info Header */}
            <div className="rounded-xl border border-amber-900/60 bg-[#F3E9D2]/95 p-1.5 text-slate-900 shadow space-y-1">
              <div className="flex items-center justify-between text-[10px] font-black">
                <span className="inline-flex items-center gap-1">
                  <ArkTokenIcon id="break_mug" size={13} />
                  {view.isSolo
                    ? `${view.soloTurnsRemaining}/27`
                    : `${view.breakRemaining}/${view.breakMax}`}
                </span>
                <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[9px] font-mono text-amber-300">
                  🃏 {view.deckCount}
                </span>
              </div>
              <div className="text-[9px] font-bold text-slate-700 truncate">
                {view.isSolo ? "Chế độ Solo 27 lượt" : `Vòng ${view.round} • Lượt ${view.turnNumber}`}
              </div>
            </div>

            {/* Vertical Player Summary Cards */}
            {view.players.map((p, pIdx) => {
              const target = getAppealTargetForConservation(p.conservation);
              const score = p.appeal - target;
              const isAct = view.activeSeatNo === p.seatNo;
              const isInsp = inspectedPlayer?.seatNo === p.seatNo;
              return (
                <button
                  key={p.seatNo}
                  type="button"
                  onClick={() => setInspectedSeatNo(p.seatNo)}
                  className={`w-full rounded-xl border-2 p-1.5 text-left transition cursor-pointer shadow ${
                    isInsp
                      ? "border-amber-400 bg-[#FFF8E6] ring-2 ring-amber-300/70"
                      : isAct
                        ? "border-emerald-500 bg-[#F2FCEB]"
                        : "border-amber-900/45 bg-[#EFE6D2]/92 hover:bg-[#FAF2E1]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <ArkCylinderIcon playerIndex={pIdx} size={15} />
                      <span className="text-[10.5px] font-black text-slate-900 truncate">
                        {p.displayName}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-black text-emerald-800">
                      {score >= 0 ? `+${score}` : score}
                    </span>
                  </div>
                  <div className="mt-1 grid grid-cols-3 gap-0.5 text-[9.5px] font-mono font-bold text-slate-800">
                    <span className="inline-flex items-center gap-0.5" title="Sức Hút / Mục tiêu">
                      <ArkTokenIcon id="appeal_ticket" size={11} />
                      {p.appeal}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-emerald-900" title="Bảo Tồn">
                      <ArkTokenIcon id="conservation_shield" size={11} />
                      {p.conservation}
                    </span>
                    <span className="inline-flex items-center gap-0.5" title="Danh Tiếng">
                      <ArkTokenIcon id="reputation_cap" size={11} />
                      {p.reputation}
                    </span>
                    <span className="text-amber-900 font-black" title="Tiền">
                      {p.money}$
                    </span>
                    <span className="inline-flex items-center gap-0.5" title="X-Token">
                      <ArkTokenIcon id="x_token" size={10} />
                      {p.xTokens}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-slate-700" title="Bài trên tay">
                      <ArkTokenIcon id="hand_cards" size={11} />
                      {p.handCount}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[8.5px] font-bold text-slate-600 border-t border-amber-900/15 pt-0.5">
                    <span>{ARK_MAPS[p.mapId].nameEn.split(" ")[0]} {ARK_MAPS[p.mapId].nameEn.split(" ")[1]}</span>
                    <span>
                      {isAct ? "▶ Đang đi" : `Thu +${getAppealIncome(p.appeal) + p.breakMoneyBonus}$`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* MOBILE-ONLY (< lg) SHARED BOARD OVERLAY TAB */}
        {!isLobby && view && activeTab === "board" && (
          <div className="lg:hidden absolute inset-0 z-20 bg-slate-950/94 backdrop-blur-md overflow-y-auto p-2.5 sm:p-4 space-y-3 rounded-xl border border-emerald-800/60">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <h2 className="text-sm font-extrabold text-emerald-300">
                  🏛️ Bảng Chung — Hàng Trưng Bày & Hiệp Hội
                </h2>
                <p className="text-[11px] text-slate-400">
                  Chồng bài còn {view.deckCount} lá • Thu nhập Break:{" "}
                  <span className="text-amber-300 font-bold">
                    {myPlayer ? getAppealIncome(myPlayer.appeal) + myPlayer.breakMoneyBonus : 0}$
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("zoo")}
                className="rounded-lg border border-emerald-500/50 bg-emerald-600/20 px-3 py-1 text-xs font-bold text-emerald-200 cursor-pointer"
              >
                ← Về Bản Đồ
              </button>
            </div>

            <ArkBreakTrackBar
              breakMax={view.breakMax}
              breakRemaining={view.breakRemaining}
              breakCount={view.breakCount}
              isSolo={view.isSolo}
              soloTurnsRemaining={view.soloTurnsRemaining}
              soloBreakSchedule={view.soloBreakSchedule}
            />

            <ArkConservationTrack
              players={view.players}
              viewerSeatNo={viewerSeatNo}
            />

            <ArkReputationTrack
              players={view.players}
              viewerSeatNo={viewerSeatNo}
            />

            <div className="flex gap-2 overflow-x-auto pb-1 items-stretch">
              <div
                style={getArkCardBgStyle(3)}
                className="relative shrink-0 w-[84px] rounded-xl border-2 border-amber-400/70 shadow-lg flex flex-col items-center justify-end p-1.5 select-none"
              >
                <span className="rounded-md bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-mono font-black text-amber-200">
                  {view.deckCount} lá
                </span>
              </div>
              {view.displayCardIds.map((cid, idx) => {
                const card = cid ? getZooCard(cid) : null;
                if (!card) return null;
                return (
                  <ZooCardTile
                    key={`${cid}-${idx}`}
                    card={card}
                    compact
                    badge={`#${idx + 1}`}
                    selected={selectedDisplaySlot === idx}
                    onClick={() => {
                      setSelectedDisplaySlot(idx);
                      setSelectedCardId(cid);
                    }}
                    onInspect={() => setInspectedCardModal(card)}
                  />
                );
              })}
            </div>

            <ArkAssociationBoardGraphic
              association={view.association}
              players={view.players}
              viewerSeatNo={viewerSeatNo}
              onSelectTask={(sel) => {
                if (!isMyTurn || isMyPending) return;
                setSelectedActionId("association");
                setAssocTask(sel.task);
                if (sel.continent) setAssocContinent(sel.continent);
                if (sel.universityId) setAssocUniversity(sel.universityId);
                if (sel.donate !== undefined) setAssocDonate(sel.donate);
              }}
            />

            <div className="space-y-1.5">
              {view.association.activeProjects.map((slot) => {
                const pCard = getZooCard(slot.cardId);
                if (!pCard || pCard.kind !== "project") return null;
                return (
                  <div
                    key={slot.cardId}
                    style={getArkCardBgStyle(5)}
                    className="rounded-xl border-2 border-emerald-700/80 p-2 flex items-center gap-2 shadow"
                  >
                    <div
                      className="shrink-0 w-14 h-11 rounded-lg border border-slate-900/40 bg-slate-950"
                      style={
                        getArkProjectPhotoStyle(pCard.id) ??
                        getArkSpriteBgStyle(pCard.spriteKey)
                      }
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-emerald-950">
                        {pCard.nameVi}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-800">
                        {pCard.descriptionVi}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MOBILE-ONLY (< lg) PLAYED CARDS & FINAL SCORING TAB */}
        {!isLobby && view && inspectedPlayer && activeTab === "played" && (
          <div className="lg:hidden absolute inset-0 z-20 bg-slate-950/94 backdrop-blur-md overflow-y-auto p-2.5 sm:p-4 space-y-3 rounded-xl border border-emerald-800/60">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="text-sm font-extrabold text-emerald-300">
                📋 Hồ Sơ Sở Thú — {inspectedPlayer.displayName}
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab("zoo")}
                className="rounded-lg border border-emerald-500/50 bg-emerald-600/20 px-3 py-1 text-xs font-bold text-emerald-200 cursor-pointer"
              >
                ← Về Bản Đồ
              </button>
            </div>

            {isViewingSelf && inspectedPlayer.finalScoringCardIds && (
              <div className="space-y-1">
                <h3 className="text-xs font-extrabold uppercase text-amber-300">
                  🏆 Thẻ Tính Điểm Cuối Ván
                </h3>
                <div className="flex flex-wrap gap-2">
                  {inspectedPlayer.finalScoringCardIds.map((fsId) => {
                    const fs = getFinalScoringCard(fsId);
                    if (!fs) return null;
                    return (
                      <div
                        key={fsId}
                        style={getArkCardBgStyle(2)}
                        className="rounded-xl border-2 border-amber-700/80 p-2 max-w-xs flex items-center gap-2 shadow-md"
                      >
                        <div
                          className="shrink-0 w-14 h-12 rounded-lg border border-slate-900/40 bg-slate-950"
                          style={
                            getArkProjectPhotoStyle(fsId) ??
                            getArkSpriteBgStyle(fs.spriteKey)
                          }
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-black text-amber-950">
                            {fs.nameVi}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-800 mt-0.5 leading-snug">
                            {fs.descriptionVi}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-extrabold uppercase text-emerald-300">
                🦁 Động Vật ({inspectedPlayer.playedAnimalIds.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {inspectedPlayer.playedAnimalIds.map((id) => {
                  const c = getZooCard(id);
                  return c ? (
                    <ZooCardTile
                      key={id}
                      card={c}
                      compact
                      onInspect={() => setInspectedCardModal(c)}
                    />
                  ) : null;
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-extrabold uppercase text-indigo-300">
                💼 Nhà Tài Trợ ({inspectedPlayer.playedSponsorIds.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {inspectedPlayer.playedSponsorIds.map((id) => {
                  const c = getZooCard(id);
                  return c ? (
                    <ZooCardTile
                      key={id}
                      card={c}
                      compact
                      onInspect={() => setInspectedCardModal(c)}
                    />
                  ) : null;
                })}
              </div>
            </div>
          </div>
        )}

        {/* LOBBY FLOATING OVERLAY */}
        {(isLobby || !view) && snapshot && (
          <div className="absolute inset-x-0 bottom-2 sm:bottom-5 z-20 flex flex-col items-center pointer-events-none px-2 sm:px-4">
            <div className="pointer-events-auto w-full max-w-2xl max-h-[82dvh] overflow-y-auto rounded-2xl border border-emerald-500/45 bg-slate-950/92 backdrop-blur-md p-3 sm:p-4 shadow-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div>
                  <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-emerald-300">
                    🌿 Sảnh Chờ Ark Nova ({snapshot.seats.length}/4 Người Chơi)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Hỗ trợ chơi Solo 1 người (27 lượt) hoặc 2–4 người kèm Bot AI chiến thuật.
                  </p>
                </div>
              </div>

              {/* Seats */}
              <div className="flex flex-wrap gap-2">
                {snapshot.seats.map((seat) => {
                  const isHostSeat = seat.actorId === snapshot.room.hostActorId;
                  const canKick = snapshot.isHost && !isHostSeat;
                  return (
                    <div
                      key={seat.seatNo}
                      className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-slate-900/90 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-mono font-bold text-emerald-300">
                        #{seat.seatNo}
                      </span>
                      <span className="font-bold text-white max-w-[110px] truncate">
                        {seat.displayName}
                      </span>
                      {isHostSeat ? (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          Chủ
                        </span>
                      ) : seat.isBot ? (
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                          Bot AI
                        </span>
                      ) : null}
                      {canKick && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "REMOVE_SEAT",
                              targetSeatNo: seat.seatNo,
                            })
                          }
                          className="rounded bg-rose-500/20 hover:bg-rose-500/40 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Quick Host Config */}
              {snapshot.isHost && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <label className="space-y-1">
                    <span className="font-bold text-slate-300 block">Bản Đồ</span>
                    <select
                      value={config.mapSelection}
                      onChange={(e) =>
                        updateLobbyConfig({
                          mapSelection: e.target.value as ArkMapSelection,
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                    >
                      <option value="random_asymmetric">Ngẫu nhiên (4 Map)</option>
                      <option value="map_a">Map A (Nhập Môn)</option>
                      <option value="map_0">Map 0 (Tiêu Chuẩn)</option>
                      <option value="map_1">Map 1 (Tháp Quan Sát)</option>
                      <option value="map_3">Map 3 (Hồ Bạc)</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-bold text-slate-300 block">Chia Bài Đầu</span>
                    <select
                      value={config.setupMode}
                      onChange={(e) =>
                        updateLobbyConfig({
                          setupMode: e.target.value as ArkConfig["setupMode"],
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                    >
                      <option value="standard">Chuẩn (8 giữ 4)</option>
                      <option value="draft" disabled={snapshot.seats.length < 2}>
                        BGA Draft (4+4)
                      </option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-bold text-slate-300 block">
                      {snapshot.seats.length === 1 ? "Độ Khó Solo" : "Tương Tác"}
                    </span>
                    {snapshot.seats.length === 1 ? (
                      <select
                        value={config.soloDifficulty}
                        onChange={(e) =>
                          updateLobbyConfig({
                            soloDifficulty: e.target
                              .value as ArkConfig["soloDifficulty"],
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      >
                        <option value="standard">Thường (Appeal 20)</option>
                        <option value="hard">Khó (Appeal 10)</option>
                      </select>
                    ) : (
                      <select
                        value={config.interactiveEffects ? "on" : "off"}
                        onChange={(e) =>
                          updateLobbyConfig({
                            interactiveEffects: e.target.value === "on",
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                      >
                        <option value="on">Đầy đủ (Độc/Trộm/Siết)</option>
                        <option value="off">Thân thiện (Solo Icons)</option>
                      </select>
                    )}
                  </label>

                  <label className="space-y-1">
                    <span className="font-bold text-slate-300 block">Đồng Hồ Lượt</span>
                    <select
                      value={config.turnTimerSeconds ?? "off"}
                      onChange={(e) =>
                        updateLobbyConfig({
                          turnTimerSeconds:
                            e.target.value === "off"
                              ? null
                              : Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                    >
                      <option value="off">Không giới hạn</option>
                      <option value="90">90 giây / lượt</option>
                      <option value="180">180 giây / lượt</option>
                    </select>
                  </label>
                </div>
              )}

              {/* Lobby Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {snapshot.isHost && snapshot.seats.length < 4 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                    className="rounded-xl border border-sky-500/50 bg-sky-500/20 hover:bg-sky-500/35 px-3 py-2 text-xs font-bold text-sky-200 cursor-pointer"
                  >
                    + Thêm Bot AI
                  </button>
                )}
                {snapshot.isHost ? (
                  <button
                    type="button"
                    disabled={busy || !snapshot.configValidation.valid}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-40 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer"
                  >
                    {snapshot.seats.length === 1
                      ? "▶ Bắt Đầu Solo 27 Lượt"
                      : "▶ Bắt Đầu Ván Ark Nova"}
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-slate-400">
                    Đang chờ chủ phòng bắt đầu...
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PHASE OVERLAYS: SETUP KEEP / BGA DRAFT / BREAK DISCARD / PENDING MODALS / FINAL SCOREBOARD */}
        {!isLobby && view && myPlayer && (
          <>
            {/* 1. SETUP KEEP (8 -> 4) */}
            {view.phase === "setup_keep" && !myPlayer.setupReady && (
              <div className="absolute inset-0 z-30 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
                <div className="w-full max-w-4xl max-h-[90%] overflow-y-auto rounded-2xl border border-emerald-400/50 bg-slate-900/95 p-3 sm:p-5 space-y-3 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-emerald-300">
                        🌿 Chọn Giữ Đúng 4 Lá Bài Khởi Đầu ({setupSelection.length}/4)
                      </h3>
                      <p className="text-xs text-slate-400">
                        4 lá còn lại sẽ được bỏ vào chồng bài bỏ. Bạn đang ở{" "}
                        <span className="text-emerald-200 font-bold">
                          {ARK_MAPS[myPlayer.mapId].nameVi}
                        </span>
                        .
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || setupSelection.length !== 4}
                      onClick={() => {
                        dispatch({
                          type: "SETUP_KEEP_CARDS",
                          cardIds: setupSelection,
                        });
                        setSetupSelection([]);
                      }}
                      className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                    >
                      ✓ Xác Nhận Giữ 4 Lá
                    </button>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {(myPlayer.setupPendingCardIds ?? []).map((cid) => {
                      const card = getZooCard(cid);
                      if (!card) return null;
                      const isSel = setupSelection.includes(cid);
                      return (
                        <ZooCardTile
                          key={cid}
                          card={card}
                          selected={isSel}
                          badge={isSel ? "GIỮ" : undefined}
                          onClick={() =>
                            setSetupSelection((prev) =>
                              prev.includes(cid)
                                ? prev.filter((x) => x !== cid)
                                : prev.length < 4
                                  ? [...prev, cid]
                                  : prev
                            )
                          }
                          onInspect={() => setInspectedCardModal(card)}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 2. BGA DRAFT (4+4) */}
            {view.phase === "setup_draft" && !myPlayer.setupReady && (
              <div className="absolute inset-0 z-30 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
                <div className="w-full max-w-3xl max-h-[90%] overflow-y-auto rounded-2xl border border-amber-400/50 bg-slate-900/95 p-3 sm:p-5 space-y-3 shadow-2xl">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-amber-300">
                      🃏 BGA Draft — Vòng {view.draftRound}/2 (Bước {view.draftPassStep + 1}/2)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Chọn 1 lá bài giữ lại, phần còn lại sẽ chuyền sang người chơi kế tiếp. (Đã giữ:{" "}
                      {myPlayer.setupKeptCardIds?.length ?? 0}/4)
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {(myPlayer.setupPendingCardIds ?? []).map((cid) => {
                      const card = getZooCard(cid);
                      if (!card) return null;
                      return (
                        <ZooCardTile
                          key={cid}
                          card={card}
                          onClick={() =>
                            dispatch({ type: "SETUP_DRAFT_PICK", cardId: cid })
                          }
                          onInspect={() => setInspectedCardModal(card)}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 3. SIMULTANEOUS COFFEE BREAK DISCARD */}
            {view.phase === "break_discard" && myPlayer.breakDiscardNeeded > 0 && (
              <div className="absolute inset-0 z-30 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
                <div className="w-full max-w-3xl max-h-[90%] overflow-y-auto rounded-2xl border border-amber-400/60 bg-slate-900/95 p-3 sm:p-5 space-y-3 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-amber-300">
                        ☕ Nghỉ Giải Lao — Bỏ {myPlayer.breakDiscardNeeded} Lá Về Giới Hạn Tay ({myPlayer.handLimit})
                      </h3>
                      <p className="text-xs text-slate-400">
                        Đã chọn bỏ: {multiDiscardSel.length}/{myPlayer.breakDiscardNeeded}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        busy ||
                        multiDiscardSel.length !== myPlayer.breakDiscardNeeded
                      }
                      onClick={() => {
                        dispatch({
                          type: "BREAK_DISCARD",
                          cardIds: multiDiscardSel,
                        });
                        setMultiDiscardSel([]);
                      }}
                      className="rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                    >
                      ✓ Bỏ Bài & Nhận Thu Nhập
                    </button>
                  </div>
                  <div className="relative rounded-lg overflow-hidden border border-amber-700/60">
                    <img
                      src="/sprites/ark-nova-break-steps.webp"
                      alt="6 bước Nghỉ Giải Lao Ark Nova"
                      className="w-full h-auto block"
                    />
                    <div className="pointer-events-none absolute inset-y-0 left-0 w-[11.5%] border-2 border-amber-300 bg-amber-400/20 animate-pulse" />
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {myHandCards.map((card) => {
                      const isSel = multiDiscardSel.includes(card.id);
                      return (
                        <ZooCardTile
                          key={card.id}
                          card={card}
                          selected={isSel}
                          badge={isSel ? "BỎ" : undefined}
                          onClick={() =>
                            setMultiDiscardSel((prev) =>
                              prev.includes(card.id)
                                ? prev.filter((x) => x !== card.id)
                                : prev.length < myPlayer.breakDiscardNeeded
                                  ? [...prev, card.id]
                                  : prev
                            )
                          }
                          onInspect={() => setInspectedCardModal(card)}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 4. PENDING SUB-DECISION MODALS */}
            {isMyPending && activePending && activePending.type !== "continue_build" && activePending.type !== "continue_animals" && activePending.type !== "continue_sponsors" && (
              <div className="absolute inset-0 z-30 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
                <div className="w-full max-w-3xl max-h-[90%] overflow-y-auto rounded-2xl border border-emerald-400/60 bg-slate-900/95 p-3 sm:p-5 space-y-3 shadow-2xl">
                  {activePending.type === "discard_cards" && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-amber-300">
                          {activePending.reason} ({multiDiscardSel.length}/
                          {Math.min(activePending.count, myHandCards.length)})
                        </h3>
                        <button
                          type="button"
                          disabled={
                            multiDiscardSel.length !==
                            Math.min(activePending.count, myHandCards.length)
                          }
                          onClick={() => {
                            dispatch({
                              type: "RESOLVE_DISCARD",
                              cardIds: multiDiscardSel,
                            });
                            setMultiDiscardSel([]);
                          }}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 disabled:opacity-40 cursor-pointer"
                        >
                          ✓ Xác Nhận Bỏ
                        </button>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        {myHandCards.map((c) => {
                          const sel = multiDiscardSel.includes(c.id);
                          return (
                            <ZooCardTile
                              key={c.id}
                              card={c}
                              selected={sel}
                              badge={sel ? "BỎ" : undefined}
                              onClick={() =>
                                setMultiDiscardSel((prev) =>
                                  prev.includes(c.id)
                                    ? prev.filter((x) => x !== c.id)
                                    : prev.length < activePending.count
                                      ? [...prev, c.id]
                                      : prev
                                )
                              }
                            />
                          );
                        })}
                      </div>
                    </>
                  )}

                  {activePending.type === "snap_display" && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-sky-300">
                          🃏 {activePending.reason}
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: "RESOLVE_SNAP_DISPLAY",
                              displaySlotIndex: -1,
                            })
                          }
                          className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200 cursor-pointer"
                        >
                          Rút từ chồng úp
                        </button>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        {view.displayCardIds
                          .slice(0, activePending.maxSlotIndex + 1)
                          .map((cid, idx) => {
                            const c = cid ? getZooCard(cid) : null;
                            if (!c) return null;
                            return (
                              <ZooCardTile
                                key={`${cid}-${idx}`}
                                card={c}
                                badge={`#${idx + 1}`}
                                onClick={() =>
                                  dispatch({
                                    type: "RESOLVE_SNAP_DISPLAY",
                                    displaySlotIndex: idx,
                                  })
                                }
                              />
                            );
                          })}
                      </div>
                    </>
                  )}

                  {activePending.type === "choose_conservation_reward" && (
                    <>
                      <h3 className="text-sm font-extrabold text-emerald-300">
                        🌿 Chạm Mốc {activePending.milestone} Bảo Tồn — Chọn 1 Phần Thưởng Vĩnh Viễn!
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activePending.availableRewards.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: "RESOLVE_CONSERVATION_REWARD",
                                rewardId: r,
                              })
                            }
                            className="rounded-xl border border-emerald-500/50 bg-emerald-950/60 hover:bg-emerald-900/70 p-2.5 text-left text-xs font-bold text-emerald-100 cursor-pointer"
                          >
                            {REWARD_VI[r]}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {activePending.type === "choose_upgrade_action" && (
                    <>
                      <h3 className="text-sm font-extrabold text-amber-300">
                        ⬆ {activePending.reason}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {myPlayer.actionOrder
                          .filter((s) => !s.upgraded)
                          .map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: "RESOLVE_UPGRADE_ACTION",
                                  actionId: s.id,
                                })
                              }
                              className="rounded-xl border border-amber-400/60 bg-slate-950 hover:bg-amber-950/50 p-2.5 text-left cursor-pointer"
                            >
                              <div className="text-xs font-extrabold text-amber-200">
                                {ACTION_META[s.id].nameVi} → Mặt II
                              </div>
                              <p className="text-[10.5px] text-slate-300 mt-0.5">
                                {ACTION_META[s.id].descII}
                              </p>
                            </button>
                          ))}
                      </div>
                    </>
                  )}

                  {activePending.type === "choose_partner_zoo_free" && (
                    <>
                      <h3 className="text-sm font-extrabold text-emerald-300">
                        🌍 {activePending.reason}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {view.association.partnerZoosAvailable
                          .filter((c) => !myPlayer.partnerZoos.includes(c))
                          .map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: "RESOLVE_PARTNER_ZOO_FREE",
                                  continent: c,
                                })
                              }
                              className="rounded-xl border border-emerald-400/60 bg-emerald-950/70 hover:bg-emerald-800/70 px-4 py-2 text-xs font-extrabold text-emerald-100 cursor-pointer"
                            >
                              🌍 {CONTINENT_VI[c]} (-3$ Động Vật)
                            </button>
                          ))}
                      </div>
                    </>
                  )}

                  {activePending.type === "discard_final_scoring" && (
                    <>
                      <h3 className="text-sm font-extrabold text-amber-300">
                        🏆 Đạt 10 Bảo Tồn — Chọn 1 Lá Tính Điểm Cuối Ván Để BỎ (Giữ Lá Còn Lại)
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(myPlayer.finalScoringCardIds ?? []).map((fsId) => {
                          const fs = getFinalScoringCard(fsId);
                          if (!fs) return null;
                          return (
                            <button
                              key={fsId}
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: "RESOLVE_DISCARD_FINAL_SCORING",
                                  discardCardId: fsId,
                                })
                              }
                              className="rounded-xl border border-rose-500/50 bg-slate-950 hover:bg-rose-950/50 p-3 text-left cursor-pointer"
                            >
                              <div className="text-xs font-extrabold text-rose-200">
                                ✕ Bỏ: {fs.nameVi}
                              </div>
                              <p className="text-[11px] text-slate-300 mt-1">
                                {fs.descriptionVi}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {activePending.type === "choose_interactive_target" && (
                    <>
                      <h3 className="text-sm font-extrabold text-rose-300">
                        ⚔️ Kỹ Năng Tương Tác ({activePending.cardNameVi}):{" "}
                        {activePending.ability.toUpperCase()}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {view.players
                          .filter(
                            (p) =>
                              p.seatNo !== myPlayer.seatNo &&
                              (activePending.ability !== "pilfering" ||
                                p.appeal > myPlayer.appeal)
                          )
                          .map((opp) => (
                            <button
                              key={opp.seatNo}
                              type="button"
                              onClick={() => setInteractiveTargetSeat(opp.seatNo)}
                              className={`rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                                (interactiveTargetSeat ?? opp.seatNo) === opp.seatNo
                                  ? "border-rose-400 bg-rose-950/70 text-rose-100"
                                  : "border-slate-700 bg-slate-950 text-slate-300"
                              }`}
                            >
                              {opp.displayName} (🎫{opp.appeal} • 💰{opp.money})
                            </button>
                          ))}
                      </div>
                      {(activePending.ability === "venom" ||
                        activePending.ability === "constriction" ||
                        activePending.ability === "hypnosis") && (
                        <div className="flex flex-wrap gap-1.5">
                          {(["cards", "build", "animals", "sponsors", "association"] as ArkActionId[]).map(
                            (aid) => (
                              <button
                                key={aid}
                                type="button"
                                onClick={() => setInteractiveTargetAction(aid)}
                                className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                                  interactiveTargetAction === aid
                                    ? "border-amber-400 bg-amber-500/25 text-amber-200"
                                    : "border-slate-700 bg-slate-950 text-slate-300"
                                }`}
                              >
                                {ACTION_META[aid].shortVi}
                              </button>
                            )
                          )}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {activePending.ability === "pilfering" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const target =
                                  interactiveTargetSeat ??
                                  view.players.find(
                                    (p) =>
                                      p.seatNo !== myPlayer.seatNo &&
                                      p.appeal > myPlayer.appeal
                                  )?.seatNo;
                                if (target) {
                                  dispatch({
                                    type: "RESOLVE_INTERACTIVE_TARGET",
                                    targetSeatNo: target,
                                    pilferMode: "money",
                                  });
                                }
                              }}
                              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 cursor-pointer"
                            >
                              💰 Trộm {activePending.strength} Tiền
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const target =
                                  interactiveTargetSeat ??
                                  view.players.find(
                                    (p) =>
                                      p.seatNo !== myPlayer.seatNo &&
                                      p.appeal > myPlayer.appeal
                                  )?.seatNo;
                                if (target) {
                                  dispatch({
                                    type: "RESOLVE_INTERACTIVE_TARGET",
                                    targetSeatNo: target,
                                    pilferMode: "card",
                                  });
                                }
                              }}
                              className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                            >
                              🃏 Trộm 1 Lá Ngẫu Nhiên
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const target =
                                interactiveTargetSeat ??
                                view.players.find(
                                  (p) => p.seatNo !== myPlayer.seatNo
                                )?.seatNo;
                              if (target) {
                                dispatch({
                                  type: "RESOLVE_INTERACTIVE_TARGET",
                                  targetSeatNo: target,
                                  targetActionId: interactiveTargetAction,
                                });
                              }
                            }}
                            className="rounded-xl bg-rose-500 hover:bg-rose-400 px-4 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                          >
                            ✓ Kích Hoạt Lên Đối Thủ
                          </button>
                        )}
                      </div>
                    </>
                  )}

                  {activePending.type === "choose_pouch_cards" && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-amber-300">
                          🦘 Túi Bụng: Chọn tối đa {activePending.maxCards} lá (+2 Sức Hút/lá)
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            dispatch({
                              type: "RESOLVE_POUCH",
                              cardIds: multiDiscardSel,
                            });
                            setMultiDiscardSel([]);
                          }}
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 cursor-pointer"
                        >
                          ✓ Xác Nhận ({multiDiscardSel.length} lá)
                        </button>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        {myHandCards.map((c) => {
                          const sel = multiDiscardSel.includes(c.id);
                          return (
                            <ZooCardTile
                              key={c.id}
                              card={c}
                              selected={sel}
                              badge={sel ? "+2🎫" : undefined}
                              onClick={() =>
                                setMultiDiscardSel((prev) =>
                                  prev.includes(c.id)
                                    ? prev.filter((x) => x !== c.id)
                                    : prev.length < activePending.maxCards
                                      ? [...prev, c.id]
                                      : prev
                                )
                              }
                            />
                          );
                        })}
                      </div>
                    </>
                  )}

                  {activePending.type === "choose_clever_action" && (
                    <>
                      <h3 className="text-sm font-extrabold text-sky-300">
                        🦊 Khôn Ngoan (Clever): Chọn 1 thẻ Hành Động chuyển về ô số 1
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {myPlayer.actionOrder.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: "RESOLVE_CLEVER",
                                actionId: s.id,
                              })
                            }
                            className="rounded-xl border border-sky-500/50 bg-slate-950 hover:bg-sky-950/60 px-3 py-2 text-xs font-bold text-sky-200 cursor-pointer"
                          >
                            Ô {idx + 1}: {ACTION_META[s.id].shortVi}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* 5. FINAL SCOREBOARD OVERLAY */}
            {view.phase === "finished" && view.finalScores && (
              <div className="absolute inset-0 z-30 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3">
                <div className="w-full max-w-2xl rounded-2xl border border-amber-400/60 bg-slate-900/95 p-4 sm:p-6 shadow-2xl space-y-4">
                  <div className="text-center space-y-1">
                    <h2 className="text-lg sm:text-xl font-black text-amber-300">
                      🏆 Tổng Kết Ván Ark Nova
                    </h2>
                    <p className="text-xs text-slate-300">
                      {view.lastActionSummary}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {view.finalScores.map((sc, rank) => (
                      <div
                        key={sc.seatNo}
                        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                          rank === 0
                            ? "border-amber-400 bg-amber-950/35"
                            : "border-slate-700 bg-slate-950/80"
                        }`}
                      >
                        <div>
                          <span className="text-sm font-black text-white">
                            #{rank + 1} {sc.displayName}
                          </span>
                          <div className="text-[11px] text-slate-300 mt-0.5">
                            🎫 Sức Hút: {sc.appeal} • 🌿 Bảo Tồn: {sc.conservation}{" "}
                            (Thẻ cuối ván +{sc.finalScoringConservation}) • Mốc giao:{" "}
                            {sc.appealTarget}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-mono font-black text-emerald-300">
                            {sc.totalScore >= 0 ? `+${sc.totalScore}` : sc.totalScore} điểm
                          </div>
                          {sc.wonSolo !== undefined && (
                            <span
                              className={`text-[10.5px] font-bold ${
                                sc.wonSolo ? "text-emerald-300" : "text-rose-300"
                              }`}
                            >
                              {sc.wonSolo ? "THẮNG SOLO" : "CHƯA ĐẠT SOLO"}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {snapshot?.isHost && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void sendRoomAction({ type: "REMATCH" })}
                        className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                      >
                        🔄 Chơi Ván Mới
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* CARD DETAIL DOSSIER MODAL (Exact 1-to-1 Official Ark Nova Card Layout) */}
        {inspectedCardModal && (
          <div
            onClick={() => setInspectedCardModal(null)}
            className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3"
          >
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[330px]">
              <ArkZooCardView
                card={inspectedCardModal}
                variant="full"
                onClose={() => setInspectedCardModal(null)}
              />
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ACTION BAR + HAND DOCK (ACTIVE MATCH ONLY) */}
      {!isLobby && view && myPlayer && view.phase === "playing" && (
        <div className="shrink-0 mt-1 rounded-xl border border-emerald-900/70 bg-slate-900/95 p-1.5 sm:p-2 space-y-1.5">
          {/* Multi-step Continue Banner OR Selected Action Controls */}
          {isMyPending &&
            activePending &&
            (activePending.type === "continue_build" ||
              activePending.type === "continue_animals" ||
              activePending.type === "continue_sponsors") && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/60 bg-emerald-950/60 px-2.5 py-1.5 text-xs">
                <span className="font-extrabold text-emerald-200">
                  {activePending.type === "continue_build" &&
                    `🔨 Xây tiếp (Build II — còn ${activePending.remainingSize} ô): chọn công trình bên dưới hoặc bấm Xong!`}
                  {activePending.type === "continue_animals" &&
                    `🦁 Thả thêm ${activePending.remainingPlays} Động Vật nữa hoặc bấm Xong!`}
                  {activePending.type === "continue_sponsors" &&
                    `💼 Chơi thêm Nhà Tài Trợ (còn cấp ${activePending.remainingStrength}) hoặc bấm Xong!`}
                </span>
                <div className="flex items-center gap-1.5">
                  {view.canUndo && (
                    <button
                      type="button"
                      onClick={() => dispatch({ type: "UNDO_STEP" })}
                      className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 cursor-pointer"
                    >
                      ↩ Hoàn Tác
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: "FINISH_MULTI_STEP" });
                      resetActionUi();
                    }}
                    className="rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-extrabold text-slate-950 cursor-pointer"
                  >
                    ✓ Xong Lượt
                  </button>
                </div>
              </div>
            )}

          {/* Contextual Action Panel */}
          {isMyTurn && (selectedActionId || (isMyPending && (activePending?.type === "continue_build" || activePending?.type === "continue_animals" || activePending?.type === "continue_sponsors"))) && (
            <div className="rounded-lg border border-slate-700 bg-slate-950/90 p-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              {/* X-Token Booster */}
              {selectedActionId && !isMyPending && myPlayer.xTokens > 0 && (
                <div className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2 py-0.5">
                  <span className="font-bold text-rose-200">Dùng X:</span>
                  {[0, 1, 2].map(
                    (n) =>
                      n <= myPlayer.xTokens && (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setXSpend(n)}
                          className={`px-1.5 py-0.5 rounded font-mono font-black cursor-pointer ${
                            xSpend === n
                              ? "bg-rose-500 text-white"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          +{n}
                        </button>
                      )
                  )}
                </div>
              )}

              {/* BUILD PICKER */}
              {(selectedActionId === "build" ||
                (isMyPending && activePending?.type === "continue_build")) && (
                <div className="flex flex-wrap items-center gap-1">
                  {BUILDING_ORDER.map((bk) => {
                    const sp = BUILDING_SPECS[bk];
                    const maxSize =
                      isMyPending && activePending?.type === "continue_build"
                        ? activePending.remainingSize
                        : getSlotStrength("build");
                    const alreadyUsed =
                      isMyPending &&
                      activePending?.type === "continue_build" &&
                      activePending.alreadyBuiltKinds.includes(bk);
                    const disabled =
                      alreadyUsed ||
                      sp.size > maxSize ||
                      myPlayer.money < sp.cost ||
                      (Boolean(sp.requiresUpgrade) && !buildUpgraded);
                    return (
                      <button
                        key={bk}
                        type="button"
                        disabled={disabled}
                        onClick={() => startBuildPreview(bk)}
                        className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold cursor-pointer disabled:opacity-35 ${
                          buildPreview?.kind === bk
                            ? "border-amber-300 bg-amber-500/25 text-amber-200"
                            : "border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400"
                        }`}
                      >
                        {sp.nameVi} ({sp.cost}$)
                      </button>
                    );
                  })}
                </div>
              )}

              {/* CARDS ACTION */}
              {selectedActionId === "cards" && !isMyPending && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      dispatch({
                        type: "ACTION_CARDS",
                        xTokensSpent: xSpend,
                        mode: "draw",
                      });
                      resetActionUi();
                    }}
                    className="rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-1 font-extrabold text-slate-950 cursor-pointer"
                  >
                    🃏 Rút Bài (Sức mạnh {getSlotStrength("cards")})
                  </button>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      getSlotStrength("cards") <
                        (myPlayer.actionOrder.find((s) => s.id === "cards")
                          ?.upgraded
                          ? 3
                          : 5)
                    }
                    onClick={() => {
                      dispatch({
                        type: "ACTION_CARDS",
                        xTokensSpent: xSpend,
                        mode: "snap",
                        displaySlotIndex: selectedDisplaySlot ?? 0,
                      });
                      resetActionUi();
                    }}
                    className="rounded-lg border border-sky-400/60 bg-sky-950 hover:bg-sky-900 disabled:opacity-35 px-3 py-1 font-bold text-sky-200 cursor-pointer"
                  >
                    ⚡ Chộp Nhanh Display #{(selectedDisplaySlot ?? 0) + 1}
                  </button>
                </div>
              )}

              {/* ANIMALS ACTION */}
              {(selectedActionId === "animals" ||
                (isMyPending && activePending?.type === "continue_animals")) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedZooCard?.kind === "animal" ? (
                    <>
                      <span className="font-bold text-emerald-300">
                        {selectedZooCard.nameVi} (
                        {getAnimalPlayCost(
                          myPlayer,
                          selectedZooCard as ArkAnimalCard,
                          selectedDisplaySlot ?? undefined
                        )}
                        $)
                      </span>
                      {eligibleEnclosureIds.length === 0 ? (
                        <span className="text-rose-300 font-semibold">
                          Chưa có chuồng phù hợp (Cỡ {selectedZooCard.enclosureSize})
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const encId =
                              selectedEnclosureId &&
                              eligibleEnclosureIds.includes(selectedEnclosureId)
                                ? selectedEnclosureId
                                : eligibleEnclosureIds[0];
                            if (
                              isMyPending &&
                              activePending?.type === "continue_animals"
                            ) {
                              dispatch({
                                type: "CONTINUE_ANIMALS_PLAY",
                                cardId: selectedZooCard.id,
                                fromDisplaySlot:
                                  selectedDisplaySlot ?? undefined,
                                enclosureId: encId,
                              });
                            } else {
                              dispatch({
                                type: "ACTION_ANIMALS",
                                xTokensSpent: xSpend,
                                cardId: selectedZooCard.id,
                                fromDisplaySlot:
                                  selectedDisplaySlot ?? undefined,
                                enclosureId: encId,
                              });
                            }
                            resetActionUi();
                          }}
                          className="rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1 font-extrabold text-slate-950 cursor-pointer"
                        >
                          🦁 Thả Vào Chuồng{" "}
                          {selectedEnclosureId ? "(Đã chọn)" : "(Tự chọn ô hợp lệ)"}
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-300">
                      👆 Chọn 1 lá Động Vật ở hàng bài bên dưới (các chuồng hợp lệ sẽ phát sáng trên bản đồ)
                    </span>
                  )}
                </div>
              )}

              {/* SPONSORS ACTION */}
              {(selectedActionId === "sponsors" ||
                (isMyPending && activePending?.type === "continue_sponsors")) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {!isMyPending && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        dispatch({
                          type: "ACTION_SPONSORS",
                          xTokensSpent: xSpend,
                          mode: "break",
                        });
                        resetActionUi();
                      }}
                      className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1 font-extrabold text-slate-950 cursor-pointer"
                    >
                      ☕ Đẩy Break (+
                      {getSlotStrength("sponsors") *
                        (myPlayer.actionOrder.find((s) => s.id === "sponsors")
                          ?.upgraded
                          ? 2
                          : 1)}
                      $)
                    </button>
                  )}
                  {selectedZooCard?.kind === "sponsor" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          isMyPending &&
                          activePending?.type === "continue_sponsors"
                        ) {
                          dispatch({
                            type: "CONTINUE_SPONSORS_PLAY",
                            cardId: selectedZooCard.id,
                            fromDisplaySlot: selectedDisplaySlot ?? undefined,
                          });
                        } else {
                          dispatch({
                            type: "ACTION_SPONSORS",
                            xTokensSpent: xSpend,
                            mode: "play",
                            cardId: selectedZooCard.id,
                            fromDisplaySlot: selectedDisplaySlot ?? undefined,
                          });
                        }
                        resetActionUi();
                      }}
                      className="rounded-lg bg-indigo-500 hover:bg-indigo-400 px-3 py-1 font-extrabold text-white cursor-pointer"
                    >
                      💼 Kích Hoạt: {selectedZooCard.nameVi} (Cấp{" "}
                      {selectedZooCard.level})
                    </button>
                  ) : (
                    <span className="text-slate-300">
                      hoặc chọn 1 lá Nhà Tài Trợ bên dưới
                    </span>
                  )}
                </div>
              )}

              {/* ASSOCIATION ACTION */}
              {selectedActionId === "association" && !isMyPending && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={assocTask}
                    onChange={(e) =>
                      setAssocTask(
                        e.target.value as
                          | "reputation"
                          | "partner_zoo"
                          | "university"
                          | "conservation_project"
                      )
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-bold text-slate-100"
                  >
                    <option value="reputation">Mức 2: +2 Danh Tiếng</option>
                    <option value="partner_zoo">Mức 3: Sở Thú Đối Tác</option>
                    <option value="university">Mức 4: Trường Đại Học</option>
                    <option value="conservation_project">
                      Mức 5: Dự Án Bảo Tồn
                    </option>
                  </select>

                  {assocTask === "partner_zoo" && (
                    <select
                      value={assocContinent}
                      onChange={(e) =>
                        setAssocContinent(e.target.value as ArkContinent)
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100"
                    >
                      {view.association.partnerZoosAvailable.map((c) => (
                        <option key={c} value={c}>
                          {CONTINENT_VI[c]}
                        </option>
                      ))}
                    </select>
                  )}

                  {assocTask === "university" && (
                    <select
                      value={assocUniversity}
                      onChange={(e) =>
                        setAssocUniversity(e.target.value as ArkUniversityId)
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100"
                    >
                      {view.association.universitiesAvailable.map((u) => (
                        <option key={u} value={u}>
                          {UNIVERSITY_VI[u].name} ({UNIVERSITY_VI[u].bonus})
                        </option>
                      ))}
                    </select>
                  )}

                  {assocTask === "conservation_project" && (
                    <>
                      <select
                        value={
                          assocProjectId ||
                          view.association.activeProjects[0]?.cardId ||
                          ""
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          setAssocProjectId(val);
                          setAssocProjectFromHand(
                            myPlayer.handCardIds?.includes(val) ?? false
                          );
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100 max-w-[180px]"
                      >
                        <optgroup label="Dự Án Trên Bảng">
                          {view.association.activeProjects.map((s) => {
                            const pc = getZooCard(s.cardId);
                            return (
                              <option key={s.cardId} value={s.cardId}>
                                {pc?.nameVi ?? s.cardId}
                              </option>
                            );
                          })}
                        </optgroup>
                        {myHandCards.some((c) => c.kind === "project") && (
                          <optgroup label="Dự Án Trên Tay">
                            {myHandCards
                              .filter((c) => c.kind === "project")
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  [Tay] {c.nameVi}
                                </option>
                              ))}
                          </optgroup>
                        )}
                      </select>
                      <select
                        value={assocTierIndex}
                        onChange={(e) =>
                          setAssocTierIndex(Number(e.target.value) as 0 | 1 | 2)
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100"
                      >
                        <option value={0}>Mức Thấp (1)</option>
                        <option value={1}>Mức Trung (2)</option>
                        <option value={2}>Mức Cao (3)</option>
                      </select>
                      {myPlayer.playedAnimalIds.length > 0 && (
                        <select
                          value={assocReleaseAnimalId}
                          onChange={(e) =>
                            setAssocReleaseAnimalId(e.target.value)
                          }
                          className="rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-100 max-w-[150px]"
                        >
                          <option value="">Thả ĐV (nếu là Release)</option>
                          {myPlayer.playedAnimalIds.map((aid) => (
                            <option key={aid} value={aid}>
                              {getZooCard(aid)?.nameVi ?? aid}
                            </option>
                          ))}
                        </select>
                      )}
                    </>
                  )}

                  {myPlayer.actionOrder.find((s) => s.id === "association")
                    ?.upgraded && (
                    <label className="inline-flex items-center gap-1 text-amber-200 font-bold">
                      <input
                        type="checkbox"
                        checked={assocDonate}
                        onChange={(e) => setAssocDonate(e.target.checked)}
                      />
                      Quyên góp (+1🌿)
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={busy || myPlayer.workersAvailable <= 0}
                    onClick={() => {
                      const projId =
                        assocProjectId ||
                        view.association.activeProjects[0]?.cardId;
                      dispatch({
                        type: "ACTION_ASSOCIATION",
                        xTokensSpent: xSpend,
                        task: assocTask,
                        partnerZooContinent: assocContinent,
                        universityId: assocUniversity,
                        projectCardId: projId,
                        projectFromHand: assocProjectFromHand,
                        projectTierIndex: assocTierIndex,
                        releaseAnimalId: assocReleaseAnimalId || undefined,
                        donate: assocDonate,
                      });
                      resetActionUi();
                    }}
                    className="rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-40 px-3 py-1 font-extrabold text-white cursor-pointer"
                  >
                    👷 Thực Hiện (Nhân sự: {myPlayer.workersAvailable}/
                    {myPlayer.workersTotal})
                  </button>
                </div>
              )}

              {/* Take X-Token Shortcut */}
              {selectedActionId && !isMyPending && (
                <button
                  type="button"
                  disabled={
                    busy ||
                    myPlayer.actionOrder.findIndex(
                      (s) => s.id === selectedActionId
                    ) <= 0
                  }
                  onClick={() => {
                    dispatch({
                      type: "TAKE_X_TOKEN",
                      actionId: selectedActionId,
                    });
                    resetActionUi();
                  }}
                  className="ml-auto rounded-lg border border-rose-400/50 bg-rose-500/15 hover:bg-rose-500/30 disabled:opacity-35 px-2.5 py-1 text-[10.5px] font-bold text-rose-200 cursor-pointer"
                  title="Chuyển thẻ này về ô 1 để lấy +1 X-Token thay vì hành động"
                >
                  Đổi lấy +1 X-Token
                </button>
              )}
            </div>
          )}

          {/* 5 ACTION CARDS ROW (SLOTS 1..5 — Official Blue Side I / Pink Side II Linen Texture!) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {myPlayer.actionOrder.map((slot, idx) => {
              const meta = ACTION_META[slot.id];
              const isSel = selectedActionId === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={!isMyTurn || isMyPending}
                  onClick={() => {
                    setSelectedActionId((prev) =>
                      prev === slot.id ? null : slot.id
                    );
                    setXSpend(0);
                    setBuildPreview(null);
                  }}
                  style={getArkCardBgStyle(slot.upgraded ? 0 : 1)}
                  className={`relative flex-1 min-w-[74px] rounded-xl border-2 px-2 py-1.5 text-left transition cursor-pointer disabled:opacity-60 shadow-md ${
                    slot.upgraded
                      ? "border-pink-600/80"
                      : "border-sky-700/75"
                  } ${isSel ? "ring-2 ring-amber-300 -translate-y-0.5" : ""}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-slate-900 font-mono text-xs font-black text-amber-300 shadow-sm">
                      {idx + 1}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-slate-900">
                      <span className="inline-flex items-center justify-center rounded bg-white/90 p-0.5 shadow-sm border border-slate-900/15">
                        <ArkTokenIcon
                          id={`action_${slot.id}` as ArkTokenId}
                          size={15}
                        />
                      </span>
                      <span>{meta.shortVi}</span>
                    </span>
                    {slot.upgraded ? (
                      <ArkTokenIcon id="upgrade_ii" size={17} title="Đã nâng cấp Mặt II" />
                    ) : (
                      <span className="rounded px-1 text-[9px] font-black bg-sky-900 text-white">
                        I
                      </span>
                    )}
                  </div>
                  {(slot.venomTokens > 0 ||
                    slot.constrictionTokens > 0 ||
                    slot.multiplierActive) && (
                    <div className="mt-1 flex items-center gap-1 text-[9px] font-black">
                      {slot.venomTokens > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-950/90 px-1 py-0.5 text-rose-200">
                          <ArkTokenIcon id="venom" size={14} />
                          {slot.venomTokens}
                        </span>
                      )}
                      {slot.constrictionTokens > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-purple-950/90 px-1 py-0.5 text-purple-200">
                          <ArkTokenIcon id="constriction" size={14} />
                          {slot.constrictionTokens}
                        </span>
                      )}
                      {slot.multiplierActive && (
                        <ArkTokenIcon id="multiplier_x2" size={16} title="Nhân đôi 2×" />
                      )}
                    </div>
                  )}
                </button>
              );
            })}

            {view.canUndo && (
              <button
                type="button"
                onClick={() => dispatch({ type: "UNDO_STEP" })}
                className="shrink-0 rounded-xl border border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/35 px-2.5 py-2 text-[11px] font-extrabold text-amber-200 cursor-pointer"
                title="Hoàn tác bước vừa rồi trong lượt"
              >
                ↩ Undo
              </button>
            )}
          </div>

          {/* PLAYER HAND CARDS STRIP */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {myHandCards.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-2 px-2">
                Trên tay chưa có lá bài nào — hãy dùng thẻ CARDS để rút bài!
              </div>
            ) : (
              myHandCards.map((card) => (
                <ZooCardTile
                  key={card.id}
                  card={card}
                  compact
                  selected={
                    selectedCardId === card.id && selectedDisplaySlot === null
                  }
                  onClick={() => {
                    setSelectedDisplaySlot(null);
                    setSelectedCardId((prev) =>
                      prev === card.id ? null : card.id
                    );
                    if (card.kind === "animal" && isMyTurn && !isMyPending) {
                      setSelectedActionId("animals");
                    } else if (
                      card.kind === "sponsor" &&
                      isMyTurn &&
                      !isMyPending
                    ) {
                      setSelectedActionId("sponsors");
                    } else if (
                      card.kind === "project" &&
                      isMyTurn &&
                      !isMyPending
                    ) {
                      setSelectedActionId("association");
                      setAssocTask("conservation_project");
                      setAssocProjectId(card.id);
                      setAssocProjectFromHand(true);
                    }
                  }}
                  onInspect={() => setInspectedCardModal(card)}
                />
              ))
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export function ArkNovaConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: Pick<
  GameRoomModuleProps,
  "snapshot" | "isLobby" | "busy" | "sendRoomAction"
>) {
  const cfg = (snapshot?.room.config ?? {
    mapSelection: "random_asymmetric",
    setupMode: "standard",
    interactiveEffects: true,
    soloDifficulty: "standard",
    turnTimerSeconds: null,
  }) as ArkConfig;
  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const patch = (p: Partial<ArkConfig>) => {
    void sendRoomAction({ type: "UPDATE_CONFIG", config: { ...cfg, ...p } });
  };

  return (
    <div className="space-y-3 text-xs text-slate-200">
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3 space-y-2">
        <p className="font-extrabold text-emerald-300">
          Cấu Hình Bàn Ark Nova (4 Bản Đồ • Solo 27 Lượt • Bot AI)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="font-bold text-slate-300 block">Bản Đồ Sở Thú</span>
            <select
              disabled={!canEdit || busy}
              value={cfg.mapSelection}
              onChange={(e) =>
                patch({ mapSelection: e.target.value as ArkMapSelection })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5"
            >
              <option value="random_asymmetric">Ngẫu nhiên (Map A/0/1/3)</option>
              {(["map_a", "map_0", "map_1", "map_3"] as ArkMapId[]).map((m) => (
                <option key={m} value={m}>
                  {ARK_MAPS[m].nameVi}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-300 block">Setup Đầu Ván</span>
            <select
              disabled={!canEdit || busy}
              value={cfg.setupMode}
              onChange={(e) =>
                patch({ setupMode: e.target.value as ArkConfig["setupMode"] })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5"
            >
              <option value="standard">Chuẩn (Chia 8 giữ 4)</option>
              <option value="draft">BGA Draft (4+4 chuyền bài)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-300 block">
              Kỹ Năng Tương Tác (Venom / Pilfering / Constriction / Hypnosis)
            </span>
            <select
              disabled={!canEdit || busy}
              value={cfg.interactiveEffects ? "on" : "off"}
              onChange={(e) =>
                patch({ interactiveEffects: e.target.value === "on" })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5"
            >
              <option value="on">Bật tương tác trực tiếp (PvP)</option>
              <option value="off">Chế độ Thân Thiện (Tự đổi sang thưởng Solo)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-300 block">Độ Khó Solo (1P)</span>
            <select
              disabled={!canEdit || busy}
              value={cfg.soloDifficulty}
              onChange={(e) =>
                patch({
                  soloDifficulty: e.target.value as ArkConfig["soloDifficulty"],
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5"
            >
              <option value="standard">Thường (Bắt đầu Appeal 20)</option>
              <option value="hard">Khó (Bắt đầu Appeal 10)</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}

export function ArkNovaRulesContent() {
  return (
    <div className="space-y-3 text-xs text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-3 space-y-1.5">
        <h3 className="text-sm font-extrabold text-emerald-300">
          🎯 Mục Tiêu Trò Chơi
        </h3>
        <p>
          Xây dựng sở thú hiện đại nhất bằng cách đẩy hai thanh điểm đối nghịch{" "}
          <strong className="text-amber-300">Sức Hút (Appeal 🎫)</strong> và{" "}
          <strong className="text-emerald-300">Bảo Tồn (Conservation 🌿)</strong>{" "}
          cắt nhau. Khi điểm Sức Hút vượt qua mốc mục tiêu của Bảo Tồn, mọi người
          chơi khác có thêm 1 lượt cuối cùng rồi tính tổng điểm{" "}
          <code className="text-amber-200">Appeal − Mốc Bảo Tồn</code>.
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-1.5">
        <h3 className="text-sm font-extrabold text-amber-300">
          ⚡ 5 Thẻ Hành Động (Ô 1 → 5)
        </h3>
        <ul className="list-disc pl-4 space-y-1">
          <li>
            <strong>Sức mạnh hành động</strong> bằng số thứ tự ô (1–5) + số{" "}
            <strong>X-Token</strong> bạn chi thêm. Sau khi dùng, thẻ chạy về{" "}
            <strong>ô số 1</strong> và đẩy các thẻ bên trái lên 1 bậc.
          </li>
          <li>
            <strong>CARDS</strong>: Đẩy Break +2, rút bài hoặc Chộp Nhanh từ Display.
          </li>
          <li>
            <strong>BUILD</strong>: Xây chuồng cỡ 1–5, Kiosk (cách nhau ≥2 ô),
            Pavilion (+1 Sức Hút), Vườn Thú Cưng, và Nhà Bò Sát / Vườn Chim Lớn (khi
            nâng cấp Mặt II).
          </li>
          <li>
            <strong>ANIMALS</strong>: Thả Động Vật vào chuồng trống đủ cỡ (đạt điều
            kiện cạnh Nước/Đá & biểu tượng).
          </li>
          <li>
            <strong>SPONSORS</strong>: Chơi Nhà Tài Trợ cấp ≤ sức mạnh hoặc đẩy
            Break để lấy tiền.
          </li>
          <li>
            <strong>ASSOCIATION</strong>: Cử nhân sự tăng Danh Tiếng (2), liên kết
            Sở Thú Đối Tác (3), Đại Học (4), hoặc hoàn thành Dự Án Bảo Tồn / Thả
            động vật về tự nhiên (5).
          </li>
        </ul>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-1">
        <h3 className="text-sm font-extrabold text-sky-300">
          ☕ Nghỉ Giải Lao (Break) & Chế Độ Solo 27 Lượt
        </h3>
        <p>
          Khi thanh Break về 0: người chơi vượt giới hạn bài trên tay (mặc định 3
          lá) bỏ bài đồng thời, nhân sự Hiệp Hội quay về, nhận thu nhập từ Sức Hút +
          Kiosk + Nhà Tài Trợ, và Display trượt làm mới 2 lá. Ở chế độ{" "}
          <strong>Solo 1 người</strong>, bạn có đúng 27 lượt (6 chu kỳ Break: 7-6-5-4-3-2)
          và chiến thắng khi tổng điểm ≥ 0!
        </p>
      </div>
    </div>
  );
}
