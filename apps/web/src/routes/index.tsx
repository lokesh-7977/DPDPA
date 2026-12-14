import { createFileRoute, redirect } from "@tanstack/react-router";
import { sessionQueryOptions } from "../queries/auth/options.ts";

/** "/" has no page of its own: dashboard when signed in, else sign-in. */
export const Route = createFileRoute("/")({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions());
    throw redirect({ to: session ? "/dashboard" : "/login" });
  },
});
