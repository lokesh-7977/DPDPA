/** Mirrors apps/api domain/risk-register.ts + domain/dpia.ts (the API re-checks every rule). */

export const RISK_CATEGORIES = [
  "legal_compliance",
  "security",
  "vendor",
  "ai",
  "cross_border",
  "children",
  "operational",
  "reputational",
] as const;
export type RiskCategory = (typeof RISK_CATEGORIES)[number];
export const RISK_TREATMENTS = ["mitigate", "transfer", "avoid"] as const;
export const REGISTER_STATUSES = ["open", "accepted", "closed"] as const;
export type RegisterStatus = (typeof REGISTER_STATUSES)[number];
export const RISK_LEVELS = ["low", "medium", "high", "critical"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];
export const HEATMAP_BASES = ["residual", "inherent"] as const;
export type HeatmapBasis = (typeof HEATMAP_BASES)[number];
export const MAX_ACCEPTANCE_DAYS = 365;

export const LEVEL_TONES = { low: "default", medium: "warning", high: "danger", critical: "danger" } as const;
export const REGISTER_STATUS_TONES = { open: "warning", accepted: "accent", closed: "default" } as const;

/** Likelihood × impact (1–5 each) → level. */
export function riskLevel(likelihood: number, impact: number): RiskLevel {
  const score = likelihood * impact;
  if (score >= 20) return "critical";
  if (score >= 10) return "high";
  if (score >= 5) return "medium";
  return "low";
}

export type HeatCell = { likelihood: number; impact: number; count: number; level: RiskLevel };

/**
 * API cells[likelihood-1][impact-1] → rows for display: likelihood 5 at the top, impact 1..5
 * left to right. Missing or short rows count as 0 (always a full 5×5 grid).
 */
export function heatmapGrid(cells: readonly (readonly number[])[]): HeatCell[][] {
  const rows: HeatCell[][] = [];
  for (let l = 5; l >= 1; l--) {
    const row: HeatCell[] = [];
    for (let i = 1; i <= 5; i++) {
      const count = cells[l - 1]?.[i - 1] ?? 0;
      row.push({ likelihood: l, impact: i, count: Number.isFinite(count) ? count : 0, level: riskLevel(l, i) });
    }
    rows.push(row);
  }
  return rows;
}

export type Scores = {
  inherentLikelihood: number;
  inherentImpact: number;
  residualLikelihood: number;
  residualImpact: number;
};

/** Error text, or null: each score 1–5, residual never above inherent. */
export function scoresProblem(s: Scores): string | null {
  // Only the four scores: callers pass the whole risk form.
  for (const v of [s.inherentLikelihood, s.inherentImpact, s.residualLikelihood, s.residualImpact]) {
    if (!Number.isInteger(v) || v < 1 || v > 5) return "Likelihood and impact are 1–5";
  }
  if (s.residualLikelihood * s.residualImpact > s.inherentLikelihood * s.inherentImpact) {
    return "Residual risk can't score above inherent risk";
  }
  return null;
}

const DAY = 86_400_000;

/** Error text, or null: acceptance ends after `today` and at most a year later (YYYY-MM-DD). */
export function acceptanceProblem(until: string, today: string): string | null {
  const t = Date.parse(`${until}T00:00:00Z`);
  const d = Date.parse(`${today}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || !Number.isFinite(t)) return "Pick an end date";
  if (t <= d) return "The end date must be after today";
  if (t - d > MAX_ACCEPTANCE_DAYS * DAY) return `At most ${MAX_ACCEPTANCE_DAYS} days`;
  return null;
}

/** YYYY-MM-DD of an ISO time (UTC). */
export const isoDay = (iso: string): string => iso.slice(0, 10);

/** Latest allowed acceptance end date for a server "now". */
export const maxAcceptanceDay = (nowIso: string): string =>
  new Date(Date.parse(`${isoDay(nowIso)}T00:00:00Z`) + MAX_ACCEPTANCE_DAYS * DAY).toISOString().slice(0, 10);

export type RiskAction = "edit" | "review" | "accept" | "close" | "reopen" | "task";

/** Actions the UI offers (risks.service.ts: write = edit / review / tasks, approve = accept / close / reopen, critical acceptance = org admin). */
export function riskActions(
  status: RegisterStatus,
  residualLevel: RiskLevel,
  p: { canWrite: boolean; canApprove: boolean; isAdmin: boolean },
): RiskAction[] {
  const out: RiskAction[] = [];
  if (status === "closed") return p.canApprove ? ["reopen"] : [];
  if (p.canWrite) out.push("edit", "review", "task");
  if (p.canApprove && status === "open" && (residualLevel !== "critical" || p.isAdmin)) out.push("accept");
  if (p.canApprove) out.push("close");
  if (p.canApprove && status === "accepted") out.push("reopen");
  return out;
}

export type ControlRef = { framework: "DPDPA_2023" | "AIGIS_BASELINE"; controlCode: string };

/** "DPDP-SEC-01, AIGIS-GOV-02" → control refs (DPDP-* → DPDPA, anything else → AIGIS); duplicates dropped. */
export function parseControlRefs(text: string): ControlRef[] {
  const seen = new Set<string>();
  const out: ControlRef[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const code = raw.trim().toUpperCase();
    if (!code || code.length > 50 || seen.has(code)) continue;
    seen.add(code);
    out.push({ framework: code.startsWith("DPDP-") ? "DPDPA_2023" : "AIGIS_BASELINE", controlCode: code });
  }
  return out;
}

/* DPIA */
export const DPIA_STATUSES = ["draft", "in_review", "approved"] as const;
export type DpiaStatus = (typeof DPIA_STATUSES)[number];
export const DPIA_RISK_STATUSES = ["open", "mitigated", "accepted"] as const;
export const DPIA_STATUS_TONES = { draft: "warning", in_review: "accent", approved: "success" } as const;

export type DpiaAction = "edit" | "submit" | "approve" | "reject";

/** dpia.ts: only drafts are edited; approve / reject while in review (DPO / admin). Approved → a new DPIA. */
export function dpiaActions(status: DpiaStatus, p: { canWrite: boolean; canApprove: boolean }): DpiaAction[] {
  if (status === "draft") return p.canWrite ? ["edit", "submit"] : [];
  if (status === "in_review") return p.canApprove ? ["approve", "reject"] : [];
  return [];
}
