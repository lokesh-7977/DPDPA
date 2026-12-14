import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { controlsKeys } from "../../queries/controls/index.ts";
import { aiKeys, transferKeys, vendorKeys } from "../../queries/records/index.ts";
import { ropaKeys } from "../../queries/ropa/index.ts";
import {
  answerVendorAssessment,
  createAiSystem,
  endTransfer,
  moveAiSystem,
  moveVendorAssessment,
  recordTransfer,
  recordVendorContract,
  startVendorAssessment,
  updateAiSystem,
  uploadContractFile,
} from "../../server/functions/records/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];

/** These records feed automatic control checks (AI gaps, XBORDER-01, vendor contracts → ROPA). */
const refresh = (client: QueryClient, orgId: string, key: readonly unknown[]) =>
  Promise.all([client.invalidateQueries({ queryKey: key }), client.invalidateQueries({ queryKey: controlsKeys.all(orgId) })]);

export const createAiMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof createAiSystem>, "orgId">) => createAiSystem({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId, aiKeys.all(orgId)),
  });

export const updateAiMutation = (orgId: string, aiSystemId: string) =>
  mutationOptions({
    mutationFn: (patch: DataOf<typeof updateAiSystem>["patch"]) => updateAiSystem({ data: { orgId, aiSystemId, patch } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId, aiKeys.all(orgId)),
  });

export const moveAiMutation = (orgId: string, aiSystemId: string) =>
  mutationOptions({
    mutationFn: (input: { action: "submit" | "approve" | "reject" | "retire"; note?: string }) =>
      moveAiSystem({ data: { orgId, aiSystemId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId, aiKeys.all(orgId)),
  });

export const startAssessmentMutation = (orgId: string, recipientId: string) =>
  mutationOptions({
    mutationFn: () => startVendorAssessment({ data: { orgId, recipientId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId, vendorKeys.all(orgId)),
  });

export const answerAssessmentMutation = (orgId: string, assessmentId: string) =>
  mutationOptions({
    mutationFn: (answers: DataOf<typeof answerVendorAssessment>["answers"]) =>
      answerVendorAssessment({ data: { orgId, assessmentId, answers } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: vendorKeys.all(orgId) }),
  });

export const moveAssessmentMutation = (orgId: string, assessmentId: string) =>
  mutationOptions({
    mutationFn: (input: { action: "submit" | "approve" | "reject"; note?: string }) =>
      moveVendorAssessment({ data: { orgId, assessmentId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId, vendorKeys.all(orgId)),
  });

export const recordContractMutation = (orgId: string, recipientId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof recordVendorContract>, "orgId" | "recipientId">) =>
      recordVendorContract({ data: { orgId, recipientId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) =>
      Promise.all([refresh(client, orgId, vendorKeys.all(orgId)), client.invalidateQueries({ queryKey: ropaKeys.all(orgId) })]),
  });

export const uploadContractMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (form: FormData) => uploadContractFile({ data: form }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: vendorKeys.all(orgId) }),
  });

export const recordTransferMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof recordTransfer>, "orgId">) => recordTransfer({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId, transferKeys.all(orgId)),
  });

export const endTransferMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { transferId: string; endedOn: string }) => endTransfer({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId, transferKeys.all(orgId)),
  });
