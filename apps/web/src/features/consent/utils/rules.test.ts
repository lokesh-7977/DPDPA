import { describe, expect, it } from "vitest";
import { looksLikeAadhaar, toRetentionRow } from "./rules.ts";

describe("looksLikeAadhaar (apps/api domain/guardians.ts AADHAAR_LIKE)", () => {
  it.each(["123456789012", "1234 5678 9012", " 1234 5678 9012 "])("refuses %s", (v) =>
    expect(looksLikeAadhaar(v)).toBe(true));
  it.each(["DIGILOCKER-TOKEN-1", "12345678901", "1234-5678-9012", "COURT/2026/77"])("allows %s", (v) =>
    expect(looksLikeAadhaar(v)).toBe(false));
});

describe("toRetentionRow", () => {
  it("drops contact details from the preview", () => {
    const row = toRetentionRow({
      principal: {
        id: "p1",
        externalRef: "user_1",
        email: "a@b.in",
        phone: "+91 90000 00000",
        isChild: false,
        guardianId: null,
        guardianKind: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        erasedAt: null,
        lastActiveAt: "2026-01-01T00:00:00.000Z",
        erasureScheduledFor: null,
        erasureReason: null,
        holdUntil: null,
      },
      reason: "purpose_served",
      dueAt: "2026-02-01T00:00:00.000Z",
      scheduled: false,
    });
    expect(row).not.toHaveProperty("email");
    expect(row).not.toHaveProperty("phone");
    expect(row).toMatchObject({ principalId: "p1", externalRef: "user_1", reason: "purpose_served" });
  });
});
