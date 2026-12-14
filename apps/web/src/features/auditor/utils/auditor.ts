/** Auditor rooms: mirrors apps/api domain/auditor-room.ts (the API re-checks). */

export const ROOM_SCOPES = ["controls", "policies", "risks", "audit_log", "training", "access_reviews"] as const;
export type RoomScope = (typeof ROOM_SCOPES)[number];
export const ROOM_SCOPE_LABEL: Record<RoomScope, string> = {
  controls: "Controls and evidence",
  policies: "Policies",
  risks: "Risk register",
  audit_log: "Audit trail",
  training: "Training",
  access_reviews: "Access reviews",
};
export const MAX_ROOM_DAYS = 90;

/** Error text, or null: the room closes after now and at most 90 days later. */
export function roomExpiryProblem(expiresAtIso: string, nowIso: string): string | null {
  const t = Date.parse(expiresAtIso);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(t)) return "Pick a closing date";
  if (t <= now) return "The closing date must be in the future";
  if (t - now > MAX_ROOM_DAYS * 86_400_000) return `A room stays open at most ${MAX_ROOM_DAYS} days`;
  return null;
}

/** Scopes present in a room's list, in the fixed order (unknown names dropped). */
export const roomScopesOf = (scopes: readonly string[]): RoomScope[] => ROOM_SCOPES.filter((s) => scopes.includes(s));

export type PortalSearch = {
  view?: RoomScope;
  framework?: "DPDPA_2023" | "AIGIS_BASELINE";
  code?: string;
  policyId?: string;
  versionId?: string;
  riskId?: string;
};

export type PortalView =
  | { view: "controls" }
  | { view: "control"; framework: "DPDPA_2023" | "AIGIS_BASELINE"; code: string }
  | { view: "policies" }
  | { view: "policy"; policyId: string; versionId: string }
  | { view: "risks" }
  | { view: "risk"; riskId: string }
  | { view: "audit_log" }
  | { view: "training" }
  | { view: "access_reviews" };

/** URL search → the view to load: the requested area if the room shares it, else its first area. */
export function portalView(search: PortalSearch, scopes: readonly string[]): PortalView | null {
  const shared = roomScopesOf(scopes);
  const area = search.view && shared.includes(search.view) ? search.view : shared[0];
  if (!area) return null;
  if (area === "controls" && search.framework && search.code) return { view: "control", framework: search.framework, code: search.code };
  if (area === "policies" && search.policyId && search.versionId) return { view: "policy", policyId: search.policyId, versionId: search.versionId };
  if (area === "risks" && search.riskId) return { view: "risk", riskId: search.riskId };
  return { view: area };
}
