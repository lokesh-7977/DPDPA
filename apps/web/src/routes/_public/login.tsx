import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AuthLayout } from "../../components/layouts/auth-layout.tsx";
import { LoginForm } from "../../features/auth/components/login-form.tsx";
import { redirectIfSignedIn } from "../../integrations/auth/index.ts";
import { safeRedirectPath } from "../../lib/validation/index.ts";

const SearchSchema = z.object({ redirect: z.string().max(2000).optional().catch(undefined) });

export const Route = createFileRoute("/_public/login")({
  validateSearch: SearchSchema,
  beforeLoad: ({ context, search }) =>
    redirectIfSignedIn(context.queryClient, safeRedirectPath(search.redirect)),
  head: () => ({ meta: [{ title: "Sign in · DPDPA" }] }),
  component: LoginPage,
});

function LoginPage() {
  const redirectTo = Route.useSearch({ select: (s) => safeRedirectPath(s.redirect) });
  return (
    <AuthLayout title="Sign in">
      <LoginForm redirectTo={redirectTo} />
    </AuthLayout>
  );
}
