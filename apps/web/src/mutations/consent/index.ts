import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type {
  CreatePrincipalInput,
  CreatePurposeInput,
  GrantConsentInput,
  HoldSchema,
  VerificationInput,
} from "../../features/consent/schemas/index.ts";
import { consentKeys } from "../../queries/consent/index.ts";
import {
  createPrincipal,
  createPurpose,
  erasePrincipal,
  grantConsent,
  recordActivity,
  recordVerification,
  releaseRetentionHold,
  revokeVerification,
  setRetentionHold,
  withdrawConsent,
} from "../../server/functions/consent/index.ts";

/** Every consent-core write: the org's consent queries go stale (lists are cheap to re-read). */
const refresh = (client: QueryClient, orgId: string) => client.invalidateQueries({ queryKey: consentKeys.all(orgId) });

export const createPurposeMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: CreatePurposeInput) => createPurpose({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const grantConsentMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: GrantConsentInput) => grantConsent({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const withdrawConsentMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { consentId: string; reason?: string }) => withdrawConsent({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const createPrincipalMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: CreatePrincipalInput) => createPrincipal({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const erasePrincipalMutation = (orgId: string, principalId: string) =>
  mutationOptions({
    mutationFn: () => erasePrincipal({ data: { orgId, principalId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const activityMutation = (orgId: string, principalId: string) =>
  mutationOptions({
    mutationFn: () => recordActivity({ data: { orgId, principalId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const holdMutation = (orgId: string, principalId: string) =>
  mutationOptions({
    mutationFn: (hold: z.infer<typeof HoldSchema> | null) =>
      hold
        ? setRetentionHold({ data: { orgId, principalId, hold } })
        : releaseRetentionHold({ data: { orgId, principalId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const recordVerificationMutation = (orgId: string, principalId: string) =>
  mutationOptions({
    mutationFn: (verification: VerificationInput) => recordVerification({ data: { orgId, principalId, verification } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
export const revokeVerificationMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (verificationId: string) => revokeVerification({ data: { orgId, verificationId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
