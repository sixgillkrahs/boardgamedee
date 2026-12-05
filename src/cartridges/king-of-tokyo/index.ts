import type {
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
} from "@/cartridges/types";
import { getKotCard, KOT_CARDS, KOT_MONSTER_IDS, KOT_MONSTERS } from "./cards";
import type {
  KotCardDef,
  KotCommand,
  KotConfig,
  KotDie,
  KotDieFace,
  KotLastActionFx,
  KotMonsterId,
  KotPendingHit,
  KotPlayerState,
  KotPlayerView,
  KotState,
} from "./types";

export * from "./types";
export * from "./cards";

const DIE_FACES: readonly KotDieFace[] = [
  "1",
  "2",
  "3",
  "claw",
  "heart",
  "energy",
];

// ================= DETERMINISTIC PRNG =================

function nextRng(seed: number): { value: number; nextSeed: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, nextSeed: next };
}

function shuffleArray<T>(
  items: readonly T[],
  seed: number
): { list: T[]; nextSeed: number } {
  const list = [...items];
  let s = seed >>> 0;
  for (let i = list.length - 1; i > 0; i--) {
    const r = nextRng(s);
    s = r.nextSeed;
    const j = Math.floor(r.value * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return { list, nextSeed: s };
}

function rollFace(seed: number): { face: KotDieFace; nextSeed: number } {
  const r = nextRng(seed);
  return {
    face: DIE_FACES[Math.floor(r.value * DIE_FACES.length)],
    nextSeed: r.nextSeed,
  };
}

// ================= CORE HELPERS =================

function getPlayer(state: KotState, seatNo: number): KotPlayerState | undefined {
  return state.players.find((p) => p.seatNo === seatNo);
}

function getLivingPlayers(state: KotState): KotPlayerState[] {
  return state.players.filter((p) => p.alive);
}

function isInTokyo(state: KotState, seatNo: number): boolean {
  return state.tokyoCitySeatNo === seatNo || state.tokyoBaySeatNo === seatNo;
}

function isTokyoBayEnabled(state: KotState): boolean {
  return state.players.length >= 5 && getLivingPlayers(state).length >= 5;
}

function getEffectiveCardKeys(state: KotState, player: KotPlayerState): string[] {
  const keys: string[] = [];
  for (const cid of player.keepCards) {
    const def = getKotCard(cid);
    if (def) keys.push(def.key);
  }
  if (
    player.keepCards.includes("mimic") &&
    player.mimicTargetCardId &&
    player.mimicTargetSeatNo !== null
  ) {
    const targetOwner = getPlayer(state, player.mimicTargetSeatNo);
    if (
      targetOwner &&
      targetOwner.alive &&
      targetOwner.keepCards.includes(player.mimicTargetCardId)
    ) {
      const mDef = getKotCard(player.mimicTargetCardId);
      if (mDef && mDef.key !== "mimic") {
        keys.push(mDef.key);
      }
    }
  }
  return keys;
}

export function hasKotCard(
  state: KotState,
  player: KotPlayerState,
  cardKey: string
): boolean {
  return getEffectiveCardKeys(state, player).includes(cardKey);
}

function countKotCard(
  state: KotState,
  player: KotPlayerState,
  cardKey: string
): number {
  return getEffectiveCardKeys(state, player).filter((k) => k === cardKey).length;
}

export function getEffectiveCardCost(
  state: KotState,
  buyer: KotPlayerState,
  card: KotCardDef
): number {
  const discount = hasKotCard(state, buyer, "alien_metabolism") ? 1 : 0;
  return Math.max(0, card.cost - discount);
}

function getReactionDeadline(state: KotState, nowMs: number): number | null {
  if (state.step === "MonsterPickStep") return nowMs + 25_000;
  if (
    state.config.reactionSeconds > 0 &&
    (state.step === "PsychicProbeStep" ||
      state.step === "DamageReactStep" ||
      state.step === "YieldTokyoStep" ||
      state.step === "OpportunistStep")
  ) {
    return nowMs + state.config.reactionSeconds * 1000;
  }
  return null;
}

function pushAction(
  state: KotState,
  events: MatchEventRecord[],
  fx: Omit<KotLastActionFx, "seq" | "timestampMs">,
  nowMs: number,
  eventType = "KOT_ACTION"
): void {
  state.actionSeq += 1;
  state.lastAction = {
    ...fx,
    seq: state.actionSeq,
    timestampMs: nowMs,
  };
  events.push({
    eventType,
    message: fx.labelVi,
    visibleToSeatNos: "all",
  });
}

function drawFromDeck(state: KotState): string | null {
  if (state.deckCardIds.length === 0 && state.discardCardIds.length > 0) {
    const reshuffled = shuffleArray(state.discardCardIds, state.rngState);
    state.deckCardIds = reshuffled.list;
    state.discardCardIds = [];
    state.rngState = reshuffled.nextSeed;
  }
  if (state.deckCardIds.length === 0) return null;
  return state.deckCardIds.shift() ?? null;
}

function refillMarketSlot(state: KotState, slotIdx: number): string | null {
  const drawn = drawFromDeck(state);
  if (drawn) {
    state.marketCardIds[slotIdx] = drawn;
  } else {
    state.marketCardIds.splice(slotIdx, 1);
  }
  return drawn;
}

function healPlayer(
  state: KotState,
  player: KotPlayerState,
  baseAmount: number,
  allowInTokyo: boolean
): number {
  if (!player.alive || baseAmount <= 0) return 0;
  if (!allowInTokyo && isInTokyo(state, player.seatNo)) return 0;
  const bonus = hasKotCard(state, player, "regeneration") ? 1 : 0;
  const before = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + baseAmount + bonus);
  return player.hp - before;
}

function checkElimination(
  state: KotState,
  target: KotPlayerState,
  events: MatchEventRecord[],
  nowMs: number
): boolean {
  if (!target.alive || target.hp > 0) return false;

  // It Has a Child: revive outside Tokyo with 10 HP, 0 VP, discard all cards!
  if (hasKotCard(state, target, "it_has_a_child")) {
    for (const cid of target.keepCards) {
      state.discardCardIds.push(cid);
    }
    target.keepCards = [];
    target.mimicTargetCardId = null;
    target.mimicTargetSeatNo = null;
    target.tokens = { poison: 0, shrink: 0, smoke: 0 };
    target.maxHp = 10;
    target.hp = 10;
    target.vp = 0;
    if (state.tokyoCitySeatNo === target.seatNo) state.tokyoCitySeatNo = null;
    if (state.tokyoBaySeatNo === target.seatNo) state.tokyoBaySeatNo = null;

    pushAction(
      state,
      events,
      {
        kind: "react",
        actorSeatNo: target.seatNo,
        labelVi: `${target.displayName} kích hoạt Nó Có Con Nhỏ! Hồi sinh ngoài Tokyo với 10 Máu và 0★!`,
      },
      nowMs,
      "KOT_REVIVE"
    );
    return false;
  }

  target.hp = 0;
  target.alive = false;
  if (state.tokyoCitySeatNo === target.seatNo) state.tokyoCitySeatNo = null;
  if (state.tokyoBaySeatNo === target.seatNo) state.tokyoBaySeatNo = null;
  for (const cid of target.keepCards) {
    state.discardCardIds.push(cid);
  }
  target.keepCards = [];
  target.mimicTargetCardId = null;
  target.mimicTargetSeatNo = null;
  target.tokens = { poison: 0, shrink: 0, smoke: 0 };

  // Close Tokyo Bay if living monsters dropped to <= 4
  if (getLivingPlayers(state).length <= 4 && state.tokyoBaySeatNo !== null) {
    state.tokyoBaySeatNo = null;
  }

  // Eater of the Dead grants +3 VP to every living owner
  for (const p of getLivingPlayers(state)) {
    if (hasKotCard(state, p, "eater_of_the_dead")) {
      p.vp += 3;
    }
  }

  pushAction(
    state,
    events,
    {
      kind: "eliminate",
      actorSeatNo: target.seatNo,
      targetSeatNos: [target.seatNo],
      labelVi: `${target.displayName} đã bị hạ gục và rời khỏi đấu trường Tokyo!`,
    },
    nowMs,
    "KOT_ELIMINATED"
  );
  return true;
}

function checkWinCondition(
  state: KotState,
  events: MatchEventRecord[],
  nowMs: number
): boolean {
  if (state.step === "MatchOver") return true;

  const living = getLivingPlayers(state);
  if (living.length === 1) {
    const champ = living[0];
    state.step = "MatchOver";
    state.winnerSeatNo = champ.seatNo;
    state.winReasonVi = `${champ.displayName} là Quái thú cuối cùng sống sót và trở thành Vua Tokyo!`;
    state.pendingActorSeatNos = [];
    state.pendingHits = [];
    state.pendingYieldSeatNos = [];
    pushAction(
      state,
      events,
      {
        kind: "win",
        actorSeatNo: champ.seatNo,
        labelVi: state.winReasonVi,
      },
      nowMs,
      "KOT_MATCH_OVER"
    );
    return true;
  }

  if (living.length === 0) {
    // Mutual KO: active player if tied, else highest VP
    const best = [...state.players].sort((a, b) => b.vp - a.vp)[0];
    state.step = "MatchOver";
    state.winnerSeatNo = best.seatNo;
    state.winReasonVi = `Tất cả quái thú cùng gục ngã — ${best.displayName} thắng theo điểm cao nhất (${best.vp}★)!`;
    state.pendingActorSeatNos = [];
    pushAction(
      state,
      events,
      {
        kind: "win",
        actorSeatNo: best.seatNo,
        labelVi: state.winReasonVi,
      },
      nowMs,
      "KOT_MATCH_OVER"
    );
    return true;
  }

  // Only a LIVING monster can win on VP!
  const vpWinners = living
    .filter((p) => p.vp >= state.config.targetVp)
    .sort((a, b) => b.vp - a.vp);
  if (vpWinners.length > 0) {
    const champ = vpWinners[0];
    state.step = "MatchOver";
    state.winnerSeatNo = champ.seatNo;
    state.winReasonVi = `${champ.displayName} đạt ${champ.vp}★ và đăng quang Vua Tokyo!`;
    state.pendingActorSeatNos = [];
    state.pendingHits = [];
    state.pendingYieldSeatNos = [];
    pushAction(
      state,
      events,
      {
        kind: "win",
        actorSeatNo: champ.seatNo,
        labelVi: state.winReasonVi,
      },
      nowMs,
      "KOT_MATCH_OVER"
    );
    return true;
  }

  return false;
}

function getClockwiseSeatsFrom(state: KotState, startSeatNo: number): number[] {
  const idx = state.players.findIndex((p) => p.seatNo === startSeatNo);
  if (idx < 0) return state.players.map((p) => p.seatNo);
  const res: number[] = [];
  for (let offset = 1; offset < state.players.length; offset++) {
    const p = state.players[(idx + offset) % state.players.length];
    if (p.alive) res.push(p.seatNo);
  }
  return res;
}

function getAdjacentLivingNeighbors(state: KotState, seatNo: number): number[] {
  const living = state.players.filter((p) => p.alive);
  if (living.length <= 1) return [];
  const idx = living.findIndex((p) => p.seatNo === seatNo);
  if (idx < 0) return [];
  const left = living[(idx - 1 + living.length) % living.length].seatNo;
  const right = living[(idx + 1) % living.length].seatNo;
  return left === right ? [left] : [left, right];
}

function beginTurnForSeat(
  state: KotState,
  seatNo: number,
  events: MatchEventRecord[],
  nowMs: number,
  isFreezeExtraTurn = false
): void {
  const player = getPlayer(state, seatNo);
  if (!player || !player.alive) return;

  state.activeSeatNo = seatNo;
  state.dealtDamageThisTurn = false;
  state.pendingActorSeatNos = [];
  state.pendingHits = [];
  state.pendingYieldSeatNos = [];
  state.pendingAttackerEnterTokyo = false;
  state.opportunistMarketIndex = null;
  state.opportunistQueueSeatNos = [];

  for (const p of state.players) {
    p.usedPsychicProbeThisTurn = false;
    p.usedHerdCullerThisTurn = false;
    p.usedPlotTwistThisTurn = false;
  }

  // Collapse Tokyo Bay automatically when <= 4 monsters survive
  if (getLivingPlayers(state).length <= 4 && state.tokyoBaySeatNo !== null) {
    state.tokyoBaySeatNo = null;
  }

  // Start-of-turn VP for occupying Tokyo (+2 VP, or +3 VP with Urbavore)
  if (isInTokyo(state, seatNo)) {
    const gain = hasKotCard(state, player, "urbavore") ? 3 : 2;
    player.vp += gain;
    pushAction(
      state,
      events,
      {
        kind: "enter_tokyo",
        actorSeatNo: seatNo,
        value: gain,
        labelVi: `${player.displayName} giữ vững Tokyo đầu lượt: nhận +${gain}★!`,
      },
      nowMs,
      "KOT_TOKYO_BONUS"
    );
    if (checkWinCondition(state, events, nowMs)) return;
  }

  // Compute dice count (6 black + up to 2 green from Extra Head - shrink tokens - 1 if Freeze Time extra turn)
  const extraGreen = Math.min(2, countKotCard(state, player, "extra_head"));
  const baseBlack = Math.max(
    1,
    6 - player.tokens.shrink - (isFreezeExtraTurn ? 1 : 0)
  );
  const dice: KotDie[] = [];
  let nextId = 0;
  for (let i = 0; i < baseBlack; i++) {
    const r = rollFace(state.rngState);
    state.rngState = r.nextSeed;
    dice.push({ id: nextId++, face: r.face, locked: false, isGreen: false });
  }
  for (let i = 0; i < extraGreen; i++) {
    const r = rollFace(state.rngState);
    state.rngState = r.nextSeed;
    dice.push({ id: nextId++, face: r.face, locked: false, isGreen: true });
  }

  state.dice = dice;
  state.rollsLeft = 2 + (hasKotCard(state, player, "giant_brain") ? 1 : 0);
  state.step = "RollStep";

  pushAction(
    state,
    events,
    {
      kind: "roll",
      actorSeatNo: seatNo,
      labelVi: `${player.displayName} tung ${dice.length} viên xúc xắc (còn ${state.rollsLeft} lần tung lại).`,
    },
    nowMs,
    "KOT_TURN_START"
  );
}

function enterTokyoIfVacant(
  state: KotState,
  seatNo: number,
  events: MatchEventRecord[],
  nowMs: number
): void {
  const player = getPlayer(state, seatNo);
  if (!player || !player.alive) return;
  if (isInTokyo(state, seatNo)) return;

  if (state.tokyoCitySeatNo === null) {
    state.tokyoCitySeatNo = seatNo;
    player.vp += 1;
    pushAction(
      state,
      events,
      {
        kind: "enter_tokyo",
        actorSeatNo: seatNo,
        value: 1,
        labelVi: `${player.displayName} tiến vào Tokyo City (+1★)!`,
      },
      nowMs,
      "KOT_ENTER_TOKYO"
    );
  } else if (isTokyoBayEnabled(state) && state.tokyoBaySeatNo === null) {
    state.tokyoBaySeatNo = seatNo;
    player.vp += 1;
    pushAction(
      state,
      events,
      {
        kind: "enter_tokyo",
        actorSeatNo: seatNo,
        value: 1,
        labelVi: `${player.displayName} tiến vào Tokyo Bay (+1★)!`,
      },
      nowMs,
      "KOT_ENTER_TOKYO"
    );
  }
}

function canDefenderReact(state: KotState, hit: KotPendingHit): boolean {
  if (hit.reactResolved || hit.amount <= 0) return false;
  const def = getPlayer(state, hit.targetSeatNo);
  if (!def || !def.alive) return false;
  const canWings = hasKotCard(state, def, "wings") && def.energy >= 2;
  const canCamo = hasKotCard(state, def, "camouflage") && !hit.camouflageRolled;
  const canRapid =
    hasKotCard(state, def, "rapid_healing") &&
    def.energy >= 2 &&
    !isInTokyo(state, def.seatNo) &&
    def.hp < def.maxHp;
  // Also allow Rapid Healing right before fatal hit outside Tokyo even if currently at full HP when hit >= hp
  const canRapidSurvive =
    hasKotCard(state, def, "rapid_healing") &&
    def.energy >= 2 &&
    !isInTokyo(state, def.seatNo) &&
    def.hp - hit.amount <= 0;
  return canWings || canCamo || canRapid || canRapidSurvive;
}

function advanceAfterDiceResolution(
  state: KotState,
  events: MatchEventRecord[],
  nowMs: number
): void {
  // 1. Check if any pending hit still has an unresolved eligible defender reaction
  const reactSeats = Array.from(
    new Set(
      state.pendingHits
        .filter((h) => canDefenderReact(state, h))
        .map((h) => h.targetSeatNo)
    )
  );
  if (reactSeats.length > 0) {
    state.step = "DamageReactStep";
    state.pendingActorSeatNos = reactSeats;
    return;
  }

  // 2. Apply all pending hits now!
  const yieldCandidates: number[] = [];
  const hitSummaryNames: string[] = [];

  for (const hit of state.pendingHits) {
    const target = getPlayer(state, hit.targetSeatNo);
    if (!target || !target.alive) continue;

    let dmg = hit.wingsActive ? 0 : hit.amount;
    if (dmg === 1 && hasKotCard(state, target, "armor_plating")) {
      dmg = 0;
    }

    hit.appliedDamage = dmg;
    if (dmg > 0) {
      target.hp -= dmg;
      state.dealtDamageThisTurn = true;
      hitSummaryNames.push(`${target.displayName} (-${dmg} HP)`);

      if (dmg >= 2 && hasKotCard(state, target, "were_only_making_it_stronger")) {
        target.energy += 1;
      }
      if (hit.applyPoison) {
        target.tokens.poison += 1;
      }
      if (hit.applyShrink) {
        target.tokens.shrink += 1;
      }

      const eliminated = checkElimination(state, target, events, nowMs);
      if (
        !eliminated &&
        target.alive &&
        hit.fromOutsideIntoTokyo &&
        isInTokyo(state, target.seatNo) &&
        !yieldCandidates.includes(target.seatNo)
      ) {
        yieldCandidates.push(target.seatNo);
      }
    }
  }

  if (hitSummaryNames.length > 0) {
    pushAction(
      state,
      events,
      {
        kind: "attack",
        actorSeatNo: state.activeSeatNo,
        targetSeatNos: state.pendingHits.map((h) => h.targetSeatNo),
        labelVi: `Đòn tấn công gây sát thương: ${hitSummaryNames.join(", ")}.`,
      },
      nowMs,
      "KOT_DAMAGE"
    );
  }

  if (checkWinCondition(state, events, nowMs)) return;

  // 3. Smart Auto-Skip YieldTokyoStep if damaged Tokyo occupants exist
  if (yieldCandidates.length > 0) {
    state.step = "YieldTokyoStep";
    state.pendingYieldSeatNos = yieldCandidates;
    state.pendingActorSeatNos = [...yieldCandidates];
    return;
  }

  // 4. Otherwise move attacker into Tokyo if vacant & eligible, then BuyStep!
  if (state.pendingAttackerEnterTokyo) {
    enterTokyoIfVacant(state, state.activeSeatNo, events, nowMs);
    state.pendingAttackerEnterTokyo = false;
    if (checkWinCondition(state, events, nowMs)) return;
  }

  state.pendingHits = [];
  state.pendingYieldSeatNos = [];
  state.pendingActorSeatNos = [];
  state.step = "BuyStep";
}

function resolveRolledDice(
  state: KotState,
  events: MatchEventRecord[],
  nowMs: number
): void {
  const actor = getPlayer(state, state.activeSeatNo);
  if (!actor || !actor.alive) return;

  const counts: Record<KotDieFace, number> = {
    "1": 0,
    "2": 0,
    "3": 0,
    claw: 0,
    heart: 0,
    energy: 0,
  };
  for (const d of state.dice) {
    counts[d.face] += 1;
  }

  const notes: string[] = [];

  // 1. VP from 1/2/3 triples
  let vpGain = 0;
  for (const face of ["1", "2", "3"] as const) {
    if (counts[face] >= 3) {
      const base = Number(face);
      vpGain += base + (counts[face] - 3);
    }
  }
  if (counts["1"] >= 3 && hasKotCard(state, actor, "gourmet")) {
    vpGain += 2;
  }
  if (
    hasKotCard(state, actor, "complete_destruction") &&
    DIE_FACES.every((f) => counts[f] >= 1)
  ) {
    vpGain += 9;
    notes.push("Hủy Diệt Toàn Diện +9★!");
  }
  if (counts.claw >= 1 && hasKotCard(state, actor, "alpha_monster")) {
    vpGain += 1;
  }
  if (counts["1"] >= 3 && hasKotCard(state, actor, "freeze_time")) {
    actor.extraTurnQueued = true;
    notes.push("Đóng Băng Thời Gian: thêm 1 lượt!");
  }
  if (vpGain > 0) {
    actor.vp += vpGain;
    notes.push(`+${vpGain}★`);
  }

  // 2. Energy from Energy dice
  if (counts.energy > 0) {
    const eGain =
      counts.energy + (hasKotCard(state, actor, "friend_of_children") ? 1 : 0);
    actor.energy += eGain;
    notes.push(`+${eGain} Năng lượng`);
  }

  // 3. Hearts: cure Poison/Shrink tokens or heal HP (outside Tokyo)
  if (counts.heart > 0) {
    let heartsLeft = counts.heart;
    // Outside Tokyo: heal HP first when wounded, or cure tokens when at full HP / extra hearts
    if (!isInTokyo(state, actor.seatNo)) {
      const healed = healPlayer(state, actor, heartsLeft, false);
      if (healed > 0) {
        notes.push(`+${healed} Máu`);
      }
      // Also allow remaining hearts (or hearts beyond needed HP) to remove Poison/Shrink tokens
      const usedForHp = Math.min(heartsLeft, healed);
      heartsLeft = Math.max(0, heartsLeft - usedForHp);
    }
    while (heartsLeft > 0 && actor.tokens.poison > 0) {
      actor.tokens.poison -= 1;
      heartsLeft -= 1;
      notes.push("Giải 1 Độc");
    }
    while (heartsLeft > 0 && actor.tokens.shrink > 0) {
      actor.tokens.shrink -= 1;
      heartsLeft -= 1;
      notes.push("Giải 1 Thu Nhỏ");
    }
  }

  pushAction(
    state,
    events,
    {
      kind: "resolve_dice",
      actorSeatNo: actor.seatNo,
      labelVi:
        notes.length > 0
          ? `${actor.displayName} chốt xúc xắc: ${notes.join(", ")}.`
          : `${actor.displayName} chốt xúc xắc.`,
    },
    nowMs,
    "KOT_RESOLVE_DICE"
  );

  if (checkWinCondition(state, events, nowMs)) return;

  // 4. Claws & Combat Damage
  const actorInTokyo = isInTokyo(state, actor.seatNo);
  let baseDmg = counts.claw;
  if (hasKotCard(state, actor, "acid_attack")) baseDmg += 1;
  if (counts.claw >= 1 && hasKotCard(state, actor, "spiked_tail")) baseDmg += 1;
  if (counts.claw >= 1 && actorInTokyo && hasKotCard(state, actor, "urbavore")) {
    baseDmg += 1;
  }
  if (counts["2"] >= 3 && hasKotCard(state, actor, "poison_quills")) {
    baseDmg += 2;
  }

  const hitsByTarget = new Map<number, KotPendingHit>();
  const addHit = (
    targetSeatNo: number,
    amount: number,
    fromOutsideIntoTokyo: boolean,
    isClawHit: boolean
  ) => {
    if (amount <= 0 || targetSeatNo === actor.seatNo) return;
    const prev = hitsByTarget.get(targetSeatNo);
    if (prev) {
      prev.amount += amount;
      prev.fromOutsideIntoTokyo = prev.fromOutsideIntoTokyo || fromOutsideIntoTokyo;
      prev.applyPoison = prev.applyPoison || (isClawHit && hasKotCard(state, actor, "poison_spit"));
      prev.applyShrink = prev.applyShrink || (isClawHit && hasKotCard(state, actor, "shrink_ray"));
    } else {
      hitsByTarget.set(targetSeatNo, {
        targetSeatNo,
        amount,
        sourceSeatNo: actor.seatNo,
        fromOutsideIntoTokyo,
        applyPoison: isClawHit && hasKotCard(state, actor, "poison_spit"),
        applyShrink: isClawHit && hasKotCard(state, actor, "shrink_ray"),
        reactResolved: false,
        wingsActive: false,
        camouflageRolled: false,
        appliedDamage: 0,
      });
    }
  };

  if (baseDmg > 0) {
    if (!actorInTokyo) {
      state.pendingAttackerEnterTokyo = true;
    }

    if (hasKotCard(state, actor, "nova_breath")) {
      for (const other of getLivingPlayers(state)) {
        if (other.seatNo === actor.seatNo) continue;
        const targetInTokyo = isInTokyo(state, other.seatNo);
        const burrow =
          !actorInTokyo && targetInTokyo && hasKotCard(state, actor, "burrowing")
            ? 1
            : 0;
        addHit(
          other.seatNo,
          baseDmg + burrow,
          !actorInTokyo && targetInTokyo,
          counts.claw > 0
        );
      }
    } else if (actorInTokyo) {
      for (const other of getLivingPlayers(state)) {
        if (other.seatNo === actor.seatNo || isInTokyo(state, other.seatNo)) {
          continue;
        }
        addHit(other.seatNo, baseDmg, false, counts.claw > 0);
      }
    } else {
      const burrow = hasKotCard(state, actor, "burrowing") ? 1 : 0;
      for (const other of getLivingPlayers(state)) {
        if (other.seatNo === actor.seatNo || !isInTokyo(state, other.seatNo)) {
          continue;
        }
        addHit(other.seatNo, baseDmg + burrow, true, counts.claw > 0);
      }
    }
  }

  // Fire Breathing hits adjacent living neighbors when rolling >= 1 Claw
  if (counts.claw >= 1 && hasKotCard(state, actor, "fire_breathing")) {
    for (const neighborSeat of getAdjacentLivingNeighbors(state, actor.seatNo)) {
      addHit(
        neighborSeat,
        1,
        !actorInTokyo && isInTokyo(state, neighborSeat),
        false
      );
    }
  }

  state.pendingHits = Array.from(hitsByTarget.values());
  advanceAfterDiceResolution(state, events, nowMs);
}

function applyPurchasedCard(
  state: KotState,
  buyer: KotPlayerState,
  card: KotCardDef,
  events: MatchEventRecord[],
  nowMs: number
): boolean {
  if (hasKotCard(state, buyer, "dedicated_news_team")) {
    buyer.vp += 1;
  }

  if (card.kind === "keep") {
    buyer.keepCards.push(card.id);
    if (card.key === "even_bigger") {
      buyer.maxHp += 2;
      buyer.hp = Math.min(buyer.maxHp, buyer.hp + 2);
    } else if (card.key === "smoke_clouds") {
      buyer.tokens.smoke += 3;
    }
    pushAction(
      state,
      events,
      {
        kind: "buy_card",
        actorSeatNo: buyer.seatNo,
        cardId: card.id,
        labelVi: `${buyer.displayName} mua thẻ Giữ [${card.nameVi}] (${card.cost}⚡).`,
      },
      nowMs,
      "KOT_BUY_CARD"
    );
    return checkWinCondition(state, events, nowMs);
  }

  // Discard Card immediate resolution
  state.discardCardIds.push(card.id);
  switch (card.key) {
    case "apartment_building":
      buyer.vp += 3;
      break;
    case "commuter_train":
      buyer.vp += 2;
      break;
    case "corner_store":
      buyer.vp += 1;
      break;
    case "skyscraper":
      buyer.vp += 4;
      break;
    case "energize":
      buyer.energy += 9;
      break;
    case "battery_monster":
      buyer.energy += 6;
      break;
    case "heal":
      healPlayer(state, buyer, 2, true);
      break;
    case "nuclear_power_plant":
      buyer.vp += 2;
      healPlayer(state, buyer, 3, true);
      break;
    case "frenzy":
      buyer.extraTurnQueued = true;
      break;
    case "media_blitz":
      buyer.vp += isInTokyo(state, buyer.seatNo) ? 3 : 2;
      break;
    case "drop_from_high_altitude":
      buyer.vp += 2;
      if (state.tokyoCitySeatNo === null && !isInTokyo(state, buyer.seatNo)) {
        state.tokyoCitySeatNo = buyer.seatNo;
        buyer.vp += 1;
      }
      break;
    case "death_from_above":
      buyer.vp += 2;
      if (!isInTokyo(state, buyer.seatNo)) {
        if (state.tokyoCitySeatNo !== null) {
          state.tokyoCitySeatNo = buyer.seatNo;
        } else {
          state.tokyoCitySeatNo = buyer.seatNo;
        }
      }
      break;
    case "evacuation_orders":
      for (const other of getLivingPlayers(state)) {
        if (other.seatNo !== buyer.seatNo) {
          other.vp = Math.max(0, other.vp - 5);
        }
      }
      break;
    case "vast_storm":
      buyer.vp += 2;
      for (const other of getLivingPlayers(state)) {
        if (other.seatNo !== buyer.seatNo) {
          other.energy = Math.max(0, other.energy - Math.floor(other.energy / 2));
        }
      }
      break;
    case "fire_blast":
      for (const other of getLivingPlayers(state)) {
        if (other.seatNo !== buyer.seatNo) {
          other.hp -= 2;
          state.dealtDamageThisTurn = true;
          checkElimination(state, other, events, nowMs);
        }
      }
      break;
    case "gas_refinery":
      buyer.vp += 2;
      for (const other of getLivingPlayers(state)) {
        if (other.seatNo !== buyer.seatNo) {
          other.hp -= 3;
          state.dealtDamageThisTurn = true;
          checkElimination(state, other, events, nowMs);
        }
      }
      break;
    case "high_altitude_bombing":
      for (const p of getLivingPlayers(state)) {
        p.hp -= 3;
        if (p.seatNo !== buyer.seatNo) state.dealtDamageThisTurn = true;
        checkElimination(state, p, events, nowMs);
      }
      break;
    case "jet_fighters":
      buyer.vp += 5;
      buyer.hp -= 4;
      checkElimination(state, buyer, events, nowMs);
      break;
    case "national_guard":
      buyer.vp += 2;
      buyer.hp -= 2;
      checkElimination(state, buyer, events, nowMs);
      break;
    case "tanks":
      buyer.vp += 4;
      buyer.hp -= 3;
      checkElimination(state, buyer, events, nowMs);
      break;
  }

  pushAction(
    state,
    events,
    {
      kind: "buy_card",
      actorSeatNo: buyer.seatNo,
      cardId: card.id,
      labelVi: `${buyer.displayName} kích hoạt thẻ [${card.nameVi}] (${card.summaryVi})`,
    },
    nowMs,
    "KOT_BUY_CARD"
  );

  return checkWinCondition(state, events, nowMs);
}

function maybeTriggerOpportunist(
  state: KotState,
  revealedMarketIdx: number
): void {
  if (state.step === "MatchOver") return;
  const cardId = state.marketCardIds[revealedMarketIdx];
  const card = cardId ? getKotCard(cardId) : undefined;
  if (!card) return;

  const clockwise = getClockwiseSeatsFrom(state, state.activeSeatNo);
  const eligible = clockwise.filter((seatNo) => {
    const p = getPlayer(state, seatNo);
    if (!p || !p.alive) return false;
    if (!hasKotCard(state, p, "opportunist")) return false;
    return p.energy >= getEffectiveCardCost(state, p, card);
  });

  if (eligible.length > 0) {
    state.step = "OpportunistStep";
    state.opportunistMarketIndex = revealedMarketIdx;
    state.opportunistQueueSeatNos = eligible;
    state.pendingActorSeatNos = [eligible[0]];
  }
}

function finishTurnAndAdvance(
  state: KotState,
  events: MatchEventRecord[],
  nowMs: number
): void {
  const actor = getPlayer(state, state.activeSeatNo);
  if (actor && actor.alive) {
    // 1. Poison token damage
    if (actor.tokens.poison > 0) {
      actor.hp -= actor.tokens.poison;
      checkElimination(state, actor, events, nowMs);
      if (checkWinCondition(state, events, nowMs)) return;
    }

    if (actor.alive) {
      // 2. End-of-turn Keep cards
      if (hasKotCard(state, actor, "energy_hoarder")) {
        const bonus = Math.floor(actor.energy / 6);
        if (bonus > 0) actor.vp += bonus;
      }
      if (hasKotCard(state, actor, "solar_powered") && actor.energy === 0) {
        actor.energy += 1;
      }
      if (hasKotCard(state, actor, "herbivore") && !state.dealtDamageThisTurn) {
        actor.vp += 1;
      }
      if (hasKotCard(state, actor, "rooting_for_the_underdog")) {
        const others = getLivingPlayers(state).filter(
          (p) => p.seatNo !== actor.seatNo
        );
        if (others.length > 0 && others.every((o) => actor.vp < o.vp)) {
          actor.vp += 1;
        }
      }
      if (checkWinCondition(state, events, nowMs)) return;
    }
  }

  // 3. Extra turn (Frenzy / Freeze Time)
  if (actor && actor.alive && actor.extraTurnQueued) {
    const isFreeze = hasKotCard(state, actor, "freeze_time");
    actor.extraTurnQueued = false;
    state.turnNumber += 1;
    beginTurnForSeat(state, actor.seatNo, events, nowMs, isFreeze);
    return;
  }

  // 4. Advance clockwise to next living player
  const nextList = getClockwiseSeatsFrom(state, state.activeSeatNo);
  const nextSeat = nextList[0] ?? state.activeSeatNo;
  state.turnNumber += 1;
  beginTurnForSeat(state, nextSeat, events, nowMs, false);
}

// ================= BOT AI =================

function chooseBotCommand(state: KotState, botSeatNo: number): KotCommand | null {
  const bot = getPlayer(state, botSeatNo);
  if (!bot) return null;

  if (state.step === "MonsterPickStep") {
    if (bot.monsterId !== null) return null;
    const taken = new Set(
      state.players.map((p) => p.monsterId).filter((m): m is KotMonsterId => Boolean(m))
    );
    const available = KOT_MONSTER_IDS.filter((m) => !taken.has(m));
    if (available.length === 0) return null;
    return {
      type: "PICK_MONSTER",
      monsterId: available[botSeatNo % available.length],
    };
  }

  if (state.step === "PsychicProbeStep") {
    if (!state.pendingActorSeatNos.includes(botSeatNo)) return null;
    // Reroll an opponent's best die (e.g. a '3' or 'claw')
    const clawIdx = state.dice.findIndex((d) => d.face === "claw");
    const threeIdx = state.dice.findIndex((d) => d.face === "3");
    const targetIdx = clawIdx >= 0 ? clawIdx : threeIdx;
    if (targetIdx >= 0) {
      return { type: "PSYCHIC_PROBE_REROLL", dieIndex: targetIdx };
    }
    return { type: "PSYCHIC_PROBE_SKIP" };
  }

  if (state.step === "DamageReactStep") {
    if (!state.pendingActorSeatNos.includes(botSeatNo)) return null;
    const hit = state.pendingHits.find(
      (h) => h.targetSeatNo === botSeatNo && !h.reactResolved
    );
    if (!hit) return { type: "REACT_ACCEPT_DAMAGE" };
    if (
      hasKotCard(state, bot, "wings") &&
      bot.energy >= 2 &&
      (hit.amount >= 3 || bot.hp - hit.amount <= 2)
    ) {
      return { type: "REACT_USE_WINGS" };
    }
    if (hasKotCard(state, bot, "camouflage") && !hit.camouflageRolled) {
      return { type: "REACT_USE_CAMOUFLAGE" };
    }
    if (
      hasKotCard(state, bot, "rapid_healing") &&
      bot.energy >= 2 &&
      !isInTokyo(state, botSeatNo) &&
      bot.hp - hit.amount <= 1
    ) {
      return { type: "REACT_RAPID_HEAL" };
    }
    return { type: "REACT_ACCEPT_DAMAGE" };
  }

  if (state.step === "YieldTokyoStep") {
    if (!state.pendingYieldSeatNos.includes(botSeatNo)) return null;
    const shouldYield =
      bot.hp <= 4 ||
      (hasKotCard(state, bot, "jets") && bot.hp <= 7) ||
      (bot.hp <= 6 && getLivingPlayers(state).length >= 4);
    return { type: "YIELD_TOKYO", yieldTokyo: shouldYield };
  }

  if (state.step === "OpportunistStep") {
    if (!state.pendingActorSeatNos.includes(botSeatNo)) return null;
    const idx = state.opportunistMarketIndex;
    const card = idx !== null ? getKotCard(state.marketCardIds[idx]) : undefined;
    if (card && bot.energy >= getEffectiveCardCost(state, bot, card)) {
      if (card.cost <= 5 || card.category === "vp" || card.key === "extra_head") {
        return { type: "OPPORTUNIST_BUY" };
      }
    }
    return { type: "OPPORTUNIST_SKIP" };
  }

  if (state.activeSeatNo !== botSeatNo || !bot.alive) return null;

  if (state.step === "RollStep") {
    if (state.rollsLeft > 0) {
      const inTokyo = isInTokyo(state, botSeatNo);
      const lowHp = bot.hp <= 5 && !inTokyo;
      const counts: Record<KotDieFace, number> = {
        "1": 0,
        "2": 0,
        "3": 0,
        claw: 0,
        heart: 0,
        energy: 0,
      };
      for (const d of state.dice) counts[d.face] += 1;

      const wantFace = (f: KotDieFace): boolean => {
        if (lowHp && f === "heart") return true;
        if (f === "claw" && (inTokyo || bot.hp >= 6)) return true;
        if (f === "energy" && bot.energy < 6) return true;
        if ((f === "3" || f === "2") && counts[f] >= 2) return true;
        if (f === "1" && counts["1"] >= 3) return true;
        return false;
      };

      for (let i = 0; i < state.dice.length; i++) {
        const shouldLock = wantFace(state.dice[i].face);
        if (state.dice[i].locked !== shouldLock) {
          return { type: "TOGGLE_LOCK_DIE", dieIndex: i };
        }
      }
      if (state.dice.some((d) => !d.locked)) {
        return { type: "REROLL_DICE" };
      }
    }
    return { type: "CONFIRM_ROLL" };
  }

  if (state.step === "BuyStep") {
    if (
      hasKotCard(state, bot, "rapid_healing") &&
      bot.energy >= 2 &&
      !isInTokyo(state, botSeatNo) &&
      bot.hp <= 5
    ) {
      return { type: "USE_RAPID_HEALING" };
    }
    // Buy best affordable card in market
    let bestIdx = -1;
    let bestScore = -1;
    state.marketCardIds.forEach((cid, idx) => {
      const card = getKotCard(cid);
      if (!card) return;
      const cost = getEffectiveCardCost(state, bot, card);
      if (bot.energy < cost) return;
      // Avoid self-lethal cards
      if (
        (card.key === "jet_fighters" && bot.hp <= 4) ||
        (card.key === "tanks" && bot.hp <= 3) ||
        (card.key === "high_altitude_bombing" && bot.hp <= 3) ||
        (card.key === "national_guard" && bot.hp <= 2)
      ) {
        return;
      }
      let score = card.cost * 2 + (card.kind === "keep" ? 4 : 1);
      if (card.key === "extra_head" || card.key === "giant_brain") score += 10;
      if (card.category === "vp" && bot.vp >= state.config.targetVp - 5) {
        score += 12;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) {
      return { type: "BUY_MARKET_CARD", marketIndex: bestIdx };
    }
    return { type: "END_TURN" };
  }

  return null;
}

// ================= CARTRIDGE EXPORT =================

export const kingOfTokyoCartridge: GameCartridge<
  KotConfig,
  KotState,
  KotCommand,
  KotPlayerView
> = {
  cartridgeId: "king-of-tokyo",
  title: "King of Tokyo",
  subtitle: "Đại Chiến Quái Thú Tokyo • 2–6 Người • 66 Thẻ Power Cards",
  description:
    "Hóa thân thành 1 trong 6 Kaiju khổng lồ tranh giành bá chủ Tokyo! Tung 6 xúc xắc đen, chiếm giữ Tokyo City & Tokyo Bay, săn 66 thẻ Power Cards bản 2nd Edition và đạt 20★ hoặc hạ gục toàn bộ đối thủ.",
  minSeats: 2,
  maxSeats: 6,
  available: true,

  defaultConfig(): KotConfig {
    return {
      targetVp: 20,
      reactionSeconds: 15,
      seatMonsters: {},
    };
  },

  validateConfig(config, seatCount) {
    if (seatCount < 2 || seatCount > 6) {
      return {
        valid: false,
        error: "King of Tokyo cần từ 2 đến 6 người chơi.",
      };
    }
    const target = config?.targetVp ?? 20;
    if (target !== 15 && target !== 20) {
      return { valid: false, error: "Mục tiêu điểm thắng phải là 15★ hoặc 20★." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const cleanConfig: KotConfig = {
      targetVp: config?.targetVp === 15 ? 15 : 20,
      reactionSeconds:
        config?.reactionSeconds === 0 || config?.reactionSeconds === 30
          ? config.reactionSeconds
          : 15,
      seatMonsters: config?.seatMonsters ?? {},
    };

    const seedBase = rng
      ? Math.floor(rng() * 0xffffffff) >>> 0
      : (nowMs ^ (seats.length * 2654435761)) >>> 0;

    const shuffledDeck = shuffleArray(
      KOT_CARDS.map((c) => c.id),
      seedBase
    );
    const marketCardIds = shuffledDeck.list.slice(0, 3);
    const deckCardIds = shuffledDeck.list.slice(3);

    const orderedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo);
    const firstPickRng = nextRng(shuffledDeck.nextSeed);
    const startIdx = Math.floor(firstPickRng.value * orderedSeats.length);
    const firstSeatNo = orderedSeats[startIdx].seatNo;

    const usedMonsters = new Set<KotMonsterId>();
    const players: KotPlayerState[] = orderedSeats.map((s) => {
      const pre = cleanConfig.seatMonsters?.[String(s.seatNo)];
      let monsterId: KotMonsterId | null = null;
      if (pre && KOT_MONSTERS[pre] && !usedMonsters.has(pre)) {
        monsterId = pre;
        usedMonsters.add(pre);
      }
      return {
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed,
        monsterId,
        hp: 10,
        maxHp: 10,
        vp: 0,
        energy: 0,
        alive: true,
        keepCards: [],
        tokens: { poison: 0, shrink: 0, smoke: 0 },
        mimicTargetCardId: null,
        mimicTargetSeatNo: null,
        usedPsychicProbeThisTurn: false,
        usedHerdCullerThisTurn: false,
        usedPlotTwistThisTurn: false,
        extraTurnQueued: false,
      };
    });

    const state: KotState = {
      config: cleanConfig,
      step: "MonsterPickStep",
      turnNumber: 1,
      activeSeatNo: firstSeatNo,
      tokyoCitySeatNo: null,
      tokyoBaySeatNo: null,
      players,
      dice: [],
      rollsLeft: 2,
      dealtDamageThisTurn: false,
      pendingActorSeatNos: players
        .filter((p) => p.monsterId === null)
        .map((p) => p.seatNo),
      pendingHits: [],
      pendingYieldSeatNos: [],
      pendingAttackerEnterTokyo: false,
      opportunistMarketIndex: null,
      opportunistQueueSeatNos: [],
      marketCardIds,
      deckCardIds,
      discardCardIds: [],
      winnerSeatNo: null,
      winReasonVi: null,
      rngState: firstPickRng.nextSeed,
      actionSeq: 1,
      lastAction: {
        seq: 1,
        kind: "monster_pick",
        actorSeatNo: null,
        labelVi:
          "Đại chiến King of Tokyo bắt đầu! Mỗi người hãy chọn 1 Quái thú Kaiju cho mình.",
        timestampMs: nowMs,
      },
    };

    const events: MatchEventRecord[] = [
      {
        eventType: "KOT_MATCH_START",
        message: `Trận King of Tokyo (${players.length} Kaiju, mục tiêu ${cleanConfig.targetVp}★) bắt đầu!`,
        visibleToSeatNos: "all",
      },
    ];

    // If every player already had a pre-assigned monster, jump right into Turn 1
    if (state.players.every((p) => p.monsterId !== null)) {
      beginTurnForSeat(state, firstSeatNo, events, nowMs);
    }

    return {
      state,
      events,
      phaseDeadlineMs: getReactionDeadline(state, nowMs),
    };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    const state: KotState = structuredClone(prevState);
    const events: MatchEventRecord[] = [];

    if (state.step === "MatchOver") {
      throw new Error("Trận đấu King of Tokyo đã kết thúc.");
    }

    const actor = getPlayer(state, actorSeatNo);
    if (!actor) throw new Error("Không tìm thấy ghế người chơi.");

    switch (command.type) {
      case "PICK_MONSTER": {
        if (state.step !== "MonsterPickStep") {
          throw new Error("Đã qua pha chọn Quái thú.");
        }
        if (!KOT_MONSTERS[command.monsterId]) {
          throw new Error("Quái thú không hợp lệ.");
        }
        const takenByOther = state.players.some(
          (p) => p.seatNo !== actorSeatNo && p.monsterId === command.monsterId
        );
        if (takenByOther) {
          throw new Error("Quái thú này đã được người khác chọn.");
        }
        actor.monsterId = command.monsterId;
        state.pendingActorSeatNos = state.players
          .filter((p) => p.monsterId === null)
          .map((p) => p.seatNo);

        pushAction(
          state,
          events,
          {
            kind: "monster_pick",
            actorSeatNo,
            labelVi: `${actor.displayName} chọn ${KOT_MONSTERS[command.monsterId].name}!`,
          },
          nowMs,
          "KOT_PICK_MONSTER"
        );

        if (state.players.every((p) => p.monsterId !== null)) {
          beginTurnForSeat(state, state.activeSeatNo, events, nowMs);
        }
        break;
      }

      case "TOGGLE_LOCK_DIE": {
        if (state.step !== "RollStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ người đang tới lượt mới được khóa xúc xắc.");
        }
        const die = state.dice[command.dieIndex];
        if (!die) throw new Error("Viên xúc xắc không tồn tại.");
        die.locked = !die.locked;
        state.actionSeq += 1;
        break;
      }

      case "REROLL_DICE": {
        if (state.step !== "RollStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Không thể tung lại lúc này.");
        }
        const unlocked = state.dice.filter((d) => !d.locked);
        if (unlocked.length === 0) {
          throw new Error("Hãy mở khóa ít nhất 1 viên xúc xắc để tung lại.");
        }
        let usedSmoke = false;
        if (state.rollsLeft > 0) {
          state.rollsLeft -= 1;
        } else if (actor.tokens.smoke > 0) {
          actor.tokens.smoke -= 1;
          usedSmoke = true;
          if (actor.tokens.smoke === 0) {
            const idx = actor.keepCards.indexOf("smoke_clouds");
            if (idx >= 0) {
              actor.keepCards.splice(idx, 1);
              state.discardCardIds.push("smoke_clouds");
            }
          }
        } else {
          throw new Error("Đã hết lượt tung lại xúc xắc.");
        }

        for (const d of unlocked) {
          const r = rollFace(state.rngState);
          state.rngState = r.nextSeed;
          d.face = r.face;
        }

        pushAction(
          state,
          events,
          {
            kind: "roll",
            actorSeatNo,
            labelVi: usedSmoke
              ? `${actor.displayName} dùng 1 token Khói tung lại ${unlocked.length} xúc xắc!`
              : `${actor.displayName} tung lại ${unlocked.length} xúc xắc (còn ${state.rollsLeft} lần).`,
          },
          nowMs,
          "KOT_REROLL"
        );
        break;
      }

      case "BACKGROUND_DWELLER_REROLL": {
        if (state.step !== "RollStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Không thể dùng Kẻ Ẩn Mình lúc này.");
        }
        if (!hasKotCard(state, actor, "background_dweller")) {
          throw new Error("Bạn không có thẻ Kẻ Ẩn Mình.");
        }
        const die = state.dice[command.dieIndex];
        if (!die || die.face !== "3") {
          throw new Error("Kẻ Ẩn Mình chỉ tung lại viên xúc xắc đang ra mặt [3].");
        }
        const r = rollFace(state.rngState);
        state.rngState = r.nextSeed;
        die.face = r.face;
        pushAction(
          state,
          events,
          {
            kind: "modify_die",
            actorSeatNo,
            labelVi: `${actor.displayName} dùng Kẻ Ẩn Mình tung lại mặt [3] thành [${r.face}].`,
          },
          nowMs
        );
        break;
      }

      case "USE_STRETCHY": {
        if (state.step !== "RollStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Không thể dùng Co Giãn lúc này.");
        }
        if (!hasKotCard(state, actor, "stretchy")) {
          throw new Error("Bạn không có thẻ Co Giãn Đàn Hồi.");
        }
        if (actor.energy < 2) throw new Error("Cần 2 Năng lượng để dùng Co Giãn.");
        const die = state.dice[command.dieIndex];
        if (!die || !DIE_FACES.includes(command.newFace)) {
          throw new Error("Mặt xúc xắc không hợp lệ.");
        }
        actor.energy -= 2;
        die.face = command.newFace;
        die.locked = true;
        pushAction(
          state,
          events,
          {
            kind: "modify_die",
            actorSeatNo,
            labelVi: `${actor.displayName} trả 2⚡ dùng Co Giãn đổi xúc xắc thành [${command.newFace}].`,
          },
          nowMs
        );
        break;
      }

      case "USE_PLOT_TWIST": {
        if (state.step !== "RollStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Không thể dùng Cú Lật Kịch Bản lúc này.");
        }
        const cardIdx = actor.keepCards.indexOf("plot_twist");
        if (cardIdx < 0) throw new Error("Bạn không có thẻ Cú Lật Kịch Bản.");
        const die = state.dice[command.dieIndex];
        if (!die || !DIE_FACES.includes(command.newFace)) {
          throw new Error("Mặt xúc xắc không hợp lệ.");
        }
        actor.keepCards.splice(cardIdx, 1);
        state.discardCardIds.push("plot_twist");
        die.face = command.newFace;
        die.locked = true;
        pushAction(
          state,
          events,
          {
            kind: "modify_die",
            actorSeatNo,
            labelVi: `${actor.displayName} kích hoạt Cú Lật Kịch Bản đổi xúc xắc thành [${command.newFace}]!`,
          },
          nowMs
        );
        break;
      }

      case "USE_HERD_CULLER": {
        if (state.step !== "RollStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Không thể dùng Tinh Chỉnh Bầy Đàn lúc này.");
        }
        if (!hasKotCard(state, actor, "herd_culler")) {
          throw new Error("Bạn không có thẻ Tinh Chỉnh Bầy Đàn.");
        }
        if (actor.usedHerdCullerThisTurn) {
          throw new Error("Mỗi lượt chỉ dùng Tinh Chỉnh Bầy Đàn 1 lần.");
        }
        const die = state.dice[command.dieIndex];
        if (!die) throw new Error("Viên xúc xắc không hợp lệ.");
        die.face = "1";
        die.locked = true;
        actor.usedHerdCullerThisTurn = true;
        pushAction(
          state,
          events,
          {
            kind: "modify_die",
            actorSeatNo,
            labelVi: `${actor.displayName} dùng Tinh Chỉnh Bầy Đàn đổi xúc xắc sang [1].`,
          },
          nowMs
        );
        break;
      }

      case "SET_MIMIC_TARGET": {
        if (
          (state.step !== "RollStep" && state.step !== "BuyStep") ||
          state.activeSeatNo !== actorSeatNo
        ) {
          throw new Error("Chỉ đổi mục tiêu Mimic trong lượt của bạn.");
        }
        if (!actor.keepCards.includes("mimic")) {
          throw new Error("Bạn không sở hữu thẻ Kẻ Bắt Chước (Mimic).");
        }
        const targetOwner = getPlayer(state, command.targetSeatNo);
        if (
          !targetOwner ||
          !targetOwner.alive ||
          targetOwner.seatNo === actorSeatNo ||
          !targetOwner.keepCards.includes(command.cardId)
        ) {
          throw new Error("Thẻ mục tiêu Mimic không hợp lệ.");
        }
        const needCost = actor.mimicTargetCardId !== null ? 1 : 0;
        if (actor.energy < needCost) {
          throw new Error("Cần 1 Năng lượng để di chuyển token Mimic.");
        }
        actor.energy -= needCost;
        actor.mimicTargetSeatNo = command.targetSeatNo;
        actor.mimicTargetCardId = command.cardId;
        const mCard = getKotCard(command.cardId);
        pushAction(
          state,
          events,
          {
            kind: "react",
            actorSeatNo,
            cardId: command.cardId,
            labelVi: `${actor.displayName} sao chép [${mCard?.nameVi ?? command.cardId}] của ${targetOwner.displayName}!`,
          },
          nowMs
        );
        break;
      }

      case "CONFIRM_ROLL": {
        if (state.step !== "RollStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Không phải lượt chốt xúc xắc của bạn.");
        }
        const probeHolders = getClockwiseSeatsFrom(state, actorSeatNo).filter(
          (sno) => {
            const p = getPlayer(state, sno);
            return (
              p &&
              p.alive &&
              hasKotCard(state, p, "psychic_probe") &&
              !p.usedPsychicProbeThisTurn
            );
          }
        );
        if (probeHolders.length > 0) {
          state.step = "PsychicProbeStep";
          state.pendingActorSeatNos = [probeHolders[0]];
        } else {
          resolveRolledDice(state, events, nowMs);
        }
        break;
      }

      case "PSYCHIC_PROBE_REROLL": {
        if (
          state.step !== "PsychicProbeStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải lượt dùng Thăm Dò Tâm Linh của bạn.");
        }
        const die = state.dice[command.dieIndex];
        if (!die) throw new Error("Viên xúc xắc không tồn tại.");
        const r = rollFace(state.rngState);
        state.rngState = r.nextSeed;
        die.face = r.face;
        actor.usedPsychicProbeThisTurn = true;

        let lostCardNote = "";
        if (r.face === "heart") {
          const idx = actor.keepCards.indexOf("psychic_probe");
          if (idx >= 0) {
            actor.keepCards.splice(idx, 1);
            state.discardCardIds.push("psychic_probe");
            lostCardNote = " (ra mặt Tim nên mất thẻ Thăm Dò Tâm Linh!)";
          }
        }
        pushAction(
          state,
          events,
          {
            kind: "react",
            actorSeatNo,
            labelVi: `${actor.displayName} dùng Thăm Dò Tâm Linh ép tung lại thành [${r.face}]${lostCardNote}`,
          },
          nowMs
        );

        const nextHolders = getClockwiseSeatsFrom(
          state,
          state.activeSeatNo
        ).filter((sno) => {
          const p = getPlayer(state, sno);
          return (
            p &&
            p.alive &&
            hasKotCard(state, p, "psychic_probe") &&
            !p.usedPsychicProbeThisTurn
          );
        });
        if (nextHolders.length > 0) {
          state.pendingActorSeatNos = [nextHolders[0]];
        } else {
          state.pendingActorSeatNos = [];
          resolveRolledDice(state, events, nowMs);
        }
        break;
      }

      case "PSYCHIC_PROBE_SKIP": {
        if (
          state.step !== "PsychicProbeStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải lượt phản ứng của bạn.");
        }
        actor.usedPsychicProbeThisTurn = true;
        const nextHolders = getClockwiseSeatsFrom(
          state,
          state.activeSeatNo
        ).filter((sno) => {
          const p = getPlayer(state, sno);
          return (
            p &&
            p.alive &&
            hasKotCard(state, p, "psychic_probe") &&
            !p.usedPsychicProbeThisTurn
          );
        });
        if (nextHolders.length > 0) {
          state.pendingActorSeatNos = [nextHolders[0]];
        } else {
          state.pendingActorSeatNos = [];
          resolveRolledDice(state, events, nowMs);
        }
        break;
      }

      case "REACT_USE_WINGS": {
        if (
          state.step !== "DamageReactStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải cửa sổ phòng thủ của bạn.");
        }
        if (!hasKotCard(state, actor, "wings") || actor.energy < 2) {
          throw new Error("Cần thẻ Đôi Cánh và 2 Năng lượng.");
        }
        actor.energy -= 2;
        for (const hit of state.pendingHits) {
          if (hit.targetSeatNo === actorSeatNo) {
            hit.wingsActive = true;
            hit.reactResolved = true;
          }
        }
        pushAction(
          state,
          events,
          {
            kind: "react",
            actorSeatNo,
            labelVi: `${actor.displayName} trả 2⚡ giang Đôi Cánh chặn toàn bộ sát thương!`,
          },
          nowMs
        );
        advanceAfterDiceResolution(state, events, nowMs);
        break;
      }

      case "REACT_USE_CAMOUFLAGE": {
        if (
          state.step !== "DamageReactStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải cửa sổ phòng thủ của bạn.");
        }
        if (!hasKotCard(state, actor, "camouflage")) {
          throw new Error("Bạn không có thẻ Ngụy Trang.");
        }
        const hit = state.pendingHits.find(
          (h) => h.targetSeatNo === actorSeatNo && !h.camouflageRolled
        );
        if (!hit) throw new Error("Đã tung Ngụy Trang cho đòn đánh này rồi.");
        let blocked = 0;
        for (let i = 0; i < hit.amount; i++) {
          const r = rollFace(state.rngState);
          state.rngState = r.nextSeed;
          if (r.face === "heart") blocked += 1;
        }
        hit.amount = Math.max(0, hit.amount - blocked);
        hit.camouflageRolled = true;
        if (hit.amount === 0 || !canDefenderReact(state, hit)) {
          hit.reactResolved = true;
        }
        pushAction(
          state,
          events,
          {
            kind: "react",
            actorSeatNo,
            labelVi: `${actor.displayName} tung Ngụy Trang chặn được ${blocked} sát thương (còn ${hit.amount}).`,
          },
          nowMs
        );
        advanceAfterDiceResolution(state, events, nowMs);
        break;
      }

      case "REACT_RAPID_HEAL": {
        if (
          state.step !== "DamageReactStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải cửa sổ phòng thủ của bạn.");
        }
        if (
          !hasKotCard(state, actor, "rapid_healing") ||
          actor.energy < 2 ||
          isInTokyo(state, actorSeatNo)
        ) {
          throw new Error("Cần thẻ Hồi Phục Siêu Tốc, 2⚡ và đang đứng ngoài Tokyo.");
        }
        actor.energy -= 2;
        const healed = healPlayer(state, actor, 1, false);
        pushAction(
          state,
          events,
          {
            kind: "heal",
            actorSeatNo,
            value: healed,
            labelVi: `${actor.displayName} dùng Hồi Phục Siêu Tốc (+${healed} Máu)!`,
          },
          nowMs
        );
        advanceAfterDiceResolution(state, events, nowMs);
        break;
      }

      case "REACT_ACCEPT_DAMAGE": {
        if (
          state.step !== "DamageReactStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải cửa sổ phòng thủ của bạn.");
        }
        for (const hit of state.pendingHits) {
          if (hit.targetSeatNo === actorSeatNo) {
            hit.reactResolved = true;
          }
        }
        advanceAfterDiceResolution(state, events, nowMs);
        break;
      }

      case "YIELD_TOKYO": {
        if (
          state.step !== "YieldTokyoStep" ||
          !state.pendingYieldSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải lượt chọn Ở lại / Rút khỏi Tokyo của bạn.");
        }
        state.pendingYieldSeatNos = state.pendingYieldSeatNos.filter(
          (s) => s !== actorSeatNo
        );
        state.pendingActorSeatNos = [...state.pendingYieldSeatNos];

        if (command.yieldTokyo) {
          if (state.tokyoCitySeatNo === actorSeatNo) state.tokyoCitySeatNo = null;
          if (state.tokyoBaySeatNo === actorSeatNo) state.tokyoBaySeatNo = null;

          // Jets refunds damage taken on the triggering hit!
          const hit = state.pendingHits.find((h) => h.targetSeatNo === actorSeatNo);
          let extraNote = "";
          if (hit && hit.appliedDamage > 0 && hasKotCard(state, actor, "jets")) {
            actor.hp = Math.min(actor.maxHp, actor.hp + hit.appliedDamage);
            extraNote = ` (Động Cơ Phản Lực hồi lại ${hit.appliedDamage} HP!)`;
          }
          // Burrowing deals +1 extra damage when yielding
          const attacker = getPlayer(state, state.activeSeatNo);
          if (attacker && hasKotCard(state, attacker, "burrowing")) {
            actor.hp -= 1;
            extraNote += " (bị Độn Thổ rút thêm 1 HP!)";
            checkElimination(state, actor, events, nowMs);
          }

          pushAction(
            state,
            events,
            {
              kind: "yield_tokyo",
              actorSeatNo,
              labelVi: `${actor.displayName} rút khỏi Tokyo!${extraNote}`,
            },
            nowMs,
            "KOT_YIELD_TOKYO"
          );
          if (checkWinCondition(state, events, nowMs)) break;
        } else {
          pushAction(
            state,
            events,
            {
              kind: "enter_tokyo",
              actorSeatNo,
              labelVi: `${actor.displayName} quyết định cố thủ ở lại Tokyo!`,
            },
            nowMs
          );
        }

        if (state.pendingYieldSeatNos.length === 0) {
          if (state.pendingAttackerEnterTokyo) {
            enterTokyoIfVacant(state, state.activeSeatNo, events, nowMs);
            state.pendingAttackerEnterTokyo = false;
            if (checkWinCondition(state, events, nowMs)) break;
          }
          state.pendingHits = [];
          state.step = "BuyStep";
        }
        break;
      }

      case "BUY_MARKET_CARD": {
        if (state.step !== "BuyStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ mua thẻ Power trong pha Mua của bạn.");
        }
        const cardId = state.marketCardIds[command.marketIndex];
        const card = cardId ? getKotCard(cardId) : undefined;
        if (!card) throw new Error("Thẻ trên Chợ không tồn tại.");
        const cost = getEffectiveCardCost(state, actor, card);
        if (actor.energy < cost) {
          throw new Error(`Không đủ Năng lượng (cần ${cost}⚡).`);
        }
        actor.energy -= cost;
        const matchEnded = applyPurchasedCard(state, actor, card, events, nowMs);
        if (matchEnded) break;
        const drawn = refillMarketSlot(state, command.marketIndex);
        if (drawn) {
          maybeTriggerOpportunist(state, command.marketIndex);
        }
        break;
      }

      case "BUY_TOP_DECK_CARD": {
        if (state.step !== "BuyStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ mua lá đỉnh chồng bài trong pha Mua.");
        }
        if (!hasKotCard(state, actor, "made_in_a_lab")) {
          throw new Error("Cần thẻ Chế Tạo Phòng Lab để mua trực tiếp lá đỉnh.");
        }
        const topId = state.deckCardIds[0];
        const card = topId ? getKotCard(topId) : undefined;
        if (!card) throw new Error("Chồng bài Power đã hết.");
        const cost = getEffectiveCardCost(state, actor, card);
        if (actor.energy < cost) {
          throw new Error(`Không đủ Năng lượng (cần ${cost}⚡).`);
        }
        actor.energy -= cost;
        state.deckCardIds.shift();
        applyPurchasedCard(state, actor, card, events, nowMs);
        break;
      }

      case "BUY_OPPONENT_KEEP_CARD": {
        if (state.step !== "BuyStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ mua thẻ của đối thủ trong pha Mua.");
        }
        if (!hasKotCard(state, actor, "parasitic_tentacles")) {
          throw new Error("Cần thẻ Xúc Tu Ký Sinh để mua thẻ của đối thủ.");
        }
        const owner = getPlayer(state, command.targetSeatNo);
        if (!owner || !owner.alive || owner.seatNo === actorSeatNo) {
          throw new Error("Đối thủ không hợp lệ.");
        }
        const cardIdx = owner.keepCards.indexOf(command.cardId);
        const card = cardIdx >= 0 ? getKotCard(command.cardId) : undefined;
        if (!card) throw new Error("Đối thủ không giữ thẻ này.");
        const cost = getEffectiveCardCost(state, actor, card);
        if (actor.energy < cost) {
          throw new Error(`Không đủ Năng lượng (cần ${cost}⚡).`);
        }
        actor.energy -= cost;
        owner.energy += cost;
        owner.keepCards.splice(cardIdx, 1);
        actor.keepCards.push(card.id);
        if (card.key === "even_bigger") {
          owner.maxHp = Math.max(10, owner.maxHp - 2);
          owner.hp = Math.min(owner.hp, owner.maxHp);
          actor.maxHp += 2;
          actor.hp = Math.min(actor.maxHp, actor.hp + 2);
        }
        pushAction(
          state,
          events,
          {
            kind: "buy_card",
            actorSeatNo,
            targetSeatNos: [owner.seatNo],
            cardId: card.id,
            labelVi: `${actor.displayName} dùng Xúc Tu Ký Sinh mua lại [${card.nameVi}] từ ${owner.displayName} (${cost}⚡)!`,
          },
          nowMs
        );
        break;
      }

      case "SWEEP_MARKET": {
        if (state.step !== "BuyStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ quét Chợ trong pha Mua của bạn.");
        }
        if (actor.energy < 2) {
          throw new Error("Cần 2 Năng lượng để làm mới 3 thẻ Chợ.");
        }
        actor.energy -= 2;
        for (const cid of state.marketCardIds) {
          state.discardCardIds.push(cid);
        }
        state.marketCardIds = [];
        for (let i = 0; i < 3; i++) {
          const d = drawFromDeck(state);
          if (d) state.marketCardIds.push(d);
        }
        pushAction(
          state,
          events,
          {
            kind: "sweep_market",
            actorSeatNo,
            labelVi: `${actor.displayName} trả 2⚡ làm mới toàn bộ 3 thẻ Chợ Power!`,
          },
          nowMs,
          "KOT_SWEEP"
        );
        break;
      }

      case "SELL_KEEP_CARD": {
        if (state.step !== "BuyStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ bán thẻ Keep trong pha Mua.");
        }
        if (!hasKotCard(state, actor, "metamorph")) {
          throw new Error("Cần thẻ Biến Hình Hoán Đổi để bán lại thẻ Keep.");
        }
        const idx = actor.keepCards.indexOf(command.cardId);
        const card = idx >= 0 ? getKotCard(command.cardId) : undefined;
        if (!card) throw new Error("Bạn không sở hữu thẻ này.");
        actor.keepCards.splice(idx, 1);
        state.discardCardIds.push(card.id);
        actor.energy += card.cost;
        if (card.key === "even_bigger") {
          actor.maxHp = Math.max(10, actor.maxHp - 2);
          actor.hp = Math.min(actor.hp, actor.maxHp);
        }
        pushAction(
          state,
          events,
          {
            kind: "buy_card",
            actorSeatNo,
            cardId: card.id,
            labelVi: `${actor.displayName} dùng Biến Hình bán [${card.nameVi}] thu lại +${card.cost}⚡.`,
          },
          nowMs
        );
        break;
      }

      case "USE_RAPID_HEALING": {
        if (state.step !== "BuyStep" && state.step !== "RollStep") {
          throw new Error("Không thể dùng Hồi Phục Siêu Tốc ở bước này.");
        }
        if (state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ dùng trong lượt bạn (hoặc khi sắp chịu sát thương).");
        }
        if (!hasKotCard(state, actor, "rapid_healing")) {
          throw new Error("Bạn không có thẻ Hồi Phục Siêu Tốc.");
        }
        if (isInTokyo(state, actorSeatNo)) {
          throw new Error("Không thể hồi máu bằng Hồi Phục Siêu Tốc khi đang ở trong Tokyo.");
        }
        if (actor.energy < 2 || actor.hp >= actor.maxHp) {
          throw new Error("Cần 2 Năng lượng và máu chưa đầy.");
        }
        actor.energy -= 2;
        const healed = healPlayer(state, actor, 1, false);
        pushAction(
          state,
          events,
          {
            kind: "heal",
            actorSeatNo,
            value: healed,
            labelVi: `${actor.displayName} dùng Hồi Phục Siêu Tốc (+${healed} Máu).`,
          },
          nowMs
        );
        break;
      }

      case "USE_HEALING_RAY": {
        if (state.step !== "BuyStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ dùng Tia Trị Thương trong pha Mua của bạn.");
        }
        if (!hasKotCard(state, actor, "healing_ray")) {
          throw new Error("Bạn không có thẻ Tia Trị Thương.");
        }
        const target = getPlayer(state, command.targetSeatNo);
        if (!target || !target.alive || target.seatNo === actorSeatNo) {
          throw new Error("Mục tiêu Tia Trị Thương không hợp lệ.");
        }
        if (actor.energy < 2 || target.hp >= target.maxHp) {
          throw new Error("Cần 2 Năng lượng và mục tiêu phải đang mất máu.");
        }
        actor.energy -= 2;
        const healed = healPlayer(state, target, 1, true);
        const reimbursed = Math.min(2, target.energy);
        target.energy -= reimbursed;
        actor.energy += reimbursed;
        pushAction(
          state,
          events,
          {
            kind: "heal",
            actorSeatNo,
            targetSeatNos: [target.seatNo],
            value: healed,
            labelVi: `${actor.displayName} chiếu Tia Trị Thương hồi +${healed} Máu cho ${target.displayName} (thu lại ${reimbursed}⚡).`,
          },
          nowMs
        );
        break;
      }

      case "OPPORTUNIST_BUY": {
        if (
          state.step !== "OpportunistStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải lượt Kẻ Cơ Hội của bạn.");
        }
        const idx = state.opportunistMarketIndex;
        const card = idx !== null ? getKotCard(state.marketCardIds[idx]) : undefined;
        if (idx === null || !card) {
          state.step = "BuyStep";
          state.pendingActorSeatNos = [];
          break;
        }
        const cost = getEffectiveCardCost(state, actor, card);
        if (actor.energy < cost) {
          throw new Error(`Không đủ Năng lượng (cần ${cost}⚡).`);
        }
        actor.energy -= cost;
        const matchEnded = applyPurchasedCard(state, actor, card, events, nowMs);
        if (matchEnded) break;
        refillMarketSlot(state, idx);
        // Check again for next opportunist on newly revealed replacement
        state.opportunistMarketIndex = null;
        state.opportunistQueueSeatNos = [];
        state.pendingActorSeatNos = [];
        state.step = "BuyStep";
        maybeTriggerOpportunist(state, idx);
        break;
      }

      case "OPPORTUNIST_SKIP": {
        if (
          state.step !== "OpportunistStep" ||
          !state.pendingActorSeatNos.includes(actorSeatNo)
        ) {
          throw new Error("Không phải lượt Kẻ Cơ Hội của bạn.");
        }
        state.opportunistQueueSeatNos = state.opportunistQueueSeatNos.filter(
          (s) => s !== actorSeatNo
        );
        if (state.opportunistQueueSeatNos.length > 0) {
          state.pendingActorSeatNos = [state.opportunistQueueSeatNos[0]];
        } else {
          state.opportunistMarketIndex = null;
          state.pendingActorSeatNos = [];
          state.step = "BuyStep";
        }
        break;
      }

      case "END_TURN": {
        if (state.step !== "BuyStep" || state.activeSeatNo !== actorSeatNo) {
          throw new Error("Chỉ kết thúc lượt trong pha Mua của bạn.");
        }
        finishTurnAndAdvance(state, events, nowMs);
        break;
      }
    }

    return {
      state,
      events,
      phaseDeadlineMs: getReactionDeadline(state, nowMs),
    };
  },

  onPhaseTimeout({ state: prevState, nowMs }) {
    const state: KotState = structuredClone(prevState);
    const events: MatchEventRecord[] = [];

    if (state.step === "MonsterPickStep") {
      const taken = new Set(
        state.players.map((p) => p.monsterId).filter((m): m is KotMonsterId => Boolean(m))
      );
      const avail = KOT_MONSTER_IDS.filter((m) => !taken.has(m));
      for (const p of state.players) {
        if (p.monsterId === null && avail.length > 0) {
          p.monsterId = avail.shift()!;
        }
      }
      state.pendingActorSeatNos = [];
      beginTurnForSeat(state, state.activeSeatNo, events, nowMs);
    } else if (state.step === "PsychicProbeStep") {
      for (const sno of state.pendingActorSeatNos) {
        const p = getPlayer(state, sno);
        if (p) p.usedPsychicProbeThisTurn = true;
      }
      state.pendingActorSeatNos = [];
      resolveRolledDice(state, events, nowMs);
    } else if (state.step === "DamageReactStep") {
      for (const hit of state.pendingHits) {
        hit.reactResolved = true;
      }
      advanceAfterDiceResolution(state, events, nowMs);
    } else if (state.step === "YieldTokyoStep") {
      // Timeout defaults to Staying in Tokyo
      state.pendingYieldSeatNos = [];
      state.pendingActorSeatNos = [];
      if (state.pendingAttackerEnterTokyo) {
        enterTokyoIfVacant(state, state.activeSeatNo, events, nowMs);
        state.pendingAttackerEnterTokyo = false;
      }
      if (!checkWinCondition(state, events, nowMs)) {
        state.pendingHits = [];
        state.step = "BuyStep";
      }
    } else if (state.step === "OpportunistStep") {
      state.opportunistQueueSeatNos = [];
      state.opportunistMarketIndex = null;
      state.pendingActorSeatNos = [];
      state.step = "BuyStep";
    }

    return {
      state,
      events,
      phaseDeadlineMs: getReactionDeadline(state, nowMs),
    };
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let acc = current;
    const botSet = new Set(botSeatNos);
    let safety = 0;

    while (acc.state.step !== "MatchOver" && safety < 24) {
      safety += 1;
      let actingBot: number | null = null;

      if (
        acc.state.step === "MonsterPickStep" ||
        acc.state.step === "PsychicProbeStep" ||
        acc.state.step === "DamageReactStep" ||
        acc.state.step === "YieldTokyoStep" ||
        acc.state.step === "OpportunistStep"
      ) {
        actingBot =
          acc.state.pendingActorSeatNos.find((s) => botSet.has(s)) ?? null;
      } else if (botSet.has(acc.state.activeSeatNo)) {
        actingBot = acc.state.activeSeatNo;
      }

      if (actingBot === null) break;
      const cmd = chooseBotCommand(acc.state, actingBot);
      if (!cmd) break;

      const stepRes = this.reduce({
        state: acc.state,
        command: cmd,
        actorSeatNo: actingBot,
        nowMs: nowMs + safety,
      });
      acc = {
        state: stepRes.state,
        events: [...acc.events, ...stepRes.events],
        phaseDeadlineMs: stepRes.phaseDeadlineMs,
      };
    }

    return acc;
  },

  projectView({ state, viewerSeatNo }): KotPlayerView {
    const viewer =
      viewerSeatNo !== null ? getPlayer(state, viewerSeatNo) : undefined;
    const canPeekTop =
      Boolean(viewer) &&
      state.step === "BuyStep" &&
      state.activeSeatNo === viewerSeatNo &&
      hasKotCard(state, viewer!, "made_in_a_lab") &&
      state.deckCardIds.length > 0;
    const topDeckCardPeek = canPeekTop
      ? (getKotCard(state.deckCardIds[0]) ?? null)
      : null;

    return {
      config: state.config,
      step: state.step,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      tokyoCitySeatNo: state.tokyoCitySeatNo,
      tokyoBaySeatNo: state.tokyoBaySeatNo,
      tokyoBayEnabled: isTokyoBayEnabled(state),
      players: state.players,
      dice: state.dice,
      rollsLeft: state.rollsLeft,
      pendingActorSeatNos: state.pendingActorSeatNos,
      pendingHits: state.pendingHits,
      pendingYieldSeatNos: state.pendingYieldSeatNos,
      opportunistMarketIndex: state.opportunistMarketIndex,
      marketCards: state.marketCardIds
        .map((id) => getKotCard(id))
        .filter((c): c is KotCardDef => Boolean(c)),
      deckCount: state.deckCardIds.length,
      discardCount: state.discardCardIds.length,
      topDeckCardPeek,
      winnerSeatNo: state.winnerSeatNo,
      winReasonVi: state.winReasonVi,
      actionSeq: state.actionSeq,
      lastAction: state.lastAction,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "table",
        label: "Đấu trường Tokyo",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state) {
    return state.step === "MatchOver";
  },

  getWinningFaction(state) {
    if (state.winnerSeatNo === null) return null;
    const winner = getPlayer(state, state.winnerSeatNo);
    return winner?.displayName ?? `Seat ${state.winnerSeatNo}`;
  },
};
