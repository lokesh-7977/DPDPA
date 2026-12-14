import { queryOptions } from "@tanstack/react-query";
import { getPolicy, getPolicyVersion, getProgram, listPolicies } from "../../server/functions/program/index.ts";

export const programKeys = {
  program: (orgId: string) => ["program", orgId] as const,
  policies: (orgId: string) => ["policies", orgId] as const,
  policy: (orgId: string, id: string) => [...programKeys.policies(orgId), id] as const,
  version: (orgId: string, policyId: string, versionId: string) =>
    [...programKeys.policy(orgId, policyId), "version", versionId] as const,
};

export const programQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: programKeys.program(orgId), queryFn: () => getProgram({ data: { orgId } }) });

export const policiesQueryOptions = (orgId: string) =>
  queryOptions({ queryKey: programKeys.policies(orgId), queryFn: () => listPolicies({ data: { orgId } }) });

export const policyQueryOptions = (orgId: string, policyId: string) =>
  queryOptions({ queryKey: programKeys.policy(orgId, policyId), queryFn: () => getPolicy({ data: { orgId, policyId } }) });

export const policyVersionQueryOptions = (orgId: string, policyId: string, versionId: string) =>
  queryOptions({
    queryKey: programKeys.version(orgId, policyId, versionId),
    queryFn: () => getPolicyVersion({ data: { orgId, policyId, versionId } }),
  });
