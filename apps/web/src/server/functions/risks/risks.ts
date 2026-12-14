import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  DPIA_RISK_STATUSES,
  RISK_CATEGORIES,
  RISK_TREATMENTS,
} from "../../../features/risks/utils/risks.ts";
import { RiskListSearch } from "../../../features/risks/schemas.ts";
import { toApiPaging } from "../../../lib/paging.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { expectOk, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { apiJson } from "../../integrations/dpdpa-api/raw.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { resolveAccessToken } from "../../utils/session.server.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });
const RiskRef = Org.extend({ riskId: UuidSchema });
const Score = z.number().int().min(1).max(5);
const Day = z.iso.date();
const ControlRef = z.object({ framework: z.enum(["DPDPA_2023", "AIGIS_BASELINE"]), controlCode: z.string().min(1).max(50) });


const RiskFields = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).nullable(),
  category: z.enum(RISK_CATEGORIES),
  ownerUserId: UuidSchema.nullable(),
  reviewEveryDays: z.number().int().min(7).max(730),
  treatment: z.enum(RISK_TREATMENTS),
  inherentLikelihood: Score,
  inherentImpact: Score,
  residualLikelihood: Score,
  residualImpact: Score,
});

/** Register page + heat map (one round trip); `now` for relative review dates. */
export const listRisks = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ search: RiskListSearch }))
  .handler(async ({ data, context }) => {
    const r = context.api.orgs[":orgId"].risks;
    const s = data.search;
    const [rows, heatmap] = await Promise.all([
      r
        .$get({
          param: { orgId: data.orgId },
          query: {
            ...toApiPaging(s),
            ...(s.status ? { status: s.status } : {}),
            ...(s.category ? { category: s.category } : {}),
            ...(s.level ? { level: s.level } : {}),
            ...(s.reviewOverdue ? { reviewOverdue: "true" } : {}),
          },
        })
        .then(unwrap),
      r.heatmap.$get({ param: { orgId: data.orgId }, query: { basis: s.basis } }).then(unwrap),
    ]);
    return { rows, heatmap, now: new Date().toISOString() };
  });

export const getRisk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(RiskRef)
  .handler(async ({ data, context }) => {
    const detail = await orNotFound(
      context.api.orgs[":orgId"].risks[":riskId"].$get({ param: { orgId: data.orgId, riskId: data.riskId } }).then(unwrap),
    );
    // Event payloads are free-form JSON: only what the timeline shows goes to the browser.
    return {
      ...detail,
      events: detail.events.map((e) => ({ kind: e.kind, actorUserId: e.actorUserId, createdAt: e.createdAt })),
      now: new Date().toISOString(),
    };
  });

/** `/orgs/{orgId}/risks/{riskId}/<segment>` from validated ids. */
const riskPath = (d: { orgId: string; riskId: string }, segment: string) =>
  `/orgs/${UuidSchema.parse(d.orgId)}/risks/${UuidSchema.parse(d.riskId)}/${segment}`;

export const createRisk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ risk: RiskFields }))
  .handler(async ({ data, context }) => {
    const r = await unwrap(await context.api.orgs[":orgId"].risks.$post({ param: { orgId: data.orgId }, json: data.risk }));
    return { id: r.id };
  });

export const updateRisk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RiskRef.extend({ patch: RiskFields.partial() }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].risks[":riskId"].$patch({ param: { orgId: data.orgId, riskId: data.riskId }, json: data.patch }),
    );
    return { ok: true as const };
  });

export const setRiskControls = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RiskRef.extend({ controls: z.array(ControlRef).max(50) }))
  .handler(async ({ data }) => {
    await apiJson(await resolveAccessToken(), "PUT", riskPath(data, "controls"), { controls: data.controls });
    return { ok: true as const };
  });

export const acceptRisk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RiskRef.extend({ justification: z.string().trim().min(1).max(2000), acceptedUntil: Day }))
  .handler(async ({ data }) => {
    await apiJson(await resolveAccessToken(), "POST", riskPath(data, "accept"), {
      justification: data.justification,
      acceptedUntil: data.acceptedUntil,
    });
    return { ok: true as const };
  });

export const moveRisk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(RiskRef.extend({ action: z.enum(["review", "close", "reopen"]) }))
  .handler(async ({ data }) => {
    await apiJson(await resolveAccessToken(), "POST", riskPath(data, data.action));
    return { ok: true as const };
  });

