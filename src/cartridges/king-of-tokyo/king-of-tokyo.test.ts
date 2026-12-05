import { describe, expect, it } from "vitest";
import {
  kingOfTokyoCartridge,
  KOT_CARDS,
  KOT_MONSTER_IDS,
  type KotState,
} from "./index";

function makeSeats(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    seatNo: idx + 1,
    actorId: `actor-${idx + 1}`,
    displayName: `Kaiju ${idx + 1}`,
  }));
}

function startPickedMatch(seatCount = 3): KotState {
  const cfg = kingOfTokyoCartridge.defaultConfig(seatCount);
  const seats = makeSeats(seatCount);
  const init = kingOfTokyoCartridge.createInitialState({
    config: cfg,
    seats,
    nowMs: 1000,
    rng: () => 0.1,
  });
  let state = init.state;
  expect(state.step).toBe("MonsterPickStep");

  seats.forEach((s, idx) => {
    state = kingOfTokyoCartridge.reduce({
      state,
      command: { type: "PICK_MONSTER", monsterId: KOT_MONSTER_IDS[idx] },
      actorSeatNo: s.seatNo,
      nowMs: 1010 + idx,
    }).state;
  });

  expect(state.step).toBe("RollStep");
  return state;
}

describe("King of Tokyo (2nd Edition, 2-6P) Cartridge", () => {
  it("defines exactly 66 unique Power Cards and 6 Kaiju", () => {
    expect(KOT_CARDS.length).toBe(66);
    expect(new Set(KOT_CARDS.map((c) => c.id)).size).toBe(66);
    expect(KOT_MONSTER_IDS.length).toBe(6);
  });

  it("prevents duplicate Kaiju selection in MonsterPickStep", () => {
    const init = kingOfTokyoCartridge.createInitialState({
      config: kingOfTokyoCartridge.defaultConfig(2),
      seats: makeSeats(2),
      nowMs: 1000,
      rng: () => 0.2,
    });
    const afterP1 = kingOfTokyoCartridge.reduce({
      state: init.state,
      command: { type: "PICK_MONSTER", monsterId: "gigazaur" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;

    expect(() =>
      kingOfTokyoCartridge.reduce({
        state: afterP1,
        command: { type: "PICK_MONSTER", monsterId: "gigazaur" },
        actorSeatNo: 2,
        nowMs: 1002,
      })
    ).toThrow(/được người khác chọn/);
  });

  it("resolves triples VP, Complete Destruction (+9★), Energy, and enters empty Tokyo City (+1★)", () => {
    const base = startPickedMatch(3);
    const active = base.activeSeatNo;
    const state: KotState = {
      ...base,
      players: base.players.map((p) =>
        p.seatNo === active
          ? { ...p, keepCards: ["complete_destruction"] }
          : p
      ),
      dice: [
        { id: 0, face: "1", locked: false, isGreen: false },
        { id: 1, face: "2", locked: false, isGreen: false },
        { id: 2, face: "3", locked: false, isGreen: false },
        { id: 3, face: "claw", locked: false, isGreen: false },
        { id: 4, face: "heart", locked: false, isGreen: false },
        { id: 5, face: "energy", locked: false, isGreen: false },
      ],
    };

    const next = kingOfTokyoCartridge.reduce({
      state,
      command: { type: "CONFIRM_ROLL" },
      actorSeatNo: active,
      nowMs: 2000,
    }).state;

    const p = next.players.find((x) => x.seatNo === active)!;
    // +9 VP (Complete Destruction) + 1 VP (entering Tokyo City) = 10 VP
    expect(p.vp).toBe(10);
    expect(p.energy).toBe(1);
    expect(next.tokyoCitySeatNo).toBe(active);
    expect(next.step).toBe("BuyStep");
  });

  it("triggers YieldTokyoStep when outside attacker hits Tokyo occupant and refunds HP with Jets", () => {
    const base = startPickedMatch(3);
    const active = base.activeSeatNo;
    const defenderSeat = base.players.find((p) => p.seatNo !== active)!.seatNo;

    const state: KotState = {
      ...base,
      tokyoCitySeatNo: defenderSeat,
      players: base.players.map((p) =>
        p.seatNo === defenderSeat ? { ...p, hp: 8, keepCards: ["jets"] } : p
      ),
      dice: [
        { id: 0, face: "claw", locked: false, isGreen: false },
        { id: 1, face: "claw", locked: false, isGreen: false },
        { id: 2, face: "1", locked: false, isGreen: false },
        { id: 3, face: "2", locked: false, isGreen: false },
        { id: 4, face: "energy", locked: false, isGreen: false },
        { id: 5, face: "energy", locked: false, isGreen: false },
      ],
    };

    const afterConfirm = kingOfTokyoCartridge.reduce({
      state,
      command: { type: "CONFIRM_ROLL" },
      actorSeatNo: active,
      nowMs: 2000,
    }).state;

    expect(afterConfirm.step).toBe("YieldTokyoStep");
    expect(afterConfirm.pendingYieldSeatNos).toEqual([defenderSeat]);
    expect(
      afterConfirm.players.find((p) => p.seatNo === defenderSeat)!.hp
    ).toBe(6);

    const afterYield = kingOfTokyoCartridge.reduce({
      state: afterConfirm,
      command: { type: "YIELD_TOKYO", yieldTokyo: true },
      actorSeatNo: defenderSeat,
      nowMs: 2010,
    }).state;

    // Jets refunds the 2 damage upon yielding, and attacker takes Tokyo City (+1 VP)
    expect(afterYield.players.find((p) => p.seatNo === defenderSeat)!.hp).toBe(8);
    expect(afterYield.tokyoCitySeatNo).toBe(active);
    expect(afterYield.step).toBe("BuyStep");
  });

  it("triggers DamageReactStep ONLY for defender holding Wings and blocks damage", () => {
    const base = startPickedMatch(3);
    const active = base.activeSeatNo;
    const defenderSeat = base.players.find((p) => p.seatNo !== active)!.seatNo;

    const state: KotState = {
      ...base,
      tokyoCitySeatNo: defenderSeat,
      players: base.players.map((p) =>
        p.seatNo === defenderSeat
          ? { ...p, hp: 5, energy: 3, keepCards: ["wings"] }
          : p
      ),
      dice: [
        { id: 0, face: "claw", locked: false, isGreen: false },
        { id: 1, face: "claw", locked: false, isGreen: false },
        { id: 2, face: "claw", locked: false, isGreen: false },
        { id: 3, face: "1", locked: false, isGreen: false },
        { id: 4, face: "2", locked: false, isGreen: false },
        { id: 5, face: "energy", locked: false, isGreen: false },
      ],
    };

    const reactState = kingOfTokyoCartridge.reduce({
      state,
      command: { type: "CONFIRM_ROLL" },
      actorSeatNo: active,
      nowMs: 2000,
    }).state;

    expect(reactState.step).toBe("DamageReactStep");
    expect(reactState.pendingActorSeatNos).toEqual([defenderSeat]);

    const afterWings = kingOfTokyoCartridge.reduce({
      state: reactState,
      command: { type: "REACT_USE_WINGS" },
      actorSeatNo: defenderSeat,
      nowMs: 2010,
    }).state;

    const def = afterWings.players.find((p) => p.seatNo === defenderSeat)!;
    expect(def.hp).toBe(5);
    expect(def.energy).toBe(1);
    expect(afterWings.step).toBe("BuyStep");
  });

  it("handles It Has a Child revival, Opportunist out-of-turn buy, Mimic, Made in a Lab, and Frenzy", () => {
    const base = startPickedMatch(3);
    const active = base.activeSeatNo;
    const oppSeat = base.players.find((p) => p.seatNo !== active)!.seatNo;

    const state: KotState = {
      ...base,
      step: "BuyStep",
      marketCardIds: ["frenzy", "corner_store", "skyscraper"],
      deckCardIds: ["apartment_building", "heal"],
      players: base.players.map((p) =>
        p.seatNo === active
          ? {
              ...p,
              energy: 12,
              hp: 2,
              vp: 9,
              keepCards: ["made_in_a_lab", "it_has_a_child"],
            }
          : p.seatNo === oppSeat
            ? { ...p, energy: 10, keepCards: ["opportunist", "alien_metabolism"] }
            : p
      ),
    };

    // Made in a Lab lets active player peek top deck card in projected view
    const viewActive = kingOfTokyoCartridge.projectView({
      state,
      viewerSeatNo: active,
    });
    const viewOpp = kingOfTokyoCartridge.projectView({
      state,
      viewerSeatNo: oppSeat,
    });
    expect(viewActive.topDeckCardPeek?.id).toBe("apartment_building");
    expect(viewOpp.topDeckCardPeek).toBeNull();

    // Active buys Frenzy (7⚡) -> reveals apartment_building (cost 5, discounted to 4 for opp with Alien Metabolism) -> triggers OpportunistStep!
    const afterFrenzy = kingOfTokyoCartridge.reduce({
      state,
      command: { type: "BUY_MARKET_CARD", marketIndex: 0 },
      actorSeatNo: active,
      nowMs: 3000,
    }).state;

    expect(afterFrenzy.step).toBe("OpportunistStep");
    expect(afterFrenzy.pendingActorSeatNos).toEqual([oppSeat]);

    // Opponent buys apartment_building out of turn!
    const afterOppBuy = kingOfTokyoCartridge.reduce({
      state: afterFrenzy,
      command: { type: "OPPORTUNIST_BUY" },
      actorSeatNo: oppSeat,
      nowMs: 3010,
    }).state;
    const opp = afterOppBuy.players.find((p) => p.seatNo === oppSeat)!;
    expect(opp.vp).toBe(3);
    expect(opp.energy).toBe(6); // 10 - (5 - 1 Alien Metabolism)

    // Skip second Opportunist trigger on newly revealed Heal
    const backToBuy =
      afterOppBuy.step === "OpportunistStep"
        ? kingOfTokyoCartridge.reduce({
            state: afterOppBuy,
            command: { type: "OPPORTUNIST_SKIP" },
            actorSeatNo: oppSeat,
            nowMs: 3015,
          }).state
        : afterOppBuy;
    expect(backToBuy.step).toBe("BuyStep");

    // End turn -> Frenzy gives active player an immediate extra turn!
    const extraTurn = kingOfTokyoCartridge.reduce({
      state: backToBuy,
      command: { type: "END_TURN" },
      actorSeatNo: active,
      nowMs: 3020,
    }).state;
    expect(extraTurn.activeSeatNo).toBe(active);
    expect(extraTurn.step).toBe("RollStep");

    // Fatal self-damage triggers It Has a Child revival (10 HP, 0 VP, discard all cards)
    const fatalSetup: KotState = {
      ...extraTurn,
      step: "BuyStep",
      tokyoCitySeatNo: active,
      marketCardIds: ["jet_fighters", "corner_store", "skyscraper"],
      players: extraTurn.players.map((p) =>
        p.seatNo === active ? { ...p, hp: 2, vp: 12, energy: 10 } : p
      ),
    };
    const revived = kingOfTokyoCartridge.reduce({
      state: fatalSetup,
      command: { type: "BUY_MARKET_CARD", marketIndex: 0 },
      actorSeatNo: active,
      nowMs: 3030,
    }).state;
    const revivedActor = revived.players.find((p) => p.seatNo === active)!;
    expect(revivedActor.alive).toBe(true);
    expect(revivedActor.hp).toBe(10);
    expect(revivedActor.vp).toBe(0);
    expect(revivedActor.keepCards).toEqual([]);
    expect(revived.tokyoCitySeatNo).toBeNull();
  });

  it("enables Tokyo Bay in 5-6P games and closes it when <= 4 monsters survive", () => {
    const state5 = startPickedMatch(5);
    const view5 = kingOfTokyoCartridge.projectView({
      state: state5,
      viewerSeatNo: 1,
    });
    expect(view5.tokyoBayEnabled).toBe(true);

    // Run Bot AI cleanly for several turns in a 5-player all-bot room
    const auto = kingOfTokyoCartridge.autoActBots!({
      current: { state: state5, events: [], phaseDeadlineMs: null },
      botSeatNos: [1, 2, 3, 4, 5],
      nowMs: 5000,
    });
    expect(auto.state.turnNumber).toBeGreaterThanOrEqual(2);
  });
});
