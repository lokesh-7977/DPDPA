import { describe, expect, it } from "vitest";
import { toControlRow, type ApiControl } from "./controls.ts";

const control: ApiControl = {
  id: "c1",
  framework: "DPDPA_2023",
  code: "DPDP-SEC-01",
  title: "Security safeguards",
  objective: "Long objective text",
  evidenceGuidance: "Guidance",
  provisions: [{ framework: "DPDPA_2023", ref: "s.8(5)", title: "t", status: "in_force", effectiveFrom: null }],
  applicable: true,
  status: "not_met",
  check: { result: "fail", reason: "High findings open" },
  ownerUserId: null,
  reviewEveryDays: 90,
  approvalRequired: true,
  lastReviewedAt: null,
  nextReviewAt: null,
  reviewOverdue: false,
  evidenceCounts: { current: 0, expired: 1, pending: 2, rejected: 0 },
};

describe("toControlRow", () => {
  it("list rows drop long texts (objective, guidance, provisions)", () => {
    const row = toControlRow(control);
    expect(row).not.toHaveProperty("objective");
    expect(row).not.toHaveProperty("evidenceGuidance");
    expect(row).not.toHaveProperty("provisions");
  });
  it("keeps status, check and evidence counts", () =>
    expect(toControlRow(control)).toMatchObject({
      status: "not_met",
      check: { result: "fail" },
      evidenceCounts: { pending: 2 },
    }));
});
