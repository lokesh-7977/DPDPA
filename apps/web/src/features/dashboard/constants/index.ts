import type { BreachSummary, ComplianceScore, TaskSummary } from "../../../types/api.ts";

type Tone = "success" | "warning" | "danger" | "default" | "accent";

/** Grade bands from apps/api domain/scoring.ts (A ≥ 85, B ≥ 70, C ≥ 50, else D). */
export const GRADE_TONE: Record<ComplianceScore["grade"], Tone> = {
  A: "success",
  B: "success",
  C: "warning",
  D: "danger",
};

export const SEVERITY_TONE: Record<BreachSummary["items"][number]["severity"], Tone> = {
  low: "default",
  medium: "warning",
  high: "danger",
  critical: "danger",
};

export const PRIORITY_TONE: Record<TaskSummary["items"][number]["priority"], Tone> = {
  low: "default",
  medium: "accent",
  high: "warning",
  critical: "danger",
};

export { RIGHTS_TYPE_LABEL } from "../../rights/constants/index.ts";

/** Readiness bar colour by percent. */
export const readinessTone = (percent: number): Tone =>
  percent >= 85 ? "success" : percent >= 50 ? "warning" : "danger";
