import { createServerFn } from "@tanstack/react-start";
import { SelectOrgSchema } from "../../../features/settings/schemas/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { writeActiveOrg } from "../../utils/session.server.ts";

/** Switch the org the app works in. Only an active membership of the caller is accepted. */
export const selectOrg = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(SelectOrgSchema)
  .handler(async ({ data, context }) => {
    const me = await unwrap(await context.api.auth.me.$get());
    const ok = me.orgs.some((o) => o.orgId === data.orgId && o.status === "active");
    if (!ok) throw new Error("You are not a member of that organization");
    writeActiveOrg(data.orgId);
    return { orgId: data.orgId };
  });
