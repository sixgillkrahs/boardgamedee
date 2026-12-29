import { describe, expect, it } from "vitest";
import {
  getFrontCell,
  getPlacementOutcome,
  listLegalMovesForSeat,
  TSURO_BOT_THINK_MS,
  TSURO_CELL_COUNT,
  TSURO_TILES,
  tsuroCartridge,
  type TsuroState,
} from "./index";

const SEATS_2P = [
  { seatNo: 1, actorId: "p1", displayName: "Minh" },
  { seatNo: 2, actorId: "p2", displayName: "Lan" },
];

function init2p(seedValue = 0.37, nowMs = 1000) {
  return tsuroCartridge.createInitialState({
    config: tsuroCartridge.defaultConfig(2),
    seats: SEATS_2P,
    nowMs,
    rng: () => seedValue,
  });
}

describe("Tsuro Cartridge", () => {
  it("has 35 unique tiles, deals 3 per player and places pawns on start marks", () => {
    expect(TSURO_TILES).toHaveLength(35);
    expect(new Set(TSURO_TILES.map((t) => t.id)).size).toBe(35);

    const init = init2p();
    expect(init.state.step).toBe("Playing");
    expect(init.state.board).toHaveLength(TSURO_CELL_COUNT);
    expect(init.state.seats).toHaveLength(2);
    for (const seat of init.state.seats) {
      expect(seat.hand).toHaveLength(3);
      expect(seat.alive).toBe(true);
    }
    expect(init.state.deck).toHaveLength(29);
    expect(init.state.pawns).toHaveLength(2);
    // Start pawns sit on distinct marks around the board edge (port faces out of the board)
    for (const p of init.state.pawns) {
      const onTop = p.row === 0 && (p.port === 0 || p.port === 1);
      const onRight = p.col === 5 && (p.port === 2 || p.port === 3);
      const onBottom = p.row === 5 && (p.port === 4 || p.port === 5);
      const onLeft = p.col === 0 && (p.port === 6 || p.port === 7);
      expect(onTop || onRight || onBottom || onLeft).toBe(true);
    }
    expect(
      init.state.pawns[0].row !== init.state.pawns[1].row ||
        init.state.pawns[0].col !== init.state.pawns[1].col
    ).toBe(true);
  });

  it("places a tile, moves the pawn, refills the hand and advances the turn", () => {
    const init = init2p();
    const legal = listLegalMovesForSeat(init.state, 1);
    expect(legal.length).toBeGreaterThan(0);
    const { tileId, rotations } = legal[0];
    const res = tsuroCartridge.reduce({
      state: init.state,
      command: { type: "PLACE_TILE", tileId, rotation: rotations[0] },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(res.state.step).toBe("Playing");
    expect(res.state.activeSeatNo).toBe(2);
    expect(res.state.turnNumber).toBe(2);
    expect(res.state.board.some((c) => c !== null)).toBe(true);
    expect(res.state.seats[0].hand).toHaveLength(3);
    expect(res.state.seats[0].hand).not.toContain(tileId);
    expect(res.state.deck).toHaveLength(28);
    expect(res.state.lastMove?.tileId).toBe(tileId);
    expect(res.state.lastMove?.textVi).toContain("Minh");
    // Total tiles conserved
    const totalHands = res.state.seats.reduce((n, s) => n + s.hand.length, 0);
    const boardCount = res.state.board.filter(Boolean).length;
    expect(totalHands + boardCount + res.state.deck.length).toBe(35);
  });

  it("rejects self-eliminating moves while a safe move exists", () => {
    // Find a deterministic seed where the first player holds a tile with a deadly rotation
    let found: { state: TsuroState; legalMoves: ReturnType<typeof listLegalMovesForSeat> } | null = null;
    for (let k = 1; k < 80 && !found; k++) {
      const init = tsuroCartridge.createInitialState({
        config: tsuroCartridge.defaultConfig(2),
        seats: SEATS_2P,
        nowMs: 1000,
        rng: () => k / 100,
      });
      const hand = init.state.seats[0].hand;
      let deaths = 0;
      for (const t of hand) {
        for (let rot = 0; rot < 4; rot++) {
          const out = getPlacementOutcome(init.state, 1, t, rot);
          if (out && !out.activeSurvives) deaths += 1;
        }
      }
      if (deaths > 0) {
        found = {
          state: init.state,
          legalMoves: listLegalMovesForSeat(init.state, 1),
        };
      }
    }
    expect(found).not.toBeNull();
    const { state, legalMoves } = found!;
    // Every legal rotation listed survives
    for (const m of legalMoves) {
      for (const rot of m.rotations) {
        const out = getPlacementOutcome(state, 1, m.tileId, rot);
        expect(out?.activeSurvives).toBe(true);
      }
    }
    // A deadly rotation is not in the legal list and its command is rejected
    const hand = state.seats[0].hand;
    let deadly: { tileId: string; rotation: number } | null = null;
    for (const t of hand) {
      for (let rot = 0; rot < 4; rot++) {
        const out = getPlacementOutcome(state, 1, t, rot);
        if (out && !out.activeSurvives) deadly = { tileId: t, rotation: rot };
      }
    }
    expect(deadly).not.toBeNull();
    const listed = legalMoves.find((m) => m.tileId === deadly!.tileId);
    if (listed) {
      expect(listed.rotations).not.toContain(deadly!.rotation);
    }
    const res = tsuroCartridge.reduce({
      state,
      command: {
        type: "PLACE_TILE",
        tileId: deadly!.tileId,
        rotation: deadly!.rotation,
      },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(res.state).toBe(state);
  });

  it("eliminates a pawn that leaves the board, returns hand to deck and ends the match", () => {
    const init = init2p();
    const startCell = getFrontCell(init.state.board, init.state.pawns[0])!;
    // Pick a tile where every rotation is deadly (e.g. a tile whose four pairs
    // each join two ports on the same side), so the forced hand has no safe move
    let deadly: { tileId: string; rotation: number } | null = null;
    for (const t of TSURO_TILES) {
      let killed = 0;
      for (let rot = 0; rot < 4; rot++) {
        const probe = getPlacementOutcome(init.state, 1, t.id, rot);
        if (probe && !probe.activeSurvives) {
          killed += 1;
          if (killed === 4) deadly = { tileId: t.id, rotation: rot };
        }
      }
      if (deadly) break;
    }
    expect(deadly).not.toBeNull();
    // Give seat 1 a hand of only deadly tile(s) so the deadly placement is forced/legal
    const handIds = [deadly!.tileId, deadly!.tileId, deadly!.tileId];
    const forced: TsuroState = {
      ...init.state,
      seats: [
        { ...init.state.seats[0], hand: handIds },
        init.state.seats[1],
      ],
    };
    void startCell;
    const res = tsuroCartridge.reduce({
      state: forced,
      command: {
        type: "PLACE_TILE",
        tileId: deadly!.tileId,
        rotation: deadly!.rotation,
      },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(res.state.seats[0].alive).toBe(false);
    expect(res.state.seats[0].hand).toEqual([]);
    expect(res.state.pawns[0].alive).toBe(false);
    expect(res.state.lastMove?.eliminatedSeatNos).toContain(1);
    expect(res.state.step).toBe("Finished");
    expect(res.state.winnerSeatNos).toEqual([2]);
    expect(tsuroCartridge.isMatchOver(res.state)).toBe(true);
    expect(tsuroCartridge.getWinningFaction(res.state)).toBe("Lan");
  });

  it("moves other pawns adjacent to the placed tile and handles collisions", () => {
    const init = init2p();
    // Custom state: seat 1 rests at (0,3) facing east into seat 2's start cell (0,4)
    const base: TsuroState = {
      ...init.state,
      board: init.state.board.map((c, i) => (i === 3 ? { tileId: TSURO_TILES[0].id, rotation: 0 } : c)),
      pawns: [
        { seatNo: 1, row: 0, col: 3, port: 2, alive: true },
        { seatNo: 2, row: 0, col: 4, port: 1, alive: true },
      ],
      activeSeatNo: 1,
    };

    // Find a tile + rotation where both pawns survive (entering the same cell via different ports)
    let bothSurvive: { tileId: string; rotation: number } | null = null;
    let bothDie: { tileId: string; rotation: number } | null = null;
    for (const t of TSURO_TILES) {
      for (let rot = 0; rot < 4; rot++) {
        const out = getPlacementOutcome(base, 1, t.id, rot);
        if (!out) continue;
        if (out.activeSurvives && out.moves.length >= 2 && out.moves.every((m) => m.alive)) {
          bothSurvive = { tileId: t.id, rotation: rot };
        }
        if (out.moves.length >= 2 && out.eliminatedSeatNos.includes(1) && out.eliminatedSeatNos.includes(2)) {
          bothDie = { tileId: t.id, rotation: rot };
        }
      }
    }
    expect(bothSurvive).not.toBeNull();
    // Legal moves exist for seat 1 (a safe placement)
    const legal = listLegalMovesForSeat(base, 1);
    expect(legal.length).toBeGreaterThan(0);
    const legalHasBothSurvive =
      legal.some((m) => m.tileId === bothSurvive!.tileId && m.rotations.includes(bothSurvive!.rotation)) ||
      legal.some((m) => {
        for (const r of m.rotations) {
          const out = getPlacementOutcome(base, 1, m.tileId, r);
          if (out && out.activeSurvives && out.moves.length >= 2) return true;
        }
        return false;
      });
    expect(legalHasBothSurvive).toBe(true);

    // Place a tile where both survive and both are traced
    let placedBothSurvive = false;
    for (const m of legal) {
      for (const r of m.rotations) {
        const out = getPlacementOutcome(base, 1, m.tileId, r);
        if (out && out.activeSurvives && out.moves.length >= 2) {
          const res = tsuroCartridge.reduce({
            state: { ...base, seats: base.seats.map((s) => s.seatNo === 1 ? { ...s, hand: [m.tileId] } : s) },
            command: { type: "PLACE_TILE", tileId: m.tileId, rotation: r },
            actorSeatNo: 1,
            nowMs: 2000,
          });
          expect(res.state.lastMove?.moves.map((mv) => mv.seatNo).sort()).toEqual([1, 2]);
          placedBothSurvive = true;
          break;
        }
      }
      if (placedBothSurvive) break;
    }
    expect(placedBothSurvive).toBe(true);

    // Both die in the same turn -> shared win even if no bothDie found, we test elimination path directly
    if (bothDie) {
      const forcedState: TsuroState = {
        ...base,
        seats: base.seats.map((s) => (s.seatNo === 1 ? { ...s, hand: [bothDie!.tileId] } : s)),
      };
      // Only legal if no safe move exists for that hand
      const moves = listLegalMovesForSeat(forcedState, 1);
      const allowsDead = moves.some((m) => m.tileId === bothDie!.tileId && m.rotations.includes(bothDie!.rotation));
      if (allowsDead) {
        const res = tsuroCartridge.reduce({
          state: forcedState,
          command: { type: "PLACE_TILE", tileId: bothDie!.tileId, rotation: bothDie!.rotation },
          actorSeatNo: 1,
          nowMs: 2000,
        });
        expect(res.state.step).toBe("Finished");
        expect([...res.state.winnerSeatNos].sort()).toEqual([1, 2]);
        expect(res.state.winReasonVi).toContain("đồng chiến thắng");
      }
    }
  });

  it("autoActBots paces bots: each bot move waits for the think deadline, then plays", () => {
    const init = init2p(0.61, 5000);
    // A bot turn only schedules a short deadline; no move happens yet
    const scheduled = tsuroCartridge.autoActBots!({
      current: init,
      botSeatNos: [1, 2],
      nowMs: 6000,
    });
    expect(scheduled.state.moveSeq).toBe(0);
    expect(scheduled.phaseDeadlineMs).toBe(6000 + TSURO_BOT_THINK_MS);

    // Let the stream timer fire onPhaseTimeout until the 2-bot match ends
    let cur = init;
    let nowMs = 5000;
    for (let guard = 0; guard < 200 && cur.state.step !== "Finished"; guard++) {
      const next = tsuroCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2],
        nowMs,
      });
      expect(next.state.moveSeq).toBe(cur.state.moveSeq);
      expect(next.phaseDeadlineMs).not.toBeNull();
      nowMs = (next.phaseDeadlineMs ?? nowMs) + 1;
      const res = tsuroCartridge.onPhaseTimeout({ state: next.state, nowMs });
      expect(res.state.moveSeq).toBe(cur.state.moveSeq + 1);
      cur = res;
    }
    expect(cur.state.step).toBe("Finished");
    expect(cur.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
  });

  it("onPhaseTimeout places a tile for the active seat", () => {
    const init = init2p(0.21, 1000);
    const res = tsuroCartridge.onPhaseTimeout({ state: init.state, nowMs: 2000 });
    expect(res.state.moveSeq).toBe(1);
    expect(res.state.turnNumber).toBe(2);
    expect(res.state.activeSeatNo).toBe(2);
    expect(res.phaseDeadlineMs).not.toBeNull();
  });

  it("projectView hides other hands and exposes legalMoves only to the active viewer", () => {
    const init = init2p(0.44, 1000);
    const viewP1 = tsuroCartridge.projectView({ state: init.state, viewerSeatNo: 1 });
    expect(viewP1.seats[0].hand).toEqual(init.state.seats[0].hand);
    expect(viewP1.seats[1].hand).toBeNull();
    expect(viewP1.seats[1].handCount).toBe(3);
    expect(viewP1.legalMoves.length).toBeGreaterThan(0);
    expect(viewP1.activeFrontCell).not.toBeNull();
    expect(viewP1.deckCount).toBe(29);

    const viewP2 = tsuroCartridge.projectView({ state: init.state, viewerSeatNo: 2 });
    expect(viewP2.seats[0].hand).toBeNull();
    expect(viewP2.seats[1].hand).toEqual(init.state.seats[1].hand);
    expect(viewP2.legalMoves).toEqual([]);
  });
});
