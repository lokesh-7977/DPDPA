import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Alert,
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
import { submitPublicRights } from "../../../server/functions/rights/index.ts";
import { RIGHTS_TYPE_LABEL } from "../constants/index.ts";
import { blankToUndefined, RightsSubmissionSchema, type RightsSubmissionInput } from "../schemas/index.ts";

type Info = {
  organization: string;
  requestTypes: readonly (keyof typeof RIGHTS_TYPE_LABEL)[];
  identifierHint: string | null;
  responseDays: number;
};

/** Public request form. After sending, only a "check your email" message (nothing echoed). */
export function PublicRightsForm({ slug, info }: { slug: string; info: Info }) {
  const submit = useMutation({
    mutationFn: (input: RightsSubmissionInput) => submitPublicRights({ data: { slug, ...input } }),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = RightsSubmissionSchema.safeParse(
      blankToUndefined({
        type: f.get("type"),
        requesterEmail: f.get("requesterEmail"),
        requesterName: f.get("requesterName"),
        identifier: f.get("identifier"),
        details: f.get("details"),
      }),
    );
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    submit.mutate(parsed.data);
  }

  if (submit.isSuccess) {
    return (
      <Alert status="success">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>Check your email</Alert.Title>
          <Alert.Description>
            We sent a confirmation link. Your request is handled once you open it (the link works for 48 hours).
          </Alert.Description>
        </Alert.Content>
      </Alert>
    );
  }

  return (
    <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex flex-col gap-4">
      <FormMessage error={submit.isError ? toErrorMessage(submit.error, "Could not send. Try again later.") : null} />
      <Select name="type" defaultSelectedKey={info.requestTypes[0]} isRequired>
        <Label>What do you want to do?</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {info.requestTypes.map((t) => (
              <ListBox.Item key={t} id={t} textValue={RIGHTS_TYPE_LABEL[t]}>
                {RIGHTS_TYPE_LABEL[t]}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <TextField name="requesterEmail" type="email" autoComplete="email" isRequired fullWidth>
        <Label>Your email</Label>
        <Input />
        <Description>We send a confirmation link here.</Description>
        <FieldError />
      </TextField>
      <TextField name="requesterName" autoComplete="name" fullWidth>
        <Label>Your name</Label>
        <Input maxLength={200} />
      </TextField>
      <TextField name="identifier" fullWidth>
        <Label>How {info.organization} knows you</Label>
        <Input maxLength={200} />
        <Description>{info.identifierHint ?? "For example your customer number or registered email."}</Description>
      </TextField>
      <TextField name="details" fullWidth>
        <Label>Details</Label>
        <TextArea rows={5} maxLength={5000} />
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" isPending={submit.isPending} className="self-start">
        Send request
      </Button>
    </Form>
  );
}
