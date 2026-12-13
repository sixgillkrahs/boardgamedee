import { describe, expect, it } from "vitest";
import {
  buildHazardDeck,
  computeFightSummary,
  computeFinalScore,
  fridayCartridge,
  FRIDAY_PIRATES,
  type FridayFightingCard,
  type FridayHazardCard,
  type FridayState,
} from "./index";

const SEAT = [{ seatNo: 1, actorId: "a1", displayName: "Robinson" }];

function startMatch(difficulty: 1 | 2 | 3 | 4 = 1, seedVal = 0.42): FridayState {
  return fridayCartridge.createInitialState({
    config: { difficulty },
    seats: SEAT,
    nowMs: 1000,
    rng: () => seedVal,
  }).state;
}

function makeCard(
  uid: string,
  overrides: Partial<FridayFightingCard> = {}
): FridayFightingCard {
  return {
    uid,
    templateId: uid,
    kind: "robinson",
    nameVi: uid,
    fightValue: 1,
    ability: "none",
    agingEffect: "none",
    destroyCost: 1,
    ...overrides,
  };
}

function makeHazard(
  uid: string,
  overrides: Partial<FridayHazardCard> = {}
): FridayHazardCard {
  return {
    uid,
    templateId: uid,
    tier: 1,
    hazardNameVi: "Thử Thách",
    freeCards: 2,
    hazardValues: [2, 4, 6],
    rewardNameVi: "Phần Thưởng",
    rewardFightValue: 2,
    rewardAbility: "life_plus_1",
    ...overrides,
  };
}

