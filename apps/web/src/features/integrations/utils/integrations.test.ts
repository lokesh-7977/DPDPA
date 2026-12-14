import { describe, expect, it } from "vitest";
import { branchProblem, keyFileProblem, parseRegions, safeAppRedirect } from "./integrations.ts";

const file = (size: number, name = "key.json", type = "application/json") => ({ size, name, type });

describe("keyFileProblem", () => {
  it("accepts a small service-account JSON", () => {
    expect(keyFileProblem(file(500), JSON.stringify({ type: "service_account" }))).toBeNull();
  });
  it("refuses big, non-JSON or wrong-kind files", () => {
    expect(keyFileProblem(file(10_001), null)).toMatch(/10 KB/);
    expect(keyFileProblem(file(100, "key.pem", "application/x-pem-file"), null)).toMatch(/json/);
    expect(keyFileProblem(file(100), "{not json")).toMatch(/valid JSON/);
    expect(keyFileProblem(file(100), JSON.stringify({ type: "authorized_user" }))).toMatch(/service-account/);
  });
});

describe("parseRegions", () => {
  it("normalises and validates", () => {
    expect(parseRegions("ap-south-1, AP-SOUTH-1 us-east-1")).toEqual({ regions: ["ap-south-1", "us-east-1"], problem: null });
    expect(parseRegions("mumbai").problem).toMatch(/mumbai/);
    expect(parseRegions(" ").problem).toMatch(/at least one/);
  });
});

describe("branchProblem", () => {
  it("refuses HEAD and refs", () => {
    expect(branchProblem("HEAD")).not.toBeNull();
    expect(branchProblem("refs/heads/main")).not.toBeNull();
    expect(branchProblem("main")).toBeNull();
  });
});

describe("safeAppRedirect", () => {
  const origin = "https://app.example.in";
  it("keeps same-origin paths", () => {
    expect(safeAppRedirect("https://app.example.in/orgs/1/integrations?github=connected", origin)).toBe("/orgs/1/integrations?github=connected");
  });
  it("refuses other origins", () => {
    expect(safeAppRedirect("https://evil.example/x", origin)).toBe("/integrations");
    expect(safeAppRedirect(null, origin)).toBe("/integrations");
  });
});
