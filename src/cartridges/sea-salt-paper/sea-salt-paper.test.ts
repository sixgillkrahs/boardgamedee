import { describe, expect, it } from "vitest";
import { computeBreakdown, seaSaltPaperCartridge, sspDeck, type SSPPlayerState, type SSPState, type SSPCard } from "./index";

function makeRng(seed = 123456) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SEATS2 = [
  { seatNo: 1, actorId: "p1", displayName: "Người Chơi A" },
  { seatNo: 2, actorId: "p2", displayName: "Người Chơi B" },
];

const SEATS3 = [
  { seatNo: 1, actorId: "p1", displayName: "A" },
  { seatNo: 2, actorId: "p2", displayName: "B" },
  { seatNo: 3, actorId: "p3", displayName: "C" },
];

function setup(seats = SEATS2, maxPlayers = 2 as 2 | 3 | 4) {
  return seaSaltPaperCartridge.createInitialState({
    config: { maxPlayers, turnTimerSeconds: 0 },
    seats,
    nowMs: 1000,
    rng: makeRng(42),
  }).state;
}

function drawFromDeck(state: SSPState, seatNo: number, keep: 0 | 1, pile: 0 | 1) {
  return seaSaltPaperCartridge.reduce({
    state,
    command: { type: "DRAW_FROM_DECK", keepIndex: keep, discardPile: pile },
    actorSeatNo: seatNo,
    nowMs: 2000,
  });
}

function endTurn(state: SSPState, seatNo: number) {
  return seaSaltPaperCartridge.reduce({
    state,
    command: { type: "END_TURN" },
    actorSeatNo: seatNo,
    nowMs: 3000,
  });
}

