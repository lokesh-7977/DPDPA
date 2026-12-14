import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { serverEnv } from "../../../config/env.ts";
import type {
  RoomAccessReviewRow,
  RoomAuditRow,
  RoomAuditVerify,
  RoomControlDetail,
  RoomControlRow,
  RoomInfo,
  RoomPolicyRow,
  RoomPolicyVersion,
  RoomRiskDetail,
  RoomRiskRow,
  RoomSession,
  RoomTrainingRow,
} from "../../../features/auditor/types.ts";
import { ROOM_SCOPES } from "../../../features/auditor/utils/auditor.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { ApiError, expectOk, forwardedHeaders, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { rawJson } from "../../integrations/dpdpa-api/raw.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { auditorCookieName } from "../../utils/cookie-names.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });
const RoomRef = Org.extend({ roomId: UuidSchema });
const Ok = { ok: true as const };

/* ─── Org admin: rooms and invitations ────────────────────────────────────── */

export const listAuditorRooms = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"]["auditor-rooms"].$get({ param: { orgId: data.orgId }, query: { limit: "200", offset: "0" } })),
  );

export const getAuditorRoom = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(RoomRef)
  .handler(async ({ data, context }) =>
    orNotFound(context.api.orgs[":orgId"]["auditor-rooms"][":roomId"].$get({ param: { orgId: data.orgId, roomId: data.roomId } }).then(unwrap)),
  );

export const openAuditorRoom = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ name: z.string().trim().min(1).max(200), scopes: z.array(z.enum(ROOM_SCOPES)).min(1), expiresAt: z.iso.datetime({ offset: true }) }))
  .handler(async ({ data, context }) => {
    const { orgId, ...json } = data;
    const r = await unwrap(await context.api.orgs[":orgId"]["auditor-rooms"].$post({ param: { orgId }, json }));
    return { id: r.id };
  });

export const inviteAuditor = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RoomRef.extend({ email: z.email().max(254), name: z.string().trim().min(1).max(200) }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["auditor-rooms"][":roomId"].invites.$post({
        param: { orgId: data.orgId, roomId: data.roomId },
        json: { email: data.email, name: data.name },
      }),
    );
    return Ok;
  });

export const moveAuditorGrant = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RoomRef.extend({ grantId: UuidSchema, action: z.enum(["resend", "revoke"]) }))
  .handler(async ({ data, context }) => {
    const g = context.api.orgs[":orgId"]["auditor-rooms"][":roomId"].invites[":grantId"];
    const param = { orgId: data.orgId, roomId: data.roomId, grantId: data.grantId };
    if (data.action === "resend") await expectOk(await g.resend.$post({ param }));
    else await unwrap(await g.revoke.$post({ param }));
    return Ok;
  });

export const closeAuditorRoom = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RoomRef)
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.orgs[":orgId"]["auditor-rooms"][":roomId"].revoke.$post({ param: { orgId: data.orgId, roomId: data.roomId } }));
    return Ok;
  });

/* ─── Auditor side (no member session; own HttpOnly cookie) ───────────────── */

const cookieName = () => auditorCookieName(serverEnv().NODE_ENV === "production");
const cookieOptions = () => ({ httpOnly: true, secure: serverEnv().NODE_ENV === "production", sameSite: "lax" as const, path: "/" });

/**
 * Call to the API's /auditor routes. They are declared through one generic helper, which the
 * typed client can't resolve, so the shapes come from features/auditor/types.ts. `path` is built
 * from validated values only.
 */
