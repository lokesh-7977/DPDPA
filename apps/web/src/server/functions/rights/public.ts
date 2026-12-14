import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { RightsSubmissionSchema } from "../../../features/rights/schemas/index.ts";
import { createApi, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { orNotFound } from "../../utils/not-found.ts";

/**
 * Public (no session) server functions for Data Principals. The API rate-limits per network
 * (client IP is forwarded by createApi) and never reveals whether a request matched anyone.
 */
export const SlugSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/);

/** How to exercise rights with this organization (r.9, r.14(1)). Unknown slug → not found. */
export const getPublicRightsInfo = createServerFn({ method: "GET" })
  .validator(z.object({ slug: SlugSchema }))
  .handler(async ({ data }) =>
    orNotFound(createApi().public.orgs[":slug"].rights.$get({ param: { slug: data.slug } }).then(unwrap)),
  );

/** File a request; the requester gets an email link that starts the clock once clicked. */
export const submitPublicRights = createServerFn({ method: "POST" })
  .validator(RightsSubmissionSchema.extend({ slug: SlugSchema }))
  .handler(async ({ data }) => {
    const { slug, ...body } = data;
    await unwrap(
      await createApi().public.orgs[":slug"]["rights-requests"].$post({ param: { slug }, json: body }),
    );
    // Nothing from the submission is echoed back.
    return { ok: true as const };
  });

/** The emailed link: confirms the requester's email and starts the response clock. */
export const verifyPublicRights = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string().min(20).max(200) }))
  .handler(async ({ data }) =>
    unwrap(await createApi().public["rights-requests"].verify.$post({ json: { token: data.token } })),
  );
