import { mutationOptions, type QueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type {
  CorrectionSchema,
  NominationSchema,
  StaffSubmissionInput,
} from "../../features/rights/schemas/index.ts";
import { dashboardKeys } from "../../queries/dashboard/keys.ts";
import { rightsKeys } from "../../queries/rights/index.ts";
import {
  addRightsNote,
  assignRights,
  correctRightsPrincipal,
  createStaffRights,
  executeRightsErasure,
  linkRightsPrincipal,
  moveRights,
  nominateFromRights,
  prepareAccessPack,
  revokeNomination,
} from "../../server/functions/rights/index.ts";

/** Any rights write: the org's rights queries and the dashboard deadline card go stale. */
const refresh = (client: QueryClient, orgId: string) =>
  Promise.all([
    client.invalidateQueries({ queryKey: rightsKeys.all(orgId) }),
    client.invalidateQueries({ queryKey: dashboardKeys.overview(orgId) }),
  ]);

const key = (orgId: string, requestId: string, op: string) => ["rights", orgId, requestId, op];

export const createStaffRightsMutationOptions = (orgId: string) =>
  mutationOptions({
    mutationKey: ["rights", orgId, "create"],
    mutationFn: (input: StaffSubmissionInput) => createStaffRights({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const assignRightsMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "assign"),
    mutationFn: (assigneeUserId: string | null) =>
      assignRights({ data: { orgId, requestId, assigneeUserId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const linkPrincipalMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "principal"),
    mutationFn: (principalId: string) => linkRightsPrincipal({ data: { orgId, requestId, principalId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const addNoteMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "note"),
    mutationFn: (note: string) => addRightsNote({ data: { orgId, requestId, note } }),
    onSuccess: (_d, _v, _r, { client }) =>
      client.invalidateQueries({ queryKey: rightsKeys.detail(orgId, requestId) }),
  });

export const moveRightsMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "move"),
    mutationFn: (input: { action: "start" | "complete" | "reject"; text?: string }) =>
      moveRights({ data: { orgId, requestId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const eraseMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "erase"),
    mutationFn: () => executeRightsErasure({ data: { orgId, requestId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const accessPackMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "access-pack"),
    mutationFn: () => prepareAccessPack({ data: { orgId, requestId } }),
    onSuccess: (_d, _v, _r, { client }) =>
      client.invalidateQueries({ queryKey: rightsKeys.detail(orgId, requestId) }),
  });

export const correctionMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "correction"),
    mutationFn: (values: z.infer<typeof CorrectionSchema>) =>
      correctRightsPrincipal({ data: { orgId, requestId, values } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const nominateMutationOptions = (orgId: string, requestId: string) =>
  mutationOptions({
    mutationKey: key(orgId, requestId, "nominate"),
    mutationFn: (nominee: z.infer<typeof NominationSchema>) =>
      nominateFromRights({ data: { orgId, requestId, nominee } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });

export const revokeNominationMutationOptions = (orgId: string) =>
  mutationOptions({
    mutationKey: ["rights", orgId, "revoke-nomination"],
    mutationFn: (nominationId: string) => revokeNomination({ data: { orgId, nominationId } }),
    onSuccess: (_d, _v, _r, { client }) => refresh(client, orgId),
  });
