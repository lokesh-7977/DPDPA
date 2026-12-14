import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, FieldError, Form, Input, Label, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import { createUserMutationOptions } from "../../../mutations/users/options.ts";
import { InviteMemberSchema } from "../schemas/index.ts";
import { RoleSelect } from "./role-select.tsx";

export function InviteMemberForm({ orgId }: { orgId: string }) {
  const invite = useMutation(createUserMutationOptions());
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const parsed = InviteMemberSchema.safeParse({
      orgId,
      email: form.get("email"),
      role: form.get("role"),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    invite.mutate(parsed.data, { onSuccess: () => formEl.reset() });
  }

  const success = invite.data
    ? invite.data.emailSent
      ? `Invitation sent to ${invite.data.email}.`
      : `Invitation created for ${invite.data.email}, but the email could not be sent. Resend it later.`
    : null;

  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
    >
      <FormMessage error={invite.isError ? toErrorMessage(invite.error) : null} success={success} />
      <div className="grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <TextField name="email" type="email" autoComplete="off" isRequired fullWidth>
          <Label>Email</Label>
          <Input />
          <FieldError />
        </TextField>
        <RoleSelect label="Role" name="role" defaultValue="viewer" />
        <Button type="submit" variant="primary" isPending={invite.isPending}>
          Send invitation
        </Button>
      </div>
    </Form>
  );
}
