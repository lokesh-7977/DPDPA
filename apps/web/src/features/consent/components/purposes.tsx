import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, FormModal, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Button,
  Checkbox,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  ListBox,
  Select,
  TextArea,
  TextField,
} from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import { createPurposeMutation } from "../../../mutations/consent/index.ts";
import { purposesQueryOptions } from "../../../queries/consent/index.ts";
import type { ApiPurpose } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { CreatePurposeSchema, splitList } from "../schemas/index.ts";

export function PurposeTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(purposesQueryOptions(orgId));
  const columns: Column<ApiPurpose>[] = [
    {
      key: "name",
      header: "Purpose",
      cell: (p) => (
        <div>
          <p className="font-medium">{p.name}</p>
          <p className="text-xs text-muted">{p.code}</p>
        </div>
      ),
    },
    { key: "basis", header: "Basis", cell: (p) => (p.legalBasis === "consent" ? "Consent (s.6)" : "Legitimate use (s.7)") },
    { key: "data", header: "Personal data", cell: (p) => <span className="text-xs">{p.dataCategories.join(", ")}</span> },
    { key: "retention", header: "Kept", cell: (p) => `${p.retentionDays} days after consent ends` },
    {
      key: "flags",
      header: "",
      cell: (p) => (
        <div className="flex flex-wrap gap-1">
          {p.involvesTracking ? <StatusChip status="tracking" tones={{ tracking: "warning" }} label="Tracking (no children)" /> : null}
          {!p.active ? <StatusChip status="inactive" tones={{}} label="Inactive" /> : null}
        </div>
      ),
    },
  ];
  return <DataTable rows={data} columns={columns} rowKey={(p) => p.id} empty="No purposes yet" caption="Purposes" />;
}

/** New purpose (DPO / admin): every consent is for one purpose and its itemised data (s.5, s.6). */
export function CreatePurposeButton({ orgId }: { orgId: string }) {
  const canApprove = useCan("data.approve");
  const create = useMutation(createPurposeMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tracking, setTracking] = useState(false);
  if (!canApprove) return null;
  return (
    <FormModal title="New purpose" triggerLabel="New purpose">
      {(close) => (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const parsed = CreatePurposeSchema.safeParse({
              code: f.get("code"),
              name: f.get("name"),
              description: f.get("description"),
              dataCategories: splitList(String(f.get("dataCategories") ?? "")),
              legalBasis: f.get("legalBasis"),
              retentionDays: Number(f.get("retentionDays")),
              involvesTracking: tracking,
            });
            if (!parsed.success) return setErrors(fieldErrors(parsed.error));
            setErrors({});
            create.mutate(parsed.data, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={create.isError ? toErrorMessage(create.error) : null} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="name" isRequired fullWidth>
              <Label>Name</Label>
              <Input maxLength={200} />
              <FieldError />
            </TextField>
            <TextField name="code" isRequired fullWidth>
              <Label>Code</Label>
              <Input maxLength={64} placeholder="email_marketing" />
              <FieldError />
            </TextField>
          </div>
          <TextField name="description" isRequired fullWidth>
            <Label>Description</Label>
            <TextArea rows={3} maxLength={2000} />
            <FieldError />
          </TextField>
          <TextField name="dataCategories" isRequired fullWidth>
            <Label>Personal data used</Label>
            <Input placeholder="email, name, purchase history" />
            <Description>Comma separated. Shown itemised in the notice (s.5(1)).</Description>
            <FieldError />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select name="legalBasis" defaultSelectedKey="consent">
              <Label>Legal basis</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  <ListBox.Item id="consent" textValue="Consent">
                    Consent (s.6)
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  <ListBox.Item id="legitimate_use" textValue="Legitimate use">
                    Legitimate use (s.7)
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                </ListBox>
              </Select.Popover>
            </Select>
            <TextField name="retentionDays" type="number" isRequired fullWidth>
              <Label>Keep for (days)</Label>
              <Input min={1} />
              <Description>After the last consent for it ends.</Description>
              <FieldError />
            </TextField>
          </div>
          <Checkbox isSelected={tracking} onChange={setTracking}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>Involves tracking or behavioural monitoring (refused for children, s.9(3))</Label>
            </Checkbox.Content>
          </Checkbox>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Create purpose
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
