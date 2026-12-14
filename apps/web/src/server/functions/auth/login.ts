import { createServerFn } from "@tanstack/react-start";
import { LoginSchema } from "../../../features/auth/schemas/index.ts";
import { createApi, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { sessionFrom, writeSession } from "../../utils/session.server.ts";

/** Email + password sign-in. The API rate-limits and answers wrong email / password alike. */
export const login = createServerFn({ method: "POST" })
  .validator(LoginSchema)
  .handler(async ({ data }) => {
    const res = await createApi().auth.login.$post({ json: data });
    const body = await unwrap(res);
    const session = sessionFrom(res.headers, body);
    if (!session) throw new Error("Sign-in failed, please try again");
    writeSession(session);
    return { ok: true as const };
  });
