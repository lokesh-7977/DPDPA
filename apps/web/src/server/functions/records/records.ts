import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { AI_HOSTINGS, AI_KINDS, ANSWERS, CONTRACT_CLAUSES, CONTRACT_REF, VENDOR_TRAINING } from "../../../features/records/utils/records.ts";
import { PagingSearch, toApiPaging } from "../../../lib/paging.ts";
import { checkUpload, EVIDENCE_TYPES } from "../../../lib/uploads.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { apiRaw, rawJson } from "../../integrations/dpdpa-api/raw.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";
import { resolveAccessToken } from "../../utils/session.server.ts";

const Org = z.object({ orgId: UuidSchema });
const Day = z.iso.date();
const Ok = { ok: true as const };

/* ─── AI register ─────────────────────────────────────────────────────────── */

const AiRef = Org.extend({ aiSystemId: UuidSchema });
const AiFields = z.object({
  name: z.string().trim().min(1).max(200),
  purpose: z.string().trim().min(1).max(2000),
  kind: z.enum(AI_KINDS),
  hosting: z.enum(AI_HOSTINGS),
  model: z.string().trim().min(1).max(200).nullable(),
  vendorRecipientId: UuidSchema.nullable(),
  processesPersonalData: z.boolean(),
  automatedDecisions: z.boolean(),
  involvesChildren: z.boolean(),
  behaviouralProfiling: z.boolean(),
  humanOversight: z.string().trim().max(2000).nullable(),
  vendorTrainsOnData: z.enum(VENDOR_TRAINING),
  noticeProvided: z.boolean(),
  activityIds: z.array(UuidSchema).max(100),
});

export const listAiSystems = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => unwrap(await context.api.orgs[":orgId"]["ai-systems"].$get({ param: { orgId: data.orgId }, query: {} })));

/** System, live tier + gaps, data seen reaching it, versions (snapshots stay server-side). */
export const getAiSystem = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(AiRef)
  .handler(async ({ data, context }) => {
    const a = context.api.orgs[":orgId"]["ai-systems"][":aiSystemId"];
    const param = { orgId: data.orgId, aiSystemId: data.aiSystemId };
    const [detail, versions] = await Promise.all([orNotFound(a.$get({ param }).then(unwrap)), a.versions.$get({ param }).then(unwrap)]);
    return { ...detail, versions: versions.map(({ snapshot: _s, ...v }) => v) };
  });

export const createAiSystem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      code: z.string().regex(/^[a-z0-9][a-z0-9_.-]{0,63}$/),
      name: AiFields.shape.name,
      purpose: AiFields.shape.purpose,
      kind: AiFields.shape.kind,
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, ...json } = data;
    const a = await unwrap(await context.api.orgs[":orgId"]["ai-systems"].$post({ param: { orgId }, json }));
    return { id: a.id };
  });

export const updateAiSystem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(AiRef.extend({ patch: AiFields.partial() }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["ai-systems"][":aiSystemId"].$patch({
        param: { orgId: data.orgId, aiSystemId: data.aiSystemId },
        json: data.patch,
      }),
    );
    return Ok;
  });

export const moveAiSystem = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(AiRef.extend({ action: z.enum(["submit", "approve", "reject", "retire"]), note: z.string().trim().max(1000).optional() }))
  .handler(async ({ data, context }) => {
    const a = context.api.orgs[":orgId"]["ai-systems"][":aiSystemId"];
    const param = { orgId: data.orgId, aiSystemId: data.aiSystemId };
    const res =
      data.action === "submit"
        ? await a.submit.$post({ param })
        : data.action === "approve"
          ? await a.approve.$post({ param, json: data.note ? { note: data.note } : {} })
          : data.action === "reject"
            ? await a.reject.$post({ param, json: { note: data.note ?? "" } })
            : await a.retire.$post({ param });
    await unwrap(res);
    return Ok;
  });

/* ─── Vendors ─────────────────────────────────────────────────────────────── */

const VendorRef = Org.extend({ recipientId: UuidSchema });
const AssessmentRef = Org.extend({ assessmentId: UuidSchema });
const Answers = z.record(
  z.string().regex(/^[a-z_]{1,40}$/),
  z.object({ answer: z.enum(ANSWERS), note: z.string().trim().max(2000).nullable().optional() }),
);

export const listVendors = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => unwrap(await context.api.orgs[":orgId"].vendors.$get({ param: { orgId: data.orgId } })));

