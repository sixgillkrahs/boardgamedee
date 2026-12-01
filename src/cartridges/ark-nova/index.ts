import type {
  CartridgeTransitionResult,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import { chooseArkBotCommand } from "./bot";
import {
  ARK_ANIMAL_CARDS,
  ARK_FINAL_SCORING_CARDS,
  ARK_PROJECT_CARDS,
  ARK_SPONSOR_CARDS,
  getFinalScoringCard,
  getZooCard,
} from "./cards";
import {
  BUILDING_SPECS,
  countKioskIncome,
  getBuildingAdjacencyFlags,
  validateBuildingPlacement,
} from "./hex";
import type {
  ArkActionId,
  ArkActionSlotState,
  ArkAnimalCard,
  ArkBuildingKind,
  ArkCommand,
  ArkConfig,
  ArkConservationProjectCard,
  ArkConservationRewardId,
  ArkContinent,
  ArkFinalScoreBreakdown,
  ArkIconTag,
  ArkMapId,
  ArkPendingChoice,
  ArkPlayerState,
  ArkPlayerView,
  ArkPublicPlayerView,
  ArkSponsorCard,
  ArkState,
  ArkUndoSnapshot,
  ArkUniversityId,
  PlacedBuilding,
} from "./types";

export * from "./types";
export * from "./hex";
export * from "./cards";

const ALL_CONTINENTS: ArkContinent[] = [
  "africa",
  "americas",
  "asia",
  "australia",
  "europe",
];

const ALL_UNIVERSITIES: ArkUniversityId[] = [
  "science_2",
  "reputation_2_hand_5",
  "science_1_reputation_1",
];

const ALL_CONSERVATION_REWARDS: ArkConservationRewardId[] = [
  "upgrade_action",
  "extra_worker",
  "partner_zoo_free",
  "snap_free",
  "money_5_per_break",
  "x_token_3",
  "money_12",
];

const DONATION_COSTS = [2, 5, 7, 10, 12] as const;

const ASYMMETRIC_MAPS: ArkMapId[] = ["map_1", "map_3", "map_0", "map_a"];

// ================= OFFICIAL ARK NOVA FORMULAS =================

export function getAppealTargetForConservation(conservation: number): number {
  if (conservation <= 10) {
    return 100 - conservation * 2;
  }
  return 80 - (conservation - 10) * 3;
}

export function getAppealIncome(appeal: number): number {
  const a = Math.max(0, appeal);
  if (a <= 5) return 5 + a;
  if (a <= 15) return 10 + Math.floor((a - 5) * 0.7);
  if (a <= 35) return 17 + Math.floor((a - 15) * 0.45);
  if (a <= 70) return 26 + Math.floor((a - 35) * 0.28);
  return 35 + Math.floor((a - 70) * 0.2);
}

export function getBreakTrackLength(playerCount: number): number {
  if (playerCount <= 1) return 7; // Solo uses dedicated 27-turn cycle
  if (playerCount === 2) return 9;
  if (playerCount === 3) return 12;
  return 15;
}

// ================= DETERMINISTIC RNG =================

function nextRng(state: ArkState): number {
  let x = state.rngSeed | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rngSeed = x || 123456789;
  return ((state.rngSeed >>> 0) % 1_000_000) / 1_000_000;
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function cloneState<T>(obj: T): T {
  return structuredClone(obj);
}

// ================= PLAYER ICON & COST HELPERS =================

export function countPlayerIcons(
  player: ArkPlayerState
): Record<ArkIconTag, number> {
  const counts: Record<ArkIconTag, number> = {
    africa: 0,
    americas: 0,
    asia: 0,
    australia: 0,
    europe: 0,
    predator: 0,
    herbivore: 0,
    bird: 0,
    reptile: 0,
    primate: 0,
    bear: 0,
    petting: 0,
    science: 0,
    water: 0,
    rock: 0,
  };

  for (const id of player.playedAnimalIds) {
    const c = getZooCard(id);
    if (c && c.kind === "animal") {
      for (const cont of c.continents) counts[cont]++;
      for (const sp of c.species) counts[sp]++;
    }
  }
  for (const id of player.playedSponsorIds) {
    const c = getZooCard(id);
    if (c && c.kind === "sponsor") {
      for (const ic of c.icons) counts[ic]++;
    }
  }
  for (const pz of player.partnerZoos) counts[pz]++;
  for (const uni of player.universities) {
    if (uni === "science_2") counts.science += 2;
    if (uni === "science_1_reputation_1") counts.science += 1;
  }
  for (const b of player.buildings) {
    const adj = getBuildingAdjacencyFlags(player.mapId, b);
    if (adj.adjacentWater) counts.water++;
    if (adj.adjacentRock) counts.rock++;
  }
  return counts;
}

export function getAnimalPlayCost(
  player: Pick<ArkPlayerState, "partnerZoos" | "playedSponsorIds">,
  animal: ArkAnimalCard,
  fromDisplaySlot?: number
): number {
  let cost = animal.cost;
  for (const cont of animal.continents) {
    if (player.partnerZoos.includes(cont)) cost -= 3;
  }
  for (const spId of player.playedSponsorIds) {
    const sp = getZooCard(spId);
    if (!sp || sp.kind !== "sponsor" || !sp.passiveKey) continue;
    const val = sp.passiveValue ?? 3;
    if (sp.passiveKey.startsWith("discount_")) {
      const target = sp.passiveKey.replace("discount_", "");
      if (
        animal.continents.includes(target as ArkContinent) ||
        animal.species.includes(target as ArkAnimalCard["species"][number])
      ) {
        cost -= val;
      }
    }
  }
  if (fromDisplaySlot !== undefined) {
    // Playing directly from Display (Animals II) costs +1 per slot position
    cost += fromDisplaySlot + 1;
  }
  return Math.max(0, cost);
}

function getReputationDisplayLimit(reputation: number): number {
  // Reputation determines how far into the 6-card display (0..5) you can reach
  if (reputation >= 12) return 5;
  if (reputation >= 9) return 4;
  if (reputation >= 6) return 3;
  if (reputation >= 3) return 2;
  return 1; // slots 0..1 reachable from start
}

function checkRequirements(
  player: ArkPlayerState,
  reqs: { icon: ArkIconTag; count: number }[],
  reputationReq?: number,
  requiresUpgradedAction?: ArkActionId
): string | null {
  if (reputationReq && player.reputation < reputationReq) {
    return `Cần ít nhất ${reputationReq} Danh Tiếng (hiện có ${player.reputation}).`;
  }
  if (requiresUpgradedAction) {
    const slot = player.actionOrder.find((a) => a.id === requiresUpgradedAction);
    if (!slot?.upgraded) {
      return `Cần nâng cấp thẻ Hành Động ${requiresUpgradedAction.toUpperCase()} lên cấp II.`;
    }
  }
  const icons = countPlayerIcons(player);
  for (const r of reqs) {
    if ((icons[r.icon] ?? 0) < r.count) {
      return `Thiếu biểu tượng ${r.icon} (cần ${r.count}, hiện có ${icons[r.icon] ?? 0}).`;
    }
  }
  return null;
}

// ================= DECK & DISPLAY HELPERS =================

function drawFromDeck(state: ArkState, lockUndo = true): string | null {
  if (lockUndo) {
    state.undoLocked = true;
    state.turnUndoStack = [];
  }
  if (state.deckCardIds.length === 0) {
    if (state.discardCardIds.length === 0) return null;
    state.deckCardIds = shuffleWithRng(state.discardCardIds, () =>
      nextRng(state)
    );
    state.discardCardIds = [];
  }
  return state.deckCardIds.shift() ?? null;
}

function refillDisplay(state: ArkState, lockUndo = false): void {
  // Compact nulls downward toward slot 0, then fill empty slots at top (index 5)
  const remaining = state.displayCardIds.filter((id): id is string =>
    Boolean(id)
  );
  while (remaining.length < 6) {
    const next = drawFromDeck(state, lockUndo);
    if (!next) break;
    remaining.push(next);
  }
  state.displayCardIds = [
    remaining[0] ?? null,
    remaining[1] ?? null,
    remaining[2] ?? null,
    remaining[3] ?? null,
    remaining[4] ?? null,
    remaining[5] ?? null,
  ];
}

function slideAndRefillDisplay(state: ArkState, discardCount: number): void {
  for (let i = 0; i < discardCount; i++) {
    const lowest = state.displayCardIds.shift();
    if (lowest) state.discardCardIds.push(lowest);
  }
  refillDisplay(state, false);
}

// ================= TRACK GAINS & MILESTONES =================

function gainAppeal(
  state: ArkState,
  player: ArkPlayerState,
  amount: number
): void {
  if (amount === 0) return;
  player.appeal = Math.max(0, player.appeal + amount);
  checkEndgameCrossing(state, player);
}

function gainReputation(
  state: ArkState,
  player: ArkPlayerState,
  amount: number,
  events: MatchEventRecord[]
): void {
  if (amount <= 0) return;
  const prev = player.reputation;
  player.reputation = Math.min(15, player.reputation + amount);
  if (player.reputation === prev) return;

  const checkMilestone = (m: number, fn: () => void) => {
    if (
      player.reputation >= m &&
      !player.claimedReputationMilestones.includes(m)
    ) {
      player.claimedReputationMilestones.push(m);
      fn();
    }
  };

  checkMilestone(5, () => {
    const hasUnupgraded = player.actionOrder.some((a) => !a.upgraded);
    if (hasUnupgraded) {
      state.pendingQueue.push({
        type: "choose_upgrade_action",
        seatNo: player.seatNo,
        reason: "Đạt mốc 5 Danh Tiếng: chọn 1 thẻ Hành Động để nâng cấp!",
      });
    }
  });
  checkMilestone(8, () => {
    const drawn = drawFromDeck(state, true);
    if (drawn) {
      player.handCardIds.push(drawn);
      events.push({
        eventType: "reputation_bonus",
        message: `${player.displayName} đạt mốc 8 Danh Tiếng và rút thêm 1 lá bài.`,
        visibleToSeatNos: "all",
      });
    }
  });
  checkMilestone(10, () => {
    gainConservation(state, player, 1, events);
  });
  checkMilestone(12, () => {
    player.xTokens = Math.min(5, player.xTokens + 1);
  });
  checkMilestone(15, () => {
    gainConservation(state, player, 1, events);
    gainAppeal(state, player, 1);
  });
}

function gainConservation(
  state: ArkState,
  player: ArkPlayerState,
  amount: number,
  events: MatchEventRecord[]
): void {
  if (amount <= 0) return;
  player.conservation = Math.min(41, player.conservation + amount);

  for (const milestone of [2, 5, 8]) {
    if (
      player.conservation >= milestone &&
      !player.claimedConservationMilestones.includes(milestone) &&
      state.availableConservationRewards.length > 0
    ) {
      player.claimedConservationMilestones.push(milestone);
      state.pendingQueue.push({
        type: "choose_conservation_reward",
        seatNo: player.seatNo,
        milestone,
        availableRewards: [...state.availableConservationRewards],
      });
    }
  }

  if (
    player.conservation >= 10 &&
    !player.claimedConservationMilestones.includes(10)
  ) {
    player.claimedConservationMilestones.push(10);
    if (player.finalScoringCardIds.length > 1) {
      state.pendingQueue.push({
        type: "discard_final_scoring",
        seatNo: player.seatNo,
      });
      events.push({
        eventType: "final_scoring_trim",
        message: `${player.displayName} chạm mốc 10 Bảo Tồn — hãy chọn bỏ 1 lá Tính Điểm Cuối Ván.`,
        visibleToSeatNos: "all",
      });
    }
  }

  checkEndgameCrossing(state, player);
}

function checkEndgameCrossing(state: ArkState, player: ArkPlayerState): void {
  if (state.isSolo) return; // Solo ends strictly at 27 turns
  if (state.endgameTriggeredBySeatNo !== null) return;
  const target = getAppealTargetForConservation(player.conservation);
  if (player.appeal >= target) {
    state.endgameTriggeredBySeatNo = player.seatNo;
    // Every OTHER player gets 1 final turn (triggering player does NOT)
    const seatOrder = state.players.map((p) => p.seatNo);
    const idx = seatOrder.indexOf(player.seatNo);
    const others: number[] = [];
    for (let offset = 1; offset < seatOrder.length; offset++) {
      others.push(seatOrder[(idx + offset) % seatOrder.length]);
    }
    state.finalTurnsRemainingSeats = others;
  }
}

// ================= ACTION CARD SLOT MECHANICS =================

function moveActionToSlot1(player: ArkPlayerState, actionId: ArkActionId): void {
  const idx = player.actionOrder.findIndex((s) => s.id === actionId);
  if (idx <= 0) return;
  const [slot] = player.actionOrder.splice(idx, 1);
  player.actionOrder.unshift(slot);
}

function consumeActionCardWithModifiers(
  player: ArkPlayerState,
  actionId: ArkActionId,
  xTokensSpent: number,
  events: MatchEventRecord[]
): { effectiveStrength: number; upgraded: boolean } {
  const idx = player.actionOrder.findIndex((s) => s.id === actionId);
  if (idx < 0) throw new Error("Thẻ Hành Động không tồn tại.");
  const slot = player.actionOrder[idx];

  const xSpend = Math.max(0, Math.floor(xTokensSpent || 0));
  if (xSpend > player.xTokens) {
    throw new Error("Không đủ X-Token để tăng sức mạnh.");
  }
  player.xTokens -= xSpend;

  // Apply Venom token penalty (2 Money per Venom token; unpaid costs -1 Appeal)
  if (slot.venomTokens > 0) {
    const due = slot.venomTokens * 2;
    if (player.money >= due) {
      player.money -= due;
    } else {
      const unpaidTokens = Math.ceil((due - player.money) / 2);
      player.money = 0;
      player.appeal = Math.max(0, player.appeal - unpaidTokens);
    }
    events.push({
      eventType: "venom_triggered",
      message: `${player.displayName} chịu tác động Nọc Độc trên thẻ ${actionId.toUpperCase()} (-${due} Tiền).`,
      visibleToSeatNos: "all",
    });
    slot.venomTokens = 0;
  }

  // Apply Constriction (-2 strength per token) & Multiplier (+2 strength & +2 Money)
  let eff = idx + 1 + xSpend;
  if (slot.constrictionTokens > 0) {
    eff = Math.max(1, eff - slot.constrictionTokens * 2);
    events.push({
      eventType: "constriction_triggered",
      message: `${player.displayName} bị Siết Chặt trên thẻ ${actionId.toUpperCase()} (sức mạnh còn ${eff}).`,
      visibleToSeatNos: "all",
    });
    slot.constrictionTokens = 0;
  }
  if (slot.multiplierActive) {
    eff += 2;
    player.money += 2;
    slot.multiplierActive = false;
  }

  const upgraded = slot.upgraded;
  moveActionToSlot1(player, actionId);
  return { effectiveStrength: eff, upgraded };
}

// ================= UNDO SNAPSHOT HELPERS =================

function captureUndoSnapshot(state: ArkState): void {
  if (state.undoLocked) return;
  const snap: ArkUndoSnapshot = {
    players: cloneState(state.players),
    displayCardIds: [...state.displayCardIds],
    deckCardIds: [...state.deckCardIds],
    discardCardIds: [...state.discardCardIds],
    breakRemaining: state.breakRemaining,
    association: cloneState(state.association),
    availableConservationRewards: [...state.availableConservationRewards],
    pendingQueue: cloneState(state.pendingQueue),
    endgameTriggeredBySeatNo: state.endgameTriggeredBySeatNo,
    finalTurnsRemainingSeats: [...state.finalTurnsRemainingSeats],
    soloTurnsRemaining: state.soloTurnsRemaining,
    soloBreakSchedule: [...state.soloBreakSchedule],
    soloTurnsInCycle: state.soloTurnsInCycle,
  };
  state.turnUndoStack.push(snap);
  if (state.turnUndoStack.length > 15) {
    state.turnUndoStack.shift();
  }
}

// ================= COFFEE BREAK & INCOME =================

function executeBreakResolution(
  state: ArkState,
  events: MatchEventRecord[]
): void {
  state.breakCount += 1;
  state.breakRemaining = state.breakMax;

  // Clear Venom/Constriction tokens, return workers, collect income
  state.association.workerPlacements = {
    reputation: [],
    partnerZoo: [],
    university: [],
    conservation: [],
    donation: [],
  };

  for (const p of state.players) {
    p.workersAvailable = p.workersTotal;
    for (const s of p.actionOrder) {
      s.venomTokens = 0;
      s.constrictionTokens = 0;
    }

    const appealInc = getAppealIncome(p.appeal);
    const kioskBase = countKioskIncome(p.buildings);
    const hasKioskBonus = p.playedSponsorIds.some((id) => {
      const sp = getZooCard(id);
      return sp?.kind === "sponsor" && sp.passiveKey === "kiosk_bonus";
    });
    const kioskCount = p.buildings.filter((b) => b.kind === "kiosk").length;
    const kioskInc = kioskBase + (hasKioskBonus ? kioskCount : 0);

    let sponsorMoney = p.breakMoneyBonus;
    let sponsorAppeal = 0;
    const pIcons = countPlayerIcons(p);
    for (const spId of p.playedSponsorIds) {
      const sp = getZooCard(spId);
      if (sp && sp.kind === "sponsor") {
        sponsorMoney += sp.breakIncomeMoney ?? 0;
        sponsorAppeal += sp.breakIncomeAppeal ?? 0;
        if (sp.passiveKey === "break_money_per_herbivore_tiers") {
          const h = pIcons.herbivore;
          if (h >= 5) sponsorMoney += 9;
          else if (h >= 3) sponsorMoney += 6;
          else if (h >= 1) sponsorMoney += 3;
        }
        if (sp.passiveKey === "break_money_per_primate_tiers") {
          const pr = pIcons.primate;
          if (pr >= 5) sponsorMoney += 9;
          else if (pr >= 3) sponsorMoney += 6;
          else if (pr >= 1) sponsorMoney += 3;
        }
        if (sp.passiveKey === "pinball_arcade") {
          sponsorMoney += Math.floor(p.appeal / 10);
        }
      }
    }

    const totalMoney = appealInc + kioskInc + sponsorMoney;
    p.money += totalMoney;
    if (sponsorAppeal > 0) {
      gainAppeal(state, p, sponsorAppeal);
    }
  }

  // Slide display 2 cards & refill
  slideAndRefillDisplay(state, 2);

  events.push({
    eventType: "coffee_break",
    message: `☕ Nghỉ Giải Lao (Break #${state.breakCount}): Đã nhận thu nhập, hoàn trả nhân sự Hiệp Hội và làm mới Hàng Trưng Bày!`,
    visibleToSeatNos: "all",
  });
}

function triggerCoffeeBreakIfReady(
  state: ArkState,
  events: MatchEventRecord[]
): boolean {
  // Check if any player exceeds hand limit -> enter simultaneous break_discard
  let anyNeedsDiscard = false;
  for (const p of state.players) {
    const excess = Math.max(0, p.handCardIds.length - p.handLimit);
    p.breakDiscardNeeded = excess;
    if (excess > 0) anyNeedsDiscard = true;
  }

  state.turnUndoStack = [];
  state.undoLocked = true;

  if (anyNeedsDiscard) {
    state.phase = "break_discard";
    events.push({
      eventType: "break_discard_start",
      message:
        "☕ Bắt đầu Nghỉ Giải Lao! Các người chơi vượt giới hạn bài trên tay hãy đồng thời chọn bài để bỏ.",
      visibleToSeatNos: "all",
    });
    return true;
  }

  executeBreakResolution(state, events);
  return false;
}

// ================= FINAL SCORING =================

function evaluateFinalScoringCard(
  player: ArkPlayerState,
  cardId: string
): number {
  const card = getFinalScoringCard(cardId);
  if (!card) return 0;

  const icons = countPlayerIcons(player);
  let metric = 0;
  switch (card.scoringKind) {
    case "large_animals":
      metric = player.playedAnimalIds.filter((id) => {
        const a = getZooCard(id);
        return a?.kind === "animal" && a.enclosureSize >= 4;
      }).length;
      break;
    case "small_animals":
      metric = player.playedAnimalIds.filter((id) => {
        const a = getZooCard(id);
        return a?.kind === "animal" && a.enclosureSize <= 2;
      }).length;
      break;
    case "continents_diversity":
      metric = ALL_CONTINENTS.filter((c) => icons[c] > 0).length;
      break;
    case "species_diversity": {
      const sp: ArkIconTag[] = [
        "predator",
        "herbivore",
        "bird",
        "reptile",
        "primate",
        "bear",
        "petting",
      ];
      metric = sp.filter((s) => icons[s] > 0).length;
      break;
    }
    case "science_icons":
      metric = icons.science;
      break;
    case "water_rock_buildings":
      metric = player.buildings.filter((b) => {
        const adj = getBuildingAdjacencyFlags(player.mapId, b);
        return adj.adjacentWater || adj.adjacentRock;
      }).length;
      break;
    case "sponsors_played":
      metric = player.playedSponsorIds.length;
      break;
    case "filled_enclosures":
      metric = player.buildings.filter(
        (b) =>
          b.kind === "kiosk" ||
          b.kind === "pavilion" ||
          b.occupantCardIds.length > 0
      ).length;
      break;
  }

  let pts = 0;
  for (let i = 0; i < card.thresholds.length; i++) {
    if (metric >= card.thresholds[i]) pts = i + 1;
  }
  return pts;
}

function finalizeMatch(state: ArkState, events: MatchEventRecord[]): void {
  state.phase = "finished";
  state.pendingQueue = [];
  state.turnUndoStack = [];
  state.undoLocked = true;

  const breakdowns: ArkFinalScoreBreakdown[] = state.players.map((p) => {
    const icons = countPlayerIcons(p);
    let finalScoringConservation = 0;
    for (const fsId of p.finalScoringCardIds) {
      finalScoringConservation += evaluateFinalScoringCard(p, fsId);
    }

    let sponsorEndgameAppeal = 0;
    let sponsorEndgameConservation = 0;
    for (const spId of p.playedSponsorIds) {
      const sp = getZooCard(spId);
      if (!sp || sp.kind !== "sponsor" || !sp.passiveKey) continue;
      if (sp.passiveKey === "endgame_conservation_per_science") {
        sponsorEndgameConservation += Math.floor(icons.science / 3);
      } else if (sp.passiveKey === "endgame_appeal_per_sponsor") {
        sponsorEndgameAppeal += p.playedSponsorIds.length * (sp.passiveValue ?? 2);
      } else if (sp.passiveKey === "endgame_appeal_per_continent") {
        const uniqueConts = ALL_CONTINENTS.filter((c) => icons[c] > 0).length;
        sponsorEndgameAppeal += uniqueConts * (sp.passiveValue ?? 3);
      } else if (sp.passiveKey === "pinball_arcade") {
        const higherOpponents = state.players.filter(
          (other) => other.seatNo !== p.seatNo && other.appeal > p.appeal
        ).length;
        sponsorEndgameAppeal += Math.min(4, higherOpponents * 2);
      } else if (sp.passiveKey === "diversity_researcher") {
        const pairs = Math.min(3, Math.min(icons.water, icons.rock));
        sponsorEndgameAppeal += pairs * 2;
      }
    }

    const totalAppeal = p.appeal + sponsorEndgameAppeal;
    const totalConservation =
      p.conservation + finalScoringConservation + sponsorEndgameConservation;
    const appealTarget = getAppealTargetForConservation(totalConservation);
    const totalScore = totalAppeal - appealTarget;

    return {
      seatNo: p.seatNo,
      displayName: p.displayName,
      appeal: totalAppeal,
      conservation: totalConservation,
      finalScoringConservation,
      sponsorEndgameAppeal,
      sponsorEndgameConservation,
      appealTarget,
      totalScore,
      money: p.money,
      ...(state.isSolo ? { wonSolo: totalScore >= 0 } : {}),
    };
  });

  breakdowns.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.conservation !== a.conservation) return b.conservation - a.conservation;
    return b.money - a.money;
  });

  state.finalScores = breakdowns;
  if (state.isSolo) {
    state.winnerSeatNos = breakdowns[0]?.wonSolo ? [breakdowns[0].seatNo] : [];
  } else {
    const top = breakdowns[0];
    state.winnerSeatNos = breakdowns
      .filter(
        (b) =>
          b.totalScore === top.totalScore &&
          b.conservation === top.conservation
      )
      .map((b) => b.seatNo);
  }

  const winnerText = state.isSolo
    ? breakdowns[0]?.wonSolo
      ? `🎉 Chiến thắng Solo với ${breakdowns[0].totalScore} điểm!`
      : `💀 Chưa đạt mục tiêu Solo (${breakdowns[0]?.totalScore ?? 0} điểm).`
    : `🏆 Kết thúc ván đấu! Người chiến thắng: ${breakdowns[0]?.displayName} (${breakdowns[0]?.totalScore} điểm).`;

  state.lastActionSummary = winnerText;
  events.push({
    eventType: "match_finished",
    message: winnerText,
    visibleToSeatNos: "all",
  });
}

