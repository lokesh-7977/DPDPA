import { createServerFn } from "@tanstack/react-start";
import { ChangePasswordSchema } from "../../../features/settings/schemas/index.ts";
import { unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { sessionFrom, writeSession } from "../../utils/session.server.ts";

/** Changes the password; the API signs out every other session and issues a fresh one here. */
export const changePassword = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(ChangePasswordSchema)
  .handler(async ({ data, context }) => {
    const res = await context.api.auth.password.$post({
      json: { currentPassword: data.currentPassword, newPassword: data.newPassword },
    });
    const body = await unwrap(res);
    const session = sessionFrom(res.headers, body);
    if (session) writeSession(session);
    return { ok: true as const };
  });
