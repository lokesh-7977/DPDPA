/** Websites: mirrors apps/api domain/scan-authorization.ts + web-audit limits (the API re-checks every rule). */

export const SCAN_TYPES = ["web_crawl_public", "web_crawl_authenticated", "security_passive", "security_active_safe"] as const;
export type ScanType = (typeof SCAN_TYPES)[number];
export const SCAN_TYPE_LABEL: Record<ScanType, string> = {
  web_crawl_public: "Privacy crawl (public pages)",
  web_crawl_authenticated: "Privacy crawl (logged in with a test account)",
  security_passive: "Passive security checks",
  security_active_safe: "Safe active probes",
};
export const VERIFICATION_METHODS = ["dns_txt", "well_known_file"] as const;
export const DOMAIN_STATUS_TONES = { pending: "warning", verified: "success", lapsed: "danger" } as const;
export const SCAN_STATUS_TONES = { queued: "default", running: "accent", completed: "success", stopped: "warning", failed: "danger" } as const;
export const SEVERITY_TONES = { low: "default", medium: "warning", high: "danger" } as const;
export const MAX_WINDOW_DAYS = 90;
export const MAX_PAGES = 500;
export const MAX_DEPTH = 5;

/** Scans in progress are polled every 3 s; finished ones never. */
export const scanPollMs = (status: string): number | false => (status === "queued" || status === "running" ? 3000 : false);

/** "/, /shop\n/account" → path list (each starts with "/", ≤ 300 chars, ≤ 50). */
export function parsePaths(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[\s,]+/)) {
    const p = raw.trim();
    if (p && !out.includes(p)) out.push(p);
  }
  return out.slice(0, 50);
}

export type AuthorizationDraft = {
  scanTypes: readonly string[];
  includePaths: readonly string[];
  excludePaths: readonly string[];
  windowStart: string;
  windowEnd: string;
  maxRps: number;
  signerName: string;
  signerTitle: string;
  acceptTerms: boolean;
};

/** Error text, or null when the API would accept the authorization's shape. */
export function authorizationProblem(a: AuthorizationDraft): string | null {
  if (a.scanTypes.length === 0) return "Choose at least one scan type";
  if (a.includePaths.length === 0) return "Include at least one path, e.g. /";
  for (const p of [...a.includePaths, ...a.excludePaths]) {
    if (!p.startsWith("/") || p.length > 300) return `Paths start with "/": ${p}`;
  }
  const start = Date.parse(a.windowStart);
  const end = Date.parse(a.windowEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "Set the window start and end";
  if (end <= start) return "The window must end after it starts";
  if (end - start > MAX_WINDOW_DAYS * 86_400_000) return `The window is at most ${MAX_WINDOW_DAYS} days`;
  if (!Number.isInteger(a.maxRps) || a.maxRps < 1 || a.maxRps > 10) return "Rate: 1–10 requests per second";
  if (!a.signerName || !a.signerTitle) return "Enter your name and title";
  if (!a.acceptTerms) return "Accept the terms to sign";
  return null;
}

/** `<input type="datetime-local">` value (local time, no zone) → ISO instant with offset. */
export const localToIso = (local: string): string => (local ? new Date(local).toISOString() : "");
