import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { KeyValue, TextBlock } from "../../../components/data/index.tsx";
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
import { formatDateTime } from "../../../lib/formatters/index.ts";
import { relativeTo } from "../../../lib/time.ts";
import {
  extendBoardMutationOptions,
  recordBoardNoticeMutationOptions,
} from "../../../mutations/breaches/index.ts";
import { boardDraftQueryOptions } from "../../../queries/breaches/index.ts";
import type { BreachDetail } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { BOARD_KIND_LABEL } from "../constants/index.ts";

type Kind = "initial" | "report";

/** Board notices (r.7(2)): drafted from the facts, recorded verbatim once sent. */
export function BoardPanel({ orgId, detail, now }: { orgId: string; detail: BreachDetail; now: string }) {
  const { breach, notices } = detail;
  const due = breach.boardExtendedUntil ?? breach.boardReportDueAt;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Detailed report {breach.boardReportSentAt ? "sent" : breach.boardReportOverdue ? "overdue, was due" : "due"}{" "}
        {breach.boardReportSentAt ? formatDateTime(breach.boardReportSentAt) : relativeTo(due, now)}
        {breach.boardExtendedUntil ? " (extended by the Board)" : ""}.
      </p>
      {(["initial", "report"] as const).map((kind) => (
        <NoticeCard
          key={kind}
          orgId={orgId}
          breachId={breach.id}
          kind={kind}
          recorded={notices.find((n) => n.kind === kind) ?? null}
          frozen={breach.status === "dismissed"}
        />
      ))}
      {!breach.boardReportSentAt && breach.status !== "dismissed" ? (
        <ExtensionCard orgId={orgId} breachId={breach.id} />
      ) : null}
    </div>
  );
}

function NoticeCard({
  orgId,
  breachId,
  kind,
  recorded,
  frozen,
}: {
  orgId: string;
  breachId: string;
  kind: Kind;
  recorded: BreachDetail["notices"][number] | null;
  frozen: boolean;
}) {
  const canApprove = useCan("data.approve");
  const [open, setOpen] = useState(false);
  // Fetched only once the DPO asks for it (drafts are rebuilt from the current facts).
  const draft = useQuery({ ...boardDraftQueryOptions(orgId, breachId, kind), enabled: open });
  const record = useMutation(recordBoardNoticeMutationOptions(orgId, breachId));
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = String(form.get("body") ?? "").trim();
    if (!body) {
      setErrors({ body: "Paste the exact text sent to the Board" });
      return;
    }
    setErrors({});
    const sentAt = String(form.get("sentAt") ?? "");
    const boardReference = String(form.get("boardReference") ?? "").trim();
    record.mutate(
      { kind, body, ...(sentAt ? { sentAt } : {}), boardReference: boardReference || null },
      { onSuccess: () => setOpen(false) },
    );
  }

  return (
    <Card>
      <Card.Header>
        <Card.Title>{BOARD_KIND_LABEL[kind]}</Card.Title>
      </Card.Header>
      <Card.Content>
        {recorded ? (
          <div className="flex flex-col gap-3">
            <KeyValue
              items={[
                ["Sent", formatDateTime(recorded.sentAt)],
                ["Board reference", recorded.boardReference],
              ]}
            />
            <TextBlock text={recorded.body} className="rounded-lg bg-surface-secondary p-3 text-sm" />
          </div>
        ) : !canApprove || frozen ? (
          <p className="text-sm text-muted">Not recorded yet.</p>
        ) : !open ? (
          <Button size="sm" variant="outline" onPress={() => setOpen(true)}>
            Prepare from facts
          </Button>
        ) : draft.isPending ? (
          <Spinner size="sm" aria-label="Preparing draft" />
        ) : draft.isError ? (
          <FormMessage error={toErrorMessage(draft.error)} />
        ) : (
          <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-3">
            <FormMessage error={record.isError ? toErrorMessage(record.error) : null} />
            <TextField name="body" defaultValue={draft.data.body} isRequired fullWidth>
              <Label>Text sent to the Board</Label>
              <TextArea rows={14} className="font-mono text-xs" />
              <Description>Edit to match exactly what you send. Recorded text cannot be changed.</Description>
              <FieldError />
            </TextField>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField name="sentAt" type="datetime-local" fullWidth>
                <Label>Sent at</Label>
                <Input />
                <Description>Empty = now</Description>
              </TextField>
              <TextField name="boardReference" fullWidth>
                <Label>Board reference</Label>
                <Input maxLength={200} />
              </TextField>
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" isPending={record.isPending}>
                Record as sent
              </Button>
              <Button variant="ghost" onPress={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </Form>
        )}
      </Card.Content>
    </Card>
  );
}

function ExtensionCard({ orgId, breachId }: { orgId: string; breachId: string }) {
  const canApprove = useCan("data.approve");
  const extend = useMutation(extendBoardMutationOptions(orgId, breachId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!canApprove) return null;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const extendedUntil = String(form.get("extendedUntil") ?? "");
    const note = String(form.get("note") ?? "").trim();
    const next: Record<string, string> = {};
    if (!extendedUntil) next.extendedUntil = "Enter the new deadline";
    if (!note) next.note = "Record the Board's decision";
    setErrors(next);
    if (Object.keys(next).length) return;
    extend.mutate({ extendedUntil, note }, { onSuccess: () => formEl.reset() });
  }

  return (
    <Card variant="secondary">
      <Card.Header>
        <Card.Title>Board extension</Card.Title>
        <Card.Description>Only when the Board has granted more time for the detailed report.</Card.Description>
      </Card.Header>
      <Card.Content>
        <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-3">
          <FormMessage error={extend.isError ? toErrorMessage(extend.error) : null} />
          <TextField name="extendedUntil" type="datetime-local" isRequired fullWidth>
            <Label>New deadline</Label>
            <Input />
            <FieldError />
          </TextField>
          <TextField name="note" isRequired fullWidth>
            <Label>Board decision</Label>
            <TextArea rows={3} />
            <FieldError />
          </TextField>
          <Button type="submit" variant="outline" isPending={extend.isPending} className="self-start">
            Record extension
          </Button>
        </Form>
      </Card.Content>
    </Card>
  );
}
