import { serverEnv } from "../../../config/env.ts";
import { ApiError } from "./errors.ts";
import { forwardedHeaders } from "./client.server.ts";

/**
 * Untyped call to apps/api for what the RPC client can't express: raw-body uploads (evidence,
 * contract copies, CSV) and binary downloads (artifacts). `path` starts with "/" and is built
 * from validated ids only.
 */
export async function apiRaw(
  path: string,
  init: RequestInit & { accessToken: string },
): Promise<Response> {
  const { accessToken, headers, ...rest } = init;
  return fetch(new URL(path, serverEnv().API_URL), {
    ...rest,
    redirect: "manual",
    headers: {
      ...forwardedHeaders(),
      ...(headers as Record<string, string> | undefined),
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

/** JSON body of a raw call (envelope unwrapped), or ApiError. */
export async function rawJson<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string; issues?: unknown } }
    | null;
  if (res.ok) return (body && "data" in body ? body.data : body) as T;
  throw new ApiError(
    res.status,
    (body?.error?.code as ApiError["code"] | undefined) ?? "ERROR",
    body?.error?.message ?? res.statusText ?? "Request failed",
    body?.error?.issues,
  );
}

/**
 * JSON call by path, for routes the typed client can't resolve (the API declares some actions on
 * a template path, e.g. `/risks/{riskId}/${action}`, which shadows sibling literal paths in the
 * client's types). `path` is built from validated ids and fixed segments only.
 */
export async function apiJson<T>(
  accessToken: string | null,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  if (!accessToken) throw new Error("Session expired, sign in again");
  const res = await apiRaw(path, {
    method,
    accessToken,
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (res.status === 204) return undefined as T;
  return rawJson<T>(res);
}
