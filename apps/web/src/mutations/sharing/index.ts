import { mutationOptions } from "@tanstack/react-query";
import { sharingKeys } from "../../queries/sharing/index.ts";
import {
  answerItem,
  completeQuestionnaire,
  createQuestionnaire,
  moveAnswer,
  publishTrustCenter,
  saveAnswer,
  saveTrustSettings,
  setTrustVisibility,
} from "../../server/functions/sharing/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];
type WithoutOrg<T> = T extends unknown ? Omit<T, "orgId"> : never;

export const saveTrustSettingsMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof saveTrustSettings>, "orgId">) => saveTrustSettings({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.trust(orgId) }),
  });

export const publishTrustMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: () => publishTrustCenter({ data: { orgId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.trust(orgId) }),
  });

export const trustVisibilityMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (enabled: boolean) => setTrustVisibility({ data: { orgId, enabled } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.trust(orgId) }),
  });

export const saveAnswerMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof saveAnswer>, "orgId">) => saveAnswer({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.answers(orgId) }),
  });

export const moveAnswerMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { action: "approve" | "suggest"; answerId?: string }) => moveAnswer({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.answers(orgId) }),
  });

export const createQuestionnaireMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: WithoutOrg<DataOf<typeof createQuestionnaire>>) =>
      createQuestionnaire({ data: { orgId, ...input } as DataOf<typeof createQuestionnaire> }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.questionnaires(orgId) }),
  });

export const answerItemMutation = (orgId: string, questionnaireId: string) =>
  mutationOptions({
    mutationFn: (input: { itemId: string; answer?: string }) => answerItem({ data: { orgId, questionnaireId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.questionnaire(orgId, questionnaireId) }),
  });

export const completeQuestionnaireMutation = (orgId: string, questionnaireId: string) =>
  mutationOptions({
    mutationFn: () => completeQuestionnaire({ data: { orgId, questionnaireId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: sharingKeys.questionnaires(orgId) }),
  });
