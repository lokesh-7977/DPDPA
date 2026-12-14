import { queryOptions } from "@tanstack/react-query";
import { getUsers } from "../../server/functions/users/index.ts";
import { findMember, sortMembers } from "./helpers.ts";
import { usersKeys } from "./keys.ts";

/** Org members, sorted. `select` runs only when the data changes (memoized by Query). */
export const usersQueryOptions = (orgId: string) =>
  queryOptions({
    queryKey: usersKeys.list(orgId),
    queryFn: () => getUsers({ data: { orgId } }),
    select: sortMembers,
  });

/**
 * One member, read from the same cache entry as the list: opening a member after the list
 * costs no request, and both views stay in sync after a mutation.
 */
export const userQueryOptions = (orgId: string, userId: string) =>
  queryOptions({
    queryKey: usersKeys.list(orgId),
    queryFn: () => getUsers({ data: { orgId } }),
    select: (members) => findMember(members, userId),
  });
