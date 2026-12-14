import { queryOptions } from "@tanstack/react-query";
import type { Paging } from "../../lib/paging.ts";
import {
  getPublicTrust,
  getPublicTrustPolicy,
  getQuestionnaire,
  getTrustCenter,
  listAnswers,
  listQuestionnaires,
} from "../../server/functions/sharing/index.ts";

export const sharingKeys = {
  trust: (orgId: string) => ["trust-center", orgId] as const,
  answers: (orgId: string) => ["answer-library", orgId] as const,
  questionnaires: (orgId: string) => ["questionnaires", orgId] as const,
  questionnaireList: (orgId: string, paging: Paging) => [...sharingKeys.questionnaires(orgId), "list", paging] as const,
  questionnaire: (orgId: string, id: string) => [...sharingKeys.questionnaires(orgId), "detail", id] as const,
};

export const trustCenterQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: sharingKeys.trust(orgId), queryFn: () => getTrustCenter({ data: { orgId } }) });
export const answersQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: sharingKeys.answers(orgId), queryFn: () => listAnswers({ data: { orgId } }) });
export const questionnairesQueryOptions = (orgId: string, paging: Paging) =>
  queryOptions({ queryKey: sharingKeys.questionnaireList(orgId, paging), queryFn: () => listQuestionnaires({ data: { orgId, paging } }) });
export const questionnaireQueryOptions = (orgId: string, questionnaireId: string) =>
  queryOptions({ queryKey: sharingKeys.questionnaire(orgId, questionnaireId), queryFn: () => getQuestionnaire({ data: { orgId, questionnaireId } }) });

export const publicTrustQueryOptions = (slug: string) =>
  queryOptions({ queryKey: ["public", "trust", slug], queryFn: () => getPublicTrust({ data: { slug } }), staleTime: 5 * 60_000 });
export const publicTrustPolicyQueryOptions = (slug: string, versionId: string) =>
  queryOptions({
    queryKey: ["public", "trust", slug, "policy", versionId],
    queryFn: () => getPublicTrustPolicy({ data: { slug, versionId } }),
    staleTime: 5 * 60_000,
  });
