import { describe, expect, it } from "vitest";
import { courseUrlProblem, decisionOptions, recurrenceProblem } from "./workforce.ts";

describe("decisionOptions", () => {
  it("own membership can only be kept", () => {
    expect(decisionOptions({ kind: "member", subjectId: "me" }, "me")).toEqual(["keep"]);
  });
  it("other members: keep / change role / remove", () => {
    expect(decisionOptions({ kind: "member", subjectId: "u2" }, "me")).toEqual(["keep", "change_role", "remove"]);
  });
  it("API keys: keep / revoke", () => {
    expect(decisionOptions({ kind: "api_key", subjectId: "me" }, "me")).toEqual(["keep", "revoke"]);
  });
});

describe("course checks", () => {
  it("https only", () => {
    expect(courseUrlProblem("http://x.example")).toMatch(/https/);
    expect(courseUrlProblem("https://x.example/course")).toBeNull();
    expect(courseUrlProblem("not a url")).toMatch(/https/);
    expect(courseUrlProblem("")).toBeNull();
  });
  it("recurrence 30–730", () => {
    expect(recurrenceProblem("29")).not.toBeNull();
    expect(recurrenceProblem("365")).toBeNull();
    expect(recurrenceProblem("")).toBeNull();
  });
});
