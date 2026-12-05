import { describe, expect, it, vi } from "vitest";
import {
  bundleTotal,
  catanCartridge,
  computeLongestRoadForOwner,
  emptyBundle,
  generateCatanBoard,
  getValidCityVertices,
  getValidRoadEdges,
  getValidRobberHexIds,
  getValidSettlementVertices,
  getValidSetupRoadEdges,
  getValidSetupSettlementVertices,
  type CatanCommand,
  type CatanConfig,
  type CatanState,
} from "./index";
import type { SeatDescriptor } from "@/cartridges/types";

function makeSeats(count: number, allBots = false): SeatDescriptor[] {
  return Array.from({ length: count }, (_, idx) => ({
    seatNo: idx + 1,
    actorId: allBots ? `bot:catan-${idx + 1}` : `actor-${idx + 1}`,
    displayName: `Người Chơi ${idx + 1}`,
  }));
}

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function stepCmd(
  state: CatanState,
  actorSeatNo: number,
  command: CatanCommand,
  nowMs = 2000
): CatanState {
  return catanCartridge.reduce({
    state,
    actorSeatNo,
    command,
    nowMs,
  }).state;
}

function finishSnakeSetup(initial: CatanState): CatanState {
  let state = initial;
  let guard = 0;
  while (
    (state.step === "SetupSettlement" || state.step === "SetupRoad") &&
    guard < 50
  ) {
    guard += 1;
    const seatNo = state.activeSeatNo;
    if (state.step === "SetupSettlement") {
      const valid = getValidSetupSettlementVertices(state);
      expect(valid.length).toBeGreaterThan(0);
      state = stepCmd(
        state,
        seatNo,
        { type: "PLACE_SETUP_SETTLEMENT", vertexId: valid[0] },
        1000 + guard * 100
      );
    } else {
      const valid = getValidSetupRoadEdges(state);
      expect(valid.length).toBeGreaterThan(0);
      state = stepCmd(
        state,
        seatNo,
        { type: "PLACE_SETUP_ROAD", edgeId: valid[0] },
        1000 + guard * 100
      );
    }
  }
  return state;
}

describe("Catan board geometry", () => {
  it("generates exact 19 hexes, 54 vertices, 72 edges, and 9 harbors", () => {
    const board = generateCatanBoard("beginner", makeSeededRng(42));
    expect(board.hexes).toHaveLength(19);
    expect(board.vertices).toHaveLength(54);
    expect(board.edges).toHaveLength(72);
    expect(board.harbors).toHaveLength(9);

    const genericHarbors = board.harbors.filter((h) => h.kind === "generic");
    const specificHarbors = board.harbors.filter((h) => h.kind !== "generic");
    expect(genericHarbors).toHaveLength(4);
    expect(specificHarbors).toHaveLength(5);

    const desertHexes = board.hexes.filter((h) => h.terrain === "desert");
    expect(desertHexes).toHaveLength(1);
    expect(desertHexes[0].numberToken).toBeNull();
    expect(board.robberHexId).toBe(desertHexes[0].id);
  });

  it("never places red number tokens (6 and 8) adjacent across 20 random maps", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const board = generateCatanBoard("random", makeSeededRng(seed * 997));
      const redHexes = board.hexes.filter(
        (h) => h.numberToken === 6 || h.numberToken === 8
      );
      expect(redHexes).toHaveLength(4);

      for (const h of redHexes) {
        const verts = new Set(h.vertexIds);
        for (const other of redHexes) {
          if (other.id <= h.id) continue;
          const sharedVerts = other.vertexIds.filter((v) => verts.has(v));
          expect(sharedVerts.length).toBeLessThan(2);
        }
      }
    }
  });
});

