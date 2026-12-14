import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { WebsiteView } from "../../../features/websites/components/websites.tsx";
import { websiteQueryOptions } from "../../../queries/websites/index.ts";

export const Route = createFileRoute("/_authenticated/websites/$domainId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(websiteQueryOptions(context.orgId, params.domainId));
  },
  head: () => ({ meta: [{ title: "Website · DPDPA" }] }),
  component: WebsitePage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Website not found.{" "}
      <Link to="/websites" className={linkClass}>
        Back to websites
      </Link>
    </div>
  ),
});

function WebsitePage() {
  const { domainId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/websites" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Websites
      </Link>
      <WebsiteView orgId={orgId} domainId={domainId} />
    </>
  );
}