// ================= TURN ADVANCEMENT =================

function advanceTurnIfNoPending(
  state: ArkState,
  events: MatchEventRecord[]
): void {
  if (state.phase !== "playing") return;
  if (state.pendingQueue.length > 0) return;

  // Clear undo stack when turn officially ends
  state.turnUndoStack = [];
  state.undoLocked = false;

  // Solo 27-turn mode tracking
  if (state.isSolo) {
    state.soloTurnsRemaining = Math.max(0, state.soloTurnsRemaining - 1);
    state.soloTurnsInCycle += 1;
    state.turnNumber += 1;

    if (state.soloTurnsRemaining <= 0) {
      finalizeMatch(state, events);
      return;
    }

    const cycleLen = state.soloBreakSchedule[0] ?? 2;
    if (state.soloTurnsInCycle >= cycleLen) {
      state.soloBreakSchedule.shift();
      state.soloTurnsInCycle = 0;
      state.breakRemaining = 0;
      const paused = triggerCoffeeBreakIfReady(state, events);
      if (paused) return;
    } else {
      state.breakRemaining = Math.max(0, cycleLen - state.soloTurnsInCycle);
    }
    return;
  }

  // Check if Break was reached during this turn (multiplayer)
  if (state.breakRemaining <= 0) {
    const paused = triggerCoffeeBreakIfReady(state, events);
    if (paused) return;
  }

  // Check if endgame final turns have completed
  if (state.endgameTriggeredBySeatNo !== null) {
    if (state.finalTurnsRemainingSeats.length === 0) {
      finalizeMatch(state, events);
      return;
    }
    const nextSeat = state.finalTurnsRemainingSeats.shift()!;
    state.activeSeatNo = nextSeat;
    state.turnNumber += 1;
    return;
  }

  // Normal multiplayer turn progression
  const seats = state.players.map((p) => p.seatNo);
  const idx = seats.indexOf(state.activeSeatNo);
  const nextSeat = seats[(idx + 1) % seats.length];
  if (nextSeat === state.firstPlayerSeatNo) {
    state.round += 1;
  }
  state.activeSeatNo = nextSeat;
  state.turnNumber += 1;
}

