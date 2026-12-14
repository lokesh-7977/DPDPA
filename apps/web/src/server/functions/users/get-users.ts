import { createServerFn } from "@tanstack/react-start";
import { OrgScopeSchema } from "../../../features/users/schemas/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";

/** Members of an org. The API checks the caller belongs to it. */
export const getUsers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(OrgScopeSchema)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"].members.$get({ param: { orgId: data.orgId } })),
  );
