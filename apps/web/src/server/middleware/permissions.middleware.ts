import type { Api } from "../integrations/dpdpa-api/client.server.ts";
import { unwrap } from "../integrations/dpdpa-api/client.server.ts";
import type { OrgRole } from "../../types/api.ts";

/**
 * Early, friendly role check for admin-only actions. The API re-checks every request (it is the
 * authority); this only turns a doomed call into a clear message without a round trip to the
 * protected endpoint. Reads skip it: the API's own 403 / 404 is enough there.
 */
export async function requireOrgRole(
  api: Api,
  orgId: string,
  roles: readonly OrgRole[],
): Promise<void> {
  const me = await unwrap(await api.auth.me.$get());
  const membership = me.orgs.find((o) => o.orgId === orgId);
  if (!membership || membership.status !== "active" || !roles.includes(membership.role)) {
    throw new Error("You do not have permission to do this");
  }
}