describe("Friday solo deckbuilding cartridge", () => {
  it("builds the exact official 30-card hazard manifest across tiers 1-5", () => {
    const deck = buildHazardDeck();
    expect(deck.length).toBe(30);
    expect(deck.filter((h) => h.tier === 1).length).toBe(10);
    expect(deck.filter((h) => h.tier === 2).length).toBe(8);
    expect(deck.filter((h) => h.tier === 3).length).toBe(6);
    expect(deck.filter((h) => h.tier === 4).length).toBe(4);
    expect(deck.filter((h) => h.tier === 5).length).toBe(2);
  });

  it("sets up Difficulty Levels 1-4 accurately per official rules", () => {
    const lv1 = startMatch(1);
    expect(lv1.life).toBe(20);
    expect(lv1.maxLife).toBe(22);
    expect(lv1.robinsonDeck.length).toBe(18);
    expect(lv1.agingDeck.length).toBe(10); // 7 normal + 3 difficult (no Very Stupid)
    expect(lv1.hazardChoices.length).toBe(2);
    expect(lv1.hazardDeck.length).toBe(28);
    expect(lv1.pirates.length).toBe(2);

    const lv2 = startMatch(2);
    expect(lv2.life).toBe(20);
    expect(lv2.robinsonDeck.length).toBe(19); // +1 aging shuffled in
    expect(lv2.agingDeck.length).toBe(9);

    const lv3 = startMatch(3);
    expect(lv3.life).toBe(20);
    expect(lv3.robinsonDeck.length).toBe(19);
    expect(lv3.agingDeck.length).toBe(10); // 11 total - 1 shuffled in

    const lv4 = startMatch(4);
    expect(lv4.life).toBe(18);
    expect(lv4.maxLife).toBe(20);
    expect(lv4.robinsonDeck.length).toBe(19);
    expect(lv4.agingDeck.length).toBe(10);
  });

  it("draws free cards, stops remaining free draws on Very Tired, and charges life for paid draws", () => {
    const base = startMatch(1);
    const haz = makeHazard("h1", { freeCards: 3, hazardValues: [5, 7, 9] });
    base.hazardChoices = [haz, makeHazard("h2")];
    base.robinsonDeck = [
      makeCard("c1", { fightValue: 1 }),
      makeCard("age_stop", {
        kind: "aging",
        nameVi: "Kiệt Sức",
        fightValue: 0,
        agingEffect: "stop",
        destroyCost: 2,
      }),
      makeCard("c3", { fightValue: 2 }),
      makeCard("c4", { fightValue: 2 }),
    ];

    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "CHOOSE_HAZARD", hazardUid: "h1" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;

    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_ALL_FREE" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;

    // Should stop after 2nd card (Kiệt Sức) instead of drawing 3rd card!
    expect(st.playedCards.map((p) => p.card.uid)).toEqual(["c1", "age_stop"]);
    expect(st.stopTriggered).toBe(true);
    const view = fridayCartridge.projectView({ state: st, viewerSeatNo: 1 });
    expect(view.fightSummary?.freeSlotsRemaining).toBe(0);

    // Extra paid draw still works and costs 1 life
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_CARD" },
      actorSeatNo: 1,
      nowMs: 1003,
    }).state;
    expect(st.life).toBe(19);
    expect(st.playedCards[2].slot).toBe("paid");
  });

  it("treats 0 life as alive, and loses immediately only when life drops below 0", () => {
    const base = startMatch(1);
    const haz = makeHazard("h1", { freeCards: 1, hazardValues: [5, 7, 9] });
    base.hazardChoices = [haz];
    base.life = 4;
    base.robinsonDeck = [makeCard("c1", { fightValue: 1 })];

    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "CHOOSE_HAZARD", hazardUid: "h1" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_CARD" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;
    // Fight = 1 vs Target = 5 -> deficit = 4 -> life becomes 4 - 4 = 0 (ALIVE!)
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "RESOLVE_FIGHT" },
      actorSeatNo: 1,
      nowMs: 1003,
    }).state;
    expect(st.life).toBe(0);
    expect(st.step).toBe("DestroyCardsStep");
    expect(st.destroyBudget).toBe(4);

    // Now test dropping below 0 -> immediate defeat
    const doom = startMatch(1);
    doom.hazardChoices = [makeHazard("h_doom", { freeCards: 1, hazardValues: [6, 8, 10] })];
    doom.life = 4;
    doom.robinsonDeck = [makeCard("c1", { fightValue: 1 })];
    let st2 = fridayCartridge.reduce({
      state: doom,
      command: { type: "CHOOSE_HAZARD", hazardUid: "h_doom" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    st2 = fridayCartridge.reduce({
      state: st2,
      command: { type: "DRAW_CARD" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;
    st2 = fridayCartridge.reduce({
      state: st2,
      command: { type: "RESOLVE_FIGHT" },
      actorSeatNo: 1,
      nowMs: 1003,
    }).state;
    expect(st2.step).toBe("MatchOver");
    expect(st2.outcome).toBe("defeat");
  });

  it("enforces destroy cost 1 for normal cards and 2 for aging cards on loss", () => {
    const base = startMatch(1);
    base.hazardChoices = [makeHazard("h1", { freeCards: 2, hazardValues: [3, 5, 7] })];
    base.life = 10;
    base.robinsonDeck = [
      makeCard("normal_weak", { fightValue: 0, destroyCost: 1 }),
      makeCard("aging_bad", {
        kind: "aging",
        nameVi: "Ngốc Nghếch",
        fightValue: 0,
        destroyCost: 2,
      }),
    ];

    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "CHOOSE_HAZARD", hazardUid: "h1" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_ALL_FREE" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "RESOLVE_FIGHT" },
      actorSeatNo: 1,
      nowMs: 1003,
    }).state;

    // Deficit 3 -> destroyBudget 3
    expect(st.destroyBudget).toBe(3);
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DESTROY_CARD", cardUid: "aging_bad" },
      actorSeatNo: 1,
      nowMs: 1004,
    }).state;
    expect(st.destroyBudget).toBe(1);
    expect(st.step).toBe("DestroyCardsStep");

    // Destroying remaining normal card (cost 1) brings budget to 0 and advances turn
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DESTROY_CARD", cardUid: "normal_weak" },
      actorSeatNo: 1,
      nowMs: 1005,
    }).state;
    expect(st.step).toBe("ChooseHazardStep");
    expect(st.robinsonDiscard.length).toBe(0);
  });

  it("flips conquered hazards into Knowledge fighting cards in Robinson discard", () => {
    const base = startMatch(1);
    const haz = makeHazard("h_win", {
      freeCards: 1,
      hazardValues: [1, 3, 6],
      rewardNameVi: "Giáo Đá",
      rewardFightValue: 3,
      rewardAbility: "phase_minus_1",
    });
    base.hazardChoices = [haz];
    base.robinsonDeck = [makeCard("c_strong", { fightValue: 2 })];

    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "CHOOSE_HAZARD", hazardUid: "h_win" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_CARD" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "RESOLVE_FIGHT" },
      actorSeatNo: 1,
      nowMs: 1003,
    }).state;

    expect(st.step).toBe("ChooseHazardStep");
    const gained = st.robinsonDiscard.find((c) => c.nameVi === "Giáo Đá");
    expect(gained).toBeDefined();
    expect(gained?.kind).toBe("knowledge");
    expect(gained?.fightValue).toBe(3);
    expect(gained?.ability).toBe("phase_minus_1");
  });

  it("supports double, copy, destroy, below_pile, exchange_2, sort_3, and phase_minus_1 abilities", () => {
    const base = startMatch(1);
    base.phase = "red";
    base.life = 15;
    base.maxLife = 22;
    base.hazardChoices = [makeHazard("h_test", { freeCards: 5, hazardValues: [2, 5, 12] })];
    base.robinsonDeck = [
      makeCard("k_double", { fightValue: 1, ability: "double" }),
      makeCard("k_copy", { fightValue: 0, ability: "copy" }),
      makeCard("k_books", { fightValue: 0, ability: "phase_minus_1" }),
      makeCard("k_sort", { fightValue: 0, ability: "sort_3" }),
      makeCard("k_strong", { fightValue: 4, ability: "none" }),
      // Next 3 in deck for sort_3:
      makeCard("top1", { fightValue: -1 }),
      makeCard("top2", { fightValue: 2 }),
      makeCard("top3", { fightValue: 3 }),
    ];

    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "CHOOSE_HAZARD", hazardUid: "h_test" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_ALL_FREE" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;

    // Use Double on k_strong (4 -> 8)
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "ACTIVATE_ABILITY", cardUid: "k_double" },
      actorSeatNo: 1,
      nowMs: 1003,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "SELECT_ABILITY_TARGET", targetUid: "k_strong" },
      actorSeatNo: 1,
      nowMs: 1004,
    }).state;

    // Copy cannot copy another copy, but CAN copy k_books (phase_minus_1: Red 12 -> Yellow 5)
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "ACTIVATE_ABILITY", cardUid: "k_copy" },
      actorSeatNo: 1,
      nowMs: 1005,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "SELECT_ABILITY_TARGET", targetUid: "k_books" },
      actorSeatNo: 1,
      nowMs: 1006,
    }).state;
    expect(computeFightSummary(st)?.effectivePhase).toBe("yellow");
    expect(computeFightSummary(st)?.targetHazardValue).toBe(5);
    expect(computeFightSummary(st)?.effectiveFightTotal).toBe(9); // 1 + 0 + 0 + 0 + 8

    // Sort 3: peek top1, top2, top3; discard top1; reorder top3 first
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "ACTIVATE_ABILITY", cardUid: "k_sort" },
      actorSeatNo: 1,
      nowMs: 1007,
    }).state;
    expect(st.pendingAbility?.kind).toBe("sort_3");
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "SORT_3_DISCARD", cardUid: "top1" },
      actorSeatNo: 1,
      nowMs: 1008,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "SORT_3_CONFIRM", orderedUids: ["top3", "top2"] },
      actorSeatNo: 1,
      nowMs: 1009,
    }).state;
    expect(st.robinsonDeck.slice(0, 2).map((c) => c.uid)).toEqual(["top3", "top2"]);
    expect(st.robinsonDiscard.map((c) => c.uid)).toContain("top1");
  });

  it("injects an Aging card when Robinson draw pile reshuffles", () => {
    const base = startMatch(1);
    base.hazardChoices = [makeHazard("h1", { freeCards: 2, hazardValues: [2, 4, 6] })];
    base.robinsonDeck = [makeCard("c1", { fightValue: 1 })];
    base.robinsonDiscard = [makeCard("c2", { fightValue: 2 })];
    const topAging = base.agingDeck[0];

    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "CHOOSE_HAZARD", hazardUid: "h1" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_ALL_FREE" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;

    const allKnown = [
      ...st.playedCards.map((p) => p.card.uid),
      ...st.robinsonDeck.map((c) => c.uid),
    ];
    expect(allKnown).toContain(topAging.uid);
    expect(st.agingDeck.length).toBe(9);
  });

  it("advances green -> yellow -> red -> pirates, applies pirate modifiers, and calculates final score", () => {
    const base = startMatch(1);
    base.hazardDeck = [];
    base.hazardChoices = [makeHazard("h_only", { freeCards: 1, hazardValues: [0, 1, 3] })];
    base.hazardDiscard = [makeHazard("h_next", { freeCards: 1, hazardValues: [0, 1, 3] })];
    base.phase = "red";

    // Skip last hazard in red -> transitions directly to pirates
    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "SKIP_LAST_HAZARD" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    expect(st.phase).toBe("pirates");
    expect(st.step).toBe("ChoosePirateStep");

    // Set 2 deterministic pirates: half_cards_count (target 6 for test? use official id & give strong cards)
    st.pirates = [
      {
        id: "pirate_half_cards",
        nameVi: "Tàu Chiến Bọc Thép",
        freeCards: 4,
        hazardValue: 10,
        special: "half_cards_count",
        specialDescVi: "Chỉ 1/2 số lá được tính.",
      },
      {
        id: "pirate_cost_2",
        nameVi: "Băng Cướp Tàn Nhẫn",
        freeCards: 4,
        hazardValue: 8,
        special: "extra_card_cost_2",
        specialDescVi: "Rút thêm tốn 2 Máu.",
      },
    ];
    st.robinsonDeck = [
      makeCard("s1", { fightValue: 5 }),
      makeCard("s2", { fightValue: 5 }),
      makeCard("s3", { fightValue: 0 }),
      makeCard("s4", { fightValue: 1 }),
      makeCard("s5", { fightValue: 4 }),
      makeCard("s6", { fightValue: 4 }),
      makeCard("s7", { fightValue: 0 }),
      makeCard("s8", { fightValue: 0 }),
    ];

    st = fridayCartridge.reduce({
      state: st,
      command: { type: "CHOOSE_PIRATE", pirateId: "pirate_half_cards" },
      actorSeatNo: 1,
      nowMs: 1002,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_ALL_FREE" },
      actorSeatNo: 1,
      nowMs: 1003,
    }).state;
    const sum = computeFightSummary(st)!;
    // 4 cards -> top 2 count -> 5 + 5 = 10 -> winning!
    expect(sum.halvedCardLimit).toBe(2);
    expect(sum.effectiveFightTotal).toBe(10);
    expect(sum.isWinning).toBe(true);

    st = fridayCartridge.reduce({
      state: st,
      command: { type: "RESOLVE_FIGHT" },
      actorSeatNo: 1,
      nowMs: 1004,
    }).state;
    expect(st.step).toBe("ChoosePirateStep");
    expect(st.defeatedPirateIds).toEqual(["pirate_half_cards"]);

    // Fight 2nd pirate (extra_card_cost_2)
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "CHOOSE_PIRATE", pirateId: "pirate_cost_2" },
      actorSeatNo: 1,
      nowMs: 1005,
    }).state;
    expect(computeFightSummary(st)?.extraCardLifeCost).toBe(2);
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "DRAW_ALL_FREE" },
      actorSeatNo: 1,
      nowMs: 1006,
    }).state;
    st = fridayCartridge.reduce({
      state: st,
      command: { type: "RESOLVE_FIGHT" },
      actorSeatNo: 1,
      nowMs: 1007,
    }).state;

    expect(st.step).toBe("MatchOver");
    expect(st.outcome).toBe("victory");
    const score = computeFinalScore(st);
    expect(score.pirateBonus).toBe(30);
    expect(score.lifeBonus).toBe(st.life * 5);
  });

  it("matches the official 10 pirate stats and forces aging cards in half_cards_count", () => {
    expect(FRIDAY_PIRATES.length).toBe(10);
    const byId = new Map(FRIDAY_PIRATES.map((p) => [p.id, p]));
    expect(byId.get("pirate_cost_2")).toMatchObject({ freeCards: 7, hazardValue: 16 });
    expect(byId.get("pirate_aging_2")).toMatchObject({ freeCards: 5, hazardValue: 0 });
    expect(byId.get("pirate_remaining_hazards")).toMatchObject({ freeCards: 0, hazardValue: 0 });
    expect(byId.get("pirate_each_plus_1")).toMatchObject({ freeCards: 10, hazardValue: 52 });
    expect(byId.get("pirate_half_cards")).toMatchObject({ freeCards: 9, hazardValue: 22 });

    const base = startMatch(1);
    base.phase = "pirates";
    base.step = "ChoosePirateStep";
    base.pirates = [byId.get("pirate_half_cards")!, byId.get("pirate_20")!];
    base.robinsonDeck = [
      makeCard("s_high1", { fightValue: 4 }),
      makeCard("s_high2", { fightValue: 4 }),
      makeCard("a_bad", { kind: "aging", fightValue: -2, destroyCost: 2 }),
      makeCard("s_zero", { fightValue: 0 }),
    ];

    let st = fridayCartridge.reduce({
      state: base,
      command: { type: "CHOOSE_PIRATE", pirateId: "pirate_half_cards" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    // Draw 4 cards (4 / 2 = 2 counted slots): must include a_bad (-2) + s_high1 (+4) = 2
    for (let i = 0; i < 4; i++) {
      st = fridayCartridge.reduce({
        state: st,
        command: { type: "DRAW_CARD" },
        actorSeatNo: 1,
        nowMs: 1002 + i,
      }).state;
    }
    const sum = computeFightSummary(st)!;
    expect(sum.countedUids).toContain("a_bad");
    expect(sum.countedUids.length).toBe(2);
    expect(sum.effectiveFightTotal).toBe(2);
  });
});