export const addRiskTask = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    RiskRef.extend({
      title: z.string().trim().min(1).max(200),
      assigneeUserId: UuidSchema.nullable(),
      dueDate: Day.nullable(),
      priority: z.enum(["low", "medium", "high", "critical"]),
    }),
  )
  .handler(async ({ data }) => {
    const { orgId: _o, riskId: _r, ...body } = data;
    await apiJson(await resolveAccessToken(), "POST", riskPath(data, "tasks"), body);
    return { ok: true as const };
  });

/* DPIA */

const DpiaRef = Org.extend({ dpiaId: UuidSchema });

export const listDpias = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const o = context.api.orgs[":orgId"];
    const param = { orgId: data.orgId };
    const [dpias, sdf] = await Promise.all([o.dpias.$get({ param }).then(unwrap), o["dpia-status"].$get({ param }).then(unwrap)]);
    return { dpias, sdf };
  });

/** DPIA with scope, risks, issues and versions (snapshots stay server-side). */
export const getDpia = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(DpiaRef)
  .handler(async ({ data, context }) => {
    const d = context.api.orgs[":orgId"].dpias[":dpiaId"];
    const param = { orgId: data.orgId, dpiaId: data.dpiaId };
    const [detail, versions] = await Promise.all([orNotFound(d.$get({ param }).then(unwrap)), d.versions.$get({ param }).then(unwrap)]);
    return { ...detail, versions: versions.map(({ snapshot: _s, ...v }) => v) };
  });

const DpiaFields = z.object({
  title: z.string().trim().min(1).max(200),
  isSdfAnnual: z.boolean(),
  periodStart: Day.nullable(),
  periodEnd: Day.nullable(),
  conclusion: z.string().trim().min(1).max(5000).nullable(),
  activityIds: z.array(UuidSchema).max(200),
});

export const createDpia = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ title: z.string().trim().min(1).max(200), isSdfAnnual: z.boolean() }))
  .handler(async ({ data, context }) => {
    const d = await unwrap(
      await context.api.orgs[":orgId"].dpias.$post({ param: { orgId: data.orgId }, json: { title: data.title, isSdfAnnual: data.isSdfAnnual } }),
    );
    return { id: d.id };
  });

export const updateDpia = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(DpiaRef.extend({ patch: DpiaFields.partial() }))
  .handler(async ({ data, context }) => {
    await unwrap(await context.api.orgs[":orgId"].dpias[":dpiaId"].$patch({ param: { orgId: data.orgId, dpiaId: data.dpiaId }, json: data.patch }));
    return { ok: true as const };
  });

export const moveDpia = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(DpiaRef.extend({ action: z.enum(["submit", "approve", "reject", "suggest"]), note: z.string().trim().max(1000).optional() }))
  .handler(async ({ data, context }) => {
    const d = context.api.orgs[":orgId"].dpias[":dpiaId"];
    const param = { orgId: data.orgId, dpiaId: data.dpiaId };
    const res =
      data.action === "submit"
        ? await d.submit.$post({ param })
        : data.action === "approve"
          ? await d.approve.$post({ param, json: data.note ? { note: data.note } : {} })
          : data.action === "reject"
            ? await d.reject.$post({ param, json: { note: data.note ?? "" } })
            : await d["suggest-risks"].$post({ param });
    await unwrap(res);
    return { ok: true as const };
  });

const DpiaRiskFields = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable(),
  likelihood: Score,
  impact: Score,
  mitigation: z.string().trim().max(2000).nullable(),
  residualLikelihood: Score.nullable(),
  residualImpact: Score.nullable(),
  controlCode: z.string().regex(/^DPDP-[A-Z]+-\d{2}$/, "e.g. DPDP-SEC-01").nullable(),
  status: z.enum(DPIA_RISK_STATUSES),
});

export const saveDpiaRisk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(DpiaRef.extend({ riskId: UuidSchema.optional(), risk: DpiaRiskFields }))
  .handler(async ({ data, context }) => {
    const d = context.api.orgs[":orgId"].dpias[":dpiaId"];
    const res = data.riskId
      ? await d.risks[":riskId"].$patch({ param: { orgId: data.orgId, dpiaId: data.dpiaId, riskId: data.riskId }, json: data.risk })
      : await d.risks.$post({ param: { orgId: data.orgId, dpiaId: data.dpiaId }, json: data.risk });
    await unwrap(res);
    return { ok: true as const };
  });

export const deleteDpiaRisk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(DpiaRef.extend({ riskId: UuidSchema }))
  .handler(async ({ data, context }) => {
    await expectOk(
      await context.api.orgs[":orgId"].dpias[":dpiaId"].risks[":riskId"].$delete({
        param: { orgId: data.orgId, dpiaId: data.dpiaId, riskId: data.riskId },
      }),
    );
    return { ok: true as const };
  });
