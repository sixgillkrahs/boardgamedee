import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  createOrUpdateGuestActor,
  getActorById,
} from "@/platform/coordinator";
import {
  GOOGLE_OAUTH_STATE_COOKIE,
  signOAuthStateCookie,
  verifyOAuthStateCookie,
  type GoogleOAuthStatePayload,
} from "@/platform/google-auth";

export const ACTOR_COOKIE_NAME = "bg_actor_id";

function getCookieSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.DATABASE_URL ||
    "werewolf-platform-default-hmac-secret"
  );
}

function shouldUseSecureCookie(origin?: string): boolean {
  if (origin) {
    return origin.startsWith("https://");
  }
  const appUrl =
    process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "";
  return appUrl.startsWith("https://");
}

export function signActorId(actorId: string): string {
  const sig = crypto
    .createHmac("sha256", getCookieSecret())
    .update(actorId)
    .digest("base64url");
  return `${actorId}.${sig}`;
}

export function verifySignedActorId(rawCookie: string): string | null {
  const parts = rawCookie.split(".");
  if (parts.length !== 2) return null;
  const [actorId, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getCookieSecret())
    .update(actorId)
    .digest("base64url");
  if (providedSig.length !== expectedSig.length) return null;
  const valid = crypto.timingSafeEqual(
    Buffer.from(providedSig),
    Buffer.from(expectedSig)
  );
  return valid ? actorId : null;
}

export async function getVerifiedActorIdFromCookie(): Promise<string | null> {
  const cookieStore = await cookies();
  const rawValue = cookieStore.get(ACTOR_COOKIE_NAME)?.value;
  if (!rawValue) return null;
  return verifySignedActorId(rawValue);
}

export async function getCurrentActor() {
  const actorId = await getVerifiedActorIdFromCookie();
  if (!actorId) return null;
  return getActorById(actorId);
}

export async function ensureCurrentActor(fallbackName?: string) {
  const existing = await getCurrentActor();
  if (existing) return existing;

  const created = await createOrUpdateGuestActor({
    displayName: fallbackName ?? "",
  });
  await setActorCookie(created.id);
  return created;
}

export async function setActorCookie(actorId: string, origin?: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACTOR_COOKIE_NAME, signActorId(actorId), {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(origin),
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function clearActorCookie(origin?: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACTOR_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(origin),
    path: "/",
    maxAge: 0,
  });
}

export async function setGoogleOAuthStateCookie(
  payload: GoogleOAuthStatePayload,
  origin?: string
) {
  const cookieStore = await cookies();
  cookieStore.set(GOOGLE_OAUTH_STATE_COOKIE, signOAuthStateCookie(payload), {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(origin),
    path: "/",
    maxAge: 60 * 10, // 10 minutes
  });
}

export async function consumeGoogleOAuthStateCookie(
  origin?: string
): Promise<GoogleOAuthStatePayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  cookieStore.set(GOOGLE_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(origin),
    path: "/",
    maxAge: 0,
  });
  return verifyOAuthStateCookie(raw);
}
