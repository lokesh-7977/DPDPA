import { describe, expect, it } from "vitest";
import { RightsSubmissionSchema } from "./index.ts";

describe("RightsSubmissionSchema (public form)", () => {
  it("email required", () =>
    expect(RightsSubmissionSchema.safeParse({ type: "access" }).success).toBe(false));
  it("details capped at 5000", () =>
    expect(
      RightsSubmissionSchema.safeParse({ type: "access", requesterEmail: "a@b.in", details: "x".repeat(5001) })
        .success,
    ).toBe(false));
  it("type must be a DPDPA right", () =>
    expect(RightsSubmissionSchema.safeParse({ type: "refund", requesterEmail: "a@b.in" }).success).toBe(false));
  it("minimal valid", () =>
    expect(RightsSubmissionSchema.safeParse({ type: "grievance", requesterEmail: "a@b.in" }).success).toBe(true));
});
