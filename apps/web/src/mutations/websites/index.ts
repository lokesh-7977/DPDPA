import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import { controlsKeys } from "../../queries/controls/index.ts";
import { websiteKeys } from "../../queries/websites/index.ts";
import {
  addDomain,
  addTestAccount,
  cancelWebScan,
  revokeAuthorization,
  revokeTestAccount,
  signAuthorization,
  startWebScan,
  verifyDomain,
} from "../../server/functions/websites/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];

const refresh = (client: QueryClient, orgId: string) => client.invalidateQueries({ queryKey: websiteKeys.all(orgId) });

export const addDomainMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (hostname: string) => addDomain({ data: { orgId, hostname } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const verifyDomainMutation = (orgId: string, domainId: string) =>
  mutationOptions({
    mutationFn: (method: "dns_txt" | "well_known_file") => verifyDomain({ data: { orgId, domainId, method } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const signAuthorizationMutation = (orgId: string, domainId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof signAuthorization>, "orgId" | "domainId">) => signAuthorization({ data: { orgId, domainId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const revokeAuthorizationMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { authorizationId: string; reason: string }) => revokeAuthorization({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

/** The password is only in the mutation variables; nothing is cached after it settles. */
export const addTestAccountMutation = (orgId: string, domainId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof addTestAccount>, "orgId" | "domainId">) => addTestAccount({ data: { orgId, domainId, ...input } }),
    gcTime: 0,
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const revokeTestAccountMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (credentialId: string) => revokeTestAccount({ data: { orgId, credentialId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const startWebScanMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof startWebScan>, "orgId">) => startWebScan({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

/** Web findings feed control checks once a scan ends. */
export const cancelWebScanMutation = (orgId: string, scanId: string) =>
  mutationOptions({
    mutationFn: () => cancelWebScan({ data: { orgId, scanId } }),
    onSuccess: (_d, _v, _r, { client }) =>
      Promise.all([refresh(client, orgId), client.invalidateQueries({ queryKey: controlsKeys.all(orgId) })]),
  });
