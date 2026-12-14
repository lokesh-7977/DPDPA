import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { FormModal } from "../../../components/data/index.tsx";
import { Button, FieldError, Form, Label, TextArea, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { breachActionMutationOptions } from "../../../mutations/breaches/index.ts";
import type { BreachStatus } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { ACTION_LABEL, breachActions, needsReason, type BreachAction } from "../utils/actions.ts";

/** Status moves this member may make now (computed, not stored). */
export function BreachActionsBar({
  orgId,
  breachId,
  status,
  boardReportSent,
}: {
  orgId: string;
  breachId: string;
  status: BreachStatus;
  boardReportSent: boolean;
}) {
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const act = useMutation(breachActionMutationOptions(orgId, breachId));
  const actions = breachActions({ status, boardReportSent }, { canWrite, canApprove });

  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={act.isError ? toErrorMessage(act.error) : null} />
      <div className="flex flex-wrap gap-2">
        {actions.map((a) =>
          needsReason(a) ? (
            <FormModal key={a} title={ACTION_LABEL[a]} triggerLabel={ACTION_LABEL[a]} triggerVariant="outline">
              {(close) => <ReasonForm action={a} onSubmit={(reason) => act.mutate({ action: a, reason }, { onSuccess: close })} isPending={act.isPending} />}
            </FormModal>
          ) : (
            <Button
              key={a}
              size="sm"
              variant={a === "close" ? "primary" : "outline"}
              isPending={act.isPending && act.variables?.action === a}
              onPress={() => act.mutate({ action: a })}
            >
              {ACTION_LABEL[a]}
            </Button>
          ),
        )}
        {status !== "closed" && status !== "dismissed" && !boardReportSent && canApprove ? (
          <p className="self-center text-xs text-muted">Closing needs the detailed Board report recorded.</p>
        ) : null}
      </div>
    </div>
  );
}

function ReasonForm({
  action,
  onSubmit,
  isPending,
}: {
  action: BreachAction;
  onSubmit: (reason: string) => void;
  isPending: boolean;
}) {
  const [error, setError] = useState<Record<string, string>>({});
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
    if (!reason) {
      setError({ reason: "A reason is required" });
      return;
    }
    onSubmit(reason);
  }
  return (
    <Form validationBehavior="aria" validationErrors={error} onSubmit={submit} className="flex flex-col gap-4 pb-2">
      <TextField name="reason" isRequired fullWidth>
        <Label>Reason</Label>
        <TextArea rows={4} />
        <FieldError />
      </TextField>
      <Button type="submit" variant={action === "dismiss" ? "danger" : "primary"} isPending={isPending}>
        {ACTION_LABEL[action]}
      </Button>
    </Form>
  );
}
