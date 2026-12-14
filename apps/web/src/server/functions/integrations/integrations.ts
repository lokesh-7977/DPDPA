import { createServerFn } from "@tanstack/react-start";
import { setCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { serverEnv } from "../../../config/env.ts";
import { MAX_KEY_CHARS, REPO_FULL_NAME, REPO_PROVIDERS } from "../../../features/integrations/utils/integrations.ts";
import { PagingSearch } from "../../../lib/paging.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { apiRaw, rawJson } from "../../integrations/dpdpa-api/raw.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";
import { resolveAccessToken } from "../../utils/session.server.ts";

const Org = z.object({ orgId: UuidSchema });
const Ok = { ok: true as const };
const Branch = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .regex(/^[^\p{Cc}\s]+$/u)
  .refine((b) => b !== "HEAD" && !b.startsWith("refs/"), "A branch name, not HEAD or refs/…");

/** Cookie that binds the GitHub install flow to this browser (the API's own name and path). */
export const GITHUB_INSTALL_COOKIE = "dpdpa_gh_install";

/* ─── Code assets ─────────────────────────────────────────────────────────── */

export const listAssets = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => unwrap(await context.api.orgs[":orgId"].assets.$get({ param: { orgId: data.orgId } })));

export const createAsset = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ provider: z.enum(REPO_PROVIDERS), fullName: z.string().trim().regex(REPO_FULL_NAME, "owner/repo"), defaultBranch: Branch }))
  .handler(async ({ data, context }) => {
    const { orgId, ...json } = data;
    const a = await unwrap(await context.api.orgs[":orgId"].assets.$post({ param: { orgId }, json }));
    return { id: a.id };
  });

/** Repository + the personal data its code handles and where it flows. */
export const getAssetDataMap = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ assetId: UuidSchema }))
  .handler(async ({ data, context }) =>
    orNotFound(context.api.orgs[":orgId"].assets[":assetId"]["data-map"].$get({ param: { orgId: data.orgId, assetId: data.assetId } }).then(unwrap)),
  );

export const setAssetBranch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ assetId: UuidSchema, defaultBranch: Branch }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].assets[":assetId"].$patch({
        param: { orgId: data.orgId, assetId: data.assetId },
        json: { defaultBranch: data.defaultBranch },
      }),
    );
    return Ok;
  });

/* ─── Cloud integrations ──────────────────────────────────────────────────── */

const IntegrationRef = Org.extend({ integrationId: UuidSchema });

/** Config is free-form per kind; only the documented, non-secret fields go to the browser. */
const pickConfig = (c: Record<string, unknown>) => ({
  roleArn: typeof c.roleArn === "string" ? c.roleArn : null,
  externalId: typeof c.externalId === "string" ? c.externalId : null,
  regions: Array.isArray(c.regions) ? c.regions.filter((r): r is string => typeof r === "string") : [],
  domain: typeof c.domain === "string" ? c.domain : null,
  adminEmail: typeof c.adminEmail === "string" ? c.adminEmail : null,
});

export const listIntegrations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const rows = await unwrap(await context.api.orgs[":orgId"].integrations.$get({ param: { orgId: data.orgId } }));
    return rows.map((i) => ({ ...i, config: pickConfig(i.config) }));
  });

export const getIntegration = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(IntegrationRef.extend({ paging: PagingSearch }))
  .handler(async ({ data, context }) => {
    const i = context.api.orgs[":orgId"].integrations[":integrationId"];
    const param = { orgId: data.orgId, integrationId: data.integrationId };
    const query = { limit: String(data.paging.limit), offset: String(data.paging.offset) };
    const [integration, resources, findings, syncs] = await Promise.all([
      orNotFound(i.$get({ param }).then(unwrap)),
      i.resources.$get({ param, query }).then(unwrap),
      i.findings.$get({ param, query }).then(unwrap),
      i.syncs.$get({ param, query: { limit: "20", offset: "0" } }).then(unwrap),
    ]);
    return { integration: { ...integration, config: pickConfig(integration.config) }, resources, findings, syncs };
  });

export const connectAws = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      name: z.string().trim().min(1).max(100),
      roleArn: z.string().trim().max(200),
      regions: z.array(z.string().regex(/^[a-z]{2}(-[a-z]+)+-\d{1,2}$/)).min(1).max(40),
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, ...json } = data;
    const i = await unwrap(await context.api.orgs[":orgId"].integrations.aws.$post({ param: { orgId }, json }));
    return { id: i.id };
  });

/** The key is forwarded once and sealed by the API; it is never stored or returned here. */
export const connectWorkspace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      name: z.string().trim().min(1).max(100),
      domain: z.string().trim().toLowerCase().min(3).max(253),
      adminEmail: z.email().max(320),
      serviceAccountKey: z.string().min(2).max(MAX_KEY_CHARS),
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, ...json } = data;
    const i = await unwrap(await context.api.orgs[":orgId"].integrations["google-workspace"].$post({ param: { orgId }, json }));
    return { id: i.id };
  });

export const moveIntegration = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(IntegrationRef.extend({ action: z.enum(["sync", "revoke"]) }))
  .handler(async ({ data, context }) => {
    const i = context.api.orgs[":orgId"].integrations[":integrationId"];
    const param = { orgId: data.orgId, integrationId: data.integrationId };
    await unwrap(data.action === "sync" ? await i.sync.$post({ param }) : await i.revoke.$post({ param }));
    return Ok;
  });

/* ─── GitHub App ──────────────────────────────────────────────────────────── */

export const getGithub = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => unwrap(await context.api.orgs[":orgId"].github.$get({ param: { orgId: data.orgId }, query: { limit: "500", offset: "0" } })));

/**
 * Install link. The API binds the flow to the browser with a nonce cookie on its response; this
 * server re-issues it on the web origin (path /github, HttpOnly) so the GitHub redirect to
 * /github/setup (routes/github/setup.ts) can hand it back to the API.
 */
export const githubInstallLink = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data }) => {
    const accessToken = await resolveAccessToken();
    if (!accessToken) throw new Error("Session expired, sign in again");
    const res = await apiRaw(`/orgs/${UuidSchema.parse(data.orgId)}/github/install-link`, { method: "POST", accessToken });
    const { url } = await rawJson<{ url: string }>(res);
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith(`${GITHUB_INSTALL_COOKIE}=`));
    const nonce = cookie?.slice(GITHUB_INSTALL_COOKIE.length + 1).split(";")[0];
    if (!nonce || !/^[\w-]{1,200}$/.test(nonce)) throw new Error("GitHub install is not available right now");
    if (!/^https:\/\/github\.com\//.test(url)) throw new Error("Unexpected install link");
    setCookie(GITHUB_INSTALL_COOKIE, nonce, {
      httpOnly: true,
      secure: serverEnv().NODE_ENV === "production",
      sameSite: "lax",
      path: "/github",
      maxAge: 15 * 60,
    });
    return { url };
  });

export const setGithubRepo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ repoId: UuidSchema, action: z.enum(["enable", "disable", "scan"]) }))
  .handler(async ({ data, context }) => {
    const r = context.api.orgs[":orgId"].github.repos[":repoId"];
    const param = { orgId: data.orgId, repoId: data.repoId };
    await unwrap(data.action === "scan" ? await r.scan.$post({ param }) : await r.$put({ param, json: { enabled: data.action === "enable" } }));
    return Ok;
  });
