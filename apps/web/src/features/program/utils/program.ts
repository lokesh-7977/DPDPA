/** `[[TO COMPLETE: …]]` markers left by templates for facts the platform doesn't know yet. */
const MARKER = /\[\[TO COMPLETE:\s*([^\]]*?)\s*\]\]/g;
export const findTodoMarkers = (text: string): string[] => [...text.matchAll(MARKER)].map((m) => m[1] ?? "");

type Question = { id: string; kind: "yes_no" | "choice" | "multi" };
export type AnswerState = Record<string, string | string[] | undefined>;

/**
 * Wizard state → the API's answers object: yes / no become booleans, choices stay strings,
 * multi stays a list. Throws naming the first unanswered question.
 */
export function answersFromState(questions: readonly Question[], state: AnswerState): Record<string, boolean | string | string[]> {
  const out: Record<string, boolean | string | string[]> = {};
  for (const q of questions) {
    const v = state[q.id];
    if (v === undefined || (Array.isArray(v) && v.length === 0)) throw new Error(`Answer "${q.id}" first`);
    if (q.kind === "yes_no") out[q.id] = v === "yes";
    else out[q.id] = v;
  }
  return out;
}

export type PolicyAction = "edit" | "submit" | "approve" | "reject";

/**
 * Actions on a policy version (apps/api policy-documents.service). `contributors` null = not
 * known to the browser (the API does not expose it): approval is offered and the API refuses a
 * contributor with a clear message.
 */
export function policyActions(
  v: { status: "draft" | "in_review" | "approved" | "superseded"; hasMarkers: boolean; contributors: readonly string[] | null },
  meId: string | null,
  p: { canWrite: boolean; canApprove: boolean },
): PolicyAction[] {
  if (v.status === "draft") {
    if (!p.canWrite) return [];
    return v.hasMarkers ? ["edit"] : ["edit", "submit"];
  }
  if (v.status === "in_review") {
    if (!p.canApprove) return [];
    if (v.contributors && meId && v.contributors.includes(meId)) return [];
    return ["approve", "reject"];
  }
  return [];
}
