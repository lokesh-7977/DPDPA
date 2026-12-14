import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { snapshotSummary } from "../../mappers/assessments.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { orNotFound } from "../../utils/not-found.ts";

const Org = z.object({ orgId: UuidSchema });

/** Frozen assessments, newest first (score trend). */
export const listAssessments = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) =>
    unwrap(await context.api.orgs[":orgId"].assessments.$get({ param: { orgId: data.orgId } })),
  );

/** Freeze the current score (DPO / admin); the worker renders the PDF + evidence pack. */
export const createAssessment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(Org)
  .handler(async ({ data, context }) => {
    const a = await unwrap(await context.api.orgs[":orgId"].assessments.$post({ param: { orgId: data.orgId } }));
    return { id: a.id };
  });

export const getAssessment = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(Org.extend({ assessmentId: UuidSchema }))
  .handler(async ({ data, context }) => {
    const a = await orNotFound(
      context.api.orgs[":orgId"].assessments[":assessmentId"]
        .$get({ param: { orgId: data.orgId, assessmentId: data.assessmentId } })
        .then(unwrap),
    );
    const { snapshot, ...summary } = a;
    return { ...summary, summary: snapshotSummary(snapshot) };
  });
