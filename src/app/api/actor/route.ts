import { NextResponse } from "next/server";
import { isAdminActor } from "@/platform/admin";
import { createOrUpdateGuestActor } from "@/platform/coordinator";
import {
  buildGoogleRedirectUri,
  isGoogleOAuthConfigured,
} from "@/platform/google-auth";
import {
  getCurrentActor,
  setActorCookie,
} from "@/platform/session";

export async function GET(request: Request) {
  try {
    const actor = await getCurrentActor();
    return NextResponse.json({
      actor,
      isAdmin: isAdminActor(actor),
      googleOAuthConfigured: isGoogleOAuthConfigured(),
      googleRedirectUri: buildGoogleRedirectUri(request),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Lỗi tải thông tin người chơi" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const current = await getCurrentActor();

    if (body.mode === "google") {
      return NextResponse.json(
        {
          error:
            "Vui lòng xác thực trực tiếp qua Google OAuth (/api/auth/google).",
        },
        { status: 400 }
      );
    }

    const displayName = String(body.displayName ?? "").trim();
    if (!displayName) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên hiển thị của bạn." },
        { status: 400 }
      );
    }

    const actor = await createOrUpdateGuestActor({
      actorId: current?.id ?? null,
      displayName,
    });
    await setActorCookie(actor.id);
    return NextResponse.json({ actor });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Không thể cập nhật danh tính" },
      { status: 400 }
    );
  }
}
