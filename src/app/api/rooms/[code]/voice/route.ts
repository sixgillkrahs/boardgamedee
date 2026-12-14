import { NextResponse } from "next/server";
import { getActorById } from "@/platform/coordinator";
import {
  ensureCurrentActor,
  getVerifiedActorIdFromCookie,
} from "@/platform/session";
import {
  joinVoiceRoomDb,
  leaveVoiceRoomDb,
  pollVoiceRoomDb,
  relayVoiceSignalDb,
  updateVoiceStateDb,
} from "@/platform/voice-store";
import type { VoiceSignalPayload } from "@/platform/voice-bus";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normalizedCode = code.trim().toUpperCase();
    const url = new URL(request.url);
    const afterRaw = Number(url.searchParams.get("afterId") ?? "0");
    const afterSignalId =
      Number.isFinite(afterRaw) && afterRaw > 0 ? Math.floor(afterRaw) : 0;

    const actorId = await getVerifiedActorIdFromCookie();
    const data = await pollVoiceRoomDb({
      code: normalizedCode,
      actorId,
      afterSignalId,
    });

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể đồng bộ kênh thoại.",
      },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normalizedCode = code.trim().toUpperCase();
    const raw = await request.text();
    const body = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;

    const cookieActorId = await getVerifiedActorIdFromCookie();
    const hintedName =
      typeof body.displayName === "string"
        ? body.displayName.trim().slice(0, 32)
        : "";
    const hintedAvatar =
      typeof body.avatarUrl === "string" ? body.avatarUrl : null;

    let actorId: string;
    let displayName: string;
    let avatarUrl: string | null = hintedAvatar;

    // Fast path using HMAC-verified actor cookie when displayName is already known
    if (cookieActorId && hintedName) {
      actorId = cookieActorId;
      displayName = hintedName;
    } else {
      let actor = cookieActorId ? await getActorById(cookieActorId) : null;
      if (!actor) {
        actor = await ensureCurrentActor(hintedName || undefined);
      }
      actorId = actor.id;
      displayName = hintedName || actor.displayName;
      avatarUrl = hintedAvatar ?? actor.avatarUrl ?? null;
    }

    switch (body.type) {
      case "JOIN": {
        const seatNo =
          typeof body.seatNo === "number" && Number.isFinite(body.seatNo)
            ? body.seatNo
            : null;
        const result = await joinVoiceRoomDb({
          code: normalizedCode,
          actorId,
          displayName,
          seatNo,
          avatarUrl,
          muted: typeof body.muted === "boolean" ? body.muted : false,
        });
        return NextResponse.json({
          ok: true,
          actorId,
          participants: result.participants,
          latestSignalId: result.latestSignalId,
        });
      }

      case "LEAVE": {
        const participants = await leaveVoiceRoomDb(normalizedCode, actorId);
        return NextResponse.json({ ok: true, participants });
      }

      case "STATE": {
        const result = await updateVoiceStateDb({
          code: normalizedCode,
          actorId,
          muted: typeof body.muted === "boolean" ? body.muted : undefined,
          speaking:
            typeof body.speaking === "boolean" ? body.speaking : undefined,
        });
        return NextResponse.json({
          ok: result.ok,
          participants: result.participants,
        });
      }

      case "HEARTBEAT": {
        const result = await updateVoiceStateDb({
          code: normalizedCode,
          actorId,
        });
        return NextResponse.json({
          ok: result.ok,
          participants: result.participants,
        });
      }

      case "SIGNAL": {
        const toActorId =
          typeof body.toActorId === "string" ? body.toActorId.trim() : "";
        const payload = body.payload as VoiceSignalPayload;
        const relayed = await relayVoiceSignalDb({
          code: normalizedCode,
          fromActorId: actorId,
          toActorId,
          payload,
        });
        if (!relayed.ok) {
          return NextResponse.json(
            { error: relayed.error ?? "Chuyển tiếp tín hiệu thất bại." },
            { status: 400 }
          );
        }
        return NextResponse.json({ ok: true, signalId: relayed.signalId });
      }

      default:
        return NextResponse.json(
          { error: "Loại tín hiệu thoại không hợp lệ." },
          { status: 400 }
        );
    }
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Thao tác thoại không thành công.",
      },
      { status: 400 }
    );
  }
}
