import { describe, expect, it } from "vitest";
import { auditorCookieName, sessionCookieNames } from "./cookie-names.ts";

describe("cookie names", () => {
  it("auditor session cookie differs from every member cookie", () => {
    for (const prod of [true, false]) {
      expect(Object.values(sessionCookieNames(prod))).not.toContain(auditorCookieName(prod));
    }
  });
  it("__Host- prefix in production only", () => {
    expect(auditorCookieName(true)).toBe("__Host-dpdpa_aud");
    expect(auditorCookieName(false)).toBe("dpdpa_aud");
  });
});
