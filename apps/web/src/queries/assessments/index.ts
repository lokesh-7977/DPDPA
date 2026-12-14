import { queryOptions } from "@tanstack/react-query";
import { assessmentPollMs } from "../../server/mappers/assessments.ts";
import { getAssessment, listAssessments } from "../../server/functions/assessments/index.ts";

export const assessmentsKeys = {
  all: (orgId: string) => ["assessments", orgId] as const,
  detail: (orgId: string, id: string) => [...assessmentsKeys.all(orgId), id] as const,
};

/** List polls while any assessment is still rendering. */
export const assessmentListQueryOptions = (orgId: string) =>
  queryOptions({
    queryKey: assessmentsKeys.all(orgId),
    queryFn: () => listAssessments({ data: { orgId } }),
    refetchInterval: (q) => (q.state.data?.some((a) => a.status === "generating") ? 3000 : false),
  });

export const assessmentQueryOptions = (orgId: string, assessmentId: string) =>
  queryOptions({
    queryKey: assessmentsKeys.detail(orgId, assessmentId),
    queryFn: () => getAssessment({ data: { orgId, assessmentId } }),
    refetchInterval: (q) => (q.state.data ? assessmentPollMs(q.state.data.status) : false),
  });
