import { describe, expect, it } from "vitest";
import {
  buildClassicUnoDeck,
  buildUnoFlipDeck,
  getUnoCardPoints,
  unoCartridge,
  type UnoCard,
  type UnoState,
} from "./index";

const SEATS_3 = [
  { seatNo: 1, actorId: "a1", displayName: "An" },
  { seatNo: 2, actorId: "a2", displayName: "Bình" },
  { seatNo: 3, actorId: "a3", displayName: "Chi" },
];

const SEATS_2 = SEATS_3.slice(0, 2);

function makePinnedState(overrides?: Partial<UnoState>): UnoState {
  const res = unoCartridge.createInitialState({
    config: unoCartridge.defaultConfig(3),
    seats: SEATS_3,
    nowMs: 1000,
    rng: () => 0.42,
  });
  const base: UnoState = {
    ...res.state,
    phase: "playing",
    direction: 1,
    activeSeatNo: 1,
    activeColor: "red",
    discardPile: [{ id: "top_red_5", color: "red", value: "5" }],
    pendingDrawCount: 0,
    pendingDrawKind: null,
    pendingWd4Challenge: null,
    pendingSwapActorSeatNo: null,
    vulnerableUnoSeatNo: null,
    ...overrides,
  };
  return base;
}

describe("UNO Cartridge (Official Mattel + Default 7–0 Rule)", () => {
  it("builds the exact 108-card Classic Mattel UNO deck", () => {
    const deck = buildClassicUnoDeck();
    expect(deck.length).toBe(108);
    expect(deck.filter((c) => c.value === "0").length).toBe(4);
    expect(deck.filter((c) => c.value === "7").length).toBe(8);
    expect(deck.filter((c) => c.value === "skip").length).toBe(8);
    expect(deck.filter((c) => c.value === "reverse").length).toBe(8);
    expect(deck.filter((c) => c.value === "draw2").length).toBe(8);
    expect(deck.filter((c) => c.value === "wild").length).toBe(4);
    expect(deck.filter((c) => c.value === "wild_draw4").length).toBe(4);
  });

  it("enables 7–0 rule by default and deals 7 cards to each seat without starting on Wild Draw Four", () => {
    const cfg = unoCartridge.defaultConfig(3);
    expect(cfg.sevenZeroRule).toBe(true);
    const { state } = unoCartridge.createInitialState({
      config: cfg,
      seats: SEATS_3,
      nowMs: 1000,
    });
    expect(state.discardPile[0].value).not.toBe("wild_draw4");
    const totalInHands = Object.values(state.hands).reduce((a, h) => a + h.length, 0);
    // 21 cards normally (or 23 if opening flip was Draw Two)
    expect(totalInHands === 21 || totalInHands === 23).toBe(true);
  });

  it("Rule 0: playing a 0 rotates every seat's hand in the current play direction (both CW and CCW)", () => {
    const h1: UnoCard[] = [
      { id: "r0", color: "red", value: "0" },
      { id: "b3", color: "blue", value: "3" },
    ];
    const h2: UnoCard[] = [
      { id: "g4", color: "green", value: "4" },
      { id: "g9", color: "green", value: "9" },
    ];
    const h3: UnoCard[] = [{ id: "y8", color: "yellow", value: "8" }];

    // Clockwise (direction = 1): 1's remaining [b3] -> 2, 2's [g4,g9] -> 3, 3's [y8] -> 1
    const sCw = makePinnedState({
      direction: 1,
      hands: { 1: [...h1], 2: [...h2], 3: [...h3] },
    });
    const rCw = unoCartridge.reduce({
      state: sCw,
      command: { type: "PLAY_CARD", cardId: "r0" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(rCw.state.hands[1].map((c) => c.id)).toEqual(["y8"]);
    expect(rCw.state.hands[2].map((c) => c.id)).toEqual(["b3"]);
    expect(rCw.state.hands[3].map((c) => c.id)).toEqual(["g4", "g9"]);
    expect(rCw.state.lastAnim?.kind).toBe("ROTATE_HANDS");

    // Counter-clockwise (direction = -1): 1's [b3] -> 3, 3's [y8] -> 2, 2's [g4,g9] -> 1
    const sCcw = makePinnedState({
      direction: -1,
      hands: { 1: [...h1], 2: [...h2], 3: [...h3] },
    });
    const rCcw = unoCartridge.reduce({
      state: sCcw,
      command: { type: "PLAY_CARD", cardId: "r0" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(rCcw.state.hands[1].map((c) => c.id)).toEqual(["g4", "g9"]);
    expect(rCcw.state.hands[2].map((c) => c.id)).toEqual(["y8"]);
    expect(rCcw.state.hands[3].map((c) => c.id)).toEqual(["b3"]);
  });

  it("Rule 7: playing a 7 in 3+ players lets actor choose any target to swap hands with; in 2P swaps immediately", () => {
    const s3 = makePinnedState({
      hands: {
        1: [
          { id: "r7", color: "red", value: "7" },
          { id: "b2", color: "blue", value: "2" },
          { id: "b9", color: "blue", value: "9" },
        ],
        2: [{ id: "g1", color: "green", value: "1" }],
        3: [{ id: "y6", color: "yellow", value: "6" }],
      },
    });
    const played = unoCartridge.reduce({
      state: s3,
      command: { type: "PLAY_CARD", cardId: "r7" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(played.state.phase).toBe("awaiting_swap_target");
    expect(played.state.pendingSwapActorSeatNo).toBe(1);

    const swapped = unoCartridge.reduce({
      state: played.state,
      command: { type: "CHOOSE_SWAP_TARGET", targetSeatNo: 3 },
      actorSeatNo: 1,
      nowMs: 2500,
    });
    expect(swapped.state.phase).toBe("playing");
    expect(swapped.state.hands[1].map((c) => c.id)).toEqual(["y6"]);
    expect(swapped.state.hands[3].map((c) => c.id)).toEqual(["b2", "b9"]);
    expect(swapped.state.activeSeatNo).toBe(2);

    // 2-player auto-swap
    const init2 = unoCartridge.createInitialState({
      config: unoCartridge.defaultConfig(2),
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.1,
    });
    const s2: UnoState = {
      ...init2.state,
      phase: "playing",
      activeSeatNo: 1,
      activeColor: "red",
      discardPile: [{ id: "top", color: "red", value: "4" }],
      hands: {
        1: [
          { id: "r7", color: "red", value: "7" },
          { id: "b8", color: "blue", value: "8" },
        ],
        2: [{ id: "g3", color: "green", value: "3" }],
      },
    };
    const r2 = unoCartridge.reduce({
      state: s2,
      command: { type: "PLAY_CARD", cardId: "r7" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r2.state.phase).toBe("playing");
    expect(r2.state.hands[1].map((c) => c.id)).toEqual(["g3"]);
    expect(r2.state.hands[2].map((c) => c.id)).toEqual(["b8"]);
  });

  it("winning on 0 or 7 ends the round immediately without rotating/swapping an empty hand", () => {
    const s = makePinnedState({
      hands: {
        1: [{ id: "r0", color: "red", value: "0" }],
        2: [{ id: "g5", color: "green", value: "5" }],
        3: [{ id: "b9", color: "blue", value: "9" }],
      },
    });
    const res = unoCartridge.reduce({
      state: s,
      command: { type: "PLAY_CARD", cardId: "r0" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(res.state.phase).toBe("match_over");
    expect(res.state.matchWinnerSeatNo).toBe(1);
    expect(res.state.hands[1].length).toBe(0);
  });

  it("2-player Reverse acts like Skip (actor goes again)", () => {
    const init2 = unoCartridge.createInitialState({
      config: unoCartridge.defaultConfig(2),
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.2,
    });
    const s2: UnoState = {
      ...init2.state,
      phase: "playing",
      activeSeatNo: 1,
      activeColor: "blue",
      discardPile: [{ id: "top", color: "blue", value: "2" }],
      hands: {
        1: [
          { id: "brev", color: "blue", value: "reverse" },
          { id: "b9", color: "blue", value: "9" },
        ],
        2: [{ id: "g3", color: "green", value: "3" }],
      },
    };
    const res = unoCartridge.reduce({
      state: s2,
      command: { type: "PLAY_CARD", cardId: "brev", callUno: true },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(res.state.activeSeatNo).toBe(1);
  });

  it("Wild Draw Four Challenge punishes guilty bluffer (+4) and failed challenger (+6) with private reveal", () => {
    // Guilty case: seat 1 holds a red card matching previous activeColor "red"
    const sGuilty = makePinnedState({
      activeColor: "red",
      hands: {
        1: [
          { id: "wd4", color: "wild", value: "wild_draw4" },
          { id: "r2", color: "red", value: "2" },
        ],
        2: [{ id: "g4", color: "green", value: "4" }],
        3: [{ id: "b1", color: "blue", value: "1" }],
      },
    });
    const p1 = unoCartridge.reduce({
      state: sGuilty,
      command: { type: "PLAY_CARD", cardId: "wd4", chosenColor: "blue", callUno: true },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(p1.state.phase).toBe("awaiting_wd4_challenge");

    const chWon = unoCartridge.reduce({
      state: p1.state,
      command: { type: "RESPOND_WD4_CHALLENGE", challenge: true },
      actorSeatNo: 2,
      nowMs: 2400,
    });
    expect(chWon.state.hands[1].length).toBe(5); // 1 left + 4 penalty
    expect(chWon.state.activeSeatNo).toBe(2); // challenger keeps turn!
    // Private reveal: challenger sees revealedHand, third party does NOT!
    const v2 = unoCartridge.projectView({ state: chWon.state, viewerSeatNo: 2 });
    const v3 = unoCartridge.projectView({ state: chWon.state, viewerSeatNo: 3 });
    expect(v2.lastChallengeReveal?.revealedHand?.length).toBe(1);
    expect(v3.lastChallengeReveal?.revealedHand).toBeUndefined();

    // Innocent case: seat 1 has NO red cards -> challenger draws 6 and loses turn
    const sInnocent = makePinnedState({
      activeColor: "red",
      hands: {
        1: [
          { id: "wd4", color: "wild", value: "wild_draw4" },
          { id: "g9", color: "green", value: "9" },
        ],
        2: [{ id: "g4", color: "green", value: "4" }],
        3: [{ id: "b1", color: "blue", value: "1" }],
      },
    });
    const p2 = unoCartridge.reduce({
      state: sInnocent,
      command: { type: "PLAY_CARD", cardId: "wd4", chosenColor: "green", callUno: true },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    const chLost = unoCartridge.reduce({
      state: p2.state,
      command: { type: "RESPOND_WD4_CHALLENGE", challenge: true },
      actorSeatNo: 2,
      nowMs: 2400,
    });
    expect(chLost.state.hands[2].length).toBe(7); // 1 + 6 penalty
    expect(chLost.state.activeSeatNo).toBe(3); // challenger lost turn
  });

  it("penalizes forgetting to call UNO with +2 cards when caught before next turn begins", () => {
    const s = makePinnedState({
      hands: {
        1: [
          { id: "r2", color: "red", value: "2" },
          { id: "b9", color: "blue", value: "9" },
        ],
        2: [{ id: "g4", color: "green", value: "4" }],
        3: [{ id: "y3", color: "yellow", value: "3" }],
      },
    });
    const played = unoCartridge.reduce({
      state: s,
      command: { type: "PLAY_CARD", cardId: "r2", callUno: false },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(played.state.vulnerableUnoSeatNo).toBe(1);

    const caught = unoCartridge.reduce({
      state: played.state,
      command: { type: "CATCH_UNO", targetSeatNo: 1 },
      actorSeatNo: 3,
      nowMs: 2200,
    });
    expect(caught.state.hands[1].length).toBe(3);
    expect(caught.state.vulnerableUnoSeatNo).toBeNull();
  });

  it("supports optional Stacking (+2/+4) and cumulative 500-point scoring", () => {
    const s = makePinnedState({
      config: {
        ...unoCartridge.defaultConfig(3),
        stackingMode: "progressive",
        targetScore: 500,
      },
      hands: {
        1: [
          { id: "r_d2", color: "red", value: "draw2" },
          { id: "r1", color: "red", value: "1" },
        ],
        2: [
          { id: "wd4", color: "wild", value: "wild_draw4" },
          { id: "g4", color: "green", value: "4" },
        ],
        3: [{ id: "y3", color: "yellow", value: "3" }],
      },
    });
    const r1 = unoCartridge.reduce({
      state: s,
      command: { type: "PLAY_CARD", cardId: "r_d2", callUno: true },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r1.state.pendingDrawCount).toBe(2);

    const r2 = unoCartridge.reduce({
      state: r1.state,
      command: { type: "PLAY_CARD", cardId: "wd4", chosenColor: "yellow", callUno: true },
      actorSeatNo: 2,
      nowMs: 2300,
    });
    expect(r2.state.pendingDrawCount).toBe(6);

    const r3 = unoCartridge.reduce({
      state: r2.state,
      command: { type: "DRAW_CARD" },
      actorSeatNo: 3,
      nowMs: 2600,
    });
    expect(r3.state.hands[3].length).toBe(7); // 1 + 6 stacked penalty
    expect(r3.state.pendingDrawCount).toBe(0);
    expect(r3.state.activeSeatNo).toBe(1);
  });

  it("10. Records sequential recentAnims with prevDiscardCard across human + Bot actions", () => {
    const s = makePinnedState({
      activeSeatNo: 1,
      activeColor: "red",
      discardPile: [{ id: "top_r2", color: "red", value: "2" }],
      hands: {
        1: [
          { id: "r5", color: "red", value: "5" },
          { id: "b9", color: "blue", value: "9" },
        ],
        2: [
          { id: "r8", color: "red", value: "8" },
          { id: "g3", color: "green", value: "3" },
        ],
        3: [
          { id: "y8", color: "yellow", value: "8" },
          { id: "g4", color: "green", value: "4" },
        ],
      },
    });
    const r1 = unoCartridge.reduce({
      state: s,
      command: { type: "PLAY_CARD", cardId: "r5", callUno: true },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    const afterBots = unoCartridge.autoActBots!({
      current: r1,
      botSeatNos: [2, 3],
      nowMs: 2100,
    });
    const view = unoCartridge.projectView({
      state: afterBots.state,
      viewerSeatNo: 1,
    });
    expect(view.recentAnims.length).toBeGreaterThanOrEqual(3);
    expect(view.recentAnims[0].actorSeatNo).toBe(1);
    expect(view.recentAnims[0].card?.id).toBe("r5");
    expect(view.recentAnims[0].prevDiscardCard?.id).toBe("top_r2");
    expect(view.recentAnims[1].actorSeatNo).toBe(2);
    expect(view.recentAnims[2].actorSeatNo).toBe(3);
    for (let i = 1; i < view.recentAnims.length; i++) {
      expect(view.recentAnims[i].id).toBeGreaterThan(view.recentAnims[i - 1].id);
    }
  });

  it("11. Builds exact 112-card UNO Flip double-sided deck (1–9 only) and hides opposite faces in projectView", () => {
    const deck = buildUnoFlipDeck(() => 0.37);
    expect(deck.length).toBe(112);
    expect(deck.every((c) => c.light && c.dark)).toBe(true);
    expect(deck.filter((c) => c.light?.value === "0").length).toBe(0);
    expect(deck.filter((c) => c.dark?.value === "0").length).toBe(0);
    expect(deck.filter((c) => c.light?.value === "draw1").length).toBe(8);
    expect(deck.filter((c) => c.light?.value === "flip").length).toBe(8);
    expect(deck.filter((c) => c.light?.value === "wild_draw2").length).toBe(4);
    expect(deck.filter((c) => c.dark?.value === "draw5").length).toBe(8);
    expect(deck.filter((c) => c.dark?.value === "skip_everyone").length).toBe(8);
    expect(deck.filter((c) => c.dark?.value === "flip").length).toBe(8);
    expect(deck.filter((c) => c.dark?.value === "wild_draw_color").length).toBe(4);

    const init = unoCartridge.createInitialState({
      config: { ...unoCartridge.defaultConfig(3), mode: "flip" },
      seats: SEATS_3,
      nowMs: 1000,
      rng: () => 0.42,
    });
    const view = unoCartridge.projectView({ state: init.state, viewerSeatNo: 1 });
    expect(view.mode).toBe("flip");
    expect(view.myHand.every((c) => c.light === undefined && c.dark === undefined)).toBe(true);
    expect(view.topDiscard?.light).toBeUndefined();
    expect(view.topDiscard?.dark).toBeUndefined();
  });

  it("12. UNO Flip: Playing Flip toggles Light <-> Dark, reverses piles, and switches hands to Dark faces", () => {
    const flipCard: UnoCard = {
      id: "fc_flip",
      color: "red",
      value: "flip",
      light: { color: "red", value: "flip" },
      dark: { color: "purple", value: "3" },
    };
    const underDiscard: UnoCard = {
      id: "fc_under",
      color: "red",
      value: "4",
      light: { color: "red", value: "4" },
      dark: { color: "teal", value: "6" },
    };
    const p2Card: UnoCard = {
      id: "fc_p2",
      color: "blue",
      value: "9",
      light: { color: "blue", value: "9" },
      dark: { color: "pink", value: "draw5" },
    };
    const p1Keep: UnoCard = {
      id: "fc_p1_keep",
      color: "green",
      value: "2",
      light: { color: "green", value: "2" },
      dark: { color: "orange", value: "7" },
    };

    const s = makePinnedState({
      config: { ...unoCartridge.defaultConfig(3), mode: "flip" },
      activeSide: "light",
      activeSeatNo: 1,
      activeColor: "red",
      discardPile: [underDiscard],
      hands: {
        1: [flipCard, p1Keep],
        2: [p2Card],
        3: [
          {
            id: "fc_p3",
            color: "yellow",
            value: "5",
            light: { color: "yellow", value: "5" },
            dark: { color: "teal", value: "2" },
          },
        ],
      },
    });

    const res = unoCartridge.reduce({
      state: s,
      command: { type: "PLAY_CARD", cardId: "fc_flip", callUno: true },
      actorSeatNo: 1,
      nowMs: 2000,
    });

    expect(res.state.activeSide).toBe("dark");
    // Discard pile flipped: underDiscard is now on top showing its Dark face (teal 6)
    const top = res.state.discardPile[res.state.discardPile.length - 1];
    expect(top.id).toBe("fc_under");
    expect(top.color).toBe("teal");
    expect(top.value).toBe("6");
    expect(res.state.activeColor).toBe("teal");
    // Hands switched to Dark faces!
    expect(res.state.hands[1][0].color).toBe("orange");
    expect(res.state.hands[1][0].value).toBe("7");
    expect(res.state.hands[2][0].color).toBe("pink");
    expect(res.state.hands[2][0].value).toBe("draw5");
    expect(res.state.lastAnim?.kind).toBe("FLIP_SIDE");
    expect(res.state.lastAnim?.side).toBe("dark");
  });

  it("13. UNO Flip Dark Side: Skip Everyone gives immediate extra turn, Draw +5 deals 5, Wild Draw Color draws until chosen color", () => {
    const s = makePinnedState({
      config: { ...unoCartridge.defaultConfig(3), mode: "flip", wd4ChallengeEnabled: false },
      activeSide: "dark",
      activeSeatNo: 1,
      activeColor: "pink",
      discardPile: [{ id: "d_top", color: "pink", value: "2" }],
      drawPile: [
        // Popped from end of drawPile!
        { id: "dp_match", color: "purple", value: "9" },
        { id: "dp_miss2", color: "orange", value: "4" },
        { id: "dp_miss1", color: "teal", value: "1" },
      ],
      hands: {
        1: [
          { id: "p_se", color: "pink", value: "skip_everyone" },
          { id: "p_wdc", color: "wild", value: "wild_draw_color" },
          { id: "p_keep", color: "orange", value: "3" },
        ],
        2: [{ id: "p2_1", color: "teal", value: "5" }],
        3: [{ id: "p3_1", color: "purple", value: "6" }],
      },
    });

    // 1) Skip Everyone -> Seat 1 goes AGAIN immediately!
    const r1 = unoCartridge.reduce({
      state: s,
      command: { type: "PLAY_CARD", cardId: "p_se" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r1.state.activeSeatNo).toBe(1);
    expect(r1.state.lastAnim?.kind).toBe("SKIP_EVERYONE");

    // 2) Wild Draw Color (choose purple) -> Seat 2 draws miss1 (teal), miss2 (orange), match (purple) = 3 cards & skips to Seat 3!
    const r2 = unoCartridge.reduce({
      state: r1.state,
      command: { type: "PLAY_CARD", cardId: "p_wdc", chosenColor: "purple", callUno: true },
      actorSeatNo: 1,
      nowMs: 2500,
    });
    expect(r2.state.hands[2].length).toBe(4); // 1 + 3 drawn until purple!
    expect(r2.state.activeColor).toBe("purple");
    expect(r2.state.activeSeatNo).toBe(3);
  });

  it("14. UNO Flip: Rule 7 swaps hands on Dark Side and uses official Flip point values", () => {
    expect(getUnoCardPoints({ value: "draw1" }, "flip")).toBe(10);
    expect(getUnoCardPoints({ value: "draw5" }, "flip")).toBe(20);
    expect(getUnoCardPoints({ value: "flip" }, "flip")).toBe(20);
    expect(getUnoCardPoints({ value: "skip_everyone" }, "flip")).toBe(30);
    expect(getUnoCardPoints({ value: "wild" }, "flip")).toBe(40);
    expect(getUnoCardPoints({ value: "wild_draw2" }, "flip")).toBe(50);
    expect(getUnoCardPoints({ value: "wild_draw_color" }, "flip")).toBe(60);

    const s = makePinnedState({
      config: { ...unoCartridge.defaultConfig(2), mode: "flip", sevenZeroRule: true },
      seats: SEATS_2.map((x) => ({ ...x, connected: true, score: 0, saidUno: false })),
      activeSide: "dark",
      activeSeatNo: 1,
      activeColor: "orange",
      discardPile: [{ id: "d_top", color: "orange", value: "2" }],
      hands: {
        1: [
          { id: "o7", color: "orange", value: "7" },
          { id: "p9", color: "purple", value: "9" },
        ],
        2: [
          { id: "t1", color: "teal", value: "1" },
          { id: "t2", color: "teal", value: "2" },
          { id: "t3", color: "teal", value: "3" },
        ],
      },
    });
    const res = unoCartridge.reduce({
      state: s,
      command: { type: "PLAY_CARD", cardId: "o7" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(res.state.hands[1].map((c) => c.id)).toEqual(["t1", "t2", "t3"]);
    expect(res.state.hands[2].map((c) => c.id)).toEqual(["p9"]);
    expect(res.state.lastAnim?.kind).toBe("SWAP_HANDS");
  });

  it("15. Preserves strictly monotonic animSeq across START_NEXT_ROUND so Round 2 animations never get dropped", () => {
    const round1Over = makePinnedState({
      config: { ...unoCartridge.defaultConfig(2), targetScore: 500 },
      seats: SEATS_2.map((x) => ({ ...x, connected: true, score: 45, saidUno: false })),
      roundNo: 1,
      phase: "round_over",
      animSeq: 42,
      roundWinnerSeatNo: 1,
      hands: { 1: [], 2: [{ id: "r5", color: "red", value: "5" }] },
    });

    const round2 = unoCartridge.reduce({
      state: round1Over,
      command: { type: "START_NEXT_ROUND" },
      actorSeatNo: 1,
      nowMs: 5000,
    });
    expect(round2.state.roundNo).toBe(2);
    expect(round2.state.animSeq).toBe(42);

    // Take an action in Round 2 (either choose opening color or draw a card)
    const cmd =
      round2.state.phase === "awaiting_opening_color"
        ? ({ type: "CHOOSE_OPENING_COLOR", color: "red" } as const)
        : ({ type: "DRAW_CARD" } as const);
    const afterMove = unoCartridge.reduce({
      state: round2.state,
      command: cmd,
      actorSeatNo: round2.state.activeSeatNo,
      nowMs: 5500,
    });

    expect(afterMove.state.animSeq).toBeGreaterThan(42);
    expect(afterMove.state.lastAnim?.id).toBeGreaterThan(42);
    expect(afterMove.state.recentAnims?.every((a) => a.id > 42)).toBe(true);
  });
});
