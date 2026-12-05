"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  bundleTotal,
  canAfford,
  CATAN_BUILD_COSTS,
  CATAN_DEV_CARD_META,
  CATAN_PLAYER_COLORS,
  CATAN_RESOURCE_LABELS_VI,
  CATAN_RESOURCES,
  emptyBundle,
  getValidCityVertices,
  getValidRoadEdges,
  getValidSettlementVertices,
  getValidSetupRoadEdges,
  getValidSetupSettlementVertices,
  type CatanCommand,
  type CatanConfig,
  type CatanPlayerView,
  type CatanResource,
  type CatanResourceBundle,
} from "@/cartridges/catan";
import {
  CATAN_ART_URLS,
  CATAN_DEV_BACK_POS,
  CATAN_RES_ICON_COL,
  CATAN_RESOURCE_CARD_POS,
  getCatanDevCardSprite,
} from "@/canvas/catan-art";
import { CatanCanvas, type CatanTourAnchors } from "@/components/catan-canvas";
import {
  CATAN_LOBBY_TOUR_STEPS,
  CATAN_MATCH_TOUR_STEPS,
  CatanSpotlightTour,
} from "./catan-tour";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

function formatBundleText(b: CatanResourceBundle): string {
  const items: string[] = [];
  for (const r of CATAN_RESOURCES) {
    if (b[r] > 0) items.push(`${b[r]} ${CATAN_RESOURCE_LABELS_VI[r]}`);
  }
  return items.join(", ") || "Chưa chọn";
}

