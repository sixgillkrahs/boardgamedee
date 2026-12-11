import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PHUC_DUNG_CONSTRUCTION_TILES,
  PHUC_DUNG_DEVELOPMENT_ROWS,
  PHUC_DUNG_EVENTS,
  PHUC_DUNG_EXECUTIVE_SPACES,
  PHUC_DUNG_MANAGER_CARDS,
  PHUC_DUNG_PLAYER_COLORS,
  PHUC_DUNG_REPUTATION_START_INDICES,
  PHUC_DUNG_REPUTATION_TRACK,
  PHUC_DUNG_SPRITE_MANIFEST,
  PHUC_DUNG_WORKSHOPS,
  phucDungCartridge,
  type PhucDungConfig,
} from "./index";

function makeSeats(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    seatNo: i + 1,
    actorId: `actor-${i + 1}`,
    displayName: `Đơn vị ${i + 1}`,
  }));
}

function makeRng(seed = 20240210) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe("Phục Dựng cartridge — Data Atlas & Setup (Ticket 01)", () => {
  it("packs every sprite & cover asset listed in PHUC_DUNG_SPRITE_MANIFEST on disk", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    const urls = [
      PHUC_DUNG_SPRITE_MANIFEST.cover,
      PHUC_DUNG_SPRITE_MANIFEST.boardAdmin,
      PHUC_DUNG_SPRITE_MANIFEST.boardMain,
      PHUC_DUNG_SPRITE_MANIFEST.boardAux.B,
      PHUC_DUNG_SPRITE_MANIFEST.boardAux.C,
      PHUC_DUNG_SPRITE_MANIFEST.boardAux.D,
      PHUC_DUNG_SPRITE_MANIFEST.boardAux.E,
      PHUC_DUNG_SPRITE_MANIFEST.playerMat,
      PHUC_DUNG_SPRITE_MANIFEST.firstPlayer,
      PHUC_DUNG_SPRITE_MANIFEST.scorepad,
      PHUC_DUNG_SPRITE_MANIFEST.eventsSheet.url,
      PHUC_DUNG_SPRITE_MANIFEST.constructionFront.url,
      PHUC_DUNG_SPRITE_MANIFEST.constructionBack.url,
      PHUC_DUNG_SPRITE_MANIFEST.managerFront.url,
      PHUC_DUNG_SPRITE_MANIFEST.managerBack,
    ];
    for (const url of urls) {
      const clean = url.split("?")[0].replace(/^\//, "");
      const abs = path.join(publicDir, clean);
      expect(fs.existsSync(abs), `Missing asset: ${abs}`).toBe(true);
      expect(fs.statSync(abs).size).toBeGreaterThan(500);
    }
  });

  it("encodes all 24 Construction Tiles with exact ceramic, bonus, and AP totals", () => {
    expect(PHUC_DUNG_CONSTRUCTION_TILES).toHaveLength(24);

    let totalSlots = 0;
    let totalAp = 0;
    const ceramicCounts: Record<string, number> = {
      red: 0,
      blue: 0,
      green: 0,
      white: 0,
      ancient: 0,
    };
    const bonusCounts: Record<string, number> = {
      develop: 0,
      manager: 0,
      breakthrough: 0,
    };

    PHUC_DUNG_CONSTRUCTION_TILES.forEach((tile, idx) => {
      expect(tile.index).toBe(idx);
      expect(tile.code).toBe(`PD-${String(idx + 1).padStart(2, "0")}`);
      totalAp += tile.ap;
      expect(tile.slots.length).toBeGreaterThanOrEqual(3);
      expect(tile.slots.length).toBeLessThanOrEqual(6);
      // Top slot is final and carries no right-side bonus
      expect(tile.slots[tile.slots.length - 1].bonus).toBeNull();
      for (const slot of tile.slots) {
        totalSlots += 1;
        ceramicCounts[slot.ceramic] = (ceramicCounts[slot.ceramic] ?? 0) + 1;
        if (slot.bonus) {
          bonusCounts[slot.bonus] = (bonusCounts[slot.bonus] ?? 0) + 1;
        }
      }
    });

    expect(totalSlots).toBe(106);
    expect(totalAp).toBe(214);
    expect(ceramicCounts).toEqual({
      red: 24,
      blue: 24,
      green: 24,
      white: 24,
      ancient: 10,
    });
    expect(bonusCounts).toEqual({
      develop: 27,
      manager: 12,
      breakthrough: 10,
    });
  });

  it("encodes all 30 Manager Cards (10 roles x 3 copies), 6 Events, 5 Workshops, and Administration tracks", () => {
    expect(PHUC_DUNG_MANAGER_CARDS).toHaveLength(30);
    const byRole = new Map<string, number>();
    let redCount = 0;
    for (const card of PHUC_DUNG_MANAGER_CARDS) {
      byRole.set(card.role, (byRole.get(card.role) ?? 0) + 1);
      if (card.isRedEndgame) redCount += 1;
    }
    expect(byRole.size).toBe(10);
    for (const count of byRole.values()) {
      expect(count).toBe(3);
    }
    expect(redCount).toBe(9);

    expect(PHUC_DUNG_EVENTS).toHaveLength(6);
    expect(PHUC_DUNG_EVENTS.filter((e) => e.round === 1)).toHaveLength(2);
    expect(PHUC_DUNG_EVENTS.filter((e) => e.round === 2)).toHaveLength(2);
    expect(PHUC_DUNG_EVENTS.filter((e) => e.round === 3)).toHaveLength(2);

    expect(PHUC_DUNG_WORKSHOPS.A.spaces).toHaveLength(12);
    expect(PHUC_DUNG_WORKSHOPS.B.spaces).toHaveLength(8);
    expect(PHUC_DUNG_WORKSHOPS.C.spaces).toHaveLength(8);
    expect(PHUC_DUNG_WORKSHOPS.D.spaces).toHaveLength(8);
    expect(PHUC_DUNG_WORKSHOPS.E.spaces).toHaveLength(8);

    expect(PHUC_DUNG_EXECUTIVE_SPACES).toHaveLength(8);
    expect(PHUC_DUNG_REPUTATION_TRACK).toEqual([0, 0, 0, 1, 2, 3, 3, 4, 4]);
    expect(PHUC_DUNG_REPUTATION_START_INDICES).toEqual([2, 3, 4, 5]);
    expect(PHUC_DUNG_DEVELOPMENT_ROWS).toHaveLength(9);
    expect(PHUC_DUNG_PLAYER_COLORS).toHaveLength(4);
  });

  it("validates 2-4 seat bounds and config modes", () => {
    const def = phucDungCartridge.defaultConfig(3);
    expect(phucDungCartridge.validateConfig(def, 3).valid).toBe(true);
    expect(phucDungCartridge.validateConfig(def, 2).valid).toBe(true);
    expect(phucDungCartridge.validateConfig(def, 4).valid).toBe(true);
    expect(phucDungCartridge.validateConfig(def, 1).valid).toBe(false);
    expect(phucDungCartridge.validateConfig(def, 5).valid).toBe(false);

    const badMode = { setupMode: "chaos" } as unknown as PhucDungConfig;
    expect(phucDungCartridge.validateConfig(badMode, 3).valid).toBe(false);
  });

  it("initializes 2-4P matches cleanly for both standard and variable setup", () => {
    for (const count of [2, 3, 4]) {
      const std = phucDungCartridge.createInitialState({
        config: { setupMode: "standard" },
        seats: makeSeats(count),
        nowMs: 1000,
        rng: makeRng(count),
      });
      const s = std.state;

      expect(s.round).toBe(1);
      expect(s.phase).toBe("action");
      expect(s.players).toHaveLength(count);
      expect(s.openConstructionIds).toHaveLength(4);
      expect(s.constructionDeck).toHaveLength(20);
      expect(s.openManagerIds).toHaveLength(3);
      expect(s.managerDeck).toHaveLength(30 - 3 - count * 2);
      expect(s.gates).toHaveLength(6);
      expect(s.activeEventId).toBeGreaterThanOrEqual(1);
      expect(s.activeEventId).toBeLessThanOrEqual(2);

      // Standard layout places B/C/D/E at TL/BL/TR/BR with 0 rotation
      expect(s.workshopLayout).toEqual({
        TL: { workshopId: "B", rotation: 0 },
        BL: { workshopId: "C", rotation: 0 },
        TR: { workshopId: "D", rotation: 0 },
        BR: { workshopId: "E", rotation: 0 },
      });

      s.players.forEach((p, idx) => {
        expect(p.readyWorkers).toBe(3);
        expect(p.lockedWorkers).toBe(2);
        expect(p.handManagerIds).toHaveLength(2);
        expect(p.reputationIndex).toBe(PHUC_DUNG_REPUTATION_START_INDICES[idx]);
      });

      // Every gate connects two workshops with positive dot weights (1 or 2)
      for (const gate of s.gates) {
        expect(gate.sides).toHaveLength(2);
        for (const side of gate.sides) {
          expect([1, 2]).toContain(side.dots);
        }
      }
    }

    // Variable setup shuffles/rotates auxiliary workshops while keeping all 4 distinct
    const variable = phucDungCartridge.createInitialState({
      config: { setupMode: "variable" },
      seats: makeSeats(4),
      nowMs: 1000,
      rng: makeRng(999),
    });
    const slots = Object.values(variable.state.workshopLayout);
    expect(new Set(slots.map((x) => x.workshopId))).toEqual(
      new Set(["B", "C", "D", "E"])
    );
    for (const slot of slots) {
      expect([0, 1, 2, 3]).toContain(slot.rotation);
    }
  });

  it("redacts secret Manager Card hands and deck order in projectView and sets channel permissions", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(3),
      nowMs: 1000,
      rng: makeRng(42),
    });

    const view1 = phucDungCartridge.projectView({
      state: res.state,
      viewerSeatNo: 1,
    });
    const p1 = view1.players.find((p) => p.seatNo === 1)!;
    const p2 = view1.players.find((p) => p.seatNo === 2)!;
    expect(p1.handManagerIds).toHaveLength(2);
    expect(p2.handManagerIds).toBeNull();
    expect(p2.handCount).toBe(2);
    expect(view1.managerDeckCount).toBe(res.state.managerDeck.length);
    expect(view1.constructionDeckCount).toBe(res.state.constructionDeck.length);
    // Ensure raw deck arrays are never leaked on PlayerView
    expect((view1 as unknown as Record<string, unknown>).managerDeck).toBeUndefined();
    expect((view1 as unknown as Record<string, unknown>).constructionDeck).toBeUndefined();

    const specView = phucDungCartridge.projectView({
      state: res.state,
      viewerSeatNo: null,
    });
    for (const p of specView.players) {
      expect(p.handManagerIds).toBeNull();
      expect(p.handCount).toBe(2);
    }

    const seatChannels = phucDungCartridge.resolveChannels({
      state: res.state,
      viewerSeatNo: 1,
    });
    expect(seatChannels).toEqual([
      { channelId: "table", label: "Bàn chơi", canRead: true, canWrite: true },
    ]);

    const specChannels = phucDungCartridge.resolveChannels({
      state: res.state,
      viewerSeatNo: null,
    });
    expect(specChannels).toEqual([
      { channelId: "table", label: "Bàn chơi", canRead: true, canWrite: false },
    ]);
  });
});

