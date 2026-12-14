import { z } from "zod";

/** Mirrors apps/api domain/passwords.ts (the API re-checks; this is for instant feedback). */
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

export const EmailSchema = z.email("Enter a valid email address").max(254);

export const NewPasswordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`);

export const UuidSchema = z.uuid();

export const ORG_ROLES = [
  "org_admin",
  "privacy_officer",
  "editor",
  "auditor",
  "viewer",
] as const;
export const OrgRoleSchema = z.enum(ORG_ROLES);

/** Field errors keyed by field name, from a failed safeParse. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/**
 * Internal path to return to after sign-in. Anything else (absolute URL, protocol-relative
 * "//evil.example", backslash tricks) falls back to the dashboard: no open redirect.
 */
export function safeRedirectPath(value: unknown): string {
  if (typeof value !== "string") return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/dashboard";
  return value;
}
