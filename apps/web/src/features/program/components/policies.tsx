import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { DataTable, FormModal, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Alert,
  Button,
  Card,
  FieldError,
  Form,
  Label,
  Spinner,
  TextArea,
  TextField,
} from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import {
  attestPolicyMutation,
  draftFromProgramMutation,
  movePolicyMutation,
  newPolicyVersionMutation,
  savePolicyMutation,
} from "../../../mutations/program/index.ts";
import { policiesQueryOptions, policyQueryOptions, policyVersionQueryOptions } from "../../../queries/program/index.ts";
import { listPolicies } from "../../../server/functions/program/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { useAuthUserId } from "../../auth/hooks/use-session.ts";
import { findTodoMarkers, policyActions } from "../utils/program.ts";

type PolicyRow = Awaited<ReturnType<typeof listPolicies>>[number];
const VERSION_TONES = { draft: "warning", in_review: "accent", approved: "success", superseded: "default" } as const;

export function PolicyTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(policiesQueryOptions(orgId));
  const columns: Column<PolicyRow>[] = [
    {
      key: "title",
      header: "Policy",
      cell: (r) => (
        <Link to="/policies/$policyId" params={{ policyId: r.policy.id }} className="font-medium hover:underline">
          {r.policy.title}
        </Link>
      ),
    },
    {
      key: "current",
      header: "Approved",
      cell: (r) => (r.current ? `v${r.current.version}${r.current.approvedAt ? ` · ${formatDate(r.current.approvedAt)}` : ""}` : <span className="text-warning">None yet</span>),
    },
    { key: "open", header: "Open draft", cell: (r) => (r.open ? <StatusChip status={r.open.status} tones={VERSION_TONES} label={`v${r.open.version} ${humanize(r.open.status)}`} /> : "—") },
    {
      key: "att",
      header: "Read by",
      cell: (r) => (r.attestations ? `${r.attestations.attested}/${r.attestations.members}` : "—"),
    },
    {
      key: "me",
      header: "",
      cell: (r) => (r.current && r.attestedByMe === false ? <AttestButton orgId={orgId} policyId={r.policy.id} /> : r.attestedByMe ? <span className="text-xs text-success">Read ✓</span> : null),
    },
  ];
  return <DataTable rows={data} columns={columns} rowKey={(r) => r.policy.id} empty="No policies yet" caption="Policies" />;
}

function AttestButton({ orgId, policyId }: { orgId: string; policyId: string }) {
  const attest = useMutation(attestPolicyMutation(orgId, policyId));
  return (
    <Button size="sm" variant="outline" isPending={attest.isPending} onPress={() => attest.mutate()}>
      I have read it
    </Button>
  );
}

export function DraftFromProgramButton({ orgId }: { orgId: string }) {
  const draft = useMutation(draftFromProgramMutation(orgId));
  if (!useCan("data.write")) return null;
  return (
    <div className="flex flex-col items-end gap-2">
      <FormMessage error={draft.isError ? toErrorMessage(draft.error) : null} success={draft.isSuccess ? "Drafts created" : null} />
      <Button size="sm" variant="primary" isPending={draft.isPending} onPress={() => draft.mutate()}>
        Draft required policies
      </Button>
    </div>
  );
}

