import { describe, expect, it } from "vitest";
import { hoursLeft, relativeTo } from "./time.ts";

const now = "2026-01-01T00:00:00Z";

describe("hoursLeft", () => {
  it("future", () => expect(hoursLeft("2026-01-01T03:00:00Z", now)).toBe(3));
  it("past is negative", () => expect(hoursLeft("2025-12-31T22:00:00Z", now)).toBe(-2));
});

describe("relativeTo", () => {
  it("hours ahead", () => expect(relativeTo("2026-01-01T05:00:00Z", now)).toBe("in 5 hours"));
  it("days ago", () => expect(relativeTo("2025-12-30T00:00:00Z", now)).toBe("2 days ago"));
  it("minutes ahead", () => expect(relativeTo("2026-01-01T00:10:00Z", now)).toBe("in 10 minutes"));
});
