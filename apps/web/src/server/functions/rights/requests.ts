import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  CorrectionSchema,
  NominationSchema,
  RightsListSearch,
  RightsMoveSchema,
  RightsRef,
  StaffSubmissionSchema,
} from "../../../features/rights/schemas/index.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { toRightsRow } from "../../mappers/rights.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

/** Queue rows (PII-free) + server time for deadline countdowns. `mine` = assigned to me. */
export const listRights = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(RightsListSearch.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const { orgId, status, type, overdue, mine, limit } = data;
    const me = mine ? (await unwrap(await context.api.auth.me.$get())).id : undefined;
    const rows = await unwrap(
      await context.api.orgs[":orgId"]["rights-requests"].$get({
        param: { orgId },
        query: {
          limit: String(limit),
          ...(status ? { status } : {}),
          ...(type ? { type } : {}),
          ...(overdue !== undefined ? { overdue: String(overdue) } : {}),
          ...(me ? { assigneeUserId: me } : {}),
        },
      }),
    );
    return { rows: rows.map(toRightsRow), hasMore: rows.length >= limit, generatedAt: new Date().toISOString() };
  });

/** One request with its history. Staff working the request see the requester's contact data. */
export const getRights = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(RightsRef)
  .handler(async ({ data, context }) => {
    const detail = await orNotFound(
      context.api.orgs[":orgId"]["rights-requests"][":requestId"]
        .$get({ param: { orgId: data.orgId, requestId: data.requestId } })
        .then(unwrap),
    );
    return { ...detail, generatedAt: new Date().toISOString() };
  });

/** Staff intake (phone, letter, in person): identity check described in verificationNote. */
export const createStaffRights = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(StaffSubmissionSchema.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const { orgId, ...body } = data;
    const r = await unwrap(
      await context.api.orgs[":orgId"]["rights-requests"].$post({ param: { orgId }, json: body }),
    );
    return { id: r.id };
  });

export const assignRights = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsRef.extend({ assigneeUserId: UuidSchema.nullable() }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["rights-requests"][":requestId"].assign.$post({
        param: { orgId: data.orgId, requestId: data.requestId },
        json: { assigneeUserId: data.assigneeUserId },
      }),
    );
    return { ok: true as const };
  });

export const linkRightsPrincipal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsRef.extend({ principalId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["rights-requests"][":requestId"].principal.$post({
        param: { orgId: data.orgId, requestId: data.requestId },
        json: { principalId: data.principalId },
      }),
    );
    return { ok: true as const };
  });

export const addRightsNote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsRef.extend({ note: z.string().trim().min(1).max(5000) }))
  .handler(async ({ data, context }) => {
    const res = await context.api.orgs[":orgId"]["rights-requests"][":requestId"].notes.$post({
      param: { orgId: data.orgId, requestId: data.requestId },
      json: { note: data.note },
    });
    if (!res.ok) await unwrap(res);
    return { ok: true as const };
  });

/** start / complete (response emailed) / reject (reason emailed). */
export const moveRights = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsMoveSchema)
  .handler(async ({ data, context }) => {
    const r = context.api.orgs[":orgId"]["rights-requests"][":requestId"];
    const param = { orgId: data.orgId, requestId: data.requestId };
    const res =
      data.action === "start"
        ? await r.start.$post({ param })
        : data.action === "complete"
          ? await r.complete.$post({ param, json: { response: data.text ?? "" } })
          : await r.reject.$post({ param, json: { response: data.text ?? "" } });
    await unwrap(res);
    return { ok: true as const };
  });

/** s.12(3): erase the linked principal for an erasure request. */
export const executeRightsErasure = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsRef)
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"]["rights-requests"][":requestId"]["execute-erasure"].$post({
        param: { orgId: data.orgId, requestId: data.requestId },
      }),
    ),
  );

/**
 * s.11 access summary pack. Only the artifact id reaches the browser (download via the artifact
 * route); the pack's contents are the principal's data and stay out of the RPC payload.
 */
export const prepareAccessPack = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsRef)
  .handler(async ({ data, context }) => {
    const r = await unwrap(
      await context.api.orgs[":orgId"]["rights-requests"][":requestId"]["access-pack"].$post({
        param: { orgId: data.orgId, requestId: data.requestId },
      }),
    );
    return { artifactId: r.artifactId };
  });

export const correctRightsPrincipal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsRef.extend({ values: CorrectionSchema }))
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"]["rights-requests"][":requestId"].correction.$post({
        param: { orgId: data.orgId, requestId: data.requestId },
        json: data.values,
      }),
    ),
  );

export const nominateFromRights = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RightsRef.extend({ nominee: NominationSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["rights-requests"][":requestId"].nominations.$post({
        param: { orgId: data.orgId, requestId: data.requestId },
        json: data.nominee,
      }),
    );
    return { ok: true as const };
  });

export const listNominations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ orgId: UuidSchema, principalId: UuidSchema }))
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"]["data-principals"][":principalId"].nominations.$get({
        param: { orgId: data.orgId, principalId: data.principalId },
      }),
    ),
  );

export const revokeNomination = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ orgId: UuidSchema, nominationId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].nominations[":nominationId"].revoke.$post({
        param: { orgId: data.orgId, nominationId: data.nominationId },
      }),
    );
    return { ok: true as const };
  });
