import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { ConfirmButton, DataTable, FormModal, StatusChip, type Column } from "../../../components/data/index.tsx";
import { EnumSelect, fd, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import { ORG_ROLES } from "../../../lib/validation/index.ts";
import { completeAccessReviewMutation, decideAccessItemMutation, startAccessReviewMutation } from "../../../mutations/workforce/index.ts";
import { accessReviewQueryOptions, accessReviewsQueryOptions } from "../../../queries/workforce/index.ts";
import type { getAccessReview, listAccessReviews } from "../../../server/functions/workforce/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { useAuthUserId } from "../../auth/hooks/use-session.ts";
import { DECISION_LABEL, decisionOptions, type AccessDecision } from "../utils/workforce.ts";

type ReviewRow = Awaited<ReturnType<typeof listAccessReviews>>[number];
type Item = Awaited<ReturnType<typeof getAccessReview>>["items"][number];
const STATUS_TONES = { open: "warning", completed: "success" } as const;
const DECISION_TONES = { keep: "success", change_role: "accent", remove: "danger", revoke: "danger" } as const;

export function AccessReviewTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(accessReviewsQueryOptions(orgId));
  const columns: Column<ReviewRow>[] = [
    {
      key: "started",
      header: "Review",
      cell: (r) => (
        <Link to="/access-reviews/$reviewId" params={{ reviewId: r.id }} className="font-medium hover:underline">
          Started {formatDate(r.startedAt)}
        </Link>
      ),
    },
    { key: "status", header: "Status", cell: (r) => <StatusChip status={r.status} tones={STATUS_TONES} /> },
    { key: "due", header: "Due", cell: (r) => formatDate(r.dueDate) },
    {
      key: "summary",
      header: "Outcome",
      cell: (r) =>
        r.summary
          ? `${r.summary.kept} kept · ${r.summary.rolesChanged} role changes · ${r.summary.removed} removed · ${r.summary.keysRevoked} keys revoked${r.summary.skipped ? ` · ${r.summary.skipped} skipped` : ""}`
          : "—",
    },
  ];
  return <DataTable rows={data} columns={columns} rowKey={(r) => r.id} empty="No access reviews yet" caption="Access reviews" />;
}

export function StartAccessReviewButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const start = useMutation(startAccessReviewMutation(orgId));
  if (!useCan("members.manage")) return null;
  return (
    <FormModal title="Start an access review" triggerLabel="Start review">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            start.mutate(fd(new FormData(e.currentTarget), "dueDate") || null, {
              onSuccess: ({ id }) => {
                close();
                void router.navigate({ to: "/access-reviews/$reviewId", params: { reviewId: id } });
              },
            });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={start.isError ? toErrorMessage(start.error) : null} />
          <p className="text-sm text-muted">Takes a snapshot of every member and active API key to decide on.</p>
          <TextField name="dueDate" type="date" fullWidth>
            <Label>Due date</Label>
            <Input />
            <Description>Defaults to 30 days.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={start.isPending}>
            Start
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function AccessReviewView({ orgId, reviewId }: { orgId: string; reviewId: string }) {
  const { data } = useSuspenseQuery(accessReviewQueryOptions(orgId, reviewId));
  const meId = useAuthUserId();
  const canManage = useCan("members.manage");
  const open = data.review.status === "open";
  const complete = useMutation(completeAccessReviewMutation(orgId, reviewId));
  const undecided = data.items.filter((i) => !i.decision).length;

  const columns: Column<Item>[] = [
    {
      key: "who",
      header: "Access",
      cell: (i) =>
        i.kind === "member" ? (
          <span>
            <span className="font-medium">{i.name ?? "Member"}</span>
            {i.email ? <span className="block text-xs text-muted">{i.email}</span> : null}
          </span>
        ) : (
          <span>
            <span className="font-medium">API key: {i.keyName}</span>
            <span className="block text-xs text-muted">{(i.keyScopes ?? []).join(", ")}</span>
          </span>
        ),
    },
    { key: "role", header: "Role at start", cell: (i) => (i.roleAtStart ? humanize(i.roleAtStart) : "—") },
    {
      key: "decision",
      header: "Decision",
      cell: (i) =>
        i.decision ? (
          <StatusChip
            status={i.decision}
            tones={DECISION_TONES}
            label={`${DECISION_LABEL[i.decision]}${i.decision === "change_role" && i.newRole ? ` → ${humanize(i.newRole)}` : ""}`}
          />
        ) : (
          <span className="text-muted">Not decided</span>
        ),
    },
    ...(open && canManage
      ? [{ key: "act", header: "", cell: (i: Item) => <DecideButton orgId={orgId} reviewId={reviewId} item={i} meId={meId} /> }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Access review · {formatDate(data.review.startedAt)}</h1>
          <StatusChip status={data.review.status} tones={STATUS_TONES} />
          {data.overdue ? <StatusChip status="overdue" tones={{ overdue: "danger" }} label="Overdue" /> : null}
        </div>
        <p className="text-sm text-muted">
          Due {formatDate(data.review.dueDate)}
          {data.review.completedAt ? ` · completed ${formatDate(data.review.completedAt)}` : ""}
        </p>
        <FormMessage error={complete.isError ? toErrorMessage(complete.error) : null} />
        {open && canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <ConfirmButton
              label="Complete and apply"
              confirmLabel={`Apply ${data.items.length - undecided} decisions`}
              variant="primary"
              isPending={complete.isPending}
              onConfirm={() => complete.mutate()}
            />
            {undecided ? <span className="text-xs text-muted">{undecided} items still undecided.</span> : null}
          </div>
        ) : null}
      </header>
      <Section title="Members and API keys">
        <DataTable rows={data.items} columns={columns} rowKey={(i) => i.id} empty="Nothing to review" caption="Review items" />
      </Section>
    </div>
  );
}

function DecideButton({ orgId, reviewId, item, meId }: { orgId: string; reviewId: string; item: Item; meId: string | null }) {
  const decide = useMutation(decideAccessItemMutation(orgId, reviewId));
  const options = decisionOptions(item, meId);
  const roles = ORG_ROLES.filter((r) => r !== item.roleAtStart);
  return (
    <FormModal title="Decide" triggerLabel={item.decision ? "Change" : "Decide"} triggerVariant="outline">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const decision = fd(f, "decision") as AccessDecision;
            decide.mutate(
              { itemId: item.id, decision, newRole: decision === "change_role" ? (fd(f, "newRole") as (typeof ORG_ROLES)[number]) : null },
              { onSuccess: close },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={decide.isError ? toErrorMessage(decide.error) : null} />
          {options.length === 1 && item.kind === "member" ? (
            <p className="text-sm text-muted">This is your own access: another admin decides changes to it.</p>
          ) : null}
          <EnumSelect name="decision" label="Decision" options={options} optionLabel={(d) => DECISION_LABEL[d as AccessDecision]} defaultValue={item.decision ?? "keep"} />
          {options.includes("change_role") ? (
            <EnumSelect name="newRole" label="New role (for a role change)" options={roles} defaultValue={item.newRole ?? roles[0]} />
          ) : null}
          <Button type="submit" variant="primary" isPending={decide.isPending}>
            Save
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
