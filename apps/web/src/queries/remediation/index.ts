import { queryOptions } from "@tanstack/react-query";
import type { FindingListSearch, TaskListSearch } from "../../features/remediation/schemas/index.ts";
import { getTask, listFindings, listTasks } from "../../server/functions/remediation/index.ts";

export const remediationKeys = {
  all: (orgId: string) => ["remediation", orgId] as const,
  tasks: (orgId: string, s: TaskListSearch) => [...remediationKeys.all(orgId), "tasks", s] as const,
  task: (orgId: string, id: string) => [...remediationKeys.all(orgId), "task", id] as const,
  findings: (orgId: string, s: FindingListSearch) => [...remediationKeys.all(orgId), "findings", s] as const,
};

export const taskListQueryOptions = (orgId: string, search: TaskListSearch) =>
  queryOptions({ queryKey: remediationKeys.tasks(orgId, search), queryFn: () => listTasks({ data: { orgId, ...search } }) });

export const taskQueryOptions = (orgId: string, taskId: string) =>
  queryOptions({ queryKey: remediationKeys.task(orgId, taskId), queryFn: () => getTask({ data: { orgId, taskId } }) });

export const findingListQueryOptions = (orgId: string, search: FindingListSearch) =>
  queryOptions({
    queryKey: remediationKeys.findings(orgId, search),
    queryFn: () => listFindings({ data: { orgId, ...search } }),
  });
