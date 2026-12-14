import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { controlsKeys } from "../../queries/controls/index.ts";
import { assetKeys, integrationKeys } from "../../queries/integrations/index.ts";
import {
  connectAws,
  connectWorkspace,
  createAsset,
  githubInstallLink,
  moveIntegration,
  setAssetBranch,
  setGithubRepo,
} from "../../server/functions/integrations/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];

const refreshIntegrations = (client: QueryClient, orgId: string) =>
  Promise.all([client.invalidateQueries({ queryKey: integrationKeys.all(orgId) }), client.invalidateQueries({ queryKey: controlsKeys.all(orgId) })]);

export const createAssetMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof createAsset>, "orgId">) => createAsset({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: assetKeys.all(orgId) }),
  });

export const setAssetBranchMutation = (orgId: string, assetId: string) =>
  mutationOptions({
    mutationFn: (defaultBranch: string) => setAssetBranch({ data: { orgId, assetId, defaultBranch } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: assetKeys.all(orgId) }),
  });

export const connectAwsMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof connectAws>, "orgId">) => connectAws({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refreshIntegrations(client, orgId),
  });

/** The key is only in the mutation variables; nothing is kept after it settles. */
export const connectWorkspaceMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof connectWorkspace>, "orgId">) => connectWorkspace({ data: { orgId, ...input } }),
    gcTime: 0,
    onSuccess: (_d, _v, _r, { client }) => refreshIntegrations(client, orgId),
  });

export const moveIntegrationMutation = (orgId: string, integrationId: string) =>
  mutationOptions({
    mutationFn: (action: "sync" | "revoke") => moveIntegration({ data: { orgId, integrationId, action } }),
    onSuccess: (_d, _v, _r, { client }) => refreshIntegrations(client, orgId),
  });

export const githubInstallMutation = (orgId: string) => mutationOptions({ mutationFn: () => githubInstallLink({ data: { orgId } }) });

export const githubRepoMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { repoId: string; action: "enable" | "disable" | "scan" }) => setGithubRepo({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) =>
      Promise.all([client.invalidateQueries({ queryKey: integrationKeys.github(orgId) }), client.invalidateQueries({ queryKey: assetKeys.all(orgId) })]),
  });
