"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CD_CHARACTER_BY_RANK,
  CD_CHARACTERS,
  CD_COLOR_LABELS_VI,
  getCdDistrict,
  getCommercialTargetsForMerchant,
  getDiplomatTargets,
  getDistrictValue,
  getEffectiveBuildCost,
  getValidBuildCoords,
  getWarlordTargets,
  isDistrictLocked,
  isImmuneToCharacter,
  type CdCharacterRank,
  type CdCommand,
  type CdConfig,
  type CdCoord,
  type CdDistrictDef,
  type CdFaction,
  type CdPlayerView,
} from "@/cartridges/citadels-duel";
import { CD_SPRITES } from "@/canvas/citadels-duel-art";
import {
  CitadelsDuelCanvas,
  type CdTourAnchors,
} from "@/components/citadels-duel-canvas";
import {
  CD_LOBBY_TOUR_STEPS,
  CD_MATCH_TOUR_STEPS,
  CitadelsDuelSpotlightTour,
} from "./citadels-duel-tour";
import {
  SharedLobbySidebar,
  SidebarDrawerButtons,
} from "./shared-lobby-sidebar";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

function CdGoldIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-contain bg-center bg-no-repeat align-middle ${className}`}
      style={{ backgroundImage: `url(${CD_SPRITES.gold})` }}
    />
  );
}

function CdRoseTokenIcon({
  faction,
  className = "h-4 w-4",
}: {
  faction: CdFaction;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-no-repeat align-middle ${className}`}
      style={{
        backgroundImage: `url(${CD_SPRITES.councilTokens})`,
        backgroundSize: "200% 100%",
        backgroundPosition: faction === "white" ? "0% 0%" : "100% 0%",
      }}
    />
  );
}

function CdSmallCharPortrait({
  rank,
  className = "h-9 w-9",
}: {
  rank: CdCharacterRank;
  className?: string;
}) {
  const posX = ((rank - 1) / 8) * 100;
  return (
    <span
      role="img"
      aria-label={CD_CHARACTER_BY_RANK[rank].nameVi}
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url(${CD_SPRITES.smallChars})`,
        backgroundSize: "900% 100%",
        backgroundPosition: `${posX}% 0%`,
      }}
    />
  );
}

function CdFullCharCard({
  rank,
  className = "w-36 h-[202px]",
}: {
  rank: CdCharacterRank;
  className?: string;
}) {
  // 10 columns (0 = card back, 1..9 = ranks 1..9)
  const posX = (rank / 9) * 100;
  return (
    <span
      role="img"
      aria-label={CD_CHARACTER_BY_RANK[rank].nameVi}
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url(${CD_SPRITES.charactersVi})`,
        backgroundSize: "1000% 100%",
        backgroundPosition: `${posX}% 0%`,
      }}
    />
  );
}

