import { useSuspenseQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { humanize } from "../../lib/formatters/index.ts";
import { usersQueryOptions } from "../../queries/users/options.ts";
import { Button, Card, Checkbox, FieldError, Form, Label, ListBox, Select, TextArea, TextField } from "../ui/index.ts";

/** Uncontrolled select of string options, read back with FormData under `name`. */
export function EnumSelect({
  name,
  label,
  options,
  defaultValue,
  optionLabel = humanize,
}: {
  name: string;
  label: string;
  options: readonly string[];
  defaultValue?: string;
  optionLabel?: (v: string) => string;
}) {
  return (
    <Select name={name} defaultSelectedKey={defaultValue ?? options[0]}>
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {options.map((o) => (
            <ListBox.Item key={o} id={o} textValue={optionLabel(o)}>
              {optionLabel(o)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export const NO_MEMBER = "none";

/** Member picker (value = userId, or NO_MEMBER); reads the members list already in cache. */
export function MemberSelect({
  orgId,
  name,
  label,
  defaultValue,
  allowNone = true,
}: {
  orgId: string;
  name: string;
  label: string;
  defaultValue?: string | null;
  allowNone?: boolean;
}) {
  const { data: members } = useSuspenseQuery(usersQueryOptions(orgId));
  const active = members;
  return (
    <Select name={name} defaultSelectedKey={defaultValue ?? (allowNone ? NO_MEMBER : active[0]?.userId)}>
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {[
            ...(allowNone
              ? [
                  <ListBox.Item key={NO_MEMBER} id={NO_MEMBER} textValue="Nobody">
                    Nobody
                    <ListBox.ItemIndicator />
                  </ListBox.Item>,
                ]
              : []),
            ...active.map((m) => (
              <ListBox.Item key={m.userId} id={m.userId} textValue={m.name}>
                {m.name}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            )),
          ]}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/** Member name for an id (from the cached members list), or a short fallback. */
export function MemberName({ orgId, userId }: { orgId: string; userId: string | null | undefined }) {
  const { data: members } = useSuspenseQuery(usersQueryOptions(orgId));
  if (!userId) return <span className="text-muted">—</span>;
  return <>{members.find((m) => m.userId === userId)?.name ?? "Former member"}</>;
}

/** One required free-text field + submit (reject reasons, justifications, notes). */
export function NoteForm({
  label,
  submit,
  onSubmit,
  isPending,
  required = true,
  max = 1000,
  variant = "danger",
}: {
  label: string;
  submit: string;
  onSubmit: (note: string) => void;
  isPending: boolean;
  required?: boolean;
  max?: number;
  variant?: "danger" | "primary";
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={(e) => {
        e.preventDefault();
        const note = String(new FormData(e.currentTarget).get("note") ?? "").trim();
        if (required && !note) return setErrors({ note: "Required" });
        onSubmit(note);
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <TextField name="note" isRequired={required} fullWidth>
        <Label>{label}</Label>
        <TextArea rows={3} maxLength={max} />
        <FieldError />
      </TextField>
      <Button type="submit" variant={variant} isPending={isPending}>
        {submit}
      </Button>
    </Form>
  );
}

/** Titled card section for detail pages. */
export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <Card.Header className="flex flex-row flex-wrap items-center justify-between gap-2">
        <Card.Title>{title}</Card.Title>
        {actions}
      </Card.Header>
      <Card.Content>{children}</Card.Content>
    </Card>
  );
}

/** Trimmed string from FormData ("" when missing). */
export const fd = (f: FormData, key: string): string => String(f.get(key) ?? "").trim();
/** Trimmed string or null when empty. */
export const fdOrNull = (f: FormData, key: string): string | null => fd(f, key) || null;
/** Member select value → userId or null. */
export const fdMember = (f: FormData, key: string): string | null => {
  const v = fd(f, key);
  return v && v !== NO_MEMBER ? v : null;
};

/** Uncontrolled checkbox read back with `fdBool(form, name)`. */
export function BoolField({ name, label, defaultSelected }: { name: string; label: string; defaultSelected?: boolean }) {
  return (
    <Checkbox name={name} value="yes" defaultSelected={defaultSelected ?? false}>
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Content>
        <Label>{label}</Label>
      </Checkbox.Content>
    </Checkbox>
  );
}

export const fdBool = (f: FormData, key: string): boolean => f.get(key) === "yes";
/** All checked values of a multi-checkbox group sharing `key`. */
export const fdAll = (f: FormData, key: string): string[] => f.getAll(key).map(String).filter(Boolean);

/** Checkbox per option, all named `name`, value = option id (read with `fdAll`). */
export function CheckGroup({
  name,
  legend,
  options,
  selected,
  empty = "Nothing to choose from yet.",
}: {
  name: string;
  legend: string;
  options: readonly { id: string; label: string }[];
  selected?: readonly string[];
  empty?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {options.length === 0 ? <p className="text-xs text-muted">{empty}</p> : null}
      <div className="grid gap-1 sm:grid-cols-2">
        {options.map((o) => (
          <Checkbox key={o.id} name={name} value={o.id} defaultSelected={selected?.includes(o.id) ?? false}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>{o.label}</Label>
            </Checkbox.Content>
          </Checkbox>
        ))}
      </div>
    </fieldset>
  );
}

/** Native file input styled like the other upload fields. */
export function FileField({ name = "file", label, accept, hint }: { name?: string; label: string; accept: string; hint: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <input
        name={name}
        type="file"
        accept={accept}
        className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-default file:px-3 file:py-1.5"
      />
      <span className="text-xs text-muted">{hint}</span>
    </label>
  );
}
