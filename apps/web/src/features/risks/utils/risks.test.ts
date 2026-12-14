import { describe, expect, it } from "vitest";
import { acceptanceProblem, dpiaActions, heatmapGrid, maxAcceptanceDay, parseControlRefs, riskActions, riskLevel, scoresProblem } from "./risks.ts";

describe("heatmapGrid", () => {
  it("fills a 5×5 grid with likelihood 5 on top", () => {
    const cells = Array.from({ length: 5 }, () => Array<number>(5).fill(0));
    cells[4]![0] = 3; // likelihood 5, impact 1
    cells[0]![4] = 2; // likelihood 1, impact 5
    const grid = heatmapGrid(cells);
    expect(grid).toHaveLength(5);
    expect(grid.every((r) => r.length === 5)).toBe(true);
    expect(grid[0]![0]).toMatchObject({ likelihood: 5, impact: 1, count: 3 });
    expect(grid[4]![4]).toMatchObject({ likelihood: 1, impact: 5, count: 2 });
  });
  it("treats missing rows as zero", () => {
    const grid = heatmapGrid([]);
    expect(grid.flat().every((c) => c.count === 0)).toBe(true);
    expect(grid[0]![4]!.level).toBe("critical");
  });
});

describe("scoresProblem", () => {
  it("refuses residual above inherent", () => {
    expect(scoresProblem({ inherentLikelihood: 2, inherentImpact: 2, residualLikelihood: 3, residualImpact: 2 })).toMatch(/above/);
  });
  it("accepts residual equal to inherent", () => {
    expect(scoresProblem({ inherentLikelihood: 3, inherentImpact: 3, residualLikelihood: 3, residualImpact: 3 })).toBeNull();
  });
  it("ignores the other fields of a whole risk form", () => {
    const form = { title: "T", category: "vendor", inherentLikelihood: 4, inherentImpact: 4, residualLikelihood: 2, residualImpact: 4 };
    expect(scoresProblem(form)).toBeNull();
  });
  it("refuses out-of-range scores", () => {
    expect(scoresProblem({ inherentLikelihood: 6, inherentImpact: 1, residualLikelihood: 1, residualImpact: 1 })).toMatch(/1–5/);
  });
});

describe("acceptanceProblem", () => {
  it("needs a date after today, at most a year away", () => {
    expect(acceptanceProblem("2026-01-01", "2026-01-01")).toMatch(/after today/);
    expect(acceptanceProblem("2026-01-02", "2026-01-01")).toBeNull();
    expect(acceptanceProblem("2027-01-01", "2026-01-01")).toBeNull();
    expect(acceptanceProblem("2027-01-02", "2026-01-01")).toMatch(/365/);
    expect(acceptanceProblem("", "2026-01-01")).toMatch(/Pick/);
  });
  it("maxAcceptanceDay is 365 days on", () => {
    expect(maxAcceptanceDay("2026-01-01T15:00:00Z")).toBe("2027-01-01");
  });
});

describe("riskActions", () => {
  const all = { canWrite: true, canApprove: true, isAdmin: false };
  it("critical acceptance only for the org admin", () => {
    expect(riskActions("open", "critical", all)).not.toContain("accept");
    expect(riskActions("open", "critical", { ...all, isAdmin: true })).toContain("accept");
  });
  it("closed risks can only be reopened by DPO / admin", () => {
    expect(riskActions("closed", "low", all)).toEqual(["reopen"]);
    expect(riskActions("closed", "low", { canWrite: true, canApprove: false, isAdmin: false })).toEqual([]);
  });
  it("viewer gets nothing", () => {
    expect(riskActions("open", "low", { canWrite: false, canApprove: false, isAdmin: false })).toEqual([]);
  });
  it("level matches the API scale", () => {
    expect(riskLevel(4, 5)).toBe("critical");
    expect(riskLevel(2, 5)).toBe("high");
    expect(riskLevel(1, 5)).toBe("medium");
    expect(riskLevel(2, 2)).toBe("low");
  });
});

describe("parseControlRefs", () => {
  it("maps codes to frameworks and drops duplicates", () => {
    expect(parseControlRefs("dpdp-sec-01, AIGIS-GOV-02\nDPDP-SEC-01")).toEqual([
      { framework: "DPDPA_2023", controlCode: "DPDP-SEC-01" },
      { framework: "AIGIS_BASELINE", controlCode: "AIGIS-GOV-02" },
    ]);
    expect(parseControlRefs("  ")).toEqual([]);
  });
});

describe("dpiaActions", () => {
  it("approved DPIAs are frozen", () => {
    expect(dpiaActions("approved", { canWrite: true, canApprove: true })).toEqual([]);
  });
  it("review needs approve permission", () => {
    expect(dpiaActions("in_review", { canWrite: true, canApprove: false })).toEqual([]);
    expect(dpiaActions("in_review", { canWrite: true, canApprove: true })).toEqual(["approve", "reject"]);
  });
});
