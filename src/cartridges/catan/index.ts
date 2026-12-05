import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
} from "@/cartridges/types";
import {
  addBundle,
  bundleTotal,
  canAfford,
  CATAN_BUILD_COSTS,
  CATAN_PLAYER_COLORS,
  CATAN_RESOURCE_LABELS_VI,
  CATAN_RESOURCES,
  CATAN_TERRAIN_LABELS_VI,
  computeLongestRoadForOwner,
  emptyBundle,
  generateCatanBoard,
  numberPips,
  subtractBundle,
} from "./board-geometry";
import type {
  CatanCommand,
  CatanConfig,
  CatanDevCardKind,
  CatanLastAction,
  CatanOwnerId,
  CatanPlayerPublicView,
  CatanPlayerState,
  CatanPlayerView,
  CatanResource,
  CatanResourceBundle,
  CatanState,
  CatanYieldEvent,
} from "./types";

export * from "./types";
export * from "./board-geometry";

export const CATAN_DEV_CARD_META: Record<
  CatanDevCardKind,
  { nameVi: string; nameEn: string; summaryVi: string }
> = {
  knight: {
    nameVi: "Hiệp Sĩ",
    nameEn: "Knight",
    summaryVi:
      "Dời Tên Cướp sang ô khác và rút 1 tài nguyên từ đối thủ kề ô đó. Tính vào danh hiệu Quân Đội Lớn Nhất (≥ 3 Hiệp Sĩ).",
  },
  vp: {
    nameVi: "Điểm Chiến Thắng",
    nameEn: "Victory Point",
    summaryVi:
      "Cộng ngay +1 điểm chiến thắng bí mật (chỉ bạn thấy cho tới khi chiến thắng).",
  },
  road_building: {
    nameVi: "Xây Đường",
    nameEn: "Road Building",
    summaryVi: "Đặt ngay tối đa 2 đoạn Đường miễn phí trên đảo.",
  },
  year_of_plenty: {
    nameVi: "Năm Được Mùa",
    nameEn: "Year of Plenty",
    summaryVi: "Nhận ngay 2 tài nguyên bất kỳ từ ngân hàng.",
  },
  monopoly: {
    nameVi: "Độc Quyền",
    nameEn: "Monopoly",
    summaryVi:
      "Chọn 1 loại tài nguyên: mọi đối thủ phải giao nộp toàn bộ tài nguyên loại đó cho bạn.",
  },
};

