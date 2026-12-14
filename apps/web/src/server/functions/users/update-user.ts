import { createServerFn } from "@tanstack/react-start";
import { ChangeRoleSchema } from "../../../features/users/schemas/index.ts";
import { MEMBER_ADMIN_ROLES } from "../../../lib/constants/index.ts";
import { expectOk } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { requireOrgRole } from "../../middleware/permissions.middleware.ts";

/** Change a member's role (org_admin). The API refuses to drop the last org_admin (409). */
export const updateUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ChangeRoleSchema)
  .handler(async ({ data, context }) => {
    await requireOrgRole(context.api, data.orgId, MEMBER_ADMIN_ROLES);
    await expectOk(
      await context.api.orgs[":orgId"].members[":userId"].$patch({
        param: { orgId: data.orgId, userId: data.userId },
        json: { role: data.role },
      }),
    );
    return { ok: true as const };
  });
