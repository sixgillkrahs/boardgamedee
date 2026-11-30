import {
  JAIPUR_GOOD_META,
  JAIPUR_GOODS_ORDER,
  JAIPUR_HAND_LIMIT,
  type JaipurCard,
  type JaipurCommand,
  type JaipurGoodType,
  type JaipurPlayerState,
  type JaipurState,
} from "./types";

const BONUS_EV: Record<3 | 4 | 5, number> = {
  3: 2.0,
  4: 5.0,
  5: 8.8,
};

function countHandByGood(hand: JaipurCard[]): Record<JaipurGoodType, number> {
  const counts: Record<JaipurGoodType, number> = {
    diamond: 0,
    gold: 0,
    silver: 0,
    cloth: 0,
    spice: 0,
    leather: 0,
  };
  for (const c of hand) {
    if (c.type !== "camel") {
      counts[c.type]++;
    }
  }
  return counts;
}

function topTokenValuesSum(
  state: JaipurState,
  good: JaipurGoodType,
  count: number
): number {
  const pile = state.goodsTokens[good];
  let sum = 0;
  const take = Math.min(pile.length, count);
  for (let i = 0; i < take; i++) {
    sum += pile[i].value;
  }
  return sum;
}

function estimateGoodUnitValue(state: JaipurState, good: JaipurGoodType): number {
  const pile = state.goodsTokens[good];
  if (pile.length === 0) return 0.5;
  const top = pile[0].value;
  const second = pile[1]?.value ?? top * 0.7;
  return (top + second) * 0.5;
}

function countEmptyPiles(state: JaipurState): number {
  let empty = 0;
  for (const g of JAIPUR_GOODS_ORDER) {
    if (state.goodsTokens[g].length === 0) empty++;
  }
  return empty;
}

function evaluateSellCandidate(
  state: JaipurState,
  me: JaipurPlayerState,
  good: JaipurGoodType,
  count: number,
  isHard: boolean
): number {
  const meta = JAIPUR_GOOD_META[good];
  if (count < meta.minSell) return -999;

  const pile = state.goodsTokens[good];
  const immediatePts = topTokenValuesSum(state, good, count);
  const bonusTier: 3 | 4 | 5 | null =
    count >= 5 ? 5 : count === 4 ? 4 : count === 3 ? 3 : null;
  const bonusEv =
    bonusTier && state.bonusTokens[bonusTier].length > 0
      ? BONUS_EV[bonusTier]
      : 0;

  let score = immediatePts + bonusEv;

  // Prefer larger sets for bonus tokens; discourage selling 1 cheap good early unless hand is cramped
  if (count === 1) {
    score -= me.hand.length >= 6 ? 1.5 : 5.5;
  } else if (count === 2 && meta.minSell === 1) {
    score -= me.hand.length >= 6 ? 0.5 : 3.2;
  } else if (count >= 3) {
    score += 2.0;
  }
  if (count >= 5) {
    score += 3.5;
  }

  // Precious goods with 7/6 top tokens: race for top tokens if we have 2+
  if (
    (good === "diamond" || good === "gold") &&
    count >= 2 &&
    pile.length >= 4
  ) {
    score += isHard ? 3.2 : 1.5;
  }

  // Late round urgency: cash out everything valuable before round ends!
  const emptyPiles = countEmptyPiles(state);
  const nearEnd = emptyPiles >= 2 || state.deck.length <= 6;
  if (nearEnd) {
    score += immediatePts * 0.65 + 4.0;
  }

  // Bonus if emptying this pile ends the round while we're ahead
  if (pile.length > 0 && count >= pile.length && emptyPiles >= 2) {
    const opp = state.players.find((p) => p.seatNo !== me.seatNo)!;
    const myKnown =
      me.goodsTokens.reduce((a, t) => a + t.value, 0) +
      me.bonusTokens.reduce((a, t) => a + t.value, 0) +
      immediatePts +
      bonusEv +
      (me.camelCount > opp.camelCount ? 5 : 0);
    const oppEst =
      opp.goodsTokens.reduce((a, t) => a + t.value, 0) +
      opp.bonusTokens.reduce((a, t) => a + BONUS_EV[t.tier], 0) +
      (opp.camelCount > me.camelCount ? 5 : 0);
    if (myKnown > oppEst + 2) {
      score += isHard ? 9.0 : 4.0;
    } else if (myKnown < oppEst - 2) {
      score -= isHard ? 8.0 : 2.0;
    }
  }

  return score;
}

