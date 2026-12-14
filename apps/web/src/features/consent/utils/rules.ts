import type { RetentionPreviewItem } from "../../../types/api.ts";

/** 12 digits, optionally spaced (apps/api domain/guardians.ts): never store Aadhaar numbers. */
const AADHAAR_LIKE = /^\s*\d{4}\s?\d{4}\s?\d{4}\s*$/;
export const looksLikeAadhaar = (v: string): boolean => AADHAAR_LIKE.test(v);

/** Retention preview row without contact details (the list is about who is due, not how to reach them). */
export const toRetentionRow = (r: RetentionPreviewItem) => ({
  principalId: r.principal.id,
  externalRef: r.principal.externalRef,
  lastActiveAt: r.principal.lastActiveAt,
  holdUntil: r.principal.holdUntil,
  reason: r.reason,
  dueAt: r.dueAt,
  scheduled: r.scheduled,
});
export type RetentionRow = ReturnType<typeof toRetentionRow>;
