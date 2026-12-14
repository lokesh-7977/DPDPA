import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { Card, linkClass } from "../../../components/ui/index.ts";
import { ConsentsView, GrantConsentButton } from "../../../features/consent/components/consents.tsx";
import { PrincipalView } from "../../../features/consent/components/principals.tsx";
import { consentListQueryOptions, principalQueryOptions, purposesQueryOptions } from "../../../queries/consent/index.ts";

export const Route = createFileRoute("/_authenticated/principals/$principalId")({
  loader: async ({ context, params }) => {
    if (!context.orgId) return;
    await Promise.all([
      context.queryClient.ensureQueryData(principalQueryOptions(context.orgId, params.principalId)),
      context.queryClient.ensureQueryData(purposesQueryOptions(context.orgId)),
      context.queryClient.ensureQueryData(
        consentListQueryOptions(context.orgId, { principalId: params.principalId, limit: 100 }),
      ),
    ]);
  },
  head: () => ({ meta: [{ title: "Data Principal · DPDPA" }] }),
  component: PrincipalPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      No Data Principal with this id in this organization.{" "}
      <Link to="/principals" className={linkClass}>
        Back
      </Link>
    </div>
  ),
});

function PrincipalPage() {
  const { principalId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <div className="flex flex-col gap-5">
      <Link to="/principals" className={`${linkClass} text-sm`}>
        ← Data Principals
      </Link>
      <PrincipalView orgId={orgId} principalId={principalId} />
      <Card>
        <Card.Header className="flex flex-row items-center justify-between">
          <Card.Title>Consents</Card.Title>
          <GrantConsentButton orgId={orgId} principalId={principalId} />
        </Card.Header>
        <Card.Content>
          <PrincipalConsents orgId={orgId} principalId={principalId} />
        </Card.Content>
      </Card>
    </div>
  );
}

function PrincipalConsents({ orgId, principalId }: { orgId: string; principalId: string }) {
  return <ConsentsView orgId={orgId} search={{ principalId, limit: 100 }} embedded />;
}
