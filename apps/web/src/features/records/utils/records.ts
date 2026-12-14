/** AI register, vendors and transfers: mirrors of apps/api domain/ai.ts, domain/vendors.ts, transfers (the API re-checks). */

/* AI register */
export const AI_KINDS = ["llm_app", "ml_model", "third_party_ai_api", "agent", "other"] as const;
export const AI_HOSTINGS = ["saas", "self_hosted", "on_device"] as const;
export const VENDOR_TRAINING = ["no", "yes", "unknown"] as const;
export const AI_STATUSES = ["draft", "in_review", "approved", "retired"] as const;
export type AiStatus = (typeof AI_STATUSES)[number];
export const AI_TIERS = ["low", "medium", "high", "unacceptable"] as const;
export type AiTier = (typeof AI_TIERS)[number];
export const AI_STATUS_TONES = { draft: "warning", in_review: "accent", approved: "success", retired: "default" } as const;
export const AI_TIER_TONES = { low: "default", medium: "warning", high: "danger", unacceptable: "danger" } as const;

export type AiAction = "edit" | "submit" | "approve" | "reject" | "retire";

/** domain/ai.ts: edit draft / approved (back to draft); submit draft; approve / reject in review; retire any live one (DPO / admin). */
export function aiActions(status: AiStatus, p: { canWrite: boolean; canApprove: boolean }): AiAction[] {
  const out: AiAction[] = [];
  if (status === "retired") return out;
  if (p.canWrite && (status === "draft" || status === "approved")) out.push("edit");
  if (p.canWrite && status === "draft") out.push("submit");
  if (p.canApprove && status === "in_review") out.push("approve", "reject");
  if (p.canApprove) out.push("retire");
  return out;
}

/* Vendors */
export const ANSWERS = ["yes", "partial", "no", "na"] as const;
export type Answer = (typeof ANSWERS)[number];
export const ANSWER_LABEL: Record<Answer, string> = { yes: "Yes", partial: "Partly", no: "No", na: "Not applicable" };
export const VENDOR_RISK_TONES = { low: "success", medium: "warning", high: "danger" } as const;
export const ASSESSMENT_STATUS_TONES = { draft: "warning", submitted: "accent", approved: "success", rejected: "danger" } as const;
export const CONTRACT_STATUS_TONES = { active: "success", not_started: "accent", expired: "danger" } as const;

/**
 * Whether `meId` may approve / reject: DPO / admin and not among the assessment's contributors
 * (creator, editors, submitter). The API holds the full contributor list and re-checks.
 */
export function canDecideAssessment(contributors: readonly (string | null | undefined)[], meId: string | null, canApprove: boolean): boolean {
  if (!canApprove || !meId) return false;
  return !contributors.includes(meId);
}

export type AnswerMap = Record<string, { answer: Answer; note?: string | null }>;

/** Questions still unanswered (submit needs every one; "na" only where allowed). */
export function unansweredQuestions(questions: readonly { id: string; allowNa: boolean }[], answers: AnswerMap): string[] {
  return questions.filter((q) => {
    const a = answers[q.id]?.answer;
    return !a || (a === "na" && !q.allowNa);
  }).map((q) => q.id);
}

export const CONTRACT_CLAUSES = [
  "purpose_limitation",
  "security_safeguards",
  "breach_notification",
  "erasure_on_instruction",
  "log_retention",
  "sub_processor_approval",
  "audit_rights",
  "data_location",
] as const;

/** Contract reference accepted by the API. */
export const CONTRACT_REF = /^[A-Za-z0-9/._ -]{2,100}$/;

/* Transfers */
/** ISO 3166-1 alpha-2 outside India, or an error text. */
export function foreignCountryProblem(code: string): string | null {
  if (!/^[A-Z]{2}$/.test(code)) return "Two-letter country code, e.g. US";
  if (code === "IN") return "Must be a country outside India";
  return null;
}

/** "name, email\nphone" → trimmed, de-duplicated list (≤ 50, each ≤ 100 chars). */
export function splitCategories(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const v = raw.trim().slice(0, 100);
    if (v && !out.includes(v)) out.push(v);
    if (out.length === 50) break;
  }
  return out;
}

export const TRANSFER_FLAG_LABEL: Record<string, string> = {
  restricted_country: "Restricted country (s.16(1))",
  sdf_localisation_check: "Check SDF localisation (r.13(4))",
};
