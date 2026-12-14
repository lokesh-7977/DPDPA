import type { Tone } from "../../../components/ui/index.ts";
import type { RightsType } from "../../../types/api.ts";

/** DPDPA section behind each request type. */
export const RIGHTS_TYPE_LABEL: Record<RightsType, string> = {
  access: "Access (s.11)",
  correction: "Correction (s.12)",
  erasure: "Erasure (s.12)",
  nomination: "Nomination (s.14)",
  grievance: "Grievance (s.13)",
};

export const RIGHTS_STATUS_TONES: Record<string, Tone> = {
  pending_verification: "default",
  open: "warning",
  in_progress: "accent",
  completed: "success",
  rejected: "default",
};

export const RIGHTS_STATUS_LABEL: Record<string, string> = {
  pending_verification: "Awaiting email check",
  open: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  rejected: "Rejected",
};

export const CHANNEL_LABEL: Record<string, string> = {
  portal: "Public form",
  api: "API",
  staff: "Staff intake",
};
