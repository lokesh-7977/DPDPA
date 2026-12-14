import { describe, expect, it } from "vitest";
import { csvProblem, exportFileName, parseKeywords, questionsFromText } from "./sharing.ts";

describe("csvProblem", () => {
  it("refuses more than 1M characters before sending", () => {
    expect(csvProblem("a".repeat(1_000_001))).toMatch(/1,000,000/);
    expect(csvProblem("question\nDo you encrypt data?")).toBeNull();
    expect(csvProblem("  ")).toMatch(/empty/);
  });
});

describe("questionsFromText", () => {
  it("one per line, blanks dropped", () => {
    expect(questionsFromText("A?\n\n  B? \r\nC?")).toEqual(["A?", "B?", "C?"]);
  });
  it("caps at 500", () => {
    expect(questionsFromText(Array.from({ length: 600 }, (_, i) => `Q${i}`).join("\n"))).toHaveLength(500);
  });
});

describe("exportFileName", () => {
  it("slugs the name", () => {
    expect(exportFileName("Vendor DDQ (Acme) 2026")).toBe("vendor-ddq-acme-2026.json");
    expect(exportFileName("***")).toBe("questionnaire.json");
  });
});

describe("parseKeywords", () => {
  it("dedupes", () => expect(parseKeywords("a, b\na,")).toEqual(["a", "b"]));
});
