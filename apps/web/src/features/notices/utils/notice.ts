/** English + the 22 Eighth Schedule languages (s.5(3); apps/api domain/notices.ts). */
export const NOTICE_LANGUAGES = [
  "as", "bn", "brx", "doi", "en", "gu", "hi", "kn", "kok", "ks", "mai", "ml",
  "mni", "mr", "ne", "or", "pa", "sa", "sat", "sd", "ta", "te", "ur",
] as const;
export type NoticeLanguage = (typeof NOTICE_LANGUAGES)[number];

export const noticeVersionEditable = (status: "draft" | "published" | "retired"): boolean => status === "draft";

export type NoticeContent = {
  title: string;
  introduction: string;
  purposes: Record<string, { description: string; personalData: string }>;
  withdrawal: string;
  rights: string;
  complaint: string;
};

/** Field name of a purpose block in the translation form. */
export const purposeField = (code: string, part: "description" | "personalData") => `purpose:${code}:${part}`;

/** Translation form fields → the API's per-language content (s.5(1): each purpose itemised). */
export function contentFromFields(fields: Record<string, string>, purposeCodes: readonly string[]): NoticeContent {
  const get = (k: string) => (fields[k] ?? "").trim();
  return {
    title: get("title"),
    introduction: get("introduction"),
    purposes: Object.fromEntries(
      purposeCodes.map((code) => [
        code,
        { description: get(purposeField(code, "description")), personalData: get(purposeField(code, "personalData")) },
      ]),
    ),
    withdrawal: get("withdrawal"),
    rights: get("rights"),
    complaint: get("complaint"),
  };
}
