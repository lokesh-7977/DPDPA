import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { CreatePrincipalButton, PrincipalLookup } from "../../../features/consent/components/principals.tsx";

export const Route = createFileRoute("/_authenticated/principals/")({
  head: () => ({ meta: [{ title: "Data Principals · DPDPA" }] }),
  component: PrincipalsPage,
});

function PrincipalsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Data Principals"
        description="People whose data you process. Customer systems add them through the API; open one by id."
        actions={<CreatePrincipalButton orgId={orgId} />}
      />
      <PrincipalLookup />
    </>
  );
}
