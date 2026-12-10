import { describe, expect, it } from "vitest";
import {
  canPlaceDieOnSlot,
  skyTeamCartridge,
  type SkyTeamState,
} from "./index";

const SEATS = [
  { seatNo: 0, actorId: "a1", displayName: "Cơ trưởng An" },
  { seatNo: 1, actorId: "a2", displayName: "Cơ phó Bình" },
];

function startPlacementMatch(seed = 0.42): SkyTeamState {
  const init = skyTeamCartridge.createInitialState({
    config: skyTeamCartridge.defaultConfig(2),
    seats: SEATS,
    nowMs: 1000,
    rng: () => seed,
  });
  let state = init.state;
  state = skyTeamCartridge.reduce({
    state,
    command: { type: "READY_TO_ROLL" },
    actorSeatNo: 0,
    nowMs: 1001,
  }).state;
  state = skyTeamCartridge.reduce({
    state,
    command: { type: "READY_TO_ROLL" },
    actorSeatNo: 1,
    nowMs: 1002,
  }).state;
  return state;
}

describe("skyTeamCartridge", () => {
  it("starts in BriefingStep with open chat and locks chat during PlacementStep", () => {
    const init = skyTeamCartridge.createInitialState({
      config: skyTeamCartridge.defaultConfig(2),
      seats: SEATS,
      nowMs: 1000,
      rng: () => 0.25,
    });

    expect(init.state.step).toBe("BriefingStep");
    expect(init.state.altitude).toBe(6);
    expect(init.state.rerollTokens).toBe(1);
    expect(
      skyTeamCartridge.resolveChannels({ state: init.state, viewerSeatNo: 0 })[0]
        .canWrite
    ).toBe(true);

    const placing = startPlacementMatch();
    expect(placing.step).toBe("PlacementStep");
    expect(
      skyTeamCartridge.resolveChannels({ state: placing, viewerSeatNo: 0 })[0]
        .canWrite
    ).toBe(false);

    // Hidden dice projection: viewer 0 sees own 4 dice, partner's 4 dice are null
    const view0 = skyTeamCartridge.projectView({
      state: placing,
      viewerSeatNo: 0,
    });
    expect(view0.seats[0].dice.every((d) => typeof d === "number")).toBe(true);
    expect(view0.seats[1].dice.every((d) => d === null)).toBe(true);
  });

  it("enforces sequential Flaps & Brakes, unordered Landing Gear, and mandatory Axis/Engine slots", () => {
    const base = startPlacementMatch();
    // Inject deterministic dice for testing rules
    let state: SkyTeamState = {
      ...base,
      activeSeatNo: 0,
      seats: [
        { ...base.seats[0], dice: [1, 2, 4, 6] },
        { ...base.seats[1], dice: [1, 2, 3, 5] },
      ],
    };

    // Pilot cannot activate brake_4 before brake_2
    expect(
      canPlaceDieOnSlot({
        state,
        seatNo: 0,
        dieIndex: 2, // value 4
        slotId: "brake_4",
      }).valid
    ).toBe(false);

    // Pilot CAN activate gear_56 first (Landing Gear is unordered)
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 3, slotId: "gear_56" }, // value 6
      actorSeatNo: 0,
      nowMs: 2000,
    }).state;
    expect(state.switches.gear_56).toBe(true);
    expect(state.blueMarker).toBe(5);
    expect(state.activeSeatNo).toBe(1);

    // Co-pilot cannot activate flap_23 before flap_12
    expect(
      canPlaceDieOnSlot({
        state,
        seatNo: 1,
        dieIndex: 2, // value 3
        slotId: "flap_23",
      }).valid
    ).toBe(false);

    // Co-pilot activates flap_12 with die value 1
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "flap_12" },
      actorSeatNo: 1,
      nowMs: 2001,
    }).state;
    expect(state.switches.flap_12).toBe(true);
    expect(state.orangeMarker).toBe(9);

    // Pilot places brake_2 (now has 2 dice left, and both axis_pilot & engine_pilot are still empty!)
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "brake_2" }, // value 2
      actorSeatNo: 0,
      nowMs: 2002,
    }).state;
    expect(state.brakeLevel).toBe(2);

    // Co-pilot places coffee_1
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "coffee_1" },
      actorSeatNo: 1,
      nowMs: 2003,
    }).state;
    expect(state.coffeeTokens).toBe(1);

    // Now Pilot has 2 dice left and 2 missing mandatory slots (axis_pilot, engine_pilot) -> cannot place on radio_pilot!
    expect(
      canPlaceDieOnSlot({
        state,
        seatNo: 0,
        dieIndex: 0,
        slotId: "radio_pilot",
      }).valid
    ).toBe(false);
    expect(
      canPlaceDieOnSlot({
        state,
        seatNo: 0,
        dieIndex: 0,
        slotId: "axis_pilot",
      }).valid
    ).toBe(true);
  });

  it("supports Coffee adjustment and Reroll token usage", () => {
    const base = startPlacementMatch();
    let state: SkyTeamState = {
      ...base,
      coffeeTokens: 2,
      rerollTokens: 1,
      activeSeatNo: 0,
      seats: [
        { ...base.seats[0], dice: [1, 3, 3, 5] },
        { ...base.seats[1], dice: [2, 3, 4, 5] },
      ],
    };

    // Pilot adjusts die 3 -> 2 using -1 coffee to activate brake_2
    state = skyTeamCartridge.reduce({
      state,
      command: {
        type: "PLACE_DIE",
        dieIndex: 1,
        slotId: "brake_2",
        coffeeDelta: -1,
      },
      actorSeatNo: 0,
      nowMs: 3000,
    }).state;
    expect(state.switches.brake_2).toBe(true);
    expect(state.coffeeTokens).toBe(1);
    expect(state.brakeLevel).toBe(2);

    // Co-pilot uses Reroll token on 2 dice
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "USE_REROLL", dieIndices: [0, 3] },
      actorSeatNo: 1,
      nowMs: 3001,
    }).state;
    expect(state.rerollTokens).toBe(0);
    expect(state.seats[1].dice.length).toBe(4);
  });

  it("triggers immediate defeat on extreme Axis tilt (>= 3)", () => {
    const base = startPlacementMatch();
    let state: SkyTeamState = {
      ...base,
      axis: 0,
      activeSeatNo: 0,
      seats: [
        { ...base.seats[0], dice: [1, 2, 3, 4] },
        { ...base.seats[1], dice: [6, 5, 4, 3] },
      ],
    };

    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "axis_pilot" }, // 1
      actorSeatNo: 0,
      nowMs: 4000,
    }).state;

    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "axis_copilot" }, // 6 -> delta +5!
      actorSeatNo: 1,
      nowMs: 4001,
    }).state;

    expect(state.step).toBe("MatchOver");
    expect(state.outcome).toBe("defeat");
    expect(skyTeamCartridge.isMatchOver(state)).toBe(true);
  });

  it("achieves Victory on a clean 0 ft Landing Round", () => {
    const base = startPlacementMatch();
    const airportIdx = base.traffic.length - 1;
    let state: SkyTeamState = {
      ...base,
      roundNumber: 7,
      altitude: 0,
      approachPos: airportIdx,
      traffic: base.traffic.map((_, i) => (i === airportIdx ? 1 : 0)), // 1 plane left on runway
      axis: 0,
      blueMarker: 7,
      orangeMarker: 12,
      brakeLevel: 6,
      switches: {
        gear_12: true,
        gear_34: true,
        gear_56: true,
        flap_12: true,
        flap_23: true,
        flap_45: true,
        flap_56: true,
        brake_2: true,
        brake_4: true,
        brake_6: true,
      },
      activeSeatNo: 0,
      seats: [
        { ...base.seats[0], dice: [1, 2, 3, 4] },
        { ...base.seats[1], dice: [2, 3, 4, 5] },
      ],
    };

    // Turn 1 (Pilot): Radio 1 clears the last plane on the Airport runway
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "radio_pilot" }, // 1
      actorSeatNo: 0,
      nowMs: 5000,
    }).state;
    expect(state.traffic[airportIdx]).toBe(0);

    // Turn 2 (Co-pilot): Coffee with 5
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 3, slotId: "coffee_1" },
      actorSeatNo: 1,
      nowMs: 5001,
    }).state;

    // Turn 3 (Pilot): Coffee with 4
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 2, slotId: "coffee_2" },
      actorSeatNo: 0,
      nowMs: 5002,
    }).state;

    // Turn 4 (Co-pilot): Coffee with 4
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 2, slotId: "coffee_3" },
      actorSeatNo: 1,
      nowMs: 5003,
    }).state;

    // Turn 5 (Pilot): Axis 3
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "axis_pilot" }, // 3
      actorSeatNo: 0,
      nowMs: 5004,
    }).state;

    // Turn 6 (Co-pilot): Axis 3 -> level 0!
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "axis_copilot" }, // 3
      actorSeatNo: 1,
      nowMs: 5005,
    }).state;
    expect(state.axis).toBe(0);

    // Turn 7 (Pilot): Engine 2
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "engine_pilot" }, // 2
      actorSeatNo: 0,
      nowMs: 5006,
    }).state;

    // Turn 8 (Co-pilot): Engine 2 -> sum 4 <= brake 6 -> VICTORY!
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "engine_copilot" }, // 2
      actorSeatNo: 1,
      nowMs: 5007,
    }).state;

    expect(state.step).toBe("MatchOver");
    expect(state.outcome).toBe("victory");
    expect(skyTeamCartridge.getWinningFaction(state)).toContain("Thắng");
  });

  it("autoActBots plays cleanly for a Bot partner", () => {
    const init = skyTeamCartridge.createInitialState({
      config: skyTeamCartridge.defaultConfig(2),
      seats: SEATS,
      nowMs: 1000,
      rng: () => 0.61,
    });

    // Both bots play automatically from start to finish without throwing
    const res = skyTeamCartridge.autoActBots!({
      current: init,
      botSeatNos: [0, 1],
      nowMs: 1100,
    });

    expect(res.state.actionSeq).toBeGreaterThan(2);
    expect(res.events).toEqual([]);
  });

  it("allows manual Coffee ±1 adjustments on Axis, Engine, and Radio slots", () => {
    const base = startPlacementMatch();
    let state: SkyTeamState = {
      ...base,
      coffeeTokens: 2,
      activeSeatNo: 0,
      traffic: [0, 0, 1, 0, 0, 0, 0],
      blueMarker: 4,
      orangeMarker: 8,
      seats: [
        { ...base.seats[0], dice: [1, 2, 4, 6] },
        { ...base.seats[1], dice: [3, 4, 5, 6] },
      ],
    };

    // Pilot places 2 + 1 = 3 on radio_pilot to clear traffic[2]
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "radio_pilot", coffeeDelta: 1 },
      actorSeatNo: 0,
      nowMs: 6000,
    }).state;
    expect(state.traffic[2]).toBe(0);
    expect(state.coffeeTokens).toBe(1);

    // Co-pilot places 3 on axis_copilot
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "axis_copilot" },
      actorSeatNo: 1,
      nowMs: 6001,
    }).state;

    // Pilot adjusts 4 -> 3 using -1 coffee on axis_pilot to keep axis at 0
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "axis_pilot", coffeeDelta: -1 },
      actorSeatNo: 0,
      nowMs: 6002,
    }).state;
    expect(state.axis).toBe(0);
    expect(state.coffeeTokens).toBe(0);
  });

  it("applies Wind, Intern, and Fuel expansion module rules accurately", () => {
    const init = skyTeamCartridge.createInitialState({
      config: {
        airportId: "montreal",
        swapRoles: false,
        enableWindModule: true,
        enableInternModule: true,
        enableFuelModule: true,
      },
      seats: SEATS,
      nowMs: 1000,
      rng: () => 0.35,
    });
    expect(init.state.windEnabled).toBe(true);
    expect(init.state.internEnabled).toBe(true);
    expect(init.state.fuelEnabled).toBe(true);
    expect(init.state.fuelLevel).toBe(20);

    // Preserve initial briefing context when 1 player readies up first
    const oneReady = skyTeamCartridge.reduce({
      state: init.state,
      command: { type: "READY_TO_ROLL" },
      actorSeatNo: 1,
      nowMs: 1001,
    }).state;
    expect(oneReady.step).toBe("BriefingStep");
    expect(oneReady.lastActionSummaryVi).toContain("YUL");
    expect(oneReady.lastActionSummaryVi).toContain("Cơ phó Bình đã sẵn sàng");

    const base = skyTeamCartridge.reduce({
      state: oneReady,
      command: { type: "READY_TO_ROLL" },
      actorSeatNo: 0,
      nowMs: 1002,
    }).state;

    // Test windIndex=1 -> rotates by -1 -> windIndex=0 (SKY_TEAM_WIND_RING[0] === +3 wind)
    // Engine speed = 3 + 5 + 3 = 11 > orangeMarker(8) -> 2 steps!
    // Also test fuel consumption at end of round (-4 fuel when die 4 placed)
    let state: SkyTeamState = {
      ...base,
      windIndex: 1,
      fuelLevel: 10,
      activeSeatNo: 0,
      seats: [
        { ...base.seats[0], dice: [2, 3, 4, 4] },
        { ...base.seats[1], dice: [2, 3, 4, 5] },
      ],
    };

    // Place 2+2+2 moves: intern, fuel, axis, engine
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "intern_pilot" },
      actorSeatNo: 0,
      nowMs: 7000,
    }).state;
    expect(state.internTrained[0]).toBe(true);

    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 2, slotId: "fuel_leak" }, // value 4
      actorSeatNo: 1,
      nowMs: 7001,
    }).state;
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "axis_pilot" }, // 4
      actorSeatNo: 0,
      nowMs: 7002,
    }).state;
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "axis_copilot" }, // 3 -> delta -1
      actorSeatNo: 1,
      nowMs: 7003,
    }).state;
    expect(state.axis).toBe(-1);
    expect(state.windIndex).toBe(0); // rotated by -1 (SKY_TEAM_WIND_RING[0] = +3)

    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 1, slotId: "coffee_1" },
      actorSeatNo: 0,
      nowMs: 7004,
    }).state;
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "intern_copilot" },
      actorSeatNo: 1,
      nowMs: 7005,
    }).state;
    expect(state.internTrained[5]).toBe(true);

    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "engine_pilot" }, // 3
      actorSeatNo: 0,
      nowMs: 7006,
    }).state;
    state = skyTeamCartridge.reduce({
      state,
      command: { type: "PLACE_DIE", dieIndex: 0, slotId: "engine_copilot" }, // 5 -> 3+5+(+3 wind)=11 > 8 -> 2 steps!
      actorSeatNo: 1,
      nowMs: 7007,
    }).state;

    expect(state.approachPos).toBe(2);
    expect(state.fuelLevel).toBe(6); // 10 - 4

    // Final landing at 0 ft fails if Intern is incomplete (< 6/6)
    const airportIdx = state.traffic.length - 1;
    let landingState: SkyTeamState = {
      ...state,
      step: "PlacementStep",
      altitude: 0,
      approachPos: airportIdx,
      traffic: state.traffic.map(() => 0),
      axis: 0,
      brakeLevel: 6,
      blueMarker: 7,
      orangeMarker: 12,
      fuelEnabled: false,
      roundPlacements: {},
      axisResolvedThisRound: false,
      enginesResolvedThisRound: false,
      switches: {
        gear_12: true,
        gear_34: true,
        gear_56: true,
        flap_12: true,
        flap_23: true,
        flap_45: true,
        flap_56: true,
        brake_2: true,
        brake_4: true,
        brake_6: true,
      },
      activeSeatNo: 0,
      seats: [
        { ...state.seats[0], dice: [3, 3, 2, 2] },
        { ...state.seats[1], dice: [3, 3, 2, 2] },
      ],
    };
    const seq: Array<[number, SkyTeamState["seats"][number]["role"] extends never ? never : Parameters<typeof skyTeamCartridge.reduce>[0]["command"]]> = [
      [0, { type: "PLACE_DIE", dieIndex: 0, slotId: "axis_pilot" }],
      [1, { type: "PLACE_DIE", dieIndex: 0, slotId: "axis_copilot" }],
      [0, { type: "PLACE_DIE", dieIndex: 0, slotId: "radio_pilot" }],
      [1, { type: "PLACE_DIE", dieIndex: 0, slotId: "radio_copilot_1" }],
      [0, { type: "PLACE_DIE", dieIndex: 0, slotId: "coffee_1" }],
      [1, { type: "PLACE_DIE", dieIndex: 0, slotId: "coffee_2" }],
      [0, { type: "PLACE_DIE", dieIndex: 0, slotId: "engine_pilot" }],
      [1, { type: "PLACE_DIE", dieIndex: 0, slotId: "engine_copilot" }],
    ];
    for (let i = 0; i < seq.length; i++) {
      landingState = skyTeamCartridge.reduce({
        state: landingState,
        command: seq[i][1],
        actorSeatNo: seq[i][0],
        nowMs: 8000 + i,
      }).state;
    }
    expect(landingState.step).toBe("MatchOver");
    expect(landingState.outcome).toBe("defeat");
    expect(landingState.outcomeReasonVi).toContain("Thực Tập Sinh");
  });

  it("upgraded Bot AI wins Montreal across seeded simulations without crashing", () => {
    let wins = 0;
    for (let s = 1; s <= 25; s++) {
      let cur = skyTeamCartridge.createInitialState({
        config: { airportId: "montreal", swapRoles: false },
        seats: SEATS,
        nowMs: 1000 + s,
        rng: () => ((s * 37) % 100) / 100 + 0.005,
      });
      let guard = 0;
      while (!skyTeamCartridge.isMatchOver(cur.state) && guard < 25) {
        cur = skyTeamCartridge.autoActBots!({
          current: cur,
          botSeatNos: [0, 1],
          nowMs: 2000 + guard,
        });
        guard++;
      }
      expect(skyTeamCartridge.isMatchOver(cur.state)).toBe(true);
      if (cur.state.outcome === "victory") wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(8);
  });
});
