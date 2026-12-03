import { describe, expect, it } from "vitest";
import {
  buildOfficialSushiDeck,
  computeRoundScores,
  getDumplingPoints,
  getHandSizeForPlayerCount,
  sushiGoCartridge,
  type SushiSeatState,
  type SushiState,
} from "./index";
import type { SeatDescriptor } from "@/cartridges/types";

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeSeats(count: number, allBots = false): SeatDescriptor[] {
  return Array.from({ length: count }, (_, idx) => ({
    seatNo: idx + 1,
    actorId: allBots || idx > 0 ? `bot:${idx + 1}` : `actor_${idx + 1}`,
    displayName: idx === 0 && !allBots ? "Người Chơi 1" : `Bot ${idx + 1}`,
    connected: true,
  }));
}

const NOW = 1_700_000_000_000;

describe("Sushi Go! — Official Gamewright 108-card Cartridge", () => {
  it("builds the exact 108-card official deck composition", () => {
    const deck = buildOfficialSushiDeck(seededRng(108));
    expect(deck).toHaveLength(108);

    const counts: Record<string, number> = {};
    for (const c of deck) {
      counts[c.type] = (counts[c.type] ?? 0) + 1;
    }
    expect(counts).toEqual({
      tempura: 14,
      sashimi: 14,
      dumpling: 14,
      maki2: 12,
      maki3: 8,
      maki1: 6,
      salmon_nigiri: 10,
      squid_nigiri: 5,
      egg_nigiri: 5,
      pudding: 10,
      wasabi: 6,
      chopsticks: 4,
    });
  });

  it("deals official hand sizes for 2, 3, 4, and 5 players", () => {
    expect(getHandSizeForPlayerCount(2)).toBe(10);
    expect(getHandSizeForPlayerCount(3)).toBe(9);
    expect(getHandSizeForPlayerCount(4)).toBe(8);
    expect(getHandSizeForPlayerCount(5)).toBe(7);

    for (const n of [2, 3, 4, 5]) {
      const { state } = sushiGoCartridge.createInitialState({
        seats: makeSeats(n),
        config: sushiGoCartridge.defaultConfig(n),
        nowMs: NOW,
        rng: seededRng(n * 17),
      });
      const expected = getHandSizeForPlayerCount(n);
      expect(state.initialHandSize).toBe(expected);
      expect(state.seats.every((s) => s.hand.length === expected)).toBe(true);
      expect(state.deck.length).toBe(108 - n * expected);
    }
  });

  it("hides opponent picks & hands in projectView before simultaneous reveal", () => {
    const { state } = sushiGoCartridge.createInitialState({
      seats: makeSeats(3, false),
      config: sushiGoCartridge.defaultConfig(3),
      nowMs: NOW,
      rng: seededRng(42),
    });
    const card0 = state.seats[0].hand[0].id;
    const res = sushiGoCartridge.reduce({
      state,
      command: { type: "PICK_CARDS", cardIds: [card0] },
      actorSeatNo: 1,
      nowMs: NOW + 1000,
    });

    const p1View = sushiGoCartridge.projectView({ state: res.state, viewerSeatNo: 1 });
    const p2View = sushiGoCartridge.projectView({ state: res.state, viewerSeatNo: 2 });

    expect(p1View.myPendingPick?.cardIds).toEqual([card0]);
    expect(p1View.seats[0].hasPicked).toBe(true);
    expect(p1View.seats[1].hasPicked).toBe(false);

    expect(p2View.seats[0].hasPicked).toBe(true);
    expect(p2View.myPendingPick).toBeNull();
    expect(p2View.myHand).toEqual(res.state.seats[1].hand);
  });

  it("reveals simultaneously, pairs Wasabi ×3 with next Nigiri, and passes hands clockwise", () => {
    const init = sushiGoCartridge.createInitialState({
      seats: makeSeats(3, false),
      config: sushiGoCartridge.defaultConfig(3),
      nowMs: NOW,
      rng: seededRng(99),
    });
    const state = init.state;
    state.seats[0].hand = [
      { id: "c_wasabi", type: "wasabi" },
      { id: "c_squid", type: "squid_nigiri" },
      { id: "c_temp1", type: "tempura" },
    ];
    state.seats[1].hand = [
      { id: "c_p2_1", type: "egg_nigiri" },
      { id: "c_p2_2", type: "dumpling" },
      { id: "c_p2_3", type: "maki2" },
    ];
    state.seats[2].hand = [
      { id: "c_p3_1", type: "sashimi" },
      { id: "c_p3_2", type: "squid_nigiri" },
      { id: "c_p3_3", type: "pudding" },
    ];

    let cur: SushiState = state;
    const picks1: Array<[number, string]> = [
      [1, "c_wasabi"],
      [2, "c_p2_1"],
      [3, "c_p3_1"],
    ];
    for (const [seatNo, cardId] of picks1) {
      cur = sushiGoCartridge.reduce({
        state: cur,
        command: { type: "PICK_CARDS", cardIds: [cardId] },
        actorSeatNo: seatNo,
        nowMs: NOW + 1000,
      }).state;
    }

    expect(cur.turnNo).toBe(2);
    expect(cur.seats[0].hand.map((c) => c.id)).toEqual(["c_p3_2", "c_p3_3"]);
    expect(cur.seats[1].hand.map((c) => c.id)).toEqual(["c_squid", "c_temp1"]);
    expect(cur.seats[2].hand.map((c) => c.id)).toEqual(["c_p2_2", "c_p2_3"]);

    const picks2: Array<[number, string]> = [
      [1, "c_p3_2"],
      [2, "c_squid"],
      [3, "c_p2_2"],
    ];
    for (const [seatNo, cardId] of picks2) {
      cur = sushiGoCartridge.reduce({
        state: cur,
        command: { type: "PICK_CARDS", cardIds: [cardId] },
        actorSeatNo: seatNo,
        nowMs: NOW + 2000,
      }).state;
    }

    const wasabiItem = cur.seats[0].tableau.find((t) => t.type === "wasabi");
    const squidItem = cur.seats[0].tableau.find((t) => t.type === "squid_nigiri");
    expect(wasabiItem?.wasabiConsumed).toBe(true);
    expect(wasabiItem?.pairedNigiriType).toBe("squid_nigiri");
    expect(squidItem?.wasabiBoosted).toBe(true);

    const scores = computeRoundScores(cur.seats, false);
    expect(scores[0].nigiriPts).toBe(9);
    expect(scores[1].nigiriPts).toBe(4);
  });

  it("supports Chopsticks 2-card pick (including Wasabi+Nigiri combo) and returns Chopsticks into passed hand", () => {
    const { state } = sushiGoCartridge.createInitialState({
      seats: makeSeats(2, false),
      config: sushiGoCartridge.defaultConfig(2),
      nowMs: NOW,
      rng: seededRng(77),
    });
    state.seats[0].tableau = [
      { id: "ch_1", type: "chopsticks", turnPlayed: 1 },
    ];
    state.seats[0].hand = [
      { id: "h_salmon", type: "salmon_nigiri" },
      { id: "h_wasabi", type: "wasabi" },
      { id: "h_temp", type: "tempura" },
    ];
    state.seats[1].hand = [
      { id: "b_1", type: "maki3" },
      { id: "b_2", type: "dumpling" },
      { id: "b_3", type: "pudding" },
    ];

    let cur = sushiGoCartridge.reduce({
      state,
      command: {
        type: "PICK_CARDS",
        cardIds: ["h_salmon", "h_wasabi"],
        useChopsticks: true,
      },
      actorSeatNo: 1,
      nowMs: NOW + 1000,
    }).state;

    cur = sushiGoCartridge.reduce({
      state: cur,
      command: { type: "PICK_CARDS", cardIds: ["b_1"] },
      actorSeatNo: 2,
      nowMs: NOW + 1500,
    }).state;

    expect(cur.seats[0].tableau.some((t) => t.type === "chopsticks")).toBe(false);
    expect(cur.seats[1].hand.some((c) => c.id === "ch_1")).toBe(true);
    expect(cur.seats[1].hand).toHaveLength(2);

    const scores = computeRoundScores(cur.seats, false);
    expect(scores[0].nigiriPts).toBe(6);
  });

  it("enforces official Maki 1st-place tie rule (split floor, NO 2nd place points) and Dumpling/Tempura/Sashimi scoring", () => {
    const seats: SushiSeatState[] = [
      {
        seatNo: 1,
        actorId: "a1",
        displayName: "A",
        isBot: false,
        connected: true,
        hand: [],
        tableau: [
          { id: "m1", type: "maki3", turnPlayed: 1 },
          { id: "t1", type: "tempura", turnPlayed: 2 },
          { id: "t2", type: "tempura", turnPlayed: 3 },
          { id: "t3", type: "tempura", turnPlayed: 4 },
          { id: "s1", type: "sashimi", turnPlayed: 5 },
          { id: "s2", type: "sashimi", turnPlayed: 6 },
          { id: "s3", type: "sashimi", turnPlayed: 7 },
        ],
        puddingCount: 3,
        roundScores: [],
        puddingDelta: 0,
        totalScore: 0,
      },
      {
        seatNo: 2,
        actorId: "a2",
        displayName: "B",
        isBot: false,
        connected: true,
        hand: [],
        tableau: [
          { id: "m2a", type: "maki2", turnPlayed: 1 },
          { id: "m2b", type: "maki1", turnPlayed: 2 },
          { id: "d1", type: "dumpling", turnPlayed: 3 },
          { id: "d2", type: "dumpling", turnPlayed: 4 },
          { id: "d3", type: "dumpling", turnPlayed: 5 },
          { id: "d4", type: "dumpling", turnPlayed: 6 },
          { id: "d5", type: "dumpling", turnPlayed: 7 },
          { id: "d6", type: "dumpling", turnPlayed: 8 },
        ],
        puddingCount: 1,
        roundScores: [],
        puddingDelta: 0,
        totalScore: 0,
      },
      {
        seatNo: 3,
        actorId: "a3",
        displayName: "C",
        isBot: false,
        connected: true,
        hand: [],
        tableau: [
          { id: "m3", type: "maki2", turnPlayed: 1 },
          { id: "s4", type: "sashimi", turnPlayed: 2 },
          { id: "s5", type: "sashimi", turnPlayed: 3 },
        ],
        puddingCount: 1,
        roundScores: [],
        puddingDelta: 0,
        totalScore: 0,
      },
    ];

    expect(getDumplingPoints(0)).toBe(0);
    expect(getDumplingPoints(1)).toBe(1);
    expect(getDumplingPoints(2)).toBe(3);
    expect(getDumplingPoints(3)).toBe(6);
    expect(getDumplingPoints(4)).toBe(10);
    expect(getDumplingPoints(5)).toBe(15);
    expect(getDumplingPoints(7)).toBe(15);

    const scores = computeRoundScores(seats, true);
    expect(scores[0].makiPts).toBe(3);
    expect(scores[1].makiPts).toBe(3);
    expect(scores[2].makiPts).toBe(0);

    expect(scores[0].tempuraPts).toBe(5);
    expect(scores[0].sashimiPts).toBe(10);
    expect(scores[1].dumplingPts).toBe(15);
    expect(scores[2].sashimiPts).toBe(0);

    expect(scores[0].puddingDelta).toBe(6);
    expect(scores[1].puddingDelta).toBe(-3);
    expect(scores[2].puddingDelta).toBe(-3);
  });

  it("skips the -6 Pudding penalty in 2-player games per official Gamewright rules", () => {
    const seats: SushiSeatState[] = [
      {
        seatNo: 1,
        actorId: "a1",
        displayName: "P1",
        isBot: false,
        connected: true,
        hand: [],
        tableau: [],
        puddingCount: 4,
        roundScores: [],
        puddingDelta: 0,
        totalScore: 20,
      },
      {
        seatNo: 2,
        actorId: "a2",
        displayName: "P2",
        isBot: false,
        connected: true,
        hand: [],
        tableau: [],
        puddingCount: 1,
        roundScores: [],
        puddingDelta: 0,
        totalScore: 20,
      },
    ];
    const scores = computeRoundScores(seats, true);
    expect(scores[0].puddingDelta).toBe(6);
    expect(scores[1].puddingDelta).toBe(0);
  });

  it("simulates a full 3-round 4-player all-bot match cleanly to match_over with monotonic animSeq", () => {
    let cur = sushiGoCartridge.createInitialState({
      seats: makeSeats(4, true),
      config: sushiGoCartridge.defaultConfig(4),
      nowMs: NOW,
      rng: seededRng(2026),
    });

    let prevSeq = cur.state.animSeq;
    let steps = 0;
    while (!sushiGoCartridge.isMatchOver(cur.state) && steps < 60) {
      cur = sushiGoCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2, 3, 4],
        nowMs: NOW + steps * 1000,
      });
      expect(cur.state.animSeq).toBeGreaterThanOrEqual(prevSeq);
      prevSeq = cur.state.animSeq;
      steps += 1;
    }

    expect(sushiGoCartridge.isMatchOver(cur.state)).toBe(true);
    expect(cur.state.phase).toBe("match_over");
    expect(cur.state.roundNo).toBe(3);
    expect(cur.state.roundSummaries).toHaveLength(3);
    expect(cur.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
    expect(cur.state.deck.length).toBe(108 - 4 * 8 * 3);
    expect(sushiGoCartridge.getWinningFaction(cur.state)).toBeTruthy();
  });
});
