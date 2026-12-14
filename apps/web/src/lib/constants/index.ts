import type { OrgRole } from "../../types/api.ts";

export const ROLE_LABELS: Record<OrgRole, string> = {
  org_admin: "Organization admin",
  privacy_officer: "Privacy officer (DPO)",
  editor: "Editor",
  auditor: "Auditor",
  viewer: "Viewer",
};

/** Roles that may manage members and invitations (apps/api domain/permissions.ts). */
export const MEMBER_ADMIN_ROLES = ["org_admin"] as const satisfies readonly OrgRole[];
