import type { Member, OrgRole } from "../../types/api.ts";

/** Copy of the list with one member's role changed (for optimistic updates). */
export const withRole = (
  members: readonly Member[] | undefined,
  userId: string,
  role: OrgRole,
): Member[] | undefined => members?.map((m) => (m.userId === userId ? { ...m, role } : m));

/** Copy of the list without one member (for optimistic updates). */
export const withoutMember = (
  members: readonly Member[] | undefined,
  userId: string,
): Member[] | undefined => members?.filter((m) => m.userId !== userId);
