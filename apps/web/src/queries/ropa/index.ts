import { queryOptions } from "@tanstack/react-query";
import { jobPollMs, type ActivityStatus } from "../../features/ropa/utils/ropa.ts";
import { getActivity, getJob, getRopaRegisters, listActivities, listRopaSuggestions } from "../../server/functions/ropa/index.ts";

export const ropaKeys = {
  all: (orgId: string) => ["ropa", orgId] as const,
  activities: (orgId: string, status?: ActivityStatus) => [...ropaKeys.all(orgId), "activities", status ?? null] as const,
  activity: (orgId: string, id: string) => [...ropaKeys.all(orgId), "activity", id] as const,
  registers: (orgId: string) => [...ropaKeys.all(orgId), "registers"] as const,
  suggestions: (orgId: string) => [...ropaKeys.all(orgId), "suggestions"] as const,
  job: (orgId: string, jobId: string) => ["jobs", orgId, jobId] as const,
};

export const activitiesQueryOptions = (orgId: string, status?: ActivityStatus) =>
  queryOptions({
    queryKey: ropaKeys.activities(orgId, status),
    queryFn: () => listActivities({ data: { orgId, ...(status ? { status } : {}) } }),
  });

export const activityQueryOptions = (orgId: string, activityId: string) =>
  queryOptions({ queryKey: ropaKeys.activity(orgId, activityId), queryFn: () => getActivity({ data: { orgId, activityId } }) });

export const registersQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: ropaKeys.registers(orgId), queryFn: () => getRopaRegisters({ data: { orgId } }) });

export const ropaSuggestionsQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: ropaKeys.suggestions(orgId), queryFn: () => listRopaSuggestions({ data: { orgId } }) });

/** Background job status; polls every 2 s until it ends. */
export const jobQueryOptions = (orgId: string, jobId: string) =>
  queryOptions({
    queryKey: ropaKeys.job(orgId, jobId),
    queryFn: () => getJob({ data: { orgId, jobId } }),
    refetchInterval: (q) => (q.state.data ? jobPollMs(q.state.data.status) : 2000),
  });
