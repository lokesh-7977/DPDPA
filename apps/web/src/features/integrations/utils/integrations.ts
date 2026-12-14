/** Code assets, cloud integrations, GitHub App: client-side checks mirroring apps/api (the API re-checks). */

export const REPO_PROVIDERS = ["github", "gitlab", "bitbucket", "azure_devops", "other"] as const;
export const REPO_FULL_NAME = /^[\w.-]+(?:\/[\w.-]+)+$/;
export const SEVERITY_TONES = { low: "default", medium: "warning", high: "danger", critical: "danger" } as const;
export const SYNC_TONES = { succeeded: "success", failed: "danger" } as const;

/** The API keeps service-account keys up to 10,000 characters. */
export const MAX_KEY_CHARS = 10_000;

/** A default branch: plain name, not HEAD or refs/… */
export function branchProblem(b: string): string | null {
  if (!b || b.length > 255 || /[\s\p{Cc}]/u.test(b)) return "Enter a branch name";
  if (b === "HEAD" || b.startsWith("refs/")) return "A branch name, not HEAD or refs/…";
  return null;
}

/** "ap-south-1, us-east-1" → region codes, or an error text. */
export function parseRegions(text: string): { regions: string[]; problem: string | null } {
  const regions = [...new Set(text.split(/[\s,]+/).map((r) => r.trim().toLowerCase()).filter(Boolean))];
  if (regions.length === 0) return { regions, problem: "Add at least one region, e.g. ap-south-1" };
  if (regions.length > 40) return { regions, problem: "At most 40 regions" };
  const bad = regions.find((r) => !/^[a-z]{2}(-[a-z]+)+-\d{1,2}$/.test(r));
  return { regions, problem: bad ? `Not an AWS region code: ${bad}` : null };
}

export const ROLE_ARN = /^arn:aws:iam::\d{12}:role\/[\w+=,.@/-]{1,512}$/;

/** Workspace service-account key file: JSON, small, the right kind. Error text or null. */
export function keyFileProblem(file: { size: number; type: string; name: string }, text: string | null): string | null {
  if (file.size === 0) return "The file is empty.";
  if (file.size > MAX_KEY_CHARS) return "A service-account key is a small JSON file (under 10 KB).";
  if (!/\.json$/i.test(file.name) && file.type !== "application/json") return "Choose the key's .json file.";
  if (text === null) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || (parsed as { type?: unknown }).type !== "service_account") {
      return "This is not a Google service-account key.";
    }
  } catch {
    return "The file is not valid JSON.";
  }
  return null;
}

/** Where the API's /github/setup may send the browser back: only this app's own origin. */
export function safeAppRedirect(location: string | null, appOrigin: string): string {
  if (!location) return "/integrations";
  try {
    const u = new URL(location, appOrigin);
    return u.origin === new URL(appOrigin).origin ? `${u.pathname}${u.search}` : "/integrations";
  } catch {
    return "/integrations";
  }
}
