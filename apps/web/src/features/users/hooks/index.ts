import { useSuspenseQuery } from "@tanstack/react-query";
import { MEMBER_ADMIN_ROLES } from "../../../lib/constants/index.ts";
import { userQueryOptions, usersQueryOptions } from "../../../queries/users/options.ts";
import type { Member } from "../../../types/api.ts";
import { useActiveMembership } from "../../auth/hooks/use-session.ts";

/** Org members (prefetched by the route loader, so no loading state on first paint). */
export function useMembers(orgId: string): Member[] {
  return useSuspenseQuery(usersQueryOptions(orgId)).data;
}

/** One member from the shared list cache; null when not (or no longer) a member. */
export function useMember(orgId: string, userId: string): Member | null {
  return useSuspenseQuery(userQueryOptions(orgId, userId)).data;
}

/** Whether the signed-in user may invite / change / remove members in the active org. */
export function useCanManageMembers(): boolean {
  const membership = useActiveMembership();
  return !!membership && (MEMBER_ADMIN_ROLES as readonly string[]).includes(membership.role);
}
