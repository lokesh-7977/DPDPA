import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { getOrganization, listApiKeys, listAudit, listInvitations } from "../../server/functions/admin/index.ts";

export const adminKeys = {
  org: (orgId: string) => ["org", orgId] as const,
  invitations: (orgId: string) => ["invitations", orgId] as const,
  apiKeys: (orgId: string) => ["api-keys", orgId] as const,
  audit: (orgId: string, action?: string) => ["audit", orgId, action ?? null] as const,
};

export const organizationQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: adminKeys.org(orgId), queryFn: () => getOrganization({ data: { orgId } }) });

export const invitationsQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: adminKeys.invitations(orgId), queryFn: () => listInvitations({ data: { orgId } }) });

export const apiKeysQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: adminKeys.apiKeys(orgId), queryFn: () => listApiKeys({ data: { orgId } }) });

/** Audit trail, newest first; "Load older" fetches the next page by sequence cursor. */
export const auditQueryOptions = (orgId: string, action?: string) =>
  infiniteQueryOptions({
    queryKey: adminKeys.audit(orgId, action),
    queryFn: ({ pageParam }) =>
      listAudit({ data: { orgId, ...(pageParam ? { cursor: pageParam } : {}), ...(action ? { action } : {}) } }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
