import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { controlsKeys } from "../../queries/controls/index.ts";
import { dashboardKeys } from "../../queries/dashboard/keys.ts";
import { programKeys } from "../../queries/program/index.ts";
import {
  attestPolicy,
  draftPoliciesFromProgram,
  movePolicyVersion,
  newPolicyVersion,
  savePolicyDraft,
  submitProgram,
} from "../../server/functions/program/index.ts";

/** Programme and policy changes move control scoping, readiness and the score. */
const refresh = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: programKeys.program(orgId) }),
    client.invalidateQueries({ queryKey: programKeys.policies(orgId) }),
    client.invalidateQueries({ queryKey: controlsKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: dashboardKeys.overview(orgId) }),
  ]);

export const submitProgramMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (answers: Parameters<typeof submitProgram>[0]["data"]["answers"]) =>
      submitProgram({ data: { orgId, answers } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const draftFromProgramMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: () => draftPoliciesFromProgram({ data: { orgId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const newPolicyVersionMutation = (orgId: string, policyId: string) =>
  mutationOptions({
    mutationFn: (fromTemplate: boolean) => newPolicyVersion({ data: { orgId, policyId, fromTemplate } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const savePolicyMutation = (orgId: string, policyId: string, versionId: string) =>
  mutationOptions({
    mutationFn: (body: string) => savePolicyDraft({ data: { orgId, policyId, versionId, body } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: programKeys.policy(orgId, policyId) }),
  });

export const movePolicyMutation = (orgId: string, policyId: string, versionId: string) =>
  mutationOptions({
    mutationFn: (input: { action: "submit" | "approve" | "reject"; note?: string }) =>
      movePolicyVersion({ data: { orgId, policyId, versionId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const attestPolicyMutation = (orgId: string, policyId: string) =>
  mutationOptions({
    mutationFn: () => attestPolicy({ data: { orgId, policyId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: programKeys.policies(orgId) }),
  });
