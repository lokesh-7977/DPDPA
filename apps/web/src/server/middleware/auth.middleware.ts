import { redirect } from "@tanstack/react-router";
import { createMiddleware } from "@tanstack/react-start";
import { ApiError, createApi } from "../integrations/dpdpa-api/client.server.ts";
import { clearSession, resolveAccessToken } from "../utils/session.server.ts";

/**
 * Data boundary for every private server function: resolves (and refreshes) the session from
 * HttpOnly cookies and hands the handler an API client bearing the user's token. Route guards
 * are navigation UX only; this is what protects the RPC when it is called directly.
 */
export const authMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const accessToken = await resolveAccessToken();
  if (!accessToken) throw redirect({ to: "/login" });
  try {
    return await next({ context: { api: createApi(accessToken) } });
  } catch (err) {
    // Token revoked server-side (password change elsewhere, removed user): sign out here too.
    if (err instanceof ApiError && err.status === 401) {
      clearSession();
      throw redirect({ to: "/login" });
    }
    throw err;
  }
});
