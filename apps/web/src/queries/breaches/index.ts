import { queryOptions } from "@tanstack/react-query";
import type { BreachListSearch } from "../../features/breaches/schemas/index.ts";
import {
  getBoardDraft,
  getBreach,
  getPrincipalNoticeDraft,
  listAffected,
  listBreachEvidence,
  listBreaches,
} from "../../server/functions/breaches/index.ts";

export const breachesKeys = {
  all: (orgId: string) => ["breaches", orgId] as const,
  list: (orgId: string, s: BreachListSearch) => [...breachesKeys.all(orgId), "list", s] as const,
  detail: (orgId: string, id: string) => [...breachesKeys.all(orgId), "detail", id] as const,
  part: (orgId: string, id: string, part: string) =>
    [...breachesKeys.detail(orgId, id), part] as const,
};

/** Register. Deadlines move, so it refreshes every minute while visible. */
export const breachListQueryOptions = (orgId: string, search: BreachListSearch) =>
  queryOptions({
    queryKey: breachesKeys.list(orgId, search),
    queryFn: () => listBreaches({ data: { orgId, ...search } }),
    refetchInterval: 60_000,
  });

export const breachQueryOptions = (orgId: string, breachId: string) =>
  queryOptions({
    queryKey: breachesKeys.detail(orgId, breachId),
    queryFn: () => getBreach({ data: { orgId, breachId } }),
  });

export const boardDraftQueryOptions = (orgId: string, breachId: string, kind: "initial" | "report") =>
  queryOptions({
    queryKey: breachesKeys.part(orgId, breachId, `draft-${kind}`),
    queryFn: () => getBoardDraft({ data: { orgId, breachId, kind } }),
    // Drafts are built from the current facts: always re-read when opened.
    staleTime: 0,
  });

export const affectedQueryOptions = (orgId: string, breachId: string) =>
  queryOptions({
    queryKey: breachesKeys.part(orgId, breachId, "affected"),
    queryFn: () => listAffected({ data: { orgId, breachId } }),
  });

export const principalNoticeQueryOptions = (orgId: string, breachId: string) =>
  queryOptions({
    queryKey: breachesKeys.part(orgId, breachId, "principal-notice"),
    queryFn: () => getPrincipalNoticeDraft({ data: { orgId, breachId } }),
    staleTime: 0,
  });

export const breachEvidenceQueryOptions = (orgId: string, breachId: string) =>
  queryOptions({
    queryKey: breachesKeys.part(orgId, breachId, "evidence"),
    queryFn: () => listBreachEvidence({ data: { orgId, breachId } }),
  });
