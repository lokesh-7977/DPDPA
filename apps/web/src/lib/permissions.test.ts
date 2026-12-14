import { describe, expect, it } from "vitest";
import { can } from "./permissions.ts";
import { ORG_ROLES } from "./validation/index.ts";

// Mirrors apps/api/src/domain/permissions.ts; a drift here shows actions the API refuses.
describe("can", () => {
  it("viewer cannot write data", () => expect(can("viewer", "data.write")).toBe(false));
  it("privacy officer approves", () => expect(can("privacy_officer", "data.approve")).toBe(true));
  it("auditor reads the audit trail", () => expect(can("auditor", "audit.read")).toBe(true));
  it("auditor cannot write", () => expect(can("auditor", "data.write")).toBe(false));
  it("editor cannot manage members", () => expect(can("editor", "members.manage")).toBe(false));
  it("only org admin manages the org", () => {
    expect(ORG_ROLES.filter((r) => can(r, "org.manage"))).toEqual(["org_admin"]);
  });
  it("every role reads the org", () => {
    for (const r of ORG_ROLES) expect(can(r, "org.read")).toBe(true);
  });
});
