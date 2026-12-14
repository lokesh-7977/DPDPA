import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { QuestionnaireView } from "../../../features/sharing/components/questionnaires.tsx";
import { questionnaireQueryOptions } from "../../../queries/sharing/index.ts";

export const Route = createFileRoute("/_authenticated/questionnaires/$questionnaireId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(questionnaireQueryOptions(context.orgId, params.questionnaireId));
  },
  head: () => ({ meta: [{ title: "Questionnaire · DPDPA" }] }),
  component: QuestionnairePage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Questionnaire not found.{" "}
      <Link to="/questionnaires" className={linkClass}>
        Back to questionnaires
      </Link>
    </div>
  ),
});

function QuestionnairePage() {
  const { questionnaireId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/questionnaires" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Questionnaires
      </Link>
      <QuestionnaireView orgId={orgId} questionnaireId={questionnaireId} />
    </>
  );
}
