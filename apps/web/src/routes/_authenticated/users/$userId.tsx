import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { MemberDetail } from "../../../features/users/components/member-detail.tsx";
import { usersQueryOptions } from "../../../queries/users/options.ts";

export const Route = createFileRoute("/_authenticated/users/$userId")({
  // Same cache entry as the list: coming from /users this resolves instantly, with no request.
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(usersQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Member · DPDPA" }] }),
  component: UserPage,
});

function UserPage() {
  const { userId } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader
        title="Member"
        actions={
          <Link to="/users" className={`${linkClass} text-sm`}>
            All members
          </Link>
        }
      />
      <MemberDetail orgId={orgId} userId={userId} />
    </>
  );
}
