import { createFileRoute } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { AccessReviewTable, StartAccessReviewButton } from "../../../features/workforce/components/access-reviews.tsx";
import { accessReviewsQueryOptions } from "../../../queries/workforce/index.ts";

export const Route = createFileRoute("/_authenticated/access-reviews/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(accessReviewsQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Access reviews · DPDPA" }] }),
  component: AccessReviewsPage,
});

function AccessReviewsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Access reviews"
        description="Check every member's role and every API key; completing a review applies the decisions."
        actions={<StartAccessReviewButton orgId={orgId} />}
      />
      <AccessReviewTable orgId={orgId} />
    </>
  );
}
