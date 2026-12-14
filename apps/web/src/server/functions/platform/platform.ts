import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { expectOk, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { SlugSchema } from "../rights/public.ts";

const Ok = { ok: true as const };
const OrgRef = z.object({ orgId: UuidSchema });
const Day = z.iso.date();

/** Super admin only: the API refuses everyone else (403). */
export const listPlatformOrgs = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const orgs = await unwrap(await context.api.platform.organizations.$get());
    // Contacts stay on the organization's own settings page; the platform list needs names and state.
    return orgs.map((o) => ({ id: o.id, slug: o.slug, name: o.name, legalName: o.legalName, status: o.status, isSdf: o.isSdf }));
  });

export const createPlatformOrg = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ name: z.string().trim().min(1).max(200), slug: SlugSchema, legalName: z.string().trim().max(300).optional(), adminEmail: z.email().max(254) }))
  .handler(async ({ data, context }) => {
    const r = await unwrap(await context.api.platform.organizations.$post({ json: data }));
    return { id: r.organization.id, emailSent: r.adminInvitationEmailSent };
  });

export const setPlatformOrgStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(OrgRef.extend({ status: z.enum(["active", "suspended"]) }))
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.platform.organizations[":orgId"].status.$patch({ param: { orgId: data.orgId }, json: { status: data.status } }));
    return Ok;
  });

export const startBreakGlass = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(OrgRef.extend({ reason: z.string().trim().min(10).max(1000), minutes: z.number().int().min(5).max(60) }))
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.platform.organizations[":orgId"]["break-glass"].$post({
        param: { orgId: data.orgId },
        json: { reason: data.reason, minutes: data.minutes },
      }),
    ),
  );

export const endBreakGlass = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(OrgRef.extend({ sessionId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await expectOk(
      await context.api.platform.organizations[":orgId"]["break-glass"][":sessionId"].$delete({ param: { orgId: data.orgId, sessionId: data.sessionId } }),
    );
    return Ok;
  });

export const JOB_STATUSES = ["queued", "running", "succeeded", "dead"] as const;

export const listPlatformJobs = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ status: z.enum(JOB_STATUSES).optional() }))
  .handler(async ({ data, context }) => {
    const jobs = await unwrap(await context.api.platform.jobs.$get({ query: { limit: "200", ...(data.status ? { status: data.status } : {}) } }));
    // Results hold ids only; the list shows type, state and error names.
    return jobs.map(({ result: _r, ...j }) => j);
  });

/** Restrictions are global; listed through any org the super admin belongs to (read-only there). */
export const listRestrictions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ orgId: UuidSchema.nullable() }))
  .handler(async ({ data, context }) =>
    data.orgId ? unwrap(await context.api.orgs[":orgId"].transfers["restricted-countries"].$get({ param: { orgId: data.orgId } })) : null,
  );

export const addRestriction = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      country: z.string().regex(/^[A-Z]{2}$/).refine((c) => c !== "IN", "Must be outside India"),
      notification: z.string().trim().min(1).max(100),
      effectiveFrom: Day,
    }),
  )
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.platform["restricted-countries"].$post({ json: data }));
    return Ok;
  });

export const liftRestriction = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ restrictionId: UuidSchema, liftedOn: Day }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.platform["restricted-countries"][":restrictionId"].lift.$post({ param: { restrictionId: data.restrictionId }, json: { liftedOn: data.liftedOn } }),
    );
    return Ok;
  });
