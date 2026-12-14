import { queryOptions } from "@tanstack/react-query";
import type { RightsListSearch } from "../../features/rights/schemas/index.ts";
import { getRights, listNominations, listRights } from "../../server/functions/rights/index.ts";

export const rightsKeys = {
  all: (orgId: string) => ["rights", orgId] as const,
  list: (orgId: string, s: RightsListSearch) => [...rightsKeys.all(orgId), "list", s] as const,
  detail: (orgId: string, id: string) => [...rightsKeys.all(orgId), "detail", id] as const,
  nominations: (orgId: string, principalId: string) =>
    [...rightsKeys.all(orgId), "nominations", principalId] as const,
};

/** Queue; deadlines move, so it refreshes every minute while visible. */
export const rightsListQueryOptions = (orgId: string, search: RightsListSearch) =>
  queryOptions({
    queryKey: rightsKeys.list(orgId, search),
    queryFn: () => listRights({ data: { orgId, ...search } }),
    refetchInterval: 60_000,
  });

export const rightsQueryOptions = (orgId: string, requestId: string) =>
  queryOptions({
    queryKey: rightsKeys.detail(orgId, requestId),
    queryFn: () => getRights({ data: { orgId, requestId } }),
  });

export const nominationsQueryOptions = (orgId: string, principalId: string) =>
  queryOptions({
    queryKey: rightsKeys.nominations(orgId, principalId),
    queryFn: () => listNominations({ data: { orgId, principalId } }),
  });