function CdDistrictTileSprite({
  district,
  faction,
  className = "h-16 w-16",
}: {
  district: CdDistrictDef;
  faction: CdFaction;
  className?: string;
}) {
  const srcRow = district.row + (faction === "black" ? 4 : 0);
  const posX = (district.col / 7) * 100;
  const posY = (srcRow / 7) * 100;
  return (
    <span
      role="img"
      aria-label={district.nameVi}
      className={`inline-block shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: `url(${CD_SPRITES.districtsVi})`,
        backgroundSize: "800% 800%",
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    />
  );
}

export function CitadelsDuelRoom({
  snapshot,
  isLobby,
  busy,
  isExpanded,
  sendRoomAction,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const view = (snapshot?.playerView as CdPlayerView | null) ?? null;
  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;

  const [tourOpen, setTourOpen] = useState(false);
  const [draftPick, setDraftPick] = useState<CdCharacterRank[]>([]);
  const [hideDraftModal, setHideDraftModal] = useState(false);
  const [selectedMarketIdx, setSelectedMarketIdx] = useState<number | null>(null);
  const [kingPlaceGold, setKingPlaceGold] = useState(true);
  const [warlordMode, setWarlordMode] = useState<"takeover" | "guard">("takeover");
  const [inspectedDistrict, setInspectedDistrict] = useState<{
    district: CdDistrictDef;
    owner?: CdFaction;
    gold?: number;
    locked?: boolean;
  } | null>(null);
  const [inspectedRank, setInspectedRank] = useState<CdCharacterRank | null>(null);
  const [statDeltas, setStatDeltas] = useState<
    Record<
      number,
      { gold?: number; council?: number; points?: number; seq: number }
    >
  >({});

  const prevStatsRef = useRef<
    Record<number, { gold: number; council: number; points: number }>
  >({});
  const tourAnchorsRef = useRef<CdTourAnchors>({});

  // Track HUD stat changes to display smooth animated +delta/-delta popups
  useEffect(() => {
    if (!view) {
      prevStatsRef.current = {};
      return;
    }
    const prev = prevStatsRef.current;
    const nextDeltas: Record<
      number,
      { gold?: number; council?: number; points?: number; seq: number }
    > = {};
    let hasChange = false;

    for (const p of view.players) {
      const old = prev[p.seatNo];
      if (old) {
        const dg = p.gold - old.gold;
        const dc = p.councilCount - old.council;
        const dp = p.livePoints - old.points;
        if (dg !== 0 || dc !== 0 || dp !== 0) {
          nextDeltas[p.seatNo] = {
            gold: dg !== 0 ? dg : undefined,
            council: dc !== 0 ? dc : undefined,
            points: dp !== 0 ? dp : undefined,
            seq: view.actionSeq,
          };
          hasChange = true;
        }
      }
      prev[p.seatNo] = {
        gold: p.gold,
        council: p.councilCount,
        points: p.livePoints,
      };
    }

    if (!hasChange) return;
    const t0 = window.setTimeout(() => setStatDeltas(nextDeltas), 0);
    const t1 = window.setTimeout(() => setStatDeltas({}), 1400);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
    };
  }, [view]);

  const dispatch = (command: CdCommand) => {
    setSelectedMarketIdx(null);
    setDraftPick([]);
    void sendRoomAction({ type: "MATCH_COMMAND", command });
  };

  const me = useMemo(() => {
    if (!view || viewerSeatNo === null) return null;
    return view.players.find((p) => p.seatNo === viewerSeatNo) ?? null;
  }, [view, viewerSeatNo]);

  const opp = useMemo(() => {
    if (!view || !me) return null;
    return view.players.find((p) => p.seatNo !== me.seatNo) ?? null;
  }, [view, me]);

  const pa = view?.pendingAction ?? null;
  const isMyAction = Boolean(me && pa && pa.actorSeatNo === me.seatNo);

  const isBuildAction =
    isMyAction &&
    pa !== null &&
    (pa.kind === "abbot_build" ||
      pa.kind === "architect_build" ||
      pa.kind === "wishing_well_build" ||
      pa.kind === "expansion_majority_build" ||
      pa.kind === "expansion_minority_choice");

  const activeBuildDiscount = useMemo(() => {
    if (!pa || !isBuildAction) return 0;
    if (pa.kind === "abbot_build") return pa.discount;
    if (pa.kind === "architect_build" && !pa.discountUsed) return 1;
    return 0;
  }, [pa, isBuildAction]);

  // Compute highlighted city cells & color based on current pending action
  const { highlightedCoords, highlightColor } = useMemo<{
    highlightedCoords: CdCoord[];
    highlightColor: string;
  }>(() => {
    if (!view || !me || !pa || !isMyAction) {
      return { highlightedCoords: [], highlightColor: "#34d399" };
    }

    if (isBuildAction && selectedMarketIdx !== null) {
      const did = view.market[selectedMarketIdx];
      const def = did ? getCdDistrict(did) : undefined;
      if (!def) return { highlightedCoords: [], highlightColor: "#34d399" };
      const valid = getValidBuildCoords(view).filter(
        (c) =>
          getEffectiveBuildCost(
            view,
            me.faction,
            def,
            c.row,
            c.col,
            activeBuildDiscount
          ) <= me.gold
      );
      return { highlightedCoords: valid, highlightColor: "#34d399" };
    }

    if (pa.kind === "king_guard") {
      const all: CdCoord[] = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (view.grid[r][c] !== null) all.push({ row: r, col: c });
        }
      }
      return { highlightedCoords: all, highlightColor: "#facc15" };
    }

    if (pa.kind === "merchant_gold") {
      return {
        highlightedCoords: getCommercialTargetsForMerchant(
          view,
          me.faction,
          pa.chosenKeys
        ),
        highlightColor: "#4ade80",
      };
    }

    if (pa.kind === "diplomat_choice") {
      return {
        highlightedCoords: getDiplomatTargets(view, me.faction),
        highlightColor: "#fb7185",
      };
    }

    if (pa.kind === "warlord_choice") {
      if (warlordMode === "guard") {
        const all: CdCoord[] = [];
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (view.grid[r][c] !== null) all.push({ row: r, col: c });
          }
        }
        return { highlightedCoords: all, highlightColor: "#facc15" };
      }
      const targets = getWarlordTargets(view, me, pa.discount);
      return {
        highlightedCoords: targets.map((t) => ({ row: t.row, col: t.col })),
        highlightColor: "#fb7185",
      };
    }

    if (pa.kind === "thief_steal" && opp) {
      const coords: CdCoord[] = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const cell = view.grid[r][c];
          if (
            cell &&
            cell.owner === opp.faction &&
            cell.gold > 0 &&
            !isDistrictLocked(view, r, c) &&
            !isImmuneToCharacter(cell.districtId, 2)
          ) {
            coords.push({ row: r, col: c });
          }
        }
      }
      return { highlightedCoords: coords, highlightColor: "#c084fc" };
    }

    if (pa.kind === "thieves_den_pick") {
      const coords: CdCoord[] = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const cell = view.grid[r][c];
          if (cell && cell.gold > 0 && !isDistrictLocked(view, r, c)) {
            coords.push({ row: r, col: c });
          }
        }
      }
      return { highlightedCoords: coords, highlightColor: "#c084fc" };
    }

    return { highlightedCoords: [], highlightColor: "#34d399" };
  }, [
    view,
    me,
    opp,
    pa,
    isMyAction,
    isBuildAction,
    selectedMarketIdx,
    activeBuildDiscount,
    warlordMode,
  ]);

  const showLobby = isLobby || !view;

  if (showLobby) {
    return (
      <main
        className={`relative flex-1 min-h-0 h-[calc(100dvh-52px)] flex flex-col lg:flex-row w-full gap-2 overflow-y-auto lg:overflow-hidden ${
          isExpanded ? "p-1" : "p-1.5 sm:p-2.5"
        }`}
      >
        <div
          data-tour="cd-lobby-preview"
          className="flex-1 min-h-[220px] flex flex-col gap-2"
        >
          <div className="flex-1 min-h-[170px]">
            <CitadelsDuelCanvas
              view={null}
              highlightedCoords={[]}
              tourAnchorsRef={tourAnchorsRef}
            />
          </div>
          <div className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-2.5">
            <p className="text-[11px] font-black uppercase tracking-wider text-amber-300 mb-1.5">
              9 Nhân Vật Quyền Lực (Bấm để xem chức năng Việt hóa)
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
              {CD_CHARACTERS.map((ch) => (
                <button
                  key={ch.rank}
                  type="button"
                  onClick={() => setInspectedRank(ch.rank)}
                  className="rounded-xl border border-slate-700/80 bg-slate-950/80 hover:border-amber-400 p-1.5 flex flex-col items-center gap-1 transition cursor-pointer"
                >
                  <div className="relative">
                    <CdSmallCharPortrait
                      rank={ch.rank}
                      className="h-10 w-10 rounded-lg border border-slate-800"
                    />
                    <span className="absolute -top-1 -left-1 h-4 w-4 rounded-full bg-amber-400 text-[9px] font-black text-slate-950 flex items-center justify-center shadow">
                      {ch.rank}
                    </span>
                  </div>
                  <span className="text-[10px] font-extrabold text-slate-100 truncate w-full text-center">
                    {ch.nameVi}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <aside
          data-tour="cd-lobby-sidebar"
          className="w-full lg:w-80 shrink-0 rounded-2xl border border-slate-800 bg-slate-900/95 p-3 sm:p-4 shadow-xl flex flex-col justify-between gap-3"
        >
          <SharedLobbySidebar
            snapshot={snapshot}
            busy={busy}
            title={`Citadels Duel (${snapshot?.seats.length ?? 0}/2)`}
            defaultRequirementHint="Đối kháng 1v1 giữa Hoa Hồng Trắng (Ghế 1) và Hoa Hồng Đen (Ghế 2). Có thể thêm 1 Bot AI để luyện tập ngay."
            sendRoomAction={sendRoomAction}
          />
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="w-full rounded-xl border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-2 text-xs font-extrabold text-amber-200 transition cursor-pointer"
            >
              Hướng dẫn chơi từng bước
            </button>
            <SidebarDrawerButtons
              messagesCount={snapshot?.messages.length ?? 0}
              onOpenDrawer={onOpenDrawer}
            />
          </div>
        </aside>

        {inspectedRank && (
          <CharacterInspectorModal
            rank={inspectedRank}
            onClose={() => setInspectedRank(null)}
          />
        )}

        <CitadelsDuelSpotlightTour
          key="lobby"
          open={tourOpen}
          steps={CD_LOBBY_TOUR_STEPS}
          anchorsRef={tourAnchorsRef}
          onClose={() => setTourOpen(false)}
        />
      </main>
    );
  }

  const myFaction: CdFaction = me?.faction ?? "white";
  const whiteP = view.players.find((p) => p.faction === "white") ?? view.players[0];
  const blackP = view.players.find((p) => p.faction === "black") ?? view.players[1];

  const handleCanvasCellClick = (row: number, col: number) => {
    const isTarget = highlightedCoords.some((c) => c.row === row && c.col === col);
    if (isTarget && isMyAction && pa && !busy) {
      if (isBuildAction && selectedMarketIdx !== null) {
        dispatch({
          type: "BUILD_DISTRICT",
          marketIndex: selectedMarketIdx,
          row,
          col,
        });
        return;
      }
      if (pa.kind === "king_guard") {
        dispatch({
          type: "MOVE_GUARD",
          row,
          col,
          placeGold: pa.canPlaceGold && kingPlaceGold,
        });
        return;
      }
      if (pa.kind === "merchant_gold") {
        dispatch({ type: "MERCHANT_PLACE_GOLD", row, col });
        return;
      }
      if (pa.kind === "diplomat_choice") {
        dispatch({ type: "DIPLOMAT_TAKEOVER", row, col });
        return;
      }
      if (pa.kind === "warlord_choice") {
        if (warlordMode === "guard") {
          dispatch({ type: "WARLORD_MOVE_GUARD", row, col });
        } else {
          dispatch({ type: "WARLORD_TAKEOVER", row, col });
        }
        return;
      }
      if (pa.kind === "thief_steal") {
        dispatch({ type: "THIEF_STEAL_DISTRICT", row, col });
        return;
      }
      if (pa.kind === "thieves_den_pick") {
        dispatch({ type: "THIEVES_DEN_TAKE", row, col });
        return;
      }
    }

    // Otherwise open crisp tile inspector for occupied cells
    const cell = view.grid[row]?.[col];
    if (cell) {
      const def = getCdDistrict(cell.districtId);
      if (def) {
        setInspectedDistrict({
          district: def,
          owner: cell.owner,
          gold: cell.gold,
          locked: isDistrictLocked(view, row, col),
        });
      }
    }
  };

  const canDraftNow =
    Boolean(me) &&
    !me!.draftSubmitted &&
    (view.step === "DraftKeepTwo" || view.step === "DraftDiscardOne");

  const toggleDraftRank = (rank: CdCharacterRank) => {
    if (view.step === "DraftDiscardOne") {
      setDraftPick((prev) => (prev[0] === rank ? [] : [rank]));
      return;
    }
    setDraftPick((prev) => {
      if (prev.includes(rank)) return prev.filter((r) => r !== rank);
      if (prev.length >= 2) return [prev[1], rank];
      return [...prev, rank];
    });
  };

  const actingPlayer = pa
    ? view.players.find((p) => p.seatNo === pa.actorSeatNo) ?? null
    : null;

  const statusHeadline = (() => {
    if (view.step === "MatchOver") return view.winReasonVi;
    if (view.step === "DraftKeepTwo") {
      return me?.draftSubmitted
        ? "Đã chọn 2 lá giữ lại — đang chờ đối thủ..."
        : "Vòng Tuyển Chọn (1/2): Chọn 2 nhân vật giữ lại & chuyền 2 lá cho đối thủ";
    }
    if (view.step === "DraftDiscardOne") {
      return me?.draftSubmitted
        ? "Đã úp bỏ 1 lá — đang chờ đối thủ..."
        : "Vòng Tuyển Chọn (2/2): Chọn 1 nhân vật để úp bỏ, giữ lại 3 lá thi đấu";
    }
    if (!pa) return "Đang chuyển bước...";
    if (!isMyAction) {
      return `Đang chờ ${actingPlayer?.displayName ?? "đối thủ"} xử lý${
        view.currentRank ? ` (#${view.currentRank} ${CD_CHARACTER_BY_RANK[view.currentRank].nameVi})` : ""
      }...`;
    }
    switch (pa.kind) {
      case "assassin_pick":
        return "Sát Thủ (#1): Chọn 1 nhân vật muốn hạ gục (2–9)";
      case "thief_pick":
        return "Đạo Chích (#2): Chọn 1 nhân vật muốn trộm vàng (3–9)";
      case "thief_steal":
        return `Đạo Chích (#2): Trộm thêm tối đa ${pa.remaining} vàng từ kho hoặc ô không khóa của đối thủ`;
      case "king_guard":
        return "Đức Vua (#3): Chạm vào 1 công trình trên thành phố để đặt Cận Vệ Hoàng gia";
      case "abbot_build":
        return `Viện Trưởng (#4): Chọn công trình trên Chợ (giảm ${pa.discount} vàng) rồi chạm ô (+) để xây`;
      case "merchant_gold":
        return `Thương Gia (#5): Chạm tối đa ${pa.remaining} ô Thương Mại của bạn để đặt +1 vàng`;
      case "architect_build":
        return `Kiến Trúc Sư (#6): Còn ${pa.buildsLeft} lượt xây${pa.discountUsed ? "" : " (có 1 lần giảm 1 vàng)"} — chọn ô trên Chợ`;
      case "diplomat_choice":
        return "Nhà Ngoại Giao (#7): Chạm ô đối thủ phát sáng đỏ để đổi ghế chiếm ô, HOẶC nhận +2 ghế";
      case "warlord_choice":
        return warlordMode === "guard"
          ? "Lãnh Chúa (#8): Chạm 1 công trình bất kỳ để dời Cận Vệ Hoàng gia"
          : `Lãnh Chúa (#8): Chạm ô đối thủ phát sáng đỏ để trả vàng chiếm ô (giảm ${pa.discount} vàng) HOẶC dời Cận Vệ`;
      case "armory_guard":
        return "Kho Vũ Khí: Bạn có muốn dời Cận Vệ Hoàng gia tới bảo vệ Kho Vũ Khí không?";
      case "thieves_den_pick":
        return "Hang Trộm: Chạm 1 ô công trình có vàng không bị khóa để thu toàn bộ vàng về kho";
      case "wishing_well_prompt":
        return "Giếng Ước: Bạn có muốn trả 1 vàng để lập tức xây thêm 1 công trình nữa?";
      case "wishing_well_build":
        return "Giếng Ước: Chọn 1 công trình trên Chợ rồi chạm ô (+) để xây thêm";
      case "expansion_majority_build":
        return "Pha Mở Rộng (Đa số Hội đồng): Bạn đã nhận +3 vàng — hãy chọn 1 công trình để xây (hoặc bỏ qua)";
      case "expansion_minority_choice":
        return "Pha Mở Rộng: Chọn nhận +2 vàng từ kho HOẶC xây 1 công trình từ Chợ";
    }
  })();

  return (
    <main
      className={`relative flex-1 min-h-0 h-[calc(100dvh-52px)] min-h-[280px] flex flex-col w-full gap-1 sm:gap-1.5 overflow-y-auto md:overflow-hidden ${
        isExpanded ? "p-1" : "p-1 sm:p-2"
      }`}
    >
      {/* 1. COMPACT TOP HUD BAR (White Rose vs Black Rose + Round + Bank + Tour) */}
      <header
        data-tour="cd-hud"
        className="shrink-0 rounded-xl border border-amber-500/30 bg-slate-900/95 px-2 py-1 flex flex-wrap items-center justify-between gap-1.5 text-[11px]"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {[whiteP, blackP].map((p) => {
            const isMe = p.seatNo === viewerSeatNo;
            const isAct = pa?.actorSeatNo === p.seatNo && view.step !== "MatchOver";
            const delta = statDeltas[p.seatNo];
            return (
              <div
                key={p.seatNo}
                className={`relative flex items-center gap-1.5 rounded-lg border px-2 py-0.5 min-w-0 transition-all duration-300 ${
                  isAct
                    ? "border-amber-400 bg-amber-500/15 animate-cd-active-ring"
                    : isMe
                      ? "border-sky-400/50 bg-slate-800/90"
                      : "border-slate-700/80 bg-slate-950/70"
                }`}
              >
                <CdRoseTokenIcon faction={p.faction} className="h-4 w-4" />
                <span className="font-extrabold text-white truncate max-w-[78px] sm:max-w-[120px]">
                  {p.displayName}
                  {isMe ? " (Bạn)" : ""}
                </span>
                <span className="relative inline-flex items-center gap-0.5 font-mono font-black text-amber-300">
                  {p.gold}
                  <CdGoldIcon className="h-3.5 w-3.5" />
                  {delta?.gold !== undefined && (
                    <span
                      key={`g-${delta.seq}`}
                      className={`pointer-events-none absolute -top-3.5 left-0 text-[10px] font-black animate-cd-stat-delta ${
                        delta.gold > 0 ? "text-amber-300" : "text-rose-400"
                      }`}
                    >
                      {delta.gold > 0 ? `+${delta.gold}` : delta.gold}
                    </span>
                  )}
                </span>
                <span className="relative font-mono font-bold text-sky-300" title="Số ghế Hội đồng">
                  {p.councilCount} ghế
                  {delta?.council !== undefined && (
                    <span
                      key={`c-${delta.seq}`}
                      className={`pointer-events-none absolute -top-3.5 left-0 text-[10px] font-black animate-cd-stat-delta ${
                        delta.council > 0 ? "text-sky-300" : "text-rose-400"
                      }`}
                    >
                      {delta.council > 0 ? `+${delta.council}` : delta.council}
                    </span>
                  )}
                </span>
                <span className="relative font-mono font-black text-emerald-300" title="Tổng điểm hiện tại">
                  {p.livePoints}đ
                  {delta?.points !== undefined && (
                    <span
                      key={`p-${delta.seq}`}
                      className={`pointer-events-none absolute -top-3.5 left-0 text-[10px] font-black animate-cd-stat-delta ${
                        delta.points > 0 ? "text-emerald-300" : "text-rose-400"
                      }`}
                    >
                      {delta.points > 0 ? `+${delta.points}` : delta.points}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="rounded-md bg-slate-800 border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
            Vòng {view.roundNumber}
          </span>
          <span
            className="inline-flex items-center gap-0.5 rounded-md bg-slate-800 border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200"
            title="Vàng còn lại trong ngân khố chung"
          >
            Kho: {view.goldSupply}
            <CdGoldIcon className="h-3 w-3" />
          </span>
          {canDraftNow && hideDraftModal && (
            <button
              type="button"
              onClick={() => setHideDraftModal(false)}
              className="rounded-full bg-amber-400 hover:bg-amber-300 px-2.5 py-0.5 text-[10.5px] font-black text-slate-950 cursor-pointer"
            >
              Mở chọn nhân vật
            </button>
          )}
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="rounded-full border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/30 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-200 cursor-pointer"
          >
            Hướng dẫn
          </button>
        </div>
      </header>

      {/* 2. MAIN WORKSPACE: CANVAS BOARD + MARKET & CHARACTERS SIDEBAR */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-1.5">
        {/* Left/Center: Council Board + 4x4 Shared City Grid Canvas */}
        <div
          data-tour="cd-canvas"
          className="relative flex-1 min-h-[240px] md:min-h-0"
        >
          <CitadelsDuelCanvas
            view={view}
            highlightedCoords={highlightedCoords}
            highlightColor={highlightColor}
            onClickCell={handleCanvasCellClick}
            tourAnchorsRef={tourAnchorsRef}
          />
        </div>

        {/* Right (Desktop & Landscape) / Below (Portrait): Market + Character Track */}
        <aside className="w-full md:w-72 lg:w-80 xl:w-88 shrink-0 flex flex-col gap-1.5 min-h-0 md:overflow-y-auto">
          {/* 4-Tile Buildable District Market */}
          <section
            data-tour="cd-market"
            className="rounded-xl border border-slate-800 bg-slate-900/95 p-2 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1">
              <h3 className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                Chợ Công Trình ({view.districtDeckCount} ô dự trữ)
              </h3>
              {isBuildAction && activeBuildDiscount > 0 && (
                <span className="rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.2 text-[9.5px] font-black text-emerald-300">
                  Giảm {activeBuildDiscount} vàng
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-1.5">
              {view.market.map((did, idx) => {
                const def = getCdDistrict(did);
                if (!def) return null;
                const isSelected = selectedMarketIdx === idx;
                const minCost = me
                  ? Math.min(
                      ...getValidBuildCoords(view).map((c) =>
                        getEffectiveBuildCost(
                          view,
                          me.faction,
                          def,
                          c.row,
                          c.col,
                          activeBuildDiscount
                        )
                      ),
                      def.cost
                    )
                  : def.cost;
                const canAfford = Boolean(isBuildAction && me && me.gold >= minCost);

                return (
                  <div
                    key={`${did}-${idx}`}
                    className={`rounded-xl border p-1.5 flex flex-col items-center gap-1 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                      isSelected
                        ? "border-emerald-400 bg-emerald-500/20 shadow-[0_0_16px_rgba(52,211,153,0.35)] -translate-y-0.5"
                        : canAfford
                          ? "border-amber-400/60 bg-slate-950/90 hover:border-emerald-400"
                          : "border-slate-800 bg-slate-950/65"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (canAfford) {
                          setSelectedMarketIdx(isSelected ? null : idx);
                        } else {
                          setInspectedDistrict({ district: def, owner: myFaction });
                        }
                      }}
                      className="flex flex-col items-center gap-1 w-full cursor-pointer"
                    >
                      <CdDistrictTileSprite
                        district={def}
                        faction={myFaction}
                        className="h-20 w-20 sm:h-22 sm:w-22 drop-shadow"
                      />
                      <div className="flex items-center justify-between gap-1 w-full px-0.5">
                        <span className="text-[10.5px] font-black text-white truncate">
                          {def.nameVi}
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-mono text-[10px] font-black text-amber-300 shrink-0">
                          {minCost < def.cost ? `${minCost}` : def.cost}
                          <CdGoldIcon className="h-3 w-3" />
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setInspectedDistrict({ district: def, owner: myFaction })
                      }
                      className="text-[9.5px] font-bold text-slate-400 hover:text-amber-300 cursor-pointer"
                    >
                      Xem chi tiết ({CD_COLOR_LABELS_VI[def.color]})
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 9-Character Round Track + My Active Hand */}
          <section
            data-tour="cd-characters"
            className="rounded-xl border border-slate-800 bg-slate-900/95 p-2 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1">
              <h3 className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                Nhân Vật Vòng {view.roundNumber} (1 → 9)
              </h3>
              {me?.myActiveCharacters && me.myActiveCharacters.length > 0 && (
                <span className="text-[10px] font-bold text-amber-200">
                  Còn {me.myActiveCharacters.length} lá bí mật
                </span>
              )}
            </div>

            <div className="grid grid-cols-9 md:grid-cols-3 gap-1">
              {CD_CHARACTERS.map((ch) => {
                const isCurrent = view.currentRank === ch.rank;
                const isMineActive = me?.myActiveCharacters?.includes(ch.rank);
                const revealedByWhite = whiteP.revealedCharacters.includes(ch.rank);
                const revealedByBlack = blackP.revealedCharacters.includes(ch.rank);
                const assassinated =
                  whiteP.assassinatedCharacters.includes(ch.rank) ||
                  blackP.assassinatedCharacters.includes(ch.rank);
                const isMyDiscarded = me?.myDiscardedCharacter === ch.rank;

                return (
                  <button
                    key={ch.rank}
                    type="button"
                    onClick={() => setInspectedRank(ch.rank)}
                    className={`relative rounded-lg border p-1 flex flex-col items-center gap-0.5 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
                      isCurrent
                        ? "border-amber-400 bg-amber-500/20 shadow animate-cd-active-ring scale-[1.04]"
                        : isMineActive
                          ? "border-emerald-400/70 bg-emerald-950/40"
                          : assassinated
                            ? "border-rose-500/50 bg-rose-950/40 opacity-60"
                            : revealedByWhite || revealedByBlack
                              ? "border-slate-700 bg-slate-950/50 opacity-75"
                              : "border-slate-800 bg-slate-950/75"
                    }`}
                    title={`#${ch.rank} ${ch.nameVi}: ${ch.summaryVi}`}
                  >
                    <div className="relative">
                      <CdSmallCharPortrait
                        rank={ch.rank}
                        className="h-8 w-8 rounded border border-slate-800"
                      />
                      <span className="absolute -top-1 -left-1 h-4 w-4 rounded-full bg-slate-900 border border-amber-400/80 text-[9px] font-black text-amber-300 flex items-center justify-center">
                        {ch.rank}
                      </span>
                      {(revealedByWhite || revealedByBlack) && (
                        <span className="absolute -bottom-1 -right-1">
                          <CdRoseTokenIcon
                            faction={revealedByWhite ? "white" : "black"}
                            className="h-3.5 w-3.5"
                          />
                        </span>
                      )}
                    </div>
                    <span className="hidden md:block text-[9.5px] font-bold text-slate-200 truncate w-full text-center">
                      {ch.nameVi}
                    </span>
                    {isMineActive && (
                      <span className="hidden md:block text-[8.5px] font-black text-emerald-300">
                        Trên tay bạn
                      </span>
                    )}
                    {assassinated && (
                      <span className="hidden md:block text-[8.5px] font-black text-rose-400">
                        Bị hạ gục
                      </span>
                    )}
                    {isMyDiscarded && !isMineActive && (
                      <span className="hidden md:block text-[8.5px] font-bold text-slate-400">
                        Đã úp bỏ
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      {/* 3. BOTTOM CONTEXTUAL ACTION BAR */}
      <section
        key={`actbar-${view.actionSeq}`}
        data-tour="cd-actions"
        className="shrink-0 rounded-xl border border-slate-800 bg-slate-900/95 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 animate-cd-action-flash"
      >
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black text-amber-200 truncate">
            {statusHeadline}
          </p>
          {view.lastAction && (
            <p className="text-[10.5px] text-slate-400 truncate">
              {view.lastAction.labelVi}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* #1 Assassin or #2 Thief inline target buttons */}
          {isMyAction && pa && (pa.kind === "assassin_pick" || pa.kind === "thief_pick") && (
            <div className="flex flex-wrap items-center gap-1">
              {CD_CHARACTERS.filter(
                (ch) => ch.rank >= (pa.kind === "assassin_pick" ? 2 : 3)
              ).map((ch) => {
                const knownMine =
                  me?.myActiveCharacters?.includes(ch.rank) ||
                  me?.myDiscardedCharacter === ch.rank;
                return (
                  <button
                    key={ch.rank}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      dispatch(
                        pa.kind === "assassin_pick"
                          ? { type: "ASSASSIN_CALL", targetRank: ch.rank }
                          : { type: "THIEF_CALL", targetRank: ch.rank }
                      )
                    }
                    className={`rounded-lg border px-2 py-1 text-[11px] font-black transition cursor-pointer ${
                      knownMine
                        ? "border-slate-700 bg-slate-900 text-slate-500"
                        : "border-rose-400/70 bg-rose-500/20 hover:bg-rose-500/35 text-rose-100"
                    }`}
                  >
                    #{ch.rank} {ch.nameVi}
                  </button>
                );
              })}
            </div>
          )}

          {/* #2 Thief steal choices */}
          {isMyAction && pa?.kind === "thief_steal" && opp && (
            <>
              {opp.gold > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => dispatch({ type: "THIEF_STEAL_PILE" })}
                  className="rounded-lg bg-purple-500 hover:bg-purple-400 px-2.5 py-1 text-xs font-black text-white cursor-pointer"
                >
                  Trộm 1 vàng từ kho ({opp.gold})
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "THIEF_STEAL_AUTO" })}
                className="rounded-lg bg-amber-400 hover:bg-amber-300 px-2.5 py-1 text-xs font-black text-slate-950 cursor-pointer"
              >
                Trộm nhanh tối đa ({pa.remaining})
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "THIEF_STEAL_DONE" })}
                className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Xong
              </button>
            </>
          )}

          {/* #3 King optional +1 gold toggle */}
          {isMyAction && pa?.kind === "king_guard" && pa.canPlaceGold && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={kingPlaceGold}
                onChange={(e) => setKingPlaceGold(e.target.checked)}
                className="accent-amber-400"
              />
              Đặt kèm +1 vàng lên ô Cận Vệ
            </label>
          )}

          {/* #5 Merchant Done */}
          {isMyAction && pa?.kind === "merchant_gold" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => dispatch({ type: "MERCHANT_DONE" })}
              className="rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 px-3 py-1 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Hoàn tất đặt vàng
            </button>
          )}

          {/* #7 Diplomat Gain 2 Seats */}
          {isMyAction && pa?.kind === "diplomat_choice" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => dispatch({ type: "DIPLOMAT_GAIN_SEATS" })}
              className="rounded-lg bg-sky-400 hover:bg-sky-300 px-3 py-1 text-xs font-black text-slate-950 cursor-pointer"
            >
              Nhận +2 ghế Hội đồng
            </button>
          )}

          {/* #8 Warlord Mode Switcher */}
          {isMyAction && pa?.kind === "warlord_choice" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWarlordMode("takeover")}
                className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                  warlordMode === "takeover"
                    ? "border-rose-400 bg-rose-500 text-white"
                    : "border-slate-700 bg-slate-800 text-slate-300"
                }`}
              >
                Trả vàng chiếm ô
              </button>
              <button
                type="button"
                onClick={() => setWarlordMode("guard")}
                className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                  warlordMode === "guard"
                    ? "border-amber-400 bg-amber-400 text-slate-950"
                    : "border-slate-700 bg-slate-800 text-slate-300"
                }`}
              >
                Dời Cận Vệ
              </button>
            </div>
          )}

          {/* Armory Decision */}
          {isMyAction && pa?.kind === "armory_guard" && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "ARMORY_DECISION", moveGuard: true })}
                className="rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-black text-slate-950 cursor-pointer"
              >
                Dời Cận Vệ tới Kho Vũ Khí
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "ARMORY_DECISION", moveGuard: false })}
                className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Giữ nguyên
              </button>
            </>
          )}

          {/* Thieves' Den Skip */}
          {isMyAction && pa?.kind === "thieves_den_pick" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => dispatch({ type: "THIEVES_DEN_SKIP" })}
              className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Bỏ qua
            </button>
          )}

          {/* Wishing Well Prompt */}
          {isMyAction && pa?.kind === "wishing_well_prompt" && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  dispatch({ type: "WISHING_WELL_DECISION", payAndBuild: true })
                }
                className="rounded-lg bg-violet-500 hover:bg-violet-400 px-3 py-1 text-xs font-black text-white cursor-pointer"
              >
                Trả 1 vàng để xây thêm
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  dispatch({ type: "WISHING_WELL_DECISION", payAndBuild: false })
                }
                className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Không cần
              </button>
            </>
          )}

          {/* Expansion Minority Take 2 Gold */}
          {isMyAction && pa?.kind === "expansion_minority_choice" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => dispatch({ type: "EXPANSION_TAKE_GOLD" })}
              className="rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1 text-xs font-black text-slate-950 cursor-pointer"
            >
              Nhận +2 vàng từ kho
            </button>
          )}

          {/* Pass Build button */}
          {isMyAction &&
            pa &&
            (pa.kind === "abbot_build" ||
              pa.kind === "architect_build" ||
              pa.kind === "wishing_well_build" ||
              pa.kind === "expansion_majority_build") && (
              <button
                type="button"
                disabled={busy}
                onClick={() => dispatch({ type: "PASS_BUILD" })}
                className="rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 px-3 py-1 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Bỏ qua / Kết thúc xây
              </button>
            )}

          {view.step === "MatchOver" && snapshot?.isHost && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendRoomAction({ type: "REMATCH" })}
              className="rounded-lg bg-amber-400 hover:bg-amber-300 px-3.5 py-1 text-xs font-black text-slate-950 cursor-pointer"
            >
              Về Phòng Chờ
            </button>
          )}
        </div>
      </section>

      {/* 4. DRAFT OVERLAY (Phase 1A Keep 2 / Phase 1B Discard 1 — Mobile Landscape & Portrait Safe!) */}
      {canDraftNow && !hideDraftModal && me?.myDraftHand && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/80 bg-slate-900 p-3 sm:p-4 shadow-2xl space-y-3 animate-cd-modal-pop">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-black text-amber-300">
                  {view.step === "DraftKeepTwo"
                    ? `Vòng ${view.roundNumber} — Bước 1/2: Chọn 2 Nhân Vật Giữ Lại`
                    : `Vòng ${view.roundNumber} — Bước 2/2: Chọn 1 Nhân Vật Để Úp Bỏ`}
                </h3>
                <p className="text-[11px] text-slate-300">
                  {view.step === "DraftKeepTwo"
                    ? "2 lá còn lại sẽ được chuyền sang cho đối thủ."
                    : "3 lá còn lại sẽ là đội hình thi đấu chính thức của bạn ở vòng này."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHideDraftModal(true)}
                className="rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-200 cursor-pointer"
              >
                Xem thành phố
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 justify-items-center">
              {me.myDraftHand.map((rank, cardIdx) => {
                const picked = draftPick.includes(rank);
                const isDiscardStep = view.step === "DraftDiscardOne";
                return (
                  <button
                    key={rank}
                    type="button"
                    onClick={() => toggleDraftRank(rank)}
                    style={{ animationDelay: `${cardIdx * 75}ms` }}
                    className={`relative rounded-xl overflow-hidden border-2 transition-all duration-200 hover:-translate-y-1.5 active:scale-95 cursor-pointer animate-cd-card-deal ${
                      picked
                        ? isDiscardStep
                          ? "border-rose-400 ring-2 ring-rose-400/50 -translate-y-1.5 shadow-[0_8px_22px_rgba(244,63,94,0.35)]"
                          : "border-emerald-400 ring-2 ring-emerald-400/50 -translate-y-1.5 shadow-[0_8px_22px_rgba(52,211,153,0.35)]"
                        : "border-slate-700 hover:border-amber-400"
                    }`}
                  >
                    <CdFullCharCard
                      rank={rank}
                      className="block w-[132px] h-[185px] sm:w-[152px] sm:h-[213px]"
                    />
                    {picked && (
                      <span
                        className={`absolute top-1.5 right-1.5 rounded-full px-2 py-0.5 text-[10px] font-black shadow ${
                          isDiscardStep
                            ? "bg-rose-500 text-white"
                            : "bg-emerald-400 text-slate-950"
                        }`}
                      >
                        {isDiscardStep ? "ÚP BỎ" : "GIỮ LẠI"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {view.step === "DraftKeepTwo" ? (
                <button
                  type="button"
                  disabled={busy || draftPick.length !== 2}
                  onClick={() =>
                    dispatch({
                      type: "DRAFT_KEEP_TWO",
                      ranks: [draftPick[0], draftPick[1]],
                    })
                  }
                  className="rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 px-4 py-2 text-xs font-black text-slate-950 cursor-pointer disabled:cursor-not-allowed"
                >
                  Xác nhận giữ 2 lá ({draftPick.length}/2)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || draftPick.length !== 1}
                  onClick={() =>
                    dispatch({ type: "DRAFT_DISCARD_ONE", rank: draftPick[0] })
                  }
                  className="rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 px-4 py-2 text-xs font-black text-white cursor-pointer disabled:cursor-not-allowed"
                >
                  Xác nhận úp bỏ 1 lá ({draftPick.length}/1)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. FINAL SCOREBOARD MODAL AT MATCH OVER */}
      {view.step === "MatchOver" && view.finalScores.length === 2 && (
        <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-slate-900 p-4 shadow-2xl space-y-3 animate-cd-modal-pop">
            <h3 className="text-base sm:text-lg font-black text-amber-300 text-center">
              Thành Phố 4×4 Hoàn Tất — Kết Quả Chung Cuộc
            </h3>
            <p className="text-xs text-center text-slate-200 font-bold">
              {view.winReasonVi}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {view.finalScores.map((sc) => {
                const isWinner = view.winnerSeatNos.includes(sc.seatNo);
                return (
                  <div
                    key={sc.seatNo}
                    className={`rounded-xl border-2 p-3 space-y-1.5 text-xs ${
                      isWinner
                        ? "border-amber-400 bg-amber-500/15"
                        : "border-slate-700 bg-slate-950/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 font-black text-white">
                        <CdRoseTokenIcon faction={sc.faction} className="h-5 w-5" />
                        {sc.displayName}
                      </span>
                      <span className="font-mono text-base font-black text-amber-300">
                        {sc.totalPoints}đ
                      </span>
                    </div>
                    <div className="space-y-0.5 text-[11px] text-slate-300">
                      <div className="flex justify-between">
                        <span>Giá gốc công trình:</span>
                        <span className="font-mono font-bold">{sc.districtCostPoints}đ</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Vàng trên công trình:</span>
                        <span className="font-mono font-bold">{sc.goldOnDistrictsPoints}đ</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Hội đồng ({sc.councilSeatCount} ghế ÷ 2):</span>
                        <span className="font-mono font-bold">{sc.councilPoints}đ</span>
                      </div>
                      <div className="flex justify-between text-slate-400 pt-1 border-t border-slate-800">
                        <span>Vàng dự phòng (phụ):</span>
                        <span className="font-mono">{sc.goldPileTiebreaker}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {snapshot?.isHost && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "REMATCH" })}
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 px-5 py-2 text-xs font-black text-slate-950 cursor-pointer"
                >
                  Chơi ván mới
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. DISTRICT & CHARACTER INSPECTOR MODALS */}
      {inspectedDistrict && (
        <div
          onClick={() => setInspectedDistrict(null)}
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/80 bg-slate-900 p-4 shadow-2xl space-y-3 animate-cd-modal-pop"
          >
            <div className="flex items-start gap-3">
              <CdDistrictTileSprite
                district={inspectedDistrict.district}
                faction={inspectedDistrict.owner ?? myFaction}
                className="h-28 w-28 shrink-0 drop-shadow-lg"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <h4 className="text-base font-black text-white leading-tight">
                  {inspectedDistrict.district.nameVi}
                </h4>
                <p className="text-[11px] font-bold text-slate-400">
                  {inspectedDistrict.district.nameEn} •{" "}
                  {CD_COLOR_LABELS_VI[inspectedDistrict.district.color]}
                </p>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono font-black">
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5 text-amber-200">
                    Giá: {inspectedDistrict.district.cost}
                    <CdGoldIcon className="h-3 w-3" />
                  </span>
                  {typeof inspectedDistrict.gold === "number" && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-emerald-200">
                      Vàng trên ô: +{inspectedDistrict.gold}
                    </span>
                  )}
                  {inspectedDistrict.locked && (
                    <span className="rounded bg-amber-400/25 border border-amber-300 px-1.5 py-0.5 text-amber-200">
                      Cận Vệ bảo vệ
                    </span>
                  )}
                </div>
                {typeof inspectedDistrict.gold === "number" && (
                  <p className="text-[11px] font-bold text-sky-300">
                    Tổng giá trị ô:{" "}
                    {getDistrictValue({
                      districtId: inspectedDistrict.district.id,
                      owner: inspectedDistrict.owner ?? "white",
                      gold: inspectedDistrict.gold,
                    })}{" "}
                    điểm
                  </p>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              {inspectedDistrict.district.summaryVi}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedDistrict(null)}
                className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {inspectedRank && (
        <CharacterInspectorModal
          rank={inspectedRank}
          onClose={() => setInspectedRank(null)}
        />
      )}

      <CitadelsDuelSpotlightTour
        key="match"
        open={tourOpen}
        steps={CD_MATCH_TOUR_STEPS}
        anchorsRef={tourAnchorsRef}
        onClose={() => setTourOpen(false)}
      />
    </main>
  );
}

function CharacterInspectorModal({
  rank,
  onClose,
}: {
  rank: CdCharacterRank;
  onClose: () => void;
}) {
  const ch = CD_CHARACTER_BY_RANK[rank];
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400/80 bg-slate-900 p-4 shadow-2xl space-y-3"
      >
        <div className="flex items-start gap-3">
          <CdFullCharCard
            rank={rank}
            className="w-[124px] h-[174px] rounded-xl border border-amber-400/50 shadow-lg"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <span className="inline-block rounded-full bg-amber-500/20 border border-amber-400/60 px-2 py-0.5 text-[10px] font-black text-amber-200">
              Hạng #{ch.rank}
            </span>
            <h4 className="text-base font-black text-white leading-tight">
              {ch.nameVi}
            </h4>
            <p className="text-[11px] font-bold text-slate-400">{ch.nameEn}</p>
            <p className="text-xs text-slate-200 leading-relaxed pt-1">
              {ch.summaryVi}
            </p>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

export function CitadelsDuelConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? { startingGold: 3 }) as CdConfig;
  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const patch = (startingGold: 3 | 4) => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, startingGold },
    });
  };

  return (
    <div className="space-y-3">
      <p className="font-extrabold text-amber-300 text-xs">
        Vàng Khởi Đầu Mỗi Phe
      </p>
      <div className="grid grid-cols-2 gap-2">
        {([3, 4] as const).map((g) => (
          <button
            key={g}
            type="button"
            disabled={!canEdit || busy}
            onClick={() => patch(g)}
            className={`rounded-xl border px-3 py-2 text-left transition ${
              (cfg.startingGold ?? 3) === g
                ? "border-amber-400 bg-amber-500/20 text-white"
                : "border-slate-700 bg-slate-950/60 text-slate-300"
            } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
          >
            <p className="font-black text-xs">{g} Vàng</p>
            <p className="text-[10.5px] text-slate-400">
              {g === 3 ? "Chuẩn Citadels Duel" : "Nhịp độ khởi đầu nhanh"}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function CitadelsDuelRulesContent() {
  return (
    <div className="space-y-3 text-slate-200 leading-relaxed text-xs">
      <section className="space-y-1">
        <h3 className="font-extrabold text-amber-300 text-sm">
          1. Mục tiêu &amp; Tính điểm cuối trận
        </h3>
        <p>
          Hoa Hồng Trắng và Hoa Hồng Đen cùng xây dựng trên một{" "}
          <strong>thành phố chung 4×4</strong> (bắt đầu từ 4 công trình khởi đầu
          ở giữa). Ngay khi ô công trình thứ 16 được xây xong, ván đấu kết thúc:
        </p>
        <ul className="list-disc pl-5 space-y-0.5">
          <li>+ Tổng giá gốc các công trình thuộc phe bạn.</li>
          <li>+ 1 điểm cho mỗi đồng vàng nằm trên công trình của bạn.</li>
          <li>+ 1 điểm cho mỗi 2 ghế Hội đồng bạn đang nắm giữ.</li>
          <li>Hòa điểm: xét vàng còn lại trong kho cá nhân, rồi số ghế Hội đồng.</li>
        </ul>
      </section>

      <section className="space-y-1">
        <h3 className="font-extrabold text-sky-300 text-sm">
          2. 3 Pha trong mỗi vòng
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Pha 1 — Tuyển chọn (Draft):</strong> Úp bí mật 1/9 nhân vật,
            chia mỗi phe 4 lá. Mỗi bên giữ 2 lá và chuyền 2 lá cho đối thủ; sau
            đó úp bỏ 1 trong 4 lá để giữ 3 nhân vật thi đấu.
          </li>
          <li>
            <strong>Pha 2 — Kích hoạt (1 → 9):</strong> Gọi lần lượt từ Sát Thủ
            (#1) tới Hoàng Hậu (#9). Ai có lá nào thì lật ra và thực hiện năng
            lực.
          </li>
          <li>
            <strong>Pha 3 — Mở rộng:</strong> Phe giữ đa số ghế Hội đồng nhận +3
            vàng và được xây 1 công trình. Phe còn lại chọn nhận +2 vàng hoặc xây
            1 công trình.
          </li>
        </ul>
      </section>

      <section className="space-y-1">
        <h3 className="font-extrabold text-emerald-300 text-sm">
          3. Thưởng Xây Dựng &amp; Cận Vệ Hoàng Gia
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Thưởng kề màu:</strong> Mỗi công trình kề cạnh cùng màu với
            ô vừa xây (không phân biệt chủ sở hữu) thưởng +1 vàng từ kho đặt lên
            ô mới (+2 vàng nếu bạn có <em>Thư Viện</em>).
          </li>
          <li>
            <strong>Cận Vệ Hoàng gia:</strong> Ô có tượng Cận Vệ cùng 4 ô kề
            cạnh được khóa bảo vệ (viền vàng), miễn nhiễm với Đạo Chích (#2),
            Nhà Ngoại Giao (#7), Lãnh Chúa (#8) và Hang Trộm.
          </li>
        </ul>
      </section>
    </div>
  );
}
