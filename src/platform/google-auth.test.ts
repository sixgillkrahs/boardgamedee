import { describe, expect, it } from "vitest";
import {
  appendQueryParam,
  buildGoogleAuthorizationUrl,
  createOAuthNonce,
  createPkcePair,
  exchangeGoogleCodeForProfile,
  resolveAppOrigin,
  sanitizeReturnTo,
  signOAuthStateCookie,
  verifyOAuthStateCookie,
} from "./google-auth";

describe("Google OAuth 2.0 Core (PKCE + CSRF State)", () => {
  it("sanitizes returnTo to prevent open redirect attacks", () => {
    expect(sanitizeReturnTo("/")).toBe("/");
    expect(sanitizeReturnTo("/rooms/ABC123")).toBe("/rooms/ABC123");
    expect(sanitizeReturnTo("/rooms/ABC123?tab=chat")).toBe("/rooms/ABC123?tab=chat");
    expect(sanitizeReturnTo("https://evil.com/phish")).toBe("/");
    expect(sanitizeReturnTo("//evil.com/phish")).toBe("/");
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe("/");
    expect(sanitizeReturnTo("/\\evil.com")).toBe("/");
    expect(sanitizeReturnTo(null)).toBe("/");
  });

  it("signs, verifies, and rejects tampered or expired OAuth state cookies", () => {
    const now = 1_700_000_000_000;
    const pkce = createPkcePair();
    const nonce = createOAuthNonce();
    const cookie = signOAuthStateCookie({
      nonce,
      codeVerifier: pkce.codeVerifier,
      returnTo: "/rooms/WOLF88",
      issuedAt: now,
    });

    const verified = verifyOAuthStateCookie(cookie, now + 5_000);
    expect(verified).not.toBeNull();
    expect(verified?.nonce).toBe(nonce);
    expect(verified?.codeVerifier).toBe(pkce.codeVerifier);
    expect(verified?.returnTo).toBe("/rooms/WOLF88");

    // Tampered signature must fail
    const tampered = `${cookie.slice(0, -4)}AAAA`;
    expect(verifyOAuthStateCookie(tampered, now + 5_000)).toBeNull();

    // Expired state (>10 minutes) must fail
    expect(verifyOAuthStateCookie(cookie, now + 11 * 60 * 1000)).toBeNull();
  });

  it("builds a compliant Google OAuth 2.0 PKCE authorization URL", () => {
    const pkce = createPkcePair();
    const authUrl = buildGoogleAuthorizationUrl({
      clientId: "test-client-id.apps.googleusercontent.com",
      redirectUri: "https://boardgamedee.com/api/auth/google/callback",
      stateNonce: "nonce-123",
      codeChallenge: pkce.codeChallenge,
    });

    expect(authUrl.origin).toBe("https://accounts.google.com");
    expect(authUrl.searchParams.get("client_id")).toBe(
      "test-client-id.apps.googleusercontent.com"
    );
    expect(authUrl.searchParams.get("response_type")).toBe("code");
    expect(authUrl.searchParams.get("scope")).toBe("openid email profile");
    expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authUrl.searchParams.get("code_challenge")).toBe(pkce.codeChallenge);
    expect(authUrl.searchParams.get("state")).toBe("nonce-123");
    expect(authUrl.searchParams.get("prompt")).toBe("select_account");
  });

  it("resolves forwarded reverse-proxy origin cleanly", () => {
    const prevAppUrl = process.env.APP_URL;
    const prevPubUrl = process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    try {
      const req = new Request("http://127.0.0.1:3000/api/auth/google", {
        headers: {
          "x-forwarded-proto": "https",
          "x-forwarded-host": "play.boardgamedee.com",
        },
      });
      expect(resolveAppOrigin(req)).toBe("https://play.boardgamedee.com");
    } finally {
      if (prevAppUrl !== undefined) process.env.APP_URL = prevAppUrl;
      if (prevPubUrl !== undefined) process.env.NEXT_PUBLIC_APP_URL = prevPubUrl;
    }
  });

  it("exchanges auth code with PKCE code_verifier and extracts verified Google profile", async () => {
    const calls: Array<{ url: string; body?: string }> = [];
    const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: init?.body ? String(init.body) : undefined });
      if (url.includes("oauth2.googleapis.com/token")) {
        return new Response(JSON.stringify({ access_token: "ya29.mock-token" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          sub: "109876543210",
          email: "player@gmail.com",
          email_verified: true,
          name: "Minh Quân",
          picture: "https://lh3.googleusercontent.com/a/mock-avatar",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const profile = await exchangeGoogleCodeForProfile({
      code: "4/mock-code",
      codeVerifier: "verifier-xyz",
      redirectUri: "http://localhost:3000/api/auth/google/callback",
      clientId: "cid",
      clientSecret: "csec",
      fetchImpl: mockFetch,
    });

    expect(calls).toHaveLength(2);
    expect(calls[0].body).toContain("code_verifier=verifier-xyz");
    expect(profile).toEqual({
      sub: "109876543210",
      email: "player@gmail.com",
      emailVerified: true,
      name: "Minh Quân",
      picture: "https://lh3.googleusercontent.com/a/mock-avatar",
    });

    const redirect = appendQueryParam(
      "https://boardgamedee.com",
      "/rooms/AZUL99",
      "authSuccess",
      "google_linked"
    );
    expect(redirect.toString()).toBe(
      "https://boardgamedee.com/rooms/AZUL99?authSuccess=google_linked"
    );
  });
});
