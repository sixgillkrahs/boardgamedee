import { describe, expect, it } from "vitest";
import { ParticleSystem } from "@/canvas/engine";
import {
  computeEndGameMatchKey,
  createInitialEndGameTallyState,
  skipEndGameTally,
  startEndGameTally,
  stepEndGameTally,
} from "@/canvas/carcassonne-endgame-fx";
import {
  carcassonneCartridge,
  type CarcassonneState,
} from "@/cartridges/carcassonne";

const SEATS = [
  { seatNo: 0, actorId: "p1", displayName: "An" },
  { seatNo: 1, actorId: "p2", displayName: "Bình" },
];

function buildSampleMatchOverView() {
  const init = carcassonneCartridge.createInitialState({
    config: { enableRiver: false, enableAbbot: true, enableFarmers: true },
    seats: SEATS,
    nowMs: 2000,
    rng: () => 0.25,
  });

  // Seat 0: Monastery (B) at (0,1) with Abbot -> 3 tiles in 3x3 at end -> +3 pts
  let state: CarcassonneState = {
    ...init.state,
    activeSeatNo: 0,
    step: "PlaceTileStep",
    currentTile: { templateCode: "B", hasGarden: false },
  };
  state = carcassonneCartridge.reduce({
    state,
    command: { type: "PLACE_TILE", x: 0, y: 1, rotation: 0 },
    actorSeatNo: 0,
    nowMs: 2001,
  }).state;
  state = carcassonneCartridge.reduce({
    state,
    command: { type: "PLACE_MEEPLE", featureId: "m0", meepleType: "abbot" },
    actorSeatNo: 0,
    nowMs: 2002,
  }).state;

  // Seat 1: Incomplete Road (U) at (1,0) -> 2-tile road -> +2 pts
  state = {
    ...state,
    step: "PlaceTileStep",
    currentTile: { templateCode: "U", hasGarden: false },
  };
  state = carcassonneCartridge.reduce({
    state,
    command: { type: "PLACE_TILE", x: 1, y: 0, rotation: 1 },
    actorSeatNo: 1,
    nowMs: 2003,
  }).state;
  state = carcassonneCartridge.reduce({
    state,
    command: { type: "PLACE_MEEPLE", featureId: "r0", meepleType: "standard" },
    actorSeatNo: 1,
    nowMs: 2004,
  }).state;

  // Seat 0: Final tile E (rot 2) at (0,-1) closes 2-tile city, places Farmer on f0 -> +3 pts
  state = {
    ...state,
    step: "PlaceTileStep",
    deck: [],
    currentTile: { templateCode: "E", hasGarden: false },
  };
  state = carcassonneCartridge.reduce({
    state,
    command: { type: "PLACE_TILE", x: 0, y: -1, rotation: 2 },
    actorSeatNo: 0,
    nowMs: 2005,
  }).state;
  state = carcassonneCartridge.reduce({
    state,
    command: { type: "PLACE_MEEPLE", featureId: "f0", meepleType: "standard" },
    actorSeatNo: 0,
    nowMs: 2006,
  }).state;

  return carcassonneCartridge.projectView({ state, viewerSeatNo: 0 });
}

describe("carcassonne-endgame-fx", () => {
  it("steps through incomplete road, monastery, and farmer scoring with live score increments until summary", () => {
    const view = buildSampleMatchOverView();
    expect(view.step).toBe("MatchOver");
    expect(view.endGameScoringSteps.map((s) => s.kind)).toEqual([
      "road",
      "monastery",
      "field",
    ]);

    const tally = createInitialEndGameTallyState();
    const cam = { x: 0, y: 0, tileSize: 82 };
    const particles = new ParticleSystem();

    let now = 1000;
    startEndGameTally(tally, view, now, computeEndGameMatchKey(view), 100);

    // Starts at pre-endgame base scores (0 for both seats)
    expect(tally.phase).toBe("tallying");
    expect(tally.displayScores[0]).toBe(0);
    expect(tally.displayScores[1]).toBe(0);

    let sawFarmerBadge = false;
    let sawIncrementalScore = false;

    // Advance 60 FPS frames up to 12 seconds until summary completes
    for (let frame = 0; frame < 720; frame++) {
      now += 16.67;
      stepEndGameTally(tally, view, now, 0.01667, 1280, 720, cam, particles, false);

      if (tally.displayScores[0] > 0 && tally.displayScores[0] < view.seats[0].score) {
        sawIncrementalScore = true;
      }
      if (tally.subBadges.some((b) => b.text === "+3đ")) {
        sawFarmerBadge = true;
      }
      if (tally.phase === "summary") break;
    }

    expect(tally.phase).toBe("summary");
    expect(sawIncrementalScore).toBe(true);
    expect(sawFarmerBadge).toBe(true);
    expect(tally.displayScores[0]).toBe(view.seats[0].score);
    expect(tally.displayScores[1]).toBe(view.seats[1].score);
    expect(tally.countedMeepleKeys.size).toBe(3);
  });

  it("supports instant skip and clean replay back to tallying", () => {
    const view = buildSampleMatchOverView();
    const tally = createInitialEndGameTallyState();
    const key = computeEndGameMatchKey(view);

    startEndGameTally(tally, view, 500, key, 100);
    expect(tally.phase).toBe("tallying");
    expect(tally.displayScores[0]).toBe(0);

    skipEndGameTally(tally, view, 650, false);
    expect(tally.phase).toBe("summary");
    expect(tally.displayScores[0]).toBe(view.seats[0].score);
    expect(tally.displayScores[1]).toBe(view.seats[1].score);

    // Replay resets displayScores back to baseScores and restarts tallying
    startEndGameTally(tally, view, 900, key, 100);
    expect(tally.phase).toBe("tallying");
    expect(tally.stepIndex).toBe(0);
    expect(tally.displayScores[0]).toBe(0);
    expect(tally.displayScores[1]).toBe(0);
  });
});
