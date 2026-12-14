import { mutationOptions } from "@tanstack/react-query";
import { noticesKeys } from "../../queries/notices/index.ts";
import {
  createNotice,
  createNoticeVersion,
  deleteTranslation,
  publishNoticeVersion,
  putTranslation,
  registerConsentManager,
  setConsentManagerStatus,
  updateNoticeDraft,
} from "../../server/functions/notices/index.ts";
import type { NoticeContent, NoticeLanguage } from "../../features/notices/utils/notice.ts";

type Lang = NoticeLanguage;

export const createNoticeMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { code: string; name: string }) => createNotice({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: noticesKeys.all(orgId) }),
  });

export const newVersionMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (noticeId: string) => createNoticeVersion({ data: { orgId, noticeId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: noticesKeys.all(orgId) }),
  });

export const updateDraftMutation = (orgId: string, versionId: string) =>
  mutationOptions({
    mutationFn: (patch: { purposeIds?: string[]; withdrawUrl?: string | null; rightsUrl?: string | null; complaintUrl?: string | null }) =>
      updateNoticeDraft({ data: { orgId, versionId, patch } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: noticesKeys.all(orgId) }),
  });

export const translationMutation = (orgId: string, versionId: string) =>
  mutationOptions({
    mutationFn: (input: { language: Lang; content: NoticeContent | null }) =>
      input.content
        ? putTranslation({ data: { orgId, versionId, language: input.language, content: input.content } })
        : deleteTranslation({ data: { orgId, versionId, language: input.language } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: noticesKeys.version(orgId, versionId) }),
  });

export const publishMutation = (orgId: string, versionId: string) =>
  mutationOptions({
    mutationFn: () => publishNoticeVersion({ data: { orgId, versionId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: noticesKeys.all(orgId) }),
  });

export const registerManagerMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { name: string; boardRegistrationNo: string }) => registerConsentManager({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: noticesKeys.managers(orgId) }),
  });

export const managerStatusMutation = (orgId: string) =>
  mutationOptions({
    mutationFn: (input: { managerId: string; status: "active" | "suspended" }) => setConsentManagerStatus({ data: { orgId, ...input } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: noticesKeys.managers(orgId) }),
  });
