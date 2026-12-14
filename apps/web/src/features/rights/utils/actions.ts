import type { RightsStatus, RightsType } from "../../../types/api.ts";

export type RightsAction =
  | "start"
  | "complete"
  | "reject"
  | "accessPack"
  | "erase"
  | "correct"
  | "nominate";

const ACTIVE: readonly RightsStatus[] = ["open", "in_progress"];

/**
 * Actions the UI offers on a rights request (apps/api domain/rights.ts nextStatus +
 * services/rights.service.ts permission checks). The API re-checks every one.
 */
export function rightsActions(
  r: { status: RightsStatus; type: RightsType; principalLinked: boolean },
  perms: { canWrite: boolean; canApprove: boolean },
): RightsAction[] {
  if (!ACTIVE.includes(r.status)) return [];
  const out: RightsAction[] = [];
  if (r.status === "open" && perms.canWrite) out.push("start");
  if (perms.canApprove) out.push("complete", "reject");
  if (r.principalLinked) {
    if (r.type === "access" && perms.canWrite) out.push("accessPack");
    if (r.type === "erasure" && perms.canApprove) out.push("erase");
    if (r.type === "correction" && perms.canWrite) out.push("correct");
    if (r.type === "nomination" && perms.canWrite) out.push("nominate");
  }
  return out;
}
