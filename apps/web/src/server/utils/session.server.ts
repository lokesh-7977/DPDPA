import { createHash } from "node:crypto";
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";
import { serverEnv } from "../../config/env.ts";
import { createApi } from "../integrations/dpdpa-api/client.server.ts";
import { sessionCookieNames } from "./cookie-names.ts";

/**
 * BFF session. The API issues a 15-min access JWT (body) and a rotating refresh token
 * (Set-Cookie `dpdpa_rt`, path /auth). This server keeps both in its own HttpOnly cookies on the
 * web origin, so no token is ever readable by browser JavaScript.
 */

/** Cookie the API uses for the refresh token (apps/api http/session-cookie.ts). */
const API_REFRESH_COOKIE = "dpdpa_rt";
/** Renew the access token this long before the API's expiry. */
const ACCESS_SKEW_SECONDS = 30;

const isProd = () => serverEnv().NODE_ENV === "production";

// __Host- binds the cookie to this exact origin (Secure, Path=/, no Domain). Needs https, so prod only.
const cookieNames = () => sessionCookieNames(isProd());

const cookieOptions = () => ({
  httpOnly: true,
  secure: isProd(),
  // Lax, not Strict: links from emails (invitations, digests) must arrive signed in.
  sameSite: "lax" as const,
  path: "/",
});

export type IssuedSession = {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpires: Date | undefined;
};

export function readSessionCookies() {
  const n = cookieNames();
  return {
    accessToken: getCookie(n.access) ?? null,
    refreshToken: getCookie(n.refresh) ?? null,
    orgId: getCookie(n.org) ?? null,
  };
}

export function writeSession(s: IssuedSession): void {
  const n = cookieNames();
  const base = cookieOptions();
  setCookie(n.access, s.accessToken, {
    ...base,
    maxAge: Math.max(s.expiresIn - ACCESS_SKEW_SECONDS, 1),
  });
  setCookie(n.refresh, s.refreshToken, { ...base, expires: s.refreshExpires });
}

export function writeActiveOrg(orgId: string): void {
  setCookie(cookieNames().org, orgId, { ...cookieOptions(), maxAge: 60 * 60 * 24 * 365 });
}

export function clearSession(): void {
  const n = cookieNames();
  const base = cookieOptions();
  deleteCookie(n.access, base);
  deleteCookie(n.refresh, base);
}

/** The API's refresh token from a response's Set-Cookie headers. */
function refreshCookieFrom(headers: Headers): { value: string; expires: Date | undefined } | null {
  for (const line of headers.getSetCookie()) {
    const [pair, ...attrs] = line.split(";");
    if (!pair) continue;
    const eq = pair.indexOf("=");
    if (pair.slice(0, eq).trim() !== API_REFRESH_COOKIE) continue;
    const value = decodeURIComponent(pair.slice(eq + 1).trim());
    if (!value) return null;
    let expires: Date | undefined;
    for (const attr of attrs) {
      const [k, v] = attr.split("=").map((s) => s.trim());
      if (k?.toLowerCase() === "max-age" && v) expires = new Date(Date.now() + Number(v) * 1000);
      if (k?.toLowerCase() === "expires" && v && !expires) expires = new Date(v);
    }
    return { value, expires };
  }
  return null;
}

/**
 * Turns an API session response (login, refresh, password change, invitation accept) into
 * an IssuedSession. Null when the API did not set a refresh cookie.
 */
export function sessionFrom(
  headers: Headers,
  body: { accessToken: string; expiresIn: number },
): IssuedSession | null {
  const rt = refreshCookieFrom(headers);
  if (!rt) return null;
  return {
    accessToken: body.accessToken,
    expiresIn: body.expiresIn,
    refreshToken: rt.value,
    refreshExpires: rt.expires,
  };
}

type RefreshResult =
  | { kind: "ok"; session: IssuedSession }
  /** Refresh token missing, expired, revoked or reused: sign out. */
  | { kind: "invalid" }
  /** Another request already rotated it (the browser holds the newer cookie): keep cookies. */
  | { kind: "conflict" };

async function callRefresh(refreshToken: string): Promise<RefreshResult> {
  const res = await createApi().auth.refresh.$post(undefined, {
    headers: { cookie: `${API_REFRESH_COOKIE}=${encodeURIComponent(refreshToken)}` },
  });
  if (res.status === 409) return { kind: "conflict" };
  if (!res.ok) return { kind: "invalid" };
  const body = await res.json();
  const session = sessionFrom(res.headers, body);
  return session ? { kind: "ok", session } : { kind: "invalid" };
}

/**
 * Refresh tokens rotate and the API treats reuse as theft (revokes the family). Several server
 * functions of one page load can see the same expired access cookie at once (SSR reads the
 * request's cookies, not the ones just set), so each old refresh token is exchanged once and the
 * result shared for a short window. In-process only: with several web instances, route a session
 * to one instance or move this to a shared store.
 */
const REUSE_WINDOW_MS = 30_000;
const refreshes = new Map<string, { at: number; result: Promise<RefreshResult> }>();

function refreshOnce(refreshToken: string): Promise<RefreshResult> {
  const now = Date.now();
  for (const [k, v] of refreshes) if (now - v.at > REUSE_WINDOW_MS) refreshes.delete(k);
  const key = createHash("sha256").update(refreshToken).digest("base64url");
  const hit = refreshes.get(key);
  if (hit) return hit.result;
  const result = callRefresh(refreshToken).catch((): RefreshResult => {
    refreshes.delete(key); // network failure: allow a retry
    return { kind: "conflict" };
  });
  refreshes.set(key, { at: now, result });
  return result;
}

/** A valid access token for this request (refreshing if needed), or null when signed out. */
export async function resolveAccessToken(): Promise<string | null> {
  const { accessToken, refreshToken } = readSessionCookies();
  if (accessToken) return accessToken;
  if (!refreshToken) return null;
  const result = await refreshOnce(refreshToken);
  if (result.kind === "ok") {
    writeSession(result.session);
    return result.session.accessToken;
  }
  if (result.kind === "invalid") clearSession();
  return null;
}

/** Revokes the refresh-token family at the API (best effort) and clears local cookies. */
export async function endSession(): Promise<void> {
  const { refreshToken } = readSessionCookies();
  clearSession();
  if (!refreshToken) return;
  await createApi()
    .auth.logout.$post(undefined, {
      headers: { cookie: `${API_REFRESH_COOKIE}=${encodeURIComponent(refreshToken)}` },
    })
    .catch(() => undefined);
}
