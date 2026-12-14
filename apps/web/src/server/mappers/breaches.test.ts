import { describe, expect, it } from "vitest";
import { toBreachRow, type ApiBreach } from "./breaches.ts";

const breach: ApiBreach = {
  id: "b1",
  reference: "BR-1",
  title: "Lost laptop",
  description: "Secret facts",
  nature: "theft",
  extent: "1 laptop",
  occurredAt: null,
  awareAt: "2026-01-01T00:00:00.000Z",
  location: "Pune",
  likelyImpact: "x",
  dataCategories: ["contact"],
  principalsAffectedEstimate: 10,
  involvesChildren: false,
  causeAndCircumstances: "y",
  personFindings: null,
  mitigation: "z",
  remedialMeasures: null,
  consequencesForPrincipals: null,
  safetyStepsForPrincipals: null,
  severity: "high",
  status: "investigating",
  ownerUserId: null,
  boardInitialSentAt: null,
  boardExtendedUntil: null,
  boardReportDueAt: "2026-01-04T00:00:00.000Z",
  boardReportSentAt: null,
  boardReportOverdue: false,
  statusReason: null,
  closedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("toBreachRow", () => {
  it("keeps no free-text facts (list payloads stay lean, facts only on the detail page)", () => {
    const row = toBreachRow(breach);
    for (const k of ["description", "nature", "extent", "location", "mitigation", "causeAndCircumstances"]) {
      expect(row).not.toHaveProperty(k);
    }
  });
  it("Board report due date: recorded extension wins", () => {
    expect(toBreachRow(breach).boardReportDueAt).toBe("2026-01-04T00:00:00.000Z");
    expect(
      toBreachRow({ ...breach, boardExtendedUntil: "2026-01-10T00:00:00.000Z" }).boardReportDueAt,
    ).toBe("2026-01-10T00:00:00.000Z");
  });
  it("report sent flag", () => {
    expect(toBreachRow(breach).boardReportSent).toBe(false);
    expect(toBreachRow({ ...breach, boardReportSentAt: "2026-01-02T00:00:00.000Z" }).boardReportSent).toBe(true);
  });
});