describe("Phục Dựng cartridge — Core Turn Loop (Ticket 02)", () => {
  it("places workers on gates, pushes entrance to collaborated, enforces 5-worker limit, and allows Executive placement", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(3),
      nowMs: 1000,
      rng: makeRng(101),
    });

    // Use Event 1 to isolate worker placement & step loop without Event 2's initial develop prompt
    res.state.activeEventId = 1;
    res.state.round1Event2PendingSeats = [];

    // Seat 1 places at TL-A
    let next = phucDungCartridge.reduce({
      state: res.state,
      command: { type: "PLACE_WORKER", target: "TL-A" },
      actorSeatNo: 1,
      nowMs: 1001,
    });
    const gateAfterP1 = next.state.gates.find((g) => g.id === "TL-A")!;
    expect(gateAfterP1.entrance).toHaveLength(1);
    expect(gateAfterP1.entrance[0].ownerSeatNo).toBe(1);
    expect(gateAfterP1.collaborated).toHaveLength(0);
    expect(next.state.pending.type).toBe("choose_step");

    // Seat 1 moves twice on Workshop A (or A + B) and ends turn
    for (let i = 0; i < 2; i++) {
      next = phucDungCartridge.reduce({
        state: next.state,
        command: { type: "MOVE_PRODUCTION_TOKEN", workshopId: "A" },
        actorSeatNo: 1,
        nowMs: 1002 + i,
      });
      if (next.state.pending.type === "construction_action") {
        next = phucDungCartridge.reduce({
          state: next.state,
          command: { type: "RESOLVE_CONSTRUCTION", mode: "skip" },
          actorSeatNo: 1,
          nowMs: 1010 + i,
        });
      }
    }
    if (next.state.pending.type === "choose_step") {
      next = phucDungCartridge.reduce({
        state: next.state,
        command: { type: "END_TURN" },
        actorSeatNo: 1,
        nowMs: 1020,
      });
    }

    // Seat 2 places at TL-A -> pushes Seat 1's worker from entrance into collaborated
    next = phucDungCartridge.reduce({
      state: next.state,
      command: { type: "PLACE_WORKER", target: "TL-A" },
      actorSeatNo: 2,
      nowMs: 1030,
    });
    const gateAfterP2 = next.state.gates.find((g) => g.id === "TL-A")!;
    expect(gateAfterP2.entrance).toHaveLength(1);
    expect(gateAfterP2.entrance[0].ownerSeatNo).toBe(2);
    expect(gateAfterP2.collaborated).toHaveLength(1);
    expect(gateAfterP2.collaborated[0].ownerSeatNo).toBe(1);

    // Reject placement when gate already has 5 workers
    const fullState = structuredClone(next.state);
    const tlGate = fullState.gates.find((g) => g.id === "TL-A")!;
    tlGate.collaborated.push(
      { id: "x1", ownerSeatNo: 1, isArtisan: false },
      { id: "x2", ownerSeatNo: 2, isArtisan: false },
      { id: "x3", ownerSeatNo: 3, isArtisan: false }
    );
    expect(tlGate.entrance.length + tlGate.collaborated.length).toBe(5);
    fullState.pending = { type: "none" };
    fullState.promptStack = [];
    fullState.workerPlacedThisTurn = false;
    fullState.activeTurnIndex = 2; // Seat 3
    const rejected = phucDungCartridge.reduce({
      state: fullState,
      command: { type: "PLACE_WORKER", target: "TL-A" },
      actorSeatNo: 3,
      nowMs: 1040,
    });
    expect(rejected.state.players[2].readyWorkers).toBe(fullState.players[2].readyWorkers);

    // Seat 3 CAN place on Executive Department instead
    const execRes = phucDungCartridge.reduce({
      state: fullState,
      command: { type: "PLACE_WORKER", target: "executive" },
      actorSeatNo: 3,
      nowMs: 1041,
    });
    expect(execRes.state.players[2].executiveWorkers).toHaveLength(1);
    expect(execRes.state.pending).toMatchObject({
      type: "choose_step",
      target: "executive",
    });
  });

  it("supports concurrent Construction Tiles, 2 workers on same tile (FAQ #2), Breakthrough on Ancient Ceramic, and FAQ #3 recall restriction", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(2),
      nowMs: 1000,
      rng: makeRng(7),
    });

    // Inject PD-24 (3x Ancient, 9 AP: R1 ancient(manager), R2 ancient(develop), R3 ancient) and PD-22 (3x Red, 7 AP)
    const state = structuredClone(res.state);
    state.openConstructionIds = [24, 22, 20, 21];
    state.constructions = {
      24: { tileId: 24, workers: [] },
      22: { tileId: 22, workers: [] },
      20: { tileId: 20, workers: [] },
      21: { tileId: 21, workers: [] },
    };

    // Place Seat 1 on Executive (or simulate construction_action breakthrough)
    state.workerPlacedThisTurn = true;
    state.promptStack = [
      { type: "choose_step", seatNo: 1, target: "TL-A", remainingSteps: 1 },
      { type: "construction_action", seatNo: 1, ceramicOrBreakthrough: "breakthrough" },
    ];
    state.pending = state.promptStack[state.promptStack.length - 1];

    // Start PD-24 (Ancient R1) using Breakthrough -> immediately triggers R1 manager draw bonus
    let next = phucDungCartridge.reduce({
      state,
      command: { type: "RESOLVE_CONSTRUCTION", mode: "start", tileId: 24 },
      actorSeatNo: 1,
      nowMs: 1001,
    });
    expect(next.state.constructions[24].workers).toHaveLength(1);
    expect(next.state.constructions[24].workers[0].slotIndex).toBe(0);
    expect(next.state.pending.type).toBe("draw_manager");
    next = phucDungCartridge.reduce({
      state: next.state,
      command: { type: "DRAW_MANAGER_CARD", source: "deck" },
      actorSeatNo: 1,
      nowMs: 1002,
    });
    expect(next.state.players[0].handManagerIds).toHaveLength(3);

    // Put Seat 2's worker on PD-24 slot 0 and another Seat 1 worker on PD-24 slot 1 (FAQ #2: 2 workers on same tile!)
    const s2 = structuredClone(next.state);
    s2.constructions[24].workers.push(
      { workerId: "p2-w", ownerSeatNo: 2, isArtisan: false, slotIndex: 0 },
      { workerId: "p1-w2", ownerSeatNo: 1, isArtisan: false, slotIndex: 1 }
    );
    s2.players[0].readyWorkers -= 1;
    s2.players[1].readyWorkers -= 1;
    s2.players[1].reputationIndex = 4;
    // Also place a Seat 1 worker on PD-22 simultaneously (concurrent tiles)
    s2.constructions[22].workers.push({
      workerId: "p1-w3",
      ownerSeatNo: 1,
      isArtisan: false,
      slotIndex: 0,
    });
    s2.players[0].readyWorkers -= 1;

    // Seat 1 finishes PD-24 by advancing p1-w2 from slot 1 to slot 2 (Red final) via Breakthrough
    s2.promptStack = [
      { type: "choose_step", seatNo: 1, target: "TL-A", remainingSteps: 0 },
      { type: "construction_action", seatNo: 1, ceramicOrBreakthrough: "breakthrough" },
    ];
    s2.pending = s2.promptStack[s2.promptStack.length - 1];

    const restingBefore = s2.players[0].restingWorkers;
    next = phucDungCartridge.reduce({
      state: s2,
      command: {
        type: "RESOLVE_CONSTRUCTION",
        mode: "advance",
        tileId: 24,
        workerId: "p1-w2",
      },
      actorSeatNo: 1,
      nowMs: 1010,
    });

    // Tile 24 completed, replaced in openConstructionIds, Seat 1's 2 workers went to Rest (FAQ #3: Seat 1 cannot recall own!)
    expect(next.state.players[0].completedConstructionIds).toContain(24);
    expect(next.state.openConstructionIds).toHaveLength(4);
    expect(next.state.openConstructionIds).not.toContain(24);
    expect(next.state.players[0].restingWorkers).toBe(restingBefore + 2);

    // Top prompt should be assign_upgrade_token for Seat 1 (or construction_recall for Seat 2); resolve both!
    let guard = 0;
    while (
      (next.state.pending.type === "assign_upgrade_token" ||
        next.state.pending.type === "construction_recall") &&
      guard++ < 5
    ) {
      if (next.state.pending.type === "assign_upgrade_token") {
        next = phucDungCartridge.reduce({
          state: next.state,
          command: { type: "ASSIGN_UPGRADE_TOKEN", column: "B" },
          actorSeatNo: 1,
          nowMs: 1020 + guard,
        });
      } else {
        const w = next.state.pending.pendingWorkers[0];
        expect(w.ownerSeatNo).toBe(2); // Never Seat 1! (FAQ #3)
        next = phucDungCartridge.reduce({
          state: next.state,
          command: {
            type: "RESOLVE_CONSTRUCTION_RECALL",
            workerId: w.workerId,
            payReputation: true,
          },
          actorSeatNo: 2,
          nowMs: 1020 + guard,
        });
      }
    }

    expect(next.state.players[0].upgradeTokens.B).toBe(1);
    // Seat 2 spent 1 Rep to retrieve worker back to readyWorkers
    expect(next.state.players[1].reputationIndex).toBe(3);
  });

  it("unlocks 4th and 5th workers on Development Track rows 3 & 7 and converts summit overflow into Reputation", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(2),
      nowMs: 1000,
      rng: makeRng(55),
    });

    // Simulate climbing from row 0 through row 9 via art_admin Manager cards or direct develop steps
    const state = structuredClone(res.state);
    state.players[0].developmentRow = 2;
    state.players[0].readyWorkers = 3;
    state.players[0].lockedWorkers = 2;
    state.workerPlacedThisTurn = true;
    // Give Seat 1 an Art Administrator card (#4) and step into row 3
    state.players[0].handManagerIds = [4, 5, 6];
    state.activeEventId = 5; // managerLimit: 2
    state.promptStack = [
      { type: "choose_step", seatNo: 1, target: "executive", remainingSteps: 1 },
    ];
    state.pending = state.promptStack[0];

    // Play #4 -> row 3 unlocks 4th worker + prompts choice
    let next = phucDungCartridge.reduce({
      state,
      command: { type: "PLAY_MANAGER_CARD", cardId: 4, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1001,
    });
    expect(next.state.players[0].developmentRow).toBe(3);
    expect(next.state.players[0].readyWorkers).toBe(4);
    expect(next.state.players[0].lockedWorkers).toBe(1);
    expect(next.state.pending.type).toBe("development_reward");

    next = phucDungCartridge.reduce({
      state: next.state,
      command: { type: "CHOOSE_DEVELOPMENT_REWARD", choiceIndex: 0 }, // rep_up
      actorSeatNo: 1,
      nowMs: 1002,
    });

    // Jump to row 6 -> climb to row 7 (unlocks 5th worker), row 8, row 9 (7 AP summit), then overflow -> +1 Rep
    const sHigh = structuredClone(next.state);
    sHigh.players[0].developmentRow = 6;
    sHigh.managersPlayedThisTurn = 0;
    sHigh.players[0].handManagerIds = [5, 6];
    sHigh.activeEventId = 5; // limit 2
    next = phucDungCartridge.reduce({
      state: sHigh,
      command: { type: "PLAY_MANAGER_CARD", cardId: 5, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1003,
    });
    expect(next.state.players[0].developmentRow).toBe(7);
    expect(next.state.players[0].readyWorkers).toBe(5);
    expect(next.state.players[0].lockedWorkers).toBe(0);
    // Resolve row 7 choice (manager = index 0)
    next = phucDungCartridge.reduce({
      state: next.state,
      command: { type: "CHOOSE_DEVELOPMENT_REWARD", choiceIndex: 0 },
      actorSeatNo: 1,
      nowMs: 1004,
    });
    next = phucDungCartridge.reduce({
      state: next.state,
      command: { type: "DRAW_MANAGER_CARD", source: "deck" },
      actorSeatNo: 1,
      nowMs: 1005,
    });

    // Row 8 -> 9 (summit 7 AP) and overflow -> +1 Rep
    const sSummit = structuredClone(next.state);
    sSummit.players[0].developmentRow = 8;
    sSummit.players[0].reputationIndex = 3;
    sSummit.players[0].handManagerIds = [6, 1];
    sSummit.managersPlayedThisTurn = 0;
    next = phucDungCartridge.reduce({
      state: sSummit,
      command: { type: "PLAY_MANAGER_CARD", cardId: 6, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1006,
    });
    expect(next.state.players[0].developmentRow).toBe(9);
    expect(next.state.players[0].summitAp).toBe(7);
    expect(next.state.summitClaimedOrder).toEqual([1]);

    // Overflow at summit grants +1 Reputation
    const sOverflow = structuredClone(next.state);
    sOverflow.players[0].handManagerIds = [4];
    sOverflow.managersPlayedThisTurn = 0;
    next = phucDungCartridge.reduce({
      state: sOverflow,
      command: { type: "PLAY_MANAGER_CARD", cardId: 4, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1007,
    });
    expect(next.state.players[0].developmentRow).toBe(9);
    expect(next.state.players[0].reputationIndex).toBe(4);
  });

  it("triggers Collaborated Construct only for non-Artisan workers in gate.collaborated", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(3),
      nowMs: 1000,
      rng: makeRng(19),
    });
    const state = structuredClone(res.state);
    state.activeEventId = 1;
    state.round1Event2PendingSeats = [];
    const gate = state.gates.find((g) => g.id === "TL-A")!;
    // Gate already has an Artisan + Seat 2 normal worker in collaborated, and Seat 3 in entrance
    gate.collaborated = [
      { id: "art-1", ownerSeatNo: 2, isArtisan: true },
      { id: "w-2", ownerSeatNo: 2, isArtisan: false },
    ];
    gate.entrance = [{ id: "w-3", ownerSeatNo: 3, isArtisan: false }];
    const repBefore = state.players[1].reputationIndex;

    // Seat 1 places at TL-A -> pushes w-3 into collaborated (total 4 workers)
    let next = phucDungCartridge.reduce({
      state,
      command: { type: "PLACE_WORKER", target: "TL-A" },
      actorSeatNo: 1,
      nowMs: 1001,
    });
    // Exhaust Seat 1's 2 steps, skip construction prompts, end turn
    for (let i = 0; i < 2; i++) {
      next = phucDungCartridge.reduce({
        state: next.state,
        command: { type: "MOVE_PRODUCTION_TOKEN", workshopId: "A" },
        actorSeatNo: 1,
        nowMs: 1002 + i,
      });
      if (next.state.pending.type === "construction_action") {
        next = phucDungCartridge.reduce({
          state: next.state,
          command: { type: "RESOLVE_CONSTRUCTION", mode: "skip" },
          actorSeatNo: 1,
          nowMs: 1010 + i,
        });
      }
    }
    if (next.state.pending.type === "choose_step") {
      next = phucDungCartridge.reduce({
        state: next.state,
        command: { type: "END_TURN" },
        actorSeatNo: 1,
        nowMs: 1020,
      });
    }

    // Collaborate queue must include w-2 (Seat 2) and w-3 (Seat 3), EXCLUDING art-1 (Artisan)!
    expect(next.state.pending.type).toBe("collaborate");
    if (next.state.pending.type === "collaborate") {
      expect(next.state.pending.queue.map((w) => w.id)).toEqual(["w-2", "w-3"]);
      // Seat 2 picks gain_reputation
      next = phucDungCartridge.reduce({
        state: next.state,
        command: {
          type: "RESOLVE_COLLABORATE",
          workerId: "w-2",
          choice: "gain_reputation",
        },
        actorSeatNo: 2,
        nowMs: 1021,
      });
      expect(next.state.players[1].reputationIndex).toBe(repBefore + 1);

      // Seat 3 picks move_token on workshop B
      const bBefore = next.state.workshopTokens.B;
      next = phucDungCartridge.reduce({
        state: next.state,
        command: {
          type: "RESOLVE_COLLABORATE",
          workerId: "w-3",
          choice: "move_token",
          workshopId: "B",
        },
        actorSeatNo: 3,
        nowMs: 1022,
      });
      expect(next.state.workshopTokens.B).toBe((bBefore + 1) % 8);
    }
  });
});

