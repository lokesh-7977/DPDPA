import { createServerFn } from "@tanstack/react-start";
import {
  AddAffectedSchema,
  ApprovePrincipalNoticeSchema,
  BreachRef,
} from "../../../features/breaches/schemas/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";

/** Affected Data Principals (ids + notice status only, no contact data) and notice counts. */
export const listAffected = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(BreachRef)
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"]["affected-principals"].$get({
        param: { orgId: data.orgId, breachId: data.breachId },
      }),
    ),
  );

export const addAffected = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(AddAffectedSchema)
  .handler(async ({ data, context }) => {
    const r = await unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"]["affected-principals"].$post({
        param: { orgId: data.orgId, breachId: data.breachId },
        json: { principalIds: data.principalIds },
      }),
    );
    return { added: r.added };
  });

/** r.7(1) notice draft (or the approved text once fixed). */
export const getPrincipalNoticeDraft = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(BreachRef)
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"]["principal-notice"].draft.$get({
        param: { orgId: data.orgId, breachId: data.breachId },
      }),
    ),
  );

/** Approve the notice text and queue it to every affected principal (sent in batches). */
export const approvePrincipalNotice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ApprovePrincipalNoticeSchema)
  .handler(async ({ data, context }) => {
    const { orgId, breachId, ...body } = data;
    const r = await unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"]["principal-notice"].$post({
        param: { orgId, breachId },
        json: body,
      }),
    );
    return { queued: r.queued };
  });
