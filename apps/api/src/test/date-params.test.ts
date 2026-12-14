import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acceptDateParams, DATE_TYPE_OIDS } from "../db/date-params.ts";

// Real Postgres only: drizzle's postgres-js driver makes date serializers pass-through, so a Date
// in a raw sql`` template crashed the driver (PGlite in the other tests accepts it).
describe("acceptDateParams", () => {
  it("serialises Dates for every date / time type", () => {
    const passThrough = (x: unknown) => x;
    const serializers: Record<number, (x: unknown) => unknown> = Object.fromEntries(DATE_TYPE_OIDS.map((o) => [o, passThrough]));
    acceptDateParams(serializers);
    const d = new Date("2026-01-02T03:04:05.000Z");
    for (const oid of DATE_TYPE_OIDS) assert.equal(serializers[oid]!(d), "2026-01-02T03:04:05.000Z");
  });
  it("leaves strings to the previous serializer", () => {
    const serializers: Record<number, (x: unknown) => unknown> = { 1184: (x) => `s:${String(x)}` };
    acceptDateParams(serializers);
    assert.equal(serializers[1184]!("2026-01-01"), "s:2026-01-01");
    assert.equal(serializers[1082]!("2026-01-01"), "2026-01-01");
  });
});
