import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../../components/shared/index.tsx";
import { linkClass } from "../../../../components/ui/index.ts";
import { WebScanView } from "../../../../features/websites/components/websites.tsx";
import { webScanQueryOptions } from "../../../../queries/websites/index.ts";

export const Route = createFileRoute("/_authenticated/websites/scans/$scanId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(webScanQueryOptions(context.orgId, params.scanId));
  },
  head: () => ({ meta: [{ title: "Website scan · DPDPA" }] }),
  component: ScanPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Scan not found.{" "}
      <Link to="/websites" className={linkClass}>
        Back to websites
      </Link>
    </div>
  ),
});

function ScanPage() {
  const { scanId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/websites" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Websites
      </Link>
      <WebScanView orgId={orgId} scanId={scanId} />
    </>
  );
}
