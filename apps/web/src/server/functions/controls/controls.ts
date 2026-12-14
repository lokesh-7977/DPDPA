import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  AddEvidenceSchema,
  CodeSchema,
  ControlKey,
  ControlListSearch,
  ControlSettingsSchema,
  FRAMEWORKS,
  ScopingSchema,
} from "../../../features/controls/schemas/index.ts";
import { checkUpload, EVIDENCE_TYPES } from "../../../lib/uploads.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { apiRaw, rawJson } from "../../integrations/dpdpa-api/raw.server.ts";
import { toControlRow } from "../../mappers/controls.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";
import { resolveAccessToken } from "../../utils/session.server.ts";

/** Controls of one framework + readiness per framework, in parallel. */
export const listControls = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(ControlListSearch.extend({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const org = context.api.orgs[":orgId"];
    const [rows, readiness] = await Promise.all([
      org.compliance.controls
        .$get({
          param: { orgId: data.orgId },
          query: { framework: data.framework, ...(data.status ? { status: data.status } : {}) },
        })
        .then(unwrap),
      org.compliance.summary.$get({ param: { orgId: data.orgId } }).then(unwrap),
    ]);
    return {
      rows: rows.map(toControlRow),
      readiness: readiness.map((r) => ({ framework: r.framework, percent: r.percent, applicable: r.applicable, met: r.counts.met ?? 0 })),
    };
  });

export const getControl = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(ControlKey)
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"].compliance.controls[":framework"][":code"]
        .$get({ param: { orgId: data.orgId, framework: data.framework, code: data.code } })
        .then(unwrap),
    ),
  );

/** Owner, review cadence, approval requirement (DPO / admin). */
export const updateControlSettings = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ControlKey.extend({ patch: ControlSettingsSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].compliance.controls[":framework"][":code"].$patch({
        param: { orgId: data.orgId, framework: data.framework, code: data.code },
        json: data.patch,
      }),
    );
    return { ok: true as const };
  });

export const reviewControl = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ControlKey)
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].compliance.controls[":framework"][":code"].review.$post({
        param: { orgId: data.orgId, framework: data.framework, code: data.code },
      }),
    );
    return { ok: true as const };
  });

export const addControlEvidence = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ControlKey.extend({ evidence: AddEvidenceSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].compliance.controls[":framework"][":code"].evidence.$post({
        param: { orgId: data.orgId, framework: data.framework, code: data.code },
        json: data.evidence,
      }),
    );
    return { ok: true as const };
  });

/** File evidence: multipart from the browser → raw body to the API (signature checked there). */
export const uploadControlEvidence = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Expected a file upload");
    const file = input.get("file");
    if (!(file instanceof File)) throw new Error("Choose a file");
    const problem = checkUpload(file, EVIDENCE_TYPES);
    if (problem) throw new Error(problem);
    const key = z
      .object({ orgId: UuidSchema, framework: z.enum(FRAMEWORKS), code: CodeSchema })
      .parse({ orgId: input.get("orgId"), framework: input.get("framework"), code: input.get("code") });
    const title = String(input.get("title") ?? "").trim().slice(0, 300) || file.name.slice(0, 300);
    const description = String(input.get("description") ?? "").trim().slice(0, 5000);
    return { ...key, file, title, description };
  })
  .handler(async ({ data }) => {
    const accessToken = await resolveAccessToken();
    if (!accessToken) throw new Error("Session expired, sign in again");
    const q = new URLSearchParams({ fileName: data.file.name.slice(0, 200) || "evidence", title: data.title });
    if (data.description) q.set("description", data.description);
    const res = await apiRaw(
      `/orgs/${data.orgId}/compliance/controls/${data.framework}/${data.code}/evidence-files?${q}`,
      { method: "POST", accessToken, headers: { "Content-Type": data.file.type }, body: await data.file.arrayBuffer() },
    );
    await rawJson(res);
    return { ok: true as const };
  });

/** Accept / reject evidence (DPO / admin who did not submit it; decided once). */
export const decideEvidence = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      orgId: UuidSchema,
      evidenceId: UuidSchema,
      decision: z.enum(["accept", "reject"]),
      note: z.string().trim().max(2000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const e = context.api.orgs[":orgId"].compliance.evidence[":evidenceId"];
    const param = { orgId: data.orgId, evidenceId: data.evidenceId };
    const res =
      data.decision === "accept"
        ? await e.accept.$post({ param, json: { note: data.note || null } })
        : await e.reject.$post({ param, json: { note: data.note ?? "" } });
    await unwrap(res);
    return { ok: true as const };
  });

/** Mark a control applicable / not applicable (with justification). */
export const setControlScoping = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(z.object({ orgId: UuidSchema, controlId: UuidSchema, scoping: ScopingSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].controls[":controlId"].scoping.$put({
        param: { orgId: data.orgId, controlId: data.controlId },
        json: data.scoping,
      }),
    );
    return { ok: true as const };
  });

/** Applicable controls not met yet, worst first (with evidence guidance). */
export const getBacklog = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(z.object({ orgId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const rows = await unwrap(await context.api.orgs[":orgId"].program.backlog.$get({ param: { orgId: data.orgId } }));
    return rows.map((c) => ({
      framework: c.framework,
      code: c.code,
      title: c.title,
      status: c.status,
      evidenceGuidance: c.evidenceGuidance,
      ownerUserId: c.ownerUserId,
      pendingEvidence: c.pendingEvidence,
    }));
  });
