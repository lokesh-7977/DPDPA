import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { apiRaw, rawJson } from "../../integrations/dpdpa-api/raw.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { resolveAccessToken } from "../../utils/session.server.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });
const PolicyRef = Org.extend({ policyId: UuidSchema });
const VersionRef = PolicyRef.extend({ versionId: UuidSchema });

/** Answers (apps/api AnswersSchema): validated by the API, shape-checked here. */
const AnswersSchema = z.object({
  children: z.boolean(),
  lawful_guardians: z.boolean(),
  uses_ai: z.boolean(),
  processors: z.boolean(),
  transfers_abroad: z.boolean(),
  sdf_notified: z.enum(["yes", "no", "expecting"]),
  consent_managers: z.boolean(),
  third_schedule_class: z.enum(["none", "ecommerce", "online_gaming", "social_media"]),
  website_or_app: z.boolean(),
  principals_volume: z.enum(["under_10k", "10k_1m", "1m_10m", "over_10m"]),
  sensitive_data: z
    .array(z.enum(["financial", "health", "biometric", "precise_location", "government_id", "none"]))
    .min(1)
    .max(6),
});

export const getProgram = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const p = context.api.orgs[":orgId"].program;
    const [questionnaire, current] = await Promise.all([
      p.questionnaire.$get({ param: { orgId: data.orgId } }).then(unwrap),
      p.$get({ param: { orgId: data.orgId } }).then(unwrap),
    ]);
    return { questionnaire, ...current };
  });

/** Submit the interview (DPO / admin): scopes controls (manual decisions kept), lists policies. */
export const submitProgram = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org.extend({ answers: AnswersSchema }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].program.profile.$post({ param: { orgId: data.orgId }, json: { answers: data.answers } }),
    );
    return { ok: true as const };
  });

export const listPolicies = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"].policies.$get({ param: { orgId: data.orgId }, query: { limit: "500" } })),
  );

/** Draft every policy the programme requires, from templates filled with the org's facts. */
export const draftPoliciesFromProgram = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const res = await context.api.orgs[":orgId"].policies["from-program"].$post({ param: { orgId: data.orgId } });
    await unwrap(res);
    return { ok: true as const };
  });

export const getPolicy = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(PolicyRef)
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"].policies[":policyId"]
        .$get({ param: { orgId: data.orgId, policyId: data.policyId } })
        .then(unwrap),
    ),
  );

export const getPolicyVersion = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(VersionRef)
  .handler(async ({ data, context }) =>
    orNotFound(
      context.api.orgs[":orgId"].policies[":policyId"].versions[":versionId"]
        .$get({ param: { orgId: data.orgId, policyId: data.policyId, versionId: data.versionId } })
        .then(unwrap),
    ),
  );

export const newPolicyVersion = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(PolicyRef.extend({ fromTemplate: z.boolean() }))
  .handler(async ({ data, context }) => {
    const v = await unwrap(
      await context.api.orgs[":orgId"].policies[":policyId"].versions.$post({
        param: { orgId: data.orgId, policyId: data.policyId },
        json: { fromTemplate: data.fromTemplate },
      }),
    );
    return { id: v.id };
  });

export const savePolicyDraft = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(VersionRef.extend({ body: z.string().min(1).max(200_000) }))
  .handler(async ({ data, context }) => {
    await unwrap(
      await context.api.orgs[":orgId"].policies[":policyId"].versions[":versionId"].$put({
        param: { orgId: data.orgId, policyId: data.policyId, versionId: data.versionId },
        json: { body: data.body },
      }),
    );
    return { ok: true as const };
  });

/** submit (author) / approve (DPO / admin not among contributors) / reject with a note. */
export const movePolicyVersion = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(VersionRef.extend({ action: z.enum(["submit", "approve", "reject"]), note: z.string().trim().max(2000).optional() }))
  .handler(async ({ data }) => {
    // The API declares these routes on a template path the RPC type cannot index: raw call,
    // ids validated above, action from a fixed enum.
    const accessToken = await resolveAccessToken();
    if (!accessToken) throw new Error("Session expired, sign in again");
    const res = await apiRaw(
      `/orgs/${data.orgId}/policies/${data.policyId}/versions/${data.versionId}/${data.action}`,
      {
        method: "POST",
        accessToken,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data.action === "reject" ? { note: data.note ?? "" } : {}),
      },
    );
    await rawJson(res);
    return { ok: true as const };
  });

export const attestPolicy = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(PolicyRef)
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].policies[":policyId"].attest.$post({
        param: { orgId: data.orgId, policyId: data.policyId },
      }),
    ),
  );
