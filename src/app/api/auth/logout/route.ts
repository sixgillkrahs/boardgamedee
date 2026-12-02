import { NextResponse } from "next/server";
import { resolveAppOrigin } from "@/platform/google-auth";
import { clearActorCookie } from "@/platform/session";

export async function POST(request: Request) {
  try {
    const origin = resolveAppOrigin(request);
    await clearActorCookie(origin);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Không thể đăng xuất." },
      { status: 500 }
    );
  }
}
