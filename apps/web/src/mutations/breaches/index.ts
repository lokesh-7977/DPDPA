import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  AddAffectedSchema,
  ApprovePrincipalNoticeSchema,
  BoardExtensionSchema,
  BreachActionSchema,
  BreachFactsSchema,
  RecordBoardNoticeSchema,
  type ReportBreachInput,
} from "../../features/breaches/schemas/index.ts";
import { breachesKeys } from "../../queries/breaches/index.ts";
import { dashboardKeys } from "../../queries/dashboard/keys.ts";
import {
  addAffected,
  approvePrincipalNotice,
  breachAction,
  extendBoardDeadline,
  recordBoardNotice,
  reportBreach,
  updateBreach,
  uploadBreachEvidence,
} from "../../server/functions/breaches/index.ts";

/** Any breach write: the org's breach queries and the dashboard (deadline cards) go stale. */
const refresh = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: breachesKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: dashboardKeys.overview(orgId) }),
  ]);

export const reportBreachMutationOptions = (orgId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, "report"],
    mutationFn: (input: ReportBreachInput) => reportBreach({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const updateBreachMutationOptions = (orgId: string, breachId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, breachId, "update"],
    mutationFn: (patch: z.infer<typeof BreachFactsSchema>) =>
      updateBreach({ data: { orgId, breachId, patch } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

type Ref = { orgId: string; breachId: string };

export const breachActionMutationOptions = (orgId: string, breachId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, breachId, "action"],
    mutationFn: (input: Omit<z.infer<typeof BreachActionSchema>, keyof Ref>) =>
      breachAction({ data: { orgId, breachId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const recordBoardNoticeMutationOptions = (orgId: string, breachId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, breachId, "board-notice"],
    mutationFn: (input: Omit<z.input<typeof RecordBoardNoticeSchema>, keyof Ref>) =>
      recordBoardNotice({ data: { orgId, breachId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const extendBoardMutationOptions = (orgId: string, breachId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, breachId, "extension"],
    mutationFn: (input: Omit<z.input<typeof BoardExtensionSchema>, keyof Ref>) =>
      extendBoardDeadline({ data: { orgId, breachId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const addAffectedMutationOptions = (orgId: string, breachId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, breachId, "affected"],
    mutationFn: (input: Omit<z.input<typeof AddAffectedSchema>, keyof Ref>) =>
      addAffected({ data: { orgId, breachId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const approvePrincipalNoticeMutationOptions = (orgId: string, breachId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, breachId, "principal-notice"],
    mutationFn: (input: Omit<z.input<typeof ApprovePrincipalNoticeSchema>, keyof Ref>) =>
      approvePrincipalNotice({ data: { orgId, breachId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const uploadBreachEvidenceMutationOptions = (orgId: string, breachId: string) =>
  mutationOptions({
    mutationKey: ["breaches", orgId, breachId, "evidence"],
    mutationFn: (form: FormData) => {
      form.set("orgId", orgId);
      form.set("breachId", breachId);
      return uploadBreachEvidence({ data: form });
    },
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
