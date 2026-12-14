import { queryOptions } from "@tanstack/react-query";
import { getNoticeVersion, listConsentManagers, listNotices } from "../../server/functions/notices/index.ts";

export const noticesKeys = {
  all: (orgId: string) => ["notices", orgId] as const,
  version: (orgId: string, id: string) => [...noticesKeys.all(orgId), "version", id] as const,
  managers: (orgId: string) => ["consent-managers", orgId] as const,
};

export const noticesQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: noticesKeys.all(orgId), queryFn: () => listNotices({ data: { orgId } }) });

export const noticeVersionQueryOptions = (orgId: string, versionId: string) =>
  queryOptions({ queryKey: noticesKeys.version(orgId, versionId), queryFn: () => getNoticeVersion({ data: { orgId, versionId } }) });

export const consentManagersQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: noticesKeys.managers(orgId), queryFn: () => listConsentManagers({ data: { orgId } }) });
