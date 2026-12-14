import { createServerFn } from "@tanstack/react-start";
import {
  BoardExtensionSchema,
  BoardKindSchema,
  BreachRef,
  RecordBoardNoticeSchema,
} from "../../../features/breaches/schemas/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";

/** Draft text of the r.7(2)(a) initial notice or r.7(2)(b) detailed report, from the facts. */
export const getBoardDraft = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(BreachRef.extend({ kind: BoardKindSchema }))
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"]["board-notices"][":kind"].draft.$get({
        param: { orgId: data.orgId, breachId: data.breachId, kind: data.kind },
      }),
    ),
  );

/** Record exactly what was sent to the Board (immutable once recorded). */
export const recordBoardNotice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RecordBoardNoticeSchema)
  .handler(async ({ data, context }) => {
    const { orgId, breachId, kind, ...body } = data;
    await unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"]["board-notices"][":kind"].$post({
        param: { orgId, breachId, kind },
        json: body,
      }),
    );
    return { ok: true as const };
  });

/** Board-granted extension of the detailed report deadline. */
export const extendBoardDeadline = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(BoardExtensionSchema)
  .handler(async ({ data, context }) => {
    const { orgId, breachId, ...body } = data;
    await unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"]["board-extension"].$post({
        param: { orgId, breachId },
        json: body,
      }),
    );
    return { ok: true as const };
  });
