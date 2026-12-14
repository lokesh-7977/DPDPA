import { humanize } from "../../../lib/formatters/index.ts";

export const ACTIVITY_STATUSES = ["draft", "in_review", "approved", "archived"] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];
export const DATA_SENSITIVITIES = [
  "standard",
  "contact",
  "financial",
  "health",
  "biometric",
  "government_id",
  "children",
  "credentials",
  "location",
] as const;
export const RECIPIENT_ROLES = ["processor", "sub_processor", "joint_fiduciary", "third_party", "government", "consent_manager"] as const;
export const SYSTEM_TYPES = ["internal_app", "database", "saas", "llm_provider", "analytics", "storage", "other"] as const;

export type ActivityAction = "edit" | "submit" | "approve" | "reject" | "archive";

/** apps/api domain/ropa.ts: transitions + editing (approved → back to draft; in review / archived locked). */
export function activityActions(status: ActivityStatus, p: { canWrite: boolean; canApprove: boolean }): ActivityAction[] {
  if (!p.canWrite) return [];
  switch (status) {
    case "draft":
      return ["edit", "submit", "archive"];
    case "in_review":
      return p.canApprove ? ["approve", "reject", "archive"] : ["archive"];
    case "approved":
      return ["edit", "archive"];
    case "archived":
      return [];
  }
}

/** Poll a background job (ROPA export) until it ends. */
export const jobPollMs = (status: "queued" | "running" | "succeeded" | "dead"): number | false =>
  status === "queued" || status === "running" ? 2000 : false;

/** "Add system: orders-db" from a suggestion's untyped payload. */
export function suggestionLabel(type: string, payload: Record<string, unknown>): string {
  const name = typeof payload.name === "string" ? payload.name : null;
  const kind = humanize(type.replace(/^add_/, "add "));
  return name ? `${kind}: ${name}` : kind;
}
