import { queryOptions } from "@tanstack/react-query";
import type { ConsentListSearch } from "../../features/consent/schemas/index.ts";
import {
  getPrincipal,
  listConsents,
  listPurposes,
  listVerifications,
  retentionPreview,
} from "../../server/functions/consent/index.ts";

export const consentKeys = {
  all: (orgId: string) => ["consent", orgId] as const,
  purposes: (orgId: string) => [...consentKeys.all(orgId), "purposes"] as const,
  consents: (orgId: string, s: ConsentListSearch) => [...consentKeys.all(orgId), "consents", s] as const,
  principal: (orgId: string, id: string) => [...consentKeys.all(orgId), "principal", id] as const,
  verifications: (orgId: string, id: string) => [...consentKeys.principal(orgId, id), "verifications"] as const,
  retention: (orgId: string, days: number) => [...consentKeys.all(orgId), "retention", days] as const,
};

export const purposesQueryOptions = (orgId: string) =>
  queryOptions({
    queryKey: consentKeys.purposes(orgId),
    queryFn: () => listPurposes({ data: { orgId, includeInactive: true } }),
    staleTime: 5 * 60_000,
  });

export const consentListQueryOptions = (orgId: string, search: ConsentListSearch) =>
  queryOptions({ queryKey: consentKeys.consents(orgId, search), queryFn: () => listConsents({ data: { orgId, ...search } }) });

export const principalQueryOptions = (orgId: string, principalId: string) =>
  queryOptions({ queryKey: consentKeys.principal(orgId, principalId), queryFn: () => getPrincipal({ data: { orgId, principalId } }) });

export const verificationsQueryOptions = (orgId: string, principalId: string) =>
  queryOptions({
    queryKey: consentKeys.verifications(orgId, principalId),
    queryFn: () => listVerifications({ data: { orgId, principalId } }),
  });

export const retentionQueryOptions = (orgId: string, days: number) =>
  queryOptions({ queryKey: consentKeys.retention(orgId, days), queryFn: () => retentionPreview({ data: { orgId, days } }) });
