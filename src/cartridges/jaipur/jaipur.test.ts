import { describe, expect, it } from "vitest";
import {
  JAIPUR_BONUS_VALUES,
  JAIPUR_GOOD_META,
  JAIPUR_GOODS_ORDER,
  jaipurCartridge,
  validateJaipurExchange,
  type JaipurState,
} from "./index";

function makeRng(seed = 123456) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SEATS = [
  { seatNo: 1, actorId: "p1", displayName: "Thương Nhân A" },
  { seatNo: 2, actorId: "p2", displayName: "Thương Nhân B" },
];

describe("Jaipur Cartridge — Official Rules & Bot AI", () => {
  it("sets up exact 55 cards, 3 starting market camels, 40 deck cards, 38 goods tokens, and 18 bonus tokens", () => {
    const res = jaipurCartridge.createInitialState({
      config: jaipurCartridge.defaultConfig(2),
      seats: SEATS,
      nowMs: 1000,
      rng: makeRng(42),
    });
    const st = res.state;

    // Market starts with 5 cards (first 3 are camels!)
    expect(st.market).toHaveLength(5);
    expect(st.market.slice(0, 3).every((c) => c.type === "camel")).toBe(true);

    // Remaining deck = 55 - 3 market camels - 5 P1 - 5 P2 - 2 market draws = 40
    expect(st.deck).toHaveLength(40);

    // Each player got 5 total cards (hand + starting camels)
    expect(st.players[0].hand.length + st.players[0].camelCount).toBe(5);
    expect(st.players[1].hand.length + st.players[1].camelCount).toBe(5);

    // Total cards across deck + market + hands + camels = 55
    const totalCards =
      st.deck.length +
      st.market.length +
      st.players[0].hand.length +
      st.players[0].camelCount +
      st.players[1].hand.length +
      st.players[1].camelCount;
    expect(totalCards).toBe(55);

    // Exact 38 goods tokens
    const goodsTotal = JAIPUR_GOODS_ORDER.reduce(
      (sum, g) => sum + st.goodsTokens[g].length,
      0
    );
    expect(goodsTotal).toBe(38);
    expect(st.goodsTokens.diamond.map((t) => t.value)).toEqual([7, 7, 5, 5, 5]);
    expect(st.goodsTokens.gold.map((t) => t.value)).toEqual([6, 6, 5, 5, 5]);
    expect(st.goodsTokens.silver.map((t) => t.value)).toEqual([5, 5, 5, 5, 5]);
    expect(st.goodsTokens.cloth.map((t) => t.value)).toEqual([5, 3, 3, 2, 2, 1, 1]);
    expect(st.goodsTokens.spice.map((t) => t.value)).toEqual([5, 3, 3, 2, 2, 1, 1]);
    expect(st.goodsTokens.leather.map((t) => t.value)).toEqual([4, 3, 2, 1, 1, 1, 1, 1, 1]);

    // Exact 18 bonus tokens (7 + 6 + 5)
    expect(st.bonusTokens[3]).toHaveLength(JAIPUR_BONUS_VALUES[3].length);
    expect(st.bonusTokens[4]).toHaveLength(JAIPUR_BONUS_VALUES[4].length);
    expect(st.bonusTokens[5]).toHaveLength(JAIPUR_BONUS_VALUES[5].length);
    expect(
      st.bonusTokens[3].length + st.bonusTokens[4].length + st.bonusTokens[5].length
    ).toBe(18);
  });

  it("enforces hand limit of 7, precious good minimum sell of 2, and exact exchange rules", () => {
    const res = jaipurCartridge.createInitialState({
      config: jaipurCartridge.defaultConfig(2),
      seats: SEATS,
      nowMs: 1000,
      rng: makeRng(7),
    });
    const st: JaipurState = structuredClone(res.state);
    st.activeSeatNo = 1;
    st.market = [
      { id: "m0", type: "diamond" },
      { id: "m1", type: "gold" },
      { id: "m2", type: "camel" },
      { id: "m3", type: "cloth" },
      { id: "m4", type: "spice" },
    ];
    st.players[0].hand = [
      { id: "h0", type: "diamond" },
      { id: "h1", type: "leather" },
      { id: "h2", type: "leather" },
      { id: "h3", type: "leather" },
      { id: "h4", type: "spice" },
      { id: "h5", type: "spice" },
      { id: "h6", type: "cloth" },
    ];
    st.players[0].camelCount = 2;

    // Cannot take single good when hand has 7 cards
    expect(() =>
      jaipurCartridge.reduce({
        state: st,
        actorSeatNo: 1,
        command: { type: "TAKE_SINGLE_GOOD", marketIndex: 0 },
        nowMs: 1100,
      })
    ).toThrow(/7\/7/);

    // Cannot sell single diamond (requires >= 2)
    expect(() =>
      jaipurCartridge.reduce({
        state: st,
        actorSeatNo: 1,
        command: { type: "SELL_GOODS", good: "diamond", count: 1 },
        nowMs: 1100,
      })
    ).toThrow(/tối thiểu 2/);

    // Cannot exchange taking a camel
    expect(
      validateJaipurExchange({
        market: st.market,
        hand: st.players[0].hand,
        camelCount: st.players[0].camelCount,
        marketIndices: [0, 2],
        handIndices: [1, 2],
        giveCamels: 0,
      }).valid
    ).toBe(false);

    // Cannot exchange giving back same good type (diamond for diamond)
    expect(
      validateJaipurExchange({
        market: st.market,
        hand: st.players[0].hand,
        camelCount: st.players[0].camelCount,
        marketIndices: [0, 1],
        handIndices: [0, 1],
        giveCamels: 0,
      }).valid
    ).toBe(false);

    // Cannot exceed hand limit 7 by giving camels when hand is already 7
    expect(
      validateJaipurExchange({
        market: st.market,
        hand: st.players[0].hand,
        camelCount: st.players[0].camelCount,
        marketIndices: [0, 1],
        handIndices: [1],
        giveCamels: 1,
      }).valid
    ).toBe(false);

    // Valid exchange: take diamond & gold, give 2 leathers -> hand stays 7
    const exRes = jaipurCartridge.reduce({
      state: st,
      actorSeatNo: 1,
      command: {
        type: "EXCHANGE_CARDS",
        marketIndices: [0, 1],
        handIndices: [1, 2],
        giveCamels: 0,
      },
      nowMs: 1200,
    });
    expect(exRes.state.players[0].hand).toHaveLength(7);
    expect(
      exRes.state.players[0].hand.filter((c) => c.type === "diamond")
    ).toHaveLength(2);
    expect(exRes.state.market[0].type).toBe("leather");
    expect(exRes.state.market[1].type).toBe("leather");
    expect(exRes.state.activeSeatNo).toBe(2);
  });

  it("awards goods tokens highest-first and secret bonus tokens for 3/4/5+ sales (and hides opponent bonus values)", () => {
    const res = jaipurCartridge.createInitialState({
      config: jaipurCartridge.defaultConfig(2),
      seats: SEATS,
      nowMs: 1000,
      rng: makeRng(99),
    });
    const st: JaipurState = structuredClone(res.state);
    st.activeSeatNo = 1;
    st.players[0].hand = [
      { id: "c1", type: "cloth" },
      { id: "c2", type: "cloth" },
      { id: "c3", type: "cloth" },
      { id: "c4", type: "cloth" },
      { id: "c5", type: "cloth" },
      { id: "c6", type: "cloth" },
    ];

    // Selling 6 cloth still draws from the 5-card bonus stack (values 8..10)
    const sold = jaipurCartridge.reduce({
      state: st,
      actorSeatNo: 1,
      command: { type: "SELL_GOODS", good: "cloth", count: 6 },
      nowMs: 1100,
    }).state;

    // Top 6 cloth tokens: 5 + 3 + 3 + 2 + 2 + 1 = 16
    expect(
      sold.players[0].goodsTokens.reduce((s, t) => s + t.value, 0)
    ).toBe(16);
    expect(sold.goodsTokens.cloth).toHaveLength(1);
    expect(sold.players[0].bonusTokens).toHaveLength(1);
    expect(sold.players[0].bonusTokens[0].tier).toBe(5);
    expect(sold.players[0].bonusTokens[0].value).toBeGreaterThanOrEqual(8);
    expect(sold.players[0].bonusTokens[0].value).toBeLessThanOrEqual(10);

    // Opponent's view must hide P1's hand and bonus token value!
    const oppView = jaipurCartridge.projectView({ state: sold, viewerSeatNo: 2 });
    expect(oppView.players[0].hand).toBeNull();
    expect(oppView.players[0].bonusTokens[0].tier).toBe(5);
    expect(oppView.players[0].bonusTokens[0].value).toBeNull();

    // Self view sees own bonus token value!
    const selfView = jaipurCartridge.projectView({ state: sold, viewerSeatNo: 1 });
    expect(selfView.players[0].bonusTokens[0].value).toBe(
      sold.players[0].bonusTokens[0].value
    );
  });

  it("ends round on 3 empty goods piles, applies Camel tie rule & bonus-token tiebreaker, and starts next round with loser", () => {
    const res = jaipurCartridge.createInitialState({
      config: jaipurCartridge.defaultConfig(2),
      seats: SEATS,
      nowMs: 1000,
      rng: makeRng(11),
    });
    const st: JaipurState = structuredClone(res.state);
    st.activeSeatNo = 1;
    // Two piles already empty, leather has 1 token left worth 1
    st.goodsTokens.diamond = [];
    st.goodsTokens.gold = [];
    st.goodsTokens.leather = [{ id: "last_l", good: "leather", value: 1 }];

    // Equal camels (3 vs 3) -> NEITHER player gets the 5pt Camel token!
    st.players[0].camelCount = 3;
    st.players[1].camelCount = 3;

    // P1 currently has 9 pts (0 bonus), will sell 3 leather (+1 goods + bonus 2 = 12 pts, 1 bonus token)
    st.players[0].goodsTokens = [{ id: "g1", good: "silver", value: 9 }];
    st.players[0].bonusTokens = [];
    st.players[0].hand = [
      { id: "l1", type: "leather" },
      { id: "l2", type: "leather" },
      { id: "l3", type: "leather" },
    ];
    st.bonusTokens[3] = [{ id: "b3_fixed", tier: 3, value: 2 }];

    // P2 has 12 pts from goods only (0 bonus tokens) -> Tied on points (12 vs 12), P1 wins via most bonus tokens!
    st.players[1].goodsTokens = [
      { id: "g2a", good: "diamond", value: 7 },
      { id: "g2b", good: "gold", value: 5 },
    ];
    st.players[1].bonusTokens = [];

    const endRes = jaipurCartridge.reduce({
      state: st,
      actorSeatNo: 1,
      command: { type: "SELL_GOODS", good: "leather", count: 3 },
      nowMs: 1500,
    }).state;

    expect(endRes.phase).toBe("round_over");
    expect(endRes.lastRoundSummary?.endReason).toBe("three_piles_empty");
    expect(endRes.lastRoundSummary?.camelTokenSeatNo).toBeNull();
    expect(endRes.lastRoundSummary?.tiebreakerUsed).toBe("bonus_tokens");
    expect(endRes.lastRoundSummary?.winnerSeatNo).toBe(1);
    expect(endRes.players[0].seals).toBe(1);
    expect(endRes.players[1].seals).toBe(0);

    // Next round starts with the LOSER (Seat 2)!
    const nextRound = jaipurCartridge.reduce({
      state: endRes,
      actorSeatNo: 1,
      command: { type: "START_NEXT_ROUND" },
      nowMs: 2000,
    }).state;

    expect(nextRound.phase).toBe("playing");
    expect(nextRound.roundNumber).toBe(2);
    expect(nextRound.activeSeatNo).toBe(2);
    expect(nextRound.deck).toHaveLength(40);
    expect(nextRound.market).toHaveLength(5);
  });

  it("plays a full Best-of-3 Bot vs Bot match cleanly to match_over", () => {
    let cur = jaipurCartridge.createInitialState({
      config: { sealsToWin: 2, turnTimerSeconds: 0, botDifficulty: "hard" },
      seats: SEATS,
      nowMs: 1000,
      rng: makeRng(2026),
    });

    let safety = 0;
    while (cur.state.phase !== "match_over" && safety < 150) {
      safety++;
      cur = jaipurCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2],
        nowMs: 1000 + safety * 500,
      });
    }

    expect(cur.state.phase).toBe("match_over");
    expect(cur.state.winnerSeatNo).not.toBeNull();
    expect(jaipurCartridge.isMatchOver(cur.state)).toBe(true);
    const winner = cur.state.players.find(
      (p) => p.seatNo === cur.state.winnerSeatNo
    )!;
    expect(winner.seals).toBe(2);
    expect(cur.state.roundHistory.length).toBeGreaterThanOrEqual(2);
    expect(cur.state.roundHistory.length).toBeLessThanOrEqual(3);
  });

  it("checks metadata invariants for all 6 goods", () => {
    const totalDeck =
      JAIPUR_GOODS_ORDER.reduce(
        (sum, g) => sum + JAIPUR_GOOD_META[g].deckCount,
        0
      ) + 11;
    expect(totalDeck).toBe(55);
  });
});
