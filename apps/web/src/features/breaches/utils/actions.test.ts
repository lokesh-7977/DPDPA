import { describe, expect, it } from "vitest";
import { breachActions } from "./actions.ts";

const all = { canWrite: true, canApprove: true };

describe("breachActions (mirrors apps/api domain/breach.ts nextBreachStatus)", () => {
  it("reported: investigate, contain, dismiss", () =>
    expect(breachActions({ status: "reported", boardReportSent: false }, all)).toEqual([
      "investigate",
      "contain",
      "dismiss",
    ]));
  it("close hidden until the detailed Board report is recorded", () => {
    expect(breachActions({ status: "contained", boardReportSent: false }, all)).not.toContain("close");
    expect(breachActions({ status: "contained", boardReportSent: true }, all)).toContain("close");
  });
  it("closed / dismissed: only reopen", () => {
    expect(breachActions({ status: "closed", boardReportSent: true }, all)).toEqual(["reopen"]);
    expect(breachActions({ status: "dismissed", boardReportSent: false }, all)).toEqual(["reopen"]);
  });
  it("editor (no approve) cannot close, dismiss or reopen", () => {
    const editor = { canWrite: true, canApprove: false };
    expect(breachActions({ status: "investigating", boardReportSent: true }, editor)).toEqual(["contain"]);
    expect(breachActions({ status: "closed", boardReportSent: true }, editor)).toEqual([]);
  });
  it("read-only roles get nothing", () =>
    expect(
      breachActions({ status: "reported", boardReportSent: false }, { canWrite: false, canApprove: false }),
    ).toEqual([]));
});
