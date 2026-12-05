import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
} from "@/cartridges/types";
import {
  CD_CHARACTER_BY_RANK,
  CD_CHARACTERS,
  CD_COLOR_LABELS_VI,
  CD_DISTRICTS,
  getCdDistrict,
} from "./data";
import type {
  CdCharacterRank,
  CdCommand,
  CdConfig,
  CdCoord,
  CdDistrictColor,
  CdDistrictDef,
  CdFaction,
  CdGridCell,
  CdLastAction,
  CdPendingAction,
  CdPlayerPublicView,
  CdPlayerState,
  CdPlayerView,
  CdScoreBreakdown,
  CdState,
} from "./types";

export * from "./types";
export * from "./data";

const ALL_RANKS: CdCharacterRank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const GRID_SIZE = 4;
const MARKET_SIZE = 4;
const TOTAL_GOLD_POOL = 25;

function shuffle<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function cloneState(state: CdState): CdState {
  return structuredClone(state);
}

function getPlayer(state: CdState, seatNo: number): CdPlayerState {
  const p = state.players.find((pl) => pl.seatNo === seatNo);
  if (!p) throw new Error(`Không tìm thấy ghế #${seatNo}.`);
  return p;
}

function getOpponent(state: CdState, seatNo: number): CdPlayerState {
  return state.players[0].seatNo === seatNo
    ? state.players[1]
    : state.players[0];
}

function getPlayerByFaction(state: CdState, faction: CdFaction): CdPlayerState {
  return state.players[0].faction === faction
    ? state.players[0]
    : state.players[1];
}

function recordAction(
  state: CdState,
  events: MatchEventRecord[],
  action: CdLastAction,
  eventType = "cd_action"
): void {
  state.actionSeq += 1;
  state.lastAction = action;
  events.push({
    eventType,
    message: action.labelVi,
    visibleToSeatNos: "all",
  });
}

export function isDistrictLocked(
  state: Pick<CdState, "kingsGuardPos">,
  row: number,
  col: number
): boolean {
  if (!state.kingsGuardPos) return false;
  return (
    Math.abs(row - state.kingsGuardPos.row) +
      Math.abs(col - state.kingsGuardPos.col) <=
    1
  );
}

export function isImmuneToCharacter(
  districtId: string,
  rank: 2 | 7 | 8
): boolean {
  return districtId === "ivory_tower" && (rank === 2 || rank === 7 || rank === 8);
}

export function getDistrictValue(cell: CdGridCell): number {
  const def = getCdDistrict(cell.districtId);
  return (def?.cost ?? 0) + cell.gold;
}

export function countCouncilSeats(
  councilSeats: readonly (CdFaction | null)[],
  faction: CdFaction
): number {
  let c = 0;
  for (const s of councilSeats) {
    if (s === faction) c++;
  }
  return c;
}

export function gainCouncilSeats(
  state: CdState,
  faction: CdFaction,
  amount: number
): number {
  let gained = 0;
  const opp: CdFaction = faction === "white" ? "black" : "white";
  for (let i = 0; i < amount; i++) {
    // 1. Claim neutral seat first if present
    const neutralIdx = state.councilSeats.indexOf(null);
    if (neutralIdx >= 0) {
      state.councilSeats[neutralIdx] = faction;
      gained++;
      continue;
    }
    // 2. Otherwise flip the opponent seat nearest to faction's territory
    if (faction === "white") {
      let flipIdx = -1;
      for (let idx = state.councilSeats.length - 1; idx >= 0; idx--) {
        if (state.councilSeats[idx] === opp) {
          flipIdx = idx;
          break;
        }
      }
      if (flipIdx >= 0) {
        state.councilSeats[flipIdx] = faction;
        gained++;
      }
    } else {
      const flipIdx = state.councilSeats.indexOf(opp);
      if (flipIdx >= 0) {
        state.councilSeats[flipIdx] = faction;
        gained++;
      }
    }
  }
  return gained;
}

function loseCouncilSeats(
  state: CdState,
  faction: CdFaction,
  amount: number
): void {
  const opp: CdFaction = faction === "white" ? "black" : "white";
  gainCouncilSeats(state, opp, amount);
}

function takeGoldFromSupply(state: CdState, desired: number): number {
  const taken = Math.max(0, Math.min(desired, state.goldSupply));
  state.goldSupply -= taken;
  return taken;
}

function returnGoldToSupply(state: CdState, amount: number): void {
  state.goldSupply += Math.max(0, amount);
}

export function hasDistrictControlled(
  state: Pick<CdState, "grid">,
  faction: CdFaction,
  districtId: string
): boolean {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (cell && cell.owner === faction && cell.districtId === districtId) {
        return true;
      }
    }
  }
  return false;
}

export function countColorForCharacter(
  state: Pick<CdState, "grid">,
  faction: CdFaction,
  color: Exclude<CdDistrictColor, "unique">
): number {
  let count = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.owner !== faction) continue;
      const def = getCdDistrict(cell.districtId);
      if (!def) continue;
      if (def.color === color || def.id === "school_of_magic") {
        count++;
      }
    }
  }
  return count;
}

function countDistinctColorsForQueen(
  state: Pick<CdState, "grid">,
  faction: CdFaction
): number {
  const baseColors = new Set<CdDistrictColor>();
  let uniqueCount = 0;
  let hasSchoolOfMagic = false;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.owner !== faction) continue;
      const def = getCdDistrict(cell.districtId);
      if (!def) continue;
      if (def.color === "unique") {
        uniqueCount++;
        if (def.id === "school_of_magic") hasSchoolOfMagic = true;
      } else {
        baseColors.add(def.color);
      }
    }
  }

  let total = baseColors.size + (uniqueCount > 0 ? 1 : 0);
  // School of Magic can flex into a missing base color if player has another unique district
  if (hasSchoolOfMagic && uniqueCount >= 2 && baseColors.size < 4) {
    total += 1;
  }
  return Math.min(5, total);
}

export function getValidBuildCoords(state: Pick<CdState, "grid">): CdCoord[] {
  const coords: CdCoord[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (state.grid[r][c] !== null) continue;
      const adj =
        (r > 0 && state.grid[r - 1][c] !== null) ||
        (r < GRID_SIZE - 1 && state.grid[r + 1][c] !== null) ||
        (c > 0 && state.grid[r][c - 1] !== null) ||
        (c < GRID_SIZE - 1 && state.grid[r][c + 1] !== null);
      if (adj) coords.push({ row: r, col: c });
    }
  }
  return coords;
}

export function getEffectiveBuildCost(
  state: Pick<CdState, "grid">,
  faction: CdFaction,
  district: CdDistrictDef,
  row: number,
  col: number,
  discount: number
): number {
  // Statue: free to build if orthogonally adjacent to a 4-cost district you control
  if (district.id === "statue") {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
      const adj = state.grid[nr][nc];
      if (!adj || adj.owner !== faction) continue;
      const adjDef = getCdDistrict(adj.districtId);
      if (adjDef && adjDef.cost === 4) {
        return 0;
      }
    }
  }
  return Math.max(0, district.cost - Math.max(0, discount));
}

export function countMatchingAdjacentColors(
  state: Pick<CdState, "grid">,
  color: CdDistrictColor,
  row: number,
  col: number
): number {
  let matches = 0;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of dirs) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
    const adj = state.grid[nr][nc];
    if (!adj) continue;
    const adjDef = getCdDistrict(adj.districtId);
    if (adjDef && adjDef.color === color) {
      matches++;
    }
  }
  return matches;
}

export function countFilledCells(state: Pick<CdState, "grid">): number {
  let filled = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (state.grid[r][c] !== null) filled++;
    }
  }
  return filled;
}

export function computeLiveScore(
  state: Pick<CdState, "grid" | "councilSeats">,
  player: Pick<CdPlayerState, "seatNo" | "faction" | "displayName" | "gold">
): CdScoreBreakdown {
  let districtCostPoints = 0;
  let goldOnDistrictsPoints = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.owner !== player.faction) continue;
      const def = getCdDistrict(cell.districtId);
      districtCostPoints += def?.cost ?? 0;
      goldOnDistrictsPoints += cell.gold;
    }
  }
  const councilSeatCount = countCouncilSeats(state.councilSeats, player.faction);
  const councilPoints = Math.floor(councilSeatCount / 2);
  const totalPoints =
    districtCostPoints + goldOnDistrictsPoints + councilPoints;

  return {
    seatNo: player.seatNo,
    faction: player.faction,
    displayName: player.displayName,
    districtCostPoints,
    goldOnDistrictsPoints,
    councilSeatCount,
    councilPoints,
    goldPileTiebreaker: player.gold,
    totalPoints,
  };
}

