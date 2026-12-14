import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { GithubView } from "../../../features/integrations/components/integrations.tsx";
import { githubQueryOptions } from "../../../queries/integrations/index.ts";

export const Route = createFileRoute("/_authenticated/integrations/github")({
  validateSearch: z.object({ github: z.enum(["connected", "updated", "failed", "unavailable"]).optional().catch(undefined) }),
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(githubQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "GitHub App · DPDPA" }] }),
  component: GithubPage,
});

function GithubPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const { github } = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/integrations" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Integrations
      </Link>
      <PageHeader title="GitHub App" description="Managed HoundDog scans of your repositories' default branch, on every push." />
      <GithubView orgId={orgId} notice={github} />
    </>
  );
}
