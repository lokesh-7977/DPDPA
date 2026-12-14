import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { ConnectButtons, IntegrationTable } from "../../../features/integrations/components/integrations.tsx";
import { integrationsQueryOptions } from "../../../queries/integrations/index.ts";

export const Route = createFileRoute("/_authenticated/integrations/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(integrationsQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Integrations · DPDPA" }] }),
  component: IntegrationsPage,
});

function IntegrationsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Integrations"
        description="Read-only cloud connections: data stores, their safeguards and where they are hosted."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/integrations/github" search={{}} className={buttonVariants({ variant: "outline", size: "sm" })}>
              GitHub App
            </Link>
            <ConnectButtons orgId={orgId} />
          </div>
        }
      />
      <IntegrationTable orgId={orgId} />
    </>
  );
}
