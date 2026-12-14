/** Upload cap of the API's large-body routes (10 MB). Checked before sending a byte. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** File types the API accepts for evidence (breach / control evidence, contract copies). */
export const EVIDENCE_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
  "text/csv",
  "application/json",
] as const;

/** Error text for a file the API would refuse, or null when it may be sent. */
export function checkUpload(
  file: Pick<File, "size" | "type">,
  allowed: readonly string[],
): string | null {
  if (file.size === 0) return "The file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return "The file is larger than 10 MB.";
  if (!allowed.includes(file.type)) return "This file type is not accepted.";
  return null;
}
