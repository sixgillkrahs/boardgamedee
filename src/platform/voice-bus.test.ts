import { beforeEach, describe, expect, it } from "vitest";
import {
  VOICE_STALE_TTL_MS,
  computeVoicePollIntervalMs,
  getVoiceParticipants,
  joinVoiceRoom,
  leaveVoiceRoom,
  registerVoiceStream,
  relayVoiceSignal,
  resetVoiceBusForTests,
  subscribeToRoomVoice,
  unregisterVoiceStream,
  updateVoiceState,
  validateVoiceSignalPayload,
  type VoiceBusEvent,
} from "./voice-bus";

describe("voice-bus module", () => {
  beforeEach(() => {
    resetVoiceBusForTests();
  });

  it("adds participant on join, broadcasts roster, and leaves cleanly", () => {
    const events: VoiceBusEvent[] = [];
    const unsub = subscribeToRoomVoice("abc1", "a1", (ev) => events.push(ev));

    const joined = joinVoiceRoom({
      code: "abc1",
      actorId: "a1",
      displayName: "An",
      seatNo: 1,
      muted: false,
      nowMs: 1_000,
    });

    expect(joined).toHaveLength(1);
    expect(joined[0]).toMatchObject({
      actorId: "a1",
      displayName: "An",
      seatNo: 1,
      muted: false,
      speaking: false,
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: "roster",
      code: "ABC1",
    });

    const afterLeave = leaveVoiceRoom("abc1", "a1");
    expect(afterLeave).toEqual([]);
    expect(getVoiceParticipants("ABC1", 1_500)).toEqual([]);
    expect(events).toHaveLength(2);
    unsub();
  });

  it("relays signaling ONLY to target subscriber and rejects unjoined or oversized payloads", () => {
    const a1Events: VoiceBusEvent[] = [];
    const a2Events: VoiceBusEvent[] = [];
    const a3Events: VoiceBusEvent[] = [];

    const u1 = subscribeToRoomVoice("room1", "a1", (e) => a1Events.push(e));
    const u2 = subscribeToRoomVoice("room1", "a2", (e) => a2Events.push(e));
    const u3 = subscribeToRoomVoice("room1", "a3", (e) => a3Events.push(e));

    joinVoiceRoom({ code: "room1", actorId: "a1", displayName: "A1", seatNo: 1, nowMs: 100 });
    // Rejected because a2 has not joined yet
    const notJoined = relayVoiceSignal({
      code: "room1",
      fromActorId: "a1",
      toActorId: "a2",
      payload: { kind: "offer", sdp: "v=0..." },
      nowMs: 105,
    });
    expect(notJoined.ok).toBe(false);

    joinVoiceRoom({ code: "room1", actorId: "a2", displayName: "A2", seatNo: 2, nowMs: 110 });
    joinVoiceRoom({ code: "room1", actorId: "a3", displayName: "A3", seatNo: 3, nowMs: 115 });

    // Clear initial roster events
    a1Events.length = 0;
    a2Events.length = 0;
    a3Events.length = 0;

    // Oversized SDP rejected
    const tooBigSdp = relayVoiceSignal({
      code: "room1",
      fromActorId: "a1",
      toActorId: "a2",
      payload: { kind: "offer", sdp: "x".repeat(32_769) },
      nowMs: 120,
    });
    expect(tooBigSdp.ok).toBe(false);

    // Oversized ICE rejected
    const tooBigIce = relayVoiceSignal({
      code: "room1",
      fromActorId: "a1",
      toActorId: "a2",
      payload: { kind: "ice", candidate: { candidate: "c".repeat(2_049) } },
      nowMs: 121,
    });
    expect(tooBigIce.ok).toBe(false);

    // Valid offer goes ONLY to a2
    const valid = relayVoiceSignal({
      code: "room1",
      fromActorId: "a1",
      toActorId: "a2",
      payload: { kind: "offer", sdp: "v=0-valid-sdp" },
      nowMs: 125,
    });
    expect(valid).toEqual({ ok: true });
    expect(a1Events).toHaveLength(0);
    expect(a3Events).toHaveLength(0);
    expect(a2Events).toEqual([
      {
        type: "signal",
        code: "ROOM1",
        fromActorId: "a1",
        toActorId: "a2",
        payload: { kind: "offer", sdp: "v=0-valid-sdp" },
      },
    ]);

    u1();
    u2();
    u3();
  });

  it("broadcasts roster only when muted/speaking changes and prunes stale participants", () => {
    const events: VoiceBusEvent[] = [];
    const unsub = subscribeToRoomVoice("r2", "a1", (e) => events.push(e));

    joinVoiceRoom({
      code: "r2",
      actorId: "a1",
      displayName: "Minh",
      seatNo: 1,
      muted: false,
      nowMs: 10_000,
    });
    events.length = 0;

    // Heartbeat without state change -> silent refresh
    const hb = updateVoiceState({ code: "r2", actorId: "a1", nowMs: 25_000 });
    expect(hb).toMatchObject({ ok: true, changed: false });
    expect(events).toHaveLength(0);

    // Speaking turns true -> broadcasts
    const sp = updateVoiceState({
      code: "r2",
      actorId: "a1",
      speaking: true,
      nowMs: 26_000,
    });
    expect(sp).toMatchObject({ ok: true, changed: true });
    expect(events).toHaveLength(1);
    expect(sp.participants[0].speaking).toBe(true);

    // Setting muted=true automatically clears speaking=false
    const mu = updateVoiceState({
      code: "r2",
      actorId: "a1",
      muted: true,
      nowMs: 27_000,
    });
    expect(mu.changed).toBe(true);
    expect(mu.participants[0]).toMatchObject({ muted: true, speaking: false });

    // Alive just before TTL, pruned after TTL
    expect(getVoiceParticipants("r2", 27_000 + VOICE_STALE_TTL_MS - 1)).toHaveLength(1);
    expect(getVoiceParticipants("r2", 27_000 + VOICE_STALE_TTL_MS + 1)).toHaveLength(0);
    unsub();
  });

  it("ref-counts SSE streams per actor and auto-leaves when last stream closes", () => {
    const events: VoiceBusEvent[] = [];
    const unsub = subscribeToRoomVoice("r3", "other", (e) => events.push(e));

    registerVoiceStream("r3", "p1");
    registerVoiceStream("r3", "p1");
    joinVoiceRoom({
      code: "r3",
      actorId: "p1",
      displayName: "Lan",
      seatNo: 2,
      nowMs: 1_000,
    });
    expect(getVoiceParticipants("r3", 1_000)).toHaveLength(1);

    // Closing tab 1 keeps p1 in voice
    unregisterVoiceStream("r3", "p1");
    expect(getVoiceParticipants("r3", 1_100)).toHaveLength(1);

    // Closing last tab automatically removes p1 and notifies room
    unregisterVoiceStream("r3", "p1");
    expect(getVoiceParticipants("r3", 1_200)).toHaveLength(0);
    expect(events[events.length - 1]).toMatchObject({
      type: "roster",
      code: "R3",
      participants: [],
    });
    unsub();
  });

  it("validates signal payloads and computes adaptive Serverless poll intervals", () => {
    expect(validateVoiceSignalPayload({ kind: "offer", sdp: "v=0..." })).toBeNull();
    expect(validateVoiceSignalPayload({ kind: "offer", sdp: "" })).not.toBeNull();
    expect(
      validateVoiceSignalPayload({
        kind: "ice",
        candidate: { candidate: "a".repeat(2_050) },
      })
    ).not.toBeNull();

    expect(computeVoicePollIntervalMs({ joined: false, hasPendingPeers: true })).toBe(8_000);
    expect(computeVoicePollIntervalMs({ joined: true, hasPendingPeers: true })).toBe(750);
    expect(computeVoicePollIntervalMs({ joined: true, hasPendingPeers: false })).toBe(3_500);
  });
});
