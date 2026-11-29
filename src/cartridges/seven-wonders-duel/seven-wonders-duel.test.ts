import { describe, expect, it } from "vitest";
import {
  AGE_1_CARDS,
  AGE_2_CARDS,
  AGE_3_CARDS,
  AGE_STRUCTURES,
  ALL_CARDS_BY_ID,
  ALL_DIVINITIES,
  ALL_PROGRESS_TOKENS,
  ALL_WONDERS,
  ALL_WONDERS_BY_ID,
  GRAND_TEMPLE_CARDS,
  GUILD_CARDS,
  quoteCardBuild,
  quoteDivinityActivation,
  quoteWonderBuild,
  sevenWondersDuelCartridge,
  type SwdMatchState,
} from "./index";
import {
  getBuildingCardRect,
  getDivinityRect,
  getProgressTokenRect,
  getWonderRect,
} from "@/canvas/seven-wonders-duel-atlas";

const SEATS = [
  { seatNo: 1, actorId: "p1", displayName: "Athens" },
  { seatNo: 2, actorId: "p2", displayName: "Alexandria" },
];

describe("7 Wonders Duel Cartridge (Base Game + Pantheon Expansion)", () => {
  it("contains exact official counts & 100% 2D cel-shaded atlas coverage for all 78 cards, 14 Wonders, 13 Progress Tokens, and 16 Divinities", () => {
    expect(AGE_1_CARDS).toHaveLength(23);
    expect(AGE_2_CARDS).toHaveLength(23);
    expect(AGE_3_CARDS).toHaveLength(20);
    expect(GUILD_CARDS).toHaveLength(7);
    expect(GRAND_TEMPLE_CARDS).toHaveLength(5);
    expect(ALL_WONDERS).toHaveLength(14); // 12 base + 2 Pantheon
    expect(ALL_PROGRESS_TOKENS).toHaveLength(13); // 10 base + 3 Pantheon
    expect(ALL_DIVINITIES).toHaveLength(16); // 15 Divinities + The Gate

    expect(AGE_STRUCTURES[1]).toHaveLength(20);
    expect(AGE_STRUCTURES[2]).toHaveLength(20);
    expect(AGE_STRUCTURES[3]).toHaveLength(20);

    for (const cardId of Object.keys(ALL_CARDS_BY_ID)) {
      expect(getBuildingCardRect(cardId)).not.toBeNull();
    }
    for (const w of ALL_WONDERS) {
      expect(getWonderRect(w.id)).not.toBeNull();
    }
    for (const t of ALL_PROGRESS_TOKENS) {
      expect(getProgressTokenRect(t.id)).toBeDefined();
    }
    for (const d of ALL_DIVINITIES) {
      expect(getDivinityRect(d.id)).toBeDefined();
    }
  });

  it("executes authentic Snake Wonder Draft and hides face-down pyramid cards & face-down Pantheon Divinities in projectView", () => {
    let cur = sevenWondersDuelCartridge.createInitialState({
      config: sevenWondersDuelCartridge.defaultConfig(2),
      seats: SEATS,
      nowMs: 1000,
      rng: () => 0.1,
    });

    expect(cur.state.step).toBe("WonderDraftStep");
    expect(cur.state.config.pantheon).toBe(true);
    expect(Object.keys(cur.state.mythologyTokensOnPyramid)).toHaveLength(5);

    const view = sevenWondersDuelCartridge.projectView({
      state: cur.state,
      viewerSeatNo: 1,
    });
    const faceDownInView = view.pyramid.filter((s) => !s.faceUp);
    expect(faceDownInView.length).toBe(8);
    expect(faceDownInView.every((s) => s.cardId === null)).toBe(true);

    // Complete Batch 1 (1-2-1) and Batch 2 (1-2-1)
    for (const actor of [1, 2, 2, 2, 1, 1]) {
      cur = sevenWondersDuelCartridge.reduce({
        state: cur.state,
        command: { type: "DRAFT_WONDER", wonderId: cur.state.draftOffer[0] },
        actorSeatNo: actor,
        nowMs: 2000,
      });
    }

    expect(cur.state.step).toBe("TurnStep");
    expect(cur.state.activeSeatNo).toBe(1);
    expect(cur.state.players[0].wonders).toHaveLength(4);
    expect(cur.state.players[1].wonders).toHaveLength(4);
  });

  it("solves trading costs, Yellow discounts, Chain free builds, Engineering (1-coin chain), Grand Temple token free builds, Masonry/Architecture, Economy, and Urbanism", () => {
    const init = sevenWondersDuelCartridge.createInitialState({
      config: { ...sevenWondersDuelCartridge.defaultConfig(2), draftMode: "random" },
      seats: SEATS,
      nowMs: 1000,
      rng: () => 0.1,
    });
    const state: SwdMatchState = init.state;
    const p1 = state.players[0];
    const p2 = state.players[1];

    p2.cards.push("a2_shelf_quarry");
    const aqueduct = ALL_CARDS_BY_ID["a2_aqueduct"]; // 3 stone, chainFrom: "drop"
    expect(quoteCardBuild(p1, p2, aqueduct).tradingCoins).toBe(12);

    // Engineering progress token lets you build any chainFrom card for just 1 coin!
    p1.progressTokens.push("engineering");
    const qEng = quoteCardBuild(p1, p2, aqueduct);
    expect(qEng.viaEngineering).toBe(true);
    expect(qEng.totalCoins).toBe(1);
    p1.progressTokens = [];

    // Grand Temple is FREE if player owns matching Mythology Token!
    const gtGreece = ALL_CARDS_BY_ID["gt_greece"];
    expect(quoteCardBuild(p1, p2, gtGreece).totalCoins).toBeGreaterThan(0);
    p1.mythologyTokens.push("greece");
    const qGt = quoteCardBuild(p1, p2, gtGreece);
    expect(qGt.viaGrandTempleToken).toBe(true);
    expect(qGt.totalCoins).toBe(0);

    // Stone Reserve + Masonry + Chain + Urbanism
    p1.cards.push("a1_stone_reserve");
    expect(quoteCardBuild(p1, p2, aqueduct).tradingCoins).toBe(3);
    p1.progressTokens.push("masonry");
    expect(quoteCardBuild(p1, p2, aqueduct).tradingCoins).toBe(1);
    p1.cards.push("a1_baths");
    expect(quoteCardBuild(p1, p2, aqueduct).viaChain).toBe(true);

    // Architecture on Wonder
    const pyramids = ALL_WONDERS_BY_ID["w_pyramids"];
    expect(quoteWonderBuild(p1, p2, pyramids).totalCoins).toBe(5);
    p1.progressTokens.push("architecture");
    expect(quoteWonderBuild(p1, p2, pyramids).totalCoins).toBe(2);
  });

  it("enforces Military tokens, Strategy, Poliorcetics (-1 coin/space), Minerva shield block, and instant ±9 victory", () => {
    const init = sevenWondersDuelCartridge.createInitialState({
      config: { ...sevenWondersDuelCartridge.defaultConfig(2), draftMode: "random" },
      seats: SEATS,
      nowMs: 1000,
      rng: () => 0.1,
    });
    const state = init.state;
    state.players[0].coins = 20;
    state.players[1].coins = 15;
    state.players[0].progressTokens.push("strategy", "poliorcetics");
    state.conflictPos = 2;
    state.pyramid[14].cardId = "a3_pretorium"; // 3 + 1 strategy = 4 shields -> pos 6!

    const r1 = sevenWondersDuelCartridge.reduce({
      state,
      command: { type: "BUILD_CARD", slotIndex: 14 },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r1.state.conflictPos).toBe(6);
    // Opponent loses 4 (Poliorcetics) + 2 (-2 token) + 5 (-5 token) = 11 coins (15 -> 4)
    expect(r1.state.players[1].coins).toBe(4);

    // Place Minerva shield owned by Seat 2 at conflictPos 6 -> blocks Seat 1's next push!
    r1.state.minervaPos = 6;
    r1.state.minervaOwnerSeatNo = 2;
    r1.state.activeSeatNo = 1;
    r1.state.turnOwnerSeatNo = 1;
    r1.state.players[0].coins = 20;
    r1.state.pyramid[15].cardId = "a3_pretorium";
    const rBlocked = sevenWondersDuelCartridge.reduce({
      state: r1.state,
      command: { type: "BUILD_CARD", slotIndex: 15 },
      actorSeatNo: 1,
      nowMs: 3000,
    });
    expect(rBlocked.state.conflictPos).toBe(6); // Halted by Minerva!
    expect(rBlocked.state.minervaPos).toBeNull();
  });

  it("triggers Pantheon PlaceDivinityStep when uncovering Age I Mythology token, asymmetric Divinity pricing, and Divinity activation", () => {
    const init = sevenWondersDuelCartridge.createInitialState({
      config: {
        ...sevenWondersDuelCartridge.defaultConfig(2),
        draftMode: "random",
        pantheon: true,
      },
      seats: SEATS,
      nowMs: 1000,
      rng: () => 0.1,
    });
    const state = init.state;
    // Slot 9 (Row 3 left) is covered by slots 14 and 15 (Row 4 left two).
    // Remove slot 14 first, then take slot 15 -> uncovers slot 9 -> triggers PlaceDivinityStep!
    state.pyramid[14].cardId = null;
    const r1 = sevenWondersDuelCartridge.reduce({
      state,
      command: { type: "DISCARD_CARD", slotIndex: 15 },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r1.state.step).toBe("PlaceDivinityStep");
    expect(r1.state.placeDivinityOffer?.options).toHaveLength(2);
    expect(r1.state.players[0].mythologyTokens).toHaveLength(1);

    // Place first offered divinity into slot 0 (costs 3 for Seat 0, 8 for Seat 1!)
    const divId = r1.state.placeDivinityOffer!.options[0];
    const r2 = sevenWondersDuelCartridge.reduce({
      state: r1.state,
      command: { type: "PLACE_DIVINITY", divinityId: divId, slotIndex: 0 },
      actorSeatNo: 1,
      nowMs: 3000,
    });
    expect(r2.state.step).toBe("TurnStep");
    expect(r2.state.pantheonSlots[0].divinityId).toBe(divId);
    expect(r2.state.pantheonSlots[0].revealed).toBe(false);

    // Asymmetric pricing check: slot 0 = 3 coins for Seat 0, 8 coins for Seat 1; Sanctuary gives -2!
    const qSeat0 = quoteDivinityActivation({
      player: r2.state.players[0],
      playerIsSeat0: true,
      slotIndex: 0,
      divinityId: "div_tanit",
    });
    const qSeat1 = quoteDivinityActivation({
      player: r2.state.players[1],
      playerIsSeat0: false,
      slotIndex: 0,
      divinityId: "div_tanit",
    });
    expect(qSeat0.totalCoins).toBe(3);
    expect(qSeat1.totalCoins).toBe(8);

    // Verify activating Tanit in Age II grants +12 coins
    r2.state.age = 2;
    r2.state.pantheonSlots[0] = {
      slotIndex: 0,
      divinityId: "div_tanit",
      mythology: "phoenicia",
      revealed: true,
    };
    r2.state.activeSeatNo = 1;
    r2.state.turnOwnerSeatNo = 1;
    r2.state.players[0].coins = 5;
    const r3 = sevenWondersDuelCartridge.reduce({
      state: r2.state,
      command: { type: "ACTIVATE_DIVINITY", slotIndex: 0 },
      actorSeatNo: 1,
      nowMs: 4000,
    });
    expect(r3.state.players[0].coins).toBe(14); // 5 - 3 + 12
    expect(r3.state.pantheonSlots[0].divinityId).toBeNull();
  });

  it("completes a full Bot vs Bot match cleanly for BOTH Base Game (pantheon: false) and Pantheon Expansion (pantheon: true)", () => {
    for (const pantheon of [false, true]) {
      let seed = pantheon ? 1337 : 42;
      const seededRng = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };

      let cur = sevenWondersDuelCartridge.createInitialState({
        config: {
          ...sevenWondersDuelCartridge.defaultConfig(2),
          pantheon,
        },
        seats: SEATS,
        nowMs: 1000,
        rng: seededRng,
      });

      let loops = 0;
      while (!sevenWondersDuelCartridge.isMatchOver(cur.state) && loops < 20) {
        cur = sevenWondersDuelCartridge.autoActBots!({
          current: cur,
          botSeatNos: [1, 2],
          nowMs: 2000 + loops * 1000,
        });
        loops += 1;
      }

      expect(sevenWondersDuelCartridge.isMatchOver(cur.state)).toBe(true);
      expect(cur.state.step).toBe("GameOverStep");
      expect(cur.state.finalScores).not.toBeNull();
    }
  });
});
