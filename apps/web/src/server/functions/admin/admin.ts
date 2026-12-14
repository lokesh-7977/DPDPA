import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ApiKeyCreateSchema, OrgSettingsSchema } from "../../../features/admin/schemas/index.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";

const Org = z.object({ orgId: UuidSchema });

export const getOrganization = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => unwrap(await context.api.orgs[":orgId"].$get({ param: { orgId: data.orgId } })));

export const updateOrganization = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ patch: OrgSettingsSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.orgs[":orgId"].$patch({ param: { orgId: data.orgId }, json: data.patch }));
    return { ok: true as const };
  });

/** Pending invitations (emails of invitees: org_admin screen). */
export const listInvitations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"].invitations.$get({ param: { orgId: data.orgId } })),
  );

export const resendInvitation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ invitationId: UuidSchema }))
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].invitations[":invitationId"].resend.$post({
        param: { orgId: data.orgId, invitationId: data.invitationId },
      }),
    ),
  );

export const revokeInvitation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ invitationId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const res = await context.api.orgs[":orgId"].invitations[":invitationId"].$delete({
      param: { orgId: data.orgId, invitationId: data.invitationId },
    });
    if (!res.ok) await unwrap(res);
    return { ok: true as const };
  });

export const listApiKeys = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"]["api-keys"].$get({ param: { orgId: data.orgId } })),
  );

/**
 * New key. The secret `key` is returned once, to the creating admin's browser only, and is never
 * stored by this app (the mutation drops it from cache when the dialog closes).
 */
export const createApiKey = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ApiKeyCreateSchema.and(Org))
  .handler(async ({ data, context }) => {
    const { orgId, ...body } = data;
    const r = await unwrap(await context.api.orgs[":orgId"]["api-keys"].$post({ param: { orgId }, json: body }));
    return { id: r.apiKey.id, prefix: r.apiKey.prefix, key: r.key };
  });

export const revokeApiKey = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ keyId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const res = await context.api.orgs[":orgId"]["api-keys"][":keyId"].$delete({
      param: { orgId: data.orgId, keyId: data.keyId },
    });
    if (!res.ok) await unwrap(res);
    return { ok: true as const };
  });

/** Audit trail page (hash-chained, no personal data by design). */
export const listAudit = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ cursor: z.number().int().positive().optional(), action: z.string().max(100).optional() }))
  .handler(async ({ data, context }) => {
    const page = await unwrap(
      await context.api.orgs[":orgId"].audit.$get({
        param: { orgId: data.orgId },
        query: {
          ...(data.cursor ? { cursor: String(data.cursor) } : {}),
          ...(data.action ? { action: data.action } : {}),
        },
      }),
    );
    // Payloads are free-form JSON (ids and counts, never PII): sent as text for display.
    return {
      items: page.items.map(({ payload, ipHash: _ip, userAgentHash: _ua, ...e }) => ({
        ...e,
        payload: JSON.stringify(payload),
      })),
      nextCursor: page.nextCursor,
    };
  });

export const verifyAudit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"].audit.verify.$get({ param: { orgId: data.orgId } })),
  );
