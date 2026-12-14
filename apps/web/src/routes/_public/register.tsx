import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { linkClass } from "../../components/ui/index.ts";
import { AuthLayout } from "../../components/layouts/auth-layout.tsx";
import { RegisterForm } from "../../features/auth/components/register-form.tsx";
import { invitationQueryOptions, sessionQueryOptions } from "../../queries/auth/options.ts";

/** No open sign-up: accounts come from an invitation link (`/register?token=…`). */
const SearchSchema = z.object({ token: z.string().min(20).max(200).optional().catch(undefined) });

export const Route = createFileRoute("/_public/register")({
  validateSearch: SearchSchema,
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ context, deps }) => {
    if (!deps.token) return;
    // Both in parallel; the form reads them from the cache without suspending.
    await Promise.all([
      context.queryClient.ensureQueryData(sessionQueryOptions()),
      context.queryClient.ensureQueryData(invitationQueryOptions(deps.token)),
    ]);
  },
  head: () => ({ meta: [{ title: "Join your organization · DPDPA" }] }),
  component: RegisterPage,
  errorComponent: InvalidInvitation,
});

function RegisterPage() {
  const token = Route.useSearch({ select: (s) => s.token });
  if (!token) return <InvalidInvitation />;
  return (
    <AuthLayout title="Join your organization">
      <RegisterForm token={token} />
    </AuthLayout>
  );
}

function InvalidInvitation() {
  return (
    <AuthLayout title="Invitation not valid">
      <p className="text-sm text-muted">
        This invitation link is missing, already used or expired. Ask your organization admin
        to send a new one.
      </p>
      <Link to="/login" className={`${linkClass} mt-4 inline-block text-sm`}>
        Go to sign in
      </Link>
    </AuthLayout>
  );
}