function finalizeMatch(state: CdState, events: MatchEventRecord[]): void {
  state.step = "MatchOver";
  state.pendingAction = null;
  state.currentRank = null;
  state.expansionQueue = [];

  const s0 = computeLiveScore(state, state.players[0]);
  const s1 = computeLiveScore(state, state.players[1]);
  state.finalScores = [s0, s1];

  let winners: CdScoreBreakdown[];
  if (s0.totalPoints !== s1.totalPoints) {
    winners = s0.totalPoints > s1.totalPoints ? [s0] : [s1];
  } else if (s0.goldPileTiebreaker !== s1.goldPileTiebreaker) {
    winners = s0.goldPileTiebreaker > s1.goldPileTiebreaker ? [s0] : [s1];
  } else if (s0.councilSeatCount !== s1.councilSeatCount) {
    winners = s0.councilSeatCount > s1.councilSeatCount ? [s0] : [s1];
  } else {
    winners = [s0, s1];
  }

  state.winnerSeatNos = winners.map((w) => w.seatNo);
  if (winners.length === 1) {
    const w = winners[0];
    const l = w.seatNo === s0.seatNo ? s1 : s0;
    const fLabel = w.faction === "white" ? "Hoa Hồng Trắng" : "Hoa Hồng Đen";
    state.winReasonVi = `${w.displayName} (${fLabel}) chiến thắng với ${w.totalPoints} điểm (đối thủ ${l.totalPoints} điểm)!`;
  } else {
    state.winReasonVi = `Hai phe hòa hoàn hảo với cùng ${s0.totalPoints} điểm!`;
  }

  recordAction(
    state,
    events,
    { kind: "win", actorSeatNo: winners[0]?.seatNo, labelVi: state.winReasonVi },
    "cd_match_over"
  );
}

function refillMarket(state: CdState): void {
  while (state.market.length < MARKET_SIZE && state.districtDeck.length > 0) {
    const next = state.districtDeck.shift();
    if (next) state.market.push(next);
  }
}

function startNewRoundDraft(
  state: CdState,
  events: MatchEventRecord[],
  rng: () => number = Math.random
): void {
  state.roundNumber += 1;
  state.step = "DraftKeepTwo";
  state.currentRank = null;
  state.pendingAction = null;
  state.expansionQueue = [];

  const deck = shuffle(ALL_RANKS, rng);
  state.setAsideCharacter = deck[0];
  const hand0 = deck.slice(1, 5).sort((a, b) => a - b);
  const hand1 = deck.slice(5, 9).sort((a, b) => a - b);

  state.players[0].draftHand = hand0;
  state.players[0].draftSelection = [];
  state.players[0].activeCharacters = [];
  state.players[0].revealedCharacters = [];
  state.players[0].assassinatedCharacters = [];
  state.players[0].discardedCharacter = null;
  state.players[0].draftSubmitted = false;

  state.players[1].draftHand = hand1;
  state.players[1].draftSelection = [];
  state.players[1].activeCharacters = [];
  state.players[1].revealedCharacters = [];
  state.players[1].assassinatedCharacters = [];
  state.players[1].discardedCharacter = null;
  state.players[1].draftSubmitted = false;

  recordAction(
    state,
    events,
    {
      kind: "draft",
      labelVi: `Vòng ${state.roundNumber}: Bắt đầu Tuyển chọn Nhân vật — chọn 2 lá để giữ và chuyền 2 lá cho đối thủ.`,
    },
    "cd_round_start"
  );
}

function canBuildAnyDistrict(
  state: CdState,
  player: CdPlayerState,
  discount: number
): boolean {
  const coords = getValidBuildCoords(state);
  if (coords.length === 0 || state.market.length === 0) return false;
  for (const did of state.market) {
    const def = getCdDistrict(did);
    if (!def) continue;
    for (const coord of coords) {
      const eff = getEffectiveBuildCost(
        state,
        player.faction,
        def,
        coord.row,
        coord.col,
        discount
      );
      if (eff <= player.gold) return true;
    }
  }
  return false;
}

function getStealableDistrictCoords(
  state: CdState,
  victimFaction: CdFaction,
  rank?: 2 | 7 | 8
): CdCoord[] {
  const res: CdCoord[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.owner !== victimFaction || cell.gold <= 0) continue;
      if (isDistrictLocked(state, r, c)) continue;
      if (rank && isImmuneToCharacter(cell.districtId, rank)) continue;
      res.push({ row: r, col: c });
    }
  }
  return res;
}

function getAllUnlockedGoldCoords(state: CdState): CdCoord[] {
  const res: CdCoord[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.gold <= 0) continue;
      if (isDistrictLocked(state, r, c)) continue;
      res.push({ row: r, col: c });
    }
  }
  return res;
}

export function getCommercialTargetsForMerchant(
  state: Pick<CdState, "grid">,
  faction: CdFaction,
  chosenKeys: readonly string[]
): CdCoord[] {
  const res: CdCoord[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.owner !== faction) continue;
      const def = getCdDistrict(cell.districtId);
      if (!def) continue;
      if (def.color !== "commercial" && def.id !== "school_of_magic") continue;
      if (chosenKeys.includes(`${r},${c}`)) continue;
      res.push({ row: r, col: c });
    }
  }
  return res;
}

export function getDiplomatTargets(
  state: Pick<CdState, "grid" | "kingsGuardPos" | "councilSeats">,
  actorFaction: CdFaction
): CdCoord[] {
  const seats = countCouncilSeats(state.councilSeats, actorFaction);
  const res: CdCoord[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.owner === actorFaction) continue;
      if (isDistrictLocked(state, r, c)) continue;
      if (isImmuneToCharacter(cell.districtId, 7)) continue;
      if (getDistrictValue(cell) <= seats) {
        res.push({ row: r, col: c });
      }
    }
  }
  return res;
}

export function getWarlordTargets(
  state: Pick<CdState, "grid" | "kingsGuardPos">,
  actor: Pick<CdPlayerState, "faction" | "gold">,
  discount: number
): Array<{ row: number; col: number; finalCost: number }> {
  const res: Array<{ row: number; col: number; finalCost: number }> = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = state.grid[r][c];
      if (!cell || cell.owner === actor.faction) continue;
      if (isDistrictLocked(state, r, c)) continue;
      if (isImmuneToCharacter(cell.districtId, 8)) continue;
      const finalCost = Math.max(0, getDistrictValue(cell) - discount);
      if (finalCost <= actor.gold) {
        res.push({ row: r, col: c, finalCost });
      }
    }
  }
  return res;
}

function resumeAfterPostBuild(
  state: CdState,
  events: MatchEventRecord[],
  resumeAction: CdPendingAction | null,
  resumePhase: "resolve" | "expansion"
): void {
  if (countFilledCells(state) >= GRID_SIZE * GRID_SIZE) {
    finalizeMatch(state, events);
    return;
  }
  if (resumeAction) {
    // Check if resumed architect_build still has valid builds; otherwise advance cleanly
    if (resumeAction.kind === "architect_build") {
      const actor = getPlayer(state, resumeAction.actorSeatNo);
      const disc = resumeAction.discountUsed ? 0 : 1;
      if (resumeAction.buildsLeft <= 0 || !canBuildAnyDistrict(state, actor, disc)) {
        state.pendingAction = null;
        advanceResolvePhase(state, events);
        return;
      }
    }
    state.step = resumePhase === "expansion" ? "ExpansionAction" : "ResolveAction";
    state.pendingAction = resumeAction;
    return;
  }
  state.pendingAction = null;
  if (resumePhase === "expansion") {
    advanceExpansionPhase(state, events);
  } else {
    advanceResolvePhase(state, events);
  }
}

