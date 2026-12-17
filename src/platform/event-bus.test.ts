import { describe, expect, it, vi } from "vitest";
import {
  getLatestRoomLivePreview,
  publishRoomLivePreview,
  subscribeToRoomLivePreview,
  type RoomLivePreviewEvent,
} from "./event-bus";

describe("room live preview event bus", () => {
  it("broadcasts ephemeral preview events, caches latest per room, and clears on null or TTL", () => {
    const code = "testpreview";
    const received: RoomLivePreviewEvent[] = [];
    const unsubscribe = subscribeToRoomLivePreview(code, (evt) => {
      received.push(evt);
    });

    const first: RoomLivePreviewEvent = {
      code,
      cartridgeId: "patchwork",
      actorSeatNo: 0,
      preview: {
        ringOffset: 1,
        rotation: 2,
        flipped: true,
        anchorRow: 3,
        anchorCol: 4,
        turnNumber: 5,
      },
      updatedAtMs: 1000,
    };
    publishRoomLivePreview(first);

    const expectedNormalized = { ...first, code: "TESTPREVIEW" };
    expect(received).toHaveLength(1);
    expect(received[0]).toEqual(expectedNormalized);
    expect(getLatestRoomLivePreview(code, 20_000, 2000)).toEqual(
      expectedNormalized
    );
    // Expired past TTL returns null
    expect(getLatestRoomLivePreview(code, 20_000, 30_000)).toBeNull();

    // Clearing preview resets cache to null while still notifying listeners
    const cleared: RoomLivePreviewEvent = {
      code,
      cartridgeId: "patchwork",
      actorSeatNo: 0,
      preview: null,
      updatedAtMs: 2000,
    };
    publishRoomLivePreview(cleared);

    expect(received).toHaveLength(2);
    expect(received[1]).toEqual({ ...cleared, code: "TESTPREVIEW" });
    expect(getLatestRoomLivePreview(code, 20_000, 2100)).toBeNull();

    unsubscribe();

    // Unsubscribed original listener stops receiving; new listener gets subsequent publishes
    const listenerAfterUnsub = vi.fn();
    const unsub2 = subscribeToRoomLivePreview(code, listenerAfterUnsub);
    publishRoomLivePreview({
      code,
      cartridgeId: "patchwork",
      actorSeatNo: 1,
      preview: { ringOffset: 0, rotation: 0, flipped: false },
      updatedAtMs: 3000,
    });
    expect(received).toHaveLength(2);
    expect(listenerAfterUnsub).toHaveBeenCalledTimes(1);
    unsub2();
  });
});
