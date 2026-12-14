import { createServerFn } from "@tanstack/react-start";
import { InviteMemberSchema } from "../../../features/users/schemas/index.ts";
import { MEMBER_ADMIN_ROLES } from "../../../lib/constants/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { requireOrgRole } from "../../middleware/permissions.middleware.ts";

/** "Creating" a user = inviting them by email; they set their own password on accept. */
export const createUser = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(InviteMemberSchema)
  .handler(async ({ data, context }) => {
    await requireOrgRole(context.api, data.orgId, MEMBER_ADMIN_ROLES);
    return unwrap(
      await context.api.orgs[":orgId"].invitations.$post({
        param: { orgId: data.orgId },
        json: { email: data.email, role: data.role },
      }),
    );
  });
