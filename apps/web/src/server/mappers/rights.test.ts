import { describe, expect, it } from "vitest";
import { toRightsRow, type ApiRightsRequest } from "./rights.ts";

const request: ApiRightsRequest = {
  id: "r1",
  reference: "DR-1",
  type: "erasure",
  channel: "portal",
  status: "open",
  requesterName: "Asha Rao",
  requesterEmail: "asha@example.in",
  identifier: "CUST-42",
  details: "Delete everything",
  principalId: null,
  verificationMethod: "email_link",
  verifiedAt: "2026-01-01T00:00:00.000Z",
  dueAt: "2026-01-31T00:00:00.000Z",
  overdue: false,
  assigneeUserId: null,
  responseText: "secret reply",
  responseArtifactId: null,
  closedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("toRightsRow", () => {
  it("drops every requester field and free text (queue rows are PII-free)", () => {
    const row = toRightsRow(request);
    for (const k of ["requesterName", "requesterEmail", "identifier", "details", "responseText"]) {
      expect(row).not.toHaveProperty(k);
    }
  });
  it("keeps the clock", () => {
    expect(toRightsRow(request)).toMatchObject({ dueAt: "2026-01-31T00:00:00.000Z", overdue: false });
  });
});
