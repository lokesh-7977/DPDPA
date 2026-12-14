import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { StatusChip } from "../../../components/data/index.tsx";
import {
  Button,
  Card,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatNumber } from "../../../lib/formatters/index.ts";
import { UuidSchema } from "../../../lib/validation/index.ts";
import {
  addAffectedMutationOptions,
  approvePrincipalNoticeMutationOptions,
} from "../../../mutations/breaches/index.ts";
import { affectedQueryOptions, principalNoticeQueryOptions } from "../../../queries/breaches/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { parseIdList } from "../schemas/index.ts";

const NOTICE_TONES = { sent: "success", pending: "warning", failed: "danger", no_contact: "default" } as const;

/** Affected Data Principals and the r.7(1) notice to them. Ids and statuses only, no contacts. */
export function PrincipalsPanel({ orgId, breachId, frozen }: { orgId: string; breachId: string; frozen: boolean }) {
  const { data } = useSuspenseQuery(affectedQueryOptions(orgId, breachId));
  const canWrite = useCan("data.write");
  const c = data.counts;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-6 text-sm">
        <span><strong className="tabular-nums">{formatNumber(data.principals.length)}</strong> affected</span>
        <span className="text-success"><strong className="tabular-nums">{c.notified}</strong> notified</span>
        <span className="text-warning"><strong className="tabular-nums">{c.pending}</strong> pending</span>
        <span className="text-danger"><strong className="tabular-nums">{c.failed}</strong> failed</span>
        <span className="text-muted"><strong className="tabular-nums">{c.noContact}</strong> no contact</span>
      </div>
      {canWrite && !frozen ? <AddPrincipals orgId={orgId} breachId={breachId} /> : null}
      {data.principals.length > 0 ? (
        <>
          <NoticeCard orgId={orgId} breachId={breachId} />
          <ul className="flex max-h-80 flex-col divide-y divide-separator overflow-auto rounded-lg border border-border text-sm">
            {data.principals.map((p) => (
              <li key={p.principalId} className="flex items-center justify-between gap-3 px-3 py-2">
                <code className="truncate text-xs">{p.principalId}</code>
                <StatusChip status={p.noticeStatus} tones={NOTICE_TONES} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function AddPrincipals({ orgId, breachId }: { orgId: string; breachId: string }) {
  const add = useMutation(addAffectedMutationOptions(orgId, breachId));
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const ids = parseIdList(String(new FormData(formEl).get("ids") ?? ""));
    const bad = ids.filter((id) => !UuidSchema.safeParse(id).success);
    if (ids.length === 0 || bad.length || ids.length > 1000) {
      setErrors({
        ids: ids.length === 0 ? "Add at least one principal id" : bad.length ? `Not ids: ${bad.slice(0, 3).join(", ")}` : "At most 1,000 per batch",
      });
      return;
    }
    setErrors({});
    add.mutate({ principalIds: ids }, { onSuccess: () => formEl.reset() });
  }

  return (
    <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-2">
      <FormMessage
        error={add.isError ? toErrorMessage(add.error) : null}
        success={add.data ? `${add.data.added} added` : null}
      />
      <TextField name="ids" fullWidth>
        <Label>Add affected principals</Label>
        <TextArea rows={3} className="font-mono text-xs" />
        <Description>Data Principal ids, one per line (up to 1,000 per batch).</Description>
        <FieldError />
      </TextField>
      <Button type="submit" size="sm" variant="outline" isPending={add.isPending} className="self-start">
        Add
      </Button>
    </Form>
  );
}

function NoticeCard({ orgId, breachId }: { orgId: string; breachId: string }) {
  const canApprove = useCan("data.approve");
  const [open, setOpen] = useState(false);
  const draft = useQuery({ ...principalNoticeQueryOptions(orgId, breachId), enabled: open });
  const approve = useMutation(approvePrincipalNoticeMutationOptions(orgId, breachId));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    approve.mutate({
      subject: String(form.get("subject") ?? "").trim(),
      body: String(form.get("body") ?? "").trim(),
    });
  }

  return (
    <Card variant="secondary">
      <Card.Header>
        <Card.Title>Notice to Data Principals (r.7(1))</Card.Title>
        <Card.Description>Once approved, the text is fixed and sent in batches to everyone affected.</Card.Description>
      </Card.Header>
      <Card.Content>
        {!open ? (
          <Button size="sm" variant="outline" onPress={() => setOpen(true)}>
            {canApprove ? "Review notice" : "View notice"}
          </Button>
        ) : draft.isPending ? (
          <Spinner size="sm" aria-label="Loading notice" />
        ) : draft.isError ? (
          <FormMessage error={toErrorMessage(draft.error)} />
        ) : (
          <Form onSubmit={onSubmit} className="flex flex-col gap-3">
            <FormMessage
              error={approve.isError ? toErrorMessage(approve.error) : null}
              success={approve.data ? `Queued for ${approve.data.queued} principals` : null}
            />
            <TextField name="subject" defaultValue={draft.data.subject} isReadOnly={draft.data.approved || !canApprove} fullWidth>
              <Label>Subject</Label>
              <Input maxLength={200} />
            </TextField>
            <TextField name="body" defaultValue={draft.data.body} isReadOnly={draft.data.approved || !canApprove} fullWidth>
              <Label>Text</Label>
              <TextArea rows={12} />
            </TextField>
            {canApprove ? (
              <Button type="submit" variant="primary" isPending={approve.isPending} className="self-start">
                {draft.data.approved ? "Send to newly added principals" : "Approve and send"}
              </Button>
            ) : null}
          </Form>
        )}
      </Card.Content>
    </Card>
  );
}
