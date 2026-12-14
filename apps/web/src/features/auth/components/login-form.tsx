import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, FieldError, Form, Input, Label, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import { loginMutationOptions } from "../../../mutations/auth/options.ts";
import { LoginSchema } from "../schemas/index.ts";

/**
 * Uncontrolled form: inputs keep their own state, so typing re-renders nothing. Values are read
 * once on submit; Zod errors go to React Aria's `validationErrors` (shown by each FieldError).
 */
export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const login = useMutation(loginMutationOptions());
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = LoginSchema.safeParse({
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    login.mutate(parsed.data, {
      onSuccess: () => router.navigate({ href: redirectTo, replace: true }),
    });
  }

  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
    >
      <FormMessage error={login.isError ? toErrorMessage(login.error) : null} />
      <TextField name="email" type="email" autoComplete="username" isRequired fullWidth>
        <Label>Email</Label>
        <Input placeholder="you@company.in" />
        <FieldError />
      </TextField>
      <TextField name="password" type="password" autoComplete="current-password" isRequired fullWidth>
        <Label>Password</Label>
        <Input />
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" fullWidth isPending={login.isPending}>
        {login.isPending ? "Signing in…" : "Sign in"}
      </Button>
    </Form>
  );
}
