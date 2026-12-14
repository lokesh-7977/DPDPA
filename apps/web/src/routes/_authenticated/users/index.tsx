import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PendingInvitations } from "../../../features/admin/components/admin.tsx";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { Card } from "../../../components/ui/index.ts";
import { InviteMemberForm } from "../../../features/users/components/invite-member-form.tsx";
import { MembersTable } from "../../../features/users/components/members-table.tsx";
import { useCanManageMembers } from "../../../features/users/hooks/index.ts";
import { usersQueryOptions } from "../../../queries/users/options.ts";

export const Route = createFileRoute("/_authenticated/users/")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(usersQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "Members · DPDPA" }] }),
  component: UsersPage,
});

function UsersPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const canManage = useCanManageMembers();
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <PageHeader title="Members" description="People with access to this organization" />
      <div className="grid gap-6">
        {canManage ? (
          <Card>
            <Card.Header>
              <Card.Title>Invite a member</Card.Title>
            </Card.Header>
            <Card.Content>
              <InviteMemberForm orgId={orgId} />
            </Card.Content>
          </Card>
        ) : null}
        <MembersTable orgId={orgId} />
        {canManage ? (
          <Suspense fallback={null}>
            <PendingInvitations orgId={orgId} />
          </Suspense>
        ) : null}
      </div>
    </>
  );
}