function executeBuildDistrict(
  state: CdState,
  events: MatchEventRecord[],
  actor: CdPlayerState,
  marketIndex: number,
  row: number,
  col: number,
  discount: number,
  resumeAction: CdPendingAction | null,
  resumePhase: "resolve" | "expansion"
): void {
  if (marketIndex < 0 || marketIndex >= state.market.length) {
    throw new Error("Ô công trình trên chợ không hợp lệ.");
  }
  if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) {
    throw new Error("Tọa độ thành phố không hợp lệ.");
  }
  if (state.grid[row][col] !== null) {
    throw new Error("Ô này đã có công trình.");
  }
  const validCoords = getValidBuildCoords(state);
  if (!validCoords.some((c) => c.row === row && c.col === col)) {
    throw new Error("Công trình mới phải đặt kề cạnh với công trình đã xây.");
  }

  const districtId = state.market[marketIndex];
  const def = getCdDistrict(districtId);
  if (!def) throw new Error("Không tìm thấy dữ liệu công trình.");

  const effCost = getEffectiveBuildCost(
    state,
    actor.faction,
    def,
    row,
    col,
    discount
  );
  if (actor.gold < effCost) {
    throw new Error(`Không đủ vàng (cần ${effCost} vàng).`);
  }

  // Pay gold & place tile
  actor.gold -= effCost;
  returnGoldToSupply(state, effCost);
  state.market.splice(marketIndex, 1);

  const matchCount = countMatchingAdjacentColors(state, def.color, row, col);
  const perMatch = hasDistrictControlled(state, actor.faction, "library") ? 2 : 1;
  const bonusGold = takeGoldFromSupply(state, matchCount * perMatch);

  state.grid[row][col] = {
    districtId: def.id,
    owner: actor.faction,
    gold: bonusGold,
  };

  refillMarket(state);

  const bonusText = bonusGold > 0 ? ` (+${bonusGold} vàng thưởng kề màu)` : "";
  recordAction(
    state,
    events,
    {
      kind: "build",
      actorSeatNo: actor.seatNo,
      coord: { row, col },
      labelVi: `${actor.displayName} xây ${def.nameVi} (trả ${effCost} vàng)${bonusText}.`,
    },
    "cd_build"
  );

  // Immediate game end when 16th district completes the 4x4 city!
  if (countFilledCells(state) >= GRID_SIZE * GRID_SIZE) {
    finalizeMatch(state, events);
    return;
  }

  // Unique purple district on-build triggers
  if (def.id === "capitol") {
    const gained = gainCouncilSeats(state, actor.faction, 2);
    recordAction(state, events, {
      kind: "council",
      actorSeatNo: actor.seatNo,
      labelVi: `Điện Nghị Viện kích hoạt: ${actor.displayName} nhận thêm ${gained} ghế Hội đồng.`,
    });
  } else if (def.id === "imperial_treasury") {
    const added = takeGoldFromSupply(state, 2);
    if (state.grid[row][col]) state.grid[row][col]!.gold += added;
    recordAction(state, events, {
      kind: "gold",
      actorSeatNo: actor.seatNo,
      coord: { row, col },
      labelVi: `Quốc Khố kích hoạt: đặt thêm ${added} vàng trực tiếp lên Quốc Khố.`,
    });
  } else if (def.id === "public_house") {
    const boosted: string[] = [];
    for (const p of state.players) {
      if (p.gold < 3) {
        const added = takeGoldFromSupply(state, 2);
        p.gold += added;
        if (added > 0) boosted.push(`${p.displayName} (+${added})`);
      }
    }
    if (boosted.length > 0) {
      recordAction(state, events, {
        kind: "gold",
        actorSeatNo: actor.seatNo,
        labelVi: `Quán Trọ kích hoạt: ${boosted.join(", ")} vàng từ kho.`,
      });
    }
  } else if (def.id === "armory") {
    const alreadyHere =
      state.kingsGuardPos?.row === row && state.kingsGuardPos?.col === col;
    if (!alreadyHere) {
      state.step = resumePhase === "expansion" ? "ExpansionAction" : "ResolveAction";
      state.pendingAction = {
        kind: "armory_guard",
        actorSeatNo: actor.seatNo,
        row,
        col,
        resumeAction,
        resumePhase,
      };
      return;
    }
  } else if (def.id === "thieves_den") {
    const targets = getAllUnlockedGoldCoords(state);
    if (targets.length > 0) {
      state.step = resumePhase === "expansion" ? "ExpansionAction" : "ResolveAction";
      state.pendingAction = {
        kind: "thieves_den_pick",
        actorSeatNo: actor.seatNo,
        resumeAction,
        resumePhase,
      };
      return;
    }
  } else if (def.id === "wishing_well") {
    if (
      actor.gold >= 1 &&
      state.market.length > 0 &&
      getValidBuildCoords(state).length > 0
    ) {
      state.step = resumePhase === "expansion" ? "ExpansionAction" : "ResolveAction";
      state.pendingAction = {
        kind: "wishing_well_prompt",
        actorSeatNo: actor.seatNo,
        resumeAction,
        resumePhase,
      };
      return;
    }
  }

  resumeAfterPostBuild(state, events, resumeAction, resumePhase);
}

function advanceExpansionPhase(
  state: CdState,
  events: MatchEventRecord[]
): void {
  if (countFilledCells(state) >= GRID_SIZE * GRID_SIZE) {
    finalizeMatch(state, events);
    return;
  }

  const next = state.expansionQueue.shift();
  if (!next) {
    startNewRoundDraft(state, events);
    return;
  }

  state.step = "ExpansionAction";
  state.currentRank = null;
  const actor = getPlayer(state, next.seatNo);

  if (next.kind === "majority") {
    const gained = takeGoldFromSupply(state, 3);
    actor.gold += gained;
    recordAction(state, events, {
      kind: "gold",
      actorSeatNo: actor.seatNo,
      labelVi: `Pha Mở Rộng (Đa số Hội đồng): ${actor.displayName} nhận +${gained} vàng và được xây 1 công trình.`,
    });
    if (canBuildAnyDistrict(state, actor, 0)) {
      state.pendingAction = {
        kind: "expansion_majority_build",
        actorSeatNo: actor.seatNo,
      };
      return;
    }
    recordAction(state, events, {
      kind: "build",
      actorSeatNo: actor.seatNo,
      labelVi: `${actor.displayName} không đủ vàng xây thêm công trình ở Pha Mở Rộng.`,
    });
    advanceExpansionPhase(state, events);
    return;
  }

  // Minority (or tied council) chooses: Gain 2 gold OR Build 1 district
  state.pendingAction = {
    kind: "expansion_minority_choice",
    actorSeatNo: actor.seatNo,
  };
}

function startExpansionPhase(
  state: CdState,
  events: MatchEventRecord[]
): void {
  const whiteSeats = countCouncilSeats(state.councilSeats, "white");
  const blackSeats = countCouncilSeats(state.councilSeats, "black");
  const whiteP = getPlayerByFaction(state, "white");
  const blackP = getPlayerByFaction(state, "black");

  if (whiteSeats > blackSeats) {
    state.expansionQueue = [
      { kind: "majority", seatNo: whiteP.seatNo },
      { kind: "minority", seatNo: blackP.seatNo },
    ];
  } else if (blackSeats > whiteSeats) {
    state.expansionQueue = [
      { kind: "majority", seatNo: blackP.seatNo },
      { kind: "minority", seatNo: whiteP.seatNo },
    ];
  } else {
    state.expansionQueue = [
      { kind: "minority", seatNo: whiteP.seatNo },
      { kind: "minority", seatNo: blackP.seatNo },
    ];
  }

  advanceExpansionPhase(state, events);
}