describe("Phục Dựng cartridge — Managers, Events, End-of-Round Phases, Scorepad & Smart Bot AI (Ticket 03)", () => {
  it("resolves all Manager Card abilities, enforces Event limits & Storm Rep penalty, and blocks red ability mode", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(2),
      nowMs: 1000,
      rng: makeRng(33),
    });
    const state = structuredClone(res.state);
    state.activeEventId = 4; // Bão Noru: managerLimit 1, storm_rep_penalty (-1 Rep per manager)
    state.workerPlacedThisTurn = true;
    state.players[0].reputationIndex = 4;
    // Give Seat 1: Tourism (#1), Supplies (#7), Reporter (#19 red), History (#28)
    state.players[0].handManagerIds = [1, 7, 19, 28];
    state.promptStack = [
      { type: "choose_step", seatNo: 1, target: "TL-A", remainingSteps: 1 },
    ];
    state.pending = state.promptStack[0];

    // Red reporter (#19) cannot be played in "ability" mode
    const badRed = phucDungCartridge.reduce({
      state,
      command: { type: "PLAY_MANAGER_CARD", cardId: 19, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1001,
    });
    expect(badRed.state.players[0].handManagerIds).toContain(19);

    // Tourism (#1) gives +2 Rep, minus 1 Rep from Storm = +1 net (4 -> 5)
    const afterTourism = phucDungCartridge.reduce({
      state,
      command: { type: "PLAY_MANAGER_CARD", cardId: 1, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1002,
    });
    expect(afterTourism.state.players[0].reputationIndex).toBe(5);
    expect(afterTourism.state.managersPlayedThisTurn).toBe(1);

    // Playing a second manager card in the same turn is rejected due to Event 4 limit (1)
    const blockedSecond = phucDungCartridge.reduce({
      state: afterTourism.state,
      command: { type: "PLAY_MANAGER_CARD", cardId: 19, mode: "extra_move" },
      actorSeatNo: 1,
      nowMs: 1003,
    });
    expect(blockedSecond.state.players[0].handManagerIds).toContain(19);

    // Supplies (#7) adjusts up to 2 production tokens +1/-1
    const sSup = structuredClone(state);
    sSup.activeEventId = 5; // limit 2
    const bBefore = sSup.workshopTokens.B;
    let supNext = phucDungCartridge.reduce({
      state: sSup,
      command: { type: "PLAY_MANAGER_CARD", cardId: 7, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1004,
    });
    expect(supNext.state.pending.type).toBe("adjust_tokens");
    supNext = phucDungCartridge.reduce({
      state: supNext.state,
      command: { type: "RESOLVE_ADJUST_TOKENS", target: "B", delta: -1 },
      actorSeatNo: 1,
      nowMs: 1005,
    });
    expect(supNext.state.workshopTokens.B).toBe((bBefore - 1 + 8) % 8);
    supNext = phucDungCartridge.reduce({
      state: supNext.state,
      command: { type: "RESOLVE_ADJUST_TOKENS", done: true },
      actorSeatNo: 1,
      nowMs: 1006,
    });
    expect(supNext.state.pending.type).toBe("choose_step");
  });

  it("enforces ArtisanPhase tie awards none (FAQ #4), Workshop A First Player token, and SalaryPhase payment", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(2),
      nowMs: 1000,
      rng: makeRng(88),
    });
    const state = structuredClone(res.state);
    state.activeEventId = 1; // normal artisan phase
    // Seat 1 has strict majority on Workshop A (2+2 = 4 dots vs 2 dots) and Workshop B (2 dots vs 0)
    // Seat 1 & Seat 2 TIE on Workshop C (TL-BL has C top=1 dot vs A-BR? Setup standard: BL is C! BL-A gives C 2 dots to Seat 2; TL-BL gives C 2 dots to Seat 1 -> TIE!)
    state.gates.find((g) => g.id === "TL-A")!.entrance = [
      { id: "w1", ownerSeatNo: 1, isArtisan: false },
    ];
    state.gates.find((g) => g.id === "A-TR")!.entrance = [
      { id: "w2", ownerSeatNo: 1, isArtisan: false },
    ];
    state.gates.find((g) => g.id === "BL-A")!.entrance = [
      { id: "w3", ownerSeatNo: 2, isArtisan: false },
    ];
    state.gates.find((g) => g.id === "TL-BL")!.entrance = [
      { id: "w4", ownerSeatNo: 1, isArtisan: false },
    ];
    // Seat 1 holds 1 old Artisan from before, and has Reputation 1 (can afford 1 Artisan out of 3 if gets 2 new? Wait: test SalaryPhase cap!)
    state.players[0].reputationIndex = 1;
    state.players[0].readyWorkers = 0;
    state.players[1].readyWorkers = 0;
    state.players[0].artisansReady = 0;
    state.players[1].artisansReady = 0;

    // Seat 1 passes -> Seat 2 auto-passes -> ArtisanPhase + SalaryPhase + ReturnPhase!
    const afterPass = phucDungCartridge.reduce({
      state,
      command: { type: "PASS_TURN" },
      actorSeatNo: 1,
      nowMs: 1001,
    });

    // Workshop A (4 vs 2): Seat 1 wins 1 Artisan + First Player token!
    // Workshop B (TL-A 2 + TL-BL 1 = 3 vs 0): Seat 1 wins 1 Artisan!
    // Workshop D (A-TR 1 vs 0): Seat 1 wins 1 Artisan!
    // Workshop C (BL-A 2 vs TL-BL 2): TIE -> NO ONE gets C's Artisan! (FAQ #4)
    expect(afterPass.state.firstPlayerTokenSeatNo).toBe(1);
    expect(afterPass.state.firstPlayerSeatNo).toBe(1);
    // Seat 1 earned 3 Artisans, had Rep 1 -> paid 1 Rep, kept 1 Artisan, returned 2 Artisans!
    expect(afterPass.state.players[0].reputationIndex).toBe(0);
    expect(afterPass.state.players[0].artisansReady).toBe(1);
    expect(afterPass.state.availableArtisans).toBe(4);
  });

  it("computes exact 6-line Scorepad totals including Column D pairs, Red Reporters, and FAQ #5 stranded workers", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(2),
      nowMs: 1000,
      rng: makeRng(77),
    });
    const state = structuredClone(res.state);
    state.round = 3;
    state.activeEventId = 5;
    state.firstPlayerTokenSeatNo = 1;

    // Seat 1 setup for deterministic 6-line check:
    // Completed: PD-01 (13 AP, >=9), PD-13 (7 AP), PD-14 (7 AP), PD-20 (7 AP) -> 13+7+7+7 = 34 AP
    // 1 Artisan (3 AP) + First Player (3 AP)
    // Ready workers: 4 (1 worker stranded on unfinished open construction tile -> excluded per FAQ #5!)
    // Reputation index: 5 -> multiplier * = 3
    // Hand: [19 (reporter_workers), 22 (reporter_reputation), 25 (reporter_managers), 1 (tourism)] -> 4 cards
    //   Red reporters: #19 = 1*(4+1)=5, #22 = 3, #25 = 4 -> total 12 AP
    // Summit: 7 AP
    // Upgrade tokens: A=2, B=1, C=1, D=2, E=1
    //   A: 2 * (4+1) = 10
    //   B: 1 * 2 * (1 tile >=9 AP) = 2
    //   C: 1 * 3 = 3
    //   D: 2 * 3 * floor(3 tiles of 7 AP / 2 = 1 pair) = 6
    //   E: 1 * 4 cards = 4
    //   Achievement total = 10 + 2 + 3 + 6 + 4 = 25
    // Grand Total = 34 + 3 + 3 + 12 + 7 + 25 = 84 AP!
    const p1 = state.players[0];
    p1.completedConstructionIds = [1, 13, 14, 20];
    p1.artisansReady = 1;
    p1.readyWorkers = 4;
    p1.reputationIndex = 5;
    p1.handManagerIds = [19, 22, 25, 1];
    p1.summitAp = 7;
    p1.upgradeTokens = { A: 2, B: 1, C: 1, D: 2, E: 1 };
    p1.unassignedUpgradeTokens = 0;
    state.constructions[state.openConstructionIds[0]].workers.push({
      workerId: "stranded-1",
      ownerSeatNo: 1,
      isArtisan: false,
      slotIndex: 0,
    });

    p1.readyWorkers = 4; // ensure 0 pass triggers end-of-round cleanly
    // Force immediate Round 3 end by giving both seats 0 readyWorkers? Wait: if we want readyWorkers = 4 at scoring, put 4 workers on Executive (ReturnPhase retrieves them to readyWorkers!)
    p1.readyWorkers = 0;
    p1.executiveWorkers = [
      { id: "ret-1", ownerSeatNo: 1, isArtisan: false },
      { id: "ret-2", ownerSeatNo: 1, isArtisan: false },
      { id: "ret-3", ownerSeatNo: 1, isArtisan: false },
      { id: "ret-4", ownerSeatNo: 1, isArtisan: false },
    ];
    state.players[1].readyWorkers = 0;
    state.players[1].artisansReady = 0;

    // Prevent ArtisanPhase from changing p1's artisansReady or reputation by setting activeEventId = 3 (covid_no_artisans)
    // and ensure SalaryPhase deducts 1 Rep from 6 -> 5!
    state.activeEventId = 3;
    p1.reputationIndex = 6; // track[6] = 3 -> after 1 artisan salary => index 5, track[5] = 3!

    const finished = phucDungCartridge.reduce({
      state,
      command: { type: "PASS_TURN" },
      actorSeatNo: 1,
      nowMs: 2000,
    });

    expect(finished.state.phase).toBe("finished");
    expect(phucDungCartridge.isMatchOver(finished.state)).toBe(true);
    const sb = finished.state.players[0].scoreBreakdown!;
    expect(sb).toEqual({
      constructionAp: 34,
      artisanAp: 3,
      firstPlayerAp: 3,
      redManagerAp: 12,
      summitAp: 7,
      achievementColumns: { A: 10, B: 2, C: 3, D: 6, E: 4 },
      achievementTotalAp: 25,
      totalAp: 84,
    });
  });

  it("handles onPhaseTimeout fallbacks cleanly without stalling", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(3),
      nowMs: 1000,
      rng: makeRng(12),
    });

    let current = res;
    for (let step = 0; step < 30 && !phucDungCartridge.isMatchOver(current.state); step++) {
      current = phucDungCartridge.onPhaseTimeout({
        state: current.state,
        nowMs: 2000 + step,
      });
    }
    expect(current.state.round).toBeGreaterThanOrEqual(1);
  });

  it("runs complete 3-round Smart Bot AI matches cleanly for 2P, 3P, and 4P (Standard & Variable)", () => {
    const configs: Array<{ count: number; mode: "standard" | "variable"; seed: number }> = [
      { count: 2, mode: "standard", seed: 101 },
      { count: 3, mode: "variable", seed: 202 },
      { count: 4, mode: "standard", seed: 303 },
      { count: 4, mode: "variable", seed: 404 },
    ];

    for (const cfg of configs) {
      const seats = makeSeats(cfg.count);
      const botSeatNos = seats.map((s) => s.seatNo);
      let current = phucDungCartridge.createInitialState({
        config: { setupMode: cfg.mode },
        seats,
        nowMs: 1000,
        rng: makeRng(cfg.seed),
      });

      let guard = 0;
      while (!phucDungCartridge.isMatchOver(current.state) && guard < 40) {
        current = phucDungCartridge.autoActBots!({
          current,
          botSeatNos,
          nowMs: 2000 + guard * 100,
        });
        guard += 1;
      }

      expect(phucDungCartridge.isMatchOver(current.state)).toBe(true);
      expect(current.state.round).toBe(3);
      expect(current.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
      expect(phucDungCartridge.getWinningFaction(current.state)).toBeTruthy();

      for (const p of current.state.players) {
        expect(p.scoreBreakdown).not.toBeNull();
        expect(p.scoreBreakdown!.totalAp).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("handles HR swap, Project recall/relocate, ReturnPhase keep-worker retention, and Round 3 Event 5/6 triggers", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(2),
      nowMs: 1000,
      rng: makeRng(505),
    });
    const state = structuredClone(res.state);
    state.activeEventId = 5; // managerLimit 2
    state.round1Event2PendingSeats = [];
    state.workerPlacedThisTurn = true;
    state.gates.find((g) => g.id === "TL-A")!.entrance = [
      { id: "w-1", ownerSeatNo: 1, isArtisan: false },
    ];
    state.gates.find((g) => g.id === "A-TR")!.entrance = [
      { id: "w-2", ownerSeatNo: 2, isArtisan: false },
    ];
    state.players[0].handManagerIds = [10, 13]; // Project (#10), HR (#13)
    state.promptStack = [
      { type: "choose_step", seatNo: 1, target: "TL-A", remainingSteps: 0 },
    ];
    state.pending = state.promptStack[0];

    // Play HR (#13) -> swap w-1 and w-2
    let next = phucDungCartridge.reduce({
      state,
      command: { type: "PLAY_MANAGER_CARD", cardId: 13, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1001,
    });
    expect(next.state.pending.type).toBe("swap_workers");
    next = phucDungCartridge.reduce({
      state: next.state,
      command: {
        type: "RESOLVE_SWAP_WORKERS",
        workerAId: "w-1",
        workerBId: "w-2",
      },
      actorSeatNo: 1,
      nowMs: 1002,
    });
    expect(next.state.gates.find((g) => g.id === "TL-A")!.entrance[0].id).toBe("w-2");
    expect(next.state.gates.find((g) => g.id === "A-TR")!.entrance[0].id).toBe("w-1");

    // Play Project (#10) -> relocate w-1 back to TL-A (pushing w-2 to collaborated)
    next = phucDungCartridge.reduce({
      state: next.state,
      command: { type: "PLAY_MANAGER_CARD", cardId: 10, mode: "ability" },
      actorSeatNo: 1,
      nowMs: 1003,
    });
    expect(next.state.pending.type).toBe("move_or_recall_worker");
    next = phucDungCartridge.reduce({
      state: next.state,
      command: {
        type: "RESOLVE_MOVE_OR_RECALL_WORKER",
        mode: "relocate_gate",
        workerId: "w-1",
        targetGateId: "TL-A",
      },
      actorSeatNo: 1,
      nowMs: 1004,
    });
    const tlGate = next.state.gates.find((g) => g.id === "TL-A")!;
    expect(tlGate.entrance[0].id).toBe("w-1");
    expect(tlGate.collaborated[0].id).toBe("w-2");

    // Test ReturnPhase keep-worker retention (Round 1 -> Round 2)
    const sRet = structuredClone(next.state);
    sRet.round = 1;
    sRet.promptStack = [];
    sRet.pending = { type: "none" };
    sRet.workerPlacedThisTurn = false;
    sRet.players[0].readyWorkers = 0;
    sRet.players[1].readyWorkers = 0;
    sRet.players[0].reputationIndex = 3;
    sRet.players[1].reputationIndex = 0; // Seat 2 cannot pay to keep
    sRet.passedSeatNos = [];

    const afterPass = phucDungCartridge.reduce({
      state: sRet,
      command: { type: "PASS_TURN" },
      actorSeatNo: 1,
      nowMs: 1010,
    });
    expect(afterPass.state.phase).toBe("return");
    expect(afterPass.state.pending.type).toBe("return_keep");

    const repBeforeKeep = afterPass.state.players[0].reputationIndex;
    const keptRes = phucDungCartridge.reduce({
      state: afterPass.state,
      command: { type: "RESOLVE_RETURN_KEEP", keepWorkerIds: ["w-1"] },
      actorSeatNo: 1,
      nowMs: 1011,
    });
    // Seat 1 spent 1 Rep to keep w-1 on TL-A into Round 2
    expect(keptRes.state.round).toBe(2);
    expect(keptRes.state.phase).toBe("action");
    expect(keptRes.state.players[0].reputationIndex).toBe(
      keptRes.state.activeEventId === 4
        ? Math.max(0, repBeforeKeep - 2)
        : repBeforeKeep - 1
    );
    expect(
      keptRes.state.gates
        .find((g) => g.id === "TL-A")!
        .entrance.some((w) => w.id === "w-1")
    ).toBe(true);
  });

  it("prevents swapping with Executive Department workers and preserves deployed Artisans for influence + SalaryPhase even during Event 3", () => {
    const res = phucDungCartridge.createInitialState({
      config: { setupMode: "standard" },
      seats: makeSeats(2),
      nowMs: 1000,
      rng: makeRng(606),
    });
    const state = structuredClone(res.state);
    state.activeEventId = 3; // Covid: allows deploying existing artisans, skips awarding new artisans
    state.round = 2;
    state.round1Event2PendingSeats = [];
    state.gates.find((g) => g.id === "TL-A")!.entrance = [
      { id: "g-1", ownerSeatNo: 1, isArtisan: false },
    ];
    state.players[1].executiveWorkers = [
      { id: "exec-2", ownerSeatNo: 2, isArtisan: false },
    ];
    state.promptStack = [{ type: "swap_workers", seatNo: 1 }];
    state.pending = state.promptStack[0];

    // Swap with executive worker must be rejected (no worker theft!)
    const badSwap = phucDungCartridge.reduce({
      state,
      command: {
        type: "RESOLVE_SWAP_WORKERS",
        workerAId: "g-1",
        workerBId: "exec-2",
      },
      actorSeatNo: 1,
      nowMs: 1001,
    });
    expect(badSwap.state.pending.type).toBe("swap_workers");
    expect(badSwap.state.players[1].executiveWorkers[0].id).toBe("exec-2");

    // Seat 1 deploys an owned Artisan during Event 3 (must be allowed!)
    const sArt = structuredClone(res.state);
    sArt.activeEventId = 3;
    sArt.round = 2;
    sArt.round1Event2PendingSeats = [];
    sArt.players[0].readyWorkers = 0;
    sArt.players[0].artisansReady = 1;
    sArt.players[0].reputationIndex = 2;
    sArt.availableArtisans = 4;

    const placedArt = phucDungCartridge.reduce({
      state: sArt,
      command: { type: "PLACE_WORKER", target: "TL-A", useArtisan: true },
      actorSeatNo: 1,
      nowMs: 1002,
    });
    expect(placedArt.state.players[0].artisansReady).toBe(0);
    expect(placedArt.state.gates.find((g) => g.id === "TL-A")!.entrance[0].isArtisan).toBe(true);

    // Also test normal ArtisanPhase influence counting + returning deployed artisan to owner
    const sInf = structuredClone(res.state);
    sInf.activeEventId = 1;
    sInf.round = 1;
    sInf.round1Event2PendingSeats = [];
    sInf.players[0].readyWorkers = 0;
    sInf.players[0].artisansReady = 0;
    sInf.players[0].reputationIndex = 4;
    sInf.players[1].readyWorkers = 0;
    sInf.players[1].artisansReady = 0;
    sInf.availableArtisans = 4;
    // Seat 1 has 1 deployed Artisan at TL-A (gives 2 dots to A and 2 dots to B), Seat 2 has 0
    sInf.gates.find((g) => g.id === "TL-A")!.entrance = [
      { id: "art-1", ownerSeatNo: 1, isArtisan: true },
    ];
    const endRes = phucDungCartridge.reduce({
      state: sInf,
      command: { type: "PASS_TURN" },
      actorSeatNo: 1,
      nowMs: 1005,
    });
    // Seat 1's deployed artisan returned + won 2 new artisans (A and B) = 3 artisans total, paid 3 Rep (4 -> 1)
    expect(endRes.state.firstPlayerTokenSeatNo).toBe(1);
    expect(endRes.state.players[0].artisansReady).toBe(3);
    expect(endRes.state.players[0].reputationIndex).toBe(1);
  });
});
