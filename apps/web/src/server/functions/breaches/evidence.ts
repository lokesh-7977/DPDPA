import { createServerFn } from "@tanstack/react-start";
import { BreachRef } from "../../../features/breaches/schemas/index.ts";
import { checkUpload, EVIDENCE_TYPES } from "../../../lib/uploads.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { apiRaw, rawJson } from "../../integrations/dpdpa-api/raw.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { resolveAccessToken } from "../../utils/session.server.ts";

export const listBreachEvidence = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator(BreachRef)
  .handler(async ({ data, context }) =>
    unwrap(
      await context.api.orgs[":orgId"].breaches[":breachId"].evidence.$get({
        param: { orgId: data.orgId, breachId: data.breachId },
      }),
    ),
  );

/**
 * Evidence upload (multipart from the browser → raw body to the API, which checks the file
 * signature). Size and type are re-checked here before forwarding.
 */
export const uploadBreachEvidence = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Expected a file upload");
    const file = input.get("file");
    if (!(file instanceof File)) throw new Error("Choose a file");
    const problem = checkUpload(file, EVIDENCE_TYPES);
    if (problem) throw new Error(problem);
    const ids = BreachRef.parse({ orgId: input.get("orgId"), breachId: input.get("breachId") });
    const description = String(input.get("description") ?? "").trim().slice(0, 1000);
    return { ...ids, file, description };
  })
  .handler(async ({ data }) => {
    const accessToken = await resolveAccessToken();
    if (!accessToken) throw new Error("Session expired, sign in again");
    const q = new URLSearchParams({ fileName: data.file.name.slice(0, 200) || "evidence" });
    if (data.description) q.set("description", data.description);
    const res = await apiRaw(
      `/orgs/${UuidSchema.parse(data.orgId)}/breaches/${UuidSchema.parse(data.breachId)}/evidence?${q}`,
      {
        method: "POST",
        accessToken,
        headers: { "Content-Type": data.file.type },
        body: await data.file.arrayBuffer(),
      },
    );
    await rawJson(res);
    return { ok: true as const };
  });
