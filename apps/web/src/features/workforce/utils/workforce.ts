/** Training + access reviews: mirrors apps/api domain/workforce.ts (the API re-checks). */

export const ACCESS_DECISIONS = ["keep", "change_role", "remove", "revoke"] as const;
export type AccessDecision = (typeof ACCESS_DECISIONS)[number];
export const DECISION_LABEL: Record<AccessDecision, string> = {
  keep: "Keep",
  change_role: "Change role",
  remove: "Remove from org",
  revoke: "Revoke key",
};

/**
 * Decisions offered for a review item: members keep / change role / remove, API keys keep /
 * revoke. Your own membership can only be kept (another admin decides changes to it).
 */
export function decisionOptions(item: { kind: "member" | "api_key"; subjectId: string }, meId: string | null): AccessDecision[] {
  if (item.kind === "api_key") return ["keep", "revoke"];
  if (meId && item.subjectId === meId) return ["keep"];
  return ["keep", "change_role", "remove"];
}

/** Course link must be https (the API refuses anything else). */
export function courseUrlProblem(url: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? null : "Use an https:// link";
  } catch {
    return "Enter a full https:// link";
  }
}

/** Recurrence: empty = one-off, else 30–730 days. */
export function recurrenceProblem(days: string): string | null {
  if (!days) return null;
  const n = Number(days);
  return Number.isInteger(n) && n >= 30 && n <= 730 ? null : "Repeat every 30–730 days";
}
