import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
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
  linkClass,
} from "../../../components/ui/index.ts";
import { ROLE_LABELS } from "../../../lib/constants/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDateTime } from "../../../lib/formatters/index.ts";
import { fieldErrors, PASSWORD_MIN } from "../../../lib/validation/index.ts";
import { registerMutationOptions } from "../../../mutations/auth/options.ts";
import { invitationQueryOptions } from "../../../queries/auth/options.ts";
import { useSession } from "../hooks/use-session.ts";
import { RegisterSchema } from "../schemas/index.ts";

/** Accept an invitation: new people choose a name + password; existing users just confirm. */
export function RegisterForm({ token }: { token: string }) {
  const router = useRouter();
  const session = useSession();
  const { data: invitation } = useSuspenseQuery(invitationQueryOptions(token));
  const accept = useMutation(registerMutationOptions());
  const [errors, setErrors] = useState<Record<string, string>>({});

  const needsAccount = !invitation.accountExists;
  const needsSignIn = invitation.accountExists && !session;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = RegisterSchema.safeParse(
      needsAccount ? { token, name: form.get("name"), password: form.get("password") } : { token },
    );
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    accept.mutate(parsed.data, {
      onSuccess: () => router.navigate({ to: "/dashboard", replace: true }),
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl bg-surface-secondary p-4 text-sm">
        <p>
          <span className="font-medium">{invitation.orgName}</span> invited{" "}
          <span className="font-medium">{invitation.email}</span> as {ROLE_LABELS[invitation.role]}.
        </p>
        <p className="mt-1 text-muted">Expires {formatDateTime(invitation.expiresAt)}</p>
      </div>

      {needsSignIn ? (
        <p className="text-sm">
          You already have an account.{" "}
          <Link
            to="/login"
            search={{ redirect: `/register?token=${encodeURIComponent(token)}` }}
            className={linkClass}
          >
            Sign in as {invitation.email}
          </Link>{" "}
          to accept.
        </p>
      ) : (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={onSubmit}
          className="flex flex-col gap-4"
        >
          <FormMessage error={accept.isError ? toErrorMessage(accept.error) : null} />
          {needsAccount ? (
            <>
              <TextField name="name" autoComplete="name" isRequired fullWidth>
                <Label>Your name</Label>
                <Input />
                <FieldError />
              </TextField>
              <TextField
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
                isRequired
                fullWidth
              >
                <Label>Choose a password</Label>
                <Input />
                <Description>At least {PASSWORD_MIN} characters</Description>
                <FieldError />
              </TextField>
            </>
          ) : null}
          <Button type="submit" variant="primary" fullWidth isPending={accept.isPending}>
            {needsAccount ? "Create account and join" : "Accept invitation"}
          </Button>
        </Form>
      )}
    </div>
  );
}