// ================= PLACEMENT & ABILITY HELPERS =================

function placeBuildingAndClaimBonuses(
  state: ArkState,
  player: ArkPlayerState,
  kind: ArkBuildingKind,
  variantIndex: number,
  rotation: number,
  flipped: boolean,
  anchor: { q: number; r: number },
  buildUpgraded: boolean,
  events: MatchEventRecord[]
): PlacedBuilding {
  const spec = BUILDING_SPECS[kind];
  if (player.money < spec.cost) {
    throw new Error(
      `Không đủ tiền xây ${spec.nameVi} (cần ${spec.cost}, hiện có ${player.money}).`
    );
  }

  const check = validateBuildingPlacement({
    mapId: player.mapId,
    buildings: player.buildings,
    claimedBonusKeys: player.claimedBonusKeys,
    kind,
    variantIndex,
    rotation,
    flipped,
    anchor,
    buildUpgraded,
  });

  if (!check.valid) {
    throw new Error(check.reason ?? "Vị trí xây không hợp lệ.");
  }

  player.money -= spec.cost;

  const building: PlacedBuilding = {
    id: `bld_${player.seatNo}_${player.buildings.length + 1}_${state.turnNumber}`,
    kind,
    size: spec.size,
    variantIndex,
    rotation,
    flipped,
    anchor,
    cells: check.cells,
    occupantCardIds: [],
    usedCapacity: 0,
    maxCapacity: spec.maxCapacity,
  };
  player.buildings.push(building);

  if (kind === "pavilion") {
    gainAppeal(state, player, 1);
  }

  for (const bonusItem of check.triggeredBonuses) {
    player.claimedBonusKeys.push(bonusItem.key);
    switch (bonusItem.bonus) {
      case "money_5":
        player.money += 5;
        break;
      case "silver_lake_2":
        player.money += 2;
        break;
      case "x_token":
        player.xTokens = Math.min(5, player.xTokens + 1);
        break;
      case "reputation_1":
        gainReputation(state, player, 1, events);
        break;
      case "appeal_2":
      case "tower_appeal_2":
        gainAppeal(state, player, 2);
        break;
      case "conservation_1":
        gainConservation(state, player, 1, events);
        break;
      case "card_snap":
        state.pendingQueue.push({
          type: "snap_display",
          seatNo: player.seatNo,
          maxSlotIndex: getReputationDisplayLimit(player.reputation),
          reason: "Thưởng ô bản đồ: chọn 1 lá từ Hàng Trưng Bày trong tầm Danh Tiếng!",
        });
        break;
    }
  }

  return building;
}

function playSingleAnimal(
  state: ArkState,
  player: ArkPlayerState,
  cardId: string,
  enclosureId: string,
  fromDisplaySlot: number | undefined,
  allowDisplayPlay: boolean,
  events: MatchEventRecord[]
): void {
  const card = getZooCard(cardId);
  if (!card || card.kind !== "animal") {
    throw new Error("Lá bài được chọn không phải Động Vật.");
  }

  if (fromDisplaySlot !== undefined) {
    if (!allowDisplayPlay) {
      throw new Error("Cần thẻ Animals nâng cấp (Mặt II) để chơi trực tiếp từ Hàng Trưng Bày.");
    }
    const maxSlot = getReputationDisplayLimit(player.reputation);
    if (fromDisplaySlot < 0 || fromDisplaySlot > maxSlot) {
      throw new Error("Lá bài nằm ngoài tầm Danh Tiếng trên Hàng Trưng Bày.");
    }
    if (state.displayCardIds[fromDisplaySlot] !== cardId) {
      throw new Error("Lá bài không khớp với ô Hàng Trưng Bày đã chọn.");
    }
  } else {
    if (!player.handCardIds.includes(cardId)) {
      throw new Error("Lá Động Vật không có trên tay bạn.");
    }
  }

  const reqErr = checkRequirements(player, card.requirements, card.reputationReq);
  if (reqErr) throw new Error(reqErr);

  const cost = getAnimalPlayCost(player, card, fromDisplaySlot);
  if (player.money < cost) {
    throw new Error(`Không đủ tiền (cần ${cost}, hiện có ${player.money}).`);
  }

  const enclosure = player.buildings.find((b) => b.id === enclosureId);
  if (!enclosure) {
    throw new Error("Không tìm thấy chuồng đã chọn.");
  }

  const isSpecialFit =
    card.specialEnclosure &&
    enclosure.kind === card.specialEnclosure &&
    enclosure.usedCapacity + (card.specialSlotSize ?? 1) <= enclosure.maxCapacity;

  if (!isSpecialFit) {
    if (!enclosure.kind.startsWith("enclosure_")) {
      throw new Error("Loài này không thể thả vào công trình đặc biệt đã chọn.");
    }
    if (enclosure.occupantCardIds.length > 0) {
      throw new Error("Chuồng này đã có động vật ở.");
    }
    if (enclosure.size < card.enclosureSize) {
      throw new Error(
        `Chuồng quá nhỏ (cần cỡ >= ${card.enclosureSize}, chuồng này cỡ ${enclosure.size}).`
      );
    }
    const ignoreHabitatAdj = player.playedSponsorIds.some((id) => {
      const sp = getZooCard(id);
      return sp?.kind === "sponsor" && sp.passiveKey === "diversity_researcher";
    });
    const adj = getBuildingAdjacencyFlags(player.mapId, enclosure);
    if (!ignoreHabitatAdj && card.needsWaterAdj && !adj.adjacentWater) {
      throw new Error(`${card.nameVi} yêu cầu chuồng nằm cạnh ô Nước.`);
    }
    if (!ignoreHabitatAdj && card.needsRockAdj && !adj.adjacentRock) {
      throw new Error(`${card.nameVi} yêu cầu chuồng nằm cạnh ô Đá.`);
    }
  }

  // Pay cost & remove card from hand or display
  player.money -= cost;
  if (fromDisplaySlot !== undefined) {
    state.displayCardIds[fromDisplaySlot] = null;
    refillDisplay(state, true);
  } else {
    player.handCardIds = player.handCardIds.filter((id) => id !== cardId);
  }

  // House animal
  enclosure.occupantCardIds.push(card.id);
  if (isSpecialFit) {
    enclosure.usedCapacity += card.specialSlotSize ?? 1;
  } else {
    enclosure.usedCapacity = enclosure.maxCapacity;
  }

  const iconsBefore = countPlayerIcons(player);
  player.playedAnimalIds.push(card.id);

  // Base stats
  gainAppeal(state, player, card.appeal);
  if (card.conservation > 0) {
    gainConservation(state, player, card.conservation, events);
  }
  if (card.reputation > 0) {
    gainReputation(state, player, card.reputation, events);
  }

  // Resolve Animal Ability
  resolveAnimalAbility(state, player, card, iconsBefore, events);

  events.push({
    eventType: "animal_played",
    message: `${player.displayName} thả ${card.nameVi} (-${cost} Tiền, +${card.appeal} Sức Hút${card.conservation ? `, +${card.conservation} Bảo Tồn` : ""}).`,
    visibleToSeatNos: "all",
  });
}

function resolveAnimalAbility(
  state: ArkState,
  player: ArkPlayerState,
  card: ArkAnimalCard,
  iconsBefore: Record<ArkIconTag, number>,
  events: MatchEventRecord[]
): void {
  const val = card.abilityValue ?? 1;
  const useInteractive =
    state.config.interactiveEffects && !state.isSolo && state.players.length > 1;

  switch (card.ability) {
    case "none":
      break;
    case "pack": {
      const predCount = iconsBefore.predator + (card.species.includes("predator") ? 1 : 0);
      gainAppeal(state, player, predCount * val);
      break;
    }
    case "flock": {
      const hasMatch = card.species.some((sp) => (iconsBefore[sp] ?? 0) > 0);
      if (hasMatch) {
        gainAppeal(state, player, val);
      }
      break;
    }
    case "sprint": {
      for (let i = 0; i < val; i++) {
        const drawn = drawFromDeck(state, true);
        if (drawn) player.handCardIds.push(drawn);
      }
      break;
    }
    case "hunter": {
      let gained: string | null = null;
      const revealed: string[] = [];
      for (let i = 0; i < val; i++) {
        const d = drawFromDeck(state, true);
        if (!d) break;
        const c = getZooCard(d);
        if (!gained && c?.kind === "animal") {
          gained = d;
        } else {
          revealed.push(d);
        }
      }
      if (gained) player.handCardIds.push(gained);
      state.discardCardIds.push(...revealed);
      break;
    }
    case "snap": {
      state.pendingQueue.push({
        type: "snap_display",
        seatNo: player.seatNo,
        maxSlotIndex: 5,
        reason: `${card.nameVi} (Chộp Nhanh): Chọn miễn phí 1 lá bất kỳ từ Hàng Trưng Bày!`,
      });
      break;
    }
    case "digging": {
      slideAndRefillDisplay(state, 1);
      player.money += val >= 2 ? 3 : 2;
      break;
    }
    case "sun_bathing": {
      player.money += val;
      if (card.id === "an_417") gainAppeal(state, player, 1);
      break;
    }
    case "full_throated": {
      const birdCount = iconsBefore.bird + (card.species.includes("bird") ? 1 : 0);
      player.money += Math.min(6, birdCount * val);
      break;
    }
    case "determine": {
      player.xTokens = Math.min(5, player.xTokens + 1);
      gainReputation(state, player, 1, events);
      break;
    }
    case "extra_money":
      player.money += val;
      break;
    case "extra_appeal":
      gainAppeal(state, player, val);
      break;
    case "extra_conservation":
      gainConservation(state, player, val, events);
      break;
    case "extra_reputation":
      gainReputation(state, player, val, events);
      break;
    case "extra_x_token":
      player.xTokens = Math.min(5, player.xTokens + val);
      break;
    case "pouch": {
      if (player.handCardIds.length > 0) {
        state.pendingQueue.push({
          type: "choose_pouch_cards",
          seatNo: player.seatNo,
          maxCards: val,
        });
      }
      break;
    }
    case "clever": {
      state.pendingQueue.push({
        type: "choose_clever_action",
        seatNo: player.seatNo,
      });
      break;
    }
    case "multiplier_cards":
    case "multiplier_build":
    case "multiplier_animals":
    case "multiplier_sponsors":
    case "multiplier_association": {
      const targetAction = card.ability.replace("multiplier_", "") as ArkActionId;
      const slot = player.actionOrder.find((s) => s.id === targetAction);
      if (slot) slot.multiplierActive = true;
      break;
    }
    case "venom":
    case "constriction":
    case "pilfering":
    case "hypnosis": {
      if (useInteractive) {
        const eligibleOpponents = state.players.filter(
          (o) =>
            o.seatNo !== player.seatNo &&
            (card.ability !== "pilfering" || o.appeal > player.appeal)
        );
        if (eligibleOpponents.length > 0) {
          state.pendingQueue.push({
            type: "choose_interactive_target",
            seatNo: player.seatNo,
            ability: card.ability,
            strength: val,
            cardNameVi: card.nameVi,
          });
          break;
        }
      }
      // Official Solo / Non-interactive fallback
      if (card.ability === "venom") {
        player.money += 2;
        gainAppeal(state, player, 1);
      } else if (card.ability === "constriction") {
        player.xTokens = Math.min(5, player.xTokens + 1);
      } else if (card.ability === "pilfering") {
        player.money += 3;
      } else if (card.ability === "hypnosis") {
        player.xTokens = Math.min(5, player.xTokens + 1);
        player.money += 2;
      }
      break;
    }
  }
}

