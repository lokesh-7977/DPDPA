import { describe, expect, it } from "vitest";
import { assessmentPollMs, snapshotSummary } from "./assessments.ts";

describe("assessmentPollMs", () => {
  it("polls every 3 s while the report is generating", () => expect(assessmentPollMs("generating")).toBe(3000));
  it("stops once ready / failed", () => {
    expect(assessmentPollMs("ready")).toBe(false);
    expect(assessmentPollMs("failed")).toBe(false);
  });
});

describe("snapshotSummary (frozen snapshot is untyped JSON from the API)", () => {
  it("reads components and drivers, drops raw signals", () => {
    const out = snapshotSummary({
      score: 72,
      grade: "B",
      components: [{ key: "controls", label: "Controls", weight: 50, value: 0.6, detail: "d" }],
      drivers: [{ key: "controls", label: "Controls", lost: 20, detail: "d" }],
      signals: { secret: 1 },
    });
    expect(out?.components).toHaveLength(1);
    expect(out?.drivers[0]?.lost).toBe(20);
    expect(out).not.toHaveProperty("signals");
  });
  it("junk snapshot → null (page shows score only)", () => {
    expect(snapshotSummary({ components: "x" })).toBeNull();
    expect(snapshotSummary(null)).toBeNull();
  });
});
