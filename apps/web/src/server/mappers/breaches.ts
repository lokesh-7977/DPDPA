import type { ApiBreach } from "../../types/api.ts";

export type { ApiBreach };

/**
 * List row: what the register shows, no free-text facts (description, nature, mitigation, …),
 * which only the detail page loads. The due date is the recorded Board extension when there is
 * one (r.7(2)(b)).
 */
export const toBreachRow = (b: ApiBreach) => ({
  id: b.id,
  reference: b.reference,
  title: b.title,
  severity: b.severity,
  status: b.status,
  awareAt: b.awareAt,
  boardReportDueAt: b.boardExtendedUntil ?? b.boardReportDueAt,
  boardReportSent: b.boardReportSentAt !== null,
  boardReportOverdue: b.boardReportOverdue,
  involvesChildren: b.involvesChildren,
});
export type BreachRow = ReturnType<typeof toBreachRow>;
