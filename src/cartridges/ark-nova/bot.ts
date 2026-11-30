import { getFinalScoringCard, getZooCard } from "./cards";
import {
  BUILDING_SPECS,
  findFirstValidPlacement,
  getBuildingAdjacencyFlags,
} from "./hex";
import type {
  ArkActionId,
  ArkAnimalCard,
  ArkBuildingKind,
  ArkCommand,
  ArkConservationProjectCard,
  ArkContinent,
  ArkIconTag,
  ArkPlayerState,
  ArkSponsorCard,
  ArkState,
  PlacedBuilding,
} from "./types";

const ALL_CONTINENTS: ArkContinent[] = [
  "africa",
  "americas",
  "asia",
  "australia",
  "europe",
];

function countBotIcons(player: ArkPlayerState): Record<ArkIconTag, number> {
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

function getBotAnimalCost(
  player: ArkPlayerState,
  animal: ArkAnimalCard
): number {
  let cost = animal.cost;
  for (const cont of animal.continents) {
    if (player.partnerZoos.includes(cont)) cost -= 3;
  }
  for (const spId of player.playedSponsorIds) {
    const sp = getZooCard(spId);
    if (!sp || sp.kind !== "sponsor" || !sp.passiveKey) continue;
    const val = sp.passiveValue ?? 3;
    if (
      sp.passiveKey.startsWith("discount_") &&
      (animal.continents.includes(
        sp.passiveKey.replace("discount_", "") as ArkContinent
      ) ||
        animal.species.includes(
          sp.passiveKey.replace("discount_", "") as ArkAnimalCard["species"][number]
        ))
    ) {
      cost -= val;
    }
  }
  return Math.max(0, cost);
}

function findMatchingEnclosureForAnimal(
  player: ArkPlayerState,
  animal: ArkAnimalCard
): PlacedBuilding | null {
  // Prefer special enclosure if built and has space
  if (animal.specialEnclosure) {
    const special = player.buildings.find(
      (b) =>
        b.kind === animal.specialEnclosure &&
        b.usedCapacity + (animal.specialSlotSize ?? 1) <= b.maxCapacity
    );
    if (special) return special;
  }

  // Standard empty enclosure matching size + water/rock adjacency
  const candidates = player.buildings
    .filter((b) => {
      if (!b.kind.startsWith("enclosure_")) return false;
      if (b.occupantCardIds.length > 0) return false;
      if (b.size < animal.enclosureSize) return false;
      const adj = getBuildingAdjacencyFlags(player.mapId, b);
      if (animal.needsWaterAdj && !adj.adjacentWater) return false;
      if (animal.needsRockAdj && !adj.adjacentRock) return false;
      return true;
    })
    .sort((a, b) => a.size - b.size);

  return candidates[0] ?? null;
}

function meetsRequirements(
  player: ArkPlayerState,
  icons: Record<ArkIconTag, number>,
  reqs: { icon: ArkIconTag; count: number }[],
  repReq?: number
): boolean {
  if (repReq && player.reputation < repReq) return false;
  for (const r of reqs) {
    if ((icons[r.icon] ?? 0) < r.count) return false;
  }
  return true;
}

function scoreCardForSetup(cardId: string): number {
  const c = getZooCard(cardId);
  if (!c) return 0;
  if (c.kind === "animal") {
    const cheapBonus = c.cost <= 14 ? 8 : c.cost <= 20 ? 3 : -2;
    const reqPenalty = c.requirements.length * 5;
    return c.appeal * 2 + c.conservation * 6 + cheapBonus - reqPenalty;
  }
  if (c.kind === "sponsor") {
    return (
      (c.immediateMoney ?? 0) +
      (c.breakIncomeMoney ?? 0) * 3 +
      c.appeal * 2 +
      c.conservation * 5 +
      (c.level <= 3 ? 6 : 2)
    );
  }
  return 6;
}

function scoreCardForDiscard(cardId: string): number {
  // Lower score => discard first
  return scoreCardForSetup(cardId);
}

function evaluateProjectMetric(
  player: ArkPlayerState,
  icons: Record<ArkIconTag, number>,
  proj: ArkConservationProjectCard
): number {
  if (proj.goalKind === "continent") {
    return ALL_CONTINENTS.filter((c) => icons[c] > 0).length;
  }
  if (proj.goalKind === "habitat_variety") {
    const speciesKeys: ArkIconTag[] = [
      "predator",
      "herbivore",
      "bird",
      "reptile",
      "primate",
      "bear",
      "petting",
    ];
    return speciesKeys.filter((s) => icons[s] > 0).length;
  }
  if (proj.goalKind === "species" && proj.targetIcon) {
    return icons[proj.targetIcon] ?? 0;
  }
  if (proj.goalKind === "science") {
    return icons.science;
  }
  if (proj.goalKind === "sponsors_count") {
    return player.playedSponsorIds.length;
  }
  return 0;
}

export function chooseArkBotCommand(
  state: ArkState,
  seatNo: number
): ArkCommand | null {
  const player = state.players.find((p) => p.seatNo === seatNo);
  if (!player) return null;

  // 1. Setup keep phase
  if (state.phase === "setup_keep") {
    if (player.setupReady) return null;
    const ranked = [...player.setupPendingCardIds].sort(
      (a, b) => scoreCardForSetup(b) - scoreCardForSetup(a)
    );
    return {
      type: "SETUP_KEEP_CARDS",
      cardIds: ranked.slice(0, 4),
    };
  }

  // 2. Setup draft phase
  if (state.phase === "setup_draft") {
    if (player.setupReady || player.setupPendingCardIds.length === 0) return null;
    const ranked = [...player.setupPendingCardIds].sort(
      (a, b) => scoreCardForSetup(b) - scoreCardForSetup(a)
    );
    return {
      type: "SETUP_DRAFT_PICK",
      cardId: ranked[0],
    };
  }

  // 3. Simultaneous Break Discard phase
  if (state.phase === "break_discard") {
    if (player.breakDiscardNeeded <= 0) return null;
    const sorted = [...player.handCardIds].sort(
      (a, b) => scoreCardForDiscard(a) - scoreCardForDiscard(b)
    );
    return {
      type: "BREAK_DISCARD",
      cardIds: sorted.slice(0, player.breakDiscardNeeded),
    };
  }

  if (state.phase !== "playing") return null;

  // 4. Pending Choice resolution
  const pending = state.pendingQueue[0];
  if (pending) {
    if (pending.seatNo !== seatNo) return null;

    switch (pending.type) {
      case "discard_cards": {
        const sorted = [...player.handCardIds].sort(
          (a, b) => scoreCardForDiscard(a) - scoreCardForDiscard(b)
        );
        return {
          type: "RESOLVE_DISCARD",
          cardIds: sorted.slice(0, Math.min(pending.count, sorted.length)),
        };
      }
      case "snap_display": {
        let bestIdx = -1;
        let bestScore = -Infinity;
        for (
          let i = 0;
          i <= Math.min(pending.maxSlotIndex, state.displayCardIds.length - 1);
          i++
        ) {
          const cid = state.displayCardIds[i];
          if (!cid) continue;
          const sc = scoreCardForSetup(cid);
          if (sc > bestScore) {
            bestScore = sc;
            bestIdx = i;
          }
        }
        return {
          type: "RESOLVE_SNAP_DISPLAY",
          displaySlotIndex: bestIdx,
        };
      }
      case "choose_conservation_reward": {
        const prefOrder = [
          "upgrade_action",
          "extra_worker",
          "partner_zoo_free",
          "money_12",
          "money_5_per_break",
          "x_token_3",
          "snap_free",
        ] as const;
        const pick =
          prefOrder.find((r) => pending.availableRewards.includes(r)) ??
          pending.availableRewards[0];
        return {
          type: "RESOLVE_CONSERVATION_REWARD",
          rewardId: pick,
        };
      }
      case "choose_upgrade_action": {
        const upgradeOrder: ArkActionId[] = [
          "animals",
          "build",
          "association",
          "cards",
          "sponsors",
        ];
        const pick =
          upgradeOrder.find((aid) => {
            const slot = player.actionOrder.find((s) => s.id === aid);
            return slot && !slot.upgraded;
          }) ?? player.actionOrder[0].id;
        return {
          type: "RESOLVE_UPGRADE_ACTION",
          actionId: pick,
        };
      }
      case "choose_partner_zoo_free": {
        const avail = state.association.partnerZoosAvailable.filter(
          (c) => !player.partnerZoos.includes(c)
        );
        const pick = avail[0] ?? state.association.partnerZoosAvailable[0];
        if (!pick) return { type: "FINISH_MULTI_STEP" };
        return {
          type: "RESOLVE_PARTNER_ZOO_FREE",
          continent: pick,
        };
      }
      case "discard_final_scoring": {
        const ranked = [...player.finalScoringCardIds].sort((a, b) => {
          const ca = getFinalScoringCard(a);
          const cb = getFinalScoringCard(b);
          return (ca?.thresholds[0] ?? 9) - (cb?.thresholds[0] ?? 9);
        });
        return {
          type: "RESOLVE_DISCARD_FINAL_SCORING",
          discardCardId: ranked[ranked.length - 1] ?? player.finalScoringCardIds[0],
        };
      }
      case "choose_interactive_target": {
        const opponents = state.players
          .filter((p) => p.seatNo !== seatNo)
          .sort((a, b) => b.appeal - a.appeal);
        const target = opponents[0];
        if (!target) return { type: "FINISH_MULTI_STEP" };
        const topAction = target.actionOrder[target.actionOrder.length - 1]?.id ?? "animals";
        return {
          type: "RESOLVE_INTERACTIVE_TARGET",
          targetSeatNo: target.seatNo,
          targetActionId: topAction,
          pilferMode: "money",
        };
      }
      case "choose_pouch_cards": {
        const lowCards = [...player.handCardIds]
          .sort((a, b) => scoreCardForDiscard(a) - scoreCardForDiscard(b))
          .slice(0, Math.min(pending.maxCards, Math.max(0, player.handCardIds.length - 2)));
        return {
          type: "RESOLVE_POUCH",
          cardIds: lowCards,
        };
      }
      case "choose_clever_action": {
        // Move lowest priority card currently in slot 3..5 to slot 1 to push Animals/Association higher
        const pick = player.actionOrder[1]?.id ?? player.actionOrder[0].id;
        return {
          type: "RESOLVE_CLEVER",
          actionId: pick,
        };
      }
      case "continue_build": {
        if (pending.remainingSize >= 1 && player.money >= 2) {
          const kind: ArkBuildingKind = !pending.alreadyBuiltKinds.includes("kiosk")
            ? "kiosk"
            : !pending.alreadyBuiltKinds.includes("pavilion")
              ? "pavilion"
              : "enclosure_1";
          if (!pending.alreadyBuiltKinds.includes(kind)) {
            const pos = findFirstValidPlacement({
              mapId: player.mapId,
              buildings: player.buildings,
              claimedBonusKeys: player.claimedBonusKeys,
              kind,
              buildUpgraded: Boolean(
                player.actionOrder.find((s) => s.id === "build")?.upgraded
              ),
            });
            if (pos && player.money >= BUILDING_SPECS[kind].cost) {
              return {
                type: "CONTINUE_BUILD_PLACE",
                buildingKind: kind,
                variantIndex: pos.variantIndex,
                rotation: pos.rotation,
                flipped: pos.flipped,
                anchor: pos.anchor,
              };
            }
          }
        }
        return { type: "FINISH_MULTI_STEP" };
      }
      case "continue_animals": {
        const icons = countBotIcons(player);
        for (const cid of player.handCardIds) {
          const card = getZooCard(cid);
          if (!card || card.kind !== "animal") continue;
          if (!meetsRequirements(player, icons, card.requirements, card.reputationReq))
            continue;
          const cost = getBotAnimalCost(player, card);
          if (cost > player.money) continue;
          const enc = findMatchingEnclosureForAnimal(player, card);
          if (enc) {
            return {
              type: "CONTINUE_ANIMALS_PLAY",
              cardId: cid,
              enclosureId: enc.id,
            };
          }
        }
        return { type: "FINISH_MULTI_STEP" };
      }
      case "continue_sponsors": {
        const icons = countBotIcons(player);
        for (const cid of player.handCardIds) {
          const card = getZooCard(cid);
          if (!card || card.kind !== "sponsor") continue;
          if (card.level > pending.remainingStrength) continue;
          if (!meetsRequirements(player, icons, card.requirements, card.reputationReq))
            continue;
          return {
            type: "CONTINUE_SPONSORS_PLAY",
            cardId: cid,
          };
        }
        return { type: "FINISH_MULTI_STEP" };
      }
    }
  }

  // 5. Main Turn Heuristic Selection
  if (state.activeSeatNo !== seatNo) return null;

  const icons = countBotIcons(player);
  const slotOf = (id: ArkActionId) => {
    const idx = player.actionOrder.findIndex((s) => s.id === id);
    const slot = player.actionOrder[idx];
    const baseStr = idx + 1;
    const effStr = Math.max(
      1,
      baseStr - (slot?.constrictionTokens ?? 0) * 2 + (slot?.multiplierActive ? 2 : 0)
    );
    return { idx, slot, effStr };
  };

  // Priority A: Support a Conservation Project if Association >= 5 (or 4 + X-token) and we qualify!
  const assoc = slotOf("association");
  if (player.workersAvailable > 0) {
    const neededXFor5 = Math.max(0, 5 - assoc.effStr);
    if (neededXFor5 <= player.xTokens) {
      // Check active board projects
      for (const slot of state.association.activeProjects) {
        const proj = getZooCard(slot.cardId);
        if (!proj || proj.kind !== "project") continue;
        if (proj.goalKind.startsWith("release_")) continue;
        const alreadyIn = slot.tierOwners.includes(seatNo);
        if (alreadyIn) continue;
        const val = evaluateProjectMetric(player, icons, proj);
        for (const tierIdx of [2, 1, 0] as const) {
          if (
            slot.tierOwners[tierIdx] === null &&
            val >= proj.tiers[tierIdx].requiredCount
          ) {
            const hasOwnWorkerHere =
              state.association.workerPlacements.conservation.includes(seatNo);
            if (!hasOwnWorkerHere || (assoc.slot.upgraded && player.workersAvailable >= 2)) {
              return {
                type: "ACTION_ASSOCIATION",
                xTokensSpent: neededXFor5,
                task: "conservation_project",
                projectCardId: proj.id,
                projectFromHand: false,
                projectTierIndex: tierIdx,
              };
            }
          }
        }
      }
    }
  }

  // Priority B: Play a high-value Animal from hand if we have enclosure + money
  const anim = slotOf("animals");
  const playableAnimals: { card: ArkAnimalCard; enc: PlacedBuilding; score: number }[] = [];
  for (const cid of player.handCardIds) {
    const c = getZooCard(cid);
    if (!c || c.kind !== "animal") continue;
    if (!meetsRequirements(player, icons, c.requirements, c.reputationReq)) continue;
    const cost = getBotAnimalCost(player, c);
    if (cost > player.money) continue;
    const enc = findMatchingEnclosureForAnimal(player, c);
    if (!enc) continue;
    playableAnimals.push({
      card: c,
      enc,
      score: c.appeal * 2 + c.conservation * 8 + c.reputation * 3,
    });
  }
  playableAnimals.sort((a, b) => b.score - a.score);
  const animMinStr = anim.slot.upgraded ? 1 : 2;
  const animXNeeded = Math.max(0, animMinStr - anim.effStr);
  if (playableAnimals.length > 0 && animXNeeded <= player.xTokens) {
    const pick = playableAnimals[0];
    return {
      type: "ACTION_ANIMALS",
      xTokensSpent: animXNeeded,
      cardId: pick.card.id,
      enclosureId: pick.enc.id,
    };
  }

  // Priority C: Build an enclosure matching an eligible animal we can actually play soon!
  const bld = slotOf("build");
  const handAnimals = player.handCardIds
    .map((id) => getZooCard(id))
    .filter(
      (c): c is ArkAnimalCard =>
        Boolean(
          c &&
            c.kind === "animal" &&
            meetsRequirements(player, icons, c.requirements, c.reputationReq)
        )
    )
    .sort((a, b) => a.enclosureSize - b.enclosureSize);

  const desiredAnimal = handAnimals.find(
    (a) =>
      !findMatchingEnclosureForAnimal(player, a) &&
      a.enclosureSize <= bld.effStr + Math.min(2, player.xTokens) &&
      a.enclosureSize * 2 <= player.money
  );

  if (desiredAnimal) {
    const kind = `enclosure_${desiredAnimal.enclosureSize}` as ArkBuildingKind;
    const xSpend = Math.max(0, desiredAnimal.enclosureSize - bld.effStr);
    if (xSpend <= player.xTokens) {
      const pos = findFirstValidPlacement({
        mapId: player.mapId,
        buildings: player.buildings,
        claimedBonusKeys: player.claimedBonusKeys,
        kind,
        buildUpgraded: bld.slot.upgraded,
        preferWater: desiredAnimal.needsWaterAdj,
        preferRock: desiredAnimal.needsRockAdj,
      });
      if (pos) {
        return {
          type: "ACTION_BUILD",
          xTokensSpent: xSpend,
          buildingKind: kind,
          variantIndex: pos.variantIndex,
          rotation: pos.rotation,
          flipped: pos.flipped,
          anchor: pos.anchor,
        };
      }
    }
  }

  // Priority D: Claim Partner Zoo or University if Association >= 3/4
  if (player.workersAvailable > 0) {
    const maxPzs = assoc.slot.upgraded ? 4 : 2;
    const maxUnis = assoc.slot.upgraded ? 3 : 2;
    if (
      assoc.effStr >= 4 &&
      player.universities.length < maxUnis &&
      state.association.universitiesAvailable.some(
        (u) => !player.universities.includes(u)
      ) &&
      !state.association.workerPlacements.university.includes(seatNo)
    ) {
      const uni = state.association.universitiesAvailable.find(
        (u) => !player.universities.includes(u)
      );
      if (uni) {
        return {
          type: "ACTION_ASSOCIATION",
          task: "university",
          universityId: uni,
        };
      }
    }
    if (
      assoc.effStr >= 3 &&
      player.partnerZoos.length < maxPzs &&
      state.association.partnerZoosAvailable.some(
        (c) => !player.partnerZoos.includes(c)
      ) &&
      !state.association.workerPlacements.partnerZoo.includes(seatNo)
    ) {
      const cont = state.association.partnerZoosAvailable.find(
        (c) => !player.partnerZoos.includes(c)
      );
      if (cont) {
        return {
          type: "ACTION_ASSOCIATION",
          task: "partner_zoo",
          partnerZooContinent: cont,
        };
      }
    }
  }

  // Priority E: Play a Sponsor from hand if affordable
  const spon = slotOf("sponsors");
  const maxSponLvl = spon.effStr + (spon.slot.upgraded ? 1 : 0);
  const playableSponsor = player.handCardIds
    .map((id) => getZooCard(id))
    .filter(
      (c): c is ArkSponsorCard =>
        Boolean(
          c &&
            c.kind === "sponsor" &&
            c.level <= maxSponLvl &&
            meetsRequirements(player, icons, c.requirements, c.reputationReq)
        )
    )
    .sort((a, b) => b.level - a.level)[0];

  if (playableSponsor) {
    return {
      type: "ACTION_SPONSORS",
      mode: "play",
      cardId: playableSponsor.id,
    };
  }

  // Priority F: If low on money (< 10), trigger Sponsors Break for Money!
  if (player.money < 10 && spon.effStr >= 2) {
    return {
      type: "ACTION_SPONSORS",
      mode: "break",
    };
  }

  // Priority G: Cycle cards when hand has few playable options or < 4 cards
  const crd = slotOf("cards");
  if (crd.effStr >= 3 && player.handCardIds.length <= player.handLimit + 1) {
    const canSnap = crd.effStr >= (crd.slot.upgraded ? 3 : 5);
    if (canSnap) {
      let bestSlot = 0;
      let bestVal = -Infinity;
      for (let i = 0; i < state.displayCardIds.length; i++) {
        const cid = state.displayCardIds[i];
        if (!cid) continue;
        const sc = scoreCardForSetup(cid);
        if (sc > bestVal) {
          bestVal = sc;
          bestSlot = i;
        }
      }
      if (state.displayCardIds[bestSlot]) {
        return {
          type: "ACTION_CARDS",
          mode: "snap",
          displaySlotIndex: bestSlot,
        };
      }
    }
    return {
      type: "ACTION_CARDS",
      mode: "draw",
    };
  }

  // Priority H: Build a Pavilion (+1 Appeal) or Enclosure / Kiosk if money allows
  if (player.money >= 2 && bld.effStr >= 2) {
    const emptyEnclosures = player.buildings.filter(
      (b) => b.kind.startsWith("enclosure_") && b.occupantCardIds.length === 0
    ).length;
    const kind: ArkBuildingKind =
      emptyEnclosures < 2 && player.money >= 6 && bld.effStr >= 3
        ? "enclosure_3"
        : emptyEnclosures < 2 && player.money >= 4
          ? "enclosure_2"
          : "pavilion";
    const pos = findFirstValidPlacement({
      mapId: player.mapId,
      buildings: player.buildings,
      claimedBonusKeys: player.claimedBonusKeys,
      kind,
      buildUpgraded: bld.slot.upgraded,
    });
    if (pos) {
      return {
        type: "ACTION_BUILD",
        buildingKind: kind,
        variantIndex: pos.variantIndex,
        rotation: pos.rotation,
        flipped: pos.flipped,
        anchor: pos.anchor,
      };
    }
  }

  // Priority I: Association Reputation if worker free
  if (
    player.workersAvailable > 0 &&
    assoc.effStr >= 2 &&
    player.reputation < 15 &&
    !state.association.workerPlacements.reputation.includes(seatNo)
  ) {
    return {
      type: "ACTION_ASSOCIATION",
      task: "reputation",
    };
  }

  // Priority I: Sponsors Break (gain money) or Cards Draw
  if (spon.effStr >= 3) {
    return {
      type: "ACTION_SPONSORS",
      mode: "break",
    };
  }
  if (crd.effStr >= 2) {
    return {
      type: "ACTION_CARDS",
      mode: "draw",
    };
  }

  // Fallback: Take X-Token on slot 5 (or slot 4) to rotate actions!
  const moveSlot = player.actionOrder[4]?.id ?? player.actionOrder[1].id;
  return {
    type: "TAKE_X_TOKEN",
    actionId: moveSlot,
  };
}
