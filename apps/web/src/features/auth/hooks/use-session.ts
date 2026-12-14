import { useSuspenseQuery } from "@tanstack/react-query";
import { sessionQueryOptions } from "../../../queries/auth/options.ts";
import type { OrgMembership } from "../../../types/api.ts";
import type { Session } from "../../../types/global.ts";

/** Session or null. Already in cache (route guards load it), so this never suspends in practice. */
export function useSession(): Session | null {
  return useSuspenseQuery(sessionQueryOptions()).data;
}

/** Inside `_authenticated` only: the guard guarantees a session there. */
export function useRequiredSession(): Session {
  const session = useSession();
  if (!session) throw new Error("useRequiredSession used outside the authenticated layout");
  return session;
}

const selectUserId = (s: Session | null): string | null => s?.user.id ?? null;

/** Signed-in user's id; re-renders only if the user changes. */
export function useAuthUserId(): string | null {
  return useSuspenseQuery({ ...sessionQueryOptions(), select: selectUserId }).data;
}

const selectActiveMembership = (s: Session | null): OrgMembership | null =>
  s?.user.orgs.find((o) => o.orgId === s.activeOrgId) ?? null;

/**
 * The membership in the active org. `select` narrows the subscription: the component re-renders
 * only when this membership changes, not on any session refetch.
 */
export function useActiveMembership(): OrgMembership | null {
  return useSuspenseQuery({ ...sessionQueryOptions(), select: selectActiveMembership }).data;
}

const selectIsSuperAdmin = (s: Session | null): boolean => s?.user.isSuperAdmin ?? false;

/** Platform super admin (shows the Platform section; the API enforces it on every call). */
export function useIsSuperAdmin(): boolean {
  return useSuspenseQuery({ ...sessionQueryOptions(), select: selectIsSuperAdmin }).data;
}
