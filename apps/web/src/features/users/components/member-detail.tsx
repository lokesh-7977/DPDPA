import { Link } from "@tanstack/react-router";
import { EmptyState } from "../../../components/shared/index.tsx";
import { Card, linkClass } from "../../../components/ui/index.ts";
import { ROLE_LABELS } from "../../../lib/constants/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import { useMember } from "../hooks/index.ts";

export function MemberDetail({ orgId, userId }: { orgId: string; userId: string }) {
  const member = useMember(orgId, userId);
  if (!member) {
    return (
      <EmptyState title="Not a member">
        <Link to="/users" className={linkClass}>
          Back to members
        </Link>
      </EmptyState>
    );
  }
  return (
    <Card>
      <Card.Header>
        <Card.Title>{member.name}</Card.Title>
      </Card.Header>
      <Card.Content>
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          <dt className="text-muted">Email</dt>
          <dd>{member.email}</dd>
          <dt className="text-muted">Role</dt>
          <dd>{ROLE_LABELS[member.role]}</dd>
          <dt className="text-muted">Joined</dt>
          <dd>{formatDate(member.joinedAt)}</dd>
        </dl>
      </Card.Content>
    </Card>
  );
}
