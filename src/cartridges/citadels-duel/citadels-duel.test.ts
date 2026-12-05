import { describe, expect, it } from "vitest";
import {
  CD_CHARACTERS,
  CD_DISTRICTS,
  citadelsDuelCartridge,
  countCouncilSeats,
  countFilledCells,
  getCdDistrict,
  getEffectiveBuildCost,
  isDistrictLocked,
  type CdCharacterRank,
  type CdState,
} from "./index";

const SEATS = [
  { seatNo: 1, actorId: "p1", displayName: "Hồng Trắng" },
  { seatNo: 2, actorId: "p2", displayName: "Hồng Đen" },
];

const BOT_SEATS = [
  { seatNo: 1, actorId: "bot:1", displayName: "Bot Trắng" },
  { seatNo: 2, actorId: "bot:2", displayName: "Bot Đen" },
];

function makeSeededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe("Citadels Duel cartridge", () => {
  it("contains exact 9 characters and 30 districts (4 starters + 16 basic + 10 unique)", () => {
    expect(CD_CHARACTERS).toHaveLength(9);
    expect(CD_DISTRICTS).toHaveLength(30);
    expect(CD_DISTRICTS.filter((d) => d.starter)).toHaveLength(4);
    expect(CD_DISTRICTS.filter((d) => d.color === "unique")).toHaveLength(10);
  });

  it("initializes 4x4 city with 4 starter houses, 9 council seats (4W/4B/1N), 4 market tiles, and 2-step draft", () => {
    const res = citadelsDuelCartridge.createInitialState({
      config: { startingGold: 3 },
      seats: SEATS,
      nowMs: 1000,
      rng: makeSeededRng(101),
    });
    const st = res.state;
    expect(st.step).toBe("DraftKeepTwo");
    expect(st.roundNumber).toBe(1);
    expect(countFilledCells(st)).toBe(4);
    expect(countCouncilSeats(st.councilSeats, "white")).toBe(4);
    expect(countCouncilSeats(st.councilSeats, "black")).toBe(4);
    expect(st.councilSeats[4]).toBeNull();
    expect(st.market).toHaveLength(4);
    expect(st.districtDeck).toHaveLength(22);
    expect(st.goldSupply).toBe(19);
    expect(st.players[0].draftHand).toHaveLength(4);
    expect(st.players[1].draftHand).toHaveLength(4);
    expect(st.setAsideCharacter).not.toBeNull();

    // Verify secrecy: Seat 1 cannot see Seat 2's draft hand
    const view1 = citadelsDuelCartridge.projectView({
      state: st,
      viewerSeatNo: 1,
    });
    expect(view1.players[0].myDraftHand).toHaveLength(4);
    expect(view1.players[1].myDraftHand).toBeUndefined();
  });

  it("executes 2-step closed draft (keep 2 pass 2 -> discard 1) and enters ResolveAction", () => {
    let cur = citadelsDuelCartridge.createInitialState({
      config: { startingGold: 3 },
      seats: SEATS,
      nowMs: 1000,
      rng: makeSeededRng(202),
    });

    const p0Hand = cur.state.players[0].draftHand;
    const p1Hand = cur.state.players[1].draftHand;

    cur = citadelsDuelCartridge.reduce({
      state: cur.state,
      actorSeatNo: 1,
      command: { type: "DRAFT_KEEP_TWO", ranks: [p0Hand[0], p0Hand[1]] },
      nowMs: 1100,
    });
    expect(cur.state.step).toBe("DraftKeepTwo");

    cur = citadelsDuelCartridge.reduce({
      state: cur.state,
      actorSeatNo: 2,
      command: { type: "DRAFT_KEEP_TWO", ranks: [p1Hand[0], p1Hand[1]] },
      nowMs: 1200,
    });
    expect(cur.state.step).toBe("DraftDiscardOne");
    expect(cur.state.players[0].draftHand).toEqual(
      expect.arrayContaining([p0Hand[0], p0Hand[1], p1Hand[2], p1Hand[3]])
    );
    expect(cur.state.players[1].draftHand).toEqual(
      expect.arrayContaining([p1Hand[0], p1Hand[1], p0Hand[2], p0Hand[3]])
    );

    const p0New = cur.state.players[0].draftHand;
    const p1New = cur.state.players[1].draftHand;

    cur = citadelsDuelCartridge.reduce({
      state: cur.state,
      actorSeatNo: 1,
      command: { type: "DRAFT_DISCARD_ONE", rank: p0New[0] },
      nowMs: 1300,
    });
    cur = citadelsDuelCartridge.reduce({
      state: cur.state,
      actorSeatNo: 2,
      command: { type: "DRAFT_DISCARD_ONE", rank: p1New[0] },
      nowMs: 1400,
    });

    expect(["ResolveAction", "ExpansionAction"]).toContain(cur.state.step);
    // Total active + revealed characters across both players = 6
    const totalChars =
      cur.state.players[0].activeCharacters.length +
      cur.state.players[0].revealedCharacters.length +
      cur.state.players[1].activeCharacters.length +
      cur.state.players[1].revealedCharacters.length;
    expect(totalChars).toBe(6);
  });

  it("enforces King's Guard 5-cell cross protection, Statue free build, and Library double Build Bonus", () => {
    const base = citadelsDuelCartridge.createInitialState({
      config: { startingGold: 4 },
      seats: SEATS,
      nowMs: 1000,
      rng: makeSeededRng(303),
    }).state;

    // Place King's Guard at (1,1): protects (1,1), (0,1), (2,1), (1,0), (1,2) but NOT (2,2)
    base.kingsGuardPos = { row: 1, col: 1 };
    expect(isDistrictLocked(base, 1, 1)).toBe(true);
    expect(isDistrictLocked(base, 1, 2)).toBe(true);
    expect(isDistrictLocked(base, 2, 1)).toBe(true);
    expect(isDistrictLocked(base, 2, 2)).toBe(false);

    // Statue free next to friendly 4-cost district (Palace at (1,1) owned by white)
    base.grid[1][1] = { districtId: "palace", owner: "white", gold: 0 };
    const statueDef = getCdDistrict("statue")!;
    expect(getEffectiveBuildCost(base, "white", statueDef, 0, 1, 0)).toBe(0);
    expect(getEffectiveBuildCost(base, "black", statueDef, 0, 1, 0)).toBe(2);

    // Library doubles Build Bonus (2 gold per matching adjacent color instead of 1)
    base.grid[2][2] = { districtId: "library", owner: "white", gold: 0 };
    base.grid[1][2] = { districtId: "noble_house", owner: "black", gold: 0 };
    base.market = ["villa", "tavern", "watchtower", "temple"];
    base.step = "ResolveAction";
    base.currentRank = 6;
    base.players[0].gold = 5;
    base.pendingAction = {
      kind: "architect_build",
      actorSeatNo: 1,
      buildsLeft: 1,
      discountUsed: true,
    };

    // Place Villa (noble) at (0,1) adjacent to Palace (noble) -> 1 matching color -> +2 gold via Library!
    const built = citadelsDuelCartridge.reduce({
      state: base,
      actorSeatNo: 1,
      command: { type: "BUILD_DISTRICT", marketIndex: 0, row: 0, col: 1 },
      nowMs: 2000,
    });
    expect(built.state.grid[0][1]?.districtId).toBe("villa");
    expect(built.state.grid[0][1]?.gold).toBe(2);
  });

  it("handles Assassin eliminating opponent character and Ivory Tower immunity against Warlord", () => {
    const st: CdState = citadelsDuelCartridge.createInitialState({
      config: { startingGold: 4 },
      seats: SEATS,
      nowMs: 1000,
      rng: makeSeededRng(404),
    }).state;

    st.step = "ResolveAction";
    st.currentRank = 1;
    st.players[0].activeCharacters = [8];
    st.players[0].revealedCharacters = [1];
    st.players[1].activeCharacters = [5, 9] as CdCharacterRank[];
    st.pendingAction = { kind: "assassin_pick", actorSeatNo: 1 };

    // Seat 1 calls Merchant (#5) -> Seat 2 loses #5
    const afterKill = citadelsDuelCartridge.reduce({
      state: st,
      actorSeatNo: 1,
      command: { type: "ASSASSIN_CALL", targetRank: 5 },
      nowMs: 1500,
    });
    expect(afterKill.state.players[1].assassinatedCharacters).toContain(5);
    expect(afterKill.state.players[1].activeCharacters).not.toContain(5);
    // Should advance straight to Seat 1's #8 Warlord!
    expect(afterKill.state.currentRank).toBe(8);
    expect(afterKill.state.pendingAction?.kind).toBe("warlord_choice");

    // Put Ivory Tower owned by black at (1,2) -> Warlord cannot target it
    afterKill.state.grid[1][2] = {
      districtId: "ivory_tower",
      owner: "black",
      gold: 0,
    };
    afterKill.state.players[0].gold = 10;
    expect(() =>
      citadelsDuelCartridge.reduce({
        state: afterKill.state,
        actorSeatNo: 1,
        command: { type: "WARLORD_TAKEOVER", row: 1, col: 2 },
        nowMs: 1600,
      })
    ).toThrow();
  });

  it("completes a full Bot-vs-Bot match cleanly to 16 filled districts and computes final scores", () => {
    let cur = citadelsDuelCartridge.createInitialState({
      config: { startingGold: 3 },
      seats: BOT_SEATS,
      nowMs: 1000,
      rng: makeSeededRng(777),
    });

    for (let step = 0; step < 30; step++) {
      if (citadelsDuelCartridge.isMatchOver(cur.state)) break;
      cur = citadelsDuelCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2],
        nowMs: 1000 + step * 100,
      });
    }

    expect(citadelsDuelCartridge.isMatchOver(cur.state)).toBe(true);
    expect(countFilledCells(cur.state)).toBe(16);
    expect(cur.state.finalScores).toHaveLength(2);
    expect(cur.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
    for (const sc of cur.state.finalScores) {
      expect(sc.totalPoints).toBe(
        sc.districtCostPoints + sc.goldOnDistrictsPoints + sc.councilPoints
      );
    }
  });
});
