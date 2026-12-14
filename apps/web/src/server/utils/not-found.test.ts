import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { ApiError } from "../integrations/dpdpa-api/errors.ts";
import { orNotFound } from "./not-found.ts";

describe("orNotFound", () => {
  it("API 404 becomes a router notFound (e.g. record of another org after a switch)", async () => {
    const err = await orNotFound(Promise.reject(new ApiError(404, "NOT_FOUND", "Not found"))).catch(
      (e: unknown) => e,
    );
    expect(isNotFound(err)).toBe(true);
  });
  it("other API errors pass through", async () => {
    const original = new ApiError(403, "FORBIDDEN", "Forbidden");
    await expect(orNotFound(Promise.reject(original))).rejects.toBe(original);
  });
  it("success passes through", async () => {
    await expect(orNotFound(Promise.resolve(7))).resolves.toBe(7);
  });
});
