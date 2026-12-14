import { z } from "zod";

/** Review cadence bounds (apps/api ControlSettingsSchema). */
export const CadenceSchema = z.number().int().min(7).max(730);

/**
 * Accept / reject offered only for pending evidence, to DPO / admin, never to its submitter
 * (apps/api compliance.service decide: data.approve, submittedBy ≠ decider, decided once).
 */
export function evidenceActions(
  e: { status: "pending" | "accepted" | "rejected"; submittedBy: string | null },
  meId: string | null,
  canApprove: boolean,
): ("accept" | "reject")[] {
  if (e.status !== "pending" || !canApprove) return [];
  if (meId !== null && e.submittedBy === meId) return [];
  return ["accept", "reject"];
}

/** Periodic review: the control's owner, or a privacy officer / org admin. */
export const canReview = (
  c: { ownerUserId: string | null },
  meId: string | null,
  canApprove: boolean,
): boolean => canApprove || (meId !== null && c.ownerUserId === meId);
