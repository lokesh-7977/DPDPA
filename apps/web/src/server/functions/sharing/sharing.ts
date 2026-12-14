import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ANSWER_TOPICS, MAX_CSV_CHARS, MAX_QUESTIONS } from "../../../features/sharing/utils/sharing.ts";
import { PagingSearch, toApiPaging } from "../../../lib/paging.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { createApi, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";
import { SlugSchema } from "../rights/public.ts";

const Org = z.object({ orgId: UuidSchema });
const Ok = { ok: true as const };
const Name = z.string().trim().min(1).max(200);

/* ─── Trust center ────────────────────────────────────────────────────────── */

/** Settings, latest snapshot, history, plus the org's policies to pick from (one round trip). */
export const getTrustCenter = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const o = context.api.orgs[":orgId"];
    const param = { orgId: data.orgId };
    const [trust, policies, org] = await Promise.all([
      o["trust-center"].$get({ param }).then(unwrap),
      o.policies.$get({ param, query: { limit: "500" } }).then(unwrap),
      o.$get({ param }).then(unwrap),
    ]);
    return { ...trust, policies: policies.map(({ policy: p, current }) => ({ id: p.id, code: p.code, title: p.title, approved: !!current })), slug: org.slug };
  });

export const saveTrustSettings = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      headline: z.string().trim().max(200).nullable(),
      overview: z.string().max(5000).nullable(),
      contactEmail: z.email().max(254).nullable(),
      showReadiness: z.boolean(),
      showProcessors: z.boolean(),
      policyIds: z.array(UuidSchema).max(30),
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, ...json } = data;
    await unwrap(await context.api.orgs[":orgId"]["trust-center"].$put({ param: { orgId }, json }));
    return Ok;
  });

export const publishTrustCenter = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.orgs[":orgId"]["trust-center"].publish.$post({ param: { orgId: data.orgId } }));
    return Ok;
  });

export const setTrustVisibility = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.orgs[":orgId"]["trust-center"].visibility.$post({ param: { orgId: data.orgId }, json: { enabled: data.enabled } }));
    return Ok;
  });

/** Public trust page (no session): the latest published snapshot only. */
export const getPublicTrust = createServerFn({ method: "GET" })
  .validator(z.object({ slug: SlugSchema }))
  .handler(async ({ data }) => orNotFound(createApi().public.orgs[":slug"].trust.$get({ param: { slug: data.slug } }).then(unwrap)));

export const getPublicTrustPolicy = createServerFn({ method: "GET" })
  .validator(z.object({ slug: SlugSchema, versionId: UuidSchema }))
  .handler(async ({ data }) =>
    orNotFound(
      createApi()
        .public.orgs[":slug"].trust.policies[":versionId"].$get({ param: { slug: data.slug, versionId: data.versionId } })
        .then(unwrap),
    ),
  );

/* ─── Answer library ──────────────────────────────────────────────────────── */

const AnswerFields = z.object({
  topic: z.enum(ANSWER_TOPICS),
  question: z.string().trim().min(1).max(500),
  answer: z.string().trim().min(1).max(5000),
  keywords: z.array(z.string().trim().min(1).max(60)).max(20),
});

export const listAnswers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => unwrap(await context.api.orgs[":orgId"]["answer-library"].$get({ param: { orgId: data.orgId }, query: {} })));

export const saveAnswer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ answerId: UuidSchema.optional(), answer: AnswerFields }))
  .handler(async ({ data, context }) => {
    const lib = context.api.orgs[":orgId"]["answer-library"];
    const res = data.answerId
      ? await lib[":answerId"].$patch({ param: { orgId: data.orgId, answerId: data.answerId }, json: data.answer })
      : await lib.$post({ param: { orgId: data.orgId }, json: data.answer });
    await unwrap(res);
    return Ok;
  });

export const moveAnswer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ action: z.enum(["approve", "suggest"]), answerId: UuidSchema.optional() }))
  .handler(async ({ data, context }) => {
    const lib = context.api.orgs[":orgId"]["answer-library"];
    if (data.action === "suggest") {
      const drafted = await unwrap(await lib.suggest.$post({ param: { orgId: data.orgId } }));
      return { drafted: drafted.length };
    }
    if (!data.answerId) throw new Error("Missing answer");
    await unwrap(await lib[":answerId"].approve.$post({ param: { orgId: data.orgId, answerId: data.answerId } }));
    return { drafted: 0 };
  });

/* ─── Questionnaires ──────────────────────────────────────────────────────── */

const QRef = Org.extend({ questionnaireId: UuidSchema });

export const listQuestionnaires = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ paging: PagingSearch }))
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"].questionnaires.$get({ param: { orgId: data.orgId }, query: toApiPaging(data.paging) })),
  );

export const createQuestionnaire = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.discriminatedUnion("source", [
      Org.extend({
        source: z.literal("text"),
        name: Name,
        requester: Name.nullable(),
        dueDate: z.iso.date().nullable(),
        questions: z.array(z.string().trim().min(1).max(2000)).min(1).max(MAX_QUESTIONS),
      }),
      Org.extend({
        source: z.literal("csv"),
        name: Name,
        requester: Name.nullable(),
        dueDate: z.iso.date().nullable(),
        csv: z.string().min(1).max(MAX_CSV_CHARS),
        column: z.string().trim().min(1).max(200).nullable(),
      }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const q = context.api.orgs[":orgId"].questionnaires;
    const param = { orgId: data.orgId };
    const base = { name: data.name, requester: data.requester, dueDate: data.dueDate };
    const res =
      data.source === "text"
        ? await q.$post({ param, json: { ...base, questions: data.questions } })
        : await q["import-csv"].$post({
            param,
            json: {
              ...base,
              csv: data.csv,
              ...(data.column ? { column: /^\d{1,3}$/.test(data.column) ? Number(data.column) : data.column } : {}),
            },
          });
    const r = await unwrap(res);
    return { id: r.questionnaire.id, matched: r.matched, total: r.total };
  });

export const getQuestionnaire = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(QRef)
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"].questionnaires[":questionnaireId"]
        .$get({ param: { orgId: data.orgId, questionnaireId: data.questionnaireId } })
        .then(unwrap),
    ),
  );

/** `answer` omitted = accept the suggested answer. */
export const answerItem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(QRef.extend({ itemId: UuidSchema, answer: z.string().trim().min(1).max(5000).optional() }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].questionnaires[":questionnaireId"].items[":itemId"].$put({
        param: { orgId: data.orgId, questionnaireId: data.questionnaireId, itemId: data.itemId },
        json: data.answer ? { answer: data.answer } : {},
      }),
    );
    return Ok;
  });

export const completeQuestionnaire = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(QRef)
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].questionnaires[":questionnaireId"].complete.$post({
        param: { orgId: data.orgId, questionnaireId: data.questionnaireId },
      }),
    );
    return Ok;
  });

export const exportQuestionnaire = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(QRef)
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].questionnaires[":questionnaireId"].export.$get({
        param: { orgId: data.orgId, questionnaireId: data.questionnaireId },
      }),
    ),
  );
