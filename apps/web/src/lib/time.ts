const rtf = new Intl.RelativeTimeFormat("en-IN", { numeric: "auto" });

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "in 5 hours", "2 days ago", relative to `nowIso` (the overview's server time). */
export function relativeTo(targetIso: string, nowIso: string): string {
  const diff = new Date(targetIso).getTime() - new Date(nowIso).getTime();
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms || unit === "minute") return rtf.format(Math.round(diff / ms), unit);
  }
  return rtf.format(0, "minute");
}

/** Hours left until `targetIso` (negative when past). */
export const hoursLeft = (targetIso: string, nowIso: string): number =>
  (new Date(targetIso).getTime() - new Date(nowIso).getTime()) / 3_600_000;
