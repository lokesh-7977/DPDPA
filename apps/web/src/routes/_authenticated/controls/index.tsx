import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { buttonVariants } from "../../../components/ui/index.ts";
import { ControlList } from "../../../features/controls/components/control-list.tsx";
import { ControlListSearch } from "../../../features/controls/schemas/index.ts";
import { controlListQueryOptions } from "../../../queries/controls/index.ts";

export const Route = createFileRoute("/_authenticated/controls/")({
  validateSearch: ControlListSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(controlListQueryOptions(context.orgId, deps));
  },
  head: () => ({ meta: [{ title: "Controls · DPDPA" }] }),
  component: ControlsPage,
});

function ControlsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const search = Route.useSearch();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Controls"
        description="Live status per control: accepted evidence plus automatic checks over your records and scans."
        actions={
          <Link to="/controls/backlog" className={buttonVariants({ variant: "outline", size: "sm" })}>
            What to evidence next
          </Link>
        }
      />
      <ControlList orgId={orgId} search={search} />
    </>
  );
}
