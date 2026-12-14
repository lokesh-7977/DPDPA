import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, FormModal, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { BoolField, CheckGroup, fd, fdAll, fdBool, fdOrNull, MemberName, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextArea, TextField, linkClass } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import { ORG_ROLES } from "../../../lib/validation/index.ts";
import { assignCourseMutation, completeAssignmentMutation, saveCourseMutation } from "../../../mutations/workforce/index.ts";
import { usersQueryOptions } from "../../../queries/users/options.ts";
import { myTrainingQueryOptions, trainingQueryOptions } from "../../../queries/workforce/index.ts";
import type { getMyTraining, getTraining } from "../../../server/functions/workforce/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { courseUrlProblem, recurrenceProblem } from "../utils/workforce.ts";

type Course = Awaited<ReturnType<typeof getTraining>>["courses"][number];
type Assignment = Awaited<ReturnType<typeof getTraining>>["report"]["assignments"][number];
type MyAssignment = Awaited<ReturnType<typeof getMyTraining>>[number];

/** Courses with completion counts; DPO / admin add, edit and assign. */
export function TrainingOverview({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(trainingQueryOptions(orgId));
  const canManage = useCan("data.approve");
  const counts = new Map(data.report.courses.map((c) => [c.courseId, c]));
  const columns: Column<Course>[] = [
    {
      key: "title",
      header: "Course",
      cell: (c) => (
        <span>
          <span className="font-medium">{c.title}</span>
          {c.description ? <span className="block text-xs text-muted">{c.description}</span> : null}
        </span>
      ),
    },
    { key: "rec", header: "Repeats", cell: (c) => (c.recurrenceDays ? `Every ${c.recurrenceDays} days` : "Once") },
    { key: "active", header: "Status", cell: (c) => <StatusChip status={c.active ? "active" : "inactive"} tones={{ active: "success", inactive: "default" }} /> },
    {
      key: "done",
      header: "Completed / open / overdue",
      cell: (c) => {
        const n = counts.get(c.id);
        return n ? (
          <span>
            {n.completed} / {n.open} / <span className={n.overdue ? "text-danger" : undefined}>{n.overdue}</span>
          </span>
        ) : (
          "—"
        );
      },
    },
    ...(canManage
      ? [
          {
            key: "act",
            header: "",
            cell: (c: Course) => (
              <span className="flex gap-2">
                {c.active ? <AssignButton orgId={orgId} course={c} /> : null}
                <CourseButton orgId={orgId} course={c} />
              </span>
            ),
          },
        ]
      : []),
  ];
  return <DataTable rows={data.courses} columns={columns} rowKey={(c) => c.id} empty="No courses yet" caption="Training courses" />;
}

export function OverdueTraining({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(trainingQueryOptions(orgId));
  const overdue = data.report.assignments.filter((a) => a.overdue && !a.completedAt);
  const columns: Column<Assignment>[] = [
    { key: "who", header: "Member", cell: (a) => <MemberName orgId={orgId} userId={a.userId} /> },
    { key: "course", header: "Course", cell: (a) => a.courseTitle },
    { key: "due", header: "Due", cell: (a) => <span className="text-danger">{formatDate(a.dueDate)}</span> },
  ];
  return (
    <Section title="Overdue">
      <DataTable rows={overdue} columns={columns} rowKey={(a) => a.id} empty="Nobody is overdue" caption="Overdue training" />
    </Section>
  );
}

export function CourseButton({ orgId, course }: { orgId: string; course?: Course }) {
  const save = useMutation(saveCourseMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  if (!useCan("data.approve")) return null;
  return (
    <FormModal title={course ? "Edit course" : "New course"} triggerLabel={course ? "Edit" : "New course"} triggerVariant={course ? "outline" : "primary"}>
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const url = fd(f, "contentUrl");
            const days = fd(f, "recurrenceDays");
            const body = fdOrNull(f, "body");
            const p =
              (!fd(f, "title") ? "Enter a title" : null) ??
              courseUrlProblem(url) ??
              recurrenceProblem(days) ??
              (!url && !body ? "Give a link or the course text" : null);
            setProblem(p);
            if (p) return;
            save.mutate(
              {
                ...(course ? { courseId: course.id, active: fdBool(f, "active") } : {}),
                course: { title: fd(f, "title"), description: fdOrNull(f, "description"), contentUrl: url || null, body, recurrenceDays: days ? Number(days) : null },
              },
              { onSuccess: close },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (save.isError ? toErrorMessage(save.error) : null)} />
          <TextField name="title" isRequired defaultValue={course?.title} fullWidth>
            <Label>Title</Label>
            <Input maxLength={200} />
          </TextField>
          <TextField name="description" defaultValue={course?.description ?? ""} fullWidth>
            <Label>Description</Label>
            <Input maxLength={2000} />
          </TextField>
          <TextField name="contentUrl" type="url" defaultValue={course?.contentUrl ?? ""} fullWidth>
            <Label>Link</Label>
            <Input placeholder="https://" />
          </TextField>
          <TextField name="body" defaultValue={course?.body ?? ""} fullWidth>
            <Label>Or the course text</Label>
            <TextArea rows={5} />
          </TextField>
          <TextField name="recurrenceDays" type="number" defaultValue={course?.recurrenceDays?.toString() ?? ""} fullWidth>
            <Label>Repeat every (days)</Label>
            <Input min={30} max={730} />
            <Description>Empty for a one-off course.</Description>
          </TextField>
          {course ? <BoolField name="active" label="Active" defaultSelected={course.active} /> : null}
          <Button type="submit" variant="primary" isPending={save.isPending}>
            Save
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

function AssignButton({ orgId, course }: { orgId: string; course: Course }) {
  const { data: members } = useSuspenseQuery(usersQueryOptions(orgId));
  const assign = useMutation(assignCourseMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <FormModal title={`Assign: ${course.title}`} triggerLabel="Assign" triggerVariant="outline">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const everyone = fdBool(f, "everyone");
            const roles = fdAll(f, "roles").filter((r): r is (typeof ORG_ROLES)[number] => (ORG_ROLES as readonly string[]).includes(r));
            const userIds = fdAll(f, "userIds");
            const dueDate = fd(f, "dueDate");
            const p = !dueDate ? "Pick a due date" : !everyone && roles.length === 0 && userIds.length === 0 ? "Choose who takes it" : null;
            setProblem(p);
            if (p) return;
            assign.mutate({ courseId: course.id, dueDate, everyone, roles, userIds });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage
            error={problem ?? (assign.isError ? toErrorMessage(assign.error) : null)}
            success={assign.data ? `Assigned to ${assign.data.assigned}${assign.data.skipped ? `, ${assign.data.skipped} already had it open` : ""}` : null}
          />
          <TextField name="dueDate" type="date" isRequired fullWidth>
            <Label>Due date</Label>
            <Input />
          </TextField>
          <BoolField name="everyone" label="Everyone in the organization" />
          <CheckGroup name="roles" legend="Or by role" options={ORG_ROLES.map((r) => ({ id: r, label: humanize(r) }))} />
          <CheckGroup name="userIds" legend="Or people" options={members.map((m) => ({ id: m.userId, label: m.name }))} />
          <div className="flex gap-2">
            <Button type="submit" variant="primary" isPending={assign.isPending}>
              Assign
            </Button>
            <Button variant="ghost" onPress={close}>
              Close
            </Button>
          </div>
        </Form>
      )}
    </FormModal>
  );
}

/** The signed-in member's own training. */
export function MyTraining({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(myTrainingQueryOptions(orgId));
  const complete = useMutation(completeAssignmentMutation(orgId));
  const open = data.filter((a) => !a.completedAt);
  const done = data.filter((a) => a.completedAt);
  return (
    <div className="flex flex-col gap-5">
      <FormMessage error={complete.isError ? toErrorMessage(complete.error) : null} />
      {open.length === 0 ? <p className="text-sm text-muted">Nothing to do. You are up to date.</p> : null}
      {open.map((a) => (
        <MyAssignmentCard key={a.id} a={a} isPending={complete.isPending} onComplete={() => complete.mutate(a.id)} />
      ))}
      {done.length ? (
        <Section title="Completed">
          <ul className="flex flex-col gap-1 text-sm">
            {done.map((a) => (
              <li key={a.id}>
                {a.courseTitle} <span className="text-xs text-muted">cycle {a.cycle} · {a.completedAt ? formatDate(a.completedAt) : ""}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

function MyAssignmentCard({ a, isPending, onComplete }: { a: MyAssignment; isPending: boolean; onComplete: () => void }) {
  return (
    <Section
      title={a.courseTitle}
      actions={<StatusChip status={a.overdue ? "overdue" : "open"} tones={{ overdue: "danger", open: "accent" }} label={`${a.overdue ? "Overdue" : "Due"} ${formatDate(a.dueDate)}`} />}
    >
      <div className="flex flex-col gap-3 text-sm">
        {a.description ? <p className="text-muted">{a.description}</p> : null}
        {a.contentUrl ? (
          <a href={a.contentUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Open the course
          </a>
        ) : null}
        {a.body ? <TextBlock text={a.body} className="max-h-96 overflow-auto rounded-lg bg-surface-secondary p-3" /> : null}
        <Button size="sm" variant="primary" className="self-start" isPending={isPending} onPress={onComplete}>
          Mark complete
        </Button>
      </div>
    </Section>
  );
}