function playSingleSponsor(
  state: ArkState,
  player: ArkPlayerState,
  cardId: string,
  maxStrength: number,
  fromDisplaySlot: number | undefined,
  allowDisplayPlay: boolean,
  events: MatchEventRecord[]
): ArkSponsorCard {
  const card = getZooCard(cardId);
  if (!card || card.kind !== "sponsor") {
    throw new Error("Lá bài không phải Nhà Tài Trợ.");
  }
  if (card.level > maxStrength) {
    throw new Error(
      `Cần sức mạnh Sponsors >= ${card.level} (hiện còn ${maxStrength}).`
    );
  }

  if (fromDisplaySlot !== undefined) {
    if (!allowDisplayPlay) {
      throw new Error("Cần thẻ Sponsors nâng cấp (Mặt II) để chơi từ Hàng Trưng Bày.");
    }
    const maxSlot = getReputationDisplayLimit(player.reputation);
    if (fromDisplaySlot < 0 || fromDisplaySlot > maxSlot) {
      throw new Error("Lá bài nằm ngoài tầm Danh Tiếng trên Hàng Trưng Bày.");
    }
    if (state.displayCardIds[fromDisplaySlot] !== cardId) {
      throw new Error("Lá bài không khớp với ô Hàng Trưng Bày.");
    }
  } else if (!player.handCardIds.includes(cardId)) {
    throw new Error("Lá Nhà Tài Trợ không có trên tay bạn.");
  }

  const reqErr = checkRequirements(
    player,
    card.requirements,
    card.reputationReq,
    card.requiresUpgradedAction
  );
  if (reqErr) throw new Error(reqErr);

  if (fromDisplaySlot !== undefined) {
    state.displayCardIds[fromDisplaySlot] = null;
    refillDisplay(state, true);
  } else {
    player.handCardIds = player.handCardIds.filter((id) => id !== cardId);
  }

  // Trigger Science Lab passive if player already has Science Lab and this card has science icons
  const scienceInCard = card.icons.filter((i) => i === "science").length;
  if (scienceInCard > 0) {
    const hasScienceLab = player.playedSponsorIds.some((id) => {
      const s = getZooCard(id);
      return s?.kind === "sponsor" && s.passiveKey === "science_appeal";
    });
    if (hasScienceLab) {
      gainAppeal(state, player, scienceInCard * 2);
    }
  }

  player.playedSponsorIds.push(card.id);
  if (card.appeal > 0) gainAppeal(state, player, card.appeal);
  if (card.conservation > 0) gainConservation(state, player, card.conservation, events);
  if (card.reputation > 0) gainReputation(state, player, card.reputation, events);
  if (card.immediateMoney) player.money += card.immediateMoney;
  if (card.immediateXTokens) {
    player.xTokens = Math.min(5, player.xTokens + card.immediateXTokens);
  }
  if (
    card.passiveKey === "immediate_appeal_per_herbivore" ||
    card.passiveKey === "break_money_per_herbivore_tiers"
  ) {
    const herbCount = countPlayerIcons(player).herbivore;
    if (herbCount > 0) {
      gainAppeal(state, player, herbCount);
    }
  }
  if (card.passiveKey === "break_money_per_primate_tiers") {
    const primateCount = countPlayerIcons(player).primate;
    if (primateCount > 0) {
      gainAppeal(state, player, primateCount);
    }
  }
  if (card.passiveKey === "diversity_researcher") {
    const icons = countPlayerIcons(player);
    const waterAndRock = icons.water + icons.rock;
    if (waterAndRock > 0) {
      player.money += waterAndRock * 2;
    }
  }

  events.push({
    eventType: "sponsor_played",
    message: `${player.displayName} kích hoạt Nhà Tài Trợ: ${card.nameVi}.`,
    visibleToSeatNos: "all",
  });

  return card;
}

function evaluateProjectRequirement(
  player: ArkPlayerState,
  proj: ArkConservationProjectCard,
  tierIndex: 0 | 1 | 2,
  releaseAnimalId?: string
): { ok: boolean; error?: string } {
  const tier = proj.tiers[tierIndex];
  if (!tier) return { ok: false, error: "Mức dự án không hợp lệ." };
  const icons = countPlayerIcons(player);

  switch (proj.goalKind) {
    case "continent": {
      const distinct = ALL_CONTINENTS.filter((c) => icons[c] > 0).length;
      return distinct >= tier.requiredCount
        ? { ok: true }
        : {
            ok: false,
            error: `Cần ${tier.requiredCount} lục địa khác nhau (hiện có ${distinct}).`,
          };
    }
    case "habitat_variety": {
      const sp: ArkIconTag[] = [
        "predator",
        "herbivore",
        "bird",
        "reptile",
        "primate",
        "bear",
        "petting",
      ];
      const distinct = sp.filter((s) => icons[s] > 0).length;
      return distinct >= tier.requiredCount
        ? { ok: true }
        : {
            ok: false,
            error: `Cần ${tier.requiredCount} nhóm loài khác nhau (hiện có ${distinct}).`,
          };
    }
    case "species": {
      const count = proj.targetIcon ? icons[proj.targetIcon] : 0;
      return count >= tier.requiredCount
        ? { ok: true }
        : {
            ok: false,
            error: `Cần ${tier.requiredCount} biểu tượng ${proj.targetIcon} (hiện có ${count}).`,
          };
    }
    case "science": {
      return icons.science >= tier.requiredCount
        ? { ok: true }
        : {
            ok: false,
            error: `Cần ${tier.requiredCount} biểu tượng Khoa Học (hiện có ${icons.science}).`,
          };
    }
    case "sponsors_count": {
      return player.playedSponsorIds.length >= tier.requiredCount
        ? { ok: true }
        : {
            ok: false,
            error: `Cần đã chơi ${tier.requiredCount} Nhà Tài Trợ (hiện có ${player.playedSponsorIds.length}).`,
          };
    }
    case "release_continent":
    case "release_species": {
      if (!releaseAnimalId) {
        return { ok: false, error: "Hãy chọn 1 Động Vật trong sở thú để thả về tự nhiên." };
      }
      if (!player.playedAnimalIds.includes(releaseAnimalId)) {
        return { ok: false, error: "Động vật này không có trong sở thú của bạn." };
      }
      const animal = getZooCard(releaseAnimalId);
      if (!animal || animal.kind !== "animal") {
        return { ok: false, error: "Thẻ thả về tự nhiên không hợp lệ." };
      }
      if (animal.enclosureSize < tier.requiredCount) {
        return {
          ok: false,
          error: `Cần thả động vật cỡ chuồng >= ${tier.requiredCount} (đã chọn cỡ ${animal.enclosureSize}).`,
        };
      }
      if (
        proj.goalKind === "release_continent" &&
        proj.targetIcon &&
        !animal.continents.includes(proj.targetIcon as ArkContinent)
      ) {
        return { ok: false, error: "Động vật không đúng lục địa yêu cầu của dự án." };
      }
      if (
        proj.goalKind === "release_species" &&
        proj.targetIcon &&
        !animal.species.includes(proj.targetIcon as ArkAnimalCard["species"][number])
      ) {
        return { ok: false, error: "Động vật không đúng nhóm loài yêu cầu của dự án." };
      }
      return { ok: true };
    }
  }
}

// ================= MAIN CARTRIDGE =================

export const arkNovaCartridge: GameCartridge<
  ArkConfig,
  ArkState,
  ArkCommand,
  ArkPlayerView
