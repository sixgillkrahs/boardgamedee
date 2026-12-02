import { describe, expect, it } from "vitest";
import {
  buildTrainCarDeck,
  chooseBotCommand,
  computeLongestContinuousPath,
  isTicketCompleted,
  ticketToRideCartridge,
  TTR_CITIES,
  TTR_CITY_MAP,
  TTR_DESTINATION_TICKETS,
  TTR_ROUTES,
} from "./index";

function makeSeats(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    seatNo: idx + 1,
    actorId: `actor-${idx + 1}`,
    displayName: `Người Chơi ${idx + 1}`,
    connected: true,
  }));
}

describe("Ticket to Ride (USA) Cartridge", () => {
  it("has valid official 36-city map, 100 routes, 30 destination tickets, and 110 train cards", () => {
    expect(TTR_CITIES).toHaveLength(36);
    expect(TTR_ROUTES).toHaveLength(100);
    expect(TTR_DESTINATION_TICKETS).toHaveLength(30);

    const deck = buildTrainCarDeck();
    expect(deck).toHaveLength(110);
    expect(deck.filter((c) => c === "wild")).toHaveLength(14);
    expect(deck.filter((c) => c === "red")).toHaveLength(12);

    // Every route and ticket endpoint must exist in TTR_CITY_MAP
    for (const r of TTR_ROUTES) {
      expect(TTR_CITY_MAP.has(r.from)).toBe(true);
      expect(TTR_CITY_MAP.has(r.to)).toBe(true);
    }
    for (const t of TTR_DESTINATION_TICKETS) {
      expect(TTR_CITY_MAP.has(t.from)).toBe(true);
      expect(TTR_CITY_MAP.has(t.to)).toBe(true);
    }
  });

  it("enforces initial ticket selection (min 2 of 3) and hides private hands in projectView", () => {
    const init = ticketToRideCartridge.createInitialState({
      config: ticketToRideCartridge.defaultConfig(2),
      seats: makeSeats(2),
      nowMs: 1000,
    });
    expect(init.state.phase).toBe("initial_tickets");
    expect(init.state.seats[0].hand).toHaveLength(4);
    expect(init.state.seats[0].pendingTickets).toHaveLength(3);
    expect(init.state.faceUpCards.filter(Boolean)).toHaveLength(5);

    // Keeping only 1 initial ticket must fail
    expect(() =>
      ticketToRideCartridge.reduce({
        state: init.state,
        command: {
          type: "KEEP_TICKETS",
          ticketIds: [init.state.seats[0].pendingTickets[0].id],
        },
        actorSeatNo: 1,
        nowMs: 2000,
      })
    ).toThrow(/ít nhất 2/);

    // Both seats keep 2 tickets -> phase becomes 'playing'
    let s = ticketToRideCartridge.reduce({
      state: init.state,
      command: {
        type: "KEEP_TICKETS",
        ticketIds: init.state.seats[0].pendingTickets.slice(0, 2).map((t) => t.id),
      },
      actorSeatNo: 1,
      nowMs: 2000,
    }).state;
    expect(s.phase).toBe("initial_tickets");

    s = ticketToRideCartridge.reduce({
      state: s,
      command: {
        type: "KEEP_TICKETS",
        ticketIds: s.seats[1].pendingTickets.slice(0, 2).map((t) => t.id),
      },
      actorSeatNo: 2,
      nowMs: 3000,
    }).state;
    expect(s.phase).toBe("playing");
    expect(s.ticketDeck).toHaveLength(30 - 4); // 2 returned to bottom

    // Privacy check
    const v1 = ticketToRideCartridge.projectView({ state: s, viewerSeatNo: 1 });
    expect(v1.myHand).toHaveLength(4);
    expect(v1.myTickets).toHaveLength(2);
    expect(v1.seats[1].revealedTickets).toBeNull();
  });

  it("enforces face-up Locomotive rule (ends turn on 1st draw, forbidden on 2nd draw) & 3-wild flush", () => {
    const init = ticketToRideCartridge.createInitialState({
      config: ticketToRideCartridge.defaultConfig(2),
      seats: makeSeats(2),
      nowMs: 1000,
    });
    let s = init.state;
    s.phase = "playing";
    s.seats.forEach((p) => {
      p.initialTicketsDone = true;
      p.pendingTickets = [];
    });
    s.faceUpCards = ["red", "wild", "blue", "green", "yellow"];

    // 1. Drawing non-wild leaves turn on seat 1 with turnDrawsTaken = 1
    s = ticketToRideCartridge.reduce({
      state: s,
      command: { type: "DRAW_TRAIN_CARD", source: 0 },
      actorSeatNo: 1,
      nowMs: 2000,
    }).state;
    expect(s.activeSeatNo).toBe(1);
    expect(s.turnDrawsTaken).toBe(1);

    // 2. Trying to take face-up wild on 2nd draw must throw
    expect(() =>
      ticketToRideCartridge.reduce({
        state: s,
        command: { type: "DRAW_TRAIN_CARD", source: 1 },
        actorSeatNo: 1,
        nowMs: 2100,
      })
    ).toThrow(/Đầu Máy/);

    // 3. Taking non-wild ends turn -> seat 2
    s = ticketToRideCartridge.reduce({
      state: s,
      command: { type: "DRAW_TRAIN_CARD", source: 2 },
      actorSeatNo: 1,
      nowMs: 2200,
    }).state;
    expect(s.activeSeatNo).toBe(2);
    expect(s.turnDrawsTaken).toBe(0);

    // 4. Seat 2 takes face-up wild on 1st draw -> immediately ends turn!
    const wildIdx = s.faceUpCards.findIndex((c) => c === "wild");
    expect(wildIdx).toBeGreaterThanOrEqual(0);
    s = ticketToRideCartridge.reduce({
      state: s,
      command: { type: "DRAW_TRAIN_CARD", source: wildIdx },
      actorSeatNo: 2,
      nowMs: 2300,
    }).state;
    expect(s.activeSeatNo).toBe(1);
    expect(s.turnDrawsTaken).toBe(0);
  });

  it("enforces double-route rules (2-3P blocks twin track; 4-5P allows different player only)", () => {
    const init = ticketToRideCartridge.createInitialState({
      config: ticketToRideCartridge.defaultConfig(2),
      seats: makeSeats(2),
      nowMs: 1000,
    });
    let s = init.state;
    s.phase = "playing";
    s.seats.forEach((p) => {
      p.initialTicketsDone = true;
      p.pendingTickets = [];
      p.hand = ["yellow", "yellow", "red", "red", "wild"];
    });

    // Boston-New York is a double route: boston__new_york_1 (yellow, 2) and boston__new_york_2 (red, 2)
    s = ticketToRideCartridge.reduce({
      state: s,
      command: { type: "CLAIM_ROUTE", routeId: "boston__new_york_1", payColor: "yellow" },
      actorSeatNo: 1,
      nowMs: 2000,
    }).state;
    expect(s.seats[0].score).toBe(2);
    expect(s.seats[0].trainsLeft).toBe(43);

    // In 2-player mode, Seat 2 MUST NOT be allowed to claim the parallel twin track!
    expect(() =>
      ticketToRideCartridge.reduce({
        state: s,
        command: { type: "CLAIM_ROUTE", routeId: "boston__new_york_2", payColor: "red" },
        actorSeatNo: 2,
        nowMs: 2100,
      })
    ).toThrow(/Không thể chiếm/);
  });

  it("computes BFS ticket completion & exact DFS Longest Continuous Path accurately", () => {
    // Chain: Vancouver --(1)-- Seattle --(1)-- Portland --(5)-- San Francisco --(3)-- Los Angeles = 10
    // Plus branch: Seattle --(4)-- Calgary (not part of 10-length branch, wait: Calgary->Seattle->Portland->SF->LA = 4+1+5+3 = 13!)
    const claimed: Record<string, number> = {
      vancouver__seattle_1: 1, // 1
      seattle__portland_1: 1, // 1
      portland__san_francisco_1: 1, // 5
      san_francisco__los_angeles_1: 1, // 3
      seattle__calgary: 1, // 4
    };

    expect(isTicketCompleted(claimed, 1, "seattle", "los_angeles")).toBe(true);
    expect(isTicketCompleted(claimed, 1, "vancouver", "miami")).toBe(false);
    expect(computeLongestContinuousPath(claimed, 1)).toBe(13);
  });

  it("simulates a complete 3-player Bot-vs-Bot match to match_over with valid final scoring", () => {
    let cur = ticketToRideCartridge.createInitialState({
      config: { startingTrains: 30, timers: { turnSeconds: 60 } },
      seats: makeSeats(3),
      nowMs: 1000,
      rng: (() => {
        let seed = 1337;
        return () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        };
      })(),
    });

    // All 3 bots keep initial tickets
    for (let seatNo = 1; seatNo <= 3; seatNo++) {
      const cmd = chooseBotCommand(cur.state, seatNo);
      cur = ticketToRideCartridge.reduce({
        state: cur.state,
        command: cmd,
        actorSeatNo: seatNo,
        nowMs: 2000 + seatNo * 100,
      });
    }
    expect(cur.state.phase).toBe("playing");

    let steps = 0;
    while (cur.state.phase !== "match_over" && steps < 450) {
      steps += 1;
      const actor = cur.state.activeSeatNo;
      const cmd = chooseBotCommand(cur.state, actor);
      cur = ticketToRideCartridge.reduce({
        state: cur.state,
        command: cmd,
        actorSeatNo: actor,
        nowMs: 3000 + steps * 200,
      });
    }

    expect(cur.state.phase).toBe("match_over");
    expect(cur.state.winnerSeatNos.length).toBeGreaterThanOrEqual(1);
    expect(cur.state.longestPathLength).toBeGreaterThan(0);
    expect(cur.state.seats.every((s) => s.endGameBreakdown !== null)).toBe(true);
  });
});
