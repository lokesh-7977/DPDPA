import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { FormModal, StatusChip, TextBlock } from "../../../components/data/index.tsx";
import {
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  TextArea,
  TextField,
  linkClass,
} from "../../../components/ui/index.ts";
import { artifactHref } from "../../../lib/artifacts.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import { checkUpload, EVIDENCE_TYPES } from "../../../lib/uploads.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import {
  addEvidenceMutationOptions,
  decideEvidenceMutationOptions,
  uploadControlEvidenceMutationOptions,
} from "../../../mutations/controls/index.ts";
import type { ControlEvidence, ControlFramework } from "../../../types/api.ts";
import { EVIDENCE_STATUS_TONES } from "../constants/index.ts";
import { evidenceActions } from "../utils/rules.ts";
import { AddEvidenceSchema } from "../schemas/index.ts";

type Key = { orgId: string; framework: ControlFramework; code: string };

/** Only an https link is rendered as a link (the API accepts https only). */
const safeHref = (url: string | null): string | null => (url && url.startsWith("https://") ? url : null);

export function EvidenceList({
  k,
  evidence,
  meId,
  canApprove,
}: {
  k: Key;
  evidence: readonly ControlEvidence[];
  meId: string | null;
  canApprove: boolean;
}) {
  const decide = useMutation(decideEvidenceMutationOptions(k.orgId));
  if (evidence.length === 0) return <p className="text-sm text-muted">No evidence yet.</p>;
  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={decide.isError ? toErrorMessage(decide.error) : null} />
      <ul className="flex flex-col divide-y divide-separator text-sm">
        {evidence.map((e) => {
          const actions = evidenceActions(e, meId, canApprove);
          const href = e.kind === "file" && e.artifactId ? artifactHref(k.orgId, e.artifactId) : safeHref(e.url);
          return (
            <li key={e.id} className="flex flex-col gap-1 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{e.title}</span>
                <StatusChip status={e.status} tones={EVIDENCE_STATUS_TONES} />
                <span className="text-xs text-muted">
                  {e.kind} · valid until {formatDate(e.validUntil)}
                </span>
              </div>
              {e.description ? <TextBlock text={e.description} className="text-muted" /> : null}
              {href ? (
                <a
                  className={`${linkClass} text-xs`}
                  href={href}
                  {...(e.kind === "file" ? { download: true } : { target: "_blank", rel: "noopener noreferrer" })}
                >
                  {e.kind === "file" ? "Download" : "Open link"}
                </a>
              ) : null}
              {e.decisionNote ? <p className="text-xs text-muted">Decision: {e.decisionNote}</p> : null}
              {actions.length ? (
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="primary" isPending={decide.isPending} onPress={() => decide.mutate({ evidenceId: e.id, decision: "accept" })}>
                    Accept
                  </Button>
                  <FormModal title="Reject evidence" triggerLabel="Reject" triggerVariant="outline">
                    {(close) => (
                      <RejectForm isPending={decide.isPending} onSubmit={(note) => decide.mutate({ evidenceId: e.id, decision: "reject", note }, { onSuccess: close })} />
                    )}
                  </FormModal>
                </div>
              ) : e.status === "pending" && meId && e.submittedBy === meId ? (
                <p className="text-xs text-muted">Awaiting review by another DPO / admin.</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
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
        if (!note) return setErrors({ note: "Say what is missing" });
        onSubmit(note);
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <TextField name="note" isRequired fullWidth>
        <Label>Reason</Label>
        <TextArea rows={3} maxLength={2000} />
        <FieldError />
      </TextField>
      <Button type="submit" variant="danger" isPending={isPending}>
        Reject
      </Button>
    </Form>
  );
}

/** Add a link or note (modal) or upload a file. */
export function AddEvidence({ k }: { k: Key }) {
  return (
    <div className="flex flex-wrap gap-2">
      <FormModal title="Add a link" triggerLabel="Add link" triggerVariant="outline">
        {(close) => <TextEvidenceForm k={k} kind="link" onDone={close} />}
      </FormModal>
      <FormModal title="Add a note" triggerLabel="Add note" triggerVariant="outline">
        {(close) => <TextEvidenceForm k={k} kind="note" onDone={close} />}
      </FormModal>
      <FormModal title="Upload a file" triggerLabel="Upload file" triggerVariant="outline">
        {(close) => <FileEvidenceForm k={k} onDone={close} />}
      </FormModal>
    </div>
  );
}

function TextEvidenceForm({ k, kind, onDone }: { k: Key; kind: "link" | "note"; onDone: () => void }) {
  const add = useMutation(addEvidenceMutationOptions(k));
  const [errors, setErrors] = useState<Record<string, string>>({});
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const validUntil = String(f.get("validUntil") ?? "");
    const raw = {
      kind,
      title: f.get("title"),
      description: f.get("description") || (kind === "link" ? null : ""),
      ...(kind === "link" ? { url: f.get("url") } : {}),
      ...(validUntil ? { validUntil } : {}),
    };
    const parsed = AddEvidenceSchema.safeParse(raw);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    // The server re-validates the raw day (YYYY-MM-DD); send it, not the transformed ISO.
    add.mutate({ ...parsed.data, validUntil: validUntil || undefined }, { onSuccess: onDone });
  }
  return (
    <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-3 pb-2">
      <FormMessage error={add.isError ? toErrorMessage(add.error) : null} />
      <TextField name="title" isRequired fullWidth>
        <Label>Title</Label>
        <Input maxLength={300} />
        <FieldError />
      </TextField>
      {kind === "link" ? (
        <TextField name="url" type="url" isRequired fullWidth>
          <Label>Link (https)</Label>
          <Input placeholder="https://" />
          <FieldError />
        </TextField>
      ) : null}
      <TextField name="description" isRequired={kind === "note"} fullWidth>
        <Label>{kind === "note" ? "Note" : "Description"}</Label>
        <TextArea rows={4} />
        <FieldError />
      </TextField>
      <TextField name="validUntil" type="date" fullWidth>
        <Label>Valid until</Label>
        <Input />
        <Description>Empty = the control's review cadence.</Description>
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" isPending={add.isPending}>
        Submit for review
      </Button>
    </Form>
  );
}

function FileEvidenceForm({ k, onDone }: { k: Key; onDone: () => void }) {
  const upload = useMutation(uploadControlEvidenceMutationOptions(k));
  const [problem, setProblem] = useState<string | null>(null);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return setProblem("Choose a file");
    const err = checkUpload(file, EVIDENCE_TYPES);
    setProblem(err);
    if (!err) upload.mutate(form, { onSuccess: onDone });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 pb-2">
      <FormMessage error={problem ?? (upload.isError ? toErrorMessage(upload.error) : null)} />
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">File</span>
        <input name="file" type="file" accept={EVIDENCE_TYPES.join(",")} className="text-sm" />
        <span className="text-xs text-muted">PDF, PNG, JPEG, text, CSV or JSON, up to 10 MB.</span>
      </label>
      <TextField name="title" fullWidth>
        <Label>Title</Label>
        <Input maxLength={300} />
        <Description>Empty = file name.</Description>
      </TextField>
      <TextField name="description" fullWidth>
        <Label>Description</Label>
        <TextArea rows={3} />
      </TextField>
      <Button type="submit" variant="primary" isPending={upload.isPending}>
        Upload for review
      </Button>
    </form>
  );
}