> = {
  cartridgeId: "ark-nova",
  title: "Ark Nova",
  subtitle: "1–4 Người Chơi • Xây Sở Thú & Bảo Tồn • Solo 27 Lượt + Bot AI",
  description:
    "Quy hoạch sở thú lục giác hiện đại, nâng cấp 5 thẻ Hành Động, nuôi 60+ loài động vật, chiêu mộ Nhà Tài Trợ và dẫn đầu các dự án Bảo Tồn toàn cầu.",
  minSeats: 1,
  maxSeats: 4,
  available: true,

  defaultConfig(seatCount: number): ArkConfig {
    return {
      mapSelection: seatCount <= 1 ? "map_a" : "random_asymmetric",
      setupMode: "standard",
      interactiveEffects: seatCount > 1,
      soloDifficulty: "standard",
      turnTimerSeconds: null,
    };
  },

  validateConfig(config: ArkConfig, seatCount: number) {
    if (seatCount < 1 || seatCount > 4) {
      return {
        valid: false,
        error: "Ark Nova hỗ trợ từ 1 đến 4 người chơi.",
      };
    }
    if (config.setupMode === "draft" && seatCount < 2) {
      return {
        valid: false,
        error: "Chế độ BGA Draft yêu cầu từ 2 người chơi trở lên.",
      };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const rand = rng ?? Math.random;
    const isSolo = seats.length === 1;
    const normalizedConfig: ArkConfig = {
      mapSelection: config?.mapSelection ?? (isSolo ? "map_a" : "random_asymmetric"),
      setupMode: isSolo ? "standard" : (config?.setupMode ?? "standard"),
      interactiveEffects: isSolo ? false : (config?.interactiveEffects ?? true),
      soloDifficulty: config?.soloDifficulty ?? "standard",
      turnTimerSeconds: config?.turnTimerSeconds ?? null,
    };

    const baseProjects = shuffleWithRng(
      ARK_PROJECT_CARDS.filter((p) => p.isBaseProject),
      rand
    );
    const handProjects = ARK_PROJECT_CARDS.filter((p) => !p.isBaseProject);
    const activeProjectCount = seats.length >= 4 ? 4 : 3;
    const activeBaseProjects = baseProjects.slice(0, activeProjectCount);

    const zooDeck = shuffleWithRng(
      [
        ...ARK_ANIMAL_CARDS.map((c) => c.id),
        ...ARK_SPONSOR_CARDS.map((c) => c.id),
        ...handProjects.map((c) => c.id),
      ],
      rand
    );

    const finalScoringDeck = shuffleWithRng(
      ARK_FINAL_SCORING_CARDS.map((c) => c.id),
      rand
    );

    const shuffledMaps = shuffleWithRng([...ASYMMETRIC_MAPS], rand);

    const firstIdx = isSolo ? 0 : Math.floor(rand() * seats.length);
    const firstPlayerSeatNo = seats[firstIdx].seatNo;

    const players: ArkPlayerState[] = seats.map((s, idx) => {
      const assignedMap: ArkMapId =
        normalizedConfig.mapSelection === "random_asymmetric"
          ? shuffledMaps[idx % shuffledMaps.length]
          : normalizedConfig.mapSelection;

      // Official Ark Nova action card setup: Animals ALWAYS starts in Slot 1; other 4 shuffled in Slots 2..5
      const otherActions = shuffleWithRng<ArkActionId>(
        ["cards", "build", "sponsors", "association"],
        rand
      );
      const actionOrder: ArkActionSlotState[] = (
        ["animals", ...otherActions] as ArkActionId[]
      ).map((id) => ({
        id,
        upgraded: false,
        venomTokens: 0,
        constrictionTokens: 0,
        multiplierActive: false,
      }));

      const turnOrderOffset =
        (idx - firstIdx + seats.length) % seats.length;
      const initialAppeal = isSolo
        ? normalizedConfig.soloDifficulty === "hard"
          ? 10
          : 20
        : turnOrderOffset; // Official multiplayer starting Appeal: 0, 1, 2, 3 relative to random first player

      const fsCards = [
        finalScoringDeck.shift()!,
        finalScoringDeck.shift()!,
      ].filter(Boolean);

      const dealCount = normalizedConfig.setupMode === "draft" ? 4 : 8;
      const pendingCards: string[] = [];
      for (let k = 0; k < dealCount; k++) {
        const c = zooDeck.shift();
        if (c) pendingCards.push(c);
      }

      return {
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        mapId: assignedMap,
        money: 25,
        appeal: initialAppeal,
        conservation: 0,
        reputation: 1,
        xTokens: isSolo ? 1 : 0,
        workersTotal: 1,
        workersAvailable: 1,
        handLimit: 3,
        breakMoneyBonus: 0,
        actionOrder,
        handCardIds: [],
        finalScoringCardIds: fsCards,
        playedAnimalIds: [],
        playedSponsorIds: [],
        releasedAnimalIds: [],
        partnerZoos: [],
        universities: [],
        buildings: [],
        claimedBonusKeys: [],
        claimedConservationMilestones: [],
        claimedReputationMilestones: [],
        donationsMade: 0,
        setupPendingCardIds: pendingCards,
        setupKeptCardIds: [],
        setupReady: false,
        breakDiscardNeeded: 0,
      };
    });

    const displayCardIds: (string | null)[] = [];
    for (let i = 0; i < 6; i++) {
      displayCardIds.push(zooDeck.shift() ?? null);
    }

    const breakMax = getBreakTrackLength(seats.length);
    const soloBreakSchedule = [7, 6, 5, 4, 3, 2];

    const state: ArkState = {
      config: normalizedConfig,
      phase:
        normalizedConfig.setupMode === "draft" ? "setup_draft" : "setup_keep",
      round: 1,
      turnNumber: 1,
      activeSeatNo: firstPlayerSeatNo,
      firstPlayerSeatNo,
      players,
      displayCardIds,
      deckCardIds: zooDeck,
      discardCardIds: [],
      breakMax,
      breakRemaining: breakMax,
      breakCount: 0,
      association: {
        partnerZoosAvailable: [...ALL_CONTINENTS],
        universitiesAvailable: [...ALL_UNIVERSITIES],
        donationsCount: 0,
        activeProjects: activeBaseProjects.map((p) => ({
          cardId: p.id,
          tierOwners: [null, null, null],
        })),
        workerPlacements: {
          reputation: [],
          partnerZoo: [],
          university: [],
          conservation: [],
          donation: [],
        },
      },
      availableConservationRewards: [...ALL_CONSERVATION_REWARDS],
      pendingQueue: [],
      draftRound: 1,
      draftPassStep: 0,
      endgameTriggeredBySeatNo: null,
      finalTurnsRemainingSeats: [],
      isSolo,
      soloTurnsRemaining: isSolo ? 27 : 0,
      soloBreakSchedule: isSolo ? [...soloBreakSchedule] : [],
      soloTurnsInCycle: 0,
      turnUndoStack: [],
      undoLocked: false,
      rngSeed: Math.floor(rand() * 2_000_000_000) || 424242,
      finalScores: null,
      winnerSeatNos: [],
      lastActionSummary:
        normalizedConfig.setupMode === "draft"
          ? "Bắt đầu BGA Draft: chọn 1 trong 4 lá bài rồi chuyền phần còn lại!"
          : "Giai đoạn Khởi Đầu: mỗi người chơi chọn giữ lại đúng 4 trong 8 lá bài.",
    };

    const deadline = normalizedConfig.turnTimerSeconds
      ? nowMs + normalizedConfig.turnTimerSeconds * 1000
      : null;

    return {
      state,
      events: [
        {
          eventType: "match_started",
          message: isSolo
            ? `🌿 Bắt đầu Ark Nova Solo (27 lượt, mức ${normalizedConfig.soloDifficulty === "hard" ? "Khó — Appeal 10" : "Thường — Appeal 20"})!`
            : `🌿 Bắt đầu ván đấu Ark Nova (${seats.length} người chơi)!`,
          visibleToSeatNos: "all",
        },
      ],
      phaseDeadlineMs: deadline,
    };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    const state = cloneState(prevState);
    const events: MatchEventRecord[] = [];
    const player = state.players.find((p) => p.seatNo === actorSeatNo);
    if (!player) {
      throw new Error("Không tìm thấy người chơi trong ván.");
    }

    const computeDeadline = () =>
      state.phase === "finished" || !state.config.turnTimerSeconds
        ? null
        : nowMs + state.config.turnTimerSeconds * 1000;

    // 1. SETUP KEEP PHASE (simultaneous)
    if (state.phase === "setup_keep") {
      if (command.type !== "SETUP_KEEP_CARDS") {
        throw new Error("Hãy chọn giữ đúng 4 lá bài khởi đầu.");
      }
      if (player.setupReady) {
        throw new Error("Bạn đã hoàn tất chọn bài khởi đầu.");
      }
      const uniqueIds = Array.from(new Set(command.cardIds));
      if (uniqueIds.length !== 4) {
        throw new Error("Bạn phải chọn giữ đúng 4 lá bài.");
      }
      for (const id of uniqueIds) {
        if (!player.setupPendingCardIds.includes(id)) {
          throw new Error("Có lá bài không nằm trong 8 lá được chia.");
        }
      }
      const discarded = player.setupPendingCardIds.filter(
        (id) => !uniqueIds.includes(id)
      );
      player.handCardIds = [...uniqueIds];
      state.discardCardIds.push(...discarded);
      player.setupPendingCardIds = [];
      player.setupReady = true;

      if (state.players.every((p) => p.setupReady)) {
        state.phase = "playing";
        state.lastActionSummary = `Mọi người đã chọn bài xong — Lượt của ${state.players[0].displayName}!`;
        events.push({
          eventType: "setup_complete",
          message: state.lastActionSummary,
          visibleToSeatNos: "all",
        });
      }
      return { state, events, phaseDeadlineMs: computeDeadline() };
    }

    // 2. SETUP DRAFT PHASE (BGA 4+4)
    if (state.phase === "setup_draft") {
      if (command.type !== "SETUP_DRAFT_PICK") {
        throw new Error("Hãy chọn 1 lá bài để draft.");
      }
      if (player.setupReady) {
        throw new Error("Bạn đã chọn bài cho vòng chuyền này, đang chờ người khác.");
      }
      if (!player.setupPendingCardIds.includes(command.cardId)) {
        throw new Error("Lá bài không có trong gói draft hiện tại của bạn.");
      }

      player.setupPendingCardIds = player.setupPendingCardIds.filter(
        (id) => id !== command.cardId
      );
      player.setupKeptCardIds.push(command.cardId);
      player.setupReady = true;

      if (state.players.every((p) => p.setupReady)) {
        state.draftPassStep += 1;
        // In each 4-card pack, players pick 2 cards (4 -> pass 3 -> pick 2nd -> discard remaining 2)
        if (state.draftPassStep < 2) {
          // Pass remaining packs clockwise (round 1) or counter-clockwise (round 2)
          const packs = state.players.map((p) => p.setupPendingCardIds);
          const n = state.players.length;
          for (let i = 0; i < n; i++) {
            const srcIdx =
              state.draftRound === 1 ? (i - 1 + n) % n : (i + 1) % n;
            state.players[i].setupPendingCardIds = packs[srcIdx];
            state.players[i].setupReady = false;
          }
        } else {
          // Discard leftover 2 cards per player from this pack
          for (const p of state.players) {
            state.discardCardIds.push(...p.setupPendingCardIds);
            p.setupPendingCardIds = [];
            p.setupReady = false;
          }
          if (state.draftRound === 1) {
            state.draftRound = 2;
            state.draftPassStep = 0;
            for (const p of state.players) {
              for (let k = 0; k < 4; k++) {
                const c = drawFromDeck(state, false);
                if (c) p.setupPendingCardIds.push(c);
              }
            }
          } else {
            // Done both 4-card packs => each player kept 4 cards!
            for (const p of state.players) {
              p.handCardIds = [...p.setupKeptCardIds];
              p.setupKeptCardIds = [];
              p.setupReady = true;
            }
            state.phase = "playing";
            state.lastActionSummary = `Hoàn tất BGA Draft — Lượt của ${state.players[0].displayName}!`;
            events.push({
              eventType: "setup_complete",
              message: state.lastActionSummary,
              visibleToSeatNos: "all",
            });
          }
        }
      }
      return { state, events, phaseDeadlineMs: computeDeadline() };
    }

    // 3. SIMULTANEOUS COFFEE BREAK DISCARD PHASE
    if (state.phase === "break_discard") {
      if (command.type !== "BREAK_DISCARD") {
        throw new Error("Đang trong Nghỉ Giải Lao: hãy chọn bài để bỏ về giới hạn tay.");
      }
      if (player.breakDiscardNeeded <= 0) {
        throw new Error("Bạn không cần bỏ thêm bài trong kỳ Nghỉ này.");
      }
      const uniqueIds = Array.from(new Set(command.cardIds));
      if (uniqueIds.length !== player.breakDiscardNeeded) {
        throw new Error(`Bạn cần bỏ đúng ${player.breakDiscardNeeded} lá bài.`);
      }
      for (const id of uniqueIds) {
        if (!player.handCardIds.includes(id)) {
          throw new Error("Có lá bài không có trên tay bạn.");
        }
      }
      player.handCardIds = player.handCardIds.filter(
        (id) => !uniqueIds.includes(id)
      );
      state.discardCardIds.push(...uniqueIds);
      player.breakDiscardNeeded = 0;

      if (state.players.every((p) => p.breakDiscardNeeded === 0)) {
        executeBreakResolution(state, events);
        state.phase = "playing";
        // After break completes, advance to next player's turn (in multiplayer)
        if (!state.isSolo) {
          advanceTurnIfNoPending(state, events);
        }
      }
      return { state, events, phaseDeadlineMs: computeDeadline() };
    }

    if (state.phase !== "playing") {
      throw new Error("Ván đấu đã kết thúc.");
    }

    // 4. STEP-BY-STEP UNDO (within active player's turn)
    if (command.type === "UNDO_STEP") {
      if (actorSeatNo !== state.activeSeatNo) {
        throw new Error("Chỉ người đang đi lượt mới có thể Hoàn Tác (Undo).");
      }
      if (state.undoLocked || state.turnUndoStack.length === 0) {
        throw new Error(
          "Không thể Hoàn Tác (đã lật thông tin ẩn hoặc chưa thực hiện bước nào trong lượt)."
        );
      }
      const snap = state.turnUndoStack.pop()!;
      state.players = snap.players;
      state.displayCardIds = snap.displayCardIds;
      state.deckCardIds = snap.deckCardIds;
      state.discardCardIds = snap.discardCardIds;
      state.breakRemaining = snap.breakRemaining;
      state.association = snap.association;
      state.availableConservationRewards = snap.availableConservationRewards;
      state.pendingQueue = snap.pendingQueue;
      state.endgameTriggeredBySeatNo = snap.endgameTriggeredBySeatNo;
      state.finalTurnsRemainingSeats = snap.finalTurnsRemainingSeats;
      state.soloTurnsRemaining = snap.soloTurnsRemaining;
      state.soloBreakSchedule = snap.soloBreakSchedule;
      state.soloTurnsInCycle = snap.soloTurnsInCycle;
      state.lastActionSummary = `${player.displayName} đã Hoàn Tác (Undo) bước vừa rồi.`;
      return { state, events, phaseDeadlineMs: computeDeadline() };
    }

    // 5. PENDING QUEUE SUB-DECISIONS
    if (state.pendingQueue.length > 0) {
      const activePending = state.pendingQueue[0];
      if (activePending.seatNo !== actorSeatNo) {
        throw new Error("Đang chờ người chơi khác hoàn tất lựa chọn phụ.");
      }

      captureUndoSnapshot(state);

      switch (activePending.type) {
        case "discard_cards": {
          if (command.type !== "RESOLVE_DISCARD") {
            throw new Error(`Hãy chọn bỏ ${activePending.count} lá bài.`);
          }
          const unique = Array.from(new Set(command.cardIds));
          const needed = Math.min(activePending.count, player.handCardIds.length);
          if (unique.length !== needed) {
            throw new Error(`Bạn cần chọn bỏ đúng ${needed} lá bài.`);
          }
          for (const id of unique) {
            if (!player.handCardIds.includes(id)) {
              throw new Error("Lá bài không có trên tay bạn.");
            }
          }
          player.handCardIds = player.handCardIds.filter(
            (id) => !unique.includes(id)
          );
          state.discardCardIds.push(...unique);
          state.pendingQueue.shift();
          break;
        }

        case "snap_display": {
          if (command.type !== "RESOLVE_SNAP_DISPLAY") {
            throw new Error("Hãy chọn 1 lá bài từ Hàng Trưng Bày.");
          }
          if (command.displaySlotIndex === -1) {
            const top = drawFromDeck(state, true);
            if (top) player.handCardIds.push(top);
          } else {
            const slotIdx = command.displaySlotIndex;
            if (slotIdx < 0 || slotIdx > activePending.maxSlotIndex) {
              throw new Error("Ô Hàng Trưng Bày nằm ngoài phạm vi cho phép.");
            }
            const taken = state.displayCardIds[slotIdx];
            if (!taken) {
              throw new Error("Ô Hàng Trưng Bày đang trống.");
            }
            state.displayCardIds[slotIdx] = null;
            player.handCardIds.push(taken);
            refillDisplay(state, true);
          }
          state.pendingQueue.shift();
          break;
        }

        case "choose_conservation_reward": {
          if (command.type !== "RESOLVE_CONSERVATION_REWARD") {
            throw new Error("Hãy chọn 1 Phần Thưởng Bảo Tồn.");
          }
          if (
            !state.availableConservationRewards.includes(command.rewardId)
          ) {
            throw new Error("Phần thưởng này đã có người khác nhận.");
          }
          state.availableConservationRewards =
            state.availableConservationRewards.filter(
              (r) => r !== command.rewardId
            );
          state.pendingQueue.shift();

          switch (command.rewardId) {
            case "upgrade_action":
              if (player.actionOrder.some((a) => !a.upgraded)) {
                state.pendingQueue.unshift({
                  type: "choose_upgrade_action",
                  seatNo: player.seatNo,
                  reason: "Thưởng Bảo Tồn: chọn 1 thẻ Hành Động để nâng cấp!",
                });
              }
              break;
            case "extra_worker":
              player.workersTotal += 1;
              player.workersAvailable += 1;
              break;
            case "partner_zoo_free":
              if (
                state.association.partnerZoosAvailable.some(
                  (c) => !player.partnerZoos.includes(c)
                )
              ) {
                state.pendingQueue.unshift({
                  type: "choose_partner_zoo_free",
                  seatNo: player.seatNo,
                  reason: "Thưởng Bảo Tồn: chọn miễn phí 1 Sở Thú Đối Tác!",
                });
              }
              break;
            case "snap_free":
              state.pendingQueue.unshift({
                type: "snap_display",
                seatNo: player.seatNo,
                maxSlotIndex: 5,
                reason: "Thưởng Bảo Tồn: lấy miễn phí 1 lá bất kỳ từ Display!",
              });
              break;
            case "money_5_per_break":
              player.breakMoneyBonus += 5;
              break;
            case "x_token_3":
              player.xTokens = Math.min(5, player.xTokens + 3);
              break;
            case "money_12":
              player.money += 12;
              break;
          }
          break;
        }

        case "choose_upgrade_action": {
          if (command.type !== "RESOLVE_UPGRADE_ACTION") {
            throw new Error("Hãy chọn 1 thẻ Hành Động để nâng cấp lên Mặt II.");
          }
          const slot = player.actionOrder.find((s) => s.id === command.actionId);
          if (!slot || slot.upgraded) {
            throw new Error("Thẻ Hành Động này đã được nâng cấp rồi.");
          }
          slot.upgraded = true;
          state.pendingQueue.shift();
          events.push({
            eventType: "action_upgraded",
            message: `${player.displayName} nâng cấp thẻ ${command.actionId.toUpperCase()} lên Mặt II!`,
            visibleToSeatNos: "all",
          });
          break;
        }

        case "choose_partner_zoo_free": {
          if (command.type === "FINISH_MULTI_STEP") {
            state.pendingQueue.shift();
            break;
          }
          if (command.type !== "RESOLVE_PARTNER_ZOO_FREE") {
            throw new Error("Hãy chọn 1 Sở Thú Đối Tác miễn phí.");
          }
          if (!state.association.partnerZoosAvailable.includes(command.continent)) {
            throw new Error("Sở Thú Đối Tác lục địa này không còn trống.");
          }
          if (player.partnerZoos.includes(command.continent)) {
            throw new Error("Bạn đã liên kết với Sở Thú Đối Tác lục địa này.");
          }
          player.partnerZoos.push(command.continent);
          state.pendingQueue.shift();
          break;
        }

        case "discard_final_scoring": {
          if (command.type !== "RESOLVE_DISCARD_FINAL_SCORING") {
            throw new Error("Hãy chọn bỏ 1 lá Tính Điểm Cuối Ván.");
          }
          if (!player.finalScoringCardIds.includes(command.discardCardId)) {
            throw new Error("Lá Tính Điểm Cuối Ván không hợp lệ.");
          }
          player.finalScoringCardIds = player.finalScoringCardIds.filter(
            (id) => id !== command.discardCardId
          );
          state.pendingQueue.shift();
          break;
        }

        case "choose_interactive_target": {
          if (command.type === "FINISH_MULTI_STEP") {
            state.pendingQueue.shift();
            break;
          }
          if (command.type !== "RESOLVE_INTERACTIVE_TARGET") {
            throw new Error("Hãy chọn đối thủ cho kỹ năng tương tác.");
          }
          const target = state.players.find(
            (p) => p.seatNo === command.targetSeatNo && p.seatNo !== player.seatNo
          );
          if (!target) {
            throw new Error("Đối thủ không hợp lệ.");
          }

          if (activePending.ability === "venom") {
            const tSlot =
              target.actionOrder.find((s) => s.id === command.targetActionId) ??
              target.actionOrder[target.actionOrder.length - 1];
            tSlot.venomTokens += 1;
            events.push({
              eventType: "interactive_venom",
              message: `☠️ ${player.displayName} gắn Nọc Độc lên thẻ ${tSlot.id.toUpperCase()} của ${target.displayName}!`,
              visibleToSeatNos: "all",
            });
          } else if (activePending.ability === "constriction") {
            const tSlot =
              target.actionOrder.find((s) => s.id === command.targetActionId) ??
              target.actionOrder[target.actionOrder.length - 1];
            tSlot.constrictionTokens += 1;
            events.push({
              eventType: "interactive_constriction",
              message: `🐍 ${player.displayName} Siết Chặt thẻ ${tSlot.id.toUpperCase()} của ${target.displayName} (-2 sức mạnh)!`,
              visibleToSeatNos: "all",
            });
          } else if (activePending.ability === "pilfering") {
            if (target.appeal <= player.appeal) {
              throw new Error("Chỉ có thể Trộm Vặt đối thủ có Sức Hút cao hơn bạn.");
            }
            if (
              command.pilferMode === "card" &&
              target.handCardIds.length > 0
            ) {
              state.undoLocked = true;
              state.turnUndoStack = [];
              const rIdx = Math.floor(
                nextRng(state) * target.handCardIds.length
              );
              const [stolen] = target.handCardIds.splice(rIdx, 1);
              if (stolen) player.handCardIds.push(stolen);
              events.push({
                eventType: "interactive_pilfer",
                message: `🦝 ${player.displayName} trộm ngẫu nhiên 1 lá bài từ tay ${target.displayName}!`,
                visibleToSeatNos: "all",
              });
            } else {
              const stolenMoney = Math.min(target.money, activePending.strength);
              target.money -= stolenMoney;
              player.money += stolenMoney;
              events.push({
                eventType: "interactive_pilfer",
                message: `🦝 ${player.displayName} trộm ${stolenMoney} Tiền từ ${target.displayName}!`,
                visibleToSeatNos: "all",
              });
            }
          } else if (activePending.ability === "hypnosis") {
            const tIdx = target.actionOrder.findIndex(
              (s) => s.id === command.targetActionId
            );
            const bonusStr = tIdx >= 0 ? tIdx + 1 : 3;
            player.money += bonusStr;
            player.xTokens = Math.min(5, player.xTokens + 1);
            events.push({
              eventType: "interactive_hypnosis",
              message: `🌀 ${player.displayName} Thôi Miên thẻ hành động của ${target.displayName}, nhận +${bonusStr} Tiền & +1 X-Token!`,
              visibleToSeatNos: "all",
            });
          }

          state.pendingQueue.shift();
          break;
        }

        case "choose_pouch_cards": {
          if (command.type === "FINISH_MULTI_STEP") {
            state.pendingQueue.shift();
            break;
          }
          if (command.type !== "RESOLVE_POUCH") {
            throw new Error("Hãy chọn tối đa số lá để nhét vào Túi Bụng (hoặc bỏ qua).");
          }
          const unique = Array.from(new Set(command.cardIds));
          if (unique.length > activePending.maxCards) {
            throw new Error(`Chỉ được nhét tối đa ${activePending.maxCards} lá.`);
          }
          for (const id of unique) {
            if (!player.handCardIds.includes(id)) {
              throw new Error("Có lá bài không có trên tay bạn.");
            }
          }
          player.handCardIds = player.handCardIds.filter(
            (id) => !unique.includes(id)
          );
          state.discardCardIds.push(...unique);
          gainAppeal(state, player, unique.length * 2);
          state.pendingQueue.shift();
          break;
        }

        case "choose_clever_action": {
          if (command.type === "FINISH_MULTI_STEP") {
            state.pendingQueue.shift();
            break;
          }
          if (command.type !== "RESOLVE_CLEVER") {
            throw new Error("Hãy chọn 1 thẻ Hành Động chuyển về ô số 1.");
          }
          moveActionToSlot1(player, command.actionId);
          state.pendingQueue.shift();
          break;
        }

        case "continue_build": {
          if (command.type === "FINISH_MULTI_STEP") {
            state.pendingQueue.shift();
            break;
          }
          if (command.type !== "CONTINUE_BUILD_PLACE") {
            throw new Error("Hãy đặt thêm công trình hoặc bấm Kết thúc Xây Dựng.");
          }
          if (activePending.alreadyBuiltKinds.includes(command.buildingKind)) {
            throw new Error("Mỗi loại công trình chỉ được xây 1 lần trong cùng lượt Build II.");
          }
          const spec = BUILDING_SPECS[command.buildingKind];
          if (spec.size > activePending.remainingSize) {
            throw new Error(
              `Vượt sức mạnh xây dựng còn lại (${activePending.remainingSize}).`
            );
          }
          placeBuildingAndClaimBonuses(
            state,
            player,
            command.buildingKind,
            command.variantIndex,
            command.rotation,
            command.flipped,
            command.anchor,
            true,
            events
          );
          const nextRemaining = activePending.remainingSize - spec.size;
          const nextKinds = [
            ...activePending.alreadyBuiltKinds,
            command.buildingKind,
          ];
          state.pendingQueue.shift();
          if (nextRemaining > 0 && player.money >= 2) {
            state.pendingQueue.push({
              type: "continue_build",
              seatNo: player.seatNo,
              remainingSize: nextRemaining,
              alreadyBuiltKinds: nextKinds,
            });
          }
          break;
        }

        case "continue_animals": {
          if (command.type === "FINISH_MULTI_STEP") {
            state.pendingQueue.shift();
            break;
          }
          if (command.type !== "CONTINUE_ANIMALS_PLAY") {
            throw new Error("Hãy thả thêm Động Vật thứ 2 hoặc bấm Kết thúc.");
          }
          const animUpgraded = Boolean(
            player.actionOrder.find((s) => s.id === "animals")?.upgraded
          );
          state.pendingQueue.shift();
          playSingleAnimal(
            state,
            player,
            command.cardId,
            command.enclosureId,
            command.fromDisplaySlot,
            animUpgraded,
            events
          );
          if (activePending.remainingPlays > 1) {
            state.pendingQueue.push({
              type: "continue_animals",
              seatNo: player.seatNo,
              remainingPlays: activePending.remainingPlays - 1,
            });
          }
          break;
        }

        case "continue_sponsors": {
          if (command.type === "FINISH_MULTI_STEP") {
            state.pendingQueue.shift();
            break;
          }
          if (command.type !== "CONTINUE_SPONSORS_PLAY") {
            throw new Error("Hãy chơi thêm Nhà Tài Trợ hoặc bấm Kết thúc.");
          }
          state.pendingQueue.shift();
          const played = playSingleSponsor(
            state,
            player,
            command.cardId,
            activePending.remainingStrength,
            command.fromDisplaySlot,
            true,
            events
          );
          const left = activePending.remainingStrength - played.level;
          if (left > 0) {
            state.pendingQueue.push({
              type: "continue_sponsors",
              seatNo: player.seatNo,
              remainingStrength: left,
            });
          }
          break;
        }
      }

      advanceTurnIfNoPending(state, events);
      return { state, events, phaseDeadlineMs: computeDeadline() };
    }

    // 6. MAIN TURN ACTION (activeSeatNo only)
    if (actorSeatNo !== state.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    captureUndoSnapshot(state);

    switch (command.type) {
      case "TAKE_X_TOKEN": {
        const idx = player.actionOrder.findIndex(
          (s) => s.id === command.actionId
        );
        if (idx <= 0) {
          throw new Error("Hãy chọn 1 thẻ Hành Động từ ô 2–5 để đổi lấy X-Token.");
        }
        moveActionToSlot1(player, command.actionId);
        player.xTokens = Math.min(5, player.xTokens + 1);
        state.lastActionSummary = `${player.displayName} chuyển thẻ ${command.actionId.toUpperCase()} về ô 1 và nhận +1 X-Token.`;
        events.push({
          eventType: "take_x_token",
          message: state.lastActionSummary,
          visibleToSeatNos: "all",
        });
        break;
      }

      case "ACTION_CARDS": {
        const { effectiveStrength, upgraded } = consumeActionCardWithModifiers(
          player,
          "cards",
          command.xTokensSpent ?? 0,
          events
        );

        // Cards action advances Break token by 2 in multiplayer
        if (!state.isSolo) {
          state.breakRemaining = Math.max(0, state.breakRemaining - 2);
        }

        if (command.mode === "snap") {
          const minSnapStr = upgraded ? 3 : 5;
          if (effectiveStrength < minSnapStr) {
            throw new Error(
              `Cần sức mạnh Cards >= ${minSnapStr} để Chộp Nhanh (Snap) từ Display.`
            );
          }
          const slotIdx = command.displaySlotIndex ?? 0;
          if (slotIdx < 0 || slotIdx > 5) {
            throw new Error("Ô Display không hợp lệ.");
          }
          const taken = state.displayCardIds[slotIdx];
          if (!taken) throw new Error("Ô Display đang trống.");
          state.displayCardIds[slotIdx] = null;
          player.handCardIds.push(taken);
          refillDisplay(state, true);
          state.lastActionSummary = `${player.displayName} dùng Cards (${effectiveStrength}) Chộp Nhanh 1 lá từ Hàng Trưng Bày.`;
        } else {
          // Draw table (Side I vs Side II)
          let drawCount = 1;
          let discardCount = 0;
          if (!upgraded) {
            if (effectiveStrength === 1) {
              drawCount = 1;
              discardCount = 1;
            } else if (effectiveStrength === 2) {
              drawCount = 1;
              discardCount = 0;
            } else if (effectiveStrength === 3) {
              drawCount = 2;
              discardCount = 1;
            } else if (effectiveStrength === 4) {
              drawCount = 2;
              discardCount = 0;
            } else {
              drawCount = 3;
              discardCount = 1;
            }
          } else {
            if (effectiveStrength === 1) {
              drawCount = 1;
              discardCount = 0;
            } else if (effectiveStrength === 2) {
              drawCount = 2;
              discardCount = 1;
            } else if (effectiveStrength === 3) {
              drawCount = 2;
              discardCount = 0;
            } else if (effectiveStrength === 4) {
              drawCount = 3;
              discardCount = 1;
            } else {
              drawCount = 4;
              discardCount = 1;
            }
          }

          const displayPicks = Array.from(
            new Set(command.drawFromDisplaySlots ?? [])
          ).slice(0, drawCount);
          const maxRepSlot = getReputationDisplayLimit(player.reputation);
          let drawnSoFar = 0;

          if (displayPicks.length > 0 && (upgraded || effectiveStrength >= 5)) {
            for (const slotIdx of displayPicks) {
              if (slotIdx < 0 || slotIdx > maxRepSlot) {
                throw new Error("Ô Display vượt quá tầm Danh Tiếng của bạn.");
              }
              const cardId = state.displayCardIds[slotIdx];
              if (cardId) {
                state.displayCardIds[slotIdx] = null;
                player.handCardIds.push(cardId);
                drawnSoFar++;
              }
            }
            refillDisplay(state, true);
          }

          while (drawnSoFar < drawCount) {
            const top = drawFromDeck(state, true);
            if (!top) break;
            player.handCardIds.push(top);
            drawnSoFar++;
          }

          if (discardCount > 0 && player.handCardIds.length > 0) {
            state.pendingQueue.push({
              type: "discard_cards",
              seatNo: player.seatNo,
              count: discardCount,
              reason: `Hành động Cards: chọn bỏ ${discardCount} lá từ tay.`,
            });
          }

          state.lastActionSummary = `${player.displayName} dùng Cards (${effectiveStrength}) rút ${drawnSoFar} lá bài${discardCount ? ` (bỏ ${discardCount})` : ""}.`;
        }

        events.push({
          eventType: "action_cards",
          message: state.lastActionSummary,
          visibleToSeatNos: "all",
        });
        break;
      }

      case "ACTION_BUILD": {
        const { effectiveStrength, upgraded } = consumeActionCardWithModifiers(
          player,
          "build",
          command.xTokensSpent ?? 0,
          events
        );
        const spec = BUILDING_SPECS[command.buildingKind];
        if (spec.size > effectiveStrength) {
          throw new Error(
            `Cần sức mạnh Build >= ${spec.size} để xây ${spec.nameVi} (hiện có ${effectiveStrength}).`
          );
        }

        placeBuildingAndClaimBonuses(
          state,
          player,
          command.buildingKind,
          command.variantIndex,
          command.rotation,
          command.flipped,
          command.anchor,
          upgraded,
          events
        );

        const remainingSize = effectiveStrength - spec.size;
        if (upgraded && remainingSize > 0 && player.money >= 2) {
          state.pendingQueue.push({
            type: "continue_build",
            seatNo: player.seatNo,
            remainingSize,
            alreadyBuiltKinds: [command.buildingKind],
          });
        }

        state.lastActionSummary = `${player.displayName} xây ${spec.nameVi} (cỡ ${spec.size}, -${spec.cost} Tiền).`;
        events.push({
          eventType: "action_build",
          message: state.lastActionSummary,
          visibleToSeatNos: "all",
        });
        break;
      }

      case "ACTION_ANIMALS": {
        const { effectiveStrength, upgraded } = consumeActionCardWithModifiers(
          player,
          "animals",
          command.xTokensSpent ?? 0,
          events
        );
        if (effectiveStrength < 2 && !upgraded) {
          throw new Error("Thẻ Animals Mặt I cần sức mạnh >= 2 để thả động vật.");
        }
        const maxPlays = upgraded
          ? effectiveStrength >= 4
            ? 2
            : 1
          : effectiveStrength >= 5
            ? 2
            : 1;

        if (upgraded && effectiveStrength >= 5) {
          gainReputation(state, player, 1, events);
        }

        playSingleAnimal(
          state,
          player,
          command.cardId,
          command.enclosureId,
          command.fromDisplaySlot,
          upgraded,
          events
        );

        if (maxPlays > 1) {
          state.pendingQueue.push({
            type: "continue_animals",
            seatNo: player.seatNo,
            remainingPlays: maxPlays - 1,
          });
        }

        state.lastActionSummary = `${player.displayName} thực hiện hành động Animals (sức mạnh ${effectiveStrength}).`;
        break;
      }

      case "ACTION_SPONSORS": {
        const { effectiveStrength, upgraded } = consumeActionCardWithModifiers(
          player,
          "sponsors",
          command.xTokensSpent ?? 0,
          events
        );

        if (command.mode === "break") {
          const moneyGain = upgraded
            ? effectiveStrength * 2
            : effectiveStrength;
          player.money += moneyGain;
          if (!state.isSolo) {
            state.breakRemaining = Math.max(
              0,
              state.breakRemaining - effectiveStrength
            );
          }
          state.lastActionSummary = `${player.displayName} dùng Sponsors Break (+${moneyGain} Tiền, đẩy Break ${effectiveStrength} bước).`;
          events.push({
            eventType: "action_sponsors_break",
            message: state.lastActionSummary,
            visibleToSeatNos: "all",
          });
        } else {
          if (!command.cardId) {
            throw new Error("Hãy chọn 1 lá Nhà Tài Trợ để kích hoạt.");
          }
          const maxSponsorStr = effectiveStrength + (upgraded ? 1 : 0);
          const played = playSingleSponsor(
            state,
            player,
            command.cardId,
            maxSponsorStr,
            command.fromDisplaySlot,
            upgraded,
            events
          );
          const remaining = maxSponsorStr - played.level;
          if (upgraded && remaining > 0) {
            state.pendingQueue.push({
              type: "continue_sponsors",
              seatNo: player.seatNo,
              remainingStrength: remaining,
            });
          }
          state.lastActionSummary = `${player.displayName} dùng Sponsors (${effectiveStrength}) chơi ${played.nameVi}.`;
        }
        break;
      }

      case "ACTION_ASSOCIATION": {
        const { effectiveStrength, upgraded } = consumeActionCardWithModifiers(
          player,
          "association",
          command.xTokensSpent ?? 0,
          events
        );

        const taskWorkersList =
          command.task === "reputation"
            ? state.association.workerPlacements.reputation
            : command.task === "partner_zoo"
              ? state.association.workerPlacements.partnerZoo
              : command.task === "university"
                ? state.association.workerPlacements.university
                : state.association.workerPlacements.conservation;

        const alreadyPlacedHere = taskWorkersList.includes(player.seatNo);
        const workersNeeded = alreadyPlacedHere ? 2 : 1;
        if (alreadyPlacedHere && !upgraded) {
          throw new Error(
            "Bạn đã cử nhân sự vào nhiệm vụ này trong kỳ Break này (cần Association Mặt II và 2 nhân sự để làm lại)."
          );
        }
        if (player.workersAvailable < workersNeeded) {
          throw new Error(
            `Không đủ nhân sự Hiệp Hội rảnh (cần ${workersNeeded}, còn ${player.workersAvailable}).`
          );
        }

        if (command.task === "reputation") {
          if (effectiveStrength < 2) {
            throw new Error("Cần sức mạnh Association >= 2 để tăng Danh Tiếng.");
          }
          player.workersAvailable -= workersNeeded;
          taskWorkersList.push(player.seatNo);
          gainReputation(state, player, 2, events);
          state.lastActionSummary = `${player.displayName} cử nhân sự Hiệp Hội tăng +2 Danh Tiếng.`;
        } else if (command.task === "partner_zoo") {
          if (effectiveStrength < 3) {
            throw new Error("Cần sức mạnh Association >= 3 để liên kết Sở Thú Đối Tác.");
          }
          const cont = command.partnerZooContinent;
          if (!cont || !state.association.partnerZoosAvailable.includes(cont)) {
            throw new Error("Sở Thú Đối Tác không hợp lệ.");
          }
          if (player.partnerZoos.includes(cont)) {
            throw new Error("Bạn đã sở hữu Sở Thú Đối Tác lục địa này.");
          }
          const maxPzs = upgraded ? 4 : 2;
          if (player.partnerZoos.length >= maxPzs) {
            throw new Error(
              `Đã đạt giới hạn ${maxPzs} Sở Thú Đối Tác (nâng cấp Association Mặt II để mở rộng lên 4).`
            );
          }
          player.workersAvailable -= workersNeeded;
          taskWorkersList.push(player.seatNo);
          player.partnerZoos.push(cont);
          state.lastActionSummary = `${player.displayName} liên kết Sở Thú Đối Tác: ${cont.toUpperCase()}.`;
        } else if (command.task === "university") {
          if (effectiveStrength < 4) {
            throw new Error("Cần sức mạnh Association >= 4 để liên kết Đại Học.");
          }
          const uni = command.universityId;
          if (!uni || !state.association.universitiesAvailable.includes(uni)) {
            throw new Error("Trường Đại Học không hợp lệ.");
          }
          if (player.universities.includes(uni)) {
            throw new Error("Bạn đã liên kết trường Đại Học này rồi.");
          }
          const maxUnis = upgraded ? 3 : 2;
          if (player.universities.length >= maxUnis) {
            throw new Error(`Đã đạt giới hạn ${maxUnis} Trường Đại Học.`);
          }
          player.workersAvailable -= workersNeeded;
          taskWorkersList.push(player.seatNo);
          player.universities.push(uni);
          if (uni === "reputation_2_hand_5") {
            player.handLimit = 5;
            gainReputation(state, player, 2, events);
          } else if (uni === "science_1_reputation_1") {
            gainReputation(state, player, 1, events);
          }
          state.lastActionSummary = `${player.displayName} liên kết Trường Đại Học (${uni}).`;
        } else if (command.task === "conservation_project") {
          if (effectiveStrength < 5) {
            throw new Error("Cần sức mạnh Association >= 5 để hỗ trợ Dự Án Bảo Tồn.");
          }
          const projId = command.projectCardId;
          const tierIdx = command.projectTierIndex ?? 0;
          if (!projId) throw new Error("Hãy chọn một Dự Án Bảo Tồn.");
          const projCard = getZooCard(projId);
          if (!projCard || projCard.kind !== "project") {
            throw new Error("Lá bài không phải Dự Án Bảo Tồn.");
          }

          let activeSlot = state.association.activeProjects.find(
            (s) => s.cardId === projId
          );

          if (command.projectFromHand) {
            if (!player.handCardIds.includes(projId)) {
              throw new Error("Dự Án Bảo Tồn này không có trên tay bạn.");
            }
          } else if (!activeSlot) {
            throw new Error("Dự Án Bảo Tồn này chưa được mở trên Bảng Hiệp Hội.");
          }

          if (activeSlot) {
            if (activeSlot.tierOwners.includes(player.seatNo)) {
              throw new Error("Bạn đã tham gia Dự Án Bảo Tồn này rồi.");
            }
            if (activeSlot.tierOwners[tierIdx] !== null) {
              throw new Error("Mức này của Dự Án đã có người khác chiếm.");
            }
          }

          const reqCheck = evaluateProjectRequirement(
            player,
            projCard,
            tierIdx,
            command.releaseAnimalId
          );
          if (!reqCheck.ok) {
            throw new Error(reqCheck.error ?? "Chưa đạt điều kiện Dự Án Bảo Tồn.");
          }

          player.workersAvailable -= workersNeeded;
          taskWorkersList.push(player.seatNo);

          // If played from hand, place onto Association Board (max 4 active; drop oldest base if >4)
          if (command.projectFromHand) {
            player.handCardIds = player.handCardIds.filter((id) => id !== projId);
            activeSlot = {
              cardId: projId,
              tierOwners: [null, null, null],
            };
            if (state.association.activeProjects.length >= 4) {
              state.association.activeProjects.shift();
            }
            state.association.activeProjects.push(activeSlot);
          }

          // Release into the Wild execution
          if (
            (projCard.goalKind === "release_continent" ||
              projCard.goalKind === "release_species") &&
            command.releaseAnimalId
          ) {
            const relAnimal = getZooCard(command.releaseAnimalId) as ArkAnimalCard;
            player.playedAnimalIds = player.playedAnimalIds.filter(
              (id) => id !== command.releaseAnimalId
            );
            player.releasedAnimalIds.push(command.releaseAnimalId);
            // Free enclosure slot & deduct animal's printed appeal
            for (const b of player.buildings) {
              if (b.occupantCardIds.includes(command.releaseAnimalId)) {
                b.occupantCardIds = b.occupantCardIds.filter(
                  (id) => id !== command.releaseAnimalId
                );
                if (b.kind.startsWith("enclosure_")) {
                  b.usedCapacity = 0;
                } else {
                  b.usedCapacity = Math.max(
                    0,
                    b.usedCapacity - (relAnimal.specialSlotSize ?? 1)
                  );
                }
                break;
              }
            }
            player.appeal = Math.max(0, player.appeal - relAnimal.appeal);
          }

          activeSlot!.tierOwners[tierIdx] = player.seatNo;
          const rewardPts = projCard.tiers[tierIdx].conservationReward;
          gainConservation(state, player, rewardPts, events);
          state.lastActionSummary = `${player.displayName} hoàn thành Dự Án "${projCard.nameVi}" (+${rewardPts} Bảo Tồn)!`;
        }

        // Optional Donation on Association II
        if (command.donate) {
          if (!upgraded) {
            throw new Error("Cần Association Mặt II để Quyên Góp (Donate).");
          }
          const donationCost =
            DONATION_COSTS[
              Math.min(state.association.donationsCount, DONATION_COSTS.length - 1)
            ];
          if (player.money < donationCost) {
            throw new Error(
              `Không đủ tiền Quyên Góp (cần ${donationCost}, hiện có ${player.money}).`
            );
          }
          player.money -= donationCost;
          player.donationsMade += 1;
          state.association.donationsCount += 1;
          gainConservation(state, player, 1, events);
        }

        events.push({
          eventType: "action_association",
          message: state.lastActionSummary,
          visibleToSeatNos: "all",
        });
        break;
      }

      default:
        throw new Error("Lệnh không hợp lệ ở trạng thái hiện tại.");
    }

    advanceTurnIfNoPending(state, events);
    return { state, events, phaseDeadlineMs: computeDeadline() };
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.phase === "finished") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    // Auto-act for whoever is blocking timeout using the heuristic bot
    const pendingSeat =
      state.phase === "setup_keep" || state.phase === "setup_draft"
        ? state.players.find((p) => !p.setupReady)?.seatNo
        : state.phase === "break_discard"
          ? state.players.find((p) => p.breakDiscardNeeded > 0)?.seatNo
          : state.pendingQueue[0]?.seatNo ?? state.activeSeatNo;

    if (pendingSeat === undefined) {
      return { state, events: [], phaseDeadlineMs: null };
    }
    const cmd = chooseArkBotCommand(state, pendingSeat);
    if (!cmd) {
      return { state, events: [], phaseDeadlineMs: null };
    }
    return this.reduce({
      state,
      command: cmd,
      actorSeatNo: pendingSeat,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let result = current;
    const botSet = new Set(botSeatNos);
    let safety = 0;

    while (safety < 16 && result.state.phase !== "finished") {
      safety++;
      const s = result.state;
      let actingBotSeat: number | null = null;

      if (s.phase === "setup_keep" || s.phase === "setup_draft") {
        const b = s.players.find((p) => botSet.has(p.seatNo) && !p.setupReady);
        actingBotSeat = b?.seatNo ?? null;
      } else if (s.phase === "break_discard") {
        const b = s.players.find(
          (p) => botSet.has(p.seatNo) && p.breakDiscardNeeded > 0
        );
        actingBotSeat = b?.seatNo ?? null;
      } else if (s.phase === "playing") {
        const targetSeat = s.pendingQueue[0]?.seatNo ?? s.activeSeatNo;
        if (botSet.has(targetSeat)) {
          actingBotSeat = targetSeat;
        }
      }

      if (actingBotSeat === null) break;
      const cmd = chooseArkBotCommand(s, actingBotSeat);
      if (!cmd) break;

      try {
        const next = this.reduce({
          state: s,
          command: cmd,
          actorSeatNo: actingBotSeat,
          nowMs,
        });
        result = {
          state: next.state,
          events: [...result.events, ...next.events],
          phaseDeadlineMs: next.phaseDeadlineMs,
        };
      } catch {
        // Fallback: take X-token if heuristic move failed
        try {
          const fallbackSeat = s.players.find((p) => p.seatNo === actingBotSeat);
          const fallbackAction = fallbackSeat?.actionOrder[4]?.id ?? "cards";
          const next = this.reduce({
            state: s,
            command: { type: "TAKE_X_TOKEN", actionId: fallbackAction },
            actorSeatNo: actingBotSeat,
            nowMs,
          });
          result = {
            state: next.state,
            events: [...result.events, ...next.events],
            phaseDeadlineMs: next.phaseDeadlineMs,
          };
        } catch {
          break;
        }
      }
    }

    return result;
  },

  projectView({ state, viewerSeatNo }): ArkPlayerView {
    const revealAll = state.phase === "finished";
    const players: ArkPublicPlayerView[] = state.players.map((p) => {
      const isSelf = revealAll || (viewerSeatNo !== null && p.seatNo === viewerSeatNo);
      return {
        seatNo: p.seatNo,
        actorId: p.actorId,
        displayName: p.displayName,
        mapId: p.mapId,
        money: p.money,
        appeal: p.appeal,
        conservation: p.conservation,
        reputation: p.reputation,
        xTokens: p.xTokens,
        workersTotal: p.workersTotal,
        workersAvailable: p.workersAvailable,
        handLimit: p.handLimit,
        handCount: p.handCardIds.length,
        finalScoringCount: p.finalScoringCardIds.length,
        breakMoneyBonus: p.breakMoneyBonus,
        actionOrder: p.actionOrder,
        playedAnimalIds: p.playedAnimalIds,
        playedSponsorIds: p.playedSponsorIds,
        releasedAnimalIds: p.releasedAnimalIds,
        partnerZoos: p.partnerZoos,
        universities: p.universities,
        buildings: p.buildings,
        claimedBonusKeys: p.claimedBonusKeys,
        donationsMade: p.donationsMade,
        setupReady: p.setupReady,
        breakDiscardNeeded: p.breakDiscardNeeded,
        ...(isSelf
          ? {
              handCardIds: p.handCardIds,
              finalScoringCardIds: p.finalScoringCardIds,
              setupPendingCardIds: p.setupPendingCardIds,
              setupKeptCardIds: p.setupKeptCardIds,
            }
          : {}),
      };
    });

    const activePending = state.pendingQueue[0] ?? null;

    return {
      config: state.config,
      phase: state.phase,
      round: state.round,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      players,
      displayCardIds: state.displayCardIds,
      deckCount: state.deckCardIds.length,
      discardCount: state.discardCardIds.length,
      topDiscardId:
        state.discardCardIds[state.discardCardIds.length - 1] ?? null,
      breakMax: state.breakMax,
      breakRemaining: state.breakRemaining,
      breakCount: state.breakCount,
      association: state.association,
      availableConservationRewards: state.availableConservationRewards,
      activePendingChoice: activePending,
      pendingCount: state.pendingQueue.length,
      draftRound: state.draftRound,
      draftPassStep: state.draftPassStep,
      endgameTriggeredBySeatNo: state.endgameTriggeredBySeatNo,
      finalTurnsRemainingSeats: state.finalTurnsRemainingSeats,
      isSolo: state.isSolo,
      soloTurnsRemaining: state.soloTurnsRemaining,
      soloBreakSchedule: state.soloBreakSchedule,
      soloTurnsInCycle: state.soloTurnsInCycle,
      canUndo:
        state.phase === "playing" &&
        viewerSeatNo === state.activeSeatNo &&
        !state.undoLocked &&
        state.turnUndoStack.length > 0,
      undoLocked: state.undoLocked,
      finalScores: state.finalScores,
      winnerSeatNos: state.winnerSeatNos,
      lastActionSummary: state.lastActionSummary,
    };
  },

  resolveChannels({ viewerSeatNo }) {
    return [
      {
        channelId: "public",
        label: "Kênh Chung",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state: ArkState): boolean {
    return state.phase === "finished";
  },

  getWinningFaction(state: ArkState): string | null {
    if (state.phase !== "finished") return null;
    if (state.isSolo) {
      return state.winnerSeatNos.length > 0 ? "SOLO_VICTORY" : "SOLO_DEFEAT";
    }
    if (state.winnerSeatNos.length === 0) return null;
    return `SEAT_${state.winnerSeatNos[0]}`;
  },
};
