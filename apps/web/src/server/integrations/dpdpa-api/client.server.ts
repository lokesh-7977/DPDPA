import type { ApiErrorCode, AppType } from "api/client";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { hc, type ClientResponse } from "hono/client";
import type { StatusCode, SuccessStatusCode } from "hono/utils/http-status";
import { serverEnv } from "../../../config/env.ts";
import { ApiError } from "./errors.ts";

/** Error body after unwrapping the API's error envelope. */
export type ApiErrorBody = {
  error: string;
  code: ApiErrorCode;
  issues?: unknown;
  details?: Record<string, unknown>;
};

type Envelope =
  | { status: number; detail: string; data: unknown }
  | {
      status: number;
      error: {
        code: ApiErrorCode;
        message: string;
        issues?: unknown;
        details?: Record<string, unknown>;
      };
    };

const isEnvelope = (b: unknown): b is Envelope => {
  if (!b || typeof b !== "object") return false;
  const o = b as Record<string, unknown>;
  if (typeof o.status !== "number") return false;
  if ("data" in o) return typeof o.detail === "string";
  const e = o.error as Record<string, unknown> | undefined;
  return !!e && typeof e === "object" && typeof e.code === "string" && typeof e.message === "string";
};

/**
 * The API wraps JSON responses (apps/api http/middleware/envelope.ts) and marks them with
 * `X-Envelope: 1`. The typed client describes the data itself, so a marked response is unwrapped
 * here: success → `data`; error → `{ error, code, issues?, details? }`. Downloads and anything
 * unmarked pass through untouched. Headers (incl. every Set-Cookie) are kept.
 */
async function unwrappingFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init);
  if (res.headers.get("x-envelope") !== "1") return res;
  const text = await res.text();
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  // Node fetch already decoded the body: the encoding header no longer applies.
  headers.delete("content-encoding");
  const rebuild = (body: string) =>
    new Response(body, { status: res.status, statusText: res.statusText, headers });
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return rebuild(text);
  }
  if (!isEnvelope(parsed)) return rebuild(text);
  const inner: unknown =
    "data" in parsed
      ? parsed.data
      : ({
          error: parsed.error.message,
          code: parsed.error.code,
          ...(parsed.error.issues ? { issues: parsed.error.issues } : {}),
          ...(parsed.error.details ? { details: parsed.error.details } : {}),
        } satisfies ApiErrorBody);
  return rebuild(JSON.stringify(inner));
}

export { ApiError };

/** Body type of the 2xx members of a Hono response union (error variants dropped). */
type SuccessBody<R> =
  R extends ClientResponse<infer T, infer S, infer _F> ? (S extends SuccessStatusCode ? T : never) : never;

/** The 2xx JSON of a typed client response, or throws ApiError. */
export async function unwrap<R extends ClientResponse<unknown, StatusCode, string>>(
  res: R,
): Promise<SuccessBody<R>> {
  if (res.ok) return (await res.json()) as SuccessBody<R>;
  const body = (await res.json().catch(() => null)) as Partial<ApiErrorBody> | null;
  throw new ApiError(
    res.status,
    body?.code ?? "ERROR",
    body?.error ?? res.statusText ?? "Request failed",
    body?.issues,
    body?.details,
  );
}

/** For 204 responses: throws ApiError on failure, returns nothing. */
export async function expectOk(res: ClientResponse<unknown, StatusCode, string>): Promise<void> {
  if (res.ok) return;
  await unwrap(res);
}

/**
 * The browser's address and user agent, passed on so the API's rate limits and audit trail see
 * the person, not this server. The API reads the LAST X-Forwarded-For entry and only with
 * TRUST_PROXY=true (see docs/operations.md); without it every user shares this server's limits.
 */
export function forwardedHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const ip = getRequestIP();
  if (ip) headers["x-forwarded-for"] = ip;
  const ua = getRequestHeader("user-agent");
  if (ua) headers["user-agent"] = ua;
  return headers;
}

/**
 * Typed RPC client for apps/api. Server-only: the browser talks to this app's server
 * functions, which hold the tokens (BFF); API tokens never reach client JavaScript.
 * Call inside a request (handler / middleware), never at module scope.
 */
export const createApi = (accessToken?: string) => {
  const forwarded = forwardedHeaders();
  return hc<AppType>(serverEnv().API_URL, {
    fetch: unwrappingFetch,
    headers: (): Record<string, string> =>
      accessToken ? { ...forwarded, Authorization: `Bearer ${accessToken}` } : forwarded,
  });
};

export type Api = ReturnType<typeof createApi>;
