import { describe, expect, it } from "vitest";
import { aiActions, canDecideAssessment, foreignCountryProblem, splitCategories, unansweredQuestions } from "./records.ts";

describe("canDecideAssessment", () => {
  it("contributors can't approve their own assessment", () => {
    expect(canDecideAssessment(["u1", null], "u1", true)).toBe(false);
    expect(canDecideAssessment(["u1"], "u2", true)).toBe(true);
  });
  it("needs approve permission and a user", () => {
    expect(canDecideAssessment([], "u2", false)).toBe(false);
    expect(canDecideAssessment([], null, true)).toBe(false);
  });
});

describe("unansweredQuestions", () => {
  const qs = [
    { id: "a", allowNa: false },
    { id: "b", allowNa: true },
    { id: "c", allowNa: false },
  ];
  it("lists missing answers and n/a where not allowed", () => {
    expect(unansweredQuestions(qs, { a: { answer: "na" }, b: { answer: "na" } })).toEqual(["a", "c"]);
    expect(unansweredQuestions(qs, { a: { answer: "yes" }, b: { answer: "no" }, c: { answer: "partial" } })).toEqual([]);
  });
});

describe("aiActions", () => {
  it("retired systems are frozen", () => {
    expect(aiActions("retired", { canWrite: true, canApprove: true })).toEqual([]);
  });
  it("in review: decision for DPO / admin only, no editing", () => {
    expect(aiActions("in_review", { canWrite: true, canApprove: false })).toEqual([]);
    expect(aiActions("in_review", { canWrite: true, canApprove: true })).toEqual(["approve", "reject", "retire"]);
  });
  it("approved can be edited (back to draft)", () => {
    expect(aiActions("approved", { canWrite: true, canApprove: false })).toEqual(["edit"]);
  });
});

describe("transfers", () => {
  it("refuses India and bad codes", () => {
    expect(foreignCountryProblem("IN")).toMatch(/outside India/);
    expect(foreignCountryProblem("usa")).toMatch(/Two-letter/);
    expect(foreignCountryProblem("US")).toBeNull();
  });
  it("splits categories", () => {
    expect(splitCategories("email, phone\nemail,, ")).toEqual(["email", "phone"]);
  });
});