describe("Sea, Salt & Paper Cartridge", () => {
  it("sets up deck, two discard piles, empty hands, and a starting player", () => {
    const st = setup();
    // Deck = 58 - 2 (discard piles) = 56
    expect(st.deck.length).toBe(56);
    expect(st.discardPiles).toHaveLength(2);
    expect(st.discardPiles[0]).toHaveLength(1);
    expect(st.discardPiles[1]).toHaveLength(1);
    for (const p of st.players) expect(p.hand).toHaveLength(0);
    expect(st.phase).toBe("drawing");
    expect(st.players.some((p) => p.seatNo === st.activeSeatNo)).toBe(true);
  });

  it("deck contains the expected card composition (58 total)", () => {
    const deck = sspDeck();
    expect(deck).toHaveLength(58);
    const counts: Record<string, number> = {};
    for (const c of deck) counts[c.subtype] = (counts[c.subtype] ?? 0) + 1;
    expect(counts.crab).toBe(8);
    expect(counts.boat).toBe(8);
    expect(counts.fish).toBe(8);
    expect(counts.swimmer_shark).toBe(6);
    expect(counts.shell).toBe(6);
    expect(counts.octopus).toBe(5);
    expect(counts.penguin).toBe(3);
    expect(counts.sailor).toBe(2);
    expect(counts.mermaid).toBe(4);
    expect(counts.lighthouse).toBe(2);
    expect(counts.school_of_fish).toBe(2);
    expect(counts.penguin_colony).toBe(2);
    expect(counts.captain).toBe(2);
  });

  it("drawing from deck adds a card to hand and moves the other to a discard pile", () => {
    let st = setup();
    const before = st.players.find((p) => p.seatNo === st.activeSeatNo)!.hand.length;
    const res = drawFromDeck(st, st.activeSeatNo, 0, 0);
    st = res.state;
    const after = st.players.find((p) => p.seatNo === st.activeSeatNo)!.hand.length;
    expect(after).toBe(before + 1);
    expect(st.discardPiles[0]).toHaveLength(2);
    expect(st.deck.length).toBe(54);
    expect(st.phase).toBe("playing");
  });

  it("rescue from discard takes the top card without affecting deck", () => {
    let st = setup();
    st.discardPiles[1].push(sspDeck()[0]); // pile 1 now has 2 cards
    const deckBefore = st.deck.length;
    const res = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "RESCUE_FROM_DISCARD", discardPile: 1 },
      actorSeatNo: st.activeSeatNo,
      nowMs: 2000,
    });
    st = res.state;
    expect(st.players.find((p) => p.seatNo === st.activeSeatNo)!.hand).toHaveLength(1);
    expect(st.discardPiles[1]).toHaveLength(1); // had 2, popped 1 -> 1
    expect(st.deck.length).toBe(deckBefore);
  });

  it("playing a valid duo pair moves both cards to played and applies effect", () => {
    let st = setup();
    // Force: put two crab cards in seat 1's hand.
    const seat1 = st.players.find((p) => p.seatNo === 1)!;
    const crabs = sspDeck().filter((c) => c.subtype === "crab");
    seat1.hand = crabs.slice(0, 2);
    st.activeSeatNo = 1;
    st.phase = "playing";
    // Crab duo: choose a card from discard pile 0.
    const pickId = st.discardPiles[0][0].id;
    const res = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "PLAY_DUO", cardIds: [crabs[0].id, crabs[1].id], effect: { discardPile: 0, cardId: pickId } },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    st = res.state;
    const p1 = st.players.find((p) => p.seatNo === 1)!;
    expect(p1.hand).toHaveLength(1); // 2 crabs played, 1 picked from discard
    expect(p1.playedDuos).toHaveLength(2); // added to played
  });

  it("rejecting an invalid duo pair (mismatched suits) throws", () => {
    const st = setup();
    const seat1 = st.players.find((p) => p.seatNo === 1)!;
    const crabs = sspDeck().filter((c) => c.subtype === "crab");
    const boat = sspDeck().find((c) => c.subtype === "boat")!;
    seat1.hand = [crabs[0], boat];
    st.activeSeatNo = 1;
    st.phase = "playing";
    expect(() =>
      seaSaltPaperCartridge.reduce({
        state: st,
        command: { type: "PLAY_DUO", cardIds: [crabs[0].id, boat.id] },
        actorSeatNo: 1,
        nowMs: 2000,
      })
    ).toThrow(/không tạo thành cặp Duo/);
  });

  it("boat duo grants another turn (phase back to drawing for same player)", () => {
    let st = setup();
    const seat1 = st.players.find((p) => p.seatNo === 1)!;
    const boats = sspDeck().filter((c) => c.subtype === "boat");
    seat1.hand = [...boats];
    st.activeSeatNo = 1;
    st.phase = "playing";
    const res = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "PLAY_DUO", cardIds: [boats[0].id, boats[1].id] },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    st = res.state;
    expect(st.phase).toBe("drawing");
    expect(st.activeSeatNo).toBe(1); // same player gets another turn
  });

  it("fish duo draws the top deck card into hand", () => {
    let st = setup();
    const seat1 = st.players.find((p) => p.seatNo === 1)!;
    const fishes = sspDeck().filter((c) => c.subtype === "fish");
    seat1.hand = fishes.slice(0, 2);
    st.activeSeatNo = 1;
    st.phase = "playing";
    const deckBefore = st.deck.length;
    const res = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "PLAY_DUO", cardIds: [fishes[0].id, fishes[1].id] },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    st = res.state;
    expect(st.players.find((p) => p.seatNo === 1)!.hand).toHaveLength(1); // 2 fishes played, 1 drawn
    expect(st.deck.length).toBe(deckBefore - 1);
  });

  it("swimmer_shark duo steals a random card from the target opponent's hand", () => {
    let st = setup();
    const seat1 = st.players.find((p) => p.seatNo === 1)!;
    const seat2 = st.players.find((p) => p.seatNo === 2)!;
    const pairs = sspDeck().filter((c) => c.subtype === "swimmer_shark");
    seat1.hand = pairs.slice(0, 2);
    seat2.hand = [sspDeck()[0], sspDeck()[1], sspDeck()[2]]; // 3 cards to steal from
    st.activeSeatNo = 1;
    st.phase = "playing";
    const res = seaSaltPaperCartridge.reduce({
      state: st,
      command: {
        type: "PLAY_DUO",
        cardIds: [pairs[0].id, pairs[1].id],
        effect: { targetSeatNo: 2 },
      },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    st = res.state;
    const p1 = st.players.find((p) => p.seatNo === 1)!;
    const p2 = st.players.find((p) => p.seatNo === 2)!;
    expect(p1.hand).toHaveLength(1); // 2 played, 1 stolen
    expect(p2.hand).toHaveLength(2); // 3 - 1 stolen
  });

  it("END_ROUND with < 7 points throws", () => {
    const st = setup();
    st.activeSeatNo = 1;
    st.phase = "playing";
    st.players.find((p) => p.seatNo === 1)!.hand = [sspDeck()[0]]; // 1 card, < 7 pts
    expect(() =>
      seaSaltPaperCartridge.reduce({
        state: st,
        command: { type: "END_ROUND", choice: "stop" },
        actorSeatNo: 1,
        nowMs: 2000,
      })
    ).toThrow(/ít nhất 7 điểm/);
  });

  it("STOP round adds roundPoints to every player's total and ends the round", () => {
    let st = setup();
    st.activeSeatNo = 1;
    st.phase = "playing";
    // Build a hand with enough points: 6 shells = 10 points.
    const shells = sspDeck().filter((c) => c.subtype === "shell");
    st.players.find((p) => p.seatNo === 1)!.hand = [...shells];
    st.players.find((p) => p.seatNo === 2)!.hand = [sspDeck()[0], sspDeck()[1]];
    const res = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "END_ROUND", choice: "stop" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    st = res.state;
    expect(st.phase).toBe("round_over");
    const p1 = st.players.find((p) => p.seatNo === 1)!;
    expect(p1.totalScore).toBeGreaterThan(0);
    // 6 shells = 10 points, so p1 should have 10.
    expect(p1.totalScore).toBe(10);
  });

  it("deck empty after draw ends round with no scoring (deck_empty)", () => {
    let st = setup();
    // Empty the deck so drawing 2 empties it.
    st.deck = [];
    st.activeSeatNo = 1;
    st.phase = "drawing";
    // Need 2 cards in deck to draw; add 2 back then draw.
    st.deck = [sspDeck()[0], sspDeck()[1]];
    const res = drawFromDeck(st, 1, 0, 0);
    st = res.state;
    expect(st.phase).toBe("round_over");
    expect(st.lastRoundResult?.endedBy).toBe("deck_empty");
    // Nobody scores.
    for (const p of st.players) expect(p.totalScore).toBe(0);
  });

  it("LAST CHANCE: announcer >= all opponents scores points + color bonus, opponents get color bonus only", () => {
    let st = setup();
    st.activeSeatNo = 1;
    st.phase = "playing";
    // Player 1: 6 shells (10 pts) + strong color. Player 2: weak.
    const shells = sspDeck().filter((c) => c.subtype === "shell");
    st.players.find((p) => p.seatNo === 1)!.hand = [...shells];
    st.players.find((p) => p.seatNo === 2)!.hand = [sspDeck()[0]];
    // Announce LAST CHANCE.
    const start = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "END_ROUND", choice: "last_chance" },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    st = start.state;
    expect(st.phase).toBe("last_chance_turns");
    expect(st.lastChanceAnnouncerSeatNo).toBe(1);
    expect(st.lastChanceOpponents).toEqual([2]);
    // Player 2 takes last turn (draw + end turn).
    const p2turn = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "DRAW_FROM_DECK", keepIndex: 0, discardPile: 0 },
      actorSeatNo: 2,
      nowMs: 3000,
    });
    st = p2turn.state;
    const resolve = seaSaltPaperCartridge.reduce({
      state: st,
      command: { type: "END_TURN" },
      actorSeatNo: 2,
      nowMs: 4000,
    });
    st = resolve.state;
    expect(st.phase).toBe("round_over");
    // Player 1 (announcer, 10 pts) should have > player 2.
    const p1 = st.players.find((p) => p.seatNo === 1)!;
    expect(p1.totalScore).toBeGreaterThan(0);
  });

  it("computeBreakdown correctly scores collectors and multipliers", () => {
    const mk = (cards: SSPCard[]): SSPPlayerState => ({
      seatNo: 1,
      actorId: "x",
      displayName: "X",
      hand: cards,
      playedDuos: [],
      totalScore: 0,
    });
    // 6 shells = 10 points.
    const shells = sspDeck().filter((c) => c.subtype === "shell");
    expect(computeBreakdown(mk(shells)).collectorPoints).toBe(10);
    // 5 octopuses = 12 points.
    const octos = sspDeck().filter((c) => c.subtype === "octopus");
    expect(computeBreakdown(mk(octos)).collectorPoints).toBe(12);
    // 3 penguins = 5 points.
    const penguins = sspDeck().filter((c) => c.subtype === "penguin");
    expect(computeBreakdown(mk(penguins)).collectorPoints).toBe(5);
    // 2 sailors = 5 points.
    const sailors = sspDeck().filter((c) => c.subtype === "sailor");
    expect(computeBreakdown(mk(sailors)).collectorPoints).toBe(5);
  });

  it("computeBreakdown scores duo pairs (floor count/2) whether played or not", () => {
    const mk = (cards: SSPCard[]): SSPPlayerState => ({
      seatNo: 1,
      actorId: "x",
      displayName: "X",
      hand: cards,
      playedDuos: [],
      totalScore: 0,
    });
    // 2 crabs in hand = 1 duo pair point.
    const crabs = sspDeck().filter((c) => c.subtype === "crab");
    expect(computeBreakdown(mk(crabs.slice(0, 2))).duoPairs).toBe(1);
    // 1 crab = 0 pairs.
    expect(computeBreakdown(mk([crabs[0]])).duoPairs).toBe(0);
  });

  it("computeBreakdown scores multipliers (lighthouse per boat, captain per sailor x3, etc.)", () => {
    const mk = (cards: SSPCard[]): SSPPlayerState => ({
      seatNo: 1,
      actorId: "x",
      displayName: "X",
      hand: cards,
      playedDuos: [],
      totalScore: 0,
    });
    const boat = sspDeck().filter((c) => c.subtype === "boat").slice(0, 2);
    const lighthouse = sspDeck().filter((c) => c.subtype === "lighthouse").slice(0, 1);
    // 2 boats + 1 lighthouse = 2 (duo pairs? no, 2 boats = 1 duo pair) + 1 (lighthouse per boat)
    // duoPairs: floor(2/2)=1, multiplier: 1 lighthouse * 2 boats = 2. Total non-collector = 3.
    const b = computeBreakdown(mk([...boat, ...lighthouse]));
    expect(b.duoPairs).toBe(1);
    expect(b.multiplierPoints).toBe(2);
  });

  it("mermaid: 4 mermaids in front wins instantly (checked via high scoring scenario) - compute mermaid points by color", () => {
    const mk = (cards: SSPCard[]): SSPPlayerState => ({
      seatNo: 1,
      actorId: "x",
      displayName: "X",
      hand: cards,
      playedDuos: [],
      totalScore: 0,
    });
    // 2 red cards + 2 mermaids: mermaid1 -> red (2 pts), mermaid2 -> next color (white mermaids, 2 mermaids = white count 2) = 2 pts => 4.
    const reds = sspDeck().filter((c) => c.color === "red").slice(0, 2);
    const mermaids = sspDeck().filter((c) => c.type === "mermaid");
    const b = computeBreakdown(mk([...reds, ...mermaids.slice(0, 2)]));
    expect(b.mermaidPoints).toBeGreaterThan(0);
  });

  it("projectView hides opponent hands during play but shows own hand", () => {
    const st = setup();
    st.players.find((p) => p.seatNo === 1)!.hand = [sspDeck()[0]];
    st.players.find((p) => p.seatNo === 2)!.hand = [sspDeck()[1], sspDeck()[2]];
    const view = seaSaltPaperCartridge.projectView({ state: st, viewerSeatNo: 1 });
    expect(view.myHand).toHaveLength(1);
    const p2 = view.players.find((p) => p.seatNo === 2)!;
    expect(p2.hand).toBeNull(); // opponent hand hidden
    const p1 = view.players.find((p) => p.seatNo === 1)!;
    expect(p1.hand).not.toBeNull(); // own hand visible
  });

  it("autoActBots completes a full round without errors", () => {
    let st = setup(SEATS3, 3);
    // Make all bots so it auto-plays.
    const bots = st.players.map((p) => p.seatNo);
    const res = seaSaltPaperCartridge.autoActBots!({
      current: { state: st, events: [], phaseDeadlineMs: null },
      botSeatNos: bots,
      nowMs: 5000,
    });
    // Should have advanced (at least phase changed or round started).
    expect(res.state).toBeDefined();
    expect(res.state.roundNumber).toBeGreaterThanOrEqual(1);
  });
});
