import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_DEPTH, MAX_PAGES, SCAN_TYPES, VERIFICATION_METHODS } from "../../../features/websites/utils/websites.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });
const DomainRef = Org.extend({ domainId: UuidSchema });
const ScanRef = Org.extend({ scanId: UuidSchema });
const Ok = { ok: true as const };
const PathList = z.array(z.string().min(1).max(300)).max(50);
const FieldName = z.string().regex(/^[A-Za-z0-9_\-.[\]:]{1,100}$/).nullable();

/** Finding evidence is names only (never values); flattened to text for display. */
const evidenceText = (e: Record<string, unknown>): string[] =>
  Object.entries(e).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}`);

/** Domains + recent scans (one round trip). */
export const listWebsites = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const o = context.api.orgs[":orgId"];
    const param = { orgId: data.orgId };
    const [domains, scans] = await Promise.all([o.domains.$get({ param }).then(unwrap), o["web-scans"].$get({ param, query: { limit: "50" } }).then(unwrap)]);
    return { domains, scans };
  });

/** Domain, checks, authorizations, test accounts (no secrets), terms to sign, its scans. */
export const getWebsite = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(DomainRef)
  .handler(async ({ data, context }) => {
    const o = context.api.orgs[":orgId"];
    const param = { orgId: data.orgId };
    const d = o.domains[":domainId"];
    const dparam = { orgId: data.orgId, domainId: data.domainId };
    const [detail, accounts, terms, scans] = await Promise.all([
      orNotFound(d.$get({ param: dparam }).then(unwrap)),
      d["test-accounts"].$get({ param: dparam }).then(unwrap),
      o.domains["scan-terms"].$get({ param }).then(unwrap),
      o["web-scans"].$get({ param, query: { limit: "100" } }).then(unwrap),
    ]);
    return { ...detail, accounts, terms, scans: scans.filter((s) => s.domainId === data.domainId), now: new Date().toISOString() };
  });

export const addDomain = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ hostname: z.string().trim().toLowerCase().min(3).max(253) }))
  .handler(async ({ data, context }) => {
    const d = await unwrap(await context.api.orgs[":orgId"].domains.$post({ param: { orgId: data.orgId }, json: { hostname: data.hostname } }));
    return { id: d.id };
  });

export const verifyDomain = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(DomainRef.extend({ method: z.enum(VERIFICATION_METHODS) }))
  .handler(async ({ data, context }) => {
    const r = await unwrap(
      await context.api.orgs[":orgId"].domains[":domainId"].verify.$post({
        param: { orgId: data.orgId, domainId: data.domainId },
        json: { method: data.method },
      }),
    );
    return r.result;
  });

export const signAuthorization = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    DomainRef.extend({
      scanTypes: z.array(z.enum(SCAN_TYPES)).min(1),
      includePaths: PathList.min(1),
      excludePaths: PathList,
      windowStart: z.iso.datetime({ offset: true }),
      windowEnd: z.iso.datetime({ offset: true }),
      maxRps: z.number().int().min(1).max(10),
      signerName: z.string().trim().min(1).max(200),
      signerTitle: z.string().trim().min(1).max(200),
      acceptTerms: z.literal(true),
      termsSha256: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, domainId, ...json } = data;
    await unwrap(await context.api.orgs[":orgId"].domains[":domainId"].authorizations.$post({ param: { orgId, domainId }, json }));
    return Ok;
  });

export const revokeAuthorization = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ authorizationId: UuidSchema, reason: z.string().trim().min(1).max(1000) }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["scan-authorizations"][":authorizationId"].revoke.$post({
        param: { orgId: data.orgId, authorizationId: data.authorizationId },
        json: { reason: data.reason },
      }),
    );
    return Ok;
  });

/** Password goes straight to the API (sealed there) and is never returned or kept here. */
export const addTestAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    DomainRef.extend({
      label: z.string().trim().min(1).max(100),
      loginPath: z.string().trim().min(1).max(300),
      loggedInMarker: z.string().trim().min(1).max(200),
      username: z.string().min(1).max(320),
      password: z.string().min(1).max(500),
      usernameField: FieldName,
      passwordField: FieldName,
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, domainId, ...json } = data;
    await unwrap(await context.api.orgs[":orgId"].domains[":domainId"]["test-accounts"].$post({ param: { orgId, domainId }, json }));
    return Ok;
  });

export const revokeTestAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ credentialId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["test-accounts"][":credentialId"].revoke.$post({ param: { orgId: data.orgId, credentialId: data.credentialId } }),
    );
    return Ok;
  });

export const startWebScan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      authorizationId: UuidSchema,
      kind: z.enum(["privacy", "security"]),
      credentialId: UuidSchema.nullable(),
      activeProbes: z.boolean(),
      maxPages: z.number().int().min(1).max(MAX_PAGES),
      maxDepth: z.number().int().min(0).max(MAX_DEPTH),
    }),
  )
  .handler(async ({ data, context }) => {
    const s = await unwrap(
      await context.api.orgs[":orgId"]["web-scans"].$post({
        param: { orgId: data.orgId },
        json: {
          authorizationId: data.authorizationId,
          maxPages: data.maxPages,
          maxDepth: data.maxDepth,
          ...(data.kind === "security" ? { security: { activeProbes: data.activeProbes } } : {}),
          ...(data.kind === "privacy" && data.credentialId ? { credentialId: data.credentialId } : {}),
        },
      }),
    );
    return { id: s.id };
  });

export const getWebScan = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(ScanRef)
  .handler(async ({ data, context }) => {
    const s = context.api.orgs[":orgId"]["web-scans"][":scanId"];
    const param = { orgId: data.orgId, scanId: data.scanId };
    const [detail, pages] = await Promise.all([orNotFound(s.$get({ param }).then(unwrap)), s.pages.$get({ param, query: { limit: "200" } }).then(unwrap)]);
    return {
      scan: detail.scan,
      pageCounts: detail.pages,
      findings: detail.findings.map(({ evidence, ...f }) => ({ ...f, evidence: evidenceText(evidence) })),
      pages,
    };
  });

export const cancelWebScan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ScanRef)
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.orgs[":orgId"]["web-scans"][":scanId"].cancel.$post({ param: { orgId: data.orgId, scanId: data.scanId } }));
    return Ok;
  });
