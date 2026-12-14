import { z } from "zod";
import { EmailSchema } from "../../../lib/validation/index.ts";

/** Org API key scopes (apps/api domain/auth.ts apiKeyScopes). */
export const API_KEY_SCOPES = [
  "scans:upload",
  "consents:read",
  "consents:write",
  "principals:erase",
  "rights:submit",
  "mcp:read",
] as const;

export const SCOPE_LABEL: Record<(typeof API_KEY_SCOPES)[number], string> = {
  "scans:upload": "Upload code scans (CI)",
  "consents:read": "Read consents",
  "consents:write": "Record consents and principals",
  "principals:erase": "Erase principals",
  "rights:submit": "Submit rights requests",
  "mcp:read": "AI assistant, read-only (MCP)",
};

export const ApiKeyCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Name the key").max(100),
    scopes: z.array(z.enum(API_KEY_SCOPES)).min(1, "Pick at least one scope"),
    expiresInDays: z.number().int().min(1).max(730).optional(),
  })
  .refine((v) => !v.scopes.includes("mcp:read") || v.scopes.length === 1, {
    path: ["scopes"],
    message: "mcp:read can't be combined with other scopes",
  });
export type ApiKeyCreateInput = z.infer<typeof ApiKeyCreateSchema>;

export const THIRD_SCHEDULE_CLASSES = ["ecommerce", "online_gaming", "social_media"] as const;

/** Organization settings (org_admin). Partial: only changed fields are sent. */
export const OrgSettingsSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    legalName: z.string().trim().max(300).nullable(),
    dpoName: z.string().trim().min(1).max(200).nullable(),
    dpoEmail: EmailSchema.nullable(),
    grievanceEmail: EmailSchema.nullable(),
    isSdf: z.boolean(),
    rightsResponseDays: z.number().int().min(1, "1 to 90 days").max(90, "1 to 90 days (r.14(3))"),
    rightsIdentifierHint: z.string().trim().max(300).nullable(),
    thirdScheduleClass: z.enum(THIRD_SCHEDULE_CLASSES).nullable(),
  })
  .partial();
export type OrgSettingsInput = z.infer<typeof OrgSettingsSchema>;
