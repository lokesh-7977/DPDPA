import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { VendorView } from "../../../features/records/components/vendors.tsx";
import { vendorQueryOptions } from "../../../queries/records/index.ts";

export const Route = createFileRoute("/_authenticated/vendors/$recipientId")({
  loader: async ({ context, params }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(vendorQueryOptions(context.orgId, params.recipientId));
  },
  head: () => ({ meta: [{ title: "Processor · DPDPA" }] }),
  component: VendorPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Processor not found.{" "}
      <Link to="/vendors" className={linkClass}>
        Back to processors
      </Link>
    </div>
  ),
});

function VendorPage() {
  const { recipientId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/vendors" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Processors
      </Link>
      <VendorView orgId={orgId} recipientId={recipientId} />
    </>
  );
}
