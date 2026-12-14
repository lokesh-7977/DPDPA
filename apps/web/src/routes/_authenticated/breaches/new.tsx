import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { ReportBreachForm } from "../../../features/breaches/components/report-breach-form.tsx";

export const Route = createFileRoute("/_authenticated/breaches/new")({
  head: () => ({ meta: [{ title: "Register breach · DPDPA" }] }),
  component: NewBreachPage,
});

function NewBreachPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader title="Register a breach" description="Facts can be completed later; the Board clock starts at the aware time." />
      <ReportBreachForm orgId={orgId} />
    </>
  );
}