describe("Catan core rules", () => {
  it("runs Snake Setup, enforces distance rule, and yields starting resources on 2nd settlement", () => {
    const rng = makeSeededRng(101);
    const seats = makeSeats(3);
    const init = catanCartridge.createInitialState({
      seats,
      config: { mapMode: "beginner", targetVp: 10 },
      nowMs: 1000,
      rng,
    }).state;

    expect(init.step).toBe("SetupSettlement");
    expect(init.setupOrder).toEqual([1, 2, 3, 3, 2, 1]);
    expect(init.isTwoPlayerVariant).toBe(false);

    // Seat 1 places 1st settlement
    const v0 = getValidSetupSettlementVertices(init)[0];
    const afterS1 = stepCmd(
      init,
      1,
      { type: "PLACE_SETUP_SETTLEMENT", vertexId: v0 },
      1100
    );

    expect(afterS1.step).toBe("SetupRoad");
    // Neighboring vertices must now be blocked by distance rule
    const neighborVerts = afterS1.vertices[v0].neighborVertexIds;
    const validAfterS1 = getValidSetupSettlementVertices(afterS1);
    for (const nv of neighborVerts) {
      expect(validAfterS1).not.toContain(nv);
    }

    // Complete full snake setup
    const afterSetup = finishSnakeSetup(init);
    expect(afterSetup.step).toBe("RollPhase");
    expect(afterSetup.activeSeatNo).toBe(1);

    // Each player has 2 settlements (2 VP), 2 roads, and received starting resources from 2nd settlement
    for (const p of afterSetup.players) {
      expect(p.settlementsRemaining).toBe(3);
      expect(p.roadsRemaining).toBe(13);
      expect(bundleTotal(p.resources)).toBeGreaterThanOrEqual(1);
    }
  });

  it("enforces Roll-7 discard (>7 cards), Robber movement, steal, and Friendly Robber", () => {
    const rng = makeSeededRng(202);
    const seats = makeSeats(3);
    const init = catanCartridge.createInitialState({
      seats,
      config: { mapMode: "beginner", friendlyRobber: true },
      nowMs: 1000,
      rng,
    }).state;
    const state = finishSnakeSetup(init);

    // Give seat 2 nine cards (>7) so rolling 7 triggers DiscardPhase
    state.players[1].resources = {
      wood: 3,
      brick: 2,
      sheep: 2,
      wheat: 1,
      ore: 1,
    };
    state.players[0].resources = emptyBundle();
    state.players[2].resources = emptyBundle();

    // Force Math.random to produce d1=3 (0.4), d2=4 (0.55) => sum 7
    const randSpy = vi
      .spyOn(Math, "random")
      .mockReturnValueOnce(0.4)
      .mockReturnValueOnce(0.55);

    const afterRoll = stepCmd(state, 1, { type: "ROLL_DICE" }, 2000);
    randSpy.mockRestore();

    expect(afterRoll.lastRoll).toEqual([3, 4]);
    expect(afterRoll.step).toBe("DiscardPhase");
    expect(afterRoll.pendingDiscardSeatNos).toEqual([2]);

    // Wrong discard count (3 instead of floor(9/2)=4) must throw
    expect(() =>
      stepCmd(
        afterRoll,
        2,
        {
          type: "DISCARD_RESOURCES",
          resources: { wood: 3, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        },
        2100
      )
    ).toThrow();

    // Exact 4 cards discard transitions to RobberMovePhase
    const afterDiscard = stepCmd(
      afterRoll,
      2,
      {
        type: "DISCARD_RESOURCES",
        resources: { wood: 2, brick: 1, sheep: 1, wheat: 0, ore: 0 },
      },
      2200
    );

    expect(afterDiscard.step).toBe("RobberMovePhase");
    expect(bundleTotal(afterDiscard.players[1].resources)).toBe(5);

    // Friendly robber blocks hexes adjacent to <=2 VP opponents when other hexes exist
    const validRobberHexes = getValidRobberHexIds(afterDiscard, 1);
    expect(validRobberHexes).not.toContain(afterDiscard.robberHexId);
    expect(validRobberHexes.length).toBeGreaterThan(0);

    // Raise seat 2 & seat 3 above 2 VP so seat 1 can rob seat 2 cleanly under Friendly Robber
    const seat2Vertex = afterDiscard.vertices.find(
      (v) => v.building?.owner === 2
    );
    const seat3Vertex = afterDiscard.vertices.find(
      (v) => v.building?.owner === 3
    );
    expect(seat2Vertex).toBeDefined();
    seat2Vertex!.building = { owner: 2, kind: "city" }; // now seat 2 has 3 VP
    if (seat3Vertex) seat3Vertex.building = { owner: 3, kind: "city" };

    const validNow = getValidRobberHexIds(afterDiscard, 1);
    const targetHexId = seat2Vertex!.hexIds.find((hid) =>
      validNow.includes(hid)
    )!;
    expect(targetHexId).toBeDefined();
    const afterMove = stepCmd(
      afterDiscard,
      1,
      { type: "MOVE_ROBBER", hexId: targetHexId },
      2300
    );

    expect(afterMove.robberHexId).toBe(targetHexId);
    expect(["MainPhase", "RobberStealPhase"]).toContain(afterMove.step);
    if (afterMove.step === "MainPhase") {
      expect(bundleTotal(afterMove.players[0].resources)).toBe(1);
    }
  });

  it("computes Longest Road (>= 5) and splits correctly when an opponent builds a settlement on the path", () => {
    const rng = makeSeededRng(303);
    const board = generateCatanBoard("beginner", rng);

    // Find a guaranteed simple 6-edge chain via DFS
    const findSimpleChain = (
      curV: number,
      visited: Set<number>,
      edgesAcc: number[]
    ): number[] | null => {
      if (edgesAcc.length === 6) return edgesAcc;
      for (const eid of board.vertices[curV].edgeIds) {
        const e = board.edges[eid];
        const nextV = e.v1 === curV ? e.v2 : e.v1;
        if (visited.has(nextV)) continue;
        visited.add(nextV);
        const found = findSimpleChain(nextV, visited, [...edgesAcc, eid]);
        if (found) return found;
        visited.delete(nextV);
      }
      return null;
    };

    const chainEdges = findSimpleChain(0, new Set([0]), []);
    expect(chainEdges).not.toBeNull();
    expect(chainEdges!).toHaveLength(6);

    for (const eid of chainEdges!) {
      board.edges[eid].roadOwner = 1;
    }

    expect(computeLongestRoadForOwner(board.edges, board.vertices, 1)).toBe(6);

    // Place an opponent settlement on the middle vertex (between edge 2 and edge 3)
    const e2 = board.edges[chainEdges![2]];
    const e3 = board.edges[chainEdges![3]];
    const midVertexId =
      e2.v1 === e3.v1 || e2.v1 === e3.v2 ? e2.v1 : e2.v2;
    board.vertices[midVertexId].building = { owner: 2, kind: "settlement" };

    // Splitting a 6-road simple chain at index 3 leaves max segment length = 3
    expect(computeLongestRoadForOwner(board.edges, board.vertices, 1)).toBe(3);
  });

  it("supports building, bank/harbor trades, player counter-trades, and all 5 Development Cards", () => {
    const rng = makeSeededRng(404);
    const seats = makeSeats(3);
    const init = catanCartridge.createInitialState({
      seats,
      config: { mapMode: "beginner", targetVp: 10 },
      nowMs: 1000,
      rng,
    }).state;
    const state = finishSnakeSetup(init);

    // Enter MainPhase via non-7 roll (d1=2, d2=2 -> 4)
    const rollSpy = vi.spyOn(Math, "random").mockReturnValue(0.2);
    let stateMain = stepCmd(state, 1, { type: "ROLL_DICE" }, 1500);
    rollSpy.mockRestore();
    expect(stateMain.step).toBe("MainPhase");

    // 1. Bank/Harbor trade (automatically uses 4:1, 3:1 generic, or 2:1 specialized harbor ratio)
    const viewBeforeTrade = catanCartridge.projectView({
      state: stateMain,
      viewerSeatNo: 1,
    });
    const woodRatio =
      viewBeforeTrade.players.find((p) => p.seatNo === 1)!.myTradeRatios!.wood;
    expect([2, 3, 4]).toContain(woodRatio);

    stateMain.players[0].resources = {
      wood: 6,
      brick: 4,
      sheep: 4,
      wheat: 6,
      ore: 6,
    };
    stateMain = stepCmd(
      stateMain,
      1,
      { type: "BANK_TRADE", give: "wood", receive: "brick" },
      1600
    );
    expect(stateMain.players[0].resources.wood).toBe(6 - woodRatio);
    expect(stateMain.players[0].resources.brick).toBe(5);

    // 2. Player-to-player trade with Counter-offer & Confirm
    stateMain.players[1].resources = {
      wood: 3,
      brick: 0,
      sheep: 3,
      wheat: 0,
      ore: 0,
    };
    stateMain = stepCmd(
      stateMain,
      1,
      {
        type: "PROPOSE_TRADE",
        give: { wood: 0, brick: 1, sheep: 0, wheat: 0, ore: 0 },
        want: { wood: 2, brick: 0, sheep: 0, wheat: 0, ore: 0 },
      },
      1700
    );
    expect(stateMain.activeTrade).not.toBeNull();

    // Seat 2 counters: offers 1 wood + 1 sheep for 1 brick
    stateMain = stepCmd(
      stateMain,
      2,
      {
        type: "COUNTER_TRADE",
        give: { wood: 1, brick: 0, sheep: 1, wheat: 0, ore: 0 },
        want: { wood: 0, brick: 1, sheep: 0, wheat: 0, ore: 0 },
      },
      1800
    );
    expect(stateMain.activeTrade?.isCounterOffer).toBe(true);
    expect(stateMain.activeTrade?.fromSeatNo).toBe(2);

    // Seat 1 accepts/confirms seat 2's counter-offer
    stateMain = stepCmd(
      stateMain,
      1,
      { type: "RESPOND_TRADE", accept: true },
      1900
    );
    expect(stateMain.activeTrade).toBeNull();
    expect(stateMain.players[0].resources.wood).toBe(6 - woodRatio + 1);
    expect(stateMain.players[0].resources.sheep).toBe(5);
    expect(stateMain.players[1].resources.brick).toBe(1);

    // 3. Upgrade City & Build Road
    const validCities = getValidCityVertices(stateMain, 1);
    expect(validCities.length).toBeGreaterThan(0);
    stateMain = stepCmd(
      stateMain,
      1,
      { type: "BUILD_CITY", vertexId: validCities[0] },
      2000
    );
    expect(stateMain.vertices[validCities[0]].building?.kind).toBe("city");

    const validRoads = getValidRoadEdges(stateMain, 1);
    expect(validRoads.length).toBeGreaterThan(0);
    stateMain = stepCmd(
      stateMain,
      1,
      { type: "BUILD_ROAD", edgeId: validRoads[0] },
      2100
    );
    expect(stateMain.edges[validRoads[0]].roadOwner).toBe(1);

    // 4. Dev card same-turn restriction & Year of Plenty / Monopoly
    stateMain.devDeck = ["year_of_plenty", "monopoly", "knight"];
    stateMain = stepCmd(stateMain, 1, { type: "BUY_DEV_CARD" }, 2200);
    // Card bought on turn 1 cannot be played on turn 1
    expect(() =>
      stepCmd(stateMain, 1, { type: "PLAY_KNIGHT" }, 2250)
    ).toThrow();

    // Advance turnNumber manually to test playing Year of Plenty & Monopoly
    stateMain.turnNumber = 5;
    stateMain.players[0].devCards = [
      { id: "d1", kind: "year_of_plenty", boughtTurn: 1 },
      { id: "d2", kind: "monopoly", boughtTurn: 1 },
    ];
    stateMain.playedDevThisTurn = false;
    const beforeWheat = stateMain.players[0].resources.wheat;
    stateMain = stepCmd(
      stateMain,
      1,
      { type: "PLAY_YEAR_OF_PLENTY", r1: "wheat", r2: "wheat" },
      2300
    );
    expect(stateMain.players[0].resources.wheat).toBe(beforeWheat + 2);
    expect(stateMain.playedDevThisTurn).toBe(true);

    // Second dev card in same turn is rejected
    expect(() =>
      stepCmd(stateMain, 1, { type: "PLAY_MONOPOLY", resource: "sheep" }, 2350)
    ).toThrow();

    // Next turn Monopoly steals all sheep from opponents
    stateMain.playedDevThisTurn = false;
    stateMain.players[1].resources.sheep = 4;
    stateMain.players[2].resources.sheep = 2;
    const beforeSheep = stateMain.players[0].resources.sheep;
    stateMain = stepCmd(
      stateMain,
      1,
      { type: "PLAY_MONOPOLY", resource: "sheep" },
      2400
    );
    expect(stateMain.players[0].resources.sheep).toBe(beforeSheep + 6);
    expect(stateMain.players[1].resources.sheep).toBe(0);
    expect(stateMain.players[2].resources.sheep).toBe(0);

    const validSetts = getValidSettlementVertices(stateMain, 1, true);
    expect(Array.isArray(validSetts)).toBe(true);
  });

  it("auto-enables 2-Player Official Neutral Variant and triggers NeutralBuildStep", () => {
    const rng = makeSeededRng(505);
    const seats = makeSeats(2);
    const init = catanCartridge.createInitialState({
      seats,
      config: { mapMode: "beginner", targetVp: 8 },
      nowMs: 1000,
      rng,
    }).state;

    expect(init.isTwoPlayerVariant).toBe(true);
    const neutralBuildings = init.vertices.filter(
      (v) =>
        v.building?.owner === "neutral_a" || v.building?.owner === "neutral_b"
    );
    const neutralRoads = init.edges.filter(
      (e) => e.roadOwner === "neutral_a" || e.roadOwner === "neutral_b"
    );
    expect(neutralBuildings.length).toBeGreaterThanOrEqual(2);
    expect(neutralRoads.length).toBeGreaterThanOrEqual(2);

    const afterSetup = finishSnakeSetup(init);
    const rollSpy = vi.spyOn(Math, "random").mockReturnValue(0.2);
    let stateMain = stepCmd(afterSetup, 1, { type: "ROLL_DICE" }, 1500);
    rollSpy.mockRestore();

    // Give seat 1 resources for a road
    stateMain.players[0].resources = {
      wood: 2,
      brick: 2,
      sheep: 0,
      wheat: 0,
      ore: 0,
    };
    const roadEdge = getValidRoadEdges(stateMain, 1)[0];
    stateMain = stepCmd(stateMain, 1, { type: "BUILD_ROAD", edgeId: roadEdge }, 1600);

    // Building a road in 2P variant triggers a free neutral road placement
    expect(stateMain.step).toBe("NeutralBuildStep");
    expect(stateMain.pendingNeutralBuild?.kind).toBe("road");
    const neutralOwner = stateMain.pendingNeutralBuild!.owner;
    const neutralEdges = getValidRoadEdges(stateMain, neutralOwner);
    expect(neutralEdges.length).toBeGreaterThan(0);

    stateMain = stepCmd(
      stateMain,
      1,
      { type: "PLACE_NEUTRAL_ROAD", edgeId: neutralEdges[0] },
      1700
    );
    expect(stateMain.step).toBe("MainPhase");
    expect(stateMain.edges[neutralEdges[0]].roadOwner).toBe(neutralOwner);
  });

  it("simulates full Bot-vs-Bot 3-player and 2-player matches cleanly", () => {
    const configs: Array<{ count: number; cfg: CatanConfig; seed: number }> = [
      { count: 3, cfg: { mapMode: "random", targetVp: 8 }, seed: 707 },
      { count: 2, cfg: { mapMode: "beginner", targetVp: 8 }, seed: 808 },
    ];

    for (const { count, cfg, seed } of configs) {
      const rng = makeSeededRng(seed);
      const seats = makeSeats(count, true);
      const botSeatNos = seats.map((s) => s.seatNo);
      let cur = catanCartridge.createInitialState({
        seats,
        config: cfg,
        nowMs: 1000,
        rng,
      });

      let ticks = 0;
      while (cur.state.step !== "MatchOver" && ticks < 80) {
        ticks += 1;
        cur = catanCartridge.autoActBots!({
          current: cur,
          botSeatNos,
          nowMs: 1000 + ticks * 100,
        });
      }

      // Ensure bots progressed well past setup and never stalled in invalid states
      expect(cur.state.turnNumber).toBeGreaterThan(5);

      // Verify viewer projection masks opponent private cards unless MatchOver
      const viewFor1 = catanCartridge.projectView({
        state: cur.state,
        viewerSeatNo: 1,
      });
      expect(viewFor1.players).toHaveLength(count);
      const selfView = viewFor1.players.find((p) => p.seatNo === 1)!;
      expect(selfView.myResources).toBeDefined();
      if (cur.state.step !== "MatchOver") {
        const oppView = viewFor1.players.find((p) => p.seatNo === 2)!;
        expect(oppView.myResources).toBeUndefined();
      }
    }
  });
});
