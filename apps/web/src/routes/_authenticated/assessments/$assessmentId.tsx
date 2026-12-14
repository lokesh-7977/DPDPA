import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { AssessmentDetailView } from "../../../features/assessments/components/assessments.tsx";
import { assessmentQueryOptions } from "../../../queries/assessments/index.ts";

export const Route = createFileRoute("/_authenticated/assessments/$assessmentId")({
  loader: async ({ context, params }) => {
    if (context.orgId) {
      await context.queryClient.ensureQueryData(assessmentQueryOptions(context.orgId, params.assessmentId));
    }
  },
  head: () => ({ meta: [{ title: "Assessment · DPDPA" }] }),
  component: AssessmentPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Assessment not found.{" "}
      <Link to="/assessments" className={linkClass}>
        Back to assessments
      </Link>
    </div>
  ),
});

function AssessmentPage() {
  const { assessmentId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/assessments" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Assessments
      </Link>
      <AssessmentDetailView orgId={orgId} assessmentId={assessmentId} />
    </>
  );
}
