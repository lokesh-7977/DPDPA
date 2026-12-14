import { createFileRoute, Outlet } from "@tanstack/react-router";

/**
 * Pathless layout for pages reachable without a session: sign-in and invitation now; later the
 * public trust center, rights-request portal and published notices. No session guard here:
 * each page decides (login redirects signed-in users away; others never look).
 */
export const Route = createFileRoute("/_public")({
  component: Outlet,
});
