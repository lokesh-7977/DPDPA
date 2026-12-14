import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Button,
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
import { createStaffRightsMutationOptions } from "../../../mutations/rights/index.ts";
import { RIGHTS_TYPE_LABEL } from "../constants/index.ts";
import { blankToUndefined, RIGHTS_TYPES, StaffSubmissionSchema } from "../schemas/index.ts";

/** A request received offline (phone, letter, in person). The clock starts at once. */
export function StaffIntakeForm({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createStaffRightsMutationOptions(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = StaffSubmissionSchema.safeParse(
      blankToUndefined({
        type: f.get("type"),
        requesterEmail: f.get("requesterEmail"),
        requesterName: f.get("requesterName"),
        identifier: f.get("identifier"),
        details: f.get("details"),
        verificationNote: f.get("verificationNote"),
      }),
    );
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    create.mutate(parsed.data, {
      onSuccess: ({ id }) => router.navigate({ to: "/rights/$requestId", params: { requestId: id }, replace: true }),
    });
  }

  return (
    <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-4">
      <FormMessage error={create.isError ? toErrorMessage(create.error) : null} />
      <Select name="type" defaultSelectedKey="access" isRequired>
        <Label>Request type</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {RIGHTS_TYPES.map((t) => (
              <ListBox.Item key={t} id={t} textValue={RIGHTS_TYPE_LABEL[t]}>
                {RIGHTS_TYPE_LABEL[t]}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="requesterEmail" type="email" isRequired fullWidth>
          <Label>Requester email</Label>
          <Input />
          <Description>The response is emailed here.</Description>
          <FieldError />
        </TextField>
        <TextField name="requesterName" fullWidth>
          <Label>Requester name</Label>
          <Input maxLength={200} />
        </TextField>
      </div>
      <TextField name="identifier" fullWidth>
        <Label>Identifier</Label>
        <Input maxLength={200} />
        <Description>Customer id or registered email the requester gave (r.14(1)(b)).</Description>
      </TextField>
      <TextField name="details" fullWidth>
        <Label>Details</Label>
        <TextArea rows={4} maxLength={5000} />
      </TextField>
      <TextField name="verificationNote" isRequired fullWidth>
        <Label>How identity was checked</Label>
        <TextArea rows={2} maxLength={1000} />
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" isPending={create.isPending} className="self-start">
        Record request
      </Button>
    </Form>
  );
}
