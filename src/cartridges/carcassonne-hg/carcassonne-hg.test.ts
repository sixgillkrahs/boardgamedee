import { describe, expect, it } from "vitest";
import type { CartridgeTransitionResult } from "@/cartridges/types";
import {
  carcassonneHgCartridge,
  hgCoordKey,
  HG_TILE_TEMPLATES,
  HG_TILE_MAP,
  HG_START_TILE,
  HG_REGULAR_TILES,
  HG_MENHIR_TILES,
  canPlaceHgTileAt,
  getRotatedEdges,
  rotateAnchor,
  type CarcassonneHgState,
} from "./index";

function makeSeats(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    seatNo: i + 1,
    actorId: `bot-${i + 1}`,
    displayName: `Bộ lạc ${i + 1}`,
    isBot: true,
    joinedAtMs: 1,
  }));
}

function makeRng(seed = 123456) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe("Carcassonne: Hunters & Gatherers cartridge", () => {
  it("contains exact 95 valid tiles (78 regular + 1 start + 16 menhir) with consistent edges & corners", () => {
    expect(HG_TILE_TEMPLATES.length).toBe(95);
    expect(HG_REGULAR_TILES.length).toBe(78);
    expect(HG_MENHIR_TILES.length).toBe(16);
    expect(HG_START_TILE.isStart).toBe(true);
    expect(HG_START_TILE.code).toBe("HG_START");

    const seenCoords = new Set<string>();
    const dirCorners: Record<number, [number, number]> = {
      0: [0, 1],
      1: [2, 3],
      2: [4, 5],
      3: [6, 7],
    };

    for (const tpl of HG_TILE_TEMPLATES) {
      expect(tpl.edges.length).toBe(4);
      const coord = `${tpl.atlasRow},${tpl.atlasCol}`;
      expect(seenCoords.has(coord)).toBe(false);
      seenCoords.add(coord);

      const forestEdges = tpl.forests.flatMap((f) => f.edges).sort();
      const expectedForestEdges = tpl.edges
        .map((e, i) => (e === "forest" ? i : -1))
        .filter((i) => i >= 0)
        .sort();
      expect(forestEdges, `Forest edges mismatch on ${tpl.code}`).toEqual(
        expectedForestEdges
      );

      const riverEdges = tpl.rivers.flatMap((r) => r.edges).sort();
      const expectedRiverEdges = tpl.edges
        .map((e, i) => (e === "river" ? i : -1))
        .filter((i) => i >= 0)
        .sort();
      expect(riverEdges, `River edges mismatch on ${tpl.code}`).toEqual(
        expectedRiverEdges
      );

      const expectedCorners = tpl.edges
        .flatMap((e, d) => (e === "forest" ? [] : dirCorners[d]))
        .sort((a, b) => a - b);
      const actualCorners = tpl.meadows
        .flatMap((m) => m.fieldCorners)
        .sort((a, b) => a - b);
      expect(actualCorners, `Meadow corners mismatch on ${tpl.code}`).toEqual(
        expectedCorners
      );
    }
  });

  it("initializes 2-5 player game with Start Tile at (0,0), 6 tribe members & 3 huts each", () => {
    for (const count of [2, 3, 5]) {
      const res = carcassonneHgCartridge.createInitialState({
        seats: makeSeats(count),
        config: {
          enableMenhirTiles: true,
          enableHuts: true,
          enableHunters: true,
        },
        nowMs: 1000,
        rng: makeRng(42),
      });
      const state = res.state;

      expect(state.seats.length).toBe(count);
      for (const s of state.seats) {
        expect(s.tribeLeft).toBe(6);
        expect(s.hutsLeft).toBe(3);
        expect(s.score).toBe(0);
      }
      expect(state.deck.length).toBe(78);
      expect(state.menhirDeck.length).toBe(16);
      expect(state.board[hgCoordKey(0, 0)]?.templateCode).toBe("HG_START");
      expect(state.step).toBe("DrawTileStep");
    }
  });

  it("scores completed forest with Menhir, returns tribe member, and triggers 1 Menhir bonus turn", () => {
    // HG_START has E(1) & S(2) forest with 1 menhir!
    // HG_7_7 has edges ["meadow", "forest", "meadow", "meadow"] (1 forest cap at E=1).
    const capTpl = HG_TILE_MAP["HG_7_7"];
    expect(capTpl).toBeDefined();

    let state = carcassonneHgCartridge.createInitialState({
      seats: makeSeats(2),
      config: { enableMenhirTiles: true, enableHuts: true, enableHunters: true },
      nowMs: 1,
      rng: makeRng(7),
    }).state;

    // Turn 1 (Seat 1): close East edge (1,0) of HG_START's forest with HG_7_7 rotated to W(3) = (4 + 3 - 1) % 4 = 2
    state = carcassonneHgCartridge.reduce({
      state,
      command: { type: "DRAW_TILE" },
      actorSeatNo: 1,
      nowMs: 2,
    }).state;
    state = { ...state, currentTile: { templateCode: "HG_7_7", isMenhir: false } };
    state = carcassonneHgCartridge.reduce({
      state,
      command: { type: "PLACE_TILE", x: 1, y: 0, rotation: 2 },
      actorSeatNo: 1,
      nowMs: 3,
    }).state;
    const midView = carcassonneHgCartridge.projectView({
      state,
      viewerSeatNo: 1,
    });
    const forestOpt = midView.validPieceOptions.find(
      (o) => o.featureId === capTpl.forests[0].id
    );
    expect(forestOpt).toBeDefined();
    expect(forestOpt!.anchor).toEqual(rotateAnchor(capTpl.forests[0].anchor, 2));

    state = carcassonneHgCartridge.reduce({
      state,
      command: {
        type: "PLACE_PIECE",
        featureId: capTpl.forests[0].id,
        pieceType: "tribe",
      },
      actorSeatNo: 1,
      nowMs: 4,
    }).state;
    expect(state.seats[0].tribeLeft).toBe(5);
    expect(state.activeSeatNo).toBe(2);

    // Turn 2 (Seat 2): close South edge (0,1) of HG_START's forest with HG_7_7 rotated to N(0) = (4 + 0 - 1) % 4 = 3
    state = carcassonneHgCartridge.reduce({
      state,
      command: { type: "DRAW_TILE" },
      actorSeatNo: 2,
      nowMs: 5,
    }).state;
    state = { ...state, currentTile: { templateCode: "HG_7_7", isMenhir: false } };
    state = carcassonneHgCartridge.reduce({
      state,
      command: { type: "PLACE_TILE", x: 0, y: 1, rotation: 3 },
      actorSeatNo: 2,
      nowMs: 6,
    }).state;
    state = carcassonneHgCartridge.reduce({
      state,
      command: { type: "SKIP_PIECE" },
      actorSeatNo: 2,
      nowMs: 7,
    }).state;

    // Completed 3-tile forest (6 pts to Seat 1), Tribe Member returned (tribeLeft=6), Menhir triggers bonus Menhir draw for Seat 2!
    expect(state.seats[0].score).toBe(6);
    expect(state.seats[0].scoreBreakdown.forests).toBe(6);
    expect(state.seats[0].tribeLeft).toBe(6);
    expect(state.activeSeatNo).toBe(2);
    expect(state.currentTile?.isMenhir).toBe(true);
    expect(state.step).toBe("PlaceTileStep");
  });

  it("supports Shaman recall during PlaceMeepleStep on Shaman tile", () => {
    const shamanTpl = HG_TILE_TEMPLATES.find((t) => t.special === "shaman");
    expect(shamanTpl).toBeDefined();

    let state = carcassonneHgCartridge.createInitialState({
      seats: makeSeats(2),
      config: { enableMenhirTiles: true, enableHuts: true, enableHunters: true },
      nowMs: 1,
      rng: makeRng(9),
    }).state;

    const startTpl = HG_TILE_MAP["HG_START"];
    const meadowId = startTpl.meadows[0].id;
    state.board["0,0"].pieces.push({
      seatNo: 1,
      color: "blue",
      pieceType: "tribe",
      featureId: meadowId,
      featureKind: "meadow",
    });
    state.seats[0].tribeLeft = 5;

    state = carcassonneHgCartridge.reduce({
      state,
      command: { type: "DRAW_TILE" },
      actorSeatNo: 1,
      nowMs: 2,
    }).state;

    state = {
      ...state,
      currentTile: { templateCode: shamanTpl!.code, isMenhir: true },
    };

    let placed = false;
    outer: for (let d = 0; d < 4; d++) {
      const tx = [0, 1, 0, -1][d];
      const ty = [-1, 0, 1, 0][d];
      const opp = [2, 3, 0, 1][d];
      for (let rot = 0; rot < 4; rot++) {
        const rotatedEdge = shamanTpl!.edges[(4 + opp - rot) % 4];
        if (rotatedEdge === startTpl.edges[d]) {
          state = carcassonneHgCartridge.reduce({
            state,
            command: { type: "PLACE_TILE", x: tx, y: ty, rotation: rot },
            actorSeatNo: 1,
            nowMs: 3,
          }).state;
          placed = true;
          break outer;
        }
      }
    }
    expect(placed).toBe(true);

    const view = carcassonneHgCartridge.projectView({
      state,
      viewerSeatNo: 1,
    });
    expect(view.shamanActive).toBe(true);
    expect(view.shamanTargets.length).toBeGreaterThan(0);

    state = carcassonneHgCartridge.reduce({
      state,
      command: {
        type: "SHAMAN_RECALL",
        x: 0,
        y: 0,
        featureId: meadowId,
      },
      actorSeatNo: 1,
      nowMs: 4,
    }).state;

    expect(state.seats[0].tribeLeft).toBe(6);
    expect(state.board["0,0"].pieces.length).toBe(0);
    expect(state.shamanUsedThisTurn).toBe(true);
  });

  it("simulates a complete 2-player bot game to MatchOver cleanly with exact invariants", () => {
    let cur: CartridgeTransitionResult<CarcassonneHgState> =
      carcassonneHgCartridge.createInitialState({
        seats: makeSeats(2),
        config: {
          enableMenhirTiles: true,
          enableHuts: true,
          enableHunters: true,
        },
        nowMs: 1000,
        rng: makeRng(2025),
      });

    let guard = 0;
    while (!carcassonneHgCartridge.isMatchOver(cur.state) && guard < 200) {
      cur = carcassonneHgCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2],
        nowMs: 1000 + guard,
      });
      guard++;
    }

    const state = cur.state;
    expect(carcassonneHgCartridge.isMatchOver(state)).toBe(true);
    expect(state.step).toBe("MatchOver");
    expect(state.deck.length).toBe(0);
    expect(Object.keys(state.board).length).toBeGreaterThanOrEqual(60);
    expect(carcassonneHgCartridge.getWinningFaction(state)).toBeTruthy();

    for (const s of state.seats) {
      let onBoardTribe = 0;
      let onBoardHut = 0;
      for (const tile of Object.values(state.board)) {
        for (const p of tile.pieces) {
          if (p.seatNo === s.seatNo) {
            if (p.pieceType === "tribe") onBoardTribe++;
            if (p.pieceType === "hut") onBoardHut++;
          }
        }
      }
      expect(s.tribeLeft + onBoardTribe).toBe(6);
      expect(s.hutsLeft + onBoardHut).toBe(3);
      expect(s.score).toBe(
        s.scoreBreakdown.forests +
          s.scoreBreakdown.rivers +
          s.scoreBreakdown.bonuses +
          s.scoreBreakdown.huts +
          s.scoreBreakdown.hunters
      );
    }
  });

  it("simulates a complete 3-player bot game and produces valid EndGameScoringSteps", () => {
    let cur = carcassonneHgCartridge.createInitialState({
      seats: makeSeats(3),
      config: { enableMenhirTiles: true, enableHuts: true, enableHunters: true },
      nowMs: 1000,
      rng: makeRng(777),
    });

    let guard = 0;
    while (!carcassonneHgCartridge.isMatchOver(cur.state) && guard < 200) {
      cur = carcassonneHgCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2, 3],
        nowMs: 1000 + guard,
      });
      guard++;
    }

    const state = cur.state;
    expect(state.step).toBe("MatchOver");
    expect(Array.isArray(state.endGameScoringSteps)).toBe(true);
    for (const step of state.endGameScoringSteps) {
      expect(["hut", "meadow"]).toContain(step.kind);
      expect(step.tileCoords.length).toBeGreaterThan(0);
      expect(step.winnerSeatNos.length).toBeGreaterThan(0);
    }
  });

  it("matches sprite atlas edges, fish, menhirs, animals, and topology on audited tiles", () => {
    expect(HG_TILE_MAP["HG_0_3"].edges).toEqual(["river", "forest", "forest", "forest"]);
    expect(HG_TILE_MAP["HG_0_4"].edges).toEqual(["river", "river", "river", "river"]);
    expect(HG_TILE_MAP["HG_4_0"].edges).toEqual(["river", "forest", "river", "forest"]);
    expect(HG_TILE_MAP["HG_6_4"].edges).toEqual(["forest", "forest", "river", "meadow"]);
    expect(HG_TILE_MAP["HG_6_8"].edges).toEqual(["river", "forest", "river", "forest"]);
    expect(HG_TILE_MAP["HG_M_MUSH_FOREST"].edges).toEqual([
      "forest",
      "forest",
      "river",
      "forest",
    ]);

    // Screenshot regression: HG_4_0 rotated 270deg (rotation 3) has South="forest",
    // so it cannot legally sit directly north of HG_4_2 rotated 90deg (rotation 1, North="meadow").
    expect(getRotatedEdges("HG_4_0", 3)[2]).toBe("forest");
    expect(getRotatedEdges("HG_4_2", 1)[0]).toBe("meadow");
    const board = {
      "0,0": {
        x: 0,
        y: 0,
        templateCode: "HG_4_2",
        rotation: 1,
        isMenhir: false,
        pieces: [],
      },
    };
    expect(
      canPlaceHgTileAt(board, { templateCode: "HG_4_0", isMenhir: false }, 0, -1, 3)
    ).toBe(false);

    // Lake fish counts
    expect(HG_TILE_MAP["HG_3_3"].lakes[0].fish).toBe(3);
    expect(HG_TILE_MAP["HG_M_8_9"].lakes[0].fish).toBe(3);

    // Animals on audited tiles
    expect(HG_TILE_MAP["HG_0_1"].meadows.find((m) => m.id === "f0")?.deer).toBe(0);
    expect(HG_TILE_MAP["HG_0_1"].meadows.find((m) => m.id === "f1")?.deer).toBe(1);
    expect(HG_TILE_MAP["HG_1_6"].meadows.find((m) => m.id === "f0")?.aurochs).toBe(0);
    expect(HG_TILE_MAP["HG_1_6"].meadows.find((m) => m.id === "f1")?.aurochs).toBe(1);
    expect(
      HG_TILE_MAP["HG_4_6"].meadows.reduce(
        (sum, m) => sum + m.deer + m.aurochs + m.mammoth + m.tiger,
        0
      )
    ).toBe(0);
    expect(
      HG_TILE_MAP["HG_5_5"].meadows.reduce(
        (sum, m) => sum + m.deer + m.aurochs + m.mammoth + m.tiger,
        0
      )
    ).toBe(0);
    expect(HG_TILE_MAP["HG_0_4"].meadows.filter((m) => m.deer === 1).length).toBe(2);

    // Forest splits, capped springs, and menhirs
    const hg50 = HG_TILE_MAP["HG_5_0"];
    expect(hg50.forests.length).toBe(1);
    expect(hg50.forests[0].edges).toEqual([1, 3]);
    expect(hg50.forests[0].menhirs).toBe(1);
    expect(hg50.lakes).toHaveLength(1);
    expect(hg50.lakes[0].fish).toBe(2);
    expect(hg50.rivers.find((r) => r.edges.includes(0))).toMatchObject({
      capped: true,
      lakeId: undefined,
    });
    expect(hg50.rivers.find((r) => r.edges.includes(2))).toMatchObject({
      capped: true,
      lakeId: "l0",
    });

    const hg51 = HG_TILE_MAP["HG_5_1"];
    expect(hg51.rivers.length).toBe(2);
    expect(hg51.rivers.every((r) => r.capped && r.edges.length === 1)).toBe(true);

    expect(HG_TILE_MAP["HG_2_5"].forests.length).toBe(2);
    expect(HG_TILE_MAP["HG_6_3"].forests.length).toBe(2);
    expect(HG_TILE_MAP["HG_5_6"].forests[0].menhirs).toBe(1);
    expect(HG_TILE_MAP["HG_4_9"].forests[0].menhirs).toBe(1);
    expect(HG_TILE_MAP["HG_5_3"].forests.every((f) => f.menhirs === 0)).toBe(true);

    // Global lake-river consistency & unique feature IDs per tile
    for (const tpl of HG_TILE_TEMPLATES) {
      const ids = [
        ...tpl.forests.map((f) => f.id),
        ...tpl.rivers.map((r) => r.id),
        ...tpl.lakes.map((l) => l.id),
        ...tpl.meadows.map((m) => m.id),
      ];
      expect(new Set(ids).size, `Duplicate feature id on ${tpl.code}`).toBe(ids.length);

      for (const lake of tpl.lakes) {
        const linkedEdges = tpl.rivers
          .filter((r) => r.lakeId === lake.id)
          .flatMap((r) => r.edges)
          .sort((a, b) => a - b);
        expect(linkedEdges, `Lake riverEdges mismatch on ${tpl.code}`).toEqual(
          [...lake.riverEdges].sort((a, b) => a - b)
        );
      }
    }
  });
});
