import { queryOptions } from "@tanstack/react-query";
import type { Paging } from "../../lib/paging.ts";
import { getAiSystem, getVendor, listAiSystems, listTransfers, listVendors } from "../../server/functions/records/index.ts";

export const aiKeys = {
  all: (orgId: string) => ["ai-systems", orgId] as const,
  list: (orgId: string) => [...aiKeys.all(orgId), "list"] as const,
  detail: (orgId: string, id: string) => [...aiKeys.all(orgId), "detail", id] as const,
};
export const vendorKeys = {
  all: (orgId: string) => ["vendors", orgId] as const,
  list: (orgId: string) => [...vendorKeys.all(orgId), "list"] as const,
  detail: (orgId: string, id: string) => [...vendorKeys.all(orgId), "detail", id] as const,
};
export const transferKeys = {
  all: (orgId: string) => ["transfers", orgId] as const,
  list: (orgId: string, paging: Paging) => [...transferKeys.all(orgId), "list", paging] as const,
};

export const aiListQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: aiKeys.list(orgId), queryFn: () => listAiSystems({ data: { orgId } }) });
export const aiQueryOptions = (orgId: string, aiSystemId: string) =>
  queryOptions({ queryKey: aiKeys.detail(orgId, aiSystemId), queryFn: () => getAiSystem({ data: { orgId, aiSystemId } }) });

export const vendorListQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: vendorKeys.list(orgId), queryFn: () => listVendors({ data: { orgId } }) });
export const vendorQueryOptions = (orgId: string, recipientId: string) =>
  queryOptions({ queryKey: vendorKeys.detail(orgId, recipientId), queryFn: () => getVendor({ data: { orgId, recipientId } }) });

export const transferListQueryOptions = (orgId: string, paging: Paging) =>
  queryOptions({ queryKey: transferKeys.list(orgId, paging), queryFn: () => listTransfers({ data: { orgId, paging } }) });
