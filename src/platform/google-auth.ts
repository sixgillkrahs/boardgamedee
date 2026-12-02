import crypto from "node:crypto";

export const GOOGLE_OAUTH_STATE_COOKIE = "bg_google_oauth_state";
const STATE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
}

export interface GoogleOAuthStatePayload {
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  issuedAt: number;
}

export interface GoogleUserProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.DATABASE_URL ||
    "werewolf-platform-default-hmac-secret"
  );
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isGoogleOAuthConfigured(): boolean {
  return getGoogleOAuthConfig() !== null;
}

/**
 * Prevents Open Redirect vulnerabilities by only allowing relative internal paths
 * starting with a single `/` (rejecting `//evil.com`, `https://...`, `javascript:...`, etc.).
 */
export function sanitizeReturnTo(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

/**
 * Resolves the public origin cleanly across localhost and reverse proxies
 * (Vercel, Cloudflare, Nginx, Render) so `redirect_uri` always matches Google Console.
 */
export function resolveAppOrigin(request: Request): string {
  const configured =
    process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through to request headers
    }
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  if (forwardedHost) {
    const proto = forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : "https";
    return `${proto}://${forwardedHost}`;
  }

  return new URL(request.url).origin;
}

export function buildGoogleRedirectUri(request: Request): string {
  return `${resolveAppOrigin(request)}/api/auth/google/callback`;
}

/** Generates a standard RFC 7636 PKCE pair (`S256`). */
export function createPkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function createOAuthNonce(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function signOAuthStateCookie(payload: GoogleOAuthStatePayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyOAuthStateCookie(
  rawCookie: string | undefined | null,
  nowMs = Date.now()
): GoogleOAuthStatePayload | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  if (providedSig.length !== expectedSig.length) return null;
  const valid = crypto.timingSafeEqual(
    Buffer.from(providedSig),
    Buffer.from(expectedSig)
  );
  if (!valid) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as GoogleOAuthStatePayload;
    if (
      !parsed ||
      typeof parsed.nonce !== "string" ||
      typeof parsed.codeVerifier !== "string" ||
      typeof parsed.returnTo !== "string" ||
      typeof parsed.issuedAt !== "number"
    ) {
      return null;
    }
    if (nowMs - parsed.issuedAt > STATE_MAX_AGE_MS || parsed.issuedAt > nowMs + 60_000) {
      return null;
    }
    return {
      ...parsed,
      returnTo: sanitizeReturnTo(parsed.returnTo),
    };
  } catch {
    return null;
  }
}

export function buildGoogleAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  stateNonce: string;
  codeChallenge: string;
}): URL {
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", params.clientId);
  authUrl.searchParams.set("redirect_uri", params.redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", params.stateNonce);
  authUrl.searchParams.set("code_challenge", params.codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("prompt", "select_account");
  return authUrl;
}

export function appendQueryParam(
  origin: string,
  returnTo: string,
  key: string,
  value: string
): URL {
  const safePath = sanitizeReturnTo(returnTo);
  const dest = new URL(safePath, origin);
  dest.searchParams.set(key, value);
  return dest;
}

export async function exchangeGoogleCodeForProfile(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
  fetchImpl?: typeof fetch;
}): Promise<GoogleUserProfile> {
  const doFetch = params.fetchImpl ?? fetch;

  const tokenRes = await doFetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: params.clientId,
      client_secret: params.clientSecret,
      redirect_uri: params.redirectUri,
      code_verifier: params.codeVerifier,
      grant_type: "authorization_code",
    }),
  });

  const tokenData = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description ||
        tokenData.error ||
        "Không thể đổi mã xác thực Google."
    );
  }

  const profileRes = await doFetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }
  );
  const profile = (await profileRes.json().catch(() => ({}))) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  if (!profileRes.ok || !profile.sub) {
    throw new Error("Không thể đọc hồ sơ tài khoản Google.");
  }

  const email = String(profile.email ?? "").trim();
  const name =
    String(profile.name ?? "").trim() ||
    email.split("@")[0] ||
    "Người Chơi Google";
  const picture =
    typeof profile.picture === "string" &&
    profile.picture.startsWith("https://")
      ? profile.picture
      : null;

  return {
    sub: String(profile.sub),
    email,
    emailVerified: Boolean(profile.email_verified),
    name,
    picture,
  };
}
