import { can, type Permission } from "../../../lib/permissions.ts";
import { useActiveMembership } from "./use-session.ts";

/**
 * Whether the signed-in member may do `permission` in the active org. Decides which actions the
 * UI offers; the API re-checks every call.
 */
export function useCan(permission: Permission): boolean {
  const membership = useActiveMembership();
  return !!membership && membership.status === "active" && can(membership.role, permission);
}
