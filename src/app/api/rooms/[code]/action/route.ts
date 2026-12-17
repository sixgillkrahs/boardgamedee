import { NextResponse } from "next/server";
import {
  addBotSeat,
  findRoomByCode,
  getActorById,
  getRoomSnapshotForActor,
  joinRoom,
  leaveRoom,
  postChannelMessage,
  removeSeatFromRoom,
  returnRoomToLobby,
  startMatch,
  submitMatchCommandAndGetSnapshot,
  updateRoomConfig,
} from "@/platform/coordinator";
import {
  ensureCurrentActor,
  getCurrentActor,
  getVerifiedActorIdFromCookie,
} from "@/platform/session";
import {
  consumeRoomPingQuota,
  publishRoomLivePreview,
  publishRoomPing,
  VALID_ROOM_PING_KINDS,
  type RoomPingEvent,
  type RoomPingKind,
} from "@/platform/event-bus";
import type { ChannelId } from "@/cartridges/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const actor = await getCurrentActor();
    const snapshot = await getRoomSnapshotForActor({
      code,
      actorId: actor?.id ?? null,
    });
    return NextResponse.json({ snapshot, actor });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Không tìm thấy phòng chơi." },
      { status: 404 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const body = await request.json();

    // Ephemeral real-time Ping fast-path: zero DB writes, LoL-style 3-burst cooldown!
    if (body.type === "SEND_PING") {
      const kind = String(body.kind ?? "question") as RoomPingKind;
      if (!VALID_ROOM_PING_KINDS.has(kind)) {
        return NextResponse.json(
          { error: "Loại Ping không hợp lệ." },
          { status: 400 }
        );
      }

      const cookieActorId = await getVerifiedActorIdFromCookie();
      const hintedName =
        typeof body.senderName === "string"
          ? body.senderName.trim().slice(0, 28)
          : "";
      let actorId: string;
      let displayName: string;

      // Zero-DB fast-path when HMAC-verified cookie actor + display name are already present
      if (cookieActorId && hintedName) {
        actorId = cookieActorId;
        displayName = hintedName;
      } else {
        let actor = cookieActorId ? await getActorById(cookieActorId) : null;
        if (!actor) {
          actor = await ensureCurrentActor(
  typeof body.displayName === "string" ? body.displayName : undefined
);
        }
        actorId = actor.id;
        displayName = actor.displayName;
      }

      const normalizedCode = code.trim().toUpperCase();
      const quota = consumeRoomPingQuota(normalizedCode, actorId);
      if (!quota.allowed) {
        return NextResponse.json(
          {
            error: `Bình tĩnh nào! Chờ ${Math.ceil(quota.retryAfterMs / 1000)}s nữa rồi ping tiếp nhé.`,
            retryAfterMs: quota.retryAfterMs,
          },
          { status: 429 }
        );
      }

      const wx =
        typeof body.wx === "number" && Number.isFinite(body.wx)
          ? Math.max(-60, Math.min(60, body.wx))
          : undefined;
      const wy =
        typeof body.wy === "number" && Number.isFinite(body.wy)
          ? Math.max(-60, Math.min(60, body.wy))
          : undefined;
      const phraseVi =
        typeof body.phraseVi === "string"
          ? body.phraseVi.trim().slice(0, 64) || undefined
          : undefined;
      const senderSeatNo =
        typeof body.senderSeatNo === "number" && Number.isFinite(body.senderSeatNo)
          ? body.senderSeatNo
          : null;

      const ping: RoomPingEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        code: normalizedCode,
        kind,
        senderActorId: actorId,
        senderName: displayName,
        senderSeatNo,
        wx,
        wy,
        phraseVi,
        createdAtMs: Date.now(),
      };
      publishRoomPing(ping);
      return NextResponse.json({ ok: true, ping, remaining: quota.remaining });
    }

    // Ephemeral real-time Live Patch Preview fast-path (zero DB writes!)
    if (body.type === "LIVE_PREVIEW") {
      const cookieActorId = await getVerifiedActorIdFromCookie();
      if (!cookieActorId) {
        return NextResponse.json({ error: "Chưa xác thực người chơi." }, { status: 401 });
      }
      const cartridgeId =
        typeof body.cartridgeId === "string" ? body.cartridgeId.trim() : "";
      const actorSeatNo = Number(body.actorSeatNo);
      if (
        !cartridgeId ||
        cartridgeId.length > 32 ||
        !Number.isFinite(actorSeatNo)
      ) {
        return NextResponse.json({ error: "Dữ liệu preview không hợp lệ." }, { status: 400 });
      }

      let previewPayload: Record<string, unknown> | null = null;
      if (body.preview !== null && body.preview !== undefined) {
        if (typeof body.preview !== "object" || Array.isArray(body.preview)) {
          return NextResponse.json({ error: "Preview phải là object hoặc null." }, { status: 400 });
        }
        const serialized = JSON.stringify(body.preview);
        if (serialized.length > 512) {
          return NextResponse.json({ error: "Preview vượt quá kích thước cho phép." }, { status: 400 });
        }
        previewPayload = body.preview as Record<string, unknown>;
      }

      publishRoomLivePreview({
        code: code.trim().toUpperCase(),
        cartridgeId,
        actorSeatNo,
        preview: previewPayload,
        updatedAtMs: Date.now(),
      });
      return NextResponse.json({ ok: true });
    }

    // Đường đi nhanh cho MATCH_COMMAND: song song hóa đọc actor + room và dựng snapshot không query lại
    if (body.type === "MATCH_COMMAND") {
      const cookieActorId = await getVerifiedActorIdFromCookie();
      let actor = null;
      let preloadedRoom = undefined;

      if (cookieActorId) {
        const [foundActor, foundRoom] = await Promise.all([
          getActorById(cookieActorId),
          findRoomByCode(code),
        ]);
        actor = foundActor;
        preloadedRoom = foundRoom;
      }

      if (!actor) {
        actor = await ensureCurrentActor(
  typeof body.displayName === "string" ? body.displayName : undefined
);
      }

      const snapshot = await submitMatchCommandAndGetSnapshot({
        code,
        actorId: actor.id,
        command: body.command,
        preloadedRoom,
      });
      return NextResponse.json({ snapshot, actor });
    }

    const actor = await ensureCurrentActor(
  typeof body.displayName === "string" ? body.displayName : undefined
);

    switch (body.type) {
      case "JOIN": {
        await joinRoom({ code, actorId: actor.id });
        break;
      }
      case "ADD_BOT": {
        await addBotSeat({ code, hostActorId: actor.id });
        break;
      }
      case "REMOVE_SEAT":
      case "KICK_SEAT": {
        await removeSeatFromRoom({
          code,
          hostActorId: actor.id,
          targetSeatNo: Number(body.targetSeatNo),
        });
        break;
      }
      case "LEAVE": {
        const result = await leaveRoom({ code, actorId: actor.id });
        if (result?.roomDeleted) {
          return NextResponse.json({
            ok: true,
            roomDeleted: true,
            snapshot: null,
            actor,
          });
        }
        break;
      }
      case "UPDATE_CONFIG": {
        await updateRoomConfig({
          code,
          actorId: actor.id,
          config: body.config,
        });
        break;
      }
      case "START_MATCH": {
        await startMatch({ code, actorId: actor.id });
        break;
      }
      case "SEND_MESSAGE": {
        await postChannelMessage({
          code,
          actorId: actor.id,
          channelId: body.channelId as ChannelId,
          content: String(body.content ?? ""),
        });
        break;
      }
      case "REMATCH": {
        await returnRoomToLobby({ code, actorId: actor.id });
        break;
      }
      default:
        return NextResponse.json(
          { error: "Loại hành động không được hỗ trợ." },
          { status: 400 }
        );
    }

    const snapshot = await getRoomSnapshotForActor({
      code,
      actorId: actor.id,
      skipExpiryCheck: true,
    });
    return NextResponse.json({ snapshot, actor });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Thao tác không thành công." },
      { status: 400 }
    );
  }
}
