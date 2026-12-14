import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type {
  AddEvidenceSchema,
  ControlSettingsSchema,
  ScopingSchema,
} from "../../features/controls/schemas/index.ts";
import { controlsKeys } from "../../queries/controls/index.ts";
import { dashboardKeys } from "../../queries/dashboard/keys.ts";
import {
  addControlEvidence,
  decideEvidence,
  reviewControl,
  setControlScoping,
  updateControlSettings,
  uploadControlEvidence,
} from "../../server/functions/controls/index.ts";
import type { ControlFramework } from "../../types/api.ts";

/** Control status feeds readiness, backlog and the score: all of them go stale. */
const refresh = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: controlsKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: dashboardKeys.overview(orgId) }),
  ]);

type Key = { orgId: string; framework: ControlFramework; code: string };

export const controlSettingsMutationOptions = (k: Key) =>
  mutationOptions({
    mutationKey: ["controls", k.orgId, k.code, "settings"],
    mutationFn: (patch: z.infer<typeof ControlSettingsSchema>) => updateControlSettings({ data: { ...k, patch } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, k.orgId),
  });

export const reviewControlMutationOptions = (k: Key) =>
  mutationOptions({
    mutationKey: ["controls", k.orgId, k.code, "review"],
    mutationFn: () => reviewControl({ data: k }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, k.orgId),
  });

export const addEvidenceMutationOptions = (k: Key) =>
  mutationOptions({
    mutationKey: ["controls", k.orgId, k.code, "evidence"],
    mutationFn: (evidence: z.input<typeof AddEvidenceSchema>) => addControlEvidence({ data: { ...k, evidence } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, k.orgId),
  });

export const uploadControlEvidenceMutationOptions = (k: Key) =>
  mutationOptions({
    mutationKey: ["controls", k.orgId, k.code, "evidence-file"],
    mutationFn: (form: FormData) => {
      form.set("orgId", k.orgId);
      form.set("framework", k.framework);
      form.set("code", k.code);
      return uploadControlEvidence({ data: form });
    },
    onSuccess: (_d, _v, _r, { client }) => refresh(client, k.orgId),
  });

export const decideEvidenceMutationOptions = (orgId: string) =>
  mutationOptions({
    mutationKey: ["controls", orgId, "decide"],
    mutationFn: (input: { evidenceId: string; decision: "accept" | "reject"; note?: string }) =>
      decideEvidence({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const scopingMutationOptions = (orgId: string, controlId: string) =>
  mutationOptions({
    mutationKey: ["controls", orgId, controlId, "scoping"],
    mutationFn: (scoping: z.input<typeof ScopingSchema>) => setControlScoping({ data: { orgId, controlId, scoping } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
