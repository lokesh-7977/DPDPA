import type { OrgRole } from "../types/api.ts";

/**
 * Copy of apps/api/src/domain/permissions.ts. The API is the authority; this only decides which
 * actions the UI offers, so a role never sees a button the API would refuse.
 */
export const PERMISSIONS = [
  "org.read",
  "org.manage",
  "members.read",
  "members.manage",
  "data.read",
  "data.write",
  "data.approve",
  "audit.read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MATRIX: Record<OrgRole, ReadonlySet<Permission>> = {
  org_admin: new Set(PERMISSIONS),
  privacy_officer: new Set([
    "org.read",
    "members.read",
    "data.read",
    "data.write",
    "data.approve",
    "audit.read",
  ]),
  editor: new Set(["org.read", "data.read", "data.write"]),
  auditor: new Set(["org.read", "members.read", "data.read", "audit.read"]),
  viewer: new Set(["org.read", "data.read"]),
};

export const can = (role: OrgRole, permission: Permission): boolean =>
  MATRIX[role].has(permission);
