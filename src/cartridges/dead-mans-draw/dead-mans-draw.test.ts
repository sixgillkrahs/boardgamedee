import { describe, expect, it } from "vitest";
import {
  buildOfficialDmdDeck,
  computeBankScore,
  deadMansDrawCartridge,
  DMD_TRAIT_IDS,
  type DmdMatchState,
} from "./index";

const SEATS = [
  { seatNo: 1, actorId: "a1", displayName: "Thuyền Trưởng A" },
  { seatNo: 2, actorId: "a2", displayName: "Hải Tặc B" },
];

function createTestMatch(traitsMode: "draft" | "random" | "off" = "off") {
  return deadMansDrawCartridge.createInitialState({
    config: { timers: { turnSeconds: 45 }, traitsMode },
    seats: SEATS,
    nowMs: 1000,
    rng: () => 0.25,
  });
}

describe("Dead Man's Draw Cartridge", () => {
  it("sets up the official 60-card deck and supports draft/random/off trait modes", () => {
    const { initialDrawPile, initialDiscardPile } = buildOfficialDmdDeck();
    expect(initialDrawPile).toHaveLength(50);
    expect(initialDiscardPile).toHaveLength(10);

    const mermaidDiscard = initialDiscardPile.find((c) => c.suit === "Mermaid");
    expect(mermaidDiscard?.value).toBe(4);
    for (const c of initialDiscardPile) {
      if (c.suit !== "Mermaid") expect(c.value).toBe(2);
    }

    // Default draft mode deals 3 unique stones to each seat and starts in TraitSelectStep
    const draft = createTestMatch("draft");
    expect(draft.state.step).toBe("TraitSelectStep");
    expect(draft.state.seats[0].traitChoices).toHaveLength(3);
    expect(draft.state.seats[1].traitChoices).toHaveLength(3);
    const combined = [
      ...draft.state.seats[0].traitChoices,
      ...draft.state.seats[1].traitChoices,
    ];
    expect(new Set(combined).size).toBe(6);

    // Classic off mode skips draft straight to DrawOrBankStep
    const off = createTestMatch("off");
    expect(off.state.step).toBe("DrawOrBankStep");
    expect(off.state.seats[0].trait).toBeNull();
  });

  it("completes 3-stone TraitSelectStep via PICK_TRAIT regardless of activeSeatNo", () => {
    const init = createTestMatch("draft");
    const s1Choice = init.state.seats[0].traitChoices[1];
    const s2Choice = init.state.seats[1].traitChoices[0];

    // Even if activeSeatNo is 1, seat 2 can pick first during TraitSelectStep
    const r1 = deadMansDrawCartridge.reduce({
      state: { ...init.state, activeSeatNo: 1 },
      command: { type: "PICK_TRAIT", traitId: s2Choice },
      actorSeatNo: 2,
      nowMs: 1500,
    });
    expect(r1.state.step).toBe("TraitSelectStep");
    expect(r1.state.seats[1].trait).toBe(s2Choice);

    const r2 = deadMansDrawCartridge.reduce({
      state: r1.state,
      command: { type: "PICK_TRAIT", traitId: s1Choice },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r2.state.step).toBe("DrawOrBankStep");
    expect(r2.state.seats[0].trait).toBe(s1Choice);
  });

  it("protects pre-Anchor cards on base Bust while Safe Harbor protects Anchor + next 2 cards", () => {
    // Base Anchor
    const initBase = createTestMatch("off");
    const baseState: DmdMatchState = {
      ...initBase.state,
      activeSeatNo: 1,
      drawPile: [
        { id: "key-3", suit: "Key", value: 3 },
        { id: "mermaid-7", suit: "Mermaid", value: 7 },
        { id: "anchor-5", suit: "Anchor", value: 5 },
        { id: "mermaid-9", suit: "Mermaid", value: 9 },
      ],
      discardPile: [],
    };
    let res = deadMansDrawCartridge.reduce({ state: baseState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 2000 });
    res = deadMansDrawCartridge.reduce({ state: res.state, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 3000 });
    res = deadMansDrawCartridge.reduce({ state: res.state, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 4000 });
    expect(res.state.seats[0].bank.Mermaid.map((c) => c.value)).toEqual([9]);
    expect(res.state.seats[0].bank.Anchor).toHaveLength(0);

    // Safe Harbor: Mermaid 9 (pre, NOT protected) -> Anchor 5 -> Hook 4 -> Sword 6 -> Mermaid 7 (busts)
    // Protects [Anchor 5, Hook 4, Sword 6]; Mermaid 9 and Mermaid 7 go to discard!
    const safeState: DmdMatchState = {
      ...initBase.state,
      activeSeatNo: 1,
      seats: initBase.state.seats.map((s) =>
        s.seatNo === 1 ? { ...s, trait: "safe_harbor" } : s
      ),
      drawPile: [
        { id: "key-3", suit: "Key", value: 3 },
        { id: "mermaid-7", suit: "Mermaid", value: 7 },
        { id: "sword-6", suit: "Sword", value: 6 },
        { id: "hook-4", suit: "Hook", value: 4 },
        { id: "anchor-5", suit: "Anchor", value: 5 },
        { id: "mermaid-9", suit: "Mermaid", value: 9 },
      ],
      discardPile: [],
    };
    let sr = safeState;
    for (let i = 0; i < 5; i++) {
      sr = deadMansDrawCartridge.reduce({
        state: sr,
        command: { type: "DRAW" },
        actorSeatNo: 1,
        nowMs: 2000 + i * 500,
      }).state;
    }
    expect(sr.seats[0].bank.Anchor.map((c) => c.value)).toEqual([5]);
    expect(sr.seats[0].bank.Hook.map((c) => c.value)).toEqual([4]);
    expect(sr.seats[0].bank.Sword.map((c) => c.value)).toEqual([6]);
    expect(sr.seats[0].bank.Mermaid).toHaveLength(0);
    expect(sr.discardPile.map((c) => c.id).sort()).toEqual([
      "mermaid-7",
      "mermaid-9",
    ]);
  });

  it("triggers Key + Chest bonus, Treasure Hunter (2x), Plunderer, Kraken, Beastmaster, and Mystic Oracle", () => {
    const init = createTestMatch("off");
    const base: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1
          ? { ...s, trait: "mystic" }
          : { ...s, trait: "beastmaster" }
      ),
      drawPile: [
        { id: "sword-4", suit: "Sword", value: 4 },
        { id: "mermaid-8", suit: "Mermaid", value: 8 },
        { id: "chest-6", suit: "Chest", value: 6 },
        { id: "key-5", suit: "Key", value: 5 },
        { id: "kraken-3", suit: "Kraken", value: 3 },
        { id: "oracle-4", suit: "Oracle", value: 4 },
      ],
      discardPile: [
        { id: "cannon-2", suit: "Cannon", value: 2 },
        { id: "map-2", suit: "Map", value: 2 },
      ],
    };

    // Mystic Oracle reveals top 3 cards in order
    const r1 = deadMansDrawCartridge.reduce({ state: base, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 2000 });
    const v1 = deadMansDrawCartridge.projectView({ state: r1.state, viewerSeatNo: 1 });
    const v2 = deadMansDrawCartridge.projectView({ state: r1.state, viewerSeatNo: 2 });
    expect(v1.oraclePeekedCards.map((c) => c.id)).toEqual(["kraken-3", "key-5", "chest-6"]);
    expect(v2.oraclePeekedCards).toHaveLength(0);

    // Beastmaster opponent increases Kraken forced draws from 2 to 4!
    const r2 = deadMansDrawCartridge.reduce({ state: r1.state, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 3000 });
    expect(r2.state.forcedDrawsRemaining).toBe(4);
    expect(() =>
      deadMansDrawCartridge.reduce({ state: r2.state, command: { type: "BANK" }, actorSeatNo: 1, nowMs: 3200 })
    ).toThrow(/Kraken/);

    // Treasure Hunter doubles Key+Chest bonus from Discard Pile
    const thState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1 ? { ...s, trait: "treasure_hunter" } : s
      ),
      playArea: [
        { id: "key-5", suit: "Key", value: 5 },
        { id: "chest-6", suit: "Chest", value: 6 },
      ],
      discardPile: [
        { id: "a", suit: "Anchor", value: 2 },
        { id: "b", suit: "Cannon", value: 2 },
        { id: "c", suit: "Hook", value: 2 },
        { id: "d", suit: "Map", value: 2 },
        { id: "e", suit: "Sword", value: 2 },
      ],
    };
    const rTh = deadMansDrawCartridge.reduce({ state: thState, command: { type: "BANK" }, actorSeatNo: 1, nowMs: 4000 });
    expect(rTh.state.discardPile).toHaveLength(1); // 2 banked * 2 = 4 drawn from discard!

    // Plunderer steals Key+Chest bonus directly from opponent's bank
    const plState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1
          ? { ...s, trait: "plunderer" }
          : {
              ...s,
              bank: {
                ...s.bank,
                Anchor: [{ id: "anchor-7", suit: "Anchor", value: 7 }],
                Mermaid: [{ id: "mermaid-9", suit: "Mermaid", value: 9 }],
              },
            }
      ),
      playArea: [
        { id: "key-5", suit: "Key", value: 5 },
        { id: "chest-6", suit: "Chest", value: 6 },
      ],
      discardPile: [{ id: "x", suit: "Map", value: 2 }],
    };
    const rPl = deadMansDrawCartridge.reduce({ state: plState, command: { type: "BANK" }, actorSeatNo: 1, nowMs: 5000 });
    expect(rPl.state.discardPile).toHaveLength(1); // untouched!
    expect(rPl.state.seats[1].bank.Anchor).toHaveLength(0);
    expect(rPl.state.seats[1].bank.Mermaid).toHaveLength(0);
    expect(rPl.state.seats[0].bank.Anchor).toHaveLength(1);
    expect(rPl.state.seats[0].bank.Mermaid).toHaveLength(1);
  });

  it("supports Cannon variants (Master Gunner, Scavenger, Misfire)", () => {
    const init = createTestMatch("off");

    // Master Gunner discards entire suit stack
    const mgState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1
          ? { ...s, trait: "master_gunner" }
          : {
              ...s,
              bank: {
                ...s.bank,
                Mermaid: [
                  { id: "m4", suit: "Mermaid", value: 4 },
                  { id: "m8", suit: "Mermaid", value: 8 },
                ],
              },
            }
      ),
      drawPile: [{ id: "k2", suit: "Key", value: 3 }, { id: "c5", suit: "Cannon", value: 5 }],
      discardPile: [],
    };
    let r = deadMansDrawCartridge.reduce({ state: mgState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 2000 });
    r = deadMansDrawCartridge.reduce({ state: r.state, command: { type: "CANNON_TARGET", targetSeatNo: 2, suit: "Mermaid" }, actorSeatNo: 1, nowMs: 2500 });
    expect(r.state.seats[1].bank.Mermaid).toHaveLength(0);
    expect(r.state.discardPile).toHaveLength(2);

    // Scavenger steals shot card into own bank
    const scState: DmdMatchState = {
      ...mgState,
      seats: mgState.seats.map((s) => (s.seatNo === 1 ? { ...s, trait: "scavenger" } : s)),
    };
    r = deadMansDrawCartridge.reduce({ state: scState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 3000 });
    r = deadMansDrawCartridge.reduce({ state: r.state, command: { type: "CANNON_TARGET", targetSeatNo: 2, suit: "Mermaid" }, actorSeatNo: 1, nowMs: 3500 });
    expect(r.state.seats[0].bank.Mermaid.map((c) => c.value)).toEqual([8]);
    expect(r.state.seats[1].bank.Mermaid.map((c) => c.value)).toEqual([4]);

    // Misfire forces opponent drawing Cannon to discard own bank card
    const mfState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1
          ? { ...s, bank: { ...s.bank, Chest: [{ id: "ch5", suit: "Chest", value: 5 }] } }
          : { ...s, trait: "misfire" }
      ),
      drawPile: [{ id: "k2", suit: "Key", value: 3 }, { id: "c5", suit: "Cannon", value: 5 }],
      discardPile: [],
    };
    r = deadMansDrawCartridge.reduce({ state: mfState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 4000 });
    expect(r.state.step).toBe("MisfireDiscardStep");
    r = deadMansDrawCartridge.reduce({ state: r.state, command: { type: "MISFIRE_DISCARD", suit: "Chest" }, actorSeatNo: 1, nowMs: 4500 });
    expect(r.state.seats[0].bank.Chest).toHaveLength(0);
    expect(r.state.discardPile.map((c) => c.id)).toEqual(["ch5"]);
    expect(r.state.step).toBe("DrawOrBankStep");
  });

  it("supports Sword variants (Swordsman, Parry), Hook variants (Captains Hook, Miser), and Navigator", () => {
    const init = createTestMatch("off");

    // Parry blocks Sword if opponent has no Kraken; forces Kraken steal if present
    const parryBlockState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 2
          ? {
              ...s,
              trait: "parry",
              bank: { ...s.bank, Mermaid: [{ id: "m9", suit: "Mermaid", value: 9 }] },
            }
          : s
      ),
      drawPile: [{ id: "k3", suit: "Key", value: 3 }, { id: "s5", suit: "Sword", value: 5 }],
    };
    const rBlock = deadMansDrawCartridge.reduce({ state: parryBlockState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 2000 });
    expect(rBlock.state.step).toBe("DrawOrBankStep");
    expect(rBlock.state.lastAnim?.kind).toBe("PARRY_BLOCK");

    const parryKrakenState: DmdMatchState = {
      ...parryBlockState,
      seats: parryBlockState.seats.map((s) =>
        s.seatNo === 2
          ? {
              ...s,
              bank: {
                ...s.bank,
                Mermaid: [{ id: "m9", suit: "Mermaid", value: 9 }],
                Kraken: [{ id: "kr4", suit: "Kraken", value: 4 }],
              },
            }
          : s
      ),
    };
    const rKraken = deadMansDrawCartridge.reduce({ state: parryKrakenState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 2500 });
    expect(rKraken.state.step).toBe("SwordTargetStep");
    const vParry = deadMansDrawCartridge.projectView({ state: rKraken.state, viewerSeatNo: 1 });
    expect(vParry.validSwordTargets).toEqual([{ seatNo: 2, suit: "Kraken" }]);

    // Swordsman can steal suit already in own bank
    const swState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1
          ? { ...s, trait: "swordsman", bank: { ...s.bank, Mermaid: [{ id: "m5", suit: "Mermaid", value: 5 }] } }
          : { ...s, bank: { ...s.bank, Mermaid: [{ id: "m9", suit: "Mermaid", value: 9 }] } }
      ),
      drawPile: [{ id: "k3", suit: "Key", value: 3 }, { id: "s5", suit: "Sword", value: 5 }],
    };
    let rSw = deadMansDrawCartridge.reduce({ state: swState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 3000 });
    expect(rSw.state.step).toBe("SwordTargetStep");
    rSw = deadMansDrawCartridge.reduce({ state: rSw.state, command: { type: "SWORD_TARGET", targetSeatNo: 2, suit: "Mermaid" }, actorSeatNo: 1, nowMs: 3500 });
    expect(rSw.state.playArea.some((c) => c.id === "m9")).toBe(true);

    // Captains Hook pulls 2 cards + Miser protects Hook & hooked cards on bust
    const hookState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1
          ? {
              ...s,
              trait: "captains_hook",
              bank: {
                ...s.bank,
                Chest: [{ id: "ch4", suit: "Chest", value: 4 }],
                Key: [{ id: "ky5", suit: "Key", value: 5 }],
              },
            }
          : s
      ),
      drawPile: [{ id: "a3", suit: "Anchor", value: 3 }, { id: "hk4", suit: "Hook", value: 4 }],
    };
    let rHk = deadMansDrawCartridge.reduce({ state: hookState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 4000 });
    expect(rHk.state.step).toBe("HookPickStep");
    expect(rHk.state.hookPicksRemaining).toBe(2);
    rHk = deadMansDrawCartridge.reduce({ state: rHk.state, command: { type: "HOOK_PICK", suit: "Chest" }, actorSeatNo: 1, nowMs: 4200 });
    expect(rHk.state.step).toBe("HookPickStep");
    expect(rHk.state.hookPicksRemaining).toBe(1);
    rHk = deadMansDrawCartridge.reduce({ state: rHk.state, command: { type: "HOOK_PICK", suit: "Key" }, actorSeatNo: 1, nowMs: 4400 });
    expect(rHk.state.step).toBe("DrawOrBankStep");

    const miserBustState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1
          ? {
              ...s,
              trait: "miser",
              bank: { ...s.bank, Mermaid: [{ id: "m8", suit: "Mermaid", value: 8 }] },
            }
          : s
      ),
      drawPile: [
        { id: "k3", suit: "Key", value: 3 },
        { id: "m5", suit: "Mermaid", value: 5 }, // busts against hooked m8!
        { id: "hk4", suit: "Hook", value: 4 },
      ],
      discardPile: [],
    };
    let rMs = deadMansDrawCartridge.reduce({ state: miserBustState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 5000 });
    rMs = deadMansDrawCartridge.reduce({ state: rMs.state, command: { type: "HOOK_PICK", suit: "Mermaid" }, actorSeatNo: 1, nowMs: 5200 });
    rMs = deadMansDrawCartridge.reduce({ state: rMs.state, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 5400 });
    // Both Hook 4 and Mermaid 8 return safely to bank; only busting Mermaid 5 is discarded!
    expect(rMs.state.seats[0].bank.Hook.map((c) => c.value)).toEqual([4]);
    expect(rMs.state.seats[0].bank.Mermaid.map((c) => c.value)).toEqual([8]);
    expect(rMs.state.discardPile.map((c) => c.id)).toEqual(["m5"]);

    // Navigator picks from entire discard pile (>3)
    const navState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1 ? { ...s, trait: "navigator" } : s
      ),
      drawPile: [{ id: "k3", suit: "Key", value: 3 }, { id: "mp5", suit: "Map", value: 5 }],
      discardPile: [
        { id: "a2", suit: "Anchor", value: 2 },
        { id: "c2", suit: "Cannon", value: 2 },
        { id: "k2", suit: "Key", value: 2 },
        { id: "m4", suit: "Mermaid", value: 4 },
        { id: "ch2", suit: "Chest", value: 2 },
      ],
    };
    let rNav = deadMansDrawCartridge.reduce({ state: navState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 6000 });
    expect(rNav.state.mapChoices).toHaveLength(5);
    rNav = deadMansDrawCartridge.reduce({ state: rNav.state, command: { type: "MAP_PICK", cardId: "m4" }, actorSeatNo: 1, nowMs: 6200 });
    expect(rNav.state.playArea.some((c) => c.id === "m4")).toBe(true);
    expect(rNav.state.discardPile).toHaveLength(4);
  });

  it("supports Casanova, Fisherman, Golden Scales, and Davy Jones' Locker", () => {
    const init = createTestMatch("off");

    // Casanova auto-banks Mermaid; Fisherman auto-banks Kraken
    const autoState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1 ? { ...s, trait: "casanova" } : { ...s, trait: "fisherman" }
      ),
      drawPile: [
        { id: "k3", suit: "Key", value: 3 },
        { id: "m9", suit: "Mermaid", value: 9 },
      ],
    };
    const rCas = deadMansDrawCartridge.reduce({ state: autoState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 2000 });
    expect(rCas.state.playArea).toHaveLength(0);
    expect(rCas.state.seats[0].bank.Mermaid.map((c) => c.value)).toEqual([9]);

    const fishState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 1 ? { ...s, trait: "fisherman" } : s
      ),
      drawPile: [
        { id: "k3", suit: "Key", value: 3 },
        { id: "kr6", suit: "Kraken", value: 6 },
      ],
    };
    const rFish = deadMansDrawCartridge.reduce({ state: fishState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 3000 });
    expect(rFish.state.playArea).toHaveLength(0);
    expect(rFish.state.forcedDrawsRemaining).toBe(0);
    expect(rFish.state.seats[0].bank.Kraken.map((c) => c.value)).toEqual([6]);

    // Golden Scales adds +5 only when Mermaid stack exists
    const bankWithMermaid = {
      ...init.state.seats[0].bank,
      Mermaid: [{ id: "m7", suit: "Mermaid" as const, value: 7 }],
    };
    expect(computeBankScore(init.state.seats[0].bank, "golden_scales")).toBe(0);
    expect(computeBankScore(bankWithMermaid, "golden_scales")).toBe(12);

    // Davy Jones' Locker banks opponent's busted cards
    const djState: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      seats: init.state.seats.map((s) =>
        s.seatNo === 2 ? { ...s, trait: "davy_jones_locker" } : s
      ),
      playArea: [{ id: "ch5", suit: "Chest", value: 5 }],
      drawPile: [
        { id: "k3", suit: "Key", value: 3 },
        { id: "ch4", suit: "Chest", value: 4 },
      ],
      discardPile: [],
    };
    const rDj = deadMansDrawCartridge.reduce({ state: djState, command: { type: "DRAW" }, actorSeatNo: 1, nowMs: 4000 });
    expect(rDj.state.discardPile).toHaveLength(0);
    expect(rDj.state.seats[1].bank.Chest.map((c) => c.value)).toEqual([4, 5]);
  });

  it("saves first Oracle card on Oracle -> Anchor -> Oracle bust and preserves recentAnims across bot turn", () => {
    const init = createTestMatch("off");
    const rigged: DmdMatchState = {
      ...init.state,
      activeSeatNo: 1,
      drawPile: [
        { id: "key-4", suit: "Key", value: 4 },
        { id: "mermaid-6", suit: "Mermaid", value: 6 },
        { id: "chest-5", suit: "Chest", value: 5 },
        { id: "oracle-6", suit: "Oracle", value: 6 },
        { id: "anchor-3", suit: "Anchor", value: 3 },
        { id: "oracle-4", suit: "Oracle", value: 4 },
      ],
      discardPile: [],
    };

    const r1 = deadMansDrawCartridge.reduce({
      state: rigged,
      command: { type: "DRAW" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    const r2 = deadMansDrawCartridge.reduce({
      state: r1.state,
      command: { type: "DRAW" },
      actorSeatNo: 1,
      nowMs: 3000,
    });
    const r3 = deadMansDrawCartridge.reduce({
      state: r2.state,
      command: { type: "DRAW" },
      actorSeatNo: 1,
      nowMs: 4000,
    });

    // Oracle 4 must be safely banked into Seat 1 while Anchor 3 & Oracle 6 go to discard
    expect(r3.state.seats[0].bank.Oracle.map((c) => c.value)).toEqual([4]);
    expect(r3.state.seats[0].bank.Anchor).toHaveLength(0);
    expect(r3.state.playArea).toHaveLength(0);
    expect(r3.state.discardPile.map((c) => c.id).sort()).toEqual([
      "anchor-3",
      "oracle-6",
    ]);

    // Simulate immediate Bot turn right after Bust (same flow as coordinator.ts)
    const afterBot = deadMansDrawCartridge.autoActBots!({
      current: r3,
      botSeatNos: [2],
      nowMs: 4000,
    });
    const view = deadMansDrawCartridge.projectView({
      state: afterBot.state,
      viewerSeatNo: 1,
    });
    const bustAnim = view.recentAnims.find((a) => a.kind === "BUST");
    expect(bustAnim?.actorSeatNo).toBe(1);
    expect(bustAnim?.savedCards?.map((c) => c.id)).toEqual(["oracle-4"]);
    expect(
      view.recentLogVi.some((msg) => msg.includes("Mỏ Neo cứu Tiên Tri 4"))
    ).toBe(true);
  });

  it("plays a complete 4-bot match with draft Trait stones enabled to Finished", () => {
    expect(DMD_TRAIT_IDS).toHaveLength(17);
    const fourSeats = [
      ...SEATS,
      { seatNo: 3, actorId: "a3", displayName: "Bot C" },
      { seatNo: 4, actorId: "a4", displayName: "Bot D" },
    ];
    let cur = deadMansDrawCartridge.createInitialState({
      config: { timers: { turnSeconds: 45 }, traitsMode: "draft" },
      seats: fourSeats,
      nowMs: 1000,
      rng: () => 0.37,
    });

    expect(cur.state.step).toBe("TraitSelectStep");
    let safety = 0;
    while (!deadMansDrawCartridge.isMatchOver(cur.state) && safety < 250) {
      safety += 1;
      cur = deadMansDrawCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2, 3, 4],
        nowMs: 1000 + safety * 1000,
      });
    }

    expect(deadMansDrawCartridge.isMatchOver(cur.state)).toBe(true);
    expect(cur.state.seats.every((s) => s.trait !== null)).toBe(true);
    expect(cur.state.drawPile).toHaveLength(0);
    expect(cur.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
    const totalScore = cur.state.seats.reduce(
      (sum, s) => sum + computeBankScore(s.bank, s.trait),
      0
    );
    expect(totalScore).toBeGreaterThan(0);
  });
});
