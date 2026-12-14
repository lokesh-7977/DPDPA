import { queryOptions } from "@tanstack/react-query";
import { scanPollMs } from "../../features/websites/utils/websites.ts";
import { getWebScan, getWebsite, listWebsites } from "../../server/functions/websites/index.ts";

export const websiteKeys = {
  all: (orgId: string) => ["websites", orgId] as const,
  list: (orgId: string) => [...websiteKeys.all(orgId), "list"] as const,
  detail: (orgId: string, id: string) => [...websiteKeys.all(orgId), "detail", id] as const,
  scan: (orgId: string, id: string) => [...websiteKeys.all(orgId), "scan", id] as const,
};

export const websitesQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: websiteKeys.list(orgId), queryFn: () => listWebsites({ data: { orgId } }) });

export const websiteQueryOptions = (orgId: string, domainId: string) =>
  queryOptions({ queryKey: websiteKeys.detail(orgId, domainId), queryFn: () => getWebsite({ data: { orgId, domainId } }) });

/** Polls every 3 s while the crawl is queued or running. */
export const webScanQueryOptions = (orgId: string, scanId: string) =>
  queryOptions({
    queryKey: websiteKeys.scan(orgId, scanId),
    queryFn: () => getWebScan({ data: { orgId, scanId } }),
    refetchInterval: (q) => (q.state.data ? scanPollMs(q.state.data.scan.status) : false),
  });
