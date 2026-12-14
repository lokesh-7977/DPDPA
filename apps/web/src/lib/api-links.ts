/**
 * The API emails links shaped `${APP_URL}/orgs/{orgId}/<area>[/<id>]` (apps/api services/*).
 * This maps `<area>[/<id>]` to this app's routes. Areas whose screens don't exist yet land on the
 * dashboard; extend the table as modules are added.
 */
const AREAS: Record<string, { list: string; detail?: string }> = {
  breaches: { list: "/breaches", detail: "/breaches/" },
  "rights-requests": { list: "/rights", detail: "/rights/" },
  controls: { list: "/controls" },
  "remediation-tasks": { list: "/remediation", detail: "/remediation/" },
  dpias: { list: "/dpia", detail: "/dpia/" },
  vendors: { list: "/vendors", detail: "/vendors/" },
  integrations: { list: "/integrations", detail: "/integrations/" },
};

const SAFE_ID = /^[A-Za-z0-9 _-]{1,100}$/;

export function mapApiLink(rest: string): string {
  const parts = rest.split("/").filter(Boolean);
  const [area, id, ...more] = parts;
  if (!area || more.length > 0) return "/dashboard";
  const target = AREAS[area];
  if (!target) return "/dashboard";
  if (id === undefined) return target.list;
  if (!target.detail || !SAFE_ID.test(id)) return "/dashboard";
  return `${target.detail}${encodeURIComponent(id)}`;
}

/** `#token=…` → token (auditor and invitation links keep the token out of server logs). */
export function tokenFromHash(hash: string): string | null {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const token = params.get("token");
  return token ? token : null;
}
