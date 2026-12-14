import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { CreateDpiaButton, DpiaTable, SdfStatus } from "../../../features/risks/components/dpia.tsx";
import { dpiaListQueryOptions } from "../../../queries/risks/index.ts";

export const Route = createFileRoute("/_authenticated/dpia/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(dpiaListQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "DPIA · DPDPA" }] }),
  component: DpiaPage,
});

function DpiaPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Data Protection Impact Assessments"
        description="Risks of processing activities, scored and mitigated, reviewed and approved with immutable versions."
        actions={<CreateDpiaButton orgId={orgId} />}
      />
      <SdfStatus orgId={orgId} />
      <DpiaTable orgId={orgId} />
    </>
  );
}
