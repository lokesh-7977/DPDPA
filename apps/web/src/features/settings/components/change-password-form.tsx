import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
} from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { fieldErrors, PASSWORD_MIN } from "../../../lib/validation/index.ts";
import { changePasswordMutationOptions } from "../../../mutations/auth/options.ts";
import { ChangePasswordSchema } from "../schemas/index.ts";

export function ChangePasswordForm() {
  const change = useMutation(changePasswordMutationOptions());
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const parsed = ChangePasswordSchema.safeParse({
      currentPassword: form.get("currentPassword"),
      newPassword: form.get("newPassword"),
      confirmPassword: form.get("confirmPassword"),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    change.mutate(parsed.data, { onSuccess: () => formEl.reset() });
  }

  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={onSubmit}
      className="flex max-w-md flex-col gap-4"
    >
      <FormMessage
        error={change.isError ? toErrorMessage(change.error) : null}
        success={change.isSuccess ? "Password changed. Other sessions were signed out." : null}
      />
      <TextField name="currentPassword" type="password" autoComplete="current-password" fullWidth>
        <Label>Current password</Label>
        <Input />
        <FieldError />
      </TextField>
      <TextField name="newPassword" type="password" autoComplete="new-password" fullWidth>
        <Label>New password</Label>
        <Input />
        <Description>At least {PASSWORD_MIN} characters</Description>
        <FieldError />
      </TextField>
      <TextField name="confirmPassword" type="password" autoComplete="new-password" fullWidth>
        <Label>Repeat new password</Label>
        <Input />
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" isPending={change.isPending} className="self-start">
        Change password
      </Button>
    </Form>
  );
}
