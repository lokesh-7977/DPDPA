import type { Member } from "./types.ts";

/** Members by name (stable order, so lists don't jump when refetched). */
export const sortMembers = (members: readonly Member[]): Member[] =>
  members.toSorted((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));

export const findMember = (members: readonly Member[], userId: string): Member | null =>
  members.find((m) => m.userId === userId) ?? null;

export const countOrgAdmins = (members: readonly Member[]): number =>
  members.reduce((n, m) => (m.role === "org_admin" ? n + 1 : n), 0);
