import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { NOTICE_LANGUAGES } from "../../../features/notices/utils/notice.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { createApi, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";
import { SlugSchema } from "../rights/public.ts";

const Org = z.object({ orgId: UuidSchema });
const Version = Org.extend({ versionId: UuidSchema });
const Lang = z.enum(NOTICE_LANGUAGES);
const Text = (max: number) => z.string().trim().max(max);
const HttpsUrl = z.url({ protocol: /^https$/, error: "Use an https:// link" }).max(2000);

const ContentSchema = z.object({
  title: Text(200),
  introduction: Text(5000),
  purposes: z.record(z.string().regex(/^[a-z0-9][a-z0-9_.-]{0,63}$/), z.object({ description: Text(3000), personalData: Text(3000) })),
  withdrawal: Text(3000),
  rights: Text(3000),
  complaint: Text(3000),
});

export const listNotices = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const org = context.api.orgs[":orgId"];
    const [notices, languages] = await Promise.all([
      org.notices.$get({ param: { orgId: data.orgId } }).then(unwrap),
      org.notices.languages.$get({ param: { orgId: data.orgId } }).then(unwrap),
    ]);
    return { notices, languages };
  });

export const createNotice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ code: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, "Lowercase letters, digits, _ -"), name: Text(200).min(1) }))
  .handler(async ({ data, context }) => {
    const n = await unwrap(
      await context.api.orgs[":orgId"].notices.$post({ param: { orgId: data.orgId }, json: { code: data.code, name: data.name } }),
    );
    return { id: n.notice.id, versionId: n.version.id };
  });

/** New draft version (copies the latest). One open draft per notice (409 otherwise). */
export const createNoticeVersion = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ noticeId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const v = await unwrap(
      await context.api.orgs[":orgId"].notices[":noticeId"].versions.$post({ param: { orgId: data.orgId, noticeId: data.noticeId } }),
    );
    return { id: v.id };
  });

/** Version with purposes, translations and the r.3 issues that block publishing. */
export const getNoticeVersion = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Version)
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"]["notice-versions"][":versionId"]
        .$get({ param: { orgId: data.orgId, versionId: data.versionId } })
        .then(unwrap),
    ),
  );

export const updateNoticeDraft = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Version.extend({
      patch: z
        .object({
          purposeIds: z.array(UuidSchema).max(50),
          withdrawUrl: HttpsUrl.nullable(),
          rightsUrl: HttpsUrl.nullable(),
          complaintUrl: HttpsUrl.nullable(),
        })
        .partial(),
    }),
  )
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["notice-versions"][":versionId"].$patch({
        param: { orgId: data.orgId, versionId: data.versionId },
        json: data.patch,
      }),
    );
    return { ok: true as const };
  });

export const putTranslation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Version.extend({ language: Lang, content: ContentSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["notice-versions"][":versionId"].translations[":language"].$put({
        param: { orgId: data.orgId, versionId: data.versionId, language: data.language },
        json: data.content,
      }),
    );
    return { ok: true as const };
  });

export const deleteTranslation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Version.extend({ language: Lang }))
  .handler(async ({ data, context }) => {
    const res = await context.api.orgs[":orgId"]["notice-versions"][":versionId"].translations[":language"].$delete({
      param: { orgId: data.orgId, versionId: data.versionId, language: data.language },
    });
    if (!res.ok) await unwrap(res);
    return { ok: true as const };
  });

/** Publish (DPO / admin, only with no r.3 issues); the version is frozen afterwards. */
export const publishNoticeVersion = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Version)
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["notice-versions"][":versionId"].publish.$post({
        param: { orgId: data.orgId, versionId: data.versionId },
      }),
    );
    return { ok: true as const };
  });

/** Public notice page (no session). */
export const getPublicNotice = createServerFn({ method: "GET" })
  .validator(z.object({ slug: SlugSchema, code: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/), lang: Lang.optional() }))
  .handler(async ({ data }) =>
    orNotFound(
      createApi()
        .public.orgs[":slug"].notices[":code"].$get({
          param: { slug: data.slug, code: data.code },
          query: data.lang ? { lang: data.lang } : {},
        })
        .then(unwrap),
    ),
  );

export const listConsentManagers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"]["consent-managers"].$get({ param: { orgId: data.orgId } })),
  );

export const registerConsentManager = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ name: Text(200).min(1), boardRegistrationNo: z.string().trim().regex(/^[A-Za-z0-9/._-]{3,60}$/, "Letters, digits, / . _ -") }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["consent-managers"].$post({
        param: { orgId: data.orgId },
        json: { name: data.name, boardRegistrationNo: data.boardRegistrationNo },
      }),
    );
    return { ok: true as const };
  });

export const setConsentManagerStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ managerId: UuidSchema, status: z.enum(["active", "suspended"]) }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["consent-managers"][":managerId"].status.$post({
        param: { orgId: data.orgId, managerId: data.managerId },
        json: { status: data.status },
      }),
    );
    return { ok: true as const };
  });