function advanceResolvePhase(
  state: CdState,
  events: MatchEventRecord[]
): void {
  if (countFilledCells(state) >= GRID_SIZE * GRID_SIZE) {
    finalizeMatch(state, events);
    return;
  }

  state.step = "ResolveAction";
  let nextRank = ((state.currentRank ?? 0) + 1) as number;

  while (nextRank <= 9) {
    const rank = nextRank as CdCharacterRank;
    const holder = state.players.find((p) =>
      p.activeCharacters.includes(rank)
    );
    if (!holder) {
      nextRank++;
      continue;
    }

    state.currentRank = rank;
    // Move rank from active to revealed
    holder.activeCharacters = holder.activeCharacters.filter((r) => r !== rank);
    holder.revealedCharacters.push(rank);

    const def = CD_CHARACTER_BY_RANK[rank];
    const opp = getOpponent(state, holder.seatNo);

    recordAction(
      state,
      events,
      {
        kind: "reveal",
        actorSeatNo: holder.seatNo,
        rank,
        labelVi: `${holder.displayName} lật nhân vật #${rank} ${def.nameVi}.`,
      },
      "cd_reveal"
    );

    if (rank === 1) {
      state.pendingAction = { kind: "assassin_pick", actorSeatNo: holder.seatNo };
      return;
    }

    if (rank === 2) {
      state.pendingAction = { kind: "thief_pick", actorSeatNo: holder.seatNo };
      return;
    }

    if (rank === 3) {
      // King: Gain 1 + 1 per Noble council seat, then move King's Guard (+ optional 1 gold)
      const nobleCount = countColorForCharacter(state, holder.faction, "noble");
      const seatGain = gainCouncilSeats(state, holder.faction, 1 + nobleCount);
      recordAction(state, events, {
        kind: "council",
        actorSeatNo: holder.seatNo,
        rank,
        labelVi: `Đức Vua: ${holder.displayName} nhận ${seatGain} ghế Hội đồng (1 + ${nobleCount} Quý Tộc). Hãy chọn ô đặt Cận Vệ.`,
      });
      state.pendingAction = {
        kind: "king_guard",
        actorSeatNo: holder.seatNo,
        canPlaceGold: state.goldSupply > 0,
      };
      return;
    }

    if (rank === 4) {
      // Abbot: if fewer gold than opponent, opponent gives 1 gold; then build 1 with Religious discount
      if (holder.gold < opp.gold && opp.gold > 0) {
        opp.gold -= 1;
        holder.gold += 1;
        recordAction(state, events, {
          kind: "gold",
          actorSeatNo: holder.seatNo,
          rank,
          labelVi: `Viện Trưởng: ${opp.displayName} phải nộp 1 vàng cho ${holder.displayName}.`,
        });
      }
      const relDiscount = countColorForCharacter(
        state,
        holder.faction,
        "religious"
      );
      if (canBuildAnyDistrict(state, holder, relDiscount)) {
        state.pendingAction = {
          kind: "abbot_build",
          actorSeatNo: holder.seatNo,
          discount: relDiscount,
        };
        return;
      }
      recordAction(state, events, {
        kind: "build",
        actorSeatNo: holder.seatNo,
        rank,
        labelVi: `Viện Trưởng: ${holder.displayName} không có công trình đủ vàng để xây.`,
      });
      nextRank++;
      continue;
    }

    if (rank === 5) {
      // Merchant: Gain 3 gold, place 1 gold from supply on up to 2 Commercial districts you control
      const gained = takeGoldFromSupply(state, 3);
      holder.gold += gained;
      const commTargets = getCommercialTargetsForMerchant(
        state,
        holder.faction,
        []
      );
      if (commTargets.length === 0 || state.goldSupply === 0) {
        recordAction(state, events, {
          kind: "gold",
          actorSeatNo: holder.seatNo,
          rank,
          labelVi: `Thương Gia: ${holder.displayName} nhận +${gained} vàng từ kho.`,
        });
        nextRank++;
        continue;
      }
      if (commTargets.length <= 2 && state.goldSupply >= commTargets.length) {
        // Deterministic optimal placement: place 1 gold on each controlled Commercial district (<=2)
        for (const t of commTargets) {
          const placed = takeGoldFromSupply(state, 1);
          if (state.grid[t.row][t.col]) {
            state.grid[t.row][t.col]!.gold += placed;
          }
        }
        recordAction(state, events, {
          kind: "gold",
          actorSeatNo: holder.seatNo,
          rank,
          labelVi: `Thương Gia: ${holder.displayName} nhận +${gained} vàng và đặt +1 vàng lên ${commTargets.length} ô Thương Mại.`,
        });
        nextRank++;
        continue;
      }
      recordAction(state, events, {
        kind: "gold",
        actorSeatNo: holder.seatNo,
        rank,
        labelVi: `Thương Gia: ${holder.displayName} nhận +${gained} vàng. Hãy chọn tối đa 2 ô Thương Mại để đặt +1 vàng.`,
      });
      state.pendingAction = {
        kind: "merchant_gold",
        actorSeatNo: holder.seatNo,
        remaining: Math.min(2, state.goldSupply),
        chosenKeys: [],
      };
      return;
    }

    if (rank === 6) {
      // Architect: Build up to 2 districts, reduce cost of one by 1 gold
      if (canBuildAnyDistrict(state, holder, 1)) {
        state.pendingAction = {
          kind: "architect_build",
          actorSeatNo: holder.seatNo,
          buildsLeft: 2,
          discountUsed: false,
        };
        return;
      }
      recordAction(state, events, {
        kind: "build",
        actorSeatNo: holder.seatNo,
        rank,
        labelVi: `Kiến Trúc Sư: ${holder.displayName} không đủ vàng xây công trình nào.`,
      });
      nextRank++;
      continue;
    }

    if (rank === 7) {
      // Diplomat: Gain control of unlocked enemy district by losing council seats = value, OR gain 2 seats
      const targets = getDiplomatTargets(state, holder.faction);
      if (targets.length === 0) {
        const gained = gainCouncilSeats(state, holder.faction, 2);
        recordAction(state, events, {
          kind: "council",
          actorSeatNo: holder.seatNo,
          rank,
          labelVi: `Nhà Ngoại Giao: ${holder.displayName} nhận +${gained} ghế Hội đồng.`,
        });
        nextRank++;
        continue;
      }
      state.pendingAction = {
        kind: "diplomat_choice",
        actorSeatNo: holder.seatNo,
      };
      return;
    }

    if (rank === 8) {
      // Warlord: Gain control of unlocked enemy district paying value - militaryCount, OR move King's Guard
      const milDiscount = countColorForCharacter(
        state,
        holder.faction,
        "military"
      );
      state.pendingAction = {
        kind: "warlord_choice",
        actorSeatNo: holder.seatNo,
        discount: milDiscount,
      };
      return;
    }

    if (rank === 9) {
      // Queen: Gain council seats equal to distinct colors controlled
      const colors = countDistinctColorsForQueen(state, holder.faction);
      const gained = gainCouncilSeats(state, holder.faction, colors);
      recordAction(state, events, {
        kind: "council",
        actorSeatNo: holder.seatNo,
        rank,
        labelVi: `Hoàng Hậu: ${holder.displayName} sở hữu ${colors} màu công trình và nhận +${gained} ghế Hội đồng.`,
      });
      nextRank++;
      continue;
    }
  }

  // All 9 characters resolved -> Phase 3 Expansion!
  state.currentRank = null;
  state.pendingAction = null;
  startExpansionPhase(state, events);
}

function chooseBotCommand(state: CdState, seatNo: number): CdCommand | null {
  const me = getPlayer(state, seatNo);
  const opp = getOpponent(state, seatNo);

  if (state.step === "DraftKeepTwo" && !me.draftSubmitted) {
    // Prefer high-tempo characters based on gold & board state
    const scoreRank = (r: CdCharacterRank): number => {
      if (r === 5) return me.gold <= 3 ? 95 : 70; // Merchant
      if (r === 6) return me.gold >= 3 ? 92 : 45; // Architect
      if (r === 4) return me.gold >= 2 ? 82 : 68; // Abbot
      if (r === 3) return 78; // King
      if (r === 8) return me.gold >= 3 ? 85 : 55; // Warlord
      if (r === 7) return countCouncilSeats(state.councilSeats, me.faction) >= 5 ? 84 : 66; // Diplomat
      if (r === 9) return 72; // Queen
      if (r === 2) return opp.gold >= 3 ? 75 : 42; // Thief
      return 62; // Assassin
    };
    const sorted = [...me.draftHand].sort((a, b) => scoreRank(b) - scoreRank(a));
    return { type: "DRAFT_KEEP_TWO", ranks: [sorted[0], sorted[1]] };
  }

  if (state.step === "DraftDiscardOne" && !me.draftSubmitted) {
    const scoreRank = (r: CdCharacterRank): number => {
      if (r === 5 && me.gold <= 3) return 95;
      if (r === 6 && me.gold >= 3) return 90;
      if (r === 3 || r === 4 || r === 7 || r === 8) return 80;
      if (r === 9) return 74;
      if (r === 1) return 60;
      return 50;
    };
    const sorted = [...me.draftHand].sort((a, b) => scoreRank(a) - scoreRank(b));
    return { type: "DRAFT_DISCARD_ONE", rank: sorted[0] };
  }

  const pa = state.pendingAction;
  if (!pa || pa.actorSeatNo !== seatNo) return null;

  if (pa.kind === "assassin_pick") {
    const candidates = ALL_RANKS.filter(
      (r) =>
        r >= 2 &&
        !me.activeCharacters.includes(r) &&
        !me.revealedCharacters.includes(r) &&
        me.discardedCharacter !== r
    );
    const preferred: CdCharacterRank[] = [6, 5, 8, 3, 7, 4, 9, 2];
    const target = preferred.find((r) => candidates.includes(r)) ?? candidates[0] ?? 6;
    return { type: "ASSASSIN_CALL", targetRank: target };
  }

  if (pa.kind === "thief_pick") {
    const candidates = ALL_RANKS.filter(
      (r) =>
        r >= 3 &&
        !me.activeCharacters.includes(r) &&
        !me.revealedCharacters.includes(r) &&
        me.discardedCharacter !== r
    );
    const preferred: CdCharacterRank[] = [5, 6, 3, 4, 8, 7, 9];
    const target = preferred.find((r) => candidates.includes(r)) ?? candidates[0] ?? 5;
    return { type: "THIEF_CALL", targetRank: target };
  }

  if (pa.kind === "thief_steal") {
    return { type: "THIEF_STEAL_AUTO" };
  }

  if (pa.kind === "king_guard") {
    // Protect our most valuable district & cluster of friendly districts
    let best: CdCoord = { row: 1, col: 1 };
    let bestVal = -999;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = state.grid[r][c];
        if (!cell) continue;
        let val = cell.owner === me.faction ? getDistrictValue(cell) * 3 : -2;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            const adj = state.grid[nr][nc];
            if (adj && adj.owner === me.faction) val += getDistrictValue(adj);
          }
        }
        if (val > bestVal) {
          bestVal = val;
          best = { row: r, col: c };
        }
      }
    }
    const targetOwner = state.grid[best.row][best.col]?.owner;
    return {
      type: "MOVE_GUARD",
      row: best.row,
      col: best.col,
      placeGold: pa.canPlaceGold && targetOwner === me.faction,
    };
  }

  if (pa.kind === "merchant_gold") {
    const targets = getCommercialTargetsForMerchant(state, me.faction, pa.chosenKeys);
    if (targets.length === 0) return { type: "MERCHANT_DONE" };
    // Prefer protected commercial district
    targets.sort(
      (a, b) =>
        (isDistrictLocked(state, b.row, b.col) ? 1 : 0) -
        (isDistrictLocked(state, a.row, a.col) ? 1 : 0)
    );
    return { type: "MERCHANT_PLACE_GOLD", row: targets[0].row, col: targets[0].col };
  }

  if (pa.kind === "diplomat_choice") {
    const targets = getDiplomatTargets(state, me.faction);
    if (targets.length > 0) {
      targets.sort(
        (a, b) =>
          getDistrictValue(state.grid[b.row][b.col]!) -
          getDistrictValue(state.grid[a.row][a.col]!)
      );
      const best = targets[0];
      const val = getDistrictValue(state.grid[best.row][best.col]!);
      if (val >= 2 && countCouncilSeats(state.councilSeats, me.faction) - val >= 2) {
        return { type: "DIPLOMAT_TAKEOVER", row: best.row, col: best.col };
      }
    }
    return { type: "DIPLOMAT_GAIN_SEATS" };
  }

  if (pa.kind === "warlord_choice") {
    const targets = getWarlordTargets(state, me, pa.discount);
    if (targets.length > 0) {
      targets.sort(
        (a, b) =>
          getDistrictValue(state.grid[b.row][b.col]!) -
          a.finalCost -
          (getDistrictValue(state.grid[a.row][a.col]!) - b.finalCost)
      );
      return { type: "WARLORD_TAKEOVER", row: targets[0].row, col: targets[0].col };
    }
    // Fallback: move King's Guard onto our highest-value district
    let best: CdCoord = { row: 1, col: 1 };
    let bestScore = -1;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = state.grid[r][c];
        if (cell && cell.owner === me.faction && getDistrictValue(cell) > bestScore) {
          bestScore = getDistrictValue(cell);
          best = { row: r, col: c };
        }
      }
    }
    return { type: "WARLORD_MOVE_GUARD", row: best.row, col: best.col };
  }

  if (pa.kind === "armory_guard") {
    return { type: "ARMORY_DECISION", moveGuard: true };
  }

  if (pa.kind === "thieves_den_pick") {
    const targets = getAllUnlockedGoldCoords(state);
    if (targets.length === 0) return { type: "THIEVES_DEN_SKIP" };
    targets.sort((a, b) => {
      const ca = state.grid[a.row][a.col]!;
      const cb = state.grid[b.row][b.col]!;
      const sa = ca.gold * (ca.owner === opp.faction ? 3 : 1);
      const sb = cb.gold * (cb.owner === opp.faction ? 3 : 1);
      return sb - sa;
    });
    return { type: "THIEVES_DEN_TAKE", row: targets[0].row, col: targets[0].col };
  }

  if (pa.kind === "wishing_well_prompt") {
    const shouldBuild = me.gold >= 2 && canBuildAnyDistrict(state, { ...me, gold: me.gold - 1 }, 0);
    return { type: "WISHING_WELL_DECISION", payAndBuild: shouldBuild };
  }

  // Build steps (abbot_build, architect_build, wishing_well_build, expansion_majority_build, expansion_minority_choice)
  const discount =
    pa.kind === "abbot_build"
      ? pa.discount
      : pa.kind === "architect_build" && !pa.discountUsed
        ? 1
        : 0;

  const coords = getValidBuildCoords(state);
  let bestBuild: { marketIndex: number; row: number; col: number; score: number } | null =
    null;

  for (let mi = 0; mi < state.market.length; mi++) {
    const def = getCdDistrict(state.market[mi]);
    if (!def) continue;
    for (const coord of coords) {
      const eff = getEffectiveBuildCost(
        state,
        me.faction,
        def,
        coord.row,
        coord.col,
        discount
      );
      if (eff > me.gold) continue;
      const matches = countMatchingAdjacentColors(state, def.color, coord.row, coord.col);
      const bonus = matches * (hasDistrictControlled(state, me.faction, "library") ? 2 : 1);
      const score = def.cost * 3 + bonus * 2.5 + (def.color === "unique" ? 2 : 0) - eff * 0.6;
      if (!bestBuild || score > bestBuild.score) {
        bestBuild = { marketIndex: mi, row: coord.row, col: coord.col, score };
      }
    }
  }

  if (pa.kind === "expansion_minority_choice") {
    if (bestBuild && bestBuild.score >= 5) {
      return {
        type: "BUILD_DISTRICT",
        marketIndex: bestBuild.marketIndex,
        row: bestBuild.row,
        col: bestBuild.col,
      };
    }
    return { type: "EXPANSION_TAKE_GOLD" };
  }

  if (bestBuild) {
    return {
      type: "BUILD_DISTRICT",
      marketIndex: bestBuild.marketIndex,
      row: bestBuild.row,
      col: bestBuild.col,
    };
  }

  return { type: "PASS_BUILD" };
}

