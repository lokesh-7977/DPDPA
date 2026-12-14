/** Trust center + questionnaires: client checks mirroring apps/api domain/questionnaires.ts (the API re-checks). */

export const ANSWER_TOPICS = [
  "governance",
  "consent",
  "rights",
  "security",
  "breach",
  "vendors",
  "retention",
  "transfers",
  "children",
  "ai",
  "training",
  "other",
] as const;
export type AnswerTopic = (typeof ANSWER_TOPICS)[number];
export const MAX_CSV_CHARS = 1_000_000;
export const MAX_QUESTIONS = 500;
export const ITEM_STATUS_TONES = { suggested: "accent", needs_answer: "warning", answered: "success" } as const;
export const Q_STATUS_TONES = { open: "warning", completed: "success" } as const;

/** CSV text the API would refuse before it is sent (size only; the API parses). */
export function csvProblem(text: string): string | null {
  if (!text.trim()) return "The file is empty.";
  if (text.length > MAX_CSV_CHARS) return "The CSV is larger than 1,000,000 characters.";
  return null;
}

/** One question per line, blanks dropped (≤ 500, each ≤ 2000 chars). */
export function questionsFromText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((q) => q.trim())
    .filter(Boolean)
    .map((q) => q.slice(0, 2000))
    .slice(0, MAX_QUESTIONS);
}

/** Safe download name: "Vendor DDQ (Acme)" → "vendor-ddq-acme.json". */
export function exportFileName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${base || "questionnaire"}.json`;
}

/** "a, b\nc" → keywords (≤ 20, each ≤ 60 chars). */
export function parseKeywords(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const k = raw.trim().slice(0, 60);
    if (k && !out.includes(k)) out.push(k);
  }
  return out.slice(0, 20);
}
