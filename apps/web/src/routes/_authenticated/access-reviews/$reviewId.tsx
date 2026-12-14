import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { AccessReviewView } from "../../../features/workforce/components/access-reviews.tsx";
import { accessReviewQueryOptions } from "../../../queries/workforce/index.ts";

export const Route = createFileRoute("/_authenticated/access-reviews/$reviewId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(accessReviewQueryOptions(context.orgId, params.reviewId));
  },
  head: () => ({ meta: [{ title: "Access review · DPDPA" }] }),
  component: AccessReviewPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Review not found.{" "}
      <Link to="/access-reviews" className={linkClass}>
        Back to access reviews
      </Link>
    </div>
  ),
});

function AccessReviewPage() {
  const { reviewId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/access-reviews" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Access reviews
      </Link>
      <AccessReviewView orgId={orgId} reviewId={reviewId} />
    </>
  );
}
