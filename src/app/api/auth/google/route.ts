import { NextResponse } from "next/server";
import {
  appendQueryParam,
  buildGoogleAuthorizationUrl,
  buildGoogleRedirectUri,
  createOAuthNonce,
  createPkcePair,
  getGoogleOAuthConfig,
  resolveAppOrigin,
  sanitizeReturnTo,
} from "@/platform/google-auth";
import { setGoogleOAuthStateCookie } from "@/platform/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = resolveAppOrigin(request);
  const returnTo = sanitizeReturnTo(url.searchParams.get("returnTo"));
  const config = getGoogleOAuthConfig();

  if (!config) {
    return NextResponse.redirect(
      appendQueryParam(origin, returnTo, "authError", "google_not_configured")
    );
  }

  const nonce = createOAuthNonce();
  const { codeVerifier, codeChallenge } = createPkcePair();
  const redirectUri = buildGoogleRedirectUri(request);

  await setGoogleOAuthStateCookie(
    {
      nonce,
      codeVerifier,
      returnTo,
      issuedAt: Date.now(),
    },
    origin
  );

  const authUrl = buildGoogleAuthorizationUrl({
    clientId: config.clientId,
    redirectUri,
    stateNonce: nonce,
    codeChallenge,
  });

  return NextResponse.redirect(authUrl);
}
