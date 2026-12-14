import { describe, expect, it } from "vitest";
import { ApiKeyCreateSchema, OrgSettingsSchema } from "./index.ts";

describe("ApiKeyCreateSchema (apps/api CreateApiKeySchema)", () => {
  it("accepts a CI key", () =>
    expect(ApiKeyCreateSchema.safeParse({ name: "GitHub CI", scopes: ["scans:upload"] }).success).toBe(true));
  it("mcp:read must stand alone (AI assistant keys stay read-only)", () =>
    expect(ApiKeyCreateSchema.safeParse({ name: "AI", scopes: ["mcp:read", "consents:write"] }).success).toBe(false));
  it("unknown scope refused", () =>
    expect(ApiKeyCreateSchema.safeParse({ name: "x", scopes: ["admin"] }).success).toBe(false));
  it("at least one scope", () => expect(ApiKeyCreateSchema.safeParse({ name: "x", scopes: [] }).success).toBe(false));
  it("expiry 1-730 days", () => {
    expect(ApiKeyCreateSchema.safeParse({ name: "x", scopes: ["consents:read"], expiresInDays: 731 }).success).toBe(false);
    expect(ApiKeyCreateSchema.safeParse({ name: "x", scopes: ["consents:read"], expiresInDays: 90 }).success).toBe(true);
  });
});

describe("OrgSettingsSchema", () => {
  it("rights response 1-90 days (r.14(3))", () => {
    expect(OrgSettingsSchema.safeParse({ rightsResponseDays: 91 }).success).toBe(false);
    expect(OrgSettingsSchema.safeParse({ rightsResponseDays: 30 }).success).toBe(true);
  });
});
