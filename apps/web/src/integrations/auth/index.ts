import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { sessionQueryOptions } from "../../queries/auth/options.ts";
import type { Session } from "../../types/global.ts";

/**
 * Navigation guards for `beforeLoad`. UX only: every private server function enforces auth
 * itself (server/middleware/auth.middleware.ts).
 */

/** The session, or a redirect to /login that returns here afterwards. */
export async function requireSession(queryClient: QueryClient, href: string): Promise<Session> {
  const session = await queryClient.ensureQueryData(sessionQueryOptions());
  if (!session) throw redirect({ to: "/login", search: { redirect: href } });
  return session;
}

/** Signed-in users skip the login page (to `href`, already checked by safeRedirectPath). */
export async function redirectIfSignedIn(queryClient: QueryClient, href: string): Promise<void> {
  const session = await queryClient.ensureQueryData(sessionQueryOptions());
  if (session) throw redirect({ href });
}
