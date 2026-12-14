import { mutationOptions } from "@tanstack/react-query";
import { auditorPortalKeys, auditorRoomKeys } from "../../queries/auditor/index.ts";
import {
  auditorRequestLink,
  auditorSignIn,
  auditorSignOut,
  closeAuditorRoom,
  inviteAuditor,
  moveAuditorGrant,
  openAuditorRoom,
} from "../../server/functions/auditor/index.ts";

type DataOf<F extends (arg: { data: never }) => unknown> = Parameters<F>[0]["data"];

export const openRoomMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: Omit<DataOf<typeof openAuditorRoom>, "orgId">) => openAuditorRoom({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: auditorRoomKeys.all(orgId) }),
  });

export const inviteAuditorMutation = (orgId: string, roomId: string) =>
  mutationOptions({
    mutationFn: (input: { email: string; name: string }) => inviteAuditor({ data: { orgId, roomId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: auditorRoomKeys.detail(orgId, roomId) }),
  });

export const grantMutation = (orgId: string, roomId: string) =>
  mutationOptions({
    mutationFn: (input: { grantId: string; action: "resend" | "revoke" }) => moveAuditorGrant({ data: { orgId, roomId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: auditorRoomKeys.detail(orgId, roomId) }),
  });

export const closeRoomMutation = (orgId: string, roomId: string) =>
  mutationOptions({
    mutationFn: () => closeAuditorRoom({ data: { orgId, roomId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: auditorRoomKeys.all(orgId) }),
  });

/** Auditor side: a new identity, so every cached portal query is dropped on sign in / out. */
export const auditorSignInMutation = () =>
  mutationOptions({
    mutationFn: (token: string) => auditorSignIn({ data: { token } }),
    onSuccess: (_d, _v, _r, { client }) => client.resetQueries({ queryKey: auditorPortalKeys.all }),
  });

export const auditorSignOutMutation = () =>
  mutationOptions({
    mutationFn: () => auditorSignOut(),
    onSuccess: (_d, _v, _r, { client }) => client.resetQueries({ queryKey: auditorPortalKeys.all }),
  });

export const auditorRequestLinkMutation = () =>
  mutationOptions({ mutationFn: (input: { roomId: string; email: string }) => auditorRequestLink({ data: input }) });
