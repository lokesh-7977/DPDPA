import { createServerFn } from "@tanstack/react-start";
import { MemberRefSchema } from "../../../features/users/schemas/index.ts";
import { MEMBER_ADMIN_ROLES } from "../../../lib/constants/index.ts";
import { expectOk } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { requireOrgRole } from "../../middleware/permissions.middleware.ts";

/** Remove a member from the org (org_admin). The account itself is kept. */
export const deleteUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(MemberRefSchema)
  .handler(async ({ data, context }) => {
    await requireOrgRole(context.api, data.orgId, MEMBER_ADMIN_ROLES);
    await expectOk(
      await context.api.orgs[":orgId"].members[":userId"].$delete({
        param: { orgId: data.orgId, userId: data.userId },
      }),
    );
    return { ok: true as const };
  });
