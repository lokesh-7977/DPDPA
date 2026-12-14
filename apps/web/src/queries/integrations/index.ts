import { queryOptions } from "@tanstack/react-query";
import type { Paging } from "../../lib/paging.ts";
import { getAssetDataMap, getGithub, getIntegration, listAssets, listIntegrations } from "../../server/functions/integrations/index.ts";

export const assetKeys = {
  all: (orgId: string) => ["assets", orgId] as const,
  list: (orgId: string) => [...assetKeys.all(orgId), "list"] as const,
  dataMap: (orgId: string, id: string) => [...assetKeys.all(orgId), "data-map", id] as const,
};
export const integrationKeys = {
  all: (orgId: string) => ["integrations", orgId] as const,
  list: (orgId: string) => [...integrationKeys.all(orgId), "list"] as const,
  detail: (orgId: string, id: string, paging: Paging) => [...integrationKeys.all(orgId), "detail", id, paging] as const,
  github: (orgId: string) => [...integrationKeys.all(orgId), "github"] as const,
};

export const assetsQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: assetKeys.list(orgId), queryFn: () => listAssets({ data: { orgId } }) });
export const assetDataMapQueryOptions = (orgId: string, assetId: string) =>
  queryOptions({ queryKey: assetKeys.dataMap(orgId, assetId), queryFn: () => getAssetDataMap({ data: { orgId, assetId } }) });
export const integrationsQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: integrationKeys.list(orgId), queryFn: () => listIntegrations({ data: { orgId } }) });
export const integrationQueryOptions = (orgId: string, integrationId: string, paging: Paging) =>
  queryOptions({ queryKey: integrationKeys.detail(orgId, integrationId, paging), queryFn: () => getIntegration({ data: { orgId, integrationId, paging } }) });
export const githubQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: integrationKeys.github(orgId), queryFn: () => getGithub({ data: { orgId } }) });
