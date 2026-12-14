/** Postgres type OIDs of date / time values (timestamptz, date, time, timestamp, …). */
export const DATE_TYPE_OIDS = [1082, 1083, 1114, 1182, 1184, 1185, 1115, 1231] as const;

/**
 * Drizzle's postgres-js driver makes these serializers pass-through (column mappers already
 * turn Dates into strings). A Date interpolated in a raw `sql\`…${date}\`` template skips the
 * column mapper, and the driver would then crash on it (ERR_INVALID_ARG_TYPE). Serialise Dates
 * here so raw templates behave as they do on PGlite (tests).
 */
export function acceptDateParams(serializers: Record<number, (x: unknown) => unknown>): void {
  for (const oid of DATE_TYPE_OIDS) {
    const inner = serializers[oid];
    serializers[oid] = (x: unknown) => (x instanceof Date ? x.toISOString() : inner ? inner(x) : x);
  }
}
