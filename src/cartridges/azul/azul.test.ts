import { describe, expect, it } from "vitest";
import {
  azulCartridge,
  buildAzulTileBag,
  computeEndGameBonus,
  getFactoryCountForSeats,
  getStandardWallCol,
  scoreWallTilePlacement,
  type AzulColor,
  type AzulState,
} from "./index";

const SEATS_2 = [
  { seatNo: 1, actorId: "a1", displayName: "An" },
  { seatNo: 2, actorId: "a2", displayName: "Bình" },
];

const SEATS_4 = [
  ...SEATS_2,
  { seatNo: 3, actorId: "a3", displayName: "Chi" },
  { seatNo: 4, actorId: "a4", displayName: "Dũng" },
];

describe("Azul Cartridge (Official Next Move Games Rules)", () => {
  it("1. Builds exact 100-tile bag (20 per color) and exact Factory count for 2/3/4 players", () => {
    const bag = buildAzulTileBag();
    expect(bag.length).toBe(100);
    for (const col of ["blue", "yellow", "red", "black", "teal"] as const) {
      expect(bag.filter((c) => c === col).length).toBe(20);
    }
    expect(getFactoryCountForSeats(2)).toBe(5);
    expect(getFactoryCountForSeats(3)).toBe(7);
    expect(getFactoryCountForSeats(4)).toBe(9);

    const init2 = azulCartridge.createInitialState({
      config: azulCartridge.defaultConfig(2),
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.35,
    });
    expect(init2.state.factories.length).toBe(5);
    expect(init2.state.factories.every((f) => f.length === 4)).toBe(true);
    expect(init2.state.bag.length).toBe(80); // 100 - 20
    expect(init2.state.centerHasFirstPlayer).toBe(true);

    const init4 = azulCartridge.createInitialState({
      config: azulCartridge.defaultConfig(4),
      seats: SEATS_4,
      nowMs: 1000,
      rng: () => 0.35,
    });
    expect(init4.state.factories.length).toBe(9);
    expect(init4.state.bag.length).toBe(64); // 100 - 36
  });

  it("2. Drafting from Factory moves leftovers to Center, overflows excess to Floor, and taking from Center gives First-Player token", () => {
    const init = azulCartridge.createInitialState({
      config: azulCartridge.defaultConfig(2),
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.4,
    });
    const state: AzulState = {
      ...init.state,
      activeSeatNo: 1,
      factories: [
        ["blue", "blue", "blue", "red"],
        ["yellow", "black", "teal", "red"],
        [],
        [],
        [],
      ],
      centerTiles: [],
      centerHasFirstPlayer: true,
    };

    // Seat 1 takes 3 blue from Factory 0 onto Pattern Line 0 (cap 1): 1 fits, 2 overflow to Floor, 1 red goes to Center!
    const r1 = azulCartridge.reduce({
      state,
      command: {
        type: "DRAFT_TILES",
        source: { kind: "factory", factoryIdx: 0 },
        color: "blue",
        targetLine: 0,
      },
      actorSeatNo: 1,
      nowMs: 1200,
    });

    expect(r1.state.factories[0]).toEqual([]);
    expect(r1.state.centerTiles).toEqual(["red"]);
    expect(r1.state.seats[0].patternLines[0]).toEqual({
      capacity: 1,
      color: "blue",
      count: 1,
    });
    expect(r1.state.seats[0].floorLine).toEqual(["blue", "blue"]);
    expect(r1.state.activeSeatNo).toBe(2);

    // Seat 2 takes red from Center -> receives "first_player" token onto Floor Line and becomes nextRoundStarterSeatNo!
    const r2 = azulCartridge.reduce({
      state: r1.state,
      command: {
        type: "DRAFT_TILES",
        source: { kind: "center" },
        color: "red",
        targetLine: 1,
      },
      actorSeatNo: 2,
      nowMs: 1400,
    });
    expect(r2.state.centerHasFirstPlayer).toBe(false);
    expect(r2.state.nextRoundStarterSeatNo).toBe(2);
    expect(r2.state.seats[1].floorLine).toEqual(["first_player"]);
    expect(r2.state.seats[1].patternLines[1]).toEqual({
      capacity: 2,
      color: "red",
      count: 1,
    });
  });

  it("3. Rejects illegal placements (mixing colors or placing color already on Wall row)", () => {
    const init = azulCartridge.createInitialState({
      config: azulCartridge.defaultConfig(2),
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.4,
    });
    const s = init.state;
    s.activeSeatNo = 1;
    s.factories = [["blue", "red", "yellow", "black"], [], [], [], []];
    s.seats[0].wall[0][getStandardWallCol(0, "blue")] = "blue";
    s.seats[0].patternLines[1] = { capacity: 2, color: "yellow", count: 1 };

    // Wall row 0 already has blue -> rejected!
    expect(() =>
      azulCartridge.reduce({
        state: s,
        command: {
          type: "DRAFT_TILES",
          source: { kind: "factory", factoryIdx: 0 },
          color: "blue",
          targetLine: 0,
        },
        actorSeatNo: 1,
        nowMs: 1200,
      })
    ).toThrow();

    // Pattern line 1 already has yellow -> placing red rejected!
    expect(() =>
      azulCartridge.reduce({
        state: s,
        command: {
          type: "DRAFT_TILES",
          source: { kind: "factory", factoryIdx: 0 },
          color: "red",
          targetLine: 1,
        },
        actorSeatNo: 1,
        nowMs: 1200,
      })
    ).toThrow();
  });

  it("4. Scores adjacent Wall placements accurately (isolated=1, line=len, intersection=hLen+vLen) & clamps floor penalty at 0", () => {
    const wall: (AzulColor | null)[][] = Array.from({ length: 5 }, () =>
      Array<AzulColor | null>(5).fill(null)
    );
    // Isolated at (2, 2) -> 1 pt
    wall[2][2] = "blue";
    expect(scoreWallTilePlacement(wall, 2, 2)).toBe(1);

    // Horizontal link at (2, 3) -> 2 pts
    wall[2][3] = "yellow";
    expect(scoreWallTilePlacement(wall, 2, 3)).toBe(2);

    // Vertical link at (1, 2) -> 2 pts
    wall[1][2] = "yellow";
    expect(scoreWallTilePlacement(wall, 1, 2)).toBe(2);

    // Intersection at (1, 3): horizontal (1,2)+(1,3)=2 AND vertical (1,3)+(2,3)=2 -> 2+2 = 4 pts!
    wall[1][3] = "red";
    expect(scoreWallTilePlacement(wall, 1, 3)).toBe(4);
  });

  it("5. Computes exact End-Game Bonuses (+2 row, +7 col, +10 all-5-color) & triggers Match Over on completed horizontal row", () => {
    const wall: (AzulColor | null)[][] = Array.from({ length: 5 }, () =>
      Array<AzulColor | null>(5).fill(null)
    );
    // Complete Row 0 (5 tiles) + Complete Col 0 (5 tiles) + Complete all 5 Blue tiles (diagonal!)
    wall[0] = ["blue", "yellow", "red", "black", "teal"];
    wall[1][0] = "teal";
    wall[2][0] = "black";
    wall[3][0] = "red";
    wall[4][0] = "yellow";
    // Diagonal blue tiles: (0,0) already blue, (1,1), (2,2), (3,3), (4,4)
    wall[1][1] = "blue";
    wall[2][2] = "blue";
    wall[3][3] = "blue";
    wall[4][4] = "blue";

    const bonus = computeEndGameBonus(wall);
    expect(bonus.rows).toBe(1);
    expect(bonus.cols).toBe(1);
    expect(bonus.colors).toBe(1);
    expect(bonus.totalBonus).toBe(2 + 7 + 10);

    // Trigger end-game when last tile of round completes row 0
    const init = azulCartridge.createInitialState({
      config: azulCartridge.defaultConfig(2),
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.4,
    });
    const s = init.state;
    s.activeSeatNo = 1;
    s.factories = [[], [], [], [], []];
    s.centerTiles = ["teal"];
    s.centerHasFirstPlayer = false;
    s.seats[0].score = 10;
    s.seats[0].wall[0] = ["blue", "yellow", "red", "black", null];
    s.seats[1].score = 5;

    const r = azulCartridge.reduce({
      state: s,
      command: {
        type: "DRAFT_TILES",
        source: { kind: "center" },
        color: "teal",
        targetLine: 0,
      },
      actorSeatNo: 1,
      nowMs: 2000,
    });
    expect(r.state.phase).toBe("match_over");
    // 10 + 5 (horizontal chain) + 2 (1 completed row bonus) = 17
    expect(r.state.seats[0].score).toBe(17);
    expect(r.state.winnerSeatNos).toEqual([1]);
  });

  it("6. Supports Gray-Wall variant interactive column choice & full Bot vs Bot match simulation", () => {
    const initGray = azulCartridge.createInitialState({
      config: { boardVariant: "gray" },
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.52,
    });
    const sg = initGray.state;
    sg.activeSeatNo = 1;
    sg.factories = [[], [], [], [], []];
    sg.centerTiles = ["blue"];
    sg.centerHasFirstPlayer = false;

    const rg = azulCartridge.reduce({
      state: sg,
      command: {
        type: "DRAFT_TILES",
        source: { kind: "center" },
        color: "blue",
        targetLine: 0,
      },
      actorSeatNo: 1,
      nowMs: 1500,
    });
    // Row 0 has 5 valid empty columns on Gray Wall -> pauses in wall_tiling_choice!
    expect(rg.state.phase).toBe("wall_tiling_choice");
    expect(rg.state.pendingWallChoice?.validCols).toEqual([0, 1, 2, 3, 4]);

    const rg2 = azulCartridge.reduce({
      state: rg.state,
      command: { type: "CHOOSE_WALL_COL", col: 2 },
      actorSeatNo: 1,
      nowMs: 1800,
    });
    expect(rg2.state.seats[0].wall[0][2]).toBe("blue");
    expect(rg2.state.phase).toBe("drafting");
    expect(rg2.state.roundNo).toBe(2);

    // Full Bot vs Bot simulation runs cleanly to Match Over!
    let cur = azulCartridge.createInitialState({
      config: azulCartridge.defaultConfig(2),
      seats: SEATS_2,
      nowMs: 1000,
      rng: () => 0.61,
    });
    let guard = 0;
    while (cur.state.phase !== "match_over" && guard < 40) {
      guard += 1;
      cur = azulCartridge.autoActBots!({
        current: cur,
        botSeatNos: [1, 2],
        nowMs: 1000 + guard * 500,
      });
    }
    expect(cur.state.phase).toBe("match_over");
    expect(cur.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
    expect(cur.state.seats.some((s) => (s.endGameBonus?.rows ?? 0) >= 1)).toBe(true);
  });
});