function createDevDeck(rng: () => number): CatanDevCardKind[] {
  const deck: CatanDevCardKind[] = [
    ...Array<CatanDevCardKind>(14).fill("knight"),
    ...Array<CatanDevCardKind>(5).fill("vp"),
    ...Array<CatanDevCardKind>(2).fill("road_building"),
    ...Array<CatanDevCardKind>(2).fill("year_of_plenty"),
    ...Array<CatanDevCardKind>(2).fill("monopoly"),
  ];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cloneState(state: CatanState): CatanState {
  return structuredClone(state);
}

function getPlayer(state: CatanState, seatNo: number): CatanPlayerState {
  const p = state.players.find((pl) => pl.seatNo === seatNo);
  if (!p) throw new Error(`Không tìm thấy ghế #${seatNo}.`);
  return p;
}

function recordAction(
  state: CatanState,
  events: MatchEventRecord[],
  action: CatanLastAction,
  eventType = "catan_action"
): void {
  state.actionSeq += 1;
  state.lastAction = action;
  events.push({
    eventType,
    message: action.labelVi,
    visibleToSeatNos: "all",
  });
}

function computeDeadline(state: CatanState, nowMs: number): number | null {
  if (state.step === "MatchOver") return null;
  const sec = state.config.turnSeconds;
  if (!sec || sec <= 0) return null;
  return nowMs + sec * 1000;
}

export function getPlayerTradeRatios(
  state: Pick<CatanState, "vertices">,
  seatNo: number
): Record<CatanResource, number> {
  const ratios: Record<CatanResource, number> = {
    wood: 4,
    brick: 4,
    sheep: 4,
    wheat: 4,
    ore: 4,
  };
  let hasGeneric = false;
  for (const v of state.vertices) {
    if (v.building?.owner !== seatNo || !v.harbor) continue;
    if (v.harbor === "generic") {
      hasGeneric = true;
    } else {
      ratios[v.harbor] = 2;
    }
  }
  if (hasGeneric) {
    for (const r of CATAN_RESOURCES) {
      if (ratios[r] > 3) ratios[r] = 3;
    }
  }
  return ratios;
}

export function getPublicVp(state: CatanState, seatNo: number): number {
  let vp = 0;
  for (const v of state.vertices) {
    if (v.building?.owner === seatNo) {
      vp += v.building.kind === "city" ? 2 : 1;
    }
  }
  if (state.longestRoadSeatNo === seatNo) vp += 2;
  if (state.largestArmySeatNo === seatNo) vp += 2;
  return vp;
}

export function getTotalVp(state: CatanState, player: CatanPlayerState): number {
  const secretVp = player.devCards.filter((c) => c.kind === "vp").length;
  return getPublicVp(state, player.seatNo) + secretVp;
}

export function getValidSetupSettlementVertices(
  state: Pick<CatanState, "vertices">
): number[] {
  return state.vertices
    .filter(
      (v) =>
        v.building === null &&
        v.neighborVertexIds.every((nid) => state.vertices[nid].building === null)
    )
    .map((v) => v.id);
}

export function getValidSetupRoadEdges(
  state: Pick<CatanState, "vertices" | "edges" | "lastSetupVertexId">
): number[] {
  if (state.lastSetupVertexId === null) return [];
  const v = state.vertices[state.lastSetupVertexId];
  if (!v) return [];
  return v.edgeIds.filter((eid) => state.edges[eid].roadOwner === null);
}

export function getValidRoadEdges(
  state: Pick<CatanState, "vertices" | "edges">,
  owner: CatanOwnerId
): number[] {
  const res: number[] = [];
  for (const e of state.edges) {
    if (e.roadOwner !== null) continue;
    const touchesEndpoint = (vid: number): boolean => {
      const v = state.vertices[vid];
      if (v.building) {
        return v.building.owner === owner;
      }
      return v.edgeIds.some((eid) => state.edges[eid].roadOwner === owner);
    };
    if (touchesEndpoint(e.v1) || touchesEndpoint(e.v2)) {
      res.push(e.id);
    }
  }
  return res;
}

export function getValidSettlementVertices(
  state: Pick<CatanState, "vertices" | "edges">,
  owner: CatanOwnerId,
  requireOwnRoad = true
): number[] {
  const res: number[] = [];
  for (const v of state.vertices) {
    if (v.building !== null) continue;
    const distanceOk = v.neighborVertexIds.every(
      (nid) => state.vertices[nid].building === null
    );
    if (!distanceOk) continue;
    if (
      !requireOwnRoad ||
      v.edgeIds.some((eid) => state.edges[eid].roadOwner === owner)
    ) {
      res.push(v.id);
    }
  }
  return res;
}

export function getValidCityVertices(
  state: Pick<CatanState, "vertices">,
  seatNo: number
): number[] {
  return state.vertices
    .filter(
      (v) => v.building?.owner === seatNo && v.building.kind === "settlement"
    )
    .map((v) => v.id);
}

export function getValidRobberHexIds(
  state: CatanState,
  actorSeatNo: number
): number[] {
  const all = state.hexes
    .filter((h) => h.id !== state.robberHexId)
    .map((h) => h.id);
  if (!state.config.friendlyRobber) return all;

  const friendly = all.filter((hid) => {
    const hex = state.hexes[hid];
    for (const vid of hex.vertexIds) {
      const b = state.vertices[vid].building;
      if (b && typeof b.owner === "number" && b.owner !== actorSeatNo) {
        if (getPublicVp(state, b.owner) <= 2) return false;
      }
    }
    return true;
  });
  return friendly.length > 0 ? friendly : all;
}

function recomputeAwards(state: CatanState): void {
  // 1. Longest Road
  for (const p of state.players) {
    p.longestRoadLength = computeLongestRoadForOwner(
      state.edges,
      state.vertices,
      p.seatNo
    );
  }

  let curLrSeat = state.longestRoadSeatNo;
  const curLrLen =
    curLrSeat !== null ? getPlayer(state, curLrSeat).longestRoadLength : 0;

  if (curLrSeat !== null && curLrLen < 5) {
    curLrSeat = null;
  }

  let maxLen = 4;
  let leaders: number[] = [];
  for (const p of state.players) {
    if (p.longestRoadLength > maxLen) {
      maxLen = p.longestRoadLength;
      leaders = [p.seatNo];
    } else if (p.longestRoadLength === maxLen && maxLen >= 5) {
      leaders.push(p.seatNo);
    }
  }

  if (curLrSeat === null) {
    state.longestRoadSeatNo = leaders.length === 1 ? leaders[0] : null;
  } else if (maxLen > curLrLen && leaders.length === 1) {
    state.longestRoadSeatNo = leaders[0];
  } else if (maxLen > curLrLen && leaders.length > 1) {
    state.longestRoadSeatNo = null;
  } else {
    state.longestRoadSeatNo = curLrSeat;
  }

  // 2. Largest Army (>= 3 knights, strictly greater to steal)
  const curLaSeat = state.largestArmySeatNo;
  const curLaKnights =
    curLaSeat !== null ? getPlayer(state, curLaSeat).knightsPlayed : 2;
  for (const p of state.players) {
    if (p.knightsPlayed >= 3 && p.knightsPlayed > curLaKnights) {
      state.largestArmySeatNo = p.seatNo;
    }
  }
}

function checkVictory(state: CatanState, events: MatchEventRecord[]): boolean {
  const active = getPlayer(state, state.activeSeatNo);
  const vp = getTotalVp(state, active);
  if (vp >= state.config.targetVp) {
    state.step = "MatchOver";
    state.winnerSeatNo = active.seatNo;
    state.activeTrade = null;
    state.pendingNeutralBuild = null;
    state.winReasonVi = `${active.displayName} (phe ${active.colorNameVi}) chiến thắng đảo Catan với ${vp} điểm!`;
    recordAction(
      state,
      events,
      { kind: "win", actorSeatNo: active.seatNo, labelVi: state.winReasonVi },
      "catan_win"
    );
    return true;
  }
  return false;
}

function formatBundleVi(b: CatanResourceBundle): string {
  const parts: string[] = [];
  for (const r of CATAN_RESOURCES) {
    if (b[r] > 0) parts.push(`${b[r]} ${CATAN_RESOURCE_LABELS_VI[r]}`);
  }
  return parts.join(", ") || "0";
}

function stealRandomResource(
  victim: CatanPlayerState,
  thief: CatanPlayerState,
  rng: () => number = Math.random
): CatanResource | null {
  const pool: CatanResource[] = [];
  for (const r of CATAN_RESOURCES) {
    for (let i = 0; i < victim.resources[r]; i++) pool.push(r);
  }
  if (pool.length === 0) return null;
  const picked = pool[Math.floor(rng() * pool.length)];
  victim.resources[picked] -= 1;
  thief.resources[picked] += 1;
  return picked;
}

function enterRobberMove(
  state: CatanState,
  events: MatchEventRecord[],
  actor: CatanPlayerState,
  reasonVi: string
): void {
  state.step = "RobberMovePhase";
  state.activeTrade = null;
  recordAction(state, events, {
    kind: "robber",
    actorSeatNo: actor.seatNo,
    labelVi: reasonVi,
  });
}

function evaluateBotTradeOffers(
  state: CatanState,
  events: MatchEventRecord[]
): void {
  const offer = state.activeTrade;
  if (!offer) return;

  const proposer = getPlayer(state, offer.fromSeatNo);
  const proposerPublicVp = getPublicVp(state, proposer.seatNo);

  for (const bot of state.players) {
    if (!bot.isBot || bot.seatNo === offer.fromSeatNo) continue;
    if (offer.responses[bot.seatNo] !== "pending") continue;

    // Bot must afford offer.want
    if (!canAfford(bot.resources, offer.want)) {
      offer.responses[bot.seatNo] = "declined";
      continue;
    }
    // Never help a leader who is 1 VP away from winning
    if (proposerPublicVp >= state.config.targetVp - 1) {
      offer.responses[bot.seatNo] = "declined";
      continue;
    }

    const giveCount = bundleTotal(offer.give);
    const wantCount = bundleTotal(offer.want);
    // Accept if receiving >= what bot gives AND bot gets a resource it currently has 0 of (or strictly better ratio)
    const getsScarce = CATAN_RESOURCES.some(
      (r) => offer.give[r] > 0 && bot.resources[r] === 0
    );
    const givesSurplus = CATAN_RESOURCES.every(
      (r) => offer.want[r] === 0 || bot.resources[r] >= offer.want[r] + 1
    );

    if (
      (giveCount > wantCount && givesSurplus) ||
      (giveCount === wantCount && getsScarce && givesSurplus)
    ) {
      offer.responses[bot.seatNo] = "accepted";
      recordAction(state, events, {
        kind: "trade",
        actorSeatNo: bot.seatNo,
        labelVi: `${bot.displayName} (Bot) sẵn sàng chấp nhận kèo giao dịch!`,
      });
    } else {
      offer.responses[bot.seatNo] = "declined";
    }
  }
}

function scoreVertexForSetup(
  state: CatanState,
  vertexId: number,
  ownedResources: Set<CatanResource>
): number {
  const v = state.vertices[vertexId];
  let score = 0;
  const seen = new Set<CatanResource>();
  for (const hid of v.hexIds) {
    const h = state.hexes[hid];
    if (h.terrain === "desert") continue;
    const pips = numberPips(h.numberToken);
    score += pips * 2.5;
    if (!seen.has(h.terrain)) {
      seen.add(h.terrain);
      score += ownedResources.has(h.terrain) ? 1.5 : 4.2;
    }
    if (h.terrain === "wheat" || h.terrain === "ore") score += 0.8;
  }
  if (v.harbor === "generic") score += 2.2;
  else if (v.harbor) score += 1.6;
  return score;
}

function chooseBotCommand(state: CatanState, seatNo: number): CatanCommand | null {
  const me = getPlayer(state, seatNo);

  if (state.step === "DiscardPhase") {
    if (!state.pendingDiscardSeatNos.includes(seatNo)) return null;
    const total = bundleTotal(me.resources);
    let toDrop = Math.floor(total / 2);
    const drop = emptyBundle();
    // Drop largest stacks first
    while (toDrop > 0) {
      let bestR: CatanResource = "wood";
      let bestAmt = -1;
      for (const r of CATAN_RESOURCES) {
        const left = me.resources[r] - drop[r];
        if (left > bestAmt) {
          bestAmt = left;
          bestR = r;
        }
      }
      if (bestAmt <= 0) break;
      drop[bestR] += 1;
      toDrop -= 1;
    }
    return { type: "DISCARD_RESOURCES", resources: drop };
  }

  if (state.activeSeatNo !== seatNo) return null;

  if (state.step === "SetupSettlement") {
    const valid = getValidSetupSettlementVertices(state);
    if (valid.length === 0) return null;
    const ownedRes = new Set<CatanResource>();
    for (const v of state.vertices) {
      if (v.building?.owner === seatNo) {
        for (const hid of v.hexIds) {
          const t = state.hexes[hid].terrain;
          if (t !== "desert") ownedRes.add(t);
        }
      }
    }
    valid.sort(
      (a, b) =>
        scoreVertexForSetup(state, b, ownedRes) -
        scoreVertexForSetup(state, a, ownedRes)
    );
    return { type: "PLACE_SETUP_SETTLEMENT", vertexId: valid[0] };
  }

  if (state.step === "SetupRoad") {
    const valid = getValidSetupRoadEdges(state);
    if (valid.length === 0) return null;
    // Point road toward highest-pip adjacent vertex
    valid.sort((ea, eb) => {
      const otherA =
        state.edges[ea].v1 === state.lastSetupVertexId
          ? state.edges[ea].v2
          : state.edges[ea].v1;
      const otherB =
        state.edges[eb].v1 === state.lastSetupVertexId
          ? state.edges[eb].v2
          : state.edges[eb].v1;
      return (
        scoreVertexForSetup(state, otherB, new Set()) -
        scoreVertexForSetup(state, otherA, new Set())
      );
    });
    return { type: "PLACE_SETUP_ROAD", edgeId: valid[0] };
  }

  if (state.step === "RollPhase") {
    // Play Knight before rolling if Robber is currently blocking one of our hexes
    const blocked = state.hexes[state.robberHexId]?.vertexIds.some(
      (vid) => state.vertices[vid].building?.owner === seatNo
    );
    const hasPlayableKnight =
      !state.playedDevThisTurn &&
      me.devCards.some(
        (c) => c.kind === "knight" && c.boughtTurn < state.turnNumber
      );
    if (blocked && hasPlayableKnight) {
      return { type: "PLAY_KNIGHT" };
    }
    return { type: "ROLL_DICE" };
  }

  if (state.step === "RobberMovePhase") {
    const validHexes = getValidRobberHexIds(state, seatNo);
    validHexes.sort((ha, hb) => {
      const scoreHex = (hid: number) => {
        const h = state.hexes[hid];
        let s = 0;
        for (const vid of h.vertexIds) {
          const b = state.vertices[vid].building;
          if (!b || typeof b.owner !== "number") continue;
          if (b.owner === seatNo) s -= 25;
          else s += (getPublicVp(state, b.owner) + 2) * (b.kind === "city" ? 2 : 1);
        }
        return s * Math.max(1, numberPips(h.numberToken));
      };
      return scoreHex(hb) - scoreHex(ha);
    });
    return { type: "MOVE_ROBBER", hexId: validHexes[0] };
  }

  if (state.step === "RobberStealPhase") {
    const cands = [...state.robberStealCandidates].sort(
      (a, b) => getPublicVp(state, b) - getPublicVp(state, a)
    );
    return { type: "STEAL_FROM_PLAYER", targetSeatNo: cands[0] };
  }

  if (state.step === "RoadBuildingStep") {
    const valid = getValidRoadEdges(state, seatNo);
    if (valid.length === 0) return { type: "END_TURN" };
    return { type: "PLACE_FREE_ROAD", edgeId: valid[0] };
  }

  if (state.step === "NeutralBuildStep" && state.pendingNeutralBuild) {
    const { kind, owner } = state.pendingNeutralBuild;
    if (kind === "road") {
      const valid = getValidRoadEdges(state, owner);
      if (valid.length > 0) return { type: "PLACE_NEUTRAL_ROAD", edgeId: valid[0] };
      return { type: "SKIP_NEUTRAL_BUILD" };
    } else {
      const valid = getValidSettlementVertices(state, owner, false);
      if (valid.length > 0) {
        return { type: "PLACE_NEUTRAL_SETTLEMENT", vertexId: valid[0] };
      }
      return { type: "SKIP_NEUTRAL_BUILD" };
    }
  }

  if (state.step === "MainPhase") {
    // 1. Upgrade City
    if (me.citiesRemaining > 0 && canAfford(me.resources, CATAN_BUILD_COSTS.city)) {
      const citySpots = getValidCityVertices(state, seatNo);
      if (citySpots.length > 0) {
        citySpots.sort(
          (a, b) =>
            scoreVertexForSetup(state, b, new Set()) -
            scoreVertexForSetup(state, a, new Set())
        );
        return { type: "BUILD_CITY", vertexId: citySpots[0] };
      }
    }

    // 2. Build Settlement
    if (
      me.settlementsRemaining > 0 &&
      canAfford(me.resources, CATAN_BUILD_COSTS.settlement)
    ) {
      const settleSpots = getValidSettlementVertices(state, seatNo, true);
      if (settleSpots.length > 0) {
        settleSpots.sort(
          (a, b) =>
            scoreVertexForSetup(state, b, new Set()) -
            scoreVertexForSetup(state, a, new Set())
        );
        return { type: "BUILD_SETTLEMENT", vertexId: settleSpots[0] };
      }
    }

    // 3. Play strong dev cards (Road Building / Year of Plenty / Monopoly / Knight)
    if (!state.playedDevThisTurn) {
      const playable = me.devCards.filter((c) => c.boughtTurn < state.turnNumber);
      const rb = playable.find((c) => c.kind === "road_building");
      if (rb && me.roadsRemaining > 0 && getValidRoadEdges(state, seatNo).length > 0) {
        return { type: "PLAY_ROAD_BUILDING" };
      }
      const yop = playable.find((c) => c.kind === "year_of_plenty");
      if (yop) {
        // Pick two scarcest resources
        const sorted = [...CATAN_RESOURCES].sort(
          (a, b) => me.resources[a] - me.resources[b]
        );
        return { type: "PLAY_YEAR_OF_PLENTY", r1: sorted[0], r2: sorted[1] };
      }
      const mono = playable.find((c) => c.kind === "monopoly");
      if (mono) {
        // Pick resource opponents hold the most of
        let bestR: CatanResource = "wheat";
        let bestSum = -1;
        for (const r of CATAN_RESOURCES) {
          const sum = state.players
            .filter((p) => p.seatNo !== seatNo)
            .reduce((acc, p) => acc + p.resources[r], 0);
          if (sum > bestSum) {
            bestSum = sum;
            bestR = r;
          }
        }
        if (bestSum >= 2) return { type: "PLAY_MONOPOLY", resource: bestR };
      }
      const kn = playable.find((c) => c.kind === "knight");
      if (kn) return { type: "PLAY_KNIGHT" };
    }

    // 4. Build Road to expand toward open settlement spots or Longest Road
    if (me.roadsRemaining > 0 && canAfford(me.resources, CATAN_BUILD_COSTS.road)) {
      const openSettle = getValidSettlementVertices(state, seatNo, true);
      const roadEdges = getValidRoadEdges(state, seatNo);
      if (
        roadEdges.length > 0 &&
        (openSettle.length === 0 || me.longestRoadLength >= 4 || bundleTotal(me.resources) >= 6)
      ) {
        return { type: "BUILD_ROAD", edgeId: roadEdges[0] };
      }
    }

    // 5. Buy Development Card
    if (
      state.devDeck.length > 0 &&
      canAfford(me.resources, CATAN_BUILD_COSTS.dev_card)
    ) {
      return { type: "BUY_DEV_CARD" };
    }

    // 6. Smart Maritime/Bank trade when sitting on surplus cards
    const ratios = getPlayerTradeRatios(state, seatNo);
    for (const r of CATAN_RESOURCES) {
      if (me.resources[r] >= ratios[r] + (bundleTotal(me.resources) >= 7 ? 0 : 1)) {
        // Trade for our most needed resource (wheat/ore for city, wood/brick for road)
        const target = [...CATAN_RESOURCES]
          .filter((x) => x !== r)
          .sort((a, b) => me.resources[a] - me.resources[b])[0];
        if (target) {
          return { type: "BANK_TRADE", give: r, receive: target };
        }
      }
    }

    return { type: "END_TURN" };
  }

  return null;
}

export const catanCartridge: GameCartridge<
  CatanConfig,
  CatanState,
  CatanCommand,
  CatanPlayerView
> = {
  cartridgeId: "catan",
  title: "Catan",
  subtitle: "Khai Hoang Đảo Catan • 2–4 Người & Giao Dịch Tài Nguyên",
  description:
    "Xây đường, lập làng, nâng cấp thành phố và thương lượng tài nguyên trên đảo 19 ô lục giác chuẩn luật gốc (kèm 9 cảng biển, 25 thẻ Phát triển, Đường Dài Nhất, Quân Đội Lớn Nhất và biến thể 2 người chính thức).",
  minSeats: 2,
  maxSeats: 4,
  available: true,

  defaultConfig(): CatanConfig {
    return {
      targetVp: 10,
      mapMode: "random",
      friendlyRobber: false,
      turnSeconds: 0,
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 2 || seatCount > 4) {
      return { valid: false, error: "Catan hỗ trợ từ 2 đến 4 người chơi." };
    }
    const vp = config?.targetVp ?? 10;
    if (vp !== 8 && vp !== 10 && vp !== 12) {
      return { valid: false, error: "Điểm thắng chỉ có thể là 8, 10 hoặc 12." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng = Math.random }) {
    const resolvedConfig: Required<CatanConfig> = {
      targetVp: config?.targetVp ?? 10,
      mapMode: config?.mapMode ?? "random",
      friendlyRobber: config?.friendlyRobber ?? false,
      turnSeconds: config?.turnSeconds ?? 0,
    };

    const sortedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo);
    const players: CatanPlayerState[] = sortedSeats.map((s, idx) => ({
      seatNo: s.seatNo,
      actorId: s.actorId,
      displayName: s.displayName,
      isBot: s.actorId.startsWith("bot:"),
      colorHex: CATAN_PLAYER_COLORS[idx % CATAN_PLAYER_COLORS.length].hex,
      colorNameVi: CATAN_PLAYER_COLORS[idx % CATAN_PLAYER_COLORS.length].nameVi,
      resources: emptyBundle(),
      devCards: [],
      knightsPlayed: 0,
      roadsRemaining: 15,
      settlementsRemaining: 5,
      citiesRemaining: 4,
      longestRoadLength: 0,
    }));

    const board = generateCatanBoard(resolvedConfig.mapMode, rng);
    const isTwoPlayerVariant = players.length === 2;

    // In official 2P Catan variant, place 1 starter Neutral Settlement + Road for each of the 2 Neutral factions on opposite outer edges
    if (isTwoPlayerVariant) {
      const coastalVerts = board.vertices
        .filter((v) => v.hexIds.length === 1)
        .sort((a, b) => a.x - b.x);
      const placeNeutralStarter = (
        owner: "neutral_a" | "neutral_b",
        candidateVerts: typeof coastalVerts
      ) => {
        for (const v of candidateVerts) {
          if (
            v.building === null &&
            v.neighborVertexIds.every((nid) => board.vertices[nid].building === null)
          ) {
            v.building = { owner, kind: "settlement" };
            const eId = v.edgeIds.find((id) => board.edges[id].roadOwner === null);
            if (eId !== undefined) board.edges[eId].roadOwner = owner;
            break;
          }
        }
      };
      placeNeutralStarter("neutral_a", coastalVerts);
      placeNeutralStarter("neutral_b", [...coastalVerts].reverse());
    }

    const forward = players.map((p) => p.seatNo);
    const setupOrder = [...forward, ...[...forward].reverse()];

    const state: CatanState = {
      config: resolvedConfig,
      isTwoPlayerVariant,
      step: "SetupSettlement",
      turnNumber: 1,
      activeSeatNo: setupOrder[0],
      setupOrder,
      setupCursor: 0,
      lastSetupVertexId: null,
      players,
      hexes: board.hexes,
      vertices: board.vertices,
      edges: board.edges,
      harbors: board.harbors,
      robberHexId: board.robberHexId,
      devDeck: createDevDeck(rng),
      lastRoll: null,
      playedDevThisTurn: false,
      pendingDiscardSeatNos: [],
      robberStealCandidates: [],
      roadBuildingRemaining: 0,
      pendingNeutralBuild: null,
      nextNeutralToggle: 0,
      longestRoadSeatNo: null,
      largestArmySeatNo: null,
      activeTrade: null,
      actionSeq: 0,
      lastAction: null,
      winnerSeatNo: null,
      winReasonVi: "",
    };

    const events: MatchEventRecord[] = [];
    recordAction(
      state,
      events,
      {
        kind: "setup",
        actorSeatNo: setupOrder[0],
        labelVi: `Khởi tạo Đảo Catan (${
          resolvedConfig.mapMode === "beginner" ? "Bản đồ Tân thủ" : "Bản đồ Ngẫu nhiên"
        }${isTwoPlayerVariant ? " • Biến thể 2P Trung lập" : ""}). ${
          players[0].displayName
        } đặt Làng khởi đầu #1!`,
      },
      "catan_start"
    );

    return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    const state = cloneState(prevState);
    const events: MatchEventRecord[] = [];

    if (state.step === "MatchOver") {
      throw new Error("Trận đấu đã kết thúc.");
    }

    const actor = getPlayer(state, actorSeatNo);

    // ================= DISCARD PHASE (SIMULTANEOUS > 7 CARDS) =================
    if (command.type === "DISCARD_RESOURCES") {
      if (state.step !== "DiscardPhase") {
        throw new Error("Hiện không phải bước bỏ bài khi tung số 7.");
      }
      if (!state.pendingDiscardSeatNos.includes(actorSeatNo)) {
        throw new Error("Bạn không cần bỏ bài ở lượt này.");
      }
      const required = Math.floor(bundleTotal(actor.resources) / 2);
      const dropTotal = bundleTotal(command.resources);
      if (dropTotal !== required) {
        throw new Error(`Bạn cần chọn bỏ đúng ${required} lá tài nguyên.`);
      }
      if (!canAfford(actor.resources, command.resources)) {
        throw new Error("Bạn không có đủ tài nguyên đã chọn để bỏ.");
      }
      subtractBundle(actor.resources, command.resources);
      state.pendingDiscardSeatNos = state.pendingDiscardSeatNos.filter(
        (s) => s !== actorSeatNo
      );
      recordAction(state, events, {
        kind: "discard",
        actorSeatNo,
        labelVi: `${actor.displayName} đã bỏ ${dropTotal} lá tài nguyên.`,
      });
      if (state.pendingDiscardSeatNos.length === 0) {
        const activeP = getPlayer(state, state.activeSeatNo);
        enterRobberMove(
          state,
          events,
          activeP,
          `Tất cả đã bỏ bài xong! ${activeP.displayName} hãy chọn ô lục giác để dời Tên Cướp.`
        );
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    // ================= DOMESTIC TRADE OPPONENT RESPONSES (ALLOWED OUT-OF-TURN) =================
    if (command.type === "RESPOND_TRADE") {
      const offer = state.activeTrade;
      if (!offer || state.step !== "MainPhase") {
        throw new Error("Hiện không có đề nghị giao dịch nào đang mở.");
      }
      if (offer.fromSeatNo === actorSeatNo) {
        throw new Error("Bạn là người đưa ra đề nghị này.");
      }
      if (offer.toSeatNo !== null && offer.toSeatNo !== actorSeatNo) {
        throw new Error("Đề nghị giao dịch này không gửi cho bạn.");
      }
      if (command.accept && !canAfford(actor.resources, offer.want)) {
        throw new Error("Bạn không đủ tài nguyên để chấp nhận kèo này.");
      }
      if (offer.isCounterOffer && actorSeatNo === state.activeSeatNo) {
        const counterSender = getPlayer(state, offer.fromSeatNo);
        if (!command.accept) {
          state.activeTrade = null;
          recordAction(state, events, {
            kind: "trade",
            actorSeatNo,
            labelVi: `${actor.displayName} từ chối mức trả giá lại của ${counterSender.displayName}.`,
          });
          return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
        }
        if (
          !canAfford(counterSender.resources, offer.give) ||
          !canAfford(actor.resources, offer.want)
        ) {
          throw new Error("Một trong hai bên không còn đủ tài nguyên.");
        }
        subtractBundle(counterSender.resources, offer.give);
        addBundle(actor.resources, offer.give);
        subtractBundle(actor.resources, offer.want);
        addBundle(counterSender.resources, offer.want);
        state.activeTrade = null;
        recordAction(state, events, {
          kind: "trade",
          actorSeatNo,
          labelVi: `${actor.displayName} chốt giao dịch trả giá với ${counterSender.displayName}!`,
        });
        return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
      }

      offer.responses[actorSeatNo] = command.accept ? "accepted" : "declined";
      recordAction(state, events, {
        kind: "trade",
        actorSeatNo,
        labelVi: `${actor.displayName} ${
          command.accept ? "CHẤP NHẬN" : "từ chối"
        } đề nghị giao dịch.`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "COUNTER_TRADE") {
      const offer = state.activeTrade;
      if (!offer || state.step !== "MainPhase") {
        throw new Error("Không có giao dịch nào để trả giá lại.");
      }
      if (actorSeatNo === state.activeSeatNo) {
        throw new Error("Hãy dùng đề nghị giao dịch mới trên lượt của bạn.");
      }
      if (
        bundleTotal(command.give) <= 0 ||
        bundleTotal(command.want) <= 0 ||
        !canAfford(actor.resources, command.give)
      ) {
        throw new Error("Mức trả giá lại không hợp lệ hoặc bạn không đủ tài nguyên.");
      }
      state.activeTrade = {
        id: `ctr-${state.actionSeq + 1}`,
        fromSeatNo: actorSeatNo,
        toSeatNo: state.activeSeatNo,
        give: { ...command.give },
        want: { ...command.want },
        responses: { [state.activeSeatNo]: "pending" },
        isCounterOffer: true,
      };
      recordAction(state, events, {
        kind: "trade",
        actorSeatNo,
        labelVi: `${actor.displayName} trả giá lại: đưa [${formatBundleVi(
          command.give
        )}] lấy [${formatBundleVi(command.want)}].`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    // All remaining commands belong strictly to activeSeatNo
    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa tới lượt của bạn.");
    }

    // ================= SETUP PHASE =================
    if (command.type === "PLACE_SETUP_SETTLEMENT") {
      if (state.step !== "SetupSettlement") {
        throw new Error("Không phải bước đặt Làng khởi đầu.");
      }
      const valid = getValidSetupSettlementVertices(state);
      if (!valid.includes(command.vertexId)) {
        throw new Error("Vị trí này vi phạm luật khoảng cách hoặc đã có nhà.");
      }
      const v = state.vertices[command.vertexId];
      v.building = { owner: actorSeatNo, kind: "settlement" };
      actor.settlementsRemaining -= 1;
      state.lastSetupVertexId = command.vertexId;
      state.step = "SetupRoad";

      // 2nd settlement (second half of snake draft) immediately yields starting resources!
      const yields: CatanYieldEvent[] = [];
      if (state.setupCursor >= state.players.length) {
        for (const hid of v.hexIds) {
          const hex = state.hexes[hid];
          if (hex.terrain !== "desert") {
            actor.resources[hex.terrain] += 1;
            yields.push({
              hexId: hid,
              resource: hex.terrain,
              seatNo: actorSeatNo,
              amount: 1,
            });
          }
        }
      }

      recordAction(state, events, {
        kind: "setup",
        actorSeatNo,
        vertexId: command.vertexId,
        yields: yields.length > 0 ? yields : undefined,
        labelVi: `${actor.displayName} đặt Làng khởi đầu${
          yields.length > 0
            ? ` và nhận ${yields.length} tài nguyên khởi điểm`
            : ""
        }. Hãy đặt 1 đoạn Đường nối liền.`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "PLACE_SETUP_ROAD") {
      if (state.step !== "SetupRoad") {
        throw new Error("Không phải bước đặt Đường khởi đầu.");
      }
      const valid = getValidSetupRoadEdges(state);
      if (!valid.includes(command.edgeId)) {
        throw new Error("Đường khởi đầu phải nối trực tiếp vào Làng vừa đặt.");
      }
      state.edges[command.edgeId].roadOwner = actorSeatNo;
      actor.roadsRemaining -= 1;
      state.setupCursor += 1;
      state.lastSetupVertexId = null;

      if (state.setupCursor >= state.setupOrder.length) {
        state.step = "RollPhase";
        state.activeSeatNo = state.players[0].seatNo;
        recomputeAwards(state);
        recordAction(state, events, {
          kind: "setup",
          actorSeatNo,
          edgeId: command.edgeId,
          labelVi: `Hoàn tất giai đoạn Khởi đầu! Lượt 1 bắt đầu — ${state.players[0].displayName} hãy tung 2 xúc xắc.`,
        });
      } else {
        state.step = "SetupSettlement";
        state.activeSeatNo = state.setupOrder[state.setupCursor];
        const nextP = getPlayer(state, state.activeSeatNo);
        recordAction(state, events, {
          kind: "setup",
          actorSeatNo,
          edgeId: command.edgeId,
          labelVi: `${actor.displayName} đặt Đường khởi đầu. Tới lượt ${nextP.displayName} đặt Làng.`,
        });
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    // ================= ROLL DICE =================
    if (command.type === "ROLL_DICE") {
      if (state.step !== "RollPhase") {
        throw new Error("Bạn đã tung xúc xắc ở lượt này rồi.");
      }
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const sum = d1 + d2;
      state.lastRoll = [d1, d2];

      if (sum === 7) {
        const mustDiscard = state.players
          .filter((p) => bundleTotal(p.resources) > 7)
          .map((p) => p.seatNo);
        if (mustDiscard.length > 0) {
          state.step = "DiscardPhase";
          state.pendingDiscardSeatNos = mustDiscard;
          recordAction(state, events, {
            kind: "roll",
            actorSeatNo,
            dice: [d1, d2],
            labelVi: `${actor.displayName} tung ra 7 (${d1}+${d2})! Người chơi có >7 lá phải bỏ đi một nửa tài nguyên.`,
          });
        } else {
          state.step = "RobberMovePhase";
          recordAction(state, events, {
            kind: "roll",
            actorSeatNo,
            dice: [d1, d2],
            labelVi: `${actor.displayName} tung ra 7 (${d1}+${d2})! Hãy chọn ô lục giác để dời Tên Cướp.`,
          });
        }
        return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
      }

      // Distribute resources for matching hexes (skipping Robber hex)
      const yields: CatanYieldEvent[] = [];
      for (const hex of state.hexes) {
        if (hex.numberToken !== sum || hex.id === state.robberHexId) continue;
        if (hex.terrain === "desert") continue;
        for (const vid of hex.vertexIds) {
          const b = state.vertices[vid].building;
          if (!b || typeof b.owner !== "number") continue;
          const amount = b.kind === "city" ? 2 : 1;
          const targetP = getPlayer(state, b.owner);
          targetP.resources[hex.terrain] += amount;
          yields.push({
            hexId: hex.id,
            resource: hex.terrain,
            seatNo: b.owner,
            amount,
          });
        }
      }

      state.step = "MainPhase";
      recordAction(state, events, {
        kind: "roll",
        actorSeatNo,
        dice: [d1, d2],
        yields,
        labelVi: `${actor.displayName} tung được ${sum} (${d1}+${d2})${
          yields.length > 0
            ? ` — thu hoạch ${yields.reduce((a, y) => a + y.amount, 0)} tài nguyên!`
            : " — không có ô nào thu hoạch."
        }`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    // ================= ROBBER MOVE & STEAL =================
    if (command.type === "MOVE_ROBBER") {
      if (state.step !== "RobberMovePhase") {
        throw new Error("Hiện không phải bước di chuyển Tên Cướp.");
      }
      const validHexes = getValidRobberHexIds(state, actorSeatNo);
      if (!validHexes.includes(command.hexId)) {
        throw new Error(
          state.config.friendlyRobber
            ? "Ô này không hợp lệ (hoặc bị chặn bởi luật Tên Cướp Thân Thiện)."
            : "Phải dời Tên Cướp sang một ô lục giác khác."
        );
      }
      state.robberHexId = command.hexId;
      const hex = state.hexes[command.hexId];

      // Find unique opponents adjacent to this hex who have >= 1 resource
      const victimSet = new Set<number>();
      for (const vid of hex.vertexIds) {
        const b = state.vertices[vid].building;
        if (b && typeof b.owner === "number" && b.owner !== actorSeatNo) {
          const opp = getPlayer(state, b.owner);
          if (bundleTotal(opp.resources) > 0) {
            victimSet.add(b.owner);
          }
        }
      }
      const victims = [...victimSet];
      const nextStepAfterRobber =
        state.lastRoll === null ? "RollPhase" : "MainPhase";

      if (victims.length === 0) {
        state.step = nextStepAfterRobber;
        recordAction(state, events, {
          kind: "robber",
          actorSeatNo,
          hexId: command.hexId,
          labelVi: `${actor.displayName} dời Tên Cướp tới ${CATAN_TERRAIN_LABELS_VI[hex.terrain]} (không có đối thủ có bài để rút).`,
        });
      } else if (victims.length === 1) {
        const victim = getPlayer(state, victims[0]);
        stealRandomResource(victim, actor);
        state.step = nextStepAfterRobber;
        recordAction(state, events, {
          kind: "steal",
          actorSeatNo,
          hexId: command.hexId,
          labelVi: `${actor.displayName} dời Tên Cướp tới ${CATAN_TERRAIN_LABELS_VI[hex.terrain]} và rút ngẫu nhiên 1 tài nguyên của ${victim.displayName}!`,
        });
      } else {
        state.step = "RobberStealPhase";
        state.robberStealCandidates = victims;
        recordAction(state, events, {
          kind: "robber",
          actorSeatNo,
          hexId: command.hexId,
          labelVi: `${actor.displayName} dời Tên Cướp tới ${CATAN_TERRAIN_LABELS_VI[hex.terrain]}. Chọn 1 đối thủ để rút 1 lá tài nguyên.`,
        });
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "STEAL_FROM_PLAYER") {
      if (state.step !== "RobberStealPhase") {
        throw new Error("Không phải bước chọn đối thủ rút tài nguyên.");
      }
      if (!state.robberStealCandidates.includes(command.targetSeatNo)) {
        throw new Error("Đối thủ này không nằm kề Tên Cướp hoặc không còn bài.");
      }
      const victim = getPlayer(state, command.targetSeatNo);
      stealRandomResource(victim, actor);
      state.robberStealCandidates = [];
      state.step = state.lastRoll === null ? "RollPhase" : "MainPhase";
      recordAction(state, events, {
        kind: "steal",
        actorSeatNo,
        hexId: state.robberHexId,
        labelVi: `${actor.displayName} rút ngẫu nhiên 1 tài nguyên từ ${victim.displayName}!`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    // ================= PLAY KNIGHT (ALLOWED IN ROLLPHASE OR MAINPHASE) =================
    if (command.type === "PLAY_KNIGHT") {
      if (state.step !== "RollPhase" && state.step !== "MainPhase") {
        throw new Error("Chỉ được dùng Hiệp Sĩ trước khi tung xúc xắc hoặc trong pha chính.");
      }
      if (state.playedDevThisTurn) {
        throw new Error("Mỗi lượt chỉ được dùng tối đa 1 thẻ Phát triển.");
      }
      const cardIdx = actor.devCards.findIndex(
        (c) => c.kind === "knight" && c.boughtTurn < state.turnNumber
      );
      if (cardIdx < 0) {
        throw new Error("Bạn không có thẻ Hiệp Sĩ hợp lệ (thẻ vừa mua phải chờ lượt sau).");
      }
      actor.devCards.splice(cardIdx, 1);
      actor.knightsPlayed += 1;
      state.playedDevThisTurn = true;
      recomputeAwards(state);
      if (checkVictory(state, events)) {
        return { state, events, phaseDeadlineMs: null };
      }
      enterRobberMove(
        state,
        events,
        actor,
        `${actor.displayName} kích hoạt thẻ Hiệp Sĩ (tổng ${actor.knightsPlayed})! Hãy dời Tên Cướp.`
      );
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    // ================= ROAD BUILDING FREE ROADS =================
    if (command.type === "PLACE_FREE_ROAD") {
      if (state.step !== "RoadBuildingStep") {
        throw new Error("Không phải bước đặt đường miễn phí.");
      }
      const valid = getValidRoadEdges(state, actorSeatNo);
      if (!valid.includes(command.edgeId)) {
        throw new Error("Không thể đặt đường tại cạnh này.");
      }
      state.edges[command.edgeId].roadOwner = actorSeatNo;
      actor.roadsRemaining -= 1;
      state.roadBuildingRemaining -= 1;
      recomputeAwards(state);
      recordAction(state, events, {
        kind: "build_road",
        actorSeatNo,
        edgeId: command.edgeId,
        labelVi: `${actor.displayName} đặt đường miễn phí từ thẻ Xây Đường.`,
      });
      if (checkVictory(state, events)) {
        return { state, events, phaseDeadlineMs: null };
      }
      if (
        state.roadBuildingRemaining <= 0 ||
        actor.roadsRemaining <= 0 ||
        getValidRoadEdges(state, actorSeatNo).length === 0
      ) {
        state.roadBuildingRemaining = 0;
        state.step = "MainPhase";
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    // ================= 2P NEUTRAL PLACEMENT STEP =================
    if (
      command.type === "PLACE_NEUTRAL_ROAD" ||
      command.type === "PLACE_NEUTRAL_SETTLEMENT" ||
      command.type === "SKIP_NEUTRAL_BUILD"
    ) {
      if (state.step !== "NeutralBuildStep" || !state.pendingNeutralBuild) {
        throw new Error("Không phải bước đặt công trình Trung lập.");
      }
      const { kind, owner } = state.pendingNeutralBuild;
      if (command.type === "SKIP_NEUTRAL_BUILD") {
        state.pendingNeutralBuild = null;
        state.step = "MainPhase";
        return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
      }
      if (command.type === "PLACE_NEUTRAL_ROAD") {
        if (kind !== "road") throw new Error("Cần đặt Làng Trung lập, không phải Đường.");
        const valid = getValidRoadEdges(state, owner);
        if (!valid.includes(command.edgeId)) {
          throw new Error("Đường Trung lập phải nối liền với công trình cùng phe Trung lập.");
        }
        state.edges[command.edgeId].roadOwner = owner;
        state.pendingNeutralBuild = null;
        state.step = "MainPhase";
        recordAction(state, events, {
          kind: "neutral",
          actorSeatNo,
          edgeId: command.edgeId,
          labelVi: `${actor.displayName} đặt 1 Đường Trung lập (luật 2 người).`,
        });
        return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
      }
      if (command.type === "PLACE_NEUTRAL_SETTLEMENT") {
        if (kind !== "settlement") throw new Error("Cần đặt Đường Trung lập, không phải Làng.");
        const valid = getValidSettlementVertices(state, owner, false);
        if (!valid.includes(command.vertexId)) {
          throw new Error("Vị trí đặt Làng Trung lập vi phạm luật khoảng cách.");
        }
        state.vertices[command.vertexId].building = {
          owner,
          kind: "settlement",
        };
        recomputeAwards(state);
        state.pendingNeutralBuild = null;
        state.step = "MainPhase";
        recordAction(state, events, {
          kind: "neutral",
          actorSeatNo,
          vertexId: command.vertexId,
          labelVi: `${actor.displayName} đặt 1 Làng Trung lập (luật 2 người).`,
        });
        return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
      }
    }

    // ================= MAIN PHASE ACTIONS =================
    if (state.step !== "MainPhase") {
      throw new Error("Hành động này chỉ thực hiện được trong pha chính.");
    }

    if (command.type === "BUILD_ROAD") {
      if (actor.roadsRemaining <= 0) throw new Error("Bạn đã hết quân Đường (tối đa 15).");
      if (!canAfford(actor.resources, CATAN_BUILD_COSTS.road)) {
        throw new Error("Cần 1 Gỗ + 1 Gạch để xây Đường.");
      }
      const valid = getValidRoadEdges(state, actorSeatNo);
      if (!valid.includes(command.edgeId)) {
        throw new Error("Đường phải nối liền với Đường/Làng/Thành phố của bạn.");
      }
      subtractBundle(actor.resources, CATAN_BUILD_COSTS.road);
      state.edges[command.edgeId].roadOwner = actorSeatNo;
      actor.roadsRemaining -= 1;
      state.activeTrade = null;
      recomputeAwards(state);
      recordAction(state, events, {
        kind: "build_road",
        actorSeatNo,
        edgeId: command.edgeId,
        labelVi: `${actor.displayName} xây 1 đoạn Đường.`,
      });
      if (checkVictory(state, events)) {
        return { state, events, phaseDeadlineMs: null };
      }
      if (state.isTwoPlayerVariant) {
        const neutralOwner =
          state.nextNeutralToggle === 0 ? "neutral_a" : "neutral_b";
        state.nextNeutralToggle = state.nextNeutralToggle === 0 ? 1 : 0;
        if (getValidRoadEdges(state, neutralOwner).length > 0) {
          state.pendingNeutralBuild = { kind: "road", owner: neutralOwner };
          state.step = "NeutralBuildStep";
        }
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "BUILD_SETTLEMENT") {
      if (actor.settlementsRemaining <= 0) {
        throw new Error("Bạn đã hết quân Làng (tối đa 5).");
      }
      if (!canAfford(actor.resources, CATAN_BUILD_COSTS.settlement)) {
        throw new Error("Cần 1 Gỗ + 1 Gạch + 1 Cừu + 1 Lúa để xây Làng.");
      }
      const valid = getValidSettlementVertices(state, actorSeatNo, true);
      if (!valid.includes(command.vertexId)) {
        throw new Error("Vị trí xây Làng phải nối đường của bạn và cách nhà khác ít nhất 2 cạnh.");
      }
      subtractBundle(actor.resources, CATAN_BUILD_COSTS.settlement);
      state.vertices[command.vertexId].building = {
        owner: actorSeatNo,
        kind: "settlement",
      };
      actor.settlementsRemaining -= 1;
      state.activeTrade = null;
      recomputeAwards(state);
      recordAction(state, events, {
        kind: "build_settlement",
        actorSeatNo,
        vertexId: command.vertexId,
        labelVi: `${actor.displayName} xây dựng 1 Ngôi Làng mới (+1 điểm)!`,
      });
      if (checkVictory(state, events)) {
        return { state, events, phaseDeadlineMs: null };
      }
      if (state.isTwoPlayerVariant) {
        const neutralOwner =
          state.nextNeutralToggle === 0 ? "neutral_a" : "neutral_b";
        state.nextNeutralToggle = state.nextNeutralToggle === 0 ? 1 : 0;
        if (getValidSettlementVertices(state, neutralOwner, false).length > 0) {
          state.pendingNeutralBuild = { kind: "settlement", owner: neutralOwner };
          state.step = "NeutralBuildStep";
        }
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "BUILD_CITY") {
      if (actor.citiesRemaining <= 0) {
        throw new Error("Bạn đã hết quân Thành phố (tối đa 4).");
      }
      if (!canAfford(actor.resources, CATAN_BUILD_COSTS.city)) {
        throw new Error("Cần 2 Lúa + 3 Quặng để nâng cấp Thành phố.");
      }
      const valid = getValidCityVertices(state, actorSeatNo);
      if (!valid.includes(command.vertexId)) {
        throw new Error("Chỉ được nâng cấp từ Ngôi Làng hiện có của bạn.");
      }
      subtractBundle(actor.resources, CATAN_BUILD_COSTS.city);
      state.vertices[command.vertexId].building = {
        owner: actorSeatNo,
        kind: "city",
      };
      actor.citiesRemaining -= 1;
      actor.settlementsRemaining += 1;
      state.activeTrade = null;
      recordAction(state, events, {
        kind: "build_city",
        actorSeatNo,
        vertexId: command.vertexId,
        labelVi: `${actor.displayName} nâng cấp Thành Phố (+1 điểm & thu x2 tài nguyên)!`,
      });
      if (checkVictory(state, events)) {
        return { state, events, phaseDeadlineMs: null };
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "BUY_DEV_CARD") {
      if (state.devDeck.length === 0) {
        throw new Error("Chồng Thẻ Phát Triển đã hết.");
      }
      if (!canAfford(actor.resources, CATAN_BUILD_COSTS.dev_card)) {
        throw new Error("Cần 1 Cừu + 1 Lúa + 1 Quặng để mua Thẻ Phát Triển.");
      }
      subtractBundle(actor.resources, CATAN_BUILD_COSTS.dev_card);
      const kind = state.devDeck.shift()!;
      actor.devCards.push({
        id: `dev-${state.turnNumber}-${state.actionSeq + 1}`,
        kind,
        boughtTurn: state.turnNumber,
      });
      state.activeTrade = null;
      recordAction(state, events, {
        kind: "buy_dev",
        actorSeatNo,
        labelVi: `${actor.displayName} mua 1 Thẻ Phát Triển bí mật (còn ${state.devDeck.length} thẻ).`,
      });
      // Victory Point cards win immediately even on the turn bought!
      if (checkVictory(state, events)) {
        return { state, events, phaseDeadlineMs: null };
      }
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "PLAY_ROAD_BUILDING") {
      if (state.playedDevThisTurn) {
        throw new Error("Mỗi lượt chỉ được dùng tối đa 1 Thẻ Phát Triển.");
      }
      const idx = actor.devCards.findIndex(
        (c) => c.kind === "road_building" && c.boughtTurn < state.turnNumber
      );
      if (idx < 0) throw new Error("Không có thẻ Xây Đường hợp lệ để dùng lượt này.");
      if (actor.roadsRemaining <= 0 || getValidRoadEdges(state, actorSeatNo).length === 0) {
        throw new Error("Không còn vị trí hoặc quân Đường để đặt.");
      }
      actor.devCards.splice(idx, 1);
      state.playedDevThisTurn = true;
      state.roadBuildingRemaining = Math.min(2, actor.roadsRemaining);
      state.step = "RoadBuildingStep";
      state.activeTrade = null;
      recordAction(state, events, {
        kind: "play_dev",
        actorSeatNo,
        labelVi: `${actor.displayName} kích hoạt thẻ Xây Đường — đặt tối đa ${state.roadBuildingRemaining} đoạn đường miễn phí!`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "PLAY_YEAR_OF_PLENTY") {
      if (state.playedDevThisTurn) {
        throw new Error("Mỗi lượt chỉ được dùng tối đa 1 Thẻ Phát Triển.");
      }
      const idx = actor.devCards.findIndex(
        (c) => c.kind === "year_of_plenty" && c.boughtTurn < state.turnNumber
      );
      if (idx < 0) throw new Error("Không có thẻ Năm Được Mùa hợp lệ.");
      actor.devCards.splice(idx, 1);
      state.playedDevThisTurn = true;
      actor.resources[command.r1] += 1;
      actor.resources[command.r2] += 1;
      state.activeTrade = null;
      recordAction(state, events, {
        kind: "play_dev",
        actorSeatNo,
        labelVi: `${actor.displayName} kích hoạt Năm Được Mùa và nhận 1 ${CATAN_RESOURCE_LABELS_VI[command.r1]} + 1 ${CATAN_RESOURCE_LABELS_VI[command.r2]}!`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "PLAY_MONOPOLY") {
      if (state.playedDevThisTurn) {
        throw new Error("Mỗi lượt chỉ được dùng tối đa 1 Thẻ Phát Triển.");
      }
      const idx = actor.devCards.findIndex(
        (c) => c.kind === "monopoly" && c.boughtTurn < state.turnNumber
      );
      if (idx < 0) throw new Error("Không có thẻ Độc Quyền hợp lệ.");
      actor.devCards.splice(idx, 1);
      state.playedDevThisTurn = true;
      let totalTaken = 0;
      for (const opp of state.players) {
        if (opp.seatNo === actorSeatNo) continue;
        const amt = opp.resources[command.resource];
        if (amt > 0) {
          opp.resources[command.resource] = 0;
          actor.resources[command.resource] += amt;
          totalTaken += amt;
        }
      }
      state.activeTrade = null;
      recordAction(state, events, {
        kind: "play_dev",
        actorSeatNo,
        labelVi: `${actor.displayName} kích hoạt Độc Quyền [${CATAN_RESOURCE_LABELS_VI[command.resource]}] và thu toàn bộ ${totalTaken} lá từ đối thủ!`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "BANK_TRADE") {
      if (command.give === command.receive) {
        throw new Error("Tài nguyên đổi và nhận phải khác nhau.");
      }
      const ratios = getPlayerTradeRatios(state, actorSeatNo);
      const ratio = ratios[command.give];
      if (actor.resources[command.give] < ratio) {
        throw new Error(
          `Cần ${ratio} ${CATAN_RESOURCE_LABELS_VI[command.give]} để đổi Ngân hàng/Cảng.`
        );
      }
      actor.resources[command.give] -= ratio;
      actor.resources[command.receive] += 1;
      state.activeTrade = null;
      recordAction(state, events, {
        kind: "trade",
        actorSeatNo,
        labelVi: `${actor.displayName} đổi ${ratio} ${CATAN_RESOURCE_LABELS_VI[command.give]} lấy 1 ${CATAN_RESOURCE_LABELS_VI[command.receive]} (${ratio === 4 ? "Ngân hàng" : `Cảng ${ratio}:1`}).`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "PROPOSE_TRADE") {
      if (bundleTotal(command.give) <= 0 || bundleTotal(command.want) <= 0) {
        throw new Error("Phải chọn ít nhất 1 tài nguyên đưa ra và 1 tài nguyên muốn nhận.");
      }
      if (!canAfford(actor.resources, command.give)) {
        throw new Error("Bạn không có đủ tài nguyên muốn đưa ra.");
      }
      for (const r of CATAN_RESOURCES) {
        if (command.give[r] > 0 && command.want[r] > 0) {
          throw new Error("Không được đặt cùng một loại tài nguyên ở cả hai vế giao dịch.");
        }
      }
      const responses: Record<number, "pending" | "accepted" | "declined"> = {};
      for (const p of state.players) {
        if (p.seatNo === actorSeatNo) continue;
        if (command.toSeatNo != null && p.seatNo !== command.toSeatNo) continue;
        responses[p.seatNo] = "pending";
      }
      state.activeTrade = {
        id: `tr-${state.actionSeq + 1}`,
        fromSeatNo: actorSeatNo,
        toSeatNo: command.toSeatNo ?? null,
        give: { ...command.give },
        want: { ...command.want },
        responses,
      };
      recordAction(state, events, {
        kind: "trade",
        actorSeatNo,
        labelVi: `${actor.displayName} đề nghị đổi [${formatBundleVi(
          command.give
        )}] lấy [${formatBundleVi(command.want)}].`,
      });
      evaluateBotTradeOffers(state, events);
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "CONFIRM_TRADE") {
      const offer = state.activeTrade;
      if (!offer) throw new Error("Không có giao dịch nào đang mở.");

      if (offer.isCounterOffer) {
        const counterSender = getPlayer(state, offer.fromSeatNo);
        if (
          !canAfford(counterSender.resources, offer.give) ||
          !canAfford(actor.resources, offer.want)
        ) {
          throw new Error("Một trong hai bên không còn đủ tài nguyên.");
        }
        subtractBundle(counterSender.resources, offer.give);
        addBundle(actor.resources, offer.give);
        subtractBundle(actor.resources, offer.want);
        addBundle(counterSender.resources, offer.want);
        state.activeTrade = null;
        recordAction(state, events, {
          kind: "trade",
          actorSeatNo,
          labelVi: `${actor.displayName} chốt giao dịch trả giá với ${counterSender.displayName}!`,
        });
        return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
      }

      if (offer.responses[command.partnerSeatNo] !== "accepted") {
        throw new Error("Người chơi này chưa chấp nhận đề nghị giao dịch.");
      }
      const partner = getPlayer(state, command.partnerSeatNo);
      if (
        !canAfford(actor.resources, offer.give) ||
        !canAfford(partner.resources, offer.want)
      ) {
        throw new Error("Một trong hai bên không còn đủ tài nguyên.");
      }
      subtractBundle(actor.resources, offer.give);
      addBundle(partner.resources, offer.give);
      subtractBundle(partner.resources, offer.want);
      addBundle(actor.resources, offer.want);
      state.activeTrade = null;
      recordAction(state, events, {
        kind: "trade",
        actorSeatNo,
        labelVi: `${actor.displayName} giao dịch thành công với ${partner.displayName}: [${formatBundleVi(
          offer.give
        )}] ↔ [${formatBundleVi(offer.want)}].`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "CANCEL_TRADE") {
      state.activeTrade = null;
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    if (command.type === "END_TURN") {
      state.activeTrade = null;
      state.playedDevThisTurn = false;
      state.lastRoll = null;
      const curIdx = state.players.findIndex((p) => p.seatNo === actorSeatNo);
      const nextP = state.players[(curIdx + 1) % state.players.length];
      state.activeSeatNo = nextP.seatNo;
      if (curIdx === state.players.length - 1) {
        state.turnNumber += 1;
      }
      state.step = "RollPhase";
      recordAction(state, events, {
        kind: "end_turn",
        actorSeatNo: nextP.seatNo,
        labelVi: `Chuyển lượt sang ${nextP.displayName} (Lượt ${state.turnNumber}) — hãy tung 2 xúc xắc.`,
      });
      return { state, events, phaseDeadlineMs: computeDeadline(state, nowMs) };
    }

    throw new Error("Lệnh không hợp lệ.");
  },

  onPhaseTimeout({ state: prevState, nowMs }) {
    const state = cloneState(prevState);
    if (state.step === "MatchOver") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    // Auto-act current pending seat(s) cleanly on timeout using Bot logic so turns never stall!
    const targets =
      state.step === "DiscardPhase"
        ? [...state.pendingDiscardSeatNos]
        : [state.activeSeatNo];
    let current: CartridgeTransitionResult<CatanState> = {
      state,
      events: [],
      phaseDeadlineMs: computeDeadline(state, nowMs),
    };
    for (const s of targets) {
      const cmd = chooseBotCommand(current.state, s);
      if (cmd) {
        const next = catanCartridge.reduce({
          state: current.state,
          command: cmd,
          actorSeatNo: s,
          nowMs,
        });
        current = {
          state: next.state,
          events: [...current.events, ...next.events],
          phaseDeadlineMs: next.phaseDeadlineMs,
        };
      }
    }
    return current;
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let working: CartridgeTransitionResult<CatanState> = {
      state: current.state,
      events: [...current.events],
      phaseDeadlineMs: current.phaseDeadlineMs,
    };

    for (let guard = 0; guard < 32; guard++) {
      if (working.state.step === "MatchOver") break;
      let acted = false;
      for (const botSeat of botSeatNos) {
        const cmd = chooseBotCommand(working.state, botSeat);
        if (!cmd) continue;
        const next = catanCartridge.reduce({
          state: working.state,
          command: cmd,
          actorSeatNo: botSeat,
          nowMs,
        });
        working = {
          state: next.state,
          events: [...working.events, ...next.events],
          phaseDeadlineMs: next.phaseDeadlineMs,
        };
        acted = true;
        break;
      }
      if (!acted) break;
    }

    return working;
  },

  projectView({ state, viewerSeatNo }): CatanPlayerView {
    const isOver = state.step === "MatchOver";
    const players: CatanPlayerPublicView[] = state.players.map((p) => {
      const canSeePrivate = isOver || p.seatNo === viewerSeatNo;
      const publicVp = getPublicVp(state, p.seatNo);
      return {
        seatNo: p.seatNo,
        actorId: p.actorId,
        displayName: p.displayName,
        isBot: p.isBot,
        colorHex: p.colorHex,
        colorNameVi: p.colorNameVi,
        resourceCount: bundleTotal(p.resources),
        devCardCount: p.devCards.length,
        knightsPlayed: p.knightsPlayed,
        roadsRemaining: p.roadsRemaining,
        settlementsRemaining: p.settlementsRemaining,
        citiesRemaining: p.citiesRemaining,
        longestRoadLength: p.longestRoadLength,
        publicVp,
        hasLongestRoad: state.longestRoadSeatNo === p.seatNo,
        hasLargestArmy: state.largestArmySeatNo === p.seatNo,
        ...(canSeePrivate
          ? {
              myResources: { ...p.resources },
              myDevCards: p.devCards.map((c) => ({ ...c })),
              myTotalVp: getTotalVp(state, p),
              myTradeRatios: getPlayerTradeRatios(state, p.seatNo),
            }
          : {}),
      };
    });

    return {
      config: state.config,
      isTwoPlayerVariant: state.isTwoPlayerVariant,
      step: state.step,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      players,
      hexes: state.hexes,
      vertices: state.vertices,
      edges: state.edges,
      harbors: state.harbors,
      robberHexId: state.robberHexId,
      devDeckCount: state.devDeck.length,
      lastRoll: state.lastRoll,
      playedDevThisTurn: state.playedDevThisTurn,
      pendingDiscardSeatNos: state.pendingDiscardSeatNos,
      robberStealCandidates: state.robberStealCandidates,
      roadBuildingRemaining: state.roadBuildingRemaining,
      pendingNeutralBuild: state.pendingNeutralBuild,
      longestRoadSeatNo: state.longestRoadSeatNo,
      largestArmySeatNo: state.largestArmySeatNo,
      activeTrade: state.activeTrade,
      actionSeq: state.actionSeq,
      lastAction: state.lastAction,
      winnerSeatNo: state.winnerSeatNo,
      winReasonVi: state.winReasonVi,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "public",
        label: "Kênh Chung",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state) {
    return state.step === "MatchOver";
  },

  getWinningFaction(state) {
    if (state.step !== "MatchOver" || state.winnerSeatNo === null) return null;
    const p = getPlayer(state, state.winnerSeatNo);
    return `${p.displayName} (${p.colorNameVi})`;
  },
};