/** Vendor detail + the questionnaire it is assessed against (one round trip). */
export const getVendor = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(VendorRef)
  .handler(async ({ data, context }) => {
    const v = context.api.orgs[":orgId"].vendors;
    const [detail, questionnaire] = await Promise.all([
      orNotFound(v[":recipientId"].$get({ param: { orgId: data.orgId, recipientId: data.recipientId } }).then(unwrap)),
      v.questionnaire.$get({ param: { orgId: data.orgId } }).then(unwrap),
    ]);
    return { ...detail, questionnaire };
  });

export const startVendorAssessment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(VendorRef)
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].vendors[":recipientId"].assessments.$post({
        param: { orgId: data.orgId, recipientId: data.recipientId },
        json: { answers: {} },
      }),
    );
    return Ok;
  });

export const answerVendorAssessment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(AssessmentRef.extend({ answers: Answers }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"]["vendor-assessments"][":assessmentId"].$patch({
        param: { orgId: data.orgId, assessmentId: data.assessmentId },
        json: { answers: data.answers },
      }),
    );
    return Ok;
  });

export const moveVendorAssessment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(AssessmentRef.extend({ action: z.enum(["submit", "approve", "reject"]), note: z.string().trim().max(2000).optional() }))
  .handler(async ({ data, context }) => {
    const a = context.api.orgs[":orgId"]["vendor-assessments"][":assessmentId"];
    const param = { orgId: data.orgId, assessmentId: data.assessmentId };
    const res =
      data.action === "submit"
        ? await a.submit.$post({ param })
        : data.action === "approve"
          ? await a.approve.$post({ param, json: data.note ? { note: data.note } : {} })
          : await a.reject.$post({ param, json: { note: data.note ?? "" } });
    await unwrap(res);
    return Ok;
  });

export const recordVendorContract = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    VendorRef.extend({
      reference: z.string().trim().regex(CONTRACT_REF, "Letters, digits, / . _ - and spaces"),
      signedOn: Day,
      expiresOn: Day.nullable(),
      clauses: z.array(z.enum(CONTRACT_CLAUSES)).max(CONTRACT_CLAUSES.length),
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, recipientId, ...body } = data;
    await unwrap(
      await context.api.orgs[":orgId"].vendors[":recipientId"].contracts.$post({
        param: { orgId, recipientId },
        json: body,
      }),
    );
    return Ok;
  });

/** Signed copy (multipart from the browser → raw body to the API; once per contract). */
export const uploadContractFile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Expected a file upload");
    const file = input.get("file");
    if (!(file instanceof File)) throw new Error("Choose a file");
    const problem = checkUpload(file, EVIDENCE_TYPES);
    if (problem) throw new Error(problem);
    return { orgId: UuidSchema.parse(input.get("orgId")), contractId: UuidSchema.parse(input.get("contractId")), file };
  })
  .handler(async ({ data }) => {
    const accessToken = await resolveAccessToken();
    if (!accessToken) throw new Error("Session expired, sign in again");
    const q = new URLSearchParams({ fileName: data.file.name.slice(0, 200) || "contract" });
    const res = await apiRaw(`/orgs/${data.orgId}/vendor-contracts/${data.contractId}/file?${q}`, {
      method: "POST",
      accessToken,
      headers: { "Content-Type": data.file.type },
      body: await data.file.arrayBuffer(),
    });
    await rawJson(res);
    return Ok;
  });

/* ─── Transfers ───────────────────────────────────────────────────────────── */

/** Register page + recipients abroad without a transfer + restricted countries. */
export const listTransfers = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ paging: PagingSearch }))
  .handler(async ({ data, context }) => {
    const t = context.api.orgs[":orgId"].transfers;
    const param = { orgId: data.orgId };
    const [rows, unregistered, restricted] = await Promise.all([
      t.$get({ param, query: toApiPaging(data.paging) }).then(unwrap),
      t.unregistered.$get({ param }).then(unwrap),
      t["restricted-countries"].$get({ param }).then(unwrap),
    ]);
    return { rows, unregistered, restricted };
  });

export const recordTransfer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    Org.extend({
      recipientId: UuidSchema,
      activityId: UuidSchema.nullable(),
      country: z.string().regex(/^[A-Z]{2}$/).optional(),
      dataCategories: z.array(z.string().trim().min(1).max(100)).min(1).max(50),
      purpose: z.string().trim().min(1).max(2000),
      safeguards: z.string().trim().max(4000).nullable(),
      startedOn: Day,
    }),
  )
  .handler(async ({ data, context }) => {
    const { orgId, ...json } = data;
    await unwrap(await context.api.orgs[":orgId"].transfers.$post({ param: { orgId }, json }));
    return Ok;
  });

export const endTransfer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ transferId: UuidSchema, endedOn: Day }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].transfers[":transferId"].end.$post({
        param: { orgId: data.orgId, transferId: data.transferId },
        json: { endedOn: data.endedOn },
      }),
    );
    return Ok;
  });
