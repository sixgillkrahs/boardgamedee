import { describe, expect, it } from "vitest";
import {
  DIXIT_CARDS,
  DIXIT_CARDS_PER_SHEET,
  DIXIT_SHEET_COLS,
  DIXIT_SHEET_COUNT,
  DIXIT_SHEET_ROWS,
  DIXIT_TOTAL_CARDS,
  DIXIT_WIN_SCORE,
} from "./data";
import { dixitCartridge, type DixitState } from "./index";

function makeSeats(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    seatNo: idx + 1,
    actorId: `actor-${idx + 1}`,
    displayName: `Người chơi ${idx + 1}`,
  }));
}

describe("Dixit Classic Cartridge", () => {
  it("defines all 84 cards mapped cleanly across 7 sprite sheets (4x3)", () => {
    expect(DIXIT_CARDS).toHaveLength(DIXIT_TOTAL_CARDS);
    expect(DIXIT_TOTAL_CARDS).toBe(84);

    const seenIds = new Set<string>();
    const seenCoords = new Set<string>();
    const sheetCounts = new Array(DIXIT_SHEET_COUNT).fill(0);

    for (const card of DIXIT_CARDS) {
      expect(seenIds.has(card.id)).toBe(false);
      seenIds.add(card.id);

      expect(card.sheetIndex).toBeGreaterThanOrEqual(0);
      expect(card.sheetIndex).toBeLessThan(DIXIT_SHEET_COUNT);
      expect(card.col).toBeGreaterThanOrEqual(0);
      expect(card.col).toBeLessThan(DIXIT_SHEET_COLS);
      expect(card.row).toBeGreaterThanOrEqual(0);
      expect(card.row).toBeLessThan(DIXIT_SHEET_ROWS);

      const coordKey = `${card.sheetIndex}:${card.col}:${card.row}`;
      expect(seenCoords.has(coordKey)).toBe(false);
      seenCoords.add(coordKey);
      sheetCounts[card.sheetIndex] += 1;

      expect(card.titleVi.length).toBeGreaterThan(2);
      expect(card.cluesVi).toHaveLength(3);
      expect(card.tags.length).toBeGreaterThanOrEqual(3);
    }

    for (const c of sheetCounts) {
      expect(c).toBe(DIXIT_CARDS_PER_SHEET);
    }
  });

  it("enforces official 3-player rules: 7-card hand, 2 decoys each (5 cards on table), cannot vote for own cards", () => {
    const seats = makeSeats(3);
    expect(dixitCartridge.validateConfig({ phaseTimerSec: 0 }, 2).valid).toBe(
      false
    );
    expect(dixitCartridge.validateConfig({ phaseTimerSec: 0 }, 3).valid).toBe(
      true
    );
    expect(dixitCartridge.validateConfig({ phaseTimerSec: 0 }, 7).valid).toBe(
      false
    );

    const init = dixitCartridge.createInitialState({
      config: { phaseTimerSec: 0 },
      seats,
      nowMs: 1000,
      rng: () => 0.1,
    });
    let state = init.state;
    expect(state.handSize).toBe(7);
    expect(state.decoysRequired).toBe(2);
    expect(state.drawPile.length).toBe(84 - 21);

    const stSeat = state.storytellerSeatNo;
    const guessers = state.seatOrder.filter((s) => s !== stSeat);

    // Storyteller submits 1 card + clue
    state = dixitCartridge.reduce({
      state,
      command: {
        type: "STORYTELLER_SUBMIT",
        cardId: state.players[stSeat].hand[0],
        clue: "Ánh trăng rơi xuống hồ",
      },
      actorSeatNo: stSeat,
      nowMs: 2000,
    }).state;
    expect(state.step).toBe("SubmitDecoysStep");

    // Submitting only 1 decoy in 3P must fail
    expect(() =>
      dixitCartridge.reduce({
        state,
        command: {
          type: "SUBMIT_DECOY",
          cardIds: [state.players[guessers[0]].hand[0]],
        },
        actorSeatNo: guessers[0],
        nowMs: 2500,
      })
    ).toThrow();

    // Both guessers submit 2 distinct decoys -> 5 cards on table
    for (const g of guessers) {
      state = dixitCartridge.reduce({
        state,
        command: {
          type: "SUBMIT_DECOY",
          cardIds: [state.players[g].hand[0], state.players[g].hand[1]],
        },
        actorSeatNo: g,
        nowMs: 3000,
      }).state;
    }

    expect(state.step).toBe("VotingStep");
    expect(state.tableCards).toHaveLength(5);

    // Privacy check during VotingStep
    const g0View = dixitCartridge.projectView({
      state,
      viewerSeatNo: guessers[0],
    });
    expect(g0View.tableCards.every((c) => c.ownerSeatNo === null)).toBe(true);
    expect(g0View.tableCards.every((c) => c.isStorytellerCard === false)).toBe(
      true
    );
    expect(g0View.tableCards.filter((c) => c.isMine)).toHaveLength(2);

    // Voting for either of own 2 cards must throw
    const g0OwnSlot = state.tableCards.find(
      (c) => c.ownerSeatNo === guessers[0]
    )!.slotNo;
    expect(() =>
      dixitCartridge.reduce({
        state,
        command: { type: "CAST_VOTE", slotNo: g0OwnSlot },
        actorSeatNo: guessers[0],
        nowMs: 4000,
      })
    ).toThrow();

    // Cast valid votes -> RoundRevealStep -> refill back to 7 cards for next round
    const stSlot = state.tableCards.find((c) => c.isStorytellerCard)!.slotNo;
    const g1OwnSlot = state.tableCards.find(
      (c) => c.ownerSeatNo === guessers[1]
    )!.slotNo;

    state = dixitCartridge.reduce({
      state,
      command: { type: "CAST_VOTE", slotNo: stSlot },
      actorSeatNo: guessers[0],
      nowMs: 4100,
    }).state;
    state = dixitCartridge.reduce({
      state,
      command: { type: "CAST_VOTE", slotNo: g0OwnSlot },
      actorSeatNo: guessers[1],
      nowMs: 4200,
    }).state;

    expect(state.step).toBe("RoundRevealStep");
    // Mixed outcome: Storyteller +3, g0 (+3 right +1 decoy from g1 = +4), g1 +0
    expect(state.players[stSeat].score).toBe(3);
    expect(state.players[guessers[0]].score).toBe(4);
    expect(state.players[guessers[1]].score).toBe(0);
    expect(g1OwnSlot).toBeGreaterThan(0);

    // Advance to Round 2 -> everyone back to 7 cards, 5 cards drawn
    state = dixitCartridge.reduce({
      state,
      command: { type: "FORCE_NEXT_ROUND" },
      actorSeatNo: 1,
      nowMs: 5000,
    }).state;
    expect(state.roundNo).toBe(2);
    expect(state.step).toBe("StorytellerClueStep");
    for (const s of state.seatOrder) {
      expect(state.players[s].hand).toHaveLength(7);
    }
    expect(state.drawPile.length).toBe(84 - 21 - 5);
    expect(state.discardPile.length).toBe(5);
  });

  it("scores ALL_CORRECT and NONE_CORRECT (+ decoy bonus) strictly per official rules", () => {
    const seats = makeSeats(4);
    let state = dixitCartridge.createInitialState({
      config: { phaseTimerSec: 0 },
      seats,
      nowMs: 1000,
      rng: () => 0.01,
    }).state;

    const playRound = (
      s: DixitState,
      voteSelector: (stSlot: number, voterSeat: number, st: DixitState) => number
    ) => {
      let cur = s;
      const stSeat = cur.storytellerSeatNo;
      const guessers = cur.seatOrder.filter((n) => n !== stSeat);
      cur = dixitCartridge.reduce({
        state: cur,
        command: {
          type: "STORYTELLER_SUBMIT",
          cardId: cur.players[stSeat].hand[0],
          clue: "Gợi ý thử nghiệm",
        },
        actorSeatNo: stSeat,
        nowMs: 2000,
      }).state;
      for (const g of guessers) {
        cur = dixitCartridge.reduce({
          state: cur,
          command: {
            type: "SUBMIT_DECOY",
            cardIds: [cur.players[g].hand[0]],
          },
          actorSeatNo: g,
          nowMs: 3000,
        }).state;
      }
      const stSlot = cur.tableCards.find((c) => c.isStorytellerCard)!.slotNo;
      for (const g of guessers) {
        cur = dixitCartridge.reduce({
          state: cur,
          command: {
            type: "CAST_VOTE",
            slotNo: voteSelector(stSlot, g, cur),
          },
          actorSeatNo: g,
          nowMs: 4000,
        }).state;
      }
      return cur;
    };

    // Round 1: ALL_CORRECT -> Storyteller 0, all 3 guessers +2
    const r1St = state.storytellerSeatNo;
    state = playRound(state, (stSlot) => stSlot);
    expect(state.lastRoundResult?.outcomeType).toBe("ALL_CORRECT");
    expect(state.players[r1St].score).toBe(0);
    for (const s of state.seatOrder.filter((n) => n !== r1St)) {
      expect(state.players[s].score).toBe(2);
    }

    // Move to Round 2
    state = dixitCartridge.reduce({
      state,
      command: { type: "FORCE_NEXT_ROUND" },
      actorSeatNo: 1,
      nowMs: 5000,
    }).state;

    // Round 2: NONE_CORRECT -> Everyone votes for a decoy card!
    // Each guesser gets +2 (all-or-none) PLUS +1 per vote on their decoy card.
    const scoresBeforeR2 = Object.fromEntries(
      state.seatOrder.map((s) => [s, state.players[s].score])
    );
    const r2St = state.storytellerSeatNo;
    const r2Guessers = state.seatOrder.filter((n) => n !== r2St);
    // Have guesser[1] and guesser[2] vote for guesser[0]'s decoy, and guesser[0] vote for guesser[1]'s decoy
    state = playRound(state, (_stSlot, voter, cur) => {
      const targetOwner =
        voter === r2Guessers[0] ? r2Guessers[1] : r2Guessers[0];
      return cur.tableCards.find((c) => c.ownerSeatNo === targetOwner)!.slotNo;
    });

    expect(state.lastRoundResult?.outcomeType).toBe("NONE_CORRECT");
    expect(state.players[r2St].score - scoresBeforeR2[r2St]).toBe(0);
    expect(
      state.players[r2Guessers[0]].score - scoresBeforeR2[r2Guessers[0]]
    ).toBe(2 + 2); // +2 base + 2 decoy votes
    expect(
      state.players[r2Guessers[1]].score - scoresBeforeR2[r2Guessers[1]]
    ).toBe(2 + 1); // +2 base + 1 decoy vote
    expect(
      state.players[r2Guessers[2]].score - scoresBeforeR2[r2Guessers[2]]
    ).toBe(2 + 0); // +2 base + 0 decoy votes
  });

  it("preserves optional phase timer across simultaneous actions and auto-advances on timeout", () => {
    const seats = makeSeats(4);
    const init = dixitCartridge.createInitialState({
      config: { phaseTimerSec: 60 },
      seats,
      nowMs: 10_000,
      rng: () => 0.25,
    });
    expect(init.phaseDeadlineMs).toBe(70_000);

    // Timeout on StorytellerClueStep auto-picks clue and advances to SubmitDecoysStep
    const afterStTimeout = dixitCartridge.onPhaseTimeout({
      state: init.state,
      nowMs: 70_000,
    });
    expect(afterStTimeout.state.step).toBe("SubmitDecoysStep");
    expect(afterStTimeout.phaseDeadlineMs).toBe(130_000);

    // One guesser submits 15s later -> deadline stays at 130_000 (not reset or cleared)
    const g0 = afterStTimeout.state.seatOrder.find(
      (s) => s !== afterStTimeout.state.storytellerSeatNo
    )!;
    const midDecoy = dixitCartridge.reduce({
      state: afterStTimeout.state,
      command: {
        type: "SUBMIT_DECOY",
        cardIds: [afterStTimeout.state.players[g0].hand[0]],
      },
      actorSeatNo: g0,
      nowMs: 85_000,
    });
    expect(midDecoy.state.step).toBe("SubmitDecoysStep");
    expect(midDecoy.phaseDeadlineMs).toBe(130_000);

    // Timeout fills remaining guessers and transitions to VotingStep
    const afterDecoyTimeout = dixitCartridge.onPhaseTimeout({
      state: midDecoy.state,
      nowMs: 130_000,
    });
    expect(afterDecoyTimeout.state.step).toBe("VotingStep");
    expect(afterDecoyTimeout.phaseDeadlineMs).toBe(190_000);

    // Timeout during VotingStep casts all missing votes and reveals round
    const afterVoteTimeout = dixitCartridge.onPhaseTimeout({
      state: afterDecoyTimeout.state,
      nowMs: 190_000,
    });
    expect(afterVoteTimeout.state.step).toBe("RoundRevealStep");
    expect(afterVoteTimeout.phaseDeadlineMs).toBeNull();
  });

  it("runs a complete 4-bot match to GameOverStep without reshuffling discard pile", () => {
    const seats = makeSeats(4);
    let current = dixitCartridge.createInitialState({
      config: { phaseTimerSec: 0 },
      seats,
      nowMs: 1000,
      rng: () => 0.42,
    });
    const botSeatNos = seats.map((s) => s.seatNo);

    for (let step = 0; step < 30 && !dixitCartridge.isMatchOver(current.state); step++) {
      current = dixitCartridge.autoActBots!({
        current,
        botSeatNos,
        nowMs: 2000 + step * 1000,
      });
    }

    expect(dixitCartridge.isMatchOver(current.state)).toBe(true);
    expect(current.state.step).toBe("GameOverStep");
    expect(current.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
    expect(dixitCartridge.getWinningFaction(current.state)).toBeTruthy();

    const maxScore = Math.max(
      ...current.state.seatOrder.map((s) => current.state.players[s].score)
    );
    if (current.state.endReason === "SCORE_30") {
      expect(maxScore).toBeGreaterThanOrEqual(DIXIT_WIN_SCORE);
    } else {
      expect(current.state.endReason).toBe("DECK_DEPLETED");
      expect(current.state.drawPile.length).toBeLessThan(
        current.state.tableCards.length
      );
    }

    // Total cards conserved: hands + drawPile + discardPile + tableCards === 84
    const handCards = current.state.seatOrder.reduce(
      (sum, s) => sum + current.state.players[s].hand.length,
      0
    );
    const totalCards =
      handCards +
      current.state.drawPile.length +
      current.state.discardPile.length +
      current.state.tableCards.length;
    expect(totalCards).toBe(84);
  });

  it("ends immediately with DECK_DEPLETED if draw pile cannot refill hands (no reshuffle)", () => {
    const seats = makeSeats(4);
    let state = dixitCartridge.createInitialState({
      config: { phaseTimerSec: 0 },
      seats,
      nowMs: 1000,
      rng: () => 0.5,
    }).state;

    // Drain drawPile to 3 cards (< 4 needed for 4P refill)
    state = {
      ...state,
      discardPile: state.drawPile.slice(3),
      drawPile: state.drawPile.slice(0, 3),
    };

    const stSeat = state.storytellerSeatNo;
    const guessers = state.seatOrder.filter((s) => s !== stSeat);
    state = dixitCartridge.reduce({
      state,
      command: {
        type: "STORYTELLER_SUBMIT",
        cardId: state.players[stSeat].hand[0],
        clue: "Vòng cuối cùng",
      },
      actorSeatNo: stSeat,
      nowMs: 2000,
    }).state;
    for (const g of guessers) {
      state = dixitCartridge.reduce({
        state,
        command: { type: "SUBMIT_DECOY", cardIds: [state.players[g].hand[0]] },
        actorSeatNo: g,
        nowMs: 3000,
      }).state;
    }
    const stSlot = state.tableCards.find((c) => c.isStorytellerCard)!.slotNo;
    for (const g of guessers) {
      state = dixitCartridge.reduce({
        state,
        command: { type: "CAST_VOTE", slotNo: stSlot },
        actorSeatNo: g,
        nowMs: 4000,
      }).state;
    }

    expect(state.step).toBe("RoundRevealStep");
    const view = dixitCartridge.projectView({ state, viewerSeatNo: 1 });
    expect(view.willEndAfterReveal).toBe("DECK_DEPLETED");

    state = dixitCartridge.reduce({
      state,
      command: { type: "FORCE_NEXT_ROUND" },
      actorSeatNo: 1,
      nowMs: 5000,
    }).state;
    expect(state.step).toBe("GameOverStep");
    expect(state.endReason).toBe("DECK_DEPLETED");
  });
});
