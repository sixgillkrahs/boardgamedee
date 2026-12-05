import { describe, expect, it } from "vitest";
import {
  computeSeatScore,
  isZucZacFiveOfAKind,
  matchesZucZacCard,
  ZUC_ZAC_DECK_DEFS,
  zucZacCartridge,
  type ZucZacState,
} from "./index";

const SEATS_2P = [
  { seatNo: 1, actorId: "p1", displayName: "Minh" },
  { seatNo: 2, actorId: "p2", displayName: "Lan" },
];

describe("Zuc Zac Cartridge", () => {
  it("contains exactly 38 unique target cards and 15 total tokens", () => {
    expect(ZUC_ZAC_DECK_DEFS).toHaveLength(38);
    const uniqueIds = new Set(ZUC_ZAC_DECK_DEFS.map((c) => c.id));
    expect(uniqueIds.size).toBe(38);

    const init = zucZacCartridge.createInitialState({
      config: zucZacCartridge.defaultConfig(2),
      seats: SEATS_2P,
      nowMs: 1000,
      rng: () => 0.42,
    });
    expect(init.state.tableCards).toHaveLength(7);
    expect(init.state.deck).toHaveLength(31);
    expect(init.state.goldSupply + init.state.redSupply).toBe(15);
  });

  it("evaluates dice combinations accurately across all categories", () => {
    expect(matchesZucZacCard("zz-pair-high", [5, 5, 1, 2, 3])).toBe(true);
    expect(matchesZucZacCard("zz-pair-high", [4, 4, 3, 3, 1])).toBe(false);
    expect(matchesZucZacCard("zz-two-pair-1", [2, 2, 5, 5, 1])).toBe(true);
    expect(matchesZucZacCard("zz-pair-12", [1, 1, 2, 2, 6])).toBe(true);
    expect(matchesZucZacCard("zz-trip-6", [6, 6, 6, 1, 2])).toBe(true);
    expect(matchesZucZacCard("zz-sum-hi25", [6, 6, 5, 4, 4])).toBe(true);
    expect(matchesZucZacCard("zz-sum-lo10", [1, 1, 2, 3, 3])).toBe(true);
    expect(matchesZucZacCard("zz-exact-18", [6, 4, 3, 3, 2])).toBe(true);
    expect(matchesZucZacCard("zz-even-1", [2, 4, 6, 2, 4])).toBe(true);
    expect(matchesZucZacCard("zz-odd-1", [1, 3, 5, 1, 3])).toBe(true);
    expect(matchesZucZacCard("zz-sm-str-1", [2, 3, 4, 5, 5])).toBe(true);
    expect(matchesZucZacCard("zz-lg-str-1", [1, 2, 3, 4, 5])).toBe(true);
    expect(matchesZucZacCard("zz-lg-str-high", [2, 3, 4, 5, 6])).toBe(true);
    expect(matchesZucZacCard("zz-lg-str-high", [1, 2, 3, 4, 5])).toBe(false);
    expect(matchesZucZacCard("zz-fh-1", [3, 3, 3, 5, 5])).toBe(true);
    expect(matchesZucZacCard("zz-quad-high", [4, 4, 4, 4, 1])).toBe(true);
    expect(matchesZucZacCard("zz-quad-high", [3, 3, 3, 3, 6])).toBe(false);
    expect(matchesZucZacCard("zz-five-kind", [6, 6, 6, 6, 6])).toBe(true);
    expect(isZucZacFiveOfAKind([6, 6, 6, 6, 6])).toBe(true);
  });

  it("supports roll, lock, reroll, claim, and replenish loop", () => {
    const init = zucZacCartridge.createInitialState({
      config: zucZacCartridge.defaultConfig(2),
      seats: SEATS_2P,
      nowMs: 1000,
      rng: () => 0.5,
    });
    const r1 = zucZacCartridge.reduce({
      state: init.state,
      command: { type: "ROLL_DICE" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r1.state.hasRolledThisTurn).toBe(true);
    expect(r1.state.rollsLeft).toBe(2);

    const lockedVal = r1.state.dice[0].value;
    const locked = zucZacCartridge.reduce({
      state: r1.state,
      command: { type: "TOGGLE_LOCK", dieIndex: 0 },
      actorSeatNo: 1,
      nowMs: 2100,
    });
    expect(locked.state.dice[0].locked).toBe(true);

    const r2 = zucZacCartridge.reduce({
      state: locked.state,
      command: { type: "ROLL_DICE" },
      actorSeatNo: 1,
      nowMs: 2200,
    });
    expect(r2.state.dice[0].value).toBe(lockedVal);
    expect(r2.state.rollsLeft).toBe(1);

    // Force deterministic matching dice & card on table to verify claim + replenish
    const forcedState: ZucZacState = {
      ...r2.state,
      tableCards: ["zz-trip-any-1", ...r2.state.tableCards.slice(1)],
      dice: [
        { value: 4, locked: false },
        { value: 4, locked: false },
        { value: 4, locked: false },
        { value: 2, locked: false },
        { value: 1, locked: false },
      ],
    };
    const claimed = zucZacCartridge.reduce({
      state: forcedState,
      command: { type: "CLAIM_CARD", cardId: "zz-trip-any-1" },
      actorSeatNo: 1,
      nowMs: 2500,
    });
    expect(claimed.state.seats[0].claimedCards).toContain("zz-trip-any-1");
    expect(computeSeatScore(claimed.state.seats[0])).toBe(6);
    expect(claimed.state.tableCards).toHaveLength(7);
    expect(claimed.state.activeSeatNo).toBe(2);
  });

  it("applies -5 red token and flips 1 extra card on bust, ending game at 12 table cards", () => {
    const init = zucZacCartridge.createInitialState({
      config: zucZacCartridge.defaultConfig(2),
      seats: SEATS_2P,
      nowMs: 1000,
      rng: () => 0.3,
    });
    const rolled: ZucZacState = {
      ...init.state,
      hasRolledThisTurn: true,
      rollsLeft: 0,
    };
    const busted = zucZacCartridge.reduce({
      state: rolled,
      command: { type: "BUST_TURN" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(busted.state.seats[0].redTokens).toBe(1);
    expect(computeSeatScore(busted.state.seats[0])).toBe(-5);
    expect(busted.state.tableCards).toHaveLength(8);
    expect(busted.state.redSupply).toBe(9);

    // Reaching 12 cards on table finishes the match immediately
    const nearEnd: ZucZacState = {
      ...busted.state,
      tableCards: [
        ...busted.state.tableCards,
        ...busted.state.deck.slice(0, 3),
      ],
      deck: busted.state.deck.slice(3),
      hasRolledThisTurn: true,
      rollsLeft: 0,
    };
    expect(nearEnd.tableCards).toHaveLength(11);
    const ended = zucZacCartridge.reduce({
      state: nearEnd,
      command: { type: "BUST_TURN" },
      actorSeatNo: 2,
      nowMs: 3000,
    });
    expect(ended.state.tableCards).toHaveLength(12);
    expect(ended.state.step).toBe("Finished");
    expect(zucZacCartridge.isMatchOver(ended.state)).toBe(true);
  });

  it("supports Attack mode card stealing from opponent top card", () => {
    const init = zucZacCartridge.createInitialState({
      config: { mode: "attack", timers: { turnSeconds: 45 } },
      seats: SEATS_2P,
      nowMs: 1000,
      rng: () => 0.25,
    });
    const stateWithOppCard: ZucZacState = {
      ...init.state,
      seats: [
        init.state.seats[0],
        { ...init.state.seats[1], claimedCards: ["zz-fh-1"] },
      ],
      hasRolledThisTurn: true,
      rollsLeft: 1,
      dice: [
        { value: 5, locked: false },
        { value: 5, locked: false },
        { value: 5, locked: false },
        { value: 2, locked: false },
        { value: 2, locked: false },
      ],
    };
    const view = zucZacCartridge.projectView({
      state: stateWithOppCard,
      viewerSeatNo: 1,
    });
    expect(view.stealableSeatNos).toEqual([2]);

    const stolen = zucZacCartridge.reduce({
      state: stateWithOppCard,
      command: { type: "STEAL_CARD", targetSeatNo: 2 },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(stolen.state.seats[0].claimedCards).toEqual(["zz-fh-1"]);
    expect(stolen.state.seats[1].claimedCards).toEqual([]);
    expect(computeSeatScore(stolen.state.seats[0])).toBe(12);
  });

  it("supports Combo mode double claim with +3 combo bonus", () => {
    const init = zucZacCartridge.createInitialState({
      config: { mode: "combo", timers: { turnSeconds: 45 } },
      seats: SEATS_2P,
      nowMs: 1000,
      rng: () => 0.15,
    });
    const stateCombo: ZucZacState = {
      ...init.state,
      tableCards: [
        "zz-trip-6",
        "zz-sum-hi22-1",
        "zz-even-1",
        "zz-pair-12",
        "zz-sm-str-1",
        "zz-lg-str-1",
        "zz-sum-lo10",
      ],
      hasRolledThisTurn: true,
      rollsLeft: 1,
      dice: [
        { value: 6, locked: false },
        { value: 6, locked: false },
        { value: 6, locked: false },
        { value: 4, locked: false },
        { value: 2, locked: false },
      ],
    };
    const first = zucZacCartridge.reduce({
      state: stateCombo,
      command: { type: "CLAIM_CARD", cardId: "zz-trip-6" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    // Stays on seat 1 so they can claim 2nd matching card!
    expect(first.state.activeSeatNo).toBe(1);
    expect(first.state.comboClaimedIds).toEqual(["zz-trip-6"]);

    const second = zucZacCartridge.reduce({
      state: first.state,
      command: { type: "CLAIM_CARD", cardId: "zz-sum-hi22-1" },
      actorSeatNo: 1,
      nowMs: 2100,
    });
    expect(second.state.activeSeatNo).toBe(2);
    expect(second.state.seats[0].claimedCards).toEqual([
      "zz-trip-6",
      "zz-sum-hi22-1",
    ]);
    // 10 + 7 + 3 combo bonus = 20
    expect(computeSeatScore(second.state.seats[0])).toBe(20);
  });

  it("supports Arena elimination and Bot auto-play to completion", () => {
    const init = zucZacCartridge.createInitialState({
      config: { mode: "arena", timers: { turnSeconds: 45 } },
      seats: SEATS_2P,
      nowMs: 1000,
      rng: () => 0.77,
    });
    const oneLifeLeft: ZucZacState = {
      ...init.state,
      seats: [{ ...init.state.seats[0], lives: 1 }, init.state.seats[1]],
      hasRolledThisTurn: true,
      rollsLeft: 0,
    };
    const knocked = zucZacCartridge.reduce({
      state: oneLifeLeft,
      command: { type: "BUST_TURN" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(knocked.state.step).toBe("Finished");
    expect(knocked.state.winnerSeatNos).toEqual([2]);

    // Bot vs Bot classic game plays smoothly without infinite loop
    const botInit = zucZacCartridge.createInitialState({
      config: zucZacCartridge.defaultConfig(2),
      seats: SEATS_2P,
      nowMs: 5000,
      rng: () => 0.33,
    });
    const afterBots = zucZacCartridge.autoActBots!({
      current: botInit,
      botSeatNos: [1],
      nowMs: 6000,
    });
    expect(afterBots.state.activeSeatNo).toBe(2);
    expect(afterBots.state.turnNumber).toBe(2);
  });
});
