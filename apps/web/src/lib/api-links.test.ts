import { describe, expect, it } from "vitest";
import { mapApiLink, tokenFromHash } from "./api-links.ts";

// Links the API puts in emails (apps/api services/*: `${APP_URL}/orgs/{orgId}/…`).
describe("mapApiLink", () => {
  it("breach detail", () => expect(mapApiLink("breaches/b-1")).toBe("/breaches/b-1"));
  it("rights request detail", () => expect(mapApiLink("rights-requests/r-1")).toBe("/rights/r-1"));
  it("rights queue", () => expect(mapApiLink("rights-requests")).toBe("/rights"));
  it("controls list", () => expect(mapApiLink("controls")).toBe("/controls"));
  it("remediation task", () => expect(mapApiLink("remediation-tasks/t-1")).toBe("/remediation/t-1"));
  it("DPIA list", () => expect(mapApiLink("dpias")).toBe("/dpia"));
  it("vendor reviews", () => expect(mapApiLink("vendors")).toBe("/vendors"));
  it("integrations (GitHub connected)", () => expect(mapApiLink("integrations")).toBe("/integrations"));
  it("org home", () => expect(mapApiLink("")).toBe("/dashboard"));
  it("unknown area falls back to the dashboard", () => expect(mapApiLink("nope/x")).toBe("/dashboard"));
  it("refuses path tricks", () => expect(mapApiLink("breaches/../../evil")).toBe("/dashboard"));
  it("ids with odd characters are encoded", () =>
    expect(mapApiLink("breaches/a b")).toBe("/breaches/a%20b"));
});

describe("tokenFromHash", () => {
  it("reads #token=", () => expect(tokenFromHash("#token=abc%2Bd")).toBe("abc+d"));
  it("no token", () => expect(tokenFromHash("#x=1")).toBeNull());
  it("empty", () => expect(tokenFromHash("")).toBeNull());
});