/** Policy page: versions on the left, the selected version's text and workflow on the right. */
export function PolicyView({ orgId, policyId, versionId }: { orgId: string; policyId: string; versionId?: string }) {
  const { data } = useSuspenseQuery(policyQueryOptions(orgId, policyId));
  const navigate = useNavigate({ from: "/policies/$policyId" });
  const canWrite = useCan("data.write");
  const newVersion = useMutation(newPolicyVersionMutation(orgId, policyId));
  const selected = versionId ?? data.versions[0]?.id;
  const hasOpen = data.versions.some((v) => v.status === "draft" || v.status === "in_review");

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold tracking-tight">{data.policy.title}</h1>
      <div className="grid gap-4 lg:grid-cols-[14rem_1fr]">
        <Card>
          <Card.Content className="flex flex-col gap-1">
            {data.versions.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => navigate({ search: { v: v.id }, replace: true })}
                className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-default ${v.id === selected ? "bg-default font-medium" : ""}`}
              >
                v{v.version}
                <StatusChip status={v.status} tones={VERSION_TONES} />
              </button>
            ))}
            {canWrite && !hasOpen ? (
              <div className="mt-2 flex flex-col gap-1">
                <FormMessage error={newVersion.isError ? toErrorMessage(newVersion.error) : null} />
                <Button size="sm" variant="outline" isPending={newVersion.isPending} onPress={() => newVersion.mutate(false, { onSuccess: ({ id }) => navigate({ search: { v: id } }) })}>
                  New version
                </Button>
                <Button size="sm" variant="ghost" isPending={newVersion.isPending} onPress={() => newVersion.mutate(true, { onSuccess: ({ id }) => navigate({ search: { v: id } }) })}>
                  Regenerate from template
                </Button>
              </div>
            ) : null}
          </Card.Content>
        </Card>
        {selected ? <VersionPanel key={selected} orgId={orgId} policyId={policyId} versionId={selected} /> : null}
      </div>
    </div>
  );
}

function VersionPanel({ orgId, policyId, versionId }: { orgId: string; policyId: string; versionId: string }) {
  const q = useQuery(policyVersionQueryOptions(orgId, policyId, versionId));
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const meId = useAuthUserId();
  const save = useMutation(savePolicyMutation(orgId, policyId, versionId));
  const move = useMutation(movePolicyMutation(orgId, policyId, versionId));
  const [editing, setEditing] = useState(false);
  if (q.isPending) return <Spinner aria-label="Loading version" />;
  if (q.isError) return <FormMessage error={toErrorMessage(q.error)} />;
  const v = q.data;
  const markers = findTodoMarkers(v.body);
  const actions = policyActions({ status: v.status, hasMarkers: markers.length > 0, contributors: null }, meId, { canWrite, canApprove });

  return (
    <Card>
      <Card.Header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Card.Title>Version {v.version}</Card.Title>
          <StatusChip status={v.status} tones={VERSION_TONES} />
        </div>
        {v.rejectionNote && v.status === "draft" ? <p className="text-sm text-warning">Sent back: {v.rejectionNote}</p> : null}
        {markers.length ? (
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{markers.length} section(s) still to complete</Alert.Title>
              <Alert.Description>{markers.slice(0, 6).join(" · ")}</Alert.Description>
            </Alert.Content>
          </Alert>
        ) : null}
        <FormMessage error={move.isError ? toErrorMessage(move.error) : save.isError ? toErrorMessage(save.error) : null} />
        <div className="flex flex-wrap gap-2">
          {actions.includes("edit") && !editing ? (
            <Button size="sm" variant="outline" onPress={() => setEditing(true)}>
              Edit text
            </Button>
          ) : null}
          {actions.includes("submit") && !editing ? (
            <Button size="sm" variant="primary" isPending={move.isPending} onPress={() => move.mutate({ action: "submit" })}>
              Submit for approval
            </Button>
          ) : null}
          {actions.includes("approve") ? (
            <Button size="sm" variant="primary" isPending={move.isPending} onPress={() => move.mutate({ action: "approve" })}>
              Approve
            </Button>
          ) : null}
          {actions.includes("reject") ? (
            <FormModal title="Send back to draft" triggerLabel="Send back" triggerVariant="outline">
              {(close) => <RejectForm isPending={move.isPending} onSubmit={(note) => move.mutate({ action: "reject", note }, { onSuccess: close })} />}
            </FormModal>
          ) : null}
        </div>
      </Card.Header>
      <Card.Content>
        {editing ? (
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              const body = String(new FormData(e.currentTarget).get("body") ?? "");
              if (body.trim()) save.mutate(body, { onSuccess: () => setEditing(false) });
            }}
            className="flex flex-col gap-3"
          >
            <TextField name="body" defaultValue={v.body} fullWidth>
              <Label>Text (Markdown)</Label>
              <TextArea rows={28} className="font-mono text-xs" />
            </TextField>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" isPending={save.isPending}>
                Save draft
              </Button>
              <Button variant="ghost" onPress={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </Form>
        ) : (
          <TextBlock text={v.body} className="font-mono text-xs leading-relaxed" />
        )}
      </Card.Content>
    </Card>
  );
}

function RejectForm({ onSubmit, isPending }: { onSubmit: (note: string) => void; isPending: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={(e) => {
        e.preventDefault();
        const note = String(new FormData(e.currentTarget).get("note") ?? "").trim();
        if (!note) return setErrors({ note: "Say what to change" });
        onSubmit(note);
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <TextField name="note" isRequired fullWidth>
        <Label>What to change</Label>
        <TextArea rows={3} maxLength={2000} />
        <FieldError />
      </TextField>
      <Button type="submit" variant="danger" isPending={isPending}>
        Send back
      </Button>
    </Form>
  );
}
