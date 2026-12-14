import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { memo, useState } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { EmptyState } from "../../../components/shared/index.tsx";
import { Button, Card } from "../../../components/ui/index.ts";
import { ROLE_LABELS } from "../../../lib/constants/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import { cn } from "../../../lib/utils/cn.ts";
import {
  deleteUserMutationOptions,
  updateUserMutationOptions,
} from "../../../mutations/users/options.ts";
import { useTableDensity } from "../../../stores/preferences.store.ts";
import type { Member } from "../../../types/api.ts";
import { useAuthUserId } from "../../auth/hooks/use-session.ts";
import { useCanManageMembers, useMembers } from "../hooks/index.ts";
import { RoleSelect } from "./role-select.tsx";

export function MembersTable({ orgId }: { orgId: string }) {
  const members = useMembers(orgId);
  const canManage = useCanManageMembers();
  const selfId = useAuthUserId();
  const density = useTableDensity();
  // One mutation per table (not per row): rows stay cheap; failures are shown once.
  const updateRole = useMutation(updateUserMutationOptions());
  const remove = useMutation(deleteUserMutationOptions());

  if (members.length === 0) return <EmptyState title="No members yet" />;

  const error = updateRole.error ?? remove.error;
  return (
    <div className="flex flex-col gap-3">
      <FormMessage error={error ? toErrorMessage(error) : null} />
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-secondary text-xs uppercase text-muted">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">Name</th>
              <th scope="col" className="px-4 py-2 font-medium">Role</th>
              <th scope="col" className="px-4 py-2 font-medium">Joined</th>
              {canManage ? (
                <th scope="col" className="px-4 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <MemberRow
                key={m.userId}
                member={m}
                compact={density === "compact"}
                canManage={canManage && m.userId !== selfId}
                showActions={canManage}
                onRoleChange={(role) => updateRole.mutate({ orgId, userId: m.userId, role })}
                onRemove={() => remove.mutate({ orgId, userId: m.userId })}
              />
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/**
 * Memoized on `member` (structurally shared by Query, so unchanged members keep their reference)
 * and booleans. Callbacks are compared out: they only close over ids.
 */
const MemberRow = memo(
  function MemberRow({
    member,
    compact,
    canManage,
    showActions,
    onRoleChange,
    onRemove,
  }: {
    member: Member;
    compact: boolean;
    canManage: boolean;
    showActions: boolean;
    onRoleChange: (role: Member["role"]) => void;
    onRemove: () => void;
  }) {
    // Two-step remove instead of window.confirm (blocking dialogs hurt UX and automation).
    const [confirming, setConfirming] = useState(false);
    const cell = cn("px-4", compact ? "py-1.5" : "py-3");
    return (
      <tr className="border-t border-border">
        <td className={cell}>
          <Link
            to="/users/$userId"
            params={{ userId: member.userId }}
            className="font-medium hover:underline"
          >
            {member.name}
          </Link>
          <div className="text-xs text-muted">{member.email}</div>
        </td>
        <td className={cell}>
          {canManage ? (
            <RoleSelect
              label={`Role of ${member.name}`}
              value={member.role}
              className="w-52"
              onChange={(role) => {
                if (role !== member.role) onRoleChange(role);
              }}
            />
          ) : (
            ROLE_LABELS[member.role]
          )}
        </td>
        <td className={cell}>{formatDate(member.joinedAt)}</td>
        {showActions ? (
          <td className={cn(cell, "text-right")}>
            {canManage ? (
              confirming ? (
                <span className="inline-flex gap-2">
                  <Button size="sm" variant="danger" onPress={onRemove}>
                    Confirm remove
                  </Button>
                  <Button size="sm" variant="ghost" onPress={() => setConfirming(false)}>
                    Cancel
                  </Button>
                </span>
              ) : (
                <Button size="sm" variant="outline" onPress={() => setConfirming(true)}>
                  Remove
                </Button>
              )
            ) : null}
          </td>
        ) : null}
      </tr>
    );
  },
  (prev, next) =>
    prev.member === next.member &&
    prev.compact === next.compact &&
    prev.canManage === next.canManage &&
    prev.showActions === next.showActions,
);
