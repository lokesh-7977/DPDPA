import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ConfirmButton, FormModal } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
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
import { fieldErrors, UuidSchema } from "../../../lib/validation/index.ts";
import {
  accessPackMutationOptions,
  addNoteMutationOptions,
  assignRightsMutationOptions,
  correctionMutationOptions,
  eraseMutationOptions,
  linkPrincipalMutationOptions,
  moveRightsMutationOptions,
  nominateMutationOptions,
  revokeNominationMutationOptions,
} from "../../../mutations/rights/index.ts";
import { nominationsQueryOptions } from "../../../queries/rights/index.ts";
import { blankToUndefined, CorrectionSchema, NominationSchema } from "../schemas/index.ts";

type Ref = { orgId: string; requestId: string };

/** Start, or close with a response / reason that is emailed to the requester. */
export function MoveButtons({ orgId, requestId, actions }: Ref & { actions: readonly string[] }) {
  const move = useMutation(moveRightsMutationOptions(orgId, requestId));
  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={move.isError ? toErrorMessage(move.error) : null} />
      <div className="flex flex-wrap gap-2">
        {actions.includes("start") ? (
          <Button size="sm" variant="outline" isPending={move.isPending && move.variables?.action === "start"} onPress={() => move.mutate({ action: "start" })}>
            Start working
          </Button>
        ) : null}
        {actions.includes("complete") ? (
          <FormModal title="Complete and respond" triggerLabel="Complete">
            {(close) => (
              <TextForm
                name="response"
                label="Response to the requester"
                hint="Emailed with your DPO contact (r.9)."
                submit="Complete and send"
                isPending={move.isPending}
                onSubmit={(text) => move.mutate({ action: "complete", text }, { onSuccess: close })}
              />
            )}
          </FormModal>
        ) : null}
        {actions.includes("reject") ? (
          <FormModal title="Reject" triggerLabel="Reject" triggerVariant="outline">
            {(close) => (
              <TextForm
                name="response"
                label="Reason sent to the requester"
                submit="Reject and send"
                isPending={move.isPending}
                onSubmit={(text) => move.mutate({ action: "reject", text }, { onSuccess: close })}
              />
            )}
          </FormModal>
        ) : null}
      </div>
    </div>
  );
}

