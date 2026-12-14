/** Isomorphic app settings (safe for the browser bundle: no secrets). */
export const appConfig = {
  name: "DPDPA Consent Platform",
  shortName: "DPDPA",
  /** Session query freshness: re-checked on focus after this. */
  sessionStaleMs: 60_000,
  /** Default freshness for org data. */
  defaultStaleMs: 30_000,
} as const;
