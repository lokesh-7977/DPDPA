import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { RopaRegisters } from "../../../features/ropa/components/ropa.tsx";
import { registersQueryOptions } from "../../../queries/ropa/index.ts";

export const Route = createFileRoute("/_authenticated/ropa/registers")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(registersQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "ROPA registers · DPDPA" }] }),
  component: RegistersPage,
});

function RegistersPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/ropa" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Records of processing
      </Link>
      <PageHeader title="Registers" description="Personal data categories, recipients (processors etc.) and systems used by activities." />
      <RopaRegisters orgId={orgId} />
    </>
  );
}
