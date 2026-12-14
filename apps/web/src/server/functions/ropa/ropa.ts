import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  ACTIVITY_STATUSES,
  DATA_SENSITIVITIES,
  RECIPIENT_ROLES,
  suggestionLabel,
  SYSTEM_TYPES,
} from "../../../features/ropa/utils/ropa.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });
const ActivityRef = Org.extend({ activityId: UuidSchema });
const Code = z.string().regex(/^[a-z0-9][a-z0-9_.-]{0,63}$/, "Lowercase letters, digits, _ . -");
const Country = z.string().regex(/^[A-Z]{2}$/, "Two-letter country code, e.g. IN");
const Text = (max: number) => z.string().trim().max(max);

const ActivityFields = z.object({
  name: Text(200).min(1),
  purpose: Text(2000).min(1),
  legalBasis: z.enum(["consent", "legitimate_use"]).nullable(),
  dataSubjects: z.array(Text(100)).max(50),
  involvesChildren: z.boolean(),
  retentionDays: z.number().int().positive().max(36_500).nullable(),
  erasureMethod: Text(500).nullable(),
  securityMeasures: z.array(Text(200)).max(50),
  dataCategoryIds: z.array(UuidSchema).max(200),
  recipientIds: z.array(UuidSchema).max(200),
  systemIds: z.array(UuidSchema).max(200),
});

/** Inventory used by activities: data categories, recipients, systems (one round trip). */
export const getRopaRegisters = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const r = context.api.orgs[":orgId"].ropa;
    const param = { orgId: data.orgId };
    const [dataCategories, recipients, systems] = await Promise.all([
      r["data-categories"].$get({ param }).then(unwrap),
      r.recipients.$get({ param }).then(unwrap),
      r.systems.$get({ param }).then(unwrap),
    ]);
    return { dataCategories, recipients, systems };
  });

export const createRegisterEntry = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.discriminatedUnion("kind", [
      Org.extend({ kind: z.literal("category"), code: Code, name: Text(200).min(1), sensitivity: z.enum(DATA_SENSITIVITIES) }),
      Org.extend({ kind: z.literal("recipient"), name: Text(200).min(1), role: z.enum(RECIPIENT_ROLES), country: Country, contractRef: Text(200).optional() }),
      Org.extend({ kind: z.literal("system"), name: Text(200).min(1), type: z.enum(SYSTEM_TYPES), hostingCountry: Country.optional() }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const r = context.api.orgs[":orgId"].ropa;
    const param = { orgId: data.orgId };
    if (data.kind === "category") {
      await unwrap(await r["data-categories"].$post({ param, json: { code: data.code, name: data.name, sensitivity: data.sensitivity } }));
    } else if (data.kind === "recipient") {
      await unwrap(
        await r.recipients.$post({
          param,
          json: { name: data.name, role: data.role, country: data.country, ...(data.contractRef ? { contractRef: data.contractRef } : {}) },
        }),
      );
    } else {
      await unwrap(
        await r.systems.$post({ param, json: { name: data.name, type: data.type, ...(data.hostingCountry ? { hostingCountry: data.hostingCountry } : {}) } }),
      );
    }
    return { ok: true as const };
  });

export const listActivities = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ status: z.enum(ACTIVITY_STATUSES).optional() }))
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].ropa.activities.$get({
        param: { orgId: data.orgId },
        query: data.status ? { status: data.status } : {},
      }),
    ),
  );

/** Activity with linked inventory, DPDPA gaps and version history (snapshots stay server-side). */
export const getActivity = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(ActivityRef)
  .handler(async ({ data, context }) => {
    const a = context.api.orgs[":orgId"].ropa.activities[":activityId"];
    const param = { orgId: data.orgId, activityId: data.activityId };
    const [detail, versions] = await Promise.all([
      orNotFound(a.$get({ param }).then(unwrap)),
      a.versions.$get({ param }).then(unwrap),
    ]);
    return {
      ...detail,
      versions: versions.map(({ snapshot: _s, ...v }) => v),
    };
  });

export const createActivity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ code: Code, name: Text(200).min(1), purpose: Text(2000).min(1) }))
  .handler(async ({ data, context }) => {
    const a = await unwrap(
      await context.api.orgs[":orgId"].ropa.activities.$post({
        param: { orgId: data.orgId },
        json: { code: data.code, name: data.name, purpose: data.purpose },
      }),
    );
    return { id: a.id };
  });

export const updateActivity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ActivityRef.extend({ patch: ActivityFields.partial() }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].ropa.activities[":activityId"].$patch({
        param: { orgId: data.orgId, activityId: data.activityId },
        json: data.patch,
      }),
    );
    return { ok: true as const };
  });

/** submit / approve (note optional) / reject (note required) / archive. */
export const moveActivity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ActivityRef.extend({ action: z.enum(["submit", "approve", "reject", "archive"]), note: Text(1000).optional() }))
  .handler(async ({ data, context }) => {
    const a = context.api.orgs[":orgId"].ropa.activities[":activityId"];
    const param = { orgId: data.orgId, activityId: data.activityId };
    const res =
      data.action === "submit"
        ? await a.submit.$post({ param })
        : data.action === "approve"
          ? await a.approve.$post({ param, json: data.note ? { note: data.note } : {} })
          : data.action === "reject"
            ? await a.reject.$post({ param, json: { note: data.note ?? "" } })
            : await a.archive.$post({ param });
    await unwrap(res);
    return { ok: true as const };
  });

/** Suggestions from scans (code, cloud): untyped payloads summarised here. */
export const listRopaSuggestions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const rows = await unwrap(
      await context.api.orgs[":orgId"].ropa.suggestions.$get({ param: { orgId: data.orgId }, query: { status: "pending", limit: "500" } }),
    );
    return rows.map((s) => ({ id: s.id, type: s.type, label: suggestionLabel(s.type, s.payload), createdAt: s.createdAt }));
  });

export const decideRopaSuggestion = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      suggestionId: UuidSchema,
      decision: z.enum(["accept", "reject"]),
      role: z.enum(RECIPIENT_ROLES).optional(),
      country: Country.optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const s = context.api.orgs[":orgId"].ropa.suggestions[":suggestionId"];
    const param = { orgId: data.orgId, suggestionId: data.suggestionId };
    const res =
      data.decision === "accept"
        ? await s.accept.$post({ param, json: { ...(data.role ? { role: data.role } : {}), ...(data.country ? { country: data.country } : {}) } })
        : await s.reject.$post({ param });
    await unwrap(res);
    return { ok: true as const };
  });

/** Queue a ROPA export (job); poll getJob until it has an artifact to download. */
export const startRopaExport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const j = await unwrap(await context.api.orgs[":orgId"].ropa.exports.$post({ param: { orgId: data.orgId } }));
    return { jobId: j.id };
  });

export const getJob = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ jobId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const j = await unwrap(await context.api.orgs[":orgId"].jobs[":jobId"].$get({ param: { orgId: data.orgId, jobId: data.jobId } }));
    const artifactId = typeof j.result?.artifactId === "string" ? j.result.artifactId : null;
    return { status: j.status, artifactId, lastError: j.lastError };
  });
