import { z } from "zod";
import { EmailSchema, UuidSchema } from "../../../lib/validation/index.ts";
import { looksLikeAadhaar } from "../utils/rules.ts";

export const CHANNELS = ["web", "mobile", "api", "consent_manager", "offline"] as const;
export const VERIFICATION_METHODS = [
  "reliable_details_held",
  "provided_by_individual",
  "virtual_token",
  "appointment_verified",
] as const;
export const APPOINTING_AUTHORITIES = ["court", "designated_authority", "local_level_committee"] as const;

export const CreatePurposeSchema = z.object({
  code: z.string().trim().regex(/^[a-z0-9_.-]+$/, "Lowercase letters, digits, . _ -").max(64),
  name: z.string().trim().min(1, "Enter a name").max(200),
  description: z.string().trim().min(1, "Describe the purpose").max(2000),
  dataCategories: z.array(z.string().trim().min(1).max(64)).min(1, "List at least one data category").max(50),
  legalBasis: z.enum(["consent", "legitimate_use"]),
  retentionDays: z.number().int().positive("Days must be positive"),
  involvesTracking: z.boolean(),
});
export type CreatePurposeInput = z.infer<typeof CreatePurposeSchema>;

/** Comma / newline separated list → trimmed items. */
export const splitList = (s: string): string[] =>
  s
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

export const ConsentListSearch = z.object({
  purposeId: UuidSchema.optional().catch(undefined),
  principalId: UuidSchema.optional().catch(undefined),
  status: z.enum(["granted", "withdrawn"]).optional().catch(undefined),
  before: z.iso.datetime().optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(500).catch(100).default(100),
});
export type ConsentListSearch = z.infer<typeof ConsentListSearch>;

export const GrantConsentSchema = z
  .object({
    principalId: UuidSchema,
    purposeId: UuidSchema,
    noticeVersion: z.string().regex(/^[A-Za-z0-9._-]{1,50}$/, "Letters, digits, . _ - only").optional(),
    noticeVersionId: UuidSchema.optional(),
    language: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/, "Language tag, e.g. en-IN, hi, ta-IN"),
    channel: z.enum(CHANNELS),
    consentManagerId: UuidSchema.optional(),
  })
  .refine((v) => v.noticeVersion || v.noticeVersionId, { path: ["noticeVersion"], message: "Notice version is required" });
export type GrantConsentInput = z.infer<typeof GrantConsentSchema>;

export const CreatePrincipalSchema = z
  .object({
    externalRef: z.string().trim().min(1, "Your system's id for this person").max(200),
    email: EmailSchema.optional(),
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "Enter a phone number").optional(),
    isChild: z.boolean(),
    guardianId: UuidSchema.optional(),
    guardianKind: z.enum(["parent", "lawful_guardian"]).optional(),
  })
  .refine((v) => !v.isChild || v.guardianId, { path: ["guardianId"], message: "A child needs a guardian (principal id)" });
export type CreatePrincipalInput = z.infer<typeof CreatePrincipalSchema>;

export const HoldSchema = z.object({
  holdUntil: z.iso.date(),
  reason: z.string().trim().min(1, "Name the law that requires keeping the data").max(1000),
});

export const VerificationSchema = z.object({
  method: z.enum(VERIFICATION_METHODS),
  tokenIssuer: z.string().trim().max(200).nullable().optional(),
  appointingAuthority: z.enum(APPOINTING_AUTHORITIES).nullable().optional(),
  reference: z
    .string()
    .trim()
    .max(200)
    .refine((v) => !looksLikeAadhaar(v), "Don't store identity numbers such as Aadhaar; record the token or document reference")
    .nullable()
    .optional(),
});
export type VerificationInput = z.infer<typeof VerificationSchema>;

export const RetentionSearch = z.object({
  days: z.coerce.number().int().min(1).max(365).catch(30).default(30),
});
