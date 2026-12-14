import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { controlsKeys } from "../../queries/controls/index.ts";
import { ropaKeys } from "../../queries/ropa/index.ts";
import {
  createActivity,
  createRegisterEntry,
  decideRopaSuggestion,
  moveActivity,
  startRopaExport,
  updateActivity,
} from "../../server/functions/ropa/index.ts";

/** ROPA facts feed control checks (gaps) too. */
const refresh = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: ropaKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: controlsKeys.all(orgId) }),
  ]);

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];
type WithoutOrg<T> = T extends unknown ? Omit<T, "orgId"> : never;

export const createRegisterEntryMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: WithoutOrg<DataOf<typeof createRegisterEntry>>) =>
      createRegisterEntry({ data: { orgId, ...input } as DataOf<typeof createRegisterEntry> }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const createActivityMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { code: string; name: string; purpose: string }) => createActivity({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const updateActivityMutation = (orgId: string, activityId: string) =>
  mutationOptions({
    mutationFn: (patch: DataOf<typeof updateActivity>["patch"]) => updateActivity({ data: { orgId, activityId, patch } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const moveActivityMutation = (orgId: string, activityId: string) =>
  mutationOptions({
    mutationFn: (input: { action: "submit" | "approve" | "reject" | "archive"; note?: string }) =>
      moveActivity({ data: { orgId, activityId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const decideSuggestionMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof decideRopaSuggestion>, "orgId">) => decideRopaSuggestion({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const ropaExportMutation = (orgId: string) =>
  mutationOptions({ mutationFn: () => startRopaExport({ data: { orgId } }) });
