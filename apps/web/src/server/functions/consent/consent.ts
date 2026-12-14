import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  ConsentListSearch,
  CreatePrincipalSchema,
  CreatePurposeSchema,
  GrantConsentSchema,
  HoldSchema,
  RetentionSearch,
  VerificationSchema,
} from "../../../features/consent/schemas/index.ts";
import { toRetentionRow } from "../../../features/consent/utils/rules.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });
const PrincipalRef = Org.extend({ principalId: UuidSchema });

export const listPurposes = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ includeInactive: z.boolean().optional() }))
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].purposes.$get({
        param: { orgId: data.orgId },
        query: data.includeInactive ? { includeInactive: "true" } : {},
      }),
    ),
  );

/** New processing purpose (DPO / admin). */
export const createPurpose = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(CreatePurposeSchema.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const { orgId, ...body } = data;
    const p = await unwrap(await context.api.orgs[":orgId"].purposes.$post({ param: { orgId }, json: body }));
    return { id: p.id };
  });

/** Consents (cursor paging by grantedAt). Rows carry principal ids only, never contacts. */
export const listConsents = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(ConsentListSearch.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const { orgId, ...q } = data;
    const rows = await unwrap(
      await context.api.orgs[":orgId"].consents.$get({
        param: { orgId },
        query: {
          limit: String(q.limit),
          ...(q.purposeId ? { purposeId: q.purposeId } : {}),
          ...(q.principalId ? { principalId: q.principalId } : {}),
          ...(q.status ? { status: q.status } : {}),
          ...(q.before ? { before: q.before } : {}),
        },
      }),
    );
    return { rows, nextBefore: rows.length >= q.limit ? (rows.at(-1)?.grantedAt ?? null) : null };
  });

export const grantConsent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(GrantConsentSchema.and(Org))
  .handler(async ({ data, context }) => {
    const { orgId, ...body } = data;
    const c = await unwrap(await context.api.orgs[":orgId"].consents.$post({ param: { orgId }, json: body }));
    return { id: c.id };
  });

export const withdrawConsent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ consentId: UuidSchema, reason: z.string().trim().max(500).optional() }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].consents[":consentId"].withdraw.$post({
        param: { orgId: data.orgId, consentId: data.consentId },
        json: data.reason ? { reason: data.reason } : {},
      }),
    );
    return { ok: true as const };
  });

export const createPrincipal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(CreatePrincipalSchema.and(Org))
  .handler(async ({ data, context }) => {
    const { orgId, ...body } = data;
    const p = await unwrap(
      await context.api.orgs[":orgId"]["data-principals"].$post({ param: { orgId }, json: body }),
    );
    return { id: p.id };
  });

/** One Data Principal (contact details: staff screen for this person only). */
export const getPrincipal = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(PrincipalRef)
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"]["data-principals"][":principalId"]
        .$get({ param: { orgId: data.orgId, principalId: data.principalId } })
        .then(unwrap),
    ),
  );

/** s.12(3) erasure: withdraws every consent and clears personal data (DPO / admin). */
export const erasePrincipal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(PrincipalRef)
  .handler(async ({ data, context }) => {
    const r = await unwrap(
      await context.api.orgs[":orgId"]["data-principals"][":principalId"].erasure.$post({
        param: { orgId: data.orgId, principalId: data.principalId },
      }),
    );
    return { consentsWithdrawn: r.consentsWithdrawn };
  });

/** Record activity: refreshes lastActiveAt and cancels a scheduled retention erasure. */
export const recordActivity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(PrincipalRef)
  .handler(async ({ data, context }) => {
    const res = await context.api.orgs[":orgId"]["data-principals"][":principalId"].activity.$post({
      param: { orgId: data.orgId, principalId: data.principalId },
    });
    if (!res.ok) await unwrap(res);
    return { ok: true as const };
  });

/** s.8(7) legal hold: retention skips this principal until the date (DPO / admin). */
export const setRetentionHold = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(PrincipalRef.extend({ hold: HoldSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["data-principals"][":principalId"]["retention-hold"].$post({
        param: { orgId: data.orgId, principalId: data.principalId },
        json: data.hold,
      }),
    );
    return { ok: true as const };
  });

export const releaseRetentionHold = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(PrincipalRef)
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["data-principals"][":principalId"]["retention-hold"].release.$post({
        param: { orgId: data.orgId, principalId: data.principalId },
      }),
    );
    return { ok: true as const };
  });

export const listVerifications = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(PrincipalRef)
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"]["data-principals"][":principalId"]["guardian-verifications"].$get({
        param: { orgId: data.orgId, principalId: data.principalId },
      }),
    ),
  );

/** Guardian verification (r.10 / r.11); Aadhaar-like references refused here and by the API. */
export const recordVerification = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(PrincipalRef.extend({ verification: VerificationSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["data-principals"][":principalId"]["guardian-verifications"].$post({
        param: { orgId: data.orgId, principalId: data.principalId },
        json: data.verification,
      }),
    );
    return { ok: true as const };
  });

export const revokeVerification = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ verificationId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["guardian-verifications"][":verificationId"].revoke.$post({
        param: { orgId: data.orgId, verificationId: data.verificationId },
      }),
    );
    return { ok: true as const };
  });

/** Who is due for retention erasure in the next `days` (rows without contact details). */
export const retentionPreview = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(RetentionSearch.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const rows = await unwrap(
      await context.api.orgs[":orgId"].retention.preview.$get({
        param: { orgId: data.orgId },
        query: { days: String(data.days), limit: "200" },
      }),
    );
    return rows.map(toRetentionRow);
  });
