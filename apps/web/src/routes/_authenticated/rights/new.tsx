import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { StaffIntakeForm } from "../../../features/rights/components/staff-intake-form.tsx";

export const Route = createFileRoute("/_authenticated/rights/new")({
  head: () => ({ meta: [{ title: "Record a request · DPDPA" }] }),
  component: NewRightsPage,
});

function NewRightsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader title="Record a request" description="For requests received by phone, letter or in person." />
      <StaffIntakeForm orgId={orgId} />
    </>
  );
}
