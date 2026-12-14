import { mutationOptions } from "@tanstack/react-query";
import type { ApiKeyCreateInput, OrgSettingsInput } from "../../features/admin/schemas/index.ts";
import { adminKeys } from "../../queries/admin/index.ts";
import { authKeys } from "../../queries/auth/keys.ts";
import {
  createApiKey,
  resendInvitation,
  revokeApiKey,
  revokeInvitation,
  updateOrganization,
} from "../../server/functions/admin/index.ts";

export const updateOrgMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (patch: OrgSettingsInput) => updateOrganization({ data: { orgId, patch } }),
    onSuccess: (_d, _v, _r, { client }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: adminKeys.org(orgId) }),
        // Org name shows in the session (org switcher).
        client.invalidateQueries({ queryKey: authKeys.session() }),
      ]),
  });

export const resendInvitationMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (invitationId: string) => resendInvitation({ data: { orgId, invitationId } }),
  });

export const revokeInvitationMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (invitationId: string) => revokeInvitation({ data: { orgId, invitationId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: adminKeys.invitations(orgId) }),
  });

/**
 * The secret comes back once in the mutation result. `gcTime: 0` removes it from the mutation
 * cache as soon as the dialog that shows it unmounts.
 */
export const createApiKeyMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: ApiKeyCreateInput) => createApiKey({ data: { orgId, ...input } }),
    gcTime: 0,
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: adminKeys.apiKeys(orgId) }),
  });

export const revokeApiKeyMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (keyId: string) => revokeApiKey({ data: { orgId, keyId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: adminKeys.apiKeys(orgId) }),
  });
