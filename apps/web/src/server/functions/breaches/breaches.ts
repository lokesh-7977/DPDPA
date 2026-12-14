import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  BreachActionSchema,
  BreachFactsSchema,
  BreachListSearch,
  BreachRef,
  ReportBreachSchema,
} from "../../../features/breaches/schemas/index.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { toBreachRow } from "../../mappers/breaches.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

/** Breach register (lean rows) + server time for deadline countdowns. */
export const listBreaches = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(BreachListSearch.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const { orgId, status, severity, reportOverdue, limit } = data;
    const rows = await unwrap(
      await context.api.orgs[":orgId"].breaches.$get({
        param: { orgId },
        query: {
          limit: String(limit),
          ...(status ? { status } : {}),
          ...(severity ? { severity } : {}),
          ...(reportOverdue !== undefined ? { reportOverdue: String(reportOverdue) } : {}),
        },
      }),
    );
    return { rows: rows.map(toBreachRow), hasMore: rows.length >= limit, generatedAt: new Date().toISOString() };
  });

/** One breach with timeline and recorded Board notices (staff screen: facts included). */
export const getBreach = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(BreachRef)
  .handler(async ({ data, context }) => {
    const detail = await orNotFound(
      context.api.orgs[":orgId"].breaches[":breachId"]
        .$get({ param: { orgId: data.orgId, breachId: data.breachId } })
        .then(unwrap),
    );
    return { ...detail, generatedAt: new Date().toISOString() };
  });

/** Register a breach: `awareAt` starts the 72 h Board clock (defaults to now). */
export const reportBreach = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ReportBreachSchema.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const { orgId, ...body } = data;
    const b = await unwrap(
      await context.api.orgs[":orgId"].breaches.$post({ param: { orgId }, json: body }),
    );
    return { id: b.id };
  });

export const updateBreach = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(BreachRef.extend({ patch: BreachFactsSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"].$patch({
        param: { orgId: data.orgId, breachId: data.breachId },
        json: data.patch,
      }),
    );
    return { ok: true as const };
  });

/** Status move. Close / dismiss / reopen are DPO / admin decisions; the API enforces. */
export const breachAction = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(BreachActionSchema)
  .handler(async ({ data, context }) => {
    const b = context.api.orgs[":orgId"].breaches[":breachId"];
    const param = { orgId: data.orgId, breachId: data.breachId };
    const reason = { reason: data.reason ?? "" };
    // The API declares the five moves on one template path, so its type wants a body on each;
    // the reason is only read by dismiss / reopen.
    const res = await b[data.action].$post({ param, json: reason });
    await unwrap(res);
    return { ok: true as const };
  });

