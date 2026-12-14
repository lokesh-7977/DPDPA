import { queryOptions } from "@tanstack/react-query";
import { listPlatformJobs, listPlatformOrgs, listRestrictions, type JOB_STATUSES } from "../../server/functions/platform/index.ts";

export const platformKeys = {
  all: ["platform"] as const,
  orgs: () => [...platformKeys.all, "orgs"] as const,
  jobs: (status?: string) => [...platformKeys.all, "jobs", status ?? null] as const,
  restrictions: (orgId: string | null) => [...platformKeys.all, "restrictions", orgId] as const,
};

export const platformOrgsQueryOptions = () => queryOptions({ queryKey: platformKeys.orgs(), queryFn: () => listPlatformOrgs() });
export const platformJobsQueryOptions = (status?: (typeof JOB_STATUSES)[number]) =>
  queryOptions({ queryKey: platformKeys.jobs(status), queryFn: () => listPlatformJobs({ data: status ? { status } : {} }) });
export const restrictionsQueryOptions = (orgId: string | null) =>
  queryOptions({ queryKey: platformKeys.restrictions(orgId), queryFn: () => listRestrictions({ data: { orgId } }) });