export function chooseJaipurBotCommand(
  state: JaipurState,
  botSeatNo: number
): JaipurCommand {
  if (state.phase === "round_over") {
    return { type: "START_NEXT_ROUND" };
  }

  const me = state.players.find((p) => p.seatNo === botSeatNo)!;
  const opp = state.players.find((p) => p.seatNo !== botSeatNo)!;
  const isHard = state.config.botDifficulty === "hard";
  const handCounts = countHandByGood(me.hand);

  let bestCmd: JaipurCommand | null = null;
  let bestScore = -1e9;

  const consider = (cmd: JaipurCommand, score: number) => {
    if (score > bestScore) {
      bestScore = score;
      bestCmd = cmd;
    }
  };

  // 1. Evaluate SELL_GOODS (always consider selling full stack of each good)
  for (const good of JAIPUR_GOODS_ORDER) {
    const cnt = handCounts[good];
    if (cnt >= JAIPUR_GOOD_META[good].minSell) {
      const score = evaluateSellCandidate(state, me, good, cnt, isHard);
      consider({ type: "SELL_GOODS", good, count: cnt }, score);
    }
  }

  // 2. Evaluate TAKE_SINGLE_GOOD (if hand < 7)
  if (me.hand.length < JAIPUR_HAND_LIMIT) {
    const seenGood = new Set<JaipurGoodType>();
    for (let i = 0; i < state.market.length; i++) {
      const card = state.market[i];
      if (card.type === "camel") continue;
      if (seenGood.has(card.type)) continue;
      seenGood.add(card.type);

      const good = card.type;
      const unitVal = estimateGoodUnitValue(state, good);
      const owned = handCounts[good];
      let score = unitVal * 1.45;

      // Synergy with existing hand cards (building toward 2-set precious or 3/4/5 bonus)
      if (owned === 1 && JAIPUR_GOOD_META[good].minSell === 2) {
        score += 4.5;
      } else if (owned === 2) {
        score += 3.2;
      } else if (owned === 3) {
        score += 4.0;
      } else if (owned >= 4) {
        score += 4.8;
      }

      // Slightly penalize taking cheap leather when deck is full & hand almost full
      if (good === "leather" && me.hand.length >= 5 && owned < 2) {
        score -= 2.2;
      }

      // Avoid emptying the deck if we're clearly losing right now
      if (state.deck.length === 0) {
        score -= 1.0;
      }

      consider({ type: "TAKE_SINGLE_GOOD", marketIndex: i }, score);
    }
  }

  // 3. Evaluate TAKE_ALL_CAMELS
  const camelsInMarket = state.market.filter((c) => c.type === "camel").length;
  if (camelsInMarket > 0) {
    // Camels are great for bulk exchanges + 5pt camel token,
    // BUT taking camels refills the market with fresh cards for opponent!
    let score = camelsInMarket * 2.1;
    if (camelsInMarket >= 3) score += 2.2;
    if (me.camelCount === 0) score += 1.6;
    if (me.camelCount <= opp.camelCount && me.camelCount + camelsInMarket > opp.camelCount) {
      score += isHard ? 2.8 : 1.5;
    }
    // Risk penalty on Hard mode when revealing 4+ unknown cards to opponent with low hand
    if (isHard && camelsInMarket >= 3 && opp.hand.length <= 4) {
      score -= 1.5;
    }
    if (me.hand.length >= JAIPUR_HAND_LIMIT) {
      // If hand is full and we can't easily sell, camels enable exchanges
      score += 1.2;
    }
    consider({ type: "TAKE_ALL_CAMELS" }, score);
  }

  // 4. Evaluate EXCHANGE_CARDS (subsets of 2..5 non-camel goods in market)
  const marketGoodIndices: number[] = [];
  for (let i = 0; i < state.market.length; i++) {
    if (state.market[i].type !== "camel") {
      marketGoodIndices.push(i);
    }
  }

  if (marketGoodIndices.length >= 2 && me.hand.length + me.camelCount >= 2) {
    // Enumerate non-empty subsets of size >= 2 (at most 2^5 - 6 = 26 subsets!)
    const totalMasks = 1 << marketGoodIndices.length;
    for (let mask = 1; mask < totalMasks; mask++) {
      const takeIndices: number[] = [];
      const takeGoods = new Set<JaipurGoodType>();
      let takeVal = 0;

      for (let bit = 0; bit < marketGoodIndices.length; bit++) {
        if ((mask & (1 << bit)) !== 0) {
          const mIdx = marketGoodIndices[bit];
          const g = state.market[mIdx].type as JaipurGoodType;
          takeIndices.push(mIdx);
          takeGoods.add(g);
          takeVal += estimateGoodUnitValue(state, g);
        }
      }

      const k = takeIndices.length;
      if (k < 2) continue;

      // Minimum hand cards we MUST give back so resulting hand <= 7
      // newHandSize = me.hand.length - giveHand + k <= 7  =>  giveHand >= me.hand.length + k - 7
      const minGiveHand = Math.max(0, me.hand.length + k - JAIPUR_HAND_LIMIT);

      // Eligible hand cards to give back: any card whose type is NOT in takeGoods
      // Sort eligible hand cards by lowest unit value first (prefer dumping cheap singletons)
      const eligibleHand: Array<{ idx: number; good: JaipurGoodType; cost: number }> = [];
      for (let hi = 0; hi < me.hand.length; hi++) {
        const g = me.hand[hi].type as JaipurGoodType;
        if (takeGoods.has(g)) continue;
        const unit = estimateGoodUnitValue(state, g);
        const dupPenalty = handCounts[g] >= 2 ? 1.8 : 0;
        eligibleHand.push({ idx: hi, good: g, cost: unit + dupPenalty });
      }
      eligibleHand.sort((a, b) => a.cost - b.cost);

      if (eligibleHand.length + me.camelCount < k) continue;
      if (eligibleHand.length < minGiveHand) continue;

      // Choose best split between giving camels (value ~1.8 each) and cheapest eligible hand cards
      const maxGiveCamels = Math.min(me.camelCount, k - minGiveHand);
      let giveHandCount = minGiveHand;
      let giveCamels = k - giveHandCount;
      if (giveCamels > maxGiveCamels) {
        giveCamels = maxGiveCamels;
        giveHandCount = k - giveCamels;
      }

      // If giving cheap leather/junk cards is even cheaper than spending camels, trade more junk cards
      while (
        giveCamels > 0 &&
        giveHandCount < eligibleHand.length &&
        eligibleHand[giveHandCount].cost < 2.1
      ) {
        giveHandCount++;
        giveCamels--;
      }

      const giveHandIndices = eligibleHand.slice(0, giveHandCount).map((e) => e.idx);
      const giveCost =
        eligibleHand
          .slice(0, giveHandCount)
          .reduce((sum, e) => sum + e.cost, 0) +
        giveCamels * 1.9;

      // Compute synergy gain from the acquired goods
      let synergy = 0;
      const addedByGood: Partial<Record<JaipurGoodType, number>> = {};
      for (const mIdx of takeIndices) {
        const g = state.market[mIdx].type as JaipurGoodType;
        addedByGood[g] = (addedByGood[g] ?? 0) + 1;
      }
      for (const [gStr, addCnt] of Object.entries(addedByGood)) {
        const g = gStr as JaipurGoodType;
        const nextTotal = handCounts[g] + (addCnt ?? 0);
        if (nextTotal >= 3) synergy += 3.0;
        if (nextTotal >= 4) synergy += 2.5;
        if (nextTotal >= 5) synergy += 3.0;
        if (JAIPUR_GOOD_META[g].minSell === 2 && nextTotal >= 2 && handCounts[g] < 2) {
          synergy += 3.5;
        }
      }

      // Penalty for giving precious goods to opponent on the market
      let giftPenalty = 0;
      for (const e of eligibleHand.slice(0, giveHandCount)) {
        if (e.good === "diamond" || e.good === "gold") {
          giftPenalty += isHard ? 4.5 : 2.0;
        }
      }

      const netScore = takeVal * 1.55 + synergy - giveCost * 1.05 - giftPenalty;
      consider(
        {
          type: "EXCHANGE_CARDS",
          marketIndices: takeIndices,
          handIndices: giveHandIndices,
          giveCamels,
        },
        netScore
      );
    }
  }

  if (bestCmd) return bestCmd;

  // Guaranteed legal fallback (never stuck)
  if (camelsInMarket > 0) return { type: "TAKE_ALL_CAMELS" };
  if (me.hand.length < JAIPUR_HAND_LIMIT && state.market.length > 0) {
    return { type: "TAKE_SINGLE_GOOD", marketIndex: 0 };
  }
  for (const good of JAIPUR_GOODS_ORDER) {
    if (handCounts[good] >= JAIPUR_GOOD_META[good].minSell) {
      return { type: "SELL_GOODS", good, count: handCounts[good] };
    }
  }
  return { type: "TAKE_ALL_CAMELS" };
}
