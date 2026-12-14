import type { Tone } from "../../../components/ui/index.ts";

export const TASK_STATUS_LABEL: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  wont_do: "Won't do",
};
export const TASK_STATUS_TONES: Record<string, Tone> = {
  todo: "warning",
  in_progress: "accent",
  done: "success",
  wont_do: "default",
};
export const PRIORITY_TONES: Record<string, Tone> = {
  low: "default",
  medium: "accent",
  high: "warning",
  critical: "danger",
};
export const SOURCE_LABEL: Record<string, string> = {
  finding: "Code finding",
  ropa_gap: "ROPA gap",
  dpia: "DPIA",
  ai_gap: "AI gap",
  manual: "Manual",
  risk: "Risk treatment",
};
export const SEVERITY_TONES: Record<string, Tone> = {
  info: "default",
  low: "default",
  medium: "warning",
  high: "danger",
  critical: "danger",
};
export const FINDING_STATUS_LABEL: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  accepted_risk: "Risk accepted",
  false_positive: "False positive",
};
export const FINDING_STATUS_TONES: Record<string, Tone> = {
  open: "danger",
  in_progress: "accent",
  resolved: "success",
  accepted_risk: "warning",
  false_positive: "default",
};
