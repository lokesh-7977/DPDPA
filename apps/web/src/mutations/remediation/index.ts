import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import type { CreateTaskInput, UpdateTaskInput } from "../../features/remediation/schemas/index.ts";
import type { FindingStatus } from "../../features/remediation/utils/rules.ts";
import { controlsKeys } from "../../queries/controls/index.ts";
import { dashboardKeys } from "../../queries/dashboard/keys.ts";
import { remediationKeys } from "../../queries/remediation/index.ts";
import { createTask, setFindingStatus, updateTask } from "../../server/functions/remediation/index.ts";

/** Tasks and findings feed the dashboard and (findings) control checks. */
const refresh = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: remediationKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: dashboardKeys.overview(orgId) }),
    client.invalidateQueries({ queryKey: controlsKeys.all(orgId) }),
  ]);

export const createTaskMutationOptions = (orgId: string) =>
  mutationOptions({
    mutationKey: ["remediation", orgId, "create"],
    mutationFn: (input: CreateTaskInput) => createTask({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const updateTaskMutationOptions = (orgId: string, taskId: string) =>
  mutationOptions({
    mutationKey: ["remediation", orgId, taskId, "update"],
    mutationFn: (patch: UpdateTaskInput) => updateTask({ data: { orgId, taskId, patch } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const findingStatusMutationOptions = (orgId: string) =>
  mutationOptions({
    mutationKey: ["remediation", orgId, "finding-status"],
    mutationFn: (input: { findingId: string; status: FindingStatus; note?: string }) =>
      setFindingStatus({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