export const citadelsDuelCartridge: GameCartridge<
  CdConfig,
  CdState,
  CdCommand,
  CdPlayerView
> = {
  cartridgeId: "citadels-duel",
  title: "Citadels Duel",
  subtitle: "Đối kháng 1v1 • Thành Phố Chung 4×4 & Hội Đồng 9 Ghế",
  description:
    "Phiên bản đối kháng 2 người chính thức của Citadels: Hoa Hồng Trắng đấu Hoa Hồng Đen qua 9 Nhân vật chiến thuật, bàn Hội đồng 9 ghế, Cận vệ Hoàng gia và 26 Công trình đặc sắc.",
  minSeats: 2,
  maxSeats: 2,
  available: true,

  defaultConfig(): CdConfig {
    return { startingGold: 3 };
  },

  validateConfig(config, seatCount) {
    if (seatCount !== 2) {
      return { valid: false, error: "Citadels Duel dành riêng cho 2 người chơi (1v1)." };
    }
    const g = config?.startingGold ?? 3;
    if (g !== 3 && g !== 4) {
      return { valid: false, error: "Vàng khởi đầu chỉ có thể là 3 hoặc 4." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, rng = Math.random }) {
    const startingGold = config?.startingGold ?? 3;
    const sortedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo);
    const p0: CdPlayerState = {
      seatNo: sortedSeats[0].seatNo,
      actorId: sortedSeats[0].actorId,
      displayName: sortedSeats[0].displayName,
      isBot: sortedSeats[0].actorId.startsWith("bot:"),
      faction: "white",
      gold: startingGold,
      draftHand: [],
      draftSelection: [],
      activeCharacters: [],
      revealedCharacters: [],
      assassinatedCharacters: [],
      discardedCharacter: null,
      draftSubmitted: false,
    };
    const p1: CdPlayerState = {
      seatNo: sortedSeats[1].seatNo,
      actorId: sortedSeats[1].actorId,
      displayName: sortedSeats[1].displayName,
      isBot: sortedSeats[1].actorId.startsWith("bot:"),
      faction: "black",
      gold: startingGold,
      draftHand: [],
      draftSelection: [],
      activeCharacters: [],
      revealedCharacters: [],
      assassinatedCharacters: [],
      discardedCharacter: null,
      draftSubmitted: false,
    };

    const grid: (CdGridCell | null)[][] = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => null)
    );
    const starters = shuffle(
      CD_DISTRICTS.filter((d) => d.starter).map((d) => d.id),
      rng
    );
    grid[1][1] = { districtId: starters[0], owner: "white", gold: 0 };
    grid[1][2] = { districtId: starters[1], owner: "black", gold: 0 };
    grid[2][1] = { districtId: starters[2], owner: "black", gold: 0 };
    grid[2][2] = { districtId: starters[3], owner: "white", gold: 0 };

    const buildableDeck = shuffle(
      CD_DISTRICTS.filter((d) => !d.starter).map((d) => d.id),
      rng
    );

    const state: CdState = {
      config: { startingGold },
      step: "DraftKeepTwo",
      roundNumber: 0,
      players: [p0, p1],
      grid,
      councilSeats: [
        "black",
        "black",
        "black",
        "black",
        null,
        "white",
        "white",
        "white",
        "white",
      ],
      kingsGuardPos: null,
      goldSupply: TOTAL_GOLD_POOL - startingGold * 2,
      market: [],
      districtDeck: buildableDeck,
      setAsideCharacter: null,
      currentRank: null,
      pendingAction: null,
      expansionQueue: [],
      actionSeq: 0,
      lastAction: null,
      winnerSeatNos: [],
      winReasonVi: "",
      finalScores: [],
    };

    refillMarket(state);
    const events: MatchEventRecord[] = [];
    startNewRoundDraft(state, events, rng);

    return { state, events, phaseDeadlineMs: null };
  },

  reduce({ state: prevState, command, actorSeatNo }) {
    const state = cloneState(prevState);
    const events: MatchEventRecord[] = [];

    if (state.step === "MatchOver") {
      throw new Error("Trận đấu đã kết thúc.");
    }

    const actor = getPlayer(state, actorSeatNo);
    const opp = getOpponent(state, actorSeatNo);

    // ================= PHASE 1A: DRAFT KEEP TWO =================
    if (command.type === "DRAFT_KEEP_TWO") {
      if (state.step !== "DraftKeepTwo") {
        throw new Error("Không phải bước chọn 2 nhân vật đầu tiên.");
      }
      if (actor.draftSubmitted) {
        throw new Error("Bạn đã xác nhận lựa chọn của mình rồi.");
      }
      const [r1, r2] = command.ranks;
      if (
        r1 === r2 ||
        !actor.draftHand.includes(r1) ||
        !actor.draftHand.includes(r2)
      ) {
        throw new Error("Phải chọn đúng 2 lá nhân vật khác nhau trên tay bạn.");
      }
      actor.draftSelection = [r1, r2].sort((a, b) => a - b);
      actor.draftSubmitted = true;

      if (state.players[0].draftSubmitted && state.players[1].draftSubmitted) {
        // Swap the unkept 2 cards between players
        const p0 = state.players[0];
        const p1 = state.players[1];
        const pass0 = p0.draftHand.filter((r) => !p0.draftSelection.includes(r));
        const pass1 = p1.draftHand.filter((r) => !p1.draftSelection.includes(r));
        p0.draftHand = [...p0.draftSelection, ...pass1].sort((a, b) => a - b);
        p1.draftHand = [...p1.draftSelection, ...pass0].sort((a, b) => a - b);
        p0.draftSelection = [];
        p1.draftSelection = [];
        p0.draftSubmitted = false;
        p1.draftSubmitted = false;
        state.step = "DraftDiscardOne";

        recordAction(state, events, {
          kind: "draft",
          labelVi: `Đã đổi 2 lá nhân vật! Chọn 1 trong 4 lá để úp bỏ, giữ lại 3 lá thi đấu vòng ${state.roundNumber}.`,
        });
      } else {
        recordAction(state, events, {
          kind: "draft",
          actorSeatNo,
          labelVi: `${actor.displayName} đã chọn xong 2 lá giữ lại — đang chờ ${opp.displayName}.`,
        });
      }
      return { state, events, phaseDeadlineMs: null };
    }

    // ================= PHASE 1B: DRAFT DISCARD ONE =================
    if (command.type === "DRAFT_DISCARD_ONE") {
      if (state.step !== "DraftDiscardOne") {
        throw new Error("Không phải bước bỏ 1 nhân vật.");
      }
      if (actor.draftSubmitted) {
        throw new Error("Bạn đã chọn lá bỏ rồi.");
      }
      if (!actor.draftHand.includes(command.rank)) {
        throw new Error("Lá nhân vật muốn bỏ không nằm trên tay bạn.");
      }
      actor.discardedCharacter = command.rank;
      actor.activeCharacters = actor.draftHand
        .filter((r) => r !== command.rank)
        .sort((a, b) => a - b);
      actor.draftSubmitted = true;

      if (state.players[0].draftSubmitted && state.players[1].draftSubmitted) {
        state.players[0].draftHand = [];
        state.players[1].draftHand = [];
        recordAction(state, events, {
          kind: "draft",
          labelVi: `Tuyển chọn hoàn tất! Bắt đầu Pha Kích Hoạt nhân vật theo thứ tự từ 1 đến 9.`,
        });
        advanceResolvePhase(state, events);
      } else {
        recordAction(state, events, {
          kind: "draft",
          actorSeatNo,
          labelVi: `${actor.displayName} đã chốt đội hình 3 nhân vật — đang chờ ${opp.displayName}.`,
        });
      }
      return { state, events, phaseDeadlineMs: null };
    }

    // ================= INTERACTIVE PENDING ACTIONS =================
    const pa = state.pendingAction;
    if (!pa || pa.actorSeatNo !== actorSeatNo) {
      throw new Error("Hiện không phải lượt hành động của bạn.");
    }

    if (command.type === "ASSASSIN_CALL") {
      if (pa.kind !== "assassin_pick") {
        throw new Error("Không thể dùng Sát Thủ lúc này.");
      }
      if (command.targetRank < 2 || command.targetRank > 9) {
        throw new Error("Sát Thủ chỉ được gọi nhân vật từ 2 đến 9.");
      }
      const targetDef = CD_CHARACTER_BY_RANK[command.targetRank];
      if (opp.activeCharacters.includes(command.targetRank)) {
        opp.activeCharacters = opp.activeCharacters.filter(
          (r) => r !== command.targetRank
        );
        opp.assassinatedCharacters.push(command.targetRank);
        recordAction(state, events, {
          kind: "assassinate",
          actorSeatNo,
          rank: command.targetRank,
          labelVi: `Sát Thủ hạ gục thành công! ${opp.displayName} phải bỏ lá #${command.targetRank} ${targetDef.nameVi}.`,
        });
      } else {
        recordAction(state, events, {
          kind: "assassinate",
          actorSeatNo,
          rank: command.targetRank,
          labelVi: `Sát Thủ gọi tên #${command.targetRank} ${targetDef.nameVi}, nhưng đối thủ không giữ lá này.`,
        });
      }
      state.pendingAction = null;
      advanceResolvePhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "THIEF_CALL") {
      if (pa.kind !== "thief_pick") {
        throw new Error("Không thể dùng Đạo Chích lúc này.");
      }
      if (command.targetRank < 3 || command.targetRank > 9) {
        throw new Error("Đạo Chích chỉ được gọi nhân vật từ 3 đến 9.");
      }
      const targetDef = CD_CHARACTER_BY_RANK[command.targetRank];
      if (!opp.activeCharacters.includes(command.targetRank)) {
        recordAction(state, events, {
          kind: "steal",
          actorSeatNo,
          rank: command.targetRank,
          labelVi: `Đạo Chích gọi #${command.targetRank} ${targetDef.nameVi} nhưng trượt — đối thủ không giữ lá này.`,
        });
        state.pendingAction = null;
        advanceResolvePhase(state, events);
        return { state, events, phaseDeadlineMs: null };
      }

      const stealableCoords = getStealableDistrictCoords(state, opp.faction, 2);
      const totalAvailable =
        opp.gold +
        stealableCoords.reduce(
          (sum, c) => sum + (state.grid[c.row][c.col]?.gold ?? 0),
          0
        );
      if (totalAvailable === 0) {
        recordAction(state, events, {
          kind: "steal",
          actorSeatNo,
          rank: command.targetRank,
          labelVi: `Đạo Chích gọi trúng #${command.targetRank} ${targetDef.nameVi}, nhưng đối thủ không có vàng nào không khóa để trộm.`,
        });
        state.pendingAction = null;
        advanceResolvePhase(state, events);
        return { state, events, phaseDeadlineMs: null };
      }

      // If all stealable gold fits inside <= 3, steal it all immediately for snappy UX!
      if (totalAvailable <= 3) {
        let stolen = 0;
        if (opp.gold > 0) {
          stolen += opp.gold;
          actor.gold += opp.gold;
          opp.gold = 0;
        }
        for (const c of stealableCoords) {
          const cell = state.grid[c.row][c.col]!;
          stolen += cell.gold;
          actor.gold += cell.gold;
          cell.gold = 0;
        }
        recordAction(state, events, {
          kind: "steal",
          actorSeatNo,
          rank: command.targetRank,
          labelVi: `Đạo Chích gọi trúng #${command.targetRank} ${targetDef.nameVi} và trộm trọn ${stolen} vàng!`,
        });
        state.pendingAction = null;
        advanceResolvePhase(state, events);
        return { state, events, phaseDeadlineMs: null };
      }

      recordAction(state, events, {
        kind: "steal",
        actorSeatNo,
        rank: command.targetRank,
        labelVi: `Đạo Chích gọi trúng #${command.targetRank} ${targetDef.nameVi}! Chọn nguồn để trộm tối đa 3 vàng.`,
      });
      state.pendingAction = {
        kind: "thief_steal",
        actorSeatNo,
        remaining: 3,
      };
      return { state, events, phaseDeadlineMs: null };
    }

    if (
      command.type === "THIEF_STEAL_PILE" ||
      command.type === "THIEF_STEAL_DISTRICT" ||
      command.type === "THIEF_STEAL_AUTO" ||
      command.type === "THIEF_STEAL_DONE"
    ) {
      if (pa.kind !== "thief_steal") {
        throw new Error("Không phải bước trộm vàng của Đạo Chích.");
      }
      if (command.type === "THIEF_STEAL_DONE") {
        state.pendingAction = null;
        advanceResolvePhase(state, events);
        return { state, events, phaseDeadlineMs: null };
      }
      if (command.type === "THIEF_STEAL_AUTO") {
        let left = pa.remaining;
        let stolen = 0;
        // Prefer stealing from opponent's unlocked districts first (directly removes opponent VP!), then pile
        const coords = getStealableDistrictCoords(state, opp.faction, 2);
        for (const c of coords) {
          if (left <= 0) break;
          const cell = state.grid[c.row][c.col]!;
          const take = Math.min(left, cell.gold);
          cell.gold -= take;
          actor.gold += take;
          left -= take;
          stolen += take;
        }
        if (left > 0 && opp.gold > 0) {
          const take = Math.min(left, opp.gold);
          opp.gold -= take;
          actor.gold += take;
          left -= take;
          stolen += take;
        }
        recordAction(state, events, {
          kind: "steal",
          actorSeatNo,
          labelVi: `Đạo Chích trộm nhanh ${stolen} vàng từ ${opp.displayName}.`,
        });
        state.pendingAction = null;
        advanceResolvePhase(state, events);
        return { state, events, phaseDeadlineMs: null };
      }
      if (command.type === "THIEF_STEAL_PILE") {
        if (opp.gold <= 0) throw new Error("Kho vàng đối thủ đã trống.");
        opp.gold -= 1;
        actor.gold += 1;
        const left = pa.remaining - 1;
        recordAction(state, events, {
          kind: "steal",
          actorSeatNo,
          labelVi: `Đạo Chích trộm 1 vàng từ kho của ${opp.displayName}.`,
        });
        const stillAny =
          opp.gold > 0 ||
          getStealableDistrictCoords(state, opp.faction, 2).length > 0;
        if (left <= 0 || !stillAny) {
          state.pendingAction = null;
          advanceResolvePhase(state, events);
        } else {
          state.pendingAction = { kind: "thief_steal", actorSeatNo, remaining: left };
        }
        return { state, events, phaseDeadlineMs: null };
      }
      if (command.type === "THIEF_STEAL_DISTRICT") {
        const cell = state.grid[command.row]?.[command.col];
        if (
          !cell ||
          cell.owner !== opp.faction ||
          cell.gold <= 0 ||
          isDistrictLocked(state, command.row, command.col) ||
          isImmuneToCharacter(cell.districtId, 2)
        ) {
          throw new Error("Không thể trộm vàng từ ô công trình này.");
        }
        cell.gold -= 1;
        actor.gold += 1;
        const left = pa.remaining - 1;
        const def = getCdDistrict(cell.districtId);
        recordAction(state, events, {
          kind: "steal",
          actorSeatNo,
          coord: { row: command.row, col: command.col },
          labelVi: `Đạo Chích trộm 1 vàng trên ${def?.nameVi ?? "công trình"} của ${opp.displayName}.`,
        });
        const stillAny =
          opp.gold > 0 ||
          getStealableDistrictCoords(state, opp.faction, 2).length > 0;
        if (left <= 0 || !stillAny) {
          state.pendingAction = null;
          advanceResolvePhase(state, events);
        } else {
          state.pendingAction = { kind: "thief_steal", actorSeatNo, remaining: left };
        }
        return { state, events, phaseDeadlineMs: null };
      }
    }

    if (command.type === "MOVE_GUARD") {
      if (pa.kind !== "king_guard") {
        throw new Error("Không phải bước dời Cận Vệ của Đức Vua.");
      }
      const cell = state.grid[command.row]?.[command.col];
      if (!cell) throw new Error("Cận Vệ phải đặt lên một ô đã có công trình.");
      state.kingsGuardPos = { row: command.row, col: command.col };
      let addedGold = 0;
      if (command.placeGold && state.goldSupply > 0) {
        addedGold = takeGoldFromSupply(state, 1);
        cell.gold += addedGold;
      }
      const def = getCdDistrict(cell.districtId);
      recordAction(state, events, {
        kind: "guard",
        actorSeatNo,
        coord: { row: command.row, col: command.col },
        labelVi: `Đức Vua dời Cận Vệ Hoàng gia tới ${def?.nameVi ?? "công trình"}${addedGold > 0 ? " và đặt +1 vàng" : ""}.`,
      });
      state.pendingAction = null;
      advanceResolvePhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "MERCHANT_PLACE_GOLD") {
      if (pa.kind !== "merchant_gold") {
        throw new Error("Không phải bước đặt vàng Thương Mại.");
      }
      const key = `${command.row},${command.col}`;
      const valid = getCommercialTargetsForMerchant(
        state,
        actor.faction,
        pa.chosenKeys
      );
      if (!valid.some((c) => c.row === command.row && c.col === command.col)) {
        throw new Error("Chỉ được đặt vàng lên ô Thương Mại của bạn chưa chọn.");
      }
      const placed = takeGoldFromSupply(state, 1);
      state.grid[command.row][command.col]!.gold += placed;
      const chosenKeys = [...pa.chosenKeys, key];
      const remaining = pa.remaining - 1;
      const def = getCdDistrict(state.grid[command.row][command.col]!.districtId);
      recordAction(state, events, {
        kind: "gold",
        actorSeatNo,
        coord: { row: command.row, col: command.col },
        labelVi: `Thương Gia đặt +${placed} vàng lên ${def?.nameVi ?? "ô Thương Mại"}.`,
      });
      const moreTargets = getCommercialTargetsForMerchant(
        state,
        actor.faction,
        chosenKeys
      );
      if (remaining <= 0 || state.goldSupply <= 0 || moreTargets.length === 0) {
        state.pendingAction = null;
        advanceResolvePhase(state, events);
      } else {
        state.pendingAction = {
          kind: "merchant_gold",
          actorSeatNo,
          remaining,
          chosenKeys,
        };
      }
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "MERCHANT_DONE") {
      if (pa.kind !== "merchant_gold") {
        throw new Error("Không phải bước Thương Gia.");
      }
      state.pendingAction = null;
      advanceResolvePhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "DIPLOMAT_GAIN_SEATS") {
      if (pa.kind !== "diplomat_choice") {
        throw new Error("Không phải lượt Nhà Ngoại Giao.");
      }
      const gained = gainCouncilSeats(state, actor.faction, 2);
      recordAction(state, events, {
        kind: "council",
        actorSeatNo,
        labelVi: `Nhà Ngoại Giao: ${actor.displayName} nhận thêm +${gained} ghế Hội đồng.`,
      });
      state.pendingAction = null;
      advanceResolvePhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "DIPLOMAT_TAKEOVER") {
      if (pa.kind !== "diplomat_choice") {
        throw new Error("Không phải lượt Nhà Ngoại Giao.");
      }
      const cell = state.grid[command.row]?.[command.col];
      if (
        !cell ||
        cell.owner === actor.faction ||
        isDistrictLocked(state, command.row, command.col) ||
        isImmuneToCharacter(cell.districtId, 7)
      ) {
        throw new Error("Ô này được bảo vệ hoặc không phải của đối thủ.");
      }
      const val = getDistrictValue(cell);
      const mySeats = countCouncilSeats(state.councilSeats, actor.faction);
      if (mySeats < val) {
        throw new Error(`Cần ít nhất ${val} ghế Hội đồng để chiếm ô này.`);
      }
      loseCouncilSeats(state, actor.faction, val);
      cell.owner = actor.faction;
      const def = getCdDistrict(cell.districtId);
      recordAction(state, events, {
        kind: "takeover",
        actorSeatNo,
        coord: { row: command.row, col: command.col },
        labelVi: `Nhà Ngoại Giao: ${actor.displayName} đổi ${val} ghế Hội đồng để chiếm ${def?.nameVi ?? "công trình"}!`,
      });
      state.pendingAction = null;
      advanceResolvePhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "WARLORD_TAKEOVER") {
      if (pa.kind !== "warlord_choice") {
        throw new Error("Không phải lượt Lãnh Chúa.");
      }
      const cell = state.grid[command.row]?.[command.col];
      if (
        !cell ||
        cell.owner === actor.faction ||
        isDistrictLocked(state, command.row, command.col) ||
        isImmuneToCharacter(cell.districtId, 8)
      ) {
        throw new Error("Ô này được bảo vệ hoặc không phải của đối thủ.");
      }
      const finalCost = Math.max(0, getDistrictValue(cell) - pa.discount);
      if (actor.gold < finalCost) {
        throw new Error(`Không đủ vàng để chiếm ô này (cần ${finalCost} vàng).`);
      }
      actor.gold -= finalCost;
      returnGoldToSupply(state, finalCost);
      cell.owner = actor.faction;
      const def = getCdDistrict(cell.districtId);
      recordAction(state, events, {
        kind: "takeover",
        actorSeatNo,
        coord: { row: command.row, col: command.col },
        labelVi: `Lãnh Chúa: ${actor.displayName} trả ${finalCost} vàng để chiếm ${def?.nameVi ?? "công trình"}!`,
      });
      state.pendingAction = null;
      advanceResolvePhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "WARLORD_MOVE_GUARD") {
      if (pa.kind !== "warlord_choice") {
        throw new Error("Không phải lượt Lãnh Chúa.");
      }
      const cell = state.grid[command.row]?.[command.col];
      if (!cell) throw new Error("Cận Vệ phải đặt lên một ô đã có công trình.");
      state.kingsGuardPos = { row: command.row, col: command.col };
      const def = getCdDistrict(cell.districtId);
      recordAction(state, events, {
        kind: "guard",
        actorSeatNo,
        coord: { row: command.row, col: command.col },
        labelVi: `Lãnh Chúa dời Cận Vệ Hoàng gia tới ${def?.nameVi ?? "công trình"}.`,
      });
      state.pendingAction = null;
      advanceResolvePhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "ARMORY_DECISION") {
      if (pa.kind !== "armory_guard") {
        throw new Error("Không phải bước Kho Vũ Khí.");
      }
      if (command.moveGuard) {
        state.kingsGuardPos = { row: pa.row, col: pa.col };
        recordAction(state, events, {
          kind: "guard",
          actorSeatNo,
          coord: { row: pa.row, col: pa.col },
          labelVi: `Kho Vũ Khí kích hoạt: ${actor.displayName} dời Cận Vệ Hoàng gia tới Kho Vũ Khí.`,
        });
      }
      resumeAfterPostBuild(state, events, pa.resumeAction, pa.resumePhase);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "THIEVES_DEN_TAKE") {
      if (pa.kind !== "thieves_den_pick") {
        throw new Error("Không phải bước Hang Trộm.");
      }
      const cell = state.grid[command.row]?.[command.col];
      if (
        !cell ||
        cell.gold <= 0 ||
        isDistrictLocked(state, command.row, command.col)
      ) {
        throw new Error("Ô này không có vàng hoặc đang được Cận Vệ bảo vệ.");
      }
      const took = cell.gold;
      cell.gold = 0;
      actor.gold += took;
      const def = getCdDistrict(cell.districtId);
      recordAction(state, events, {
        kind: "steal",
        actorSeatNo,
        coord: { row: command.row, col: command.col },
        labelVi: `Hang Trộm kích hoạt: ${actor.displayName} thu toàn bộ ${took} vàng từ ${def?.nameVi ?? "công trình"}.`,
      });
      resumeAfterPostBuild(state, events, pa.resumeAction, pa.resumePhase);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "THIEVES_DEN_SKIP") {
      if (pa.kind !== "thieves_den_pick") {
        throw new Error("Không phải bước Hang Trộm.");
      }
      resumeAfterPostBuild(state, events, pa.resumeAction, pa.resumePhase);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "WISHING_WELL_DECISION") {
      if (pa.kind !== "wishing_well_prompt") {
        throw new Error("Không phải bước Giếng Ước.");
      }
      if (command.payAndBuild) {
        if (actor.gold < 1) {
          throw new Error("Cần 1 vàng để kích hoạt Giếng Ước.");
        }
        actor.gold -= 1;
        returnGoldToSupply(state, 1);
        recordAction(state, events, {
          kind: "build",
          actorSeatNo,
          labelVi: `Giếng Ước: ${actor.displayName} trả 1 vàng để xây thêm 1 công trình!`,
        });
        state.pendingAction = {
          kind: "wishing_well_build",
          actorSeatNo,
          resumeAction: pa.resumeAction,
          resumePhase: pa.resumePhase,
        };
        return { state, events, phaseDeadlineMs: null };
      }
      resumeAfterPostBuild(state, events, pa.resumeAction, pa.resumePhase);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "EXPANSION_TAKE_GOLD") {
      if (pa.kind !== "expansion_minority_choice") {
        throw new Error("Chỉ được nhận 2 vàng ở lựa chọn Pha Mở Rộng.");
      }
      const gained = takeGoldFromSupply(state, 2);
      actor.gold += gained;
      recordAction(state, events, {
        kind: "gold",
        actorSeatNo,
        labelVi: `Pha Mở Rộng: ${actor.displayName} chọn nhận +${gained} vàng từ kho.`,
      });
      state.pendingAction = null;
      advanceExpansionPhase(state, events);
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "PASS_BUILD") {
      if (
        pa.kind === "abbot_build" ||
        pa.kind === "architect_build"
      ) {
        recordAction(state, events, {
          kind: "build",
          actorSeatNo,
          labelVi: `${actor.displayName} kết thúc bước xây dựng.`,
        });
        state.pendingAction = null;
        advanceResolvePhase(state, events);
        return { state, events, phaseDeadlineMs: null };
      }
      if (pa.kind === "wishing_well_build") {
        resumeAfterPostBuild(state, events, pa.resumeAction, pa.resumePhase);
        return { state, events, phaseDeadlineMs: null };
      }
      if (pa.kind === "expansion_majority_build") {
        recordAction(state, events, {
          kind: "build",
          actorSeatNo,
          labelVi: `${actor.displayName} bỏ qua xây dựng ở Pha Mở Rộng.`,
        });
        state.pendingAction = null;
        advanceExpansionPhase(state, events);
        return { state, events, phaseDeadlineMs: null };
      }
      throw new Error("Không thể bỏ qua xây dựng ở bước này.");
    }

    if (command.type === "BUILD_DISTRICT") {
      if (pa.kind === "abbot_build") {
        executeBuildDistrict(
          state,
          events,
          actor,
          command.marketIndex,
          command.row,
          command.col,
          pa.discount,
          null,
          "resolve"
        );
        return { state, events, phaseDeadlineMs: null };
      }
      if (pa.kind === "architect_build") {
        const def = getCdDistrict(state.market[command.marketIndex] ?? "");
        const baseFree =
          def &&
          getEffectiveBuildCost(
            state,
            actor.faction,
            def,
            command.row,
            command.col,
            0
          ) === 0;
        const useDiscountNow = !pa.discountUsed && !baseFree;
        const nextBuildsLeft = pa.buildsLeft - 1;
        const nextDiscountUsed = pa.discountUsed || useDiscountNow;
        const resumeAction: CdPendingAction | null =
          nextBuildsLeft > 0
            ? {
                kind: "architect_build",
                actorSeatNo,
                buildsLeft: nextBuildsLeft,
                discountUsed: nextDiscountUsed,
              }
            : null;
        executeBuildDistrict(
          state,
          events,
          actor,
          command.marketIndex,
          command.row,
          command.col,
          useDiscountNow ? 1 : 0,
          resumeAction,
          "resolve"
        );
        return { state, events, phaseDeadlineMs: null };
      }
      if (pa.kind === "wishing_well_build") {
        executeBuildDistrict(
          state,
          events,
          actor,
          command.marketIndex,
          command.row,
          command.col,
          0,
          pa.resumeAction,
          pa.resumePhase
        );
        return { state, events, phaseDeadlineMs: null };
      }
      if (
        pa.kind === "expansion_majority_build" ||
        pa.kind === "expansion_minority_choice"
      ) {
        executeBuildDistrict(
          state,
          events,
          actor,
          command.marketIndex,
          command.row,
          command.col,
          0,
          null,
          "expansion"
        );
        return { state, events, phaseDeadlineMs: null };
      }
      throw new Error("Không phải bước xây dựng công trình.");
    }

    throw new Error("Lệnh không hợp lệ.");
  },

  onPhaseTimeout({ state }) {
    return { state, events: [], phaseDeadlineMs: null };
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let working: CartridgeTransitionResult<CdState> = {
      state: current.state,
      events: [...current.events],
      phaseDeadlineMs: current.phaseDeadlineMs,
    };

    for (let guard = 0; guard < 24; guard++) {
      if (working.state.step === "MatchOver") break;
      let acted = false;
      for (const botSeat of botSeatNos) {
        const cmd = chooseBotCommand(working.state, botSeat);
        if (!cmd) continue;
        const next = citadelsDuelCartridge.reduce({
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

  projectView({ state, viewerSeatNo }): CdPlayerView {
    const isOver = state.step === "MatchOver";
    const players = state.players.map((p): CdPlayerPublicView => {
      const canSeePrivate = isOver || p.seatNo === viewerSeatNo;
      const score = computeLiveScore(state, p);
      let districtCount = 0;
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (state.grid[r][c]?.owner === p.faction) districtCount++;
        }
      }
      return {
        seatNo: p.seatNo,
        actorId: p.actorId,
        displayName: p.displayName,
        isBot: p.isBot,
        faction: p.faction,
        gold: p.gold,
        activeCount: p.activeCharacters.length,
        revealedCharacters: [...p.revealedCharacters],
        assassinatedCharacters: [...p.assassinatedCharacters],
        draftSubmitted: p.draftSubmitted,
        councilCount: score.councilSeatCount,
        districtCount,
        livePoints: score.totalPoints,
        ...(canSeePrivate
          ? {
              myDraftHand: [...p.draftHand],
              myDraftSelection: [...p.draftSelection],
              myActiveCharacters: [...p.activeCharacters],
              myDiscardedCharacter: p.discardedCharacter,
            }
          : {}),
      };
    }) as [CdPlayerPublicView, CdPlayerPublicView];

    return {
      config: state.config,
      step: state.step,
      roundNumber: state.roundNumber,
      viewerSeatNo,
      players,
      grid: state.grid,
      councilSeats: state.councilSeats,
      kingsGuardPos: state.kingsGuardPos,
      goldSupply: state.goldSupply,
      market: state.market,
      districtDeckCount: state.districtDeck.length,
      currentRank: state.currentRank,
      pendingAction: state.pendingAction,
      actionSeq: state.actionSeq,
      lastAction: state.lastAction,
      winnerSeatNos: state.winnerSeatNos,
      winReasonVi: state.winReasonVi,
      finalScores: state.finalScores,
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
    if (state.step !== "MatchOver" || state.winnerSeatNos.length !== 1) {
      return null;
    }
    const w = getPlayer(state, state.winnerSeatNos[0]);
    return w.faction === "white" ? "Hoa Hồng Trắng" : "Hoa Hồng Đen";
  },
};

export { CD_CHARACTERS, CD_COLOR_LABELS_VI };
