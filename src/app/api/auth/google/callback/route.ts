import { NextResponse } from "next/server";
import { upgradeOrSignInGoogleActor } from "@/platform/coordinator";
import {
  appendQueryParam,
  buildGoogleRedirectUri,
  exchangeGoogleCodeForProfile,
  getGoogleOAuthConfig,
  resolveAppOrigin,
} from "@/platform/google-auth";
import {
  consumeGoogleOAuthStateCookie,
  getCurrentActor,
  setActorCookie,
} from "@/platform/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = resolveAppOrigin(request);
  const oauthError = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");

  // Always consume & verify the one-time signed CSRF + PKCE cookie
  const storedState = await consumeGoogleOAuthStateCookie(origin);
  const returnTo = storedState?.returnTo ?? "/";

  if (oauthError) {
    const errKey =
      oauthError === "access_denied" ? "cancelled" : "google_oauth_failed";
    return NextResponse.redirect(
      appendQueryParam(origin, returnTo, "authError", errKey)
    );
  }

  const config = getGoogleOAuthConfig();
  if (!config) {
    return NextResponse.redirect(
      appendQueryParam(origin, returnTo, "authError", "google_not_configured")
    );
  }

  if (
    !code ||
    !storedState ||
    !returnedState ||
    storedState.nonce !== returnedState
  ) {
    return NextResponse.redirect(
      appendQueryParam(origin, returnTo, "authError", "invalid_state")
    );
  }

  try {
    const redirectUri = buildGoogleRedirectUri(request);
    const profile = await exchangeGoogleCodeForProfile({
      code,
      codeVerifier: storedState.codeVerifier,
      redirectUri,
      clientId: config.clientId,
      clientSecret: config.clientSecret,
    });

    const current = await getCurrentActor();
    const actor = await upgradeOrSignInGoogleActor({
      currentActorId: current?.id ?? null,
      googleSub: profile.sub,
      email: profile.email,
      displayName: profile.name,
      avatarUrl: profile.picture,
    });

    await setActorCookie(actor.id, origin);
    const linkedInPlace = Boolean(current?.isGuest && actor.id === current.id);
    const successTag = linkedInPlace ? "google_linked" : "google_signed_in";
    return NextResponse.redirect(
      appendQueryParam(origin, returnTo, "authSuccess", successTag)
    );
  } catch (err) {
    console.error("[Google OAuth callback error]", err);
    return NextResponse.redirect(
      appendQueryParam(origin, returnTo, "authError", "google_exchange_failed")
    );
  }
}
