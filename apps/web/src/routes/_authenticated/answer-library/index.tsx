import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { AnswerLibrary } from "../../../features/sharing/components/questionnaires.tsx";
import { answersQueryOptions } from "../../../queries/sharing/index.ts";

export const Route = createFileRoute("/_authenticated/answer-library/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(answersQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Answer library · DPDPA" }] }),
  component: AnswerLibraryPage,
});

function AnswerLibraryPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader title="Answer library" description="Approved answers reused to pre-fill security and privacy questionnaires." />
      <AnswerLibrary orgId={orgId} />
    </>
  );
}
