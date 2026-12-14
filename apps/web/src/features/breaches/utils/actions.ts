import type { BreachStatus } from "../../../types/api.ts";

export type BreachAction = "investigate" | "contain" | "close" | "dismiss" | "reopen";

/** From which statuses each move is allowed (apps/api domain/breach.ts nextBreachStatus). */
const FROM: Record<BreachAction, readonly BreachStatus[]> = {
  investigate: ["reported"],
  contain: ["reported", "investigating"],
  close: ["investigating", "contained"],
  dismiss: ["reported", "investigating"],
  reopen: ["closed", "dismissed"],
};

/** Close / dismiss / reopen are DPO / admin decisions (data.approve). */
const NEEDS_APPROVE: ReadonlySet<BreachAction> = new Set(["close", "dismiss", "reopen"]);
const ORDER: readonly BreachAction[] = ["investigate", "contain", "close", "dismiss", "reopen"];

/** Status moves the UI offers for this breach and member. The API re-checks. */
export function breachActions(
  breach: { status: BreachStatus; boardReportSent: boolean },
  perms: { canWrite: boolean; canApprove: boolean },
): BreachAction[] {
  return ORDER.filter((a) => {
    if (!FROM[a].includes(breach.status)) return false;
    if (a === "close" && !breach.boardReportSent) return false;
    return NEEDS_APPROVE.has(a) ? perms.canApprove : perms.canWrite;
  });
}

/** Dismiss and reopen need a reason. */
export const needsReason = (a: BreachAction): boolean => a === "dismiss" || a === "reopen";

export const ACTION_LABEL: Record<BreachAction, string> = {
  investigate: "Start investigating",
  contain: "Mark contained",
  close: "Close",
  dismiss: "Dismiss (not a personal data breach)",
  reopen: "Reopen",
};
