import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, FormModal, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, FieldError, Form, Input, Label, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import { managerStatusMutation, registerManagerMutation } from "../../../mutations/notices/index.ts";
import { consentManagersQueryOptions } from "../../../queries/notices/index.ts";
import { listConsentManagers } from "../../../server/functions/notices/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";

type Manager = Awaited<ReturnType<typeof listConsentManagers>>[number];

/** Consent Managers registered with the Board (s.6(7)-(9), r.4) that may relay consents. */
export function ConsentManagersView({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(consentManagersQueryOptions(orgId));
  const canApprove = useCan("data.approve");
  const status = useMutation(managerStatusMutation(orgId));
  const columns: Column<Manager>[] = [
    { key: "name", header: "Consent Manager", cell: (m) => <span className="font-medium">{m.name}</span> },
    { key: "reg", header: "Board registration", cell: (m) => <code className="text-xs">{m.boardRegistrationNo}</code> },
    { key: "status", header: "Status", cell: (m) => <StatusChip status={m.status} tones={{ active: "success", suspended: "warning" }} /> },
    { key: "added", header: "Added", cell: (m) => formatDate(m.createdAt) },
    ...(canApprove
      ? [
          {
            key: "act",
            header: "",
            cell: (m: Manager) => (
              <Button
                size="sm"
                variant="outline"
                isPending={status.isPending && status.variables?.managerId === m.id}
                onPress={() => status.mutate({ managerId: m.id, status: m.status === "active" ? "suspended" : "active" })}
              >
                {m.status === "active" ? "Suspend" : "Reactivate"}
              </Button>
            ),
          },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-3">
      <FormMessage error={status.isError ? toErrorMessage(status.error) : null} />
      <DataTable rows={data} columns={columns} rowKey={(m) => m.id} empty="No Consent Managers registered" caption="Consent Managers" />
    </div>
  );
}

export function RegisterManagerButton({ orgId }: { orgId: string }) {
  const register = useMutation(registerManagerMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!useCan("data.approve")) return null;
  return (
    <FormModal title="Register a Consent Manager" triggerLabel="Register">
      {(close) => (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const name = String(f.get("name") ?? "").trim();
            const boardRegistrationNo = String(f.get("boardRegistrationNo") ?? "").trim();
            const next: Record<string, string> = {};
            if (!name) next.name = "Enter the name";
            if (!/^[A-Za-z0-9/._-]{3,60}$/.test(boardRegistrationNo)) next.boardRegistrationNo = "Letters, digits, / . _ -";
            setErrors(next);
            if (!Object.keys(next).length) register.mutate({ name, boardRegistrationNo }, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={register.isError ? toErrorMessage(register.error) : null} />
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={200} />
            <FieldError />
          </TextField>
          <TextField name="boardRegistrationNo" isRequired fullWidth>
            <Label>Board registration number</Label>
            <Input maxLength={60} />
            <Description>As issued by the Data Protection Board.</Description>
            <FieldError />
          </TextField>
          <Button type="submit" variant="primary" isPending={register.isPending}>
            Register
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
