import type { LinkProps } from "@tanstack/react-router";
import type { Permission } from "../../lib/permissions.ts";

export type NavItem = {
  to: LinkProps["to"];
  label: string;
  /** Hidden when the member lacks it. */
  needs: Permission;
};
export type NavGroup = { label: string; items: NavItem[] };

/**
 * Sidebar sections, in the order of the DPDPA flows (legal clocks first). A module's entry is
 * added when its routes exist (`to` is type-checked against the route tree).
 */
export const NAV_GROUPS: NavGroup[] = [
  { label: "Overview", items: [{ to: "/dashboard", label: "Dashboard", needs: "org.read" }] },
  {
    label: "Requests & incidents",
    items: [
      { to: "/breaches", label: "Breaches", needs: "data.read" },
      { to: "/rights", label: "Rights requests", needs: "data.read" },
    ],
  },
  {
    label: "Compliance",
    items: [
      { to: "/controls", label: "Controls", needs: "data.read" },
      { to: "/remediation", label: "Remediation", needs: "data.read" },
      { to: "/risks", label: "Risks", needs: "data.read" },
      { to: "/findings", label: "Code findings", needs: "data.read" },
      { to: "/assessments", label: "Assessments", needs: "data.read" },
    ],
  },
  {
    label: "Consent",
    items: [
      { to: "/purposes", label: "Purposes", needs: "data.read" },
      { to: "/consents", label: "Consents", needs: "data.read" },
      { to: "/principals", label: "Data Principals", needs: "data.read" },
      { to: "/retention", label: "Retention", needs: "data.read" },
      { to: "/notices", label: "Notices", needs: "data.read" },
      { to: "/consent-managers", label: "Consent Managers", needs: "data.read" },
    ],
  },
  {
    label: "Records",
    items: [
      { to: "/ropa", label: "Processing (ROPA)", needs: "data.read" },
      { to: "/dpia", label: "DPIA", needs: "data.read" },
      { to: "/ai-systems", label: "AI register", needs: "data.read" },
      { to: "/vendors", label: "Processors", needs: "data.read" },
      { to: "/transfers", label: "Transfers abroad", needs: "data.read" },
    ],
  },
  {
    label: "Discovery",
    items: [
      { to: "/websites", label: "Websites", needs: "data.read" },
      { to: "/assets", label: "Code repositories", needs: "data.read" },
      { to: "/integrations", label: "Integrations", needs: "data.read" },
    ],
  },
  {
    label: "Programme",
    items: [
      { to: "/setup", label: "Setup interview", needs: "data.read" },
      { to: "/policies", label: "Policies", needs: "data.read" },
      { to: "/training", label: "Training", needs: "data.read" },
      { to: "/training/mine", label: "My training", needs: "org.read" },
      { to: "/access-reviews", label: "Access reviews", needs: "members.read" },
    ],
  },
  {
    label: "Sharing",
    items: [
      { to: "/trust-center", label: "Trust center", needs: "data.read" },
      { to: "/questionnaires", label: "Questionnaires", needs: "data.read" },
      { to: "/auditor-rooms", label: "Auditor rooms", needs: "members.read" },
    ],
  },
  {
    label: "Admin",
    items: [
      { to: "/users", label: "Members", needs: "org.read" },
      { to: "/settings/organization", label: "Organization", needs: "org.read" },
      { to: "/api-keys", label: "API keys", needs: "org.manage" },
      { to: "/audit", label: "Audit trail", needs: "audit.read" },
      { to: "/settings", label: "My settings", needs: "org.read" },
    ],
  },
];

/** Groups with only the items `allowed` permits; empty groups dropped. */
export function visibleNav(groups: readonly NavGroup[], allowed: (p: Permission) => boolean): NavGroup[] {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => allowed(i.needs)) }))
    .filter((g) => g.items.length > 0);
}

/** Platform administration: shown to super admins only (the API enforces it on every call). */
export const PLATFORM_GROUP: NavGroup = {
  label: "Platform",
  items: [
    { to: "/platform", label: "Organizations", needs: "org.read" },
    { to: "/platform/jobs", label: "Job queue", needs: "org.read" },
    { to: "/platform/restricted-countries", label: "Restricted countries", needs: "org.read" },
  ],
};

export const platformNav = (isSuperAdmin: boolean): NavGroup[] => (isSuperAdmin ? [PLATFORM_GROUP] : []);
