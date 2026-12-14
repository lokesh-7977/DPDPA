import { createFileRoute, redirect } from "@tanstack/react-router";
import { tokenFromHash } from "../../lib/api-links.ts";

/**
 * Invitation email link (apps/api invitations.service: `/invite#token=`). The token is in the
 * fragment, which only the browser sees, so this route runs client-side only and forwards to
 * the invitation page.
 */
export const Route = createFileRoute("/_public/invite")({
  ssr: false,
  beforeLoad: ({ location }) => {
    const token = tokenFromHash(location.hash);
    throw redirect({ to: "/register", search: token ? { token } : {}, replace: true });
  },
});
