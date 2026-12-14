import { queryOptions } from "@tanstack/react-query";
import type { RiskListSearch } from "../../features/risks/schemas.ts";
import { getDpia, getRisk, listDpias, listRisks } from "../../server/functions/risks/index.ts";

export const risksKeys = {
  all: (orgId: string) => ["risks", orgId] as const,
  list: (orgId: string, s: RiskListSearch) => [...risksKeys.all(orgId), "list", s] as const,
  detail: (orgId: string, id: string) => [...risksKeys.all(orgId), "detail", id] as const,
};

export const dpiaKeys = {
  all: (orgId: string) => ["dpia", orgId] as const,
  list: (orgId: string) => [...dpiaKeys.all(orgId), "list"] as const,
  detail: (orgId: string, id: string) => [...dpiaKeys.all(orgId), "detail", id] as const,
};

export const riskListQueryOptions = (orgId: string, search: RiskListSearch) =>
  queryOptions({ queryKey: risksKeys.list(orgId, search), queryFn: () => listRisks({ data: { orgId, search } }) });

export const riskQueryOptions = (orgId: string, riskId: string) =>
  queryOptions({ queryKey: risksKeys.detail(orgId, riskId), queryFn: () => getRisk({ data: { orgId, riskId } }) });

export const dpiaListQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: dpiaKeys.list(orgId), queryFn: () => listDpias({ data: { orgId } }) });

export const dpiaQueryOptions = (orgId: string, dpiaId: string) =>
  queryOptions({ queryKey: dpiaKeys.detail(orgId, dpiaId), queryFn: () => getDpia({ data: { orgId, dpiaId } }) });
