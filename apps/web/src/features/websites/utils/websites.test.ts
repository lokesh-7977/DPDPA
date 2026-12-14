import { describe, expect, it } from "vitest";
import { authorizationProblem, parsePaths, scanPollMs, type AuthorizationDraft } from "./websites.ts";

const ok: AuthorizationDraft = {
  scanTypes: ["web_crawl_public"],
  includePaths: ["/"],
  excludePaths: [],
  windowStart: "2026-01-01T00:00:00Z",
  windowEnd: "2026-01-31T00:00:00Z",
  maxRps: 2,
  signerName: "A",
  signerTitle: "CTO",
  acceptTerms: true,
};

describe("scanPollMs", () => {
  it("polls only while queued or running", () => {
    expect(scanPollMs("queued")).toBe(3000);
    expect(scanPollMs("running")).toBe(3000);
    for (const s of ["completed", "stopped", "failed"]) expect(scanPollMs(s)).toBe(false);
  });
});

describe("authorizationProblem", () => {
  it("accepts a valid draft", () => {
    expect(authorizationProblem(ok)).toBeNull();
  });
  it("caps the window at 90 days", () => {
    expect(authorizationProblem({ ...ok, windowEnd: "2026-04-02T00:00:00Z" })).toMatch(/90/);
  });
  it("needs terms, paths starting with / and a sane rate", () => {
    expect(authorizationProblem({ ...ok, acceptTerms: false })).toMatch(/terms/);
    expect(authorizationProblem({ ...ok, includePaths: ["shop"] })).toMatch(/start with/);
    expect(authorizationProblem({ ...ok, maxRps: 11 })).toMatch(/1–10/);
  });
});

describe("parsePaths", () => {
  it("splits and de-duplicates", () => {
    expect(parsePaths("/, /shop\n/shop  /account")).toEqual(["/", "/shop", "/account"]);
  });
});
