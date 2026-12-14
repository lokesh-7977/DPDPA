import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { ImportQuestionnaireButton, QuestionnaireTable } from "../../../features/sharing/components/questionnaires.tsx";
import { PagingSearch } from "../../../lib/paging.ts";
import { questionnairesQueryOptions } from "../../../queries/sharing/index.ts";

export const Route = createFileRoute("/_authenticated/questionnaires/")({
  validateSearch: PagingSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(questionnairesQueryOptions(context.orgId, deps));
  },
  head: () => ({ meta: [{ title: "Questionnaires · DPDPA" }] }),
  component: QuestionnairesPage,
});

function QuestionnairesPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const paging = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Questionnaires"
        description="Customer due-diligence questionnaires, pre-filled from your approved answer library."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/answer-library" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Answer library
            </Link>
            <ImportQuestionnaireButton orgId={orgId} />
          </div>
        }
      />
      <QuestionnaireTable orgId={orgId} paging={paging} />
    </>
  );
}
