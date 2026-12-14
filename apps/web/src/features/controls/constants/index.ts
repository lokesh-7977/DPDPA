import type { Tone } from "../../../components/ui/index.ts";

export const CONTROL_STATUS_TONES: Record<string, Tone> = {
  met: "success",
  not_met: "danger",
  stale: "warning",
  not_determined: "default",
  not_applicable: "default",
};

export const CONTROL_STATUS_LABEL: Record<string, string> = {
  met: "Met",
  not_met: "Not met",
  stale: "Evidence expired",
  not_determined: "Not determined",
  not_applicable: "Not applicable",
};

export const FRAMEWORK_LABEL: Record<string, string> = {
  DPDPA_2023: "DPDPA 2023 + Rules",
  AIGIS_BASELINE: "AI governance (AIGIS)",
};

export const CHECK_TONES: Record<string, Tone> = { pass: "success", fail: "danger", not_determined: "default" };

export const EVIDENCE_STATUS_TONES: Record<string, Tone> = {
  pending: "warning",
  accepted: "success",
  rejected: "danger",
};
