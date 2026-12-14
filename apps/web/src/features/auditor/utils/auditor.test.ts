import { describe, expect, it } from "vitest";
import { tokenFromHash } from "../../../lib/api-links.ts";
import { portalView, roomExpiryProblem, roomScopesOf } from "./auditor.ts";

describe("tokenFromHash", () => {
  it("reads the emailed link's fragment", () => {
    expect(tokenFromHash("#token=abc")).toBe("abc");
    expect(tokenFromHash("#junk")).toBeNull();
    expect(tokenFromHash("")).toBeNull();
  });
});

describe("roomExpiryProblem", () => {
  const now = "2026-01-01T00:00:00Z";
  it("future and at most 90 days", () => {
    expect(roomExpiryProblem("2026-03-01T00:00:00Z", now)).toBeNull();
    expect(roomExpiryProblem("2025-12-31T00:00:00Z", now)).toMatch(/future/);
    expect(roomExpiryProblem("2026-04-02T00:00:00Z", now)).toMatch(/90/);
  });
});

describe("roomScopesOf", () => {
  it("keeps the fixed order and drops unknown scopes", () => {
    expect(roomScopesOf(["risks", "nope", "controls"])).toEqual(["controls", "risks"]);
  });
});

describe("portalView", () => {
  it("falls back to the first shared area", () => {
    expect(portalView({ view: "risks" }, ["controls"])).toEqual({ view: "controls" });
    expect(portalView({}, [])).toBeNull();
  });
  it("opens a detail only with its ids", () => {
    expect(portalView({ view: "risks", riskId: "r1" }, ["risks"])).toEqual({ view: "risk", riskId: "r1" });
    expect(portalView({ view: "controls", framework: "DPDPA_2023" }, ["controls"])).toEqual({ view: "controls" });
  });
});