function CatanResourceIcon({
  resource,
  size = 18,
}: {
  resource: CatanResource;
  size?: number;
}) {
  const col = CATAN_RES_ICON_COL[resource];
  return (
    <span
      aria-label={CATAN_RESOURCE_LABELS_VI[resource]}
      className="inline-block shrink-0 rounded-full align-middle"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${CATAN_ART_URLS.icons})`,
        backgroundSize: "600% 700%",
        backgroundPosition: `${(col / 5) * 100}% 0%`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

function CatanCardSprite({
  col,
  row,
  className = "",
}: {
  col: number;
  row: number;
  className?: string;
}) {
  return (
    <div
      className={`aspect-[240/380] overflow-hidden rounded-lg shadow-md ${className}`}
      style={{
        backgroundImage: `url(${CATAN_ART_URLS.cardsVi})`,
        backgroundSize: "500% 400%",
        backgroundPosition: `${(col / 4) * 100}% ${(row / 3) * 100}%`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

export function CatanRoom({
  snapshot,
  isLobby,
  busy,
  isExpanded,
  sendRoomAction,
  onOpenDrawer,
}: GameRoomModuleProps) {
  const view = (snapshot?.playerView as CatanPlayerView | null) ?? null;
  const viewerSeatNo = snapshot?.viewerSeatNo ?? null;

  const [tourOpen, setTourOpen] = useState(false);
  const [buildMode, setBuildMode] = useState<"road" | "settlement" | "city" | null>(
    null
  );
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [bankGive, setBankGive] = useState<CatanResource>("wood");
  const [bankRecv, setBankRecv] = useState<CatanResource>("wheat");
  const [offerGive, setOfferGive] = useState<CatanResourceBundle>(emptyBundle);
  const [offerWant, setOfferWant] = useState<CatanResourceBundle>(emptyBundle);
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterGive, setCounterGive] = useState<CatanResourceBundle>(emptyBundle);
  const [counterWant, setCounterWant] = useState<CatanResourceBundle>(emptyBundle);
  const [discardPick, setDiscardPick] = useState<CatanResourceBundle>(emptyBundle);
  const [yopOpen, setYopOpen] = useState(false);
  const [yopR1, setYopR1] = useState<CatanResource>("wheat");
  const [yopR2, setYopR2] = useState<CatanResource>("ore");
  const [monoOpen, setMonoOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [inspectCard, setInspectCard] = useState<{
    col: number;
    row: number;
    title: string;
    subtitle?: string;
  } | null>(null);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    seq: number;
    text: string;
    tone: "amber" | "rose" | "violet" | "emerald" | "sky";
    cardSprite?: { col: number; row: number };
  } | null>(null);

  const lastBannerSeqRef = useRef<number>(0);
  const tourAnchorsRef = useRef<CatanTourAnchors>({});

  // Countdown timer when optional turnSeconds is configured
  useEffect(() => {
    const deadline = snapshot?.phaseDeadlineMs ?? null;
    const update = () => {
      if (!deadline) {
        setRemainingSec(null);
        return;
      }
      setRemainingSec(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    const t0 = window.setTimeout(update, 0);
    if (!deadline) return () => window.clearTimeout(t0);
    const id = window.setInterval(update, 500);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(id);
    };
  }, [snapshot?.phaseDeadlineMs]);

  const dispatch = (command: CatanCommand) => {
    setBuildMode(null);
    setDevModalOpen(false);
    setTradeModalOpen(false);
    setCounterOpen(false);
    setYopOpen(false);
    setMonoOpen(false);
    setDiscardPick(emptyBundle());
    void sendRoomAction({ type: "MATCH_COMMAND", command });
  };

  const me = useMemo(() => {
    if (!view || viewerSeatNo === null) return null;
    return view.players.find((p) => p.seatNo === viewerSeatNo) ?? null;
  }, [view, viewerSeatNo]);

  const isMyTurn = Boolean(me && view && view.activeSeatNo === me.seatNo);
  const myRes = useMemo(() => me?.myResources ?? emptyBundle(), [me?.myResources]);
  const myRatios = me?.myTradeRatios ?? {
    wood: 4,
    brick: 4,
    sheep: 4,
    wheat: 4,
    ore: 4,
  };

  // Trigger sleek animated floating toast on key actions (Dev Cards, Roll 7, City, Trade, Steal)
  useEffect(() => {
    if (!view?.lastAction || view.actionSeq === lastBannerSeqRef.current) return;
    lastBannerSeqRef.current = view.actionSeq;
    const act = view.lastAction;

    let banner: {
      seq: number;
      text: string;
      tone: "amber" | "rose" | "violet" | "emerald" | "sky";
      cardSprite?: { col: number; row: number };
    } | null = null;

    if (act.kind === "play_dev") {
      const cardKind = act.labelVi.includes("Hiệp Sĩ")
        ? "knight"
        : act.labelVi.includes("Xây Đường")
          ? "road_building"
          : act.labelVi.includes("Năm Được Mùa")
            ? "year_of_plenty"
            : "monopoly";
      const sp = getCatanDevCardSprite(cardKind, 0);
      banner = {
        seq: view.actionSeq,
        text: act.labelVi,
        tone: "violet",
        cardSprite: { col: sp.col, row: sp.row },
      };
    } else if (act.kind === "roll" && act.dice && act.dice[0] + act.dice[1] === 7) {
      banner = { seq: view.actionSeq, text: act.labelVi, tone: "rose" };
    } else if (act.kind === "build_city") {
      banner = { seq: view.actionSeq, text: act.labelVi, tone: "amber" };
    } else if (act.kind === "trade" && (act.labelVi.includes("chốt") || act.labelVi.includes("đổi"))) {
      banner = { seq: view.actionSeq, text: act.labelVi, tone: "emerald" };
    } else if (act.kind === "steal") {
      banner = { seq: view.actionSeq, text: act.labelVi, tone: "rose" };
    } else if (act.kind === "buy_dev") {
      banner = {
        seq: view.actionSeq,
        text: act.labelVi,
        tone: "violet",
        cardSprite: CATAN_DEV_BACK_POS,
      };
    }

    if (!banner) return;
    const captured = banner;
    const t0 = window.setTimeout(() => setActionBanner(captured), 0);
    const t1 = window.setTimeout(() => {
      setActionBanner((cur) => (cur?.seq === captured.seq ? null : cur));
    }, 2400);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
    };
  }, [view?.actionSeq, view?.lastAction]);

  // Compute exact highlighted vertices / edges / hexes on Canvas
  const { hlVerts, hlEdges, hlHexes } = useMemo(() => {
    if (!view || !me || !isMyTurn) {
      return { hlVerts: [] as number[], hlEdges: [] as number[], hlHexes: [] as number[] };
    }

    if (view.step === "SetupSettlement") {
      return {
        hlVerts: getValidSetupSettlementVertices(view),
        hlEdges: [],
        hlHexes: [],
      };
    }
    if (view.step === "SetupRoad") {
      const lastVertex = view.vertices.find(
        (v) =>
          v.building?.owner === me.seatNo &&
          v.edgeIds.every((eid) => view.edges[eid].roadOwner === null)
      );
      return {
        hlVerts: [],
        hlEdges: lastVertex
          ? getValidSetupRoadEdges({
              vertices: view.vertices,
              edges: view.edges,
              lastSetupVertexId: lastVertex.id,
            })
          : [],
        hlHexes: [],
      };
    }
    if (view.step === "RobberMovePhase") {
      // Cast view fields needed for getValidRobberHexIds
      const validHexes = view.hexes
        .filter((h) => h.id !== view.robberHexId)
        .filter((h) => {
          if (!view.config.friendlyRobber) return true;
          for (const vid of h.vertexIds) {
            const b = view.vertices[vid].building;
            if (b && typeof b.owner === "number" && b.owner !== me.seatNo) {
              const oppP = view.players.find((p) => p.seatNo === b.owner);
              if (oppP && oppP.publicVp <= 2) return false;
            }
          }
          return true;
        })
        .map((h) => h.id);
      const fallback = view.hexes
        .filter((h) => h.id !== view.robberHexId)
        .map((h) => h.id);
      return {
        hlVerts: [],
        hlEdges: [],
        hlHexes: validHexes.length > 0 ? validHexes : fallback,
      };
    }
    if (view.step === "RoadBuildingStep") {
      return {
        hlVerts: [],
        hlEdges: getValidRoadEdges(view, me.seatNo),
        hlHexes: [],
      };
    }
    if (view.step === "NeutralBuildStep" && view.pendingNeutralBuild) {
      const { kind, owner } = view.pendingNeutralBuild;
      if (kind === "road") {
        return {
          hlVerts: [],
          hlEdges: getValidRoadEdges(view, owner),
          hlHexes: [],
        };
      }
      return {
        hlVerts: getValidSettlementVertices(view, owner, false),
        hlEdges: [],
        hlHexes: [],
      };
    }
    if (view.step === "MainPhase") {
      if (buildMode === "road") {
        return {
          hlVerts: [],
          hlEdges: getValidRoadEdges(view, me.seatNo),
          hlHexes: [],
        };
      }
      if (buildMode === "settlement") {
        return {
          hlVerts: getValidSettlementVertices(view, me.seatNo, true),
          hlEdges: [],
          hlHexes: [],
        };
      }
      if (buildMode === "city") {
        return {
          hlVerts: getValidCityVertices(view, me.seatNo),
          hlEdges: [],
          hlHexes: [],
        };
      }
    }

    return { hlVerts: [], hlEdges: [], hlHexes: [] };
  }, [view, me, isMyTurn, buildMode]);

  const showLobby = isLobby || !view;

  if (showLobby) {
    const seats = snapshot?.seats ?? [];
    const hostActorId = snapshot?.room.hostActorId ?? null;
    return (
      <main
        className={`relative flex-1 min-h-0 h-full flex flex-col w-full overflow-hidden ${
          isExpanded ? "p-0.5" : "p-1 sm:p-1.5"
        }`}
      >
        <div
          data-tour="catan-lobby-preview"
          className="relative flex-1 min-h-0 w-full h-full"
        >
          <CatanCanvas
            view={null}
            highlightedVertexIds={[]}
            highlightedEdgeIds={[]}
            highlightedHexIds={[]}
            tourAnchorsRef={tourAnchorsRef}
          />

          {/* Floating Bottom Player Seats & Glassmorphic Lobby Action Bar (Carcassonne Full-Screen Style) */}
          {snapshot && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 px-2 pb-2.5 sm:px-5 sm:pb-4">
              {/* Compact Player Seat Cards with Official Catan Colors & Host Kick */}
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-4xl">
                {seats.map((seat, idx) => {
                  const col =
                    CATAN_PLAYER_COLORS[idx % CATAN_PLAYER_COLORS.length];
                  const isRoomHost = seat.actorId === hostActorId;
                  const canRemove = snapshot.isHost && !isRoomHost;
                  return (
                    <div
                      key={seat.seatNo}
                      style={{ borderColor: col.hex }}
                      className="flex items-center gap-1.5 sm:gap-2 rounded-xl border bg-slate-950/85 backdrop-blur-md px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-lg"
                    >
                      <span
                        style={{ backgroundColor: col.hex }}
                        className="h-3 w-3 rounded-full ring-2 ring-white/65 shrink-0"
                      />
                      <span className="text-xs font-bold text-white max-w-[110px] truncate">
                        {seat.displayName}
                      </span>
                      {isRoomHost ? (
                        <span className="rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                          Chủ phòng
                        </span>
                      ) : seat.isBot ? (
                        <span className="rounded bg-sky-500/20 border border-sky-400/40 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                          Bot AI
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
                              : `Mời ${seat.displayName} rời bàn`
                          }
                          className="ml-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/40 border border-rose-400/40 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 transition cursor-pointer disabled:opacity-40"
                        >
                          X
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Floating Glassmorphic Lobby Action Bar */}
              <div
                data-tour="catan-lobby-sidebar"
                className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-amber-400/40 bg-slate-950/85 backdrop-blur-md px-3 py-2 shadow-2xl"
              >
                <span className="px-1.5 text-[11px] font-bold text-amber-200">
                  {seats.length}/4 người chơi
                  {seats.length === 2 ? " • Luật 2P Trung lập" : ""}
                </span>

                {snapshot.isHost && (
                  <>
                    <button
                      type="button"
                      disabled={busy || seats.length >= 4}
                      onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                      className="rounded-xl border border-sky-400/45 bg-sky-500/20 hover:bg-sky-500/35 px-3 py-1.5 text-xs font-bold text-sky-100 transition cursor-pointer disabled:opacity-40"
                    >
                      + Thêm Bot
                    </button>
                    <button
                      type="button"
                      disabled={busy || !snapshot.configValidation.valid}
                      onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                      className="animate-catan-cta rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-4 sm:px-5 py-1.5 text-xs font-extrabold text-slate-950 shadow-lg transition cursor-pointer disabled:opacity-40"
                    >
                      BẮT ĐẦU VÁN ĐẤU
                    </button>
                  </>
                )}

                {!snapshot.isHost && snapshot.viewerSeatNo === null && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "JOIN" })}
                    className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-1.5 text-xs font-extrabold text-slate-950 transition cursor-pointer disabled:opacity-40"
                  >
                    Ngồi Vào Bàn
                  </button>
                )}

                {!snapshot.isHost && snapshot.viewerSeatNo !== null && (
                  <>
                    <span className="text-xs text-amber-200/90 italic px-1">
                      Chờ Chủ phòng bắt đầu...
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "LEAVE" })}
                      className="rounded-xl border border-slate-600 bg-slate-800/85 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 transition cursor-pointer disabled:opacity-40"
                    >
                      Rời Bàn
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setTourOpen(true)}
                  className="rounded-xl border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/30 px-3 py-1.5 text-xs font-bold text-amber-200 transition cursor-pointer"
                >
                  Hướng dẫn
                </button>

                <button
                  type="button"
                  onClick={() => onOpenDrawer()}
                  className="rounded-xl border border-amber-400/35 bg-slate-900/90 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-amber-300 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span>Chat</span>
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-mono">
                    {snapshot.messages.length}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        <CatanSpotlightTour
          key="lobby"
          open={tourOpen}
          steps={CATAN_LOBBY_TOUR_STEPS}
          anchorsRef={tourAnchorsRef}
          onClose={() => setTourOpen(false)}
        />
      </main>
    );
  }

  const activePlayer =
    view.players.find((p) => p.seatNo === view.activeSeatNo) ?? view.players[0];

  const mustDiscardMe =
    Boolean(me) &&
    view.step === "DiscardPhase" &&
    view.pendingDiscardSeatNos.includes(me!.seatNo);
  const discardTargetCount = mustDiscardMe
    ? Math.floor(bundleTotal(myRes) / 2)
    : 0;
  const discardSelectedCount = bundleTotal(discardPick);

  const canPlayKnightNow =
    Boolean(me) &&
    isMyTurn &&
    (view.step === "RollPhase" || view.step === "MainPhase") &&
    !view.playedDevThisTurn &&
    Boolean(
      me?.myDevCards?.some(
        (c) => c.kind === "knight" && c.boughtTurn < view.turnNumber
      )
    );

  const canBuildRoad =
    isMyTurn &&
    view.step === "MainPhase" &&
    Boolean(me && me.roadsRemaining > 0 && canAfford(myRes, CATAN_BUILD_COSTS.road));
  const canBuildSettlement =
    isMyTurn &&
    view.step === "MainPhase" &&
    Boolean(
      me &&
        me.settlementsRemaining > 0 &&
        canAfford(myRes, CATAN_BUILD_COSTS.settlement)
    );
  const canBuildCity =
    isMyTurn &&
    view.step === "MainPhase" &&
    Boolean(
      me && me.citiesRemaining > 0 && canAfford(myRes, CATAN_BUILD_COSTS.city)
    );
  const canBuyDev =
    isMyTurn &&
    view.step === "MainPhase" &&
    view.devDeckCount > 0 &&
    canAfford(myRes, CATAN_BUILD_COSTS.dev_card);

  const statusHeadline = (() => {
    if (view.step === "MatchOver") return view.winReasonVi;
    if (mustDiscardMe) {
      return `Số 7! Bạn đang giữ ${bundleTotal(myRes)} lá — hãy chọn bỏ đúng ${discardTargetCount} lá tài nguyên.`;
    }
    if (view.step === "DiscardPhase") {
      return "Số 7! Đang chờ người chơi có >7 lá bỏ bài...";
    }
    if (!isMyTurn) {
      return `Đang chờ ${activePlayer.displayName} (${activePlayer.colorNameVi})...`;
    }
    switch (view.step) {
      case "SetupSettlement":
        return "Khởi đầu: Chạm 1 đỉnh phát sáng xanh lá trên đảo để đặt Làng khởi đầu";
      case "SetupRoad":
        return "Khởi đầu: Chạm 1 cạnh phát sáng vàng nối liền Làng vừa đặt để xây Đường";
      case "RollPhase":
        return "Đầu lượt của bạn: Bấm Tung 2 Xúc Xắc (hoặc dùng thẻ Hiệp Sĩ trước)";
      case "RobberMovePhase":
        return "Dời Tên Cướp: Chạm vào 1 ô lục giác viền đỏ trên đảo để đặt Tên Cướp";
      case "RobberStealPhase":
        return "Chọn 1 đối thủ bên dưới để rút ngẫu nhiên 1 lá tài nguyên";
      case "RoadBuildingStep":
        return `Thẻ Xây Đường: Chạm cạnh phát sáng vàng để đặt Đường miễn phí (còn ${view.roadBuildingRemaining})`;
      case "NeutralBuildStep":
        return `Luật 2 người: Đặt 1 ${
          view.pendingNeutralBuild?.kind === "road" ? "Đường" : "Làng"
        } Trung lập miễn phí trên đảo`;
      case "MainPhase":
        if (buildMode === "road") return "Chọn cạnh phát sáng vàng trên đảo để xây Đường";
        if (buildMode === "settlement") return "Chọn đỉnh phát sáng xanh lá để xây Làng";
        if (buildMode === "city") return "Chọn Ngôi Làng phát sáng xanh lá để nâng Thành phố";
        return "Pha chính: Xây dựng, Giao dịch, dùng Thẻ Phát triển hoặc Kết thúc lượt";
    }
  })();

  const handleCanvasVertex = (vertexId: number) => {
    if (busy || !isMyTurn) return;
    if (view.step === "SetupSettlement") {
      dispatch({ type: "PLACE_SETUP_SETTLEMENT", vertexId });
    } else if (view.step === "NeutralBuildStep") {
      dispatch({ type: "PLACE_NEUTRAL_SETTLEMENT", vertexId });
    } else if (view.step === "MainPhase" && buildMode === "settlement") {
      dispatch({ type: "BUILD_SETTLEMENT", vertexId });
    } else if (view.step === "MainPhase" && buildMode === "city") {
      dispatch({ type: "BUILD_CITY", vertexId });
    }
  };

  const handleCanvasEdge = (edgeId: number) => {
    if (busy || !isMyTurn) return;
    if (view.step === "SetupRoad") {
      dispatch({ type: "PLACE_SETUP_ROAD", edgeId });
    } else if (view.step === "RoadBuildingStep") {
      dispatch({ type: "PLACE_FREE_ROAD", edgeId });
    } else if (view.step === "NeutralBuildStep") {
      dispatch({ type: "PLACE_NEUTRAL_ROAD", edgeId });
    } else if (view.step === "MainPhase" && buildMode === "road") {
      dispatch({ type: "BUILD_ROAD", edgeId });
    }
  };

  const handleCanvasHex = (hexId: number) => {
    if (busy || !isMyTurn) return;
    if (view.step === "RobberMovePhase") {
      dispatch({ type: "MOVE_ROBBER", hexId });
    }
  };

  const activeOffer = view.activeTrade;
  const offerFromPlayer = activeOffer
    ? view.players.find((p) => p.seatNo === activeOffer.fromSeatNo) ?? null
    : null;

  return (
    <main
      className={`relative flex-1 min-h-0 h-full flex flex-col w-full overflow-hidden ${
        isExpanded ? "p-0.5" : "p-1 sm:p-1.5"
      }`}
    >
      {/* 100% FULL-SCREEN TABLETOP CANVAS (PLAYERS + 19-HEX ISLAND + 5 CIRCULAR RESOURCE TOKENS + ALL ACTIONS INSIDE CANVAS!) */}
      <div
        data-tour="catan-canvas"
        className="relative flex-1 min-h-0 w-full h-full"
      >
        <CatanCanvas
          view={view}
          highlightedVertexIds={hlVerts}
          highlightedEdgeIds={hlEdges}
          highlightedHexIds={hlHexes}
          onClickVertex={handleCanvasVertex}
          onClickEdge={handleCanvasEdge}
          onClickHex={handleCanvasHex}
          tourAnchorsRef={tourAnchorsRef}
          hud={{
            viewerSeatNo,
            buildMode,
            statusHeadline,
            remainingSec,
            busy,
            isHost: Boolean(snapshot?.isHost),
            hasActiveTrade: Boolean(activeOffer),
            canBuildRoad,
            canBuildSettlement,
            canBuildCity,
            canBuyDev,
            canPlayKnightNow,
            onInspectResource: (r) => {
              const pos = CATAN_RESOURCE_CARD_POS[r];
              setInspectCard({
                col: pos.col,
                row: pos.row,
                title: `Thẻ ${CATAN_RESOURCE_LABELS_VI[r]}`,
                subtitle: `Bạn đang giữ ${myRes[r]} lá • Tỷ lệ đổi ngân hàng/cảng: ${myRatios[r]}:1`,
              });
            },
            onInspectSummary: () => setSummaryOpen(true),
            onToggleBuildMode: (mode) => setBuildMode(mode),
            onBuyDevCard: () => dispatch({ type: "BUY_DEV_CARD" }),
            onOpenDevModal: () => setDevModalOpen(true),
            onOpenTradeModal: () => setTradeModalOpen(true),
            onRollDice: () => dispatch({ type: "ROLL_DICE" }),
            onPlayKnight: () => dispatch({ type: "PLAY_KNIGHT" }),
            onStealFrom: (targetSeatNo) =>
              dispatch({ type: "STEAL_FROM_PLAYER", targetSeatNo }),
            onSkipNeutral: () => dispatch({ type: "SKIP_NEUTRAL_BUILD" }),
            onEndTurn: () => dispatch({ type: "END_TURN" }),
            onRematch: () => void sendRoomAction({ type: "REMATCH" }),
            onOpenTour: () => setTourOpen(true),
          }}
        />

        {/* Floating Animated Action Spotlight Toast (Dev Cards, Roll 7, City, Trade, Steal) */}
        {actionBanner && !activeOffer && (
          <div
            key={actionBanner.seq}
            className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 max-w-[92%] sm:max-w-md animate-catan-toast"
          >
            <div
              className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 px-3 py-1.5 shadow-2xl backdrop-blur-md ${
                actionBanner.tone === "rose"
                  ? "border-rose-400/90 bg-rose-950/90 text-rose-100"
                  : actionBanner.tone === "violet"
                    ? "border-violet-400/90 bg-violet-950/90 text-violet-100"
                    : actionBanner.tone === "emerald"
                      ? "border-emerald-400/90 bg-emerald-950/90 text-emerald-100"
                      : actionBanner.tone === "sky"
                        ? "border-sky-400/90 bg-sky-950/90 text-sky-100"
                        : "border-amber-400/90 bg-amber-950/90 text-amber-100"
              }`}
            >
              {actionBanner.cardSprite && (
                <CatanCardSprite
                  col={actionBanner.cardSprite.col}
                  row={actionBanner.cardSprite.row}
                  className="w-9 shrink-0 rounded-md ring-1 ring-amber-300/70"
                />
              )}
              <p className="text-[11px] sm:text-xs font-black leading-snug">
                {actionBanner.text}
              </p>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => setActionBanner(null)}
                className="ml-1 shrink-0 rounded-md bg-slate-950/50 hover:bg-slate-950/80 px-1.5 py-0.5 text-xs font-black leading-none text-current cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Floating Non-Blocking Active Trade Banner */}
        {activeOffer && offerFromPlayer && (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-25 w-[96%] max-w-2xl animate-catan-sheet-up rounded-xl border-2 border-amber-400/90 bg-slate-900/95 backdrop-blur-md px-3 py-2 shadow-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0 flex-1">
              <p className="font-black text-amber-200 leading-snug">
                {activeOffer.isCounterOffer ? "Trả giá lại" : "Đề nghị giao dịch"} từ{" "}
                {offerFromPlayer.displayName}: Đưa [{formatBundleText(activeOffer.give)}] ↔
                Lấy [{formatBundleText(activeOffer.want)}]
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {isMyTurn ? (
                activeOffer.isCounterOffer ? (
                  <>
                    <button
                      type="button"
                      disabled={busy || !canAfford(myRes, activeOffer.want)}
                      onClick={() =>
                        dispatch({
                          type: "CONFIRM_TRADE",
                          partnerSeatNo: activeOffer.fromSeatNo,
                        })
                      }
                      className="rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 px-2.5 py-1 font-black text-slate-950 cursor-pointer"
                    >
                      Chốt kèo trả giá
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => dispatch({ type: "CANCEL_TRADE" })}
                      className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 font-bold text-slate-200 cursor-pointer"
                    >
                      Từ chối
                    </button>
                  </>
                ) : (
                  <>
                    {Object.entries(activeOffer.responses)
                      .filter(([, resp]) => resp === "accepted")
                      .map(([sNo]) => {
                        const partner = view.players.find(
                          (p) => p.seatNo === Number(sNo)
                        );
                        return (
                          <button
                            key={sNo}
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              dispatch({
                                type: "CONFIRM_TRADE",
                                partnerSeatNo: Number(sNo),
                              })
                            }
                            className="rounded-lg bg-emerald-400 hover:bg-emerald-300 px-2.5 py-1 font-black text-slate-950 cursor-pointer"
                          >
                            Chốt với {partner?.displayName}
                          </button>
                        );
                      })}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => dispatch({ type: "CANCEL_TRADE" })}
                      className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 font-bold text-slate-200 cursor-pointer"
                    >
                      Hủy kèo
                    </button>
                  </>
                )
              ) : (
                me &&
                activeOffer.fromSeatNo !== me.seatNo && (
                  <>
                    <button
                      type="button"
                      disabled={busy || !canAfford(myRes, activeOffer.want)}
                      onClick={() =>
                        dispatch({ type: "RESPOND_TRADE", accept: true })
                      }
                      className="rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 px-2.5 py-1 font-black text-slate-950 cursor-pointer"
                    >
                      Chấp nhận
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        dispatch({ type: "RESPOND_TRADE", accept: false })
                      }
                      className="rounded-lg border border-rose-500/60 bg-rose-500/20 px-2.5 py-1 font-bold text-rose-200 cursor-pointer"
                    >
                      Từ chối
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setCounterGive({ ...activeOffer.want });
                        setCounterWant({ ...activeOffer.give });
                        setCounterOpen(true);
                      }}
                      className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 font-bold text-amber-200 cursor-pointer"
                    >
                      Trả giá lại
                    </button>
                  </>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {/* MY DEVELOPMENT CARDS MODAL (OFFICIAL VIETNAMESE CARD ART) */}
      {devModalOpen && (
        <div
          onClick={() => setDevModalOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-catan-sheet-up w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-violet-400/70 bg-slate-900 p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-violet-200">
                Thẻ Phát Triển Của Bạn ({me?.myDevCards?.length ?? 0})
              </h3>
              <button
                type="button"
                onClick={() => setDevModalOpen(false)}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-black text-slate-200 cursor-pointer"
              >
                Đóng
              </button>
            </div>
            {!me?.myDevCards || me.myDevCards.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Bạn chưa mua Thẻ Phát Triển nào. Dùng 1 Cừu + 1 Lúa + 1 Quặng để mua thẻ mới!
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {me.myDevCards.map((card, cardIdx) => {
                  const meta = CATAN_DEV_CARD_META[card.kind];
                  const sprite = getCatanDevCardSprite(card.kind, cardIdx);
                  const readyToPlay =
                    card.kind !== "vp" &&
                    card.boughtTurn < view.turnNumber &&
                    !view.playedDevThisTurn &&
                    isMyTurn &&
                    (card.kind === "knight"
                      ? view.step === "RollPhase" || view.step === "MainPhase"
                      : view.step === "MainPhase");

                  return (
                    <div
                      key={card.id}
                      className={`flex flex-col rounded-xl border overflow-hidden bg-slate-950/85 ${
                        card.kind === "vp"
                          ? "border-amber-400/75"
                          : readyToPlay
                            ? "border-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.4)]"
                            : "border-slate-700 opacity-75"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setInspectCard({
                            col: sprite.col,
                            row: sprite.row,
                            title: sprite.titleVi,
                            subtitle: meta.summaryVi,
                          })
                        }
                        className="w-full cursor-pointer hover:brightness-110 transition"
                        title="Chạm để phóng to xem thẻ"
                      >
                        <CatanCardSprite
                          col={sprite.col}
                          row={sprite.row}
                          className="w-full rounded-none"
                        />
                      </button>
                      {card.kind === "vp" ? (
                        <div className="py-1 text-center text-[10px] font-black bg-amber-500/25 text-amber-200">
                          +1 Điểm Bí Mật
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !readyToPlay}
                          onClick={() => {
                            if (card.kind === "knight") {
                              dispatch({ type: "PLAY_KNIGHT" });
                            } else if (card.kind === "road_building") {
                              dispatch({ type: "PLAY_ROAD_BUILDING" });
                            } else if (card.kind === "year_of_plenty") {
                              setDevModalOpen(false);
                              setYopOpen(true);
                            } else if (card.kind === "monopoly") {
                              setDevModalOpen(false);
                              setMonoOpen(true);
                            }
                          }}
                          className="py-1.5 text-center text-[11px] font-black bg-violet-500 hover:bg-violet-400 text-white disabled:bg-slate-800 disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                        >
                          {card.boughtTurn === view.turnNumber
                            ? "Chờ lượt sau"
                            : "Kích hoạt thẻ"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRADE MODAL (BANK/HARBOR 1-CLICK + PLAYER-TO-PLAYER OFFER) */}
      {tradeModalOpen && (
        <div
          onClick={() => setTradeModalOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-catan-sheet-up w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-sky-400/70 bg-slate-900 p-4 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-sky-200">
                Giao Thương Ngân Hàng, Cảng &amp; Người Chơi
              </h3>
              <button
                type="button"
                onClick={() => setTradeModalOpen(false)}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-black text-slate-200 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            {/* Maritime / Bank 1-click Trade */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3 space-y-2">
              <p className="font-black uppercase tracking-wider text-sky-300 text-[10.5px]">
                Đổi Ngân Hàng / Cảng Biển (1 Chạm)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10.5px] text-slate-400 flex items-center gap-1">
                    <CatanResourceIcon resource={bankGive} size={15} />
                    Đưa ({myRatios[bankGive]} lá):
                  </span>
                  <select
                    value={bankGive}
                    onChange={(e) => setBankGive(e.target.value as CatanResource)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                  >
                    {CATAN_RESOURCES.map((r) => (
                      <option key={r} value={r}>
                        {CATAN_RESOURCE_LABELS_VI[r]} ({myRatios[r]}:1 • có {myRes[r]})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10.5px] text-slate-400 flex items-center gap-1">
                    <CatanResourceIcon resource={bankRecv} size={15} />
                    Nhận (1 lá):
                  </span>
                  <select
                    value={bankRecv}
                    onChange={(e) => setBankRecv(e.target.value as CatanResource)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                  >
                    {CATAN_RESOURCES.map((r) => (
                      <option key={r} value={r}>
                        {CATAN_RESOURCE_LABELS_VI[r]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="button"
                disabled={
                  busy ||
                  !isMyTurn ||
                  view.step !== "MainPhase" ||
                  bankGive === bankRecv ||
                  myRes[bankGive] < myRatios[bankGive]
                }
                onClick={() =>
                  dispatch({
                    type: "BANK_TRADE",
                    give: bankGive,
                    receive: bankRecv,
                  })
                }
                className="w-full rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-40 py-2 text-xs font-black text-slate-950 cursor-pointer disabled:cursor-not-allowed"
              >
                Đổi {myRatios[bankGive]} {CATAN_RESOURCE_LABELS_VI[bankGive]} → 1{" "}
                {CATAN_RESOURCE_LABELS_VI[bankRecv]}
              </button>
            </div>

            {/* Player-to-Player Offer Composer */}
            {isMyTurn && view.step === "MainPhase" ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3 space-y-2">
                <p className="font-black uppercase tracking-wider text-amber-300 text-[10.5px]">
                  Đề Nghị Giao Dịch Với Người Chơi
                </p>
                <div className="space-y-1">
                  <p className="text-[10.5px] text-slate-400">
                    Bạn đưa: <strong className="text-rose-300">{formatBundleText(offerGive)}</strong>
                  </p>
                  <div className="grid grid-cols-5 gap-1">
                    {CATAN_RESOURCES.map((r) => (
                      <button
                        key={`give-${r}`}
                        type="button"
                        onClick={() =>
                          setOfferGive((prev) => ({
                            ...prev,
                            [r]: prev[r] >= myRes[r] ? 0 : prev[r] + 1,
                          }))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 hover:border-rose-400 py-1.5 flex flex-col items-center gap-0.5 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        <CatanResourceIcon resource={r} size={18} />
                        <span className="font-mono text-rose-300">{offerGive[r]}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10.5px] text-slate-400">
                    Bạn muốn lấy:{" "}
                    <strong className="text-emerald-300">{formatBundleText(offerWant)}</strong>
                  </p>
                  <div className="grid grid-cols-5 gap-1">
                    {CATAN_RESOURCES.map((r) => (
                      <button
                        key={`want-${r}`}
                        type="button"
                        onClick={() =>
                          setOfferWant((prev) => ({
                            ...prev,
                            [r]: prev[r] >= 4 ? 0 : prev[r] + 1,
                          }))
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 hover:border-emerald-400 py-1.5 flex flex-col items-center gap-0.5 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        <CatanResourceIcon resource={r} size={18} />
                        <span className="font-mono text-emerald-300">{offerWant[r]}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    busy ||
                    bundleTotal(offerGive) === 0 ||
                    bundleTotal(offerWant) === 0
                  }
                  onClick={() => {
                    dispatch({
                      type: "PROPOSE_TRADE",
                      give: offerGive,
                      want: offerWant,
                    });
                    setOfferGive(emptyBundle());
                    setOfferWant(emptyBundle());
                  }}
                  className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 py-2 text-xs font-black text-slate-950 cursor-pointer disabled:cursor-not-allowed"
                >
                  Gửi Đề Nghị Giao Dịch
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 text-center">
                Bạn chỉ có thể mở giao dịch mới trong Pha chính lượt của mình.
              </p>
            )}
          </div>
        </div>
      )}

      {/* DISCARD > 7 MODAL */}
      {mustDiscardMe && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-rose-400 bg-slate-900 p-4 shadow-2xl space-y-3">
            <h3 className="text-sm sm:text-base font-black text-rose-300">
              Số 7 — Bỏ đúng {discardTargetCount} lá tài nguyên ({discardSelectedCount}/{discardTargetCount})
            </h3>
            <div className="grid grid-cols-5 gap-1.5">
              {CATAN_RESOURCES.map((r) => (
                <div
                  key={r}
                  className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-center space-y-1"
                >
                  <p className="text-[10px] font-black text-white">
                    {CATAN_RESOURCE_LABELS_VI[r]}
                  </p>
                  <p className="text-[10px] text-slate-400">Có {myRes[r]}</p>
                  <p className="font-mono text-sm font-black text-rose-300">
                    -{discardPick[r]}
                  </p>
                  <div className="flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDiscardPick((p) => ({ ...p, [r]: Math.max(0, p[r] - 1) }))
                      }
                      className="h-6 w-6 rounded bg-slate-800 text-white font-black cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDiscardPick((p) => ({
                          ...p,
                          [r]: Math.min(myRes[r], p[r] + 1),
                        }))
                      }
                      className="h-6 w-6 rounded bg-rose-500 text-white font-black cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={busy || discardSelectedCount !== discardTargetCount}
                onClick={() =>
                  dispatch({ type: "DISCARD_RESOURCES", resources: discardPick })
                }
                className="rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 px-4 py-2 text-xs font-black text-white cursor-pointer"
              >
                Xác nhận bỏ bài
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COUNTER-OFFER MODAL */}
      {counterOpen && (
        <div
          onClick={() => setCounterOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 bg-slate-900 p-4 shadow-2xl space-y-3"
          >
            <h4 className="text-sm font-black text-amber-300">
              Trả Giá Lại (Counter-Offer)
            </h4>
            <div className="space-y-1.5">
              <p className="text-xs text-slate-300">
                Bạn đưa: <strong className="text-rose-300">{formatBundleText(counterGive)}</strong>
              </p>
              <div className="grid grid-cols-5 gap-1">
                {CATAN_RESOURCES.map((r) => (
                  <button
                    key={`cg-${r}`}
                    type="button"
                    onClick={() =>
                      setCounterGive((p) => ({
                        ...p,
                        [r]: p[r] >= myRes[r] ? 0 : p[r] + 1,
                      }))
                    }
                    className="rounded border border-slate-700 bg-slate-950 py-1 text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    {CATAN_RESOURCE_LABELS_VI[r]}
                    <span className="block font-mono text-rose-300">{counterGive[r]}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-slate-300">
                Bạn muốn nhận:{" "}
                <strong className="text-emerald-300">{formatBundleText(counterWant)}</strong>
              </p>
              <div className="grid grid-cols-5 gap-1">
                {CATAN_RESOURCES.map((r) => (
                  <button
                    key={`cw-${r}`}
                    type="button"
                    onClick={() =>
                      setCounterWant((p) => ({
                        ...p,
                        [r]: p[r] >= 4 ? 0 : p[r] + 1,
                      }))
                    }
                    className="rounded border border-slate-700 bg-slate-950 py-1 text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    {CATAN_RESOURCE_LABELS_VI[r]}
                    <span className="block font-mono text-emerald-300">
                      {counterWant[r]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCounterOpen(false)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  bundleTotal(counterGive) === 0 ||
                  bundleTotal(counterWant) === 0
                }
                onClick={() =>
                  dispatch({
                    type: "COUNTER_TRADE",
                    give: counterGive,
                    want: counterWant,
                  })
                }
                className="rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 px-4 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
              >
                Gửi mức trả giá
              </button>
            </div>
          </div>
        </div>
      )}

      {/* YEAR OF PLENTY MODAL */}
      {yopOpen && (
        <div
          onClick={() => setYopOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-violet-400 bg-slate-900 p-4 shadow-2xl space-y-3"
          >
            <h4 className="text-sm font-black text-violet-200">
              Năm Được Mùa — Chọn 2 tài nguyên miễn phí
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={yopR1}
                onChange={(e) => setYopR1(e.target.value as CatanResource)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              >
                {CATAN_RESOURCES.map((r) => (
                  <option key={r} value={r}>
                    {CATAN_RESOURCE_LABELS_VI[r]}
                  </option>
                ))}
              </select>
              <select
                value={yopR2}
                onChange={(e) => setYopR2(e.target.value as CatanResource)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
              >
                {CATAN_RESOURCES.map((r) => (
                  <option key={r} value={r}>
                    {CATAN_RESOURCE_LABELS_VI[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setYopOpen(false)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  dispatch({ type: "PLAY_YEAR_OF_PLENTY", r1: yopR1, r2: yopR2 })
                }
                className="rounded-lg bg-violet-500 hover:bg-violet-400 px-4 py-1.5 text-xs font-black text-white cursor-pointer"
              >
                Nhận 2 tài nguyên
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MONOPOLY MODAL */}
      {monoOpen && (
        <div
          onClick={() => setMonoOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-violet-400 bg-slate-900 p-4 shadow-2xl space-y-3"
          >
            <h4 className="text-sm font-black text-violet-200">
              Độc Quyền — Chọn loại tài nguyên thu từ mọi đối thủ
            </h4>
            <div className="grid grid-cols-5 gap-1.5">
              {CATAN_RESOURCES.map((r) => (
                <button
                  key={r}
                  type="button"
                  disabled={busy}
                  onClick={() => dispatch({ type: "PLAY_MONOPOLY", resource: r })}
                  className="rounded-xl border border-violet-400/60 bg-violet-500/20 hover:bg-violet-500/40 py-2 text-xs font-black text-white cursor-pointer"
                >
                  {CATAN_RESOURCE_LABELS_VI[r]}
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMonoOpen(false)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Building Costs Guide Lightbox Modal */}
      {summaryOpen && (
        <div
          onClick={() => setSummaryOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-catan-sheet-up w-full max-w-[330px] max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-400/60 bg-slate-900 p-3 shadow-2xl space-y-2.5 text-center"
          >
            <div
              role="img"
              aria-label="Bảng Chi Phí Xây Dựng Catan Việt Hóa"
              className="w-full aspect-[450/573] rounded-xl border border-amber-300/60 bg-cover bg-center shadow-lg"
              style={{ backgroundImage: `url(${CATAN_ART_URLS.summaryVi})` }}
            />
            <button
              type="button"
              onClick={() => setSummaryOpen(false)}
              className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 py-1.5 text-xs font-black text-white cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Card Lightbox Preview Modal */}
      {inspectCard && (
        <div
          onClick={() => setInspectCard(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[270px] rounded-2xl border border-amber-400/50 bg-slate-900 p-3 shadow-2xl space-y-2.5 text-center"
          >
            <CatanCardSprite
              col={inspectCard.col}
              row={inspectCard.row}
              className="w-full rounded-xl ring-1 ring-amber-300/50"
            />
            <div>
              <p className="text-sm font-black text-amber-200">{inspectCard.title}</p>
              {inspectCard.subtitle && (
                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {inspectCard.subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInspectCard(null)}
              className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 py-1.5 text-xs font-black text-white cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      <CatanSpotlightTour
        key="match"
        open={tourOpen}
        steps={CATAN_MATCH_TOUR_STEPS}
        anchorsRef={tourAnchorsRef}
        onClose={() => setTourOpen(false)}
      />
    </main>
  );
}

export function CatanConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config ?? {
    targetVp: 10,
    mapMode: "random",
    friendlyRobber: false,
    turnSeconds: 0,
  }) as CatanConfig;
  const canEdit = Boolean(snapshot?.isHost && isLobby);

  const patch = (next: Partial<CatanConfig>) => {
    if (!canEdit || busy) return;
    void sendRoomAction({
      type: "UPDATE_CONFIG",
      config: { ...cfg, ...next },
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="font-extrabold text-amber-300 text-xs">Mục Tiêu Điểm Thắng</p>
        <div className="grid grid-cols-3 gap-2">
          {([8, 10, 12] as const).map((vp) => (
            <button
              key={vp}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => patch({ targetVp: vp })}
              className={`rounded-xl border px-2.5 py-2 text-center font-black text-xs transition ${
                (cfg.targetVp ?? 10) === vp
                  ? "border-amber-400 bg-amber-500/20 text-white"
                  : "border-slate-700 bg-slate-950/60 text-slate-300"
              } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
            >
              {vp} điểm
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="font-extrabold text-sky-300 text-xs">Bản Đồ Đảo 19 Ô</p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["random", "Ngẫu nhiên (Chuẩn)", "Không để số đỏ 6 & 8 kề nhau"],
              ["beginner", "Bản đồ Tân thủ", "Bố cục cân bằng theo sách luật"],
            ] as const
          ).map(([mode, title, desc]) => (
            <button
              key={mode}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => patch({ mapMode: mode })}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                (cfg.mapMode ?? "random") === mode
                  ? "border-sky-400 bg-sky-500/20 text-white"
                  : "border-slate-700 bg-slate-950/60 text-slate-300"
              } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
            >
              <p className="font-black text-xs">{title}</p>
              <p className="text-[10px] text-slate-400">{desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="font-extrabold text-emerald-300 text-xs">
          Tên Cướp Thân Thiện (Friendly Robber)
        </p>
        <button
          type="button"
          disabled={!canEdit || busy}
          onClick={() => patch({ friendlyRobber: !cfg.friendlyRobber })}
          className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
            cfg.friendlyRobber
              ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
              : "border-slate-700 bg-slate-950/60 text-slate-300"
          } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
        >
          {cfg.friendlyRobber
            ? "Đang BẬT: Không đặt Cướp lên người có ≤ 2 điểm"
            : "Đang TẮT: Luật gốc — đặt Cướp tự do"}
        </button>
      </div>

      <div className="space-y-1.5">
        <p className="font-extrabold text-rose-300 text-xs">
          Đồng Hồ Đếm Ngược Mỗi Lượt
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {([0, 45, 60, 90] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={!canEdit || busy}
              onClick={() => patch({ turnSeconds: sec })}
              className={`rounded-xl border px-2 py-2 text-center font-black text-xs transition ${
                (cfg.turnSeconds ?? 0) === sec
                  ? "border-rose-400 bg-rose-500/20 text-white"
                  : "border-slate-700 bg-slate-950/60 text-slate-300"
              } ${canEdit ? "cursor-pointer" : "opacity-60"}`}
            >
              {sec === 0 ? "Không" : `${sec}s`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CatanRulesContent() {
  return (
    <div className="space-y-3 text-slate-200 leading-relaxed text-xs">
      <div className="flex justify-center">
        <div
          role="img"
          aria-label="Bảng Chi Phí Xây Dựng Catan Việt Hóa"
          className="w-56 max-w-full aspect-[450/573] rounded-xl border border-amber-400/50 shadow-xl bg-cover bg-center"
          style={{ backgroundImage: `url(${CATAN_ART_URLS.summaryVi})` }}
        />
      </div>
      <section className="space-y-1">
        <h3 className="font-extrabold text-amber-300 text-sm">
          1. Mục tiêu chiến thắng
        </h3>
        <p>
          Trở thành người chơi đầu tiên đạt <strong>10 điểm chiến thắng</strong>{" "}
          (hoặc 8 / 12 điểm theo cài đặt phòng) ngay trong lượt của mình: mỗi{" "}
          <strong>Làng = 1 điểm</strong>, <strong>Thành phố = 2 điểm</strong>,{" "}
          <strong>Con Đường Dài Nhất (≥ 5) = +2 điểm</strong>,{" "}
          <strong>Quân Đội Lớn Nhất (≥ 3 Hiệp Sĩ) = +2 điểm</strong> và{" "}
          <strong>Thẻ Điểm Chiến Thắng = +1 điểm</strong>.
        </p>
      </section>

      <section className="space-y-1">
        <h3 className="font-extrabold text-sky-300 text-sm">
          2. Diễn biến mỗi lượt
        </h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Khởi đầu (Snake Draft):</strong> Lần lượt đặt Làng #1 + Đường
            #1 theo chiều xuôi, rồi đặt Làng #2 + Đường #2 theo chiều ngược và
            nhận ngay tài nguyên từ các ô kề Làng #2.
          </li>
          <li>
            <strong>Tung 2 Xúc Xắc:</strong> Các ô có số trùng tổng xúc xắc (không
            bị Tên Cướp đứng) sẽ phát tài nguyên cho người có Làng (+1) hoặc Thành
            phố (+2) xung quanh.
          </li>
          <li>
            <strong>Ra số 7:</strong> Ai giữ &gt; 7 lá phải bỏ đi một nửa; người
            đang đi dời Tên Cướp sang ô khác và rút 1 lá ngẫu nhiên từ đối thủ kề
            ô đó.
          </li>
          <li>
            <strong>Giao dịch &amp; Xây dựng:</strong> Tự do đổi Ngân hàng/Cảng
            (4:1, 3:1, 2:1), đề nghị đổi bài với đối thủ (có Trả giá lại), xây
            Đường / Làng / Thành phố và mua / dùng tối đa 1 Thẻ Phát triển mỗi
            lượt.
          </li>
        </ul>
      </section>
    </div>
  );
}
