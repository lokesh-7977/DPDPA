import type { ApiControl } from "../../types/api.ts";

export type { ApiControl };

/** List row: status + check + counts; long texts only on the control's page. */
export const toControlRow = (c: ApiControl) => ({
  id: c.id,
  framework: c.framework,
  code: c.code,
  title: c.title,
  applicable: c.applicable,
  status: c.status,
  check: c.check,
  ownerUserId: c.ownerUserId,
  reviewOverdue: c.reviewOverdue,
  nextReviewAt: c.nextReviewAt,
  evidenceCounts: c.evidenceCounts,
});
export type ControlRow = ReturnType<typeof toControlRow>;
