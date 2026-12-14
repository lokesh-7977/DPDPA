import type { Tone } from "../../../components/ui/index.ts";

export const SEVERITY_TONES: Record<string, Tone> = {
  low: "default",
  medium: "warning",
  high: "danger",
  critical: "danger",
};

export const STATUS_TONES: Record<string, Tone> = {
  reported: "warning",
  investigating: "accent",
  contained: "accent",
  closed: "success",
  dismissed: "default",
};

export const BOARD_KIND_LABEL = {
  initial: "Initial intimation (r.7(2)(a))",
  report: "Detailed report (r.7(2)(b))",
} as const;

/**
 * Timeline event names written by apps/api services/breach*.service.ts. Status moves are
 * recorded under the new status name. Unknown names fall back to humanize().
 */
export const EVENT_LABEL: Record<string, string> = {
  reported: "Breach registered",
  updated: "Facts updated",
  investigating: "Investigation started",
  contained: "Marked contained",
  closed: "Closed",
  dismissed: "Dismissed",
  board_initial_sent: "Initial intimation sent to the Board",
  board_report_sent: "Detailed report sent to the Board",
  board_extension_recorded: "Board extension recorded",
  principals_added: "Affected principals added",
  principal_notice_approved: "Principal notice approved",
  principal_notices_sent: "Principal notices sent",
  evidence_added: "Evidence added",
};
