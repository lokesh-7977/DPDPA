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
import { humanize } from "../../../lib/formatters/index.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import { reportBreachMutationOptions } from "../../../mutations/breaches/index.ts";
import { BREACH_SEVERITIES, ReportBreachSchema } from "../schemas/index.ts";

/** Register a breach. Aware time starts the 72 h Board clock (r.7). */
export function ReportBreachForm({ orgId }: { orgId: string }) {
  const router = useRouter();
  const report = useMutation(reportBreachMutationOptions(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const awareAt = String(form.get("awareAt") ?? "");
    const parsed = ReportBreachSchema.safeParse({
      title: form.get("title"),
      description: form.get("description"),
      severity: form.get("severity"),
      ...(awareAt ? { awareAt } : {}),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    report.mutate(parsed.data, {
      onSuccess: ({ id }) =>
        router.navigate({ to: "/breaches/$breachId", params: { breachId: id }, replace: true }),
    });
  }

  return (
    <Form validationBehavior="aria" validationErrors={errors} onSubmit={onSubmit} className="flex max-w-2xl flex-col gap-4">
      <FormMessage error={report.isError ? toErrorMessage(report.error) : null} />
      <TextField name="title" isRequired fullWidth>
        <Label>Title</Label>
        <Input placeholder="e.g. Customer export emailed to wrong recipient" />
        <FieldError />
      </TextField>
      <TextField name="description" isRequired fullWidth>
        <Label>What happened</Label>
        <TextArea rows={5} />
        <FieldError />
      </TextField>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="severity" defaultSelectedKey="medium" isRequired>
          <Label>Severity</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {BREACH_SEVERITIES.map((s) => (
                <ListBox.Item key={s} id={s} textValue={humanize(s)}>
                  {humanize(s)}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
        <TextField name="awareAt" type="datetime-local" fullWidth>
          <Label>Became aware at</Label>
          <Input />
          <Description>Leave empty for now. Starts the 72 h Board clock.</Description>
          <FieldError />
        </TextField>
      </div>
      <Button type="submit" variant="primary" isPending={report.isPending} className="self-start">
        Register breach
      </Button>
    </Form>
  );
}