function TextForm({
  name,
  label,
  hint,
  submit,
  isPending,
  onSubmit,
}: {
  name: string;
  label: string;
  hint?: string;
  submit: string;
  isPending: boolean;
  onSubmit: (text: string) => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={(e) => {
        e.preventDefault();
        const text = String(new FormData(e.currentTarget).get(name) ?? "").trim();
        if (!text) return setErrors({ [name]: "Required" });
        setErrors({});
        onSubmit(text);
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <TextField name={name} isRequired fullWidth>
        <Label>{label}</Label>
        <TextArea rows={6} maxLength={10000} />
        {hint ? <Description>{hint}</Description> : null}
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" isPending={isPending}>
        {submit}
      </Button>
    </Form>
  );
}

/** Assign to me / unassign (members list needs members.read, which editors lack). */
export function AssignControls({ orgId, requestId, assigneeUserId, meId }: Ref & { assigneeUserId: string | null; meId: string }) {
  const assign = useMutation(assignRightsMutationOptions(orgId, requestId));
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted">
        {assigneeUserId === null ? "Unassigned" : assigneeUserId === meId ? "Assigned to you" : "Assigned to a colleague"}
      </span>
      {assigneeUserId !== meId ? (
        <Button size="sm" variant="ghost" isPending={assign.isPending} onPress={() => assign.mutate(meId)}>
          Assign to me
        </Button>
      ) : (
        <Button size="sm" variant="ghost" isPending={assign.isPending} onPress={() => assign.mutate(null)}>
          Unassign
        </Button>
      )}
    </div>
  );
}

export function LinkPrincipalForm({ orgId, requestId }: Ref) {
  const link = useMutation(linkPrincipalMutationOptions(orgId, requestId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = String(new FormData(e.currentTarget).get("principalId") ?? "").trim();
    if (!UuidSchema.safeParse(id).success) return setErrors({ principalId: "Enter a Data Principal id" });
    setErrors({});
    link.mutate(id);
  }
  return (
    <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-2">
      <FormMessage error={link.isError ? toErrorMessage(link.error) : null} />
      <TextField name="principalId" fullWidth>
        <Label>Link Data Principal</Label>
        <Input className="font-mono text-xs" />
        <Description>Needed for access packs, erasure, correction and nomination.</Description>
        <FieldError />
      </TextField>
      <Button type="submit" size="sm" variant="outline" isPending={link.isPending} className="self-start">
        Link
      </Button>
    </Form>
  );
}

export function AccessPackAction({ orgId, requestId, existingArtifactId }: Ref & { existingArtifactId: string | null }) {
  const pack = useMutation(accessPackMutationOptions(orgId, requestId));
  const artifactId = pack.data?.artifactId ?? existingArtifactId;
  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={pack.isError ? toErrorMessage(pack.error) : null} />
      <div className="flex items-center gap-3">
        <Button size="sm" variant="outline" isPending={pack.isPending} onPress={() => pack.mutate()}>
          {artifactId ? "Rebuild access summary" : "Prepare access summary (s.11)"}
        </Button>
        {artifactId ? (
          <a className={`${linkClass} text-sm`} href={artifactHref(orgId, artifactId)} download>
            Download summary
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function EraseAction({ orgId, requestId }: Ref) {
  const erase = useMutation(eraseMutationOptions(orgId, requestId));
  return (
    <div className="flex flex-col gap-2">
      <FormMessage
        error={erase.isError ? toErrorMessage(erase.error) : null}
        success={erase.data ? `Erased. ${erase.data.consentsWithdrawn} consents withdrawn. Now complete the request.` : null}
      />
      {!erase.isSuccess ? (
        <ConfirmButton
          label="Erase Data Principal (s.12(3))"
          confirmLabel="Erase permanently"
          isPending={erase.isPending}
          onConfirm={() => erase.mutate()}
        />
      ) : null}
    </div>
  );
}

export function CorrectionAction({ orgId, requestId }: Ref) {
  const correct = useMutation(correctionMutationOptions(orgId, requestId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = CorrectionSchema.safeParse(blankToUndefined({ email: f.get("email"), phone: f.get("phone") }));
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    correct.mutate(parsed.data);
  }
  return (
    <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-3">
      <FormMessage
        error={correct.isError ? toErrorMessage(correct.error) : errors.form ?? null}
        success={correct.data ? `Corrected: ${correct.data.fields.join(", ")}` : null}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField name="email" type="email" fullWidth>
          <Label>New email</Label>
          <Input />
          <FieldError />
        </TextField>
        <TextField name="phone" type="tel" fullWidth>
          <Label>New phone</Label>
          <Input />
          <FieldError />
        </TextField>
      </div>
      <Button type="submit" size="sm" variant="outline" isPending={correct.isPending} className="self-start">
        Apply correction (s.12(2))
      </Button>
    </Form>
  );
}

export function NominationAction({ orgId, requestId, principalId }: Ref & { principalId: string }) {
  const nominate = useMutation(nominateMutationOptions(orgId, requestId));
  const revoke = useMutation(revokeNominationMutationOptions(orgId));
  const list = useQuery(nominationsQueryOptions(orgId, principalId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const f = new FormData(formEl);
    const parsed = NominationSchema.safeParse(
      blankToUndefined({
        nomineeName: f.get("nomineeName"),
        nomineeEmail: f.get("nomineeEmail"),
        nomineePhone: f.get("nomineePhone"),
        relationship: f.get("relationship"),
      }),
    );
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    nominate.mutate(parsed.data, { onSuccess: () => formEl.reset() });
  }
  const active = list.data?.filter((n) => n.status === "active") ?? [];
  return (
    <div className="flex flex-col gap-3">
      {active.length > 0 ? (
        <ul className="flex flex-col divide-y divide-separator text-sm">
          {active.map((n) => (
            <li key={n.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {n.nomineeName}
                {n.relationship ? <span className="text-muted"> · {n.relationship}</span> : null}
              </span>
              <ConfirmButton label="Revoke" confirmLabel="Revoke nomination" isPending={revoke.isPending} onConfirm={() => revoke.mutate(n.id)} />
            </li>
          ))}
        </ul>
      ) : null}
      <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-3">
        <FormMessage error={nominate.isError ? toErrorMessage(nominate.error) : null} success={nominate.isSuccess ? "Nominee recorded" : null} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="nomineeName" isRequired fullWidth>
            <Label>Nominee name</Label>
            <Input maxLength={200} />
            <FieldError />
          </TextField>
          <TextField name="relationship" fullWidth>
            <Label>Relationship</Label>
            <Input maxLength={100} />
          </TextField>
          <TextField name="nomineeEmail" type="email" fullWidth>
            <Label>Nominee email</Label>
            <Input />
            <FieldError />
          </TextField>
          <TextField name="nomineePhone" type="tel" fullWidth>
            <Label>Nominee phone</Label>
            <Input />
            <FieldError />
          </TextField>
        </div>
        <Button type="submit" size="sm" variant="outline" isPending={nominate.isPending} className="self-start">
          Record nominee (s.14)
        </Button>
      </Form>
    </div>
  );
}

export function NoteForm({ orgId, requestId }: Ref) {
  const note = useMutation(addNoteMutationOptions(orgId, requestId));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formEl = e.currentTarget;
        const text = String(new FormData(formEl).get("note") ?? "").trim();
        if (text) note.mutate(text, { onSuccess: () => formEl.reset() });
      }}
      className="flex flex-col gap-2"
    >
      <FormMessage error={note.isError ? toErrorMessage(note.error) : null} />
      <TextField name="note" fullWidth>
        <Label>Internal note</Label>
        <TextArea rows={2} maxLength={5000} />
      </TextField>
      <Button type="submit" size="sm" variant="ghost" isPending={note.isPending} className="self-start">
        Add note
      </Button>
    </form>
  );
}
