import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { DataTable, FormModal, KeyValue, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { FilterCheck, FilterSelect } from "../../../components/data/filter-select.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import {
  Button,
  Card,
  Checkbox,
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
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import { fieldErrors } from "../../../lib/validation/index.ts";
import { createTaskMutationOptions, updateTaskMutationOptions } from "../../../mutations/remediation/index.ts";
import { taskListQueryOptions, taskQueryOptions } from "../../../queries/remediation/index.ts";
import type { ApiTask } from "../../../types/api.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { useAuthUserId } from "../../auth/hooks/use-session.ts";
import { PRIORITY_TONES, SOURCE_LABEL, TASK_STATUS_LABEL, TASK_STATUS_TONES } from "../constants/index.ts";
import { CreateTaskSchema, type TaskListSearch } from "../schemas/index.ts";
import { TASK_PRIORITIES, TASK_STATUSES, taskNeedsNote, taskTargets, type TaskStatus } from "../utils/rules.ts";

export function TaskFilters({ search }: { search: TaskListSearch }) {
  const navigate = useNavigate({ from: "/remediation/" });
  const set = (patch: Partial<TaskListSearch>) => navigate({ search: (p) => ({ ...p, ...patch }), replace: true });
  return (
    <div className="flex flex-wrap items-end gap-4">
      <FilterSelect
        label="Status"
        value={search.status}
        options={TASK_STATUSES}
        optionLabel={(s) => TASK_STATUS_LABEL[s] ?? s}
        onChange={(status) => set({ status })}
      />
      <FilterCheck label="Overdue" value={search.overdue} onChange={(overdue) => set({ overdue })} />
      <FilterCheck label="Assigned to me" value={search.mine} onChange={(mine) => set({ mine })} />
    </div>
  );
}

export function TaskTable({ orgId, search }: { orgId: string; search: TaskListSearch }) {
  const { data } = useSuspenseQuery(taskListQueryOptions(orgId, search));
  const columns: Column<ApiTask>[] = [
    {
      key: "title",
      header: "Task",
      cell: (t) => (
        <Link to="/remediation/$taskId" params={{ taskId: t.id }} className="font-medium hover:underline">
          {t.title}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (t) => <StatusChip status={t.status} tones={TASK_STATUS_TONES} label={TASK_STATUS_LABEL[t.status]} />,
    },
    { key: "priority", header: "Priority", cell: (t) => <StatusChip status={t.priority} tones={PRIORITY_TONES} /> },
    {
      key: "due",
      header: "Due",
      cell: (t) =>
        t.dueDate ? (
          <span className={t.overdue ? "text-danger" : undefined}>{formatDate(t.dueDate)}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    { key: "source", header: "From", cell: (t) => SOURCE_LABEL[t.source] ?? t.source },
  ];
  return <DataTable rows={data.rows} columns={columns} rowKey={(t) => t.id} empty="No tasks match" caption="Remediation tasks" />;
}

function PrioritySelect({ name, defaultValue }: { name: string; defaultValue: string }) {
  return (
    <Select name={name} defaultSelectedKey={defaultValue}>
      <Label>Priority</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {TASK_PRIORITIES.map((p) => (
            <ListBox.Item key={p} id={p} textValue={humanize(p)}>
              {humanize(p)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/** New task: manual, or linked to selected code findings. */
export function CreateTaskButton({ orgId, findingIds }: { orgId: string; findingIds?: readonly string[] }) {
  const router = useRouter();
  const meId = useAuthUserId();
  const create = useMutation(createTaskMutationOptions(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mine, setMine] = useState(true);
  const count = findingIds?.length ?? 0;

  return (
    <FormModal title={count ? `Task for ${count} findings` : "New task"} triggerLabel={count ? `Create task (${count})` : "New task"}>
      {(close) => (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const parsed = CreateTaskSchema.safeParse({
              title: f.get("title"),
              description: String(f.get("description") ?? "").trim() || null,
              dueDate: String(f.get("dueDate") ?? "") || null,
              priority: f.get("priority"),
              assigneeUserId: mine ? meId : null,
              ...(count ? { findingIds: [...(findingIds ?? [])] } : {}),
            });
            if (!parsed.success) return setErrors(fieldErrors(parsed.error));
            setErrors({});
            create.mutate(parsed.data, {
              onSuccess: ({ id }) => {
                close();
                void router.navigate({ to: "/remediation/$taskId", params: { taskId: id } });
              },
            });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={create.isError ? toErrorMessage(create.error) : null} />
          <TextField name="title" isRequired fullWidth>
            <Label>Title</Label>
            <Input maxLength={300} />
            <FieldError />
          </TextField>
          <TextField name="description" fullWidth>
            <Label>Description</Label>
            <TextArea rows={3} maxLength={5000} />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="dueDate" type="date" fullWidth>
              <Label>Due</Label>
              <Input />
              <FieldError />
            </TextField>
            <PrioritySelect name="priority" defaultValue="medium" />
          </div>
          <Checkbox isSelected={mine} onChange={setMine}>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content>
              <Label>Assign to me</Label>
            </Checkbox.Content>
          </Checkbox>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Create task
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function TaskDetailView({ orgId, taskId }: { orgId: string; taskId: string }) {
  const { data } = useSuspenseQuery(taskQueryOptions(orgId, taskId));
  const t = data.task;
  const canWrite = useCan("data.write");
  const canApprove = useCan("data.approve");
  const meId = useAuthUserId();
  const update = useMutation(updateTaskMutationOptions(orgId, taskId));
  const targets = taskTargets(t.status, { canWrite, canApprove });

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={t.status} tones={TASK_STATUS_TONES} label={TASK_STATUS_LABEL[t.status]} />
          <StatusChip status={t.priority} tones={PRIORITY_TONES} />
          {t.overdue ? <StatusChip status="overdue" tones={{ overdue: "danger" }} label="Overdue" /> : null}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <FormMessage error={update.isError ? toErrorMessage(update.error) : null} />
        <div className="flex flex-wrap gap-2">
          {targets.map((to) =>
            taskNeedsNote(to) ? (
              <FormModal key={to} title="Won't do: risk decision" triggerLabel={TASK_STATUS_LABEL[to] ?? to} triggerVariant="outline">
                {(close) => (
                  <NoteMove
                    to={to}
                    isPending={update.isPending}
                    onSubmit={(statusNote) => update.mutate({ status: to, statusNote }, { onSuccess: close })}
                  />
                )}
              </FormModal>
            ) : (
              <Button
                key={to}
                size="sm"
                variant={to === "done" ? "primary" : "outline"}
                isPending={update.isPending && update.variables?.status === to}
                onPress={() => update.mutate({ status: to })}
              >
                {to === "todo" ? "Reopen" : `Mark ${(TASK_STATUS_LABEL[to] ?? to).toLowerCase()}`}
              </Button>
            ),
          )}
          {canWrite && meId && t.assigneeUserId !== meId ? (
            <Button size="sm" variant="ghost" isPending={update.isPending} onPress={() => update.mutate({ assigneeUserId: meId })}>
              Assign to me
            </Button>
          ) : null}
        </div>
      </header>
      <Card>
        <Card.Content>
          <KeyValue
            items={[
              ["From", SOURCE_LABEL[t.source] ?? t.source],
              ["Due", t.dueDate ? formatDate(t.dueDate) : null],
              ["Assignee", t.assigneeUserId === null ? "Unassigned" : t.assigneeUserId === meId ? "You" : "A colleague"],
              ["Description", <TextBlock key="d" text={t.description} />],
              ["Status note", t.statusNote ? <TextBlock key="n" text={t.statusNote} /> : null],
              ["Linked findings", data.findingIds.length ? String(data.findingIds.length) : null],
              ["Completed", t.completedAt ? formatDate(t.completedAt) : null],
            ]}
          />
        </Card.Content>
      </Card>
    </div>
  );
}

function NoteMove({ to, onSubmit, isPending }: { to: TaskStatus; onSubmit: (note: string) => void; isPending: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Form
      validationBehavior="aria"
      validationErrors={errors}
      onSubmit={(e) => {
        e.preventDefault();
        const note = String(new FormData(e.currentTarget).get("note") ?? "").trim();
        if (!note) return setErrors({ note: "Explain the risk decision" });
        onSubmit(note);
      }}
      className="flex flex-col gap-3 pb-2"
    >
      <TextField name="note" isRequired fullWidth>
        <Label>Why it won&apos;t be fixed</Label>
        <TextArea rows={3} maxLength={2000} />
        <FieldError />
      </TextField>
      <Button type="submit" variant="danger" isPending={isPending}>
        {TASK_STATUS_LABEL[to]}
      </Button>
    </Form>
  );
}