async function auditorCall<T>(path: string, init: { token?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(new URL(`/auditor${path}`, serverEnv().API_URL), {
    method: init.body === undefined ? "GET" : "POST",
    redirect: "manual",
    headers: {
      ...forwardedHeaders(),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  if (res.status === 202 || res.status === 204) return undefined as T;
  return rawJson<T>(res);
}

/** With the room session: 401 (expired, revoked) drops the cookie and reports signed out (null). */
async function asAuditor<T>(work: (token: string) => Promise<T>): Promise<T | null> {
  const token = getCookie(cookieName());
  if (!token) return null;
  try {
    return await work(token);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      deleteCookie(cookieName(), cookieOptions());
      return null;
    }
    throw err;
  }
}

/** Exchange the single-use emailed token for a 12 h room session, kept in an HttpOnly cookie. */
export const auditorSignIn = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string().min(20).max(200) }))
  .handler(async ({ data }) => {
    const s = await auditorCall<RoomSession>("/session", { body: { token: data.token } });
    setCookie(cookieName(), s.accessToken, { ...cookieOptions(), expires: new Date(s.expiresAt) });
    return s.room;
  });

export const auditorSignOut = createServerFn({ method: "POST" }).handler(async () => {
  deleteCookie(cookieName(), cookieOptions());
  return Ok;
});

/** Always succeeds (the API answers 202 whether or not the access exists). */
export const auditorRequestLink = createServerFn({ method: "POST" })
  .validator(z.object({ roomId: UuidSchema, email: z.email().max(254) }))
  .handler(async ({ data }) => {
    await auditorCall<void>("/request-link", { body: data });
    return Ok;
  });

/** The room, or null when there is no (valid) auditor session. */
export const auditorRoom = createServerFn({ method: "GET" }).handler(async () => asAuditor((token) => auditorCall<RoomInfo>("/room", { token })));

const View = z.discriminatedUnion("view", [
  z.object({ view: z.literal("controls") }),
  z.object({ view: z.literal("control"), framework: z.enum(["DPDPA_2023", "AIGIS_BASELINE"]), code: z.string().regex(/^[A-Za-z0-9-]{1,50}$/) }),
  z.object({ view: z.literal("policies") }),
  z.object({ view: z.literal("policy"), policyId: UuidSchema, versionId: UuidSchema }),
  z.object({ view: z.literal("risks") }),
  z.object({ view: z.literal("risk"), riskId: UuidSchema }),
  z.object({ view: z.literal("audit_log") }),
  z.object({ view: z.literal("training") }),
  z.object({ view: z.literal("access_reviews") }),
]);
export type AuditorView = z.infer<typeof View>;

/** One room view; every request is logged by the API. Null = signed out. */
export const auditorData = createServerFn({ method: "GET" })
  .validator(View)
  .handler(async ({ data }) =>
    asAuditor(async (token) => {
      const get = <T,>(path: string) => auditorCall<T>(path, { token });
      switch (data.view) {
        case "controls":
          return { view: "controls" as const, rows: await get<RoomControlRow[]>("/controls") };
        case "control":
          return { view: "control" as const, detail: await get<RoomControlDetail>(`/controls/${data.framework}/${encodeURIComponent(data.code)}`) };
        case "policies":
          return { view: "policies" as const, rows: await get<RoomPolicyRow[]>("/policies") };
        case "policy":
          return { view: "policy" as const, detail: await get<RoomPolicyVersion>(`/policies/${data.policyId}/versions/${data.versionId}`) };
        case "risks":
          return { view: "risks" as const, rows: await get<RoomRiskRow[]>("/risks") };
        case "risk":
          return { view: "risk" as const, detail: await get<RoomRiskDetail>(`/risks/${data.riskId}`) };
        case "audit_log": {
          const [rows, verify] = await Promise.all([get<RoomAuditRow[]>("/audit-log"), get<RoomAuditVerify>("/audit-log/verify")]);
          // Audit payloads are free-form JSON (never PII); flattened to text for display.
          return { view: "audit_log" as const, rows: rows.map(({ payload, ...r }) => ({ ...r, payload: JSON.stringify(payload) })), verify };
        }
        case "training":
          return { view: "training" as const, rows: await get<RoomTrainingRow[]>("/training") };
        case "access_reviews":
          return { view: "access_reviews" as const, rows: await get<RoomAccessReviewRow[]>("/access-reviews") };
      }
    }),
  );
