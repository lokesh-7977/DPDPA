import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { AssessmentTable, FreezeButton } from "../../../features/assessments/components/assessments.tsx";
import { assessmentListQueryOptions } from "../../../queries/assessments/index.ts";

export const Route = createFileRoute("/_authenticated/assessments/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(assessmentListQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Assessments · DPDPA" }] }),
  component: AssessmentsPage,
});

function AssessmentsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Assessments"
        description="Frozen, immutable snapshots of the compliance score with a PDF report and evidence pack."
        actions={<FreezeButton orgId={orgId} />}
      />
      <AssessmentTable orgId={orgId} />
    </>
  );
}
