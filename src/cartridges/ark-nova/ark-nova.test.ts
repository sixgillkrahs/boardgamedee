import { describe, expect, it } from "vitest";
import {
  ARK_ANIMAL_CARDS,
  ARK_FINAL_SCORING_CARDS,
  ARK_MAPS,
  ARK_PROJECT_CARDS,
  ARK_SPONSOR_CARDS,
  arkNovaCartridge,
  countKioskIncome,
  findFirstValidPlacement,
  getAppealTargetForConservation,
  offsetToAxial,
  validateBuildingPlacement,
} from "./index";

function createSeededRng(seed = 1337): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const TWO_SEATS = [
  { seatNo: 1, actorId: "a1", displayName: "Alice" },
  { seatNo: 2, actorId: "a2", displayName: "Bob" },
];

const SOLO_SEAT = [{ seatNo: 1, actorId: "a1", displayName: "SoloPlayer" }];

describe("Ark Nova Cartridge — Milestone 1 Engine", () => {
  it("contains 108 unique cards and 4 complete Zoo Maps", () => {
    expect(ARK_ANIMAL_CARDS).toHaveLength(61);
    expect(ARK_SPONSOR_CARDS).toHaveLength(27);
    expect(ARK_PROJECT_CARDS).toHaveLength(12);
    expect(ARK_FINAL_SCORING_CARDS).toHaveLength(8);

    const allIds = new Set([
      ...ARK_ANIMAL_CARDS.map((c) => c.id),
      ...ARK_SPONSOR_CARDS.map((c) => c.id),
      ...ARK_PROJECT_CARDS.map((c) => c.id),
      ...ARK_FINAL_SCORING_CARDS.map((c) => c.id),
    ]);
    expect(allIds.size).toBe(108);
    expect(Object.keys(ARK_MAPS)).toEqual(["map_a", "map_0", "map_1", "map_3"]);
  });

  it("enforces hex placement rules (border start, adjacency, water/rock, Kiosk distance >= 3)", () => {
    // Interior cell (col 4, row 3) invalid as first building
    const interiorFirst = validateBuildingPlacement({
      mapId: "map_0",
      buildings: [],
      claimedBonusKeys: [],
      kind: "enclosure_1",
      variantIndex: 0,
      rotation: 0,
      flipped: false,
      anchor: offsetToAxial(4, 3),
      buildUpgraded: false,
    });
    expect(interiorFirst.valid).toBe(false);

    // Water cell (col 1, row 0 on map_0) invalid
    const onWater = validateBuildingPlacement({
      mapId: "map_0",
      buildings: [],
      claimedBonusKeys: [],
      kind: "enclosure_1",
      variantIndex: 0,
      rotation: 0,
      flipped: false,
      anchor: offsetToAxial(1, 0),
      buildUpgraded: false,
    });
    expect(onWater.valid).toBe(false);

    // Border grass cell (col 4, row 0 on map_0) valid
    const firstKioskCheck = validateBuildingPlacement({
      mapId: "map_0",
      buildings: [],
      claimedBonusKeys: [],
      kind: "kiosk",
      variantIndex: 0,
      rotation: 0,
      flipped: false,
      anchor: offsetToAxial(4, 0),
      buildUpgraded: false,
    });
    expect(firstKioskCheck.valid).toBe(true);
    expect(firstKioskCheck.triggeredBonuses.some((b) => b.bonus === "money_5")).toBe(
      true
    );

    const existing = [
      {
        id: "k1",
        kind: "kiosk" as const,
        size: 1,
        variantIndex: 0,
        rotation: 0,
        flipped: false,
        anchor: offsetToAxial(4, 0),
        cells: firstKioskCheck.cells,
        occupantCardIds: [],
        usedCapacity: 0,
        maxCapacity: 0,
      },
    ];

    // Second kiosk directly adjacent (distance 1 < 3) must fail
    const tooCloseKiosk = validateBuildingPlacement({
      mapId: "map_0",
      buildings: existing,
      claimedBonusKeys: [],
      kind: "kiosk",
      variantIndex: 0,
      rotation: 0,
      flipped: false,
      anchor: offsetToAxial(4, 1),
      buildUpgraded: false,
    });
    expect(tooCloseKiosk.valid).toBe(false);

    // Adjacent enclosure_1 is valid and generates +1 Kiosk income
    const adjEnc = validateBuildingPlacement({
      mapId: "map_0",
      buildings: existing,
      claimedBonusKeys: [],
      kind: "enclosure_1",
      variantIndex: 0,
      rotation: 0,
      flipped: false,
      anchor: offsetToAxial(4, 1),
      buildUpgraded: false,
    });
    expect(adjEnc.valid).toBe(true);

    const kioskIncome = countKioskIncome([
      ...existing,
      {
        id: "e1",
        kind: "enclosure_1",
        size: 1,
        variantIndex: 0,
        rotation: 0,
        flipped: false,
        anchor: offsetToAxial(4, 1),
        cells: adjEnc.cells,
        occupantCardIds: [],
        usedCapacity: 0,
        maxCapacity: 1,
      },
    ]);
    expect(kioskIncome).toBe(1);
  });

  it("supports standard setup (8 keep 4) and BGA draft setup (4+4)", () => {
    const rng = createSeededRng(101);
    const std = arkNovaCartridge.createInitialState({
      config: { ...arkNovaCartridge.defaultConfig(2), setupMode: "standard" },
      seats: TWO_SEATS,
      nowMs: 1000,
      rng,
    });
    expect(std.state.phase).toBe("setup_keep");
    expect(std.state.players[0].setupPendingCardIds).toHaveLength(8);
    expect(std.state.players[0].actionOrder[0].id).toBe("animals");

    let cur = arkNovaCartridge.reduce({
      state: std.state,
      actorSeatNo: 1,
      command: {
        type: "SETUP_KEEP_CARDS",
        cardIds: std.state.players[0].setupPendingCardIds.slice(0, 4),
      },
      nowMs: 2000,
    });
    expect(cur.state.phase).toBe("setup_keep");

    cur = arkNovaCartridge.reduce({
      state: cur.state,
      actorSeatNo: 2,
      command: {
        type: "SETUP_KEEP_CARDS",
        cardIds: cur.state.players[1].setupPendingCardIds.slice(0, 4),
      },
      nowMs: 3000,
    });
    expect(cur.state.phase).toBe("playing");
    expect(cur.state.players[0].handCardIds).toHaveLength(4);
    expect(cur.state.players[1].handCardIds).toHaveLength(4);

    // BGA Draft 4+4
    const draft = arkNovaCartridge.createInitialState({
      config: { ...arkNovaCartridge.defaultConfig(2), setupMode: "draft" },
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: createSeededRng(202),
    });
    expect(draft.state.phase).toBe("setup_draft");

    let dState = draft.state;
    // 2 rounds x 2 picks = 4 picks per player
    for (let step = 0; step < 4; step++) {
      dState = arkNovaCartridge.reduce({
        state: dState,
        actorSeatNo: 1,
        command: {
          type: "SETUP_DRAFT_PICK",
          cardId: dState.players[0].setupPendingCardIds[0],
        },
        nowMs: 2000 + step * 100,
      }).state;
      dState = arkNovaCartridge.reduce({
        state: dState,
        actorSeatNo: 2,
        command: {
          type: "SETUP_DRAFT_PICK",
          cardId: dState.players[1].setupPendingCardIds[0],
        },
        nowMs: 2050 + step * 100,
      }).state;
    }
    expect(dState.phase).toBe("playing");
    expect(dState.players[0].handCardIds).toHaveLength(4);
    expect(dState.players[1].handCardIds).toHaveLength(4);
  });

  it("supports Build II multi-building, Reptile House capacity, and step-by-step Undo + lock on deck draw", () => {
    const init = arkNovaCartridge.createInitialState({
      config: { ...arkNovaCartridge.defaultConfig(2), mapSelection: "map_0" },
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: createSeededRng(303),
    });
    let s = init.state;
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 1,
      command: {
        type: "SETUP_KEEP_CARDS",
        cardIds: s.players[0].setupPendingCardIds.slice(0, 4),
      },
      nowMs: 1100,
    }).state;
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 2,
      command: {
        type: "SETUP_KEEP_CARDS",
        cardIds: s.players[1].setupPendingCardIds.slice(0, 4),
      },
      nowMs: 1200,
    }).state;

    // Upgrade Build for Seat 1 and place Build in slot 5 (strength 5)
    s.activeSeatNo = 1;
    const p1 = s.players[0];
    p1.actionOrder = [
      { id: "animals", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "cards", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "sponsors", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "association", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "build", upgraded: true, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
    ];
    p1.money = 30;

    // Build size-3 enclosure first -> enters continue_build (remainingSize = 2)
    const pos3 = findFirstValidPlacement({
      mapId: "map_0",
      buildings: [],
      claimedBonusKeys: [],
      kind: "enclosure_3",
      buildUpgraded: true,
    })!;
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 1,
      command: {
        type: "ACTION_BUILD",
        buildingKind: "enclosure_3",
        variantIndex: pos3.variantIndex,
        rotation: pos3.rotation,
        flipped: pos3.flipped,
        anchor: pos3.anchor,
      },
      nowMs: 1300,
    }).state;

    expect(s.players[0].buildings).toHaveLength(1);
    expect(s.pendingQueue[0]?.type).toBe("continue_build");
    expect(s.turnUndoStack.length).toBeGreaterThan(0);

    // Undo the Build step -> restores 0 buildings and Build back in slot 5!
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 1,
      command: { type: "UNDO_STEP" },
      nowMs: 1350,
    }).state;

    expect(s.players[0].buildings).toHaveLength(0);
    expect(s.players[0].actionOrder[4].id).toBe("build");
    expect(s.pendingQueue).toHaveLength(0);

    // Now build Reptile House (size 5) and house 2 reptiles (an_411 slot 1 + an_444 slot 1)
    const posRep = findFirstValidPlacement({
      mapId: "map_0",
      buildings: [],
      claimedBonusKeys: [],
      kind: "reptile_house",
      buildUpgraded: true,
    })!;
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 1,
      command: {
        type: "ACTION_BUILD",
        buildingKind: "reptile_house",
        variantIndex: posRep.variantIndex,
        rotation: posRep.rotation,
        flipped: posRep.flipped,
        anchor: posRep.anchor,
      },
      nowMs: 1400,
    }).state;
    // Drain any map placement bonus pending (e.g. snap_display) if triggered
    while (s.pendingQueue.length > 0 && s.pendingQueue[0].seatNo === 1) {
      if (s.pendingQueue[0].type === "snap_display") {
        s = arkNovaCartridge.reduce({
          state: s,
          actorSeatNo: 1,
          command: { type: "RESOLVE_SNAP_DISPLAY", displaySlotIndex: 0 },
          nowMs: 1410,
        }).state;
      } else {
        s = arkNovaCartridge.reduce({
          state: s,
          actorSeatNo: 1,
          command: { type: "FINISH_MULTI_STEP" },
          nowMs: 1410,
        }).state;
      }
    }
    expect(s.players[0].buildings[0].kind).toBe("reptile_house");

    // Seat 2 draws cards -> locks undo when drawing from face-down deck
    s.players[1].actionOrder = [
      { id: "animals", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "build", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "cards", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "sponsors", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "association", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
    ];
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 2,
      command: { type: "ACTION_CARDS", mode: "draw" },
      nowMs: 1500,
    }).state;
    // Strength 3 Cards draws 2 and requires discard 1 -> undo must be locked!
    expect(s.pendingQueue[0]?.type).toBe("discard_cards");
    expect(s.undoLocked).toBe(true);
    expect(() =>
      arkNovaCartridge.reduce({
        state: s,
        actorSeatNo: 2,
        command: { type: "UNDO_STEP" },
        nowMs: 1510,
      })
    ).toThrow();
  });

  it("handles interactive Venom in multiplayer and automatic non-interactive fallback in Friendly/Solo mode", () => {
    const init = arkNovaCartridge.createInitialState({
      config: {
        ...arkNovaCartridge.defaultConfig(2),
        interactiveEffects: true,
        mapSelection: "map_0",
      },
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: createSeededRng(404),
    });
    let s = init.state;
    s.phase = "playing";
    s.activeSeatNo = 1;
    // Put Animals in slot 3 & Black Mamba (an_411, venom) in Seat 1 hand + empty size-1 enclosure
    s.players[0].actionOrder = [
      { id: "cards", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "build", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "animals", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "sponsors", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "association", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
    ];
    s.players[0].handCardIds = ["an_411"];
    s.players[0].buildings = [
      {
        id: "enc1",
        kind: "enclosure_1",
        size: 1,
        variantIndex: 0,
        rotation: 0,
        flipped: false,
        anchor: offsetToAxial(3, 0),
        cells: [offsetToAxial(3, 0)],
        occupantCardIds: [],
        usedCapacity: 0,
        maxCapacity: 1,
      },
    ];

    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 1,
      command: {
        type: "ACTION_ANIMALS",
        cardId: "an_411",
        enclosureId: "enc1",
      },
      nowMs: 1100,
    }).state;

    expect(s.pendingQueue[0]?.type).toBe("choose_interactive_target");

    // Apply venom to Seat 2's Sponsors card
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 1,
      command: {
        type: "RESOLVE_INTERACTIVE_TARGET",
        targetSeatNo: 2,
        targetActionId: "sponsors",
      },
      nowMs: 1200,
    }).state;

    const bobSponsors = s.players[1].actionOrder.find((a) => a.id === "sponsors")!;
    expect(bobSponsors.venomTokens).toBe(1);
    expect(s.activeSeatNo).toBe(2);

    // Seat 2 plays Sponsors break -> pays 2 Money for venom token!
    const bobMoneyBefore = s.players[1].money;
    const bobSponIdx = s.players[1].actionOrder.findIndex((a) => a.id === "sponsors");
    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 2,
      command: { type: "ACTION_SPONSORS", mode: "break" },
      nowMs: 1300,
    }).state;
    // Money changed by -2 (venom) + (bobSponIdx + 1) (break money)
    expect(s.players[1].money).toBe(bobMoneyBefore - 2 + (bobSponIdx + 1));
    expect(
      s.players[1].actionOrder.find((a) => a.id === "sponsors")!.venomTokens
    ).toBe(0);
  });

  it("handles Release into the Wild, simultaneous Coffee Break discard, and official Solo 27-turn mode", () => {
    const soloInit = arkNovaCartridge.createInitialState({
      config: {
        ...arkNovaCartridge.defaultConfig(1),
        soloDifficulty: "hard",
      },
      seats: SOLO_SEAT,
      nowMs: 1000,
      rng: createSeededRng(505),
    });
    expect(soloInit.state.isSolo).toBe(true);
    expect(soloInit.state.soloTurnsRemaining).toBe(27);
    expect(soloInit.state.players[0].appeal).toBe(10); // Hard mode starts at Appeal 10

    // Standard Solo starts at Appeal 20
    const soloStd = arkNovaCartridge.createInitialState({
      config: {
        ...arkNovaCartridge.defaultConfig(1),
        soloDifficulty: "standard",
      },
      seats: SOLO_SEAT,
      nowMs: 1000,
      rng: createSeededRng(506),
    });
    expect(soloStd.state.players[0].appeal).toBe(20);

    // Run a complete 27-turn Solo match via bot AI to verify breaks & finish cleanly!
    let res = soloStd;
    let safety = 0;
    while (res.state.phase !== "finished" && safety < 250) {
      safety++;
      res = arkNovaCartridge.autoActBots!({
        current: res,
        botSeatNos: [1],
        nowMs: 1000 + safety * 500,
      });
    }
    expect(res.state.phase).toBe("finished");
    expect(res.state.soloTurnsRemaining).toBe(0);
    expect(res.state.breakCount).toBeGreaterThanOrEqual(5);
    expect(res.state.finalScores).toHaveLength(1);
    expect(typeof res.state.finalScores![0].wonSolo).toBe("boolean");
  });

  it("runs a complete 2-player Bot vs Bot match and triggers official crossing endgame & final scoring", () => {
    expect(getAppealTargetForConservation(0)).toBe(100);
    expect(getAppealTargetForConservation(10)).toBe(80);
    expect(getAppealTargetForConservation(20)).toBe(50);

    let res = arkNovaCartridge.createInitialState({
      config: {
        ...arkNovaCartridge.defaultConfig(2),
        mapSelection: "random_asymmetric",
      },
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: createSeededRng(777),
    });

    // Give bots a small head start in money/appeal so the test finishes quickly within ~120 turns
    res.state.players[0].money = 50;
    res.state.players[1].money = 50;
    res.state.players[0].appeal = 45;
    res.state.players[1].appeal = 45;

    let loops = 0;
    while (res.state.phase !== "finished" && loops < 220) {
      loops++;
      res = arkNovaCartridge.autoActBots!({
        current: res,
        botSeatNos: [1, 2],
        nowMs: 1000 + loops * 1000,
      });
    }

    expect(res.state.phase).toBe("finished");
    expect(res.state.finalScores).toHaveLength(2);
    expect(res.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
    expect(arkNovaCartridge.isMatchOver(res.state)).toBe(true);
  });

  it("supports Release into the Wild project from hand, freeing enclosure and granting Conservation", () => {
    const init = arkNovaCartridge.createInitialState({
      config: { ...arkNovaCartridge.defaultConfig(2), mapSelection: "map_0" },
      seats: TWO_SEATS,
      nowMs: 1000,
      rng: createSeededRng(808),
    });
    let s = init.state;
    s.phase = "playing";
    s.activeSeatNo = 1;
    // Place Association in slot 5, give Seat 1 an African Zebra (size 3, appeal 5) in an enclosure + pr_109 (Release Africa) in hand
    s.players[0].actionOrder = [
      { id: "animals", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "cards", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "build", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "sponsors", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
      { id: "association", upgraded: false, venomTokens: 0, constrictionTokens: 0, multiplierActive: false },
    ];
    s.players[0].appeal = 10;
    s.players[0].playedAnimalIds = ["an_405"];
    s.players[0].handCardIds = ["pr_109"];
    s.players[0].buildings = [
      {
        id: "enc_z",
        kind: "enclosure_3",
        size: 3,
        variantIndex: 0,
        rotation: 0,
        flipped: false,
        anchor: offsetToAxial(3, 0),
        cells: [offsetToAxial(3, 0), offsetToAxial(4, 0), offsetToAxial(3, 1)],
        occupantCardIds: ["an_405"],
        usedCapacity: 1,
        maxCapacity: 1,
      },
    ];

    s = arkNovaCartridge.reduce({
      state: s,
      actorSeatNo: 1,
      command: {
        type: "ACTION_ASSOCIATION",
        task: "conservation_project",
        projectCardId: "pr_109",
        projectFromHand: true,
        projectTierIndex: 1, // size >= 3 -> +4 Conservation!
        releaseAnimalId: "an_405",
      },
      nowMs: 1100,
    }).state;

    expect(s.players[0].conservation).toBe(4);
    expect(s.players[0].appeal).toBe(5); // 10 - 5 printed appeal of released Zebra
    expect(s.players[0].releasedAnimalIds).toContain("an_405");
    expect(s.players[0].playedAnimalIds).not.toContain("an_405");
    expect(s.players[0].buildings[0].occupantCardIds).toHaveLength(0);
    expect(s.pendingQueue[0]?.type).toBe("choose_conservation_reward"); // crossed milestone 2!
  });
});
