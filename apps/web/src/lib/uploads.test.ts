import { describe, expect, it } from "vitest";
import { checkUpload, MAX_UPLOAD_BYTES } from "./uploads.ts";

const file = (size: number, type: string) => ({ size, type, name: "f" });

describe("checkUpload", () => {
  const allowed = ["application/pdf", "image/png"] as const;
  it("refuses files over 10 MB", () =>
    expect(checkUpload(file(MAX_UPLOAD_BYTES + 1, "application/pdf"), allowed)).toContain("10 MB"));
  it("refuses types not allowed", () =>
    expect(checkUpload(file(1024, "image/gif"), allowed)).toMatch(/type/i));
  it("refuses empty files", () =>
    expect(checkUpload(file(0, "application/pdf"), allowed)).toMatch(/empty/i));
  it("accepts an allowed small file", () =>
    expect(checkUpload(file(1024, "application/pdf"), allowed)).toBeNull());
  it("accepts exactly 10 MB", () =>
    expect(checkUpload(file(MAX_UPLOAD_BYTES, "image/png"), allowed)).toBeNull());
});
