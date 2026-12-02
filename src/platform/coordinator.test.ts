import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import {
  addBotSeat,
  checkAndAdvanceExpiredMatch,
  cleanupStaleRooms,
  createOrUpdateGuestActor,
  createRoom,
  findRoomByCode,
  getRoomSnapshotForActor,
  joinRoom,
  leaveRoom,
  postChannelMessage,
  removeSeatFromRoom,
  returnRoomToLobby,
  startMatch,
  submitMatchCommand,
  upgradeOrSignInGoogleActor,
} from "@/platform/coordinator";

describe("Platform Core Coordinator - Seam 2 (PostgreSQL Integration)", () => {
  it("creates a Guest Actor and upgrades in-place to a Google-authenticated Actor keeping the same Actor ID & avatarUrl", async () => {
    const guest = await createOrUpdateGuestActor({
      displayName: "Minh Khách",
    });
    expect(guest.isGuest).toBe(true);
    expect(guest.displayName).toBe("Minh Khách");

    const googleSub = `google-sub-${Date.now()}-${Math.random()}`;
    const avatarUrl = "https://lh3.googleusercontent.com/a/test-avatar";
    const upgraded = await upgradeOrSignInGoogleActor({
      currentActorId: guest.id,
      googleSub,
      email: "minh@example.com",
      displayName: "Minh Google",
      avatarUrl,
    });

    expect(upgraded.id).toBe(guest.id);
    expect(upgraded.isGuest).toBe(false);
    expect(upgraded.googleSub).toBe(googleSub);
    expect(upgraded.email).toBe("minh@example.com");
    expect(upgraded.avatarUrl).toBe(avatarUrl);
    // Preserves custom nickname the Guest already set
    expect(upgraded.displayName).toBe("Minh Khách");

    // Signing into that existing Google account from a new Guest sitting in a room transfers the seat smoothly
    const guest2 = await createOrUpdateGuestActor({ displayName: "Lữ Khách" });
    const room = await createRoom({
      hostActorId: guest2.id,
      cartridgeId: "azul",
    });
    const signedIn = await upgradeOrSignInGoogleActor({
      currentActorId: guest2.id,
      googleSub,
      email: "minh@example.com",
      displayName: "Minh Google",
      avatarUrl,
    });
    expect(signedIn.id).toBe(upgraded.id);
    const snap = await getRoomSnapshotForActor({
      code: room.code,
      actorId: signedIn.id,
    });
    expect(snap.isHost).toBe(true);
    expect(snap.viewerSeatNo).toBe(1);
  });

  it("manages Room creation, Seat claiming/reconnection, Host transfer on leave, Match lifecycle, Channel permissions, and Phase Timer expiration", async () => {
    const host = await createOrUpdateGuestActor({ displayName: "Chủ Phòng" });
    const p2 = await createOrUpdateGuestActor({ displayName: "Người Chơi 2" });

    const room = await createRoom({
      hostActorId: host.id,
      cartridgeId: "werewolf",
    });
    expect(room.code).toHaveLength(6);
    expect(room.hostActorId).toBe(host.id);

    // P2 joins the room -> Seat 2
    const joinRes = await joinRoom({
      code: room.code,
      actorId: p2.id,
    });
    expect(joinRes.seat.seatNo).toBe(2);

    // Re-joining with P2 reconnects to Seat 2 instead of creating Seat 3
    const rejoinRes = await joinRoom({
      code: room.code,
      actorId: p2.id,
    });
    expect(rejoinRes.seat.seatNo).toBe(2);

    // Add 2 bots so we have 4 seated players (minimum for Werewolf)
    await addBotSeat({ code: room.code, hostActorId: host.id });
    await addBotSeat({ code: room.code, hostActorId: host.id });

    // Start the Match with deterministic RNG so Seat 1 is Werewolf, Seat 2 is Villager, Seat 3 is Villager, Seat 4 is Seer
    await startMatch({
      code: room.code,
      actorId: host.id,
      rng: () => 0.999,
    });

    const hostSnap = await getRoomSnapshotForActor({
      code: room.code,
      actorId: host.id,
    });
    const p2Snap = await getRoomSnapshotForActor({
      code: room.code,
      actorId: p2.id,
    });

    expect(hostSnap.room.status).toBe("in_match");
    expect(hostSnap.playerView?.myRole).toBe("Werewolf");
    expect(p2Snap.playerView?.myRole).toBe("Villager");
    // P2's Player View must NOT reveal Seat 1's Werewolf role
    expect(
      p2Snap.playerView?.seats.find((s: { seatNo: number }) => s.seatNo === 1)
        ?.role
    ).toBeNull();

    // During NightPhase: Seat 1 (Werewolf) can post to 'werewolf' channel, Seat 2 (Villager) cannot!
    await postChannelMessage({
      code: room.code,
      actorId: host.id,
      channelId: "werewolf",
      content: "Đêm nay cắn ghế số 2 nhé!",
    });

    await expect(
      postChannelMessage({
        code: room.code,
        actorId: p2.id,
        channelId: "werewolf",
        content: "Tôi muốn nghe lén",
      })
    ).rejects.toThrow(/quyền/);

    // Seat 2 (Villager) must not see werewolf channel messages in their snapshot
    const p2AfterWolfChat = await getRoomSnapshotForActor({
      code: room.code,
      actorId: p2.id,
    });
    expect(
      p2AfterWolfChat.messages.some((m) => m.channelId === "werewolf")
    ).toBe(false);

    // Seat 1 (Werewolf) submits night bite on Seat 2; Bot Seer (Seat 4) auto-acts, completing NightActionStep -> DayDiscussionStep
    await submitMatchCommand({
      code: room.code,
      actorId: host.id,
      command: { type: "WEREWOLF_VOTE", targetSeatNo: 2 },
    });

    const daySnap = await getRoomSnapshotForActor({
      code: room.code,
      actorId: host.id,
    });
    expect(daySnap.playerView?.phase).toBe("DayPhase");
    expect(daySnap.playerView?.step).toBe("DayDiscussionStep");
    expect(daySnap.playerView?.lastDawnDeaths).toEqual([2]);

    // Simulate Phase Timer expiration to advance DayDiscussionStep -> DayVotingStep
    await checkAndAdvanceExpiredMatch({
      code: room.code,
      forceExpireForTest: true,
    });

    const votingSnap = await getRoomSnapshotForActor({
      code: room.code,
      actorId: host.id,
    });
    expect(votingSnap.playerView?.step).toBe("DayVotingStep");

    // Dead player (Seat 2) cannot write in Village channel, but CAN write in Graveyard channel
    await expect(
      postChannelMessage({
        code: room.code,
        actorId: p2.id,
        channelId: "village",
        content: "Sói là số 1!",
      })
    ).rejects.toThrow(/quyền/);

    await postChannelMessage({
      code: room.code,
      actorId: p2.id,
      channelId: "graveyard",
      content: "Chào các linh hồn dưới nghĩa địa!",
    });

    // Return to lobby for a Rematch and test Host transfer when Host leaves
    await returnRoomToLobby({
      code: room.code,
      actorId: host.id,
    });
    await leaveRoom({
      code: room.code,
      actorId: host.id,
    });

    const afterHostLeave = await getRoomSnapshotForActor({
      code: room.code,
      actorId: p2.id,
    });
    expect(afterHostLeave.room.hostActorId).toBe(p2.id);
  });

  it("allows Host to remove bots and kick human players in lobby while blocking unauthorized or self kicks", async () => {
    const host = await createOrUpdateGuestActor({ displayName: "Chủ Bàn" });
    const guestA = await createOrUpdateGuestActor({ displayName: "Người Chơi A" });
    const guestB = await createOrUpdateGuestActor({ displayName: "Người Chơi B" });

    const room = await createRoom({
      hostActorId: host.id,
      cartridgeId: "dead-mans-draw",
    });
    await joinRoom({ code: room.code, actorId: guestA.id }); // seat 2
    await addBotSeat({ code: room.code, hostActorId: host.id }); // seat 3 (Bot)
    await joinRoom({ code: room.code, actorId: guestB.id }); // seat 4

    // Non-host cannot kick or remove bot
    await expect(
      removeSeatFromRoom({
        code: room.code,
        hostActorId: guestA.id,
        targetSeatNo: 3,
      })
    ).rejects.toThrow(/Chủ phòng/);

    // Host cannot kick themselves
    await expect(
      removeSeatFromRoom({
        code: room.code,
        hostActorId: host.id,
        targetSeatNo: 1,
      })
    ).rejects.toThrow(/chính mình/);

    // Host removes Bot at seat 3 -> guestB re-numbers cleanly to seat 3
    await removeSeatFromRoom({
      code: room.code,
      hostActorId: host.id,
      targetSeatNo: 3,
    });
    const afterBotRemove = await getRoomSnapshotForActor({
      code: room.code,
      actorId: host.id,
    });
    expect(afterBotRemove.seats.map((s) => s.seatNo)).toEqual([1, 2, 3]);
    expect(afterBotRemove.seats.some((s) => s.isBot)).toBe(false);

    // Host kicks human player guestA at seat 2 -> guestA viewerSeatNo becomes null, guestB re-numbers to seat 2
    await removeSeatFromRoom({
      code: room.code,
      hostActorId: host.id,
      targetSeatNo: 2,
    });
    const kickedView = await getRoomSnapshotForActor({
      code: room.code,
      actorId: guestA.id,
    });
    expect(kickedView.viewerSeatNo).toBeNull();
    expect(kickedView.seats.map((s) => s.actorId)).toEqual([host.id, guestB.id]);
    expect(kickedView.seats.map((s) => s.seatNo)).toEqual([1, 2]);
  });

  it("deletes empty/bot-only lobby rooms on leave and sweeps stale idle rooms via TTL cleanup", async () => {
    const host = await createOrUpdateGuestActor({ displayName: "Chủ Dọn Phòng" });

    // 1. Lobby room with 1 human + 1 bot -> when the last human leaves, room is deleted immediately!
    const botOnlyRoom = await createRoom({
      hostActorId: host.id,
      cartridgeId: "imploding-kittens",
    });
    await addBotSeat({ code: botOnlyRoom.code, hostActorId: host.id });
    await leaveRoom({ code: botOnlyRoom.code, actorId: host.id });
    expect(await findRoomByCode(botOnlyRoom.code)).toBeNull();

    // 2. TTL cleanup: deletes lobby rooms idle > 2h and active rooms idle > 24h, while keeping fresh rooms!
    const staleLobby = await createRoom({
      hostActorId: host.id,
      cartridgeId: "coup",
    });
    const freshLobby = await createRoom({
      hostActorId: host.id,
      cartridgeId: "coup",
    });
    const staleActive = await createRoom({
      hostActorId: host.id,
      cartridgeId: "coup",
    });

    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);
    const twentySixHoursAgo = new Date(Date.now() - 26 * 60 * 60 * 1000);

    await db
      .update(rooms)
      .set({ updatedAt: threeHoursAgo })
      .where(eq(rooms.id, staleLobby.id));
    await db
      .update(rooms)
      .set({ status: "in_match", updatedAt: twentySixHoursAgo })
      .where(eq(rooms.id, staleActive.id));

    const res = await cleanupStaleRooms({ force: true });
    expect(res.deletedCodes).toContain(staleLobby.code);
    expect(res.deletedCodes).toContain(staleActive.code);
    expect(res.deletedCodes).not.toContain(freshLobby.code);

    expect(await findRoomByCode(staleLobby.code)).toBeNull();
    expect(await findRoomByCode(staleActive.code)).toBeNull();
    expect(await findRoomByCode(freshLobby.code)).not.toBeNull();

    // Clean up test's fresh room
    await leaveRoom({ code: freshLobby.code, actorId: host.id });
    expect(await findRoomByCode(freshLobby.code)).toBeNull();
  });
});
