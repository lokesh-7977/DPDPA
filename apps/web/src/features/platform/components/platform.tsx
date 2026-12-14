import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, DataTable, FormModal, StatusChip, type Column } from "../../../components/data/index.tsx";
import { fd, NoteForm, Section } from "../../../components/data/fields.tsx";
import { FilterSelect } from "../../../components/data/filter-select.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import {
  addRestrictionMutation,
  breakGlassMutation,
  createOrgMutation,
  endBreakGlassMutation,
  liftRestrictionMutation,
  orgStatusMutation,
} from "../../../mutations/platform/index.ts";
import { platformJobsQueryOptions, platformOrgsQueryOptions, restrictionsQueryOptions } from "../../../queries/platform/index.ts";
import { JOB_STATUSES, type listPlatformJobs, type listPlatformOrgs } from "../../../server/functions/platform/index.ts";
import { foreignCountryProblem } from "../../records/utils/records.ts";

type Org = Awaited<ReturnType<typeof listPlatformOrgs>>[number];
type Job = Awaited<ReturnType<typeof listPlatformJobs>>[number];
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

export function PlatformOrgs() {
  const { data } = useSuspenseQuery(platformOrgsQueryOptions());
  const status = useMutation(orgStatusMutation());
  const columns: Column<Org>[] = [
    {
      key: "name",
      header: "Organization",
      cell: (o) => (
        <span>
          <span className="font-medium">{o.name}</span>
          <span className="block text-xs text-muted">
            {o.slug}
            {o.legalName ? ` · ${o.legalName}` : ""}
            {o.isSdf ? " · SDF" : ""}
          </span>
        </span>
      ),
    },
    { key: "status", header: "Status", cell: (o) => <StatusChip status={o.status} tones={{ active: "success", suspended: "danger" }} /> },
    {
      key: "act",
      header: "",
      cell: (o) => (
        <span className="flex flex-wrap gap-2">
          {o.status === "active" ? (
            <ConfirmButton label="Suspend" confirmLabel="Suspend org" isPending={status.isPending} onConfirm={() => status.mutate({ orgId: o.id, status: "suspended" })} />
          ) : (
            <Button size="sm" variant="outline" isPending={status.isPending} onPress={() => status.mutate({ orgId: o.id, status: "active" })}>
              Reactivate
            </Button>
          )}
          <BreakGlass org={o} />
        </span>
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <FormMessage error={status.isError ? toErrorMessage(status.error) : null} />
      <DataTable rows={data} columns={columns} rowKey={(o) => o.id} empty="No organizations" caption="Organizations" />
    </div>
  );
}

export function CreateOrgButton() {
  const create = useMutation(createOrgMutation());
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <FormModal title="New organization" triggerLabel="New organization">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const slug = fd(f, "slug").toLowerCase();
            const p = !fd(f, "name") ? "Enter a name" : !SLUG.test(slug) ? "Slug: lowercase letters, digits, hyphens" : !fd(f, "adminEmail") ? "Enter the first admin's email" : null;
            setProblem(p);
            if (p) return;
            create.mutate(
              { name: fd(f, "name"), slug, adminEmail: fd(f, "adminEmail"), ...(fd(f, "legalName") ? { legalName: fd(f, "legalName") } : {}) },
              { onSuccess: close },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (create.isError ? toErrorMessage(create.error) : null)} />
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={200} />
          </TextField>
          <TextField name="slug" isRequired fullWidth>
            <Label>Slug</Label>
            <Input maxLength={64} placeholder="acme-india" />
            <Description>Used in public links (rights portal, notices, trust center).</Description>
          </TextField>
          <TextField name="legalName" fullWidth>
            <Label>Legal name</Label>
            <Input maxLength={300} />
          </TextField>
          <TextField name="adminEmail" type="email" isRequired fullWidth>
            <Label>First org admin</Label>
            <Input maxLength={254} />
            <Description>Invited by email.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Create and invite
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

/** Time-limited, read-only access to an org, with a recorded reason. */
function BreakGlass({ org }: { org: Org }) {
  const start = useMutation(breakGlassMutation());
  const end = useMutation(endBreakGlassMutation());
  const session = start.data && !end.isSuccess ? start.data : null;
  if (session) {
    return (
      <span className="flex items-center gap-2 text-xs">
        Read-only until {formatDateTime(session.expiresAt)}
        <Button size="sm" variant="ghost" isPending={end.isPending} onPress={() => end.mutate({ orgId: org.id, sessionId: session.id })}>
          End
        </Button>
      </span>
    );
  }
  return (
    <FormModal title={`Break-glass: ${org.name}`} triggerLabel="Break-glass" triggerVariant="outline">
      {(close) => (
        <div className="flex flex-col gap-3">
          <FormMessage error={start.isError ? toErrorMessage(start.error) : null} />
          <p className="text-sm text-muted">Read-only access for 30 minutes. The reason is recorded in the organization's audit trail.</p>
          <NoteForm
            label="Reason (ticket, what you need to see)"
            submit="Start read-only access"
            variant="primary"
            isPending={start.isPending}
            onSubmit={(reason) => start.mutate({ orgId: org.id, reason, minutes: 30 }, { onSuccess: close })}
          />
        </div>
      )}
    </FormModal>
  );
}

export function PlatformJobs({ status }: { status?: (typeof JOB_STATUSES)[number] }) {
  const { data } = useSuspenseQuery(platformJobsQueryOptions(status));
  const navigate = useNavigate({ from: "/platform/jobs" });
  const columns: Column<Job>[] = [
    { key: "type", header: "Job", cell: (j) => <code className="text-xs">{j.type}</code> },
    { key: "status", header: "Status", cell: (j) => <StatusChip status={j.status} tones={{ queued: "default", running: "accent", succeeded: "success", dead: "danger" }} /> },
    { key: "attempts", header: "Attempts", cell: (j) => `${j.attempts} / ${j.maxAttempts}` },
    { key: "error", header: "Last error", cell: (j) => (j.lastError ? <span className="text-danger">{j.lastError}</span> : "—") },
    { key: "when", header: "Created / runs", cell: (j) => `${formatDateTime(j.createdAt)} · ${formatDateTime(j.runAfter)}` },
  ];
  return (
    <div className="flex flex-col gap-3">
      <FilterSelect label="Status" value={status} options={JOB_STATUSES} onChange={(s) => navigate({ search: { status: s }, replace: true })} />
      <DataTable rows={data} columns={columns} rowKey={(j) => j.id} empty="No jobs" caption="Job queue" />
    </div>
  );
}

export function RestrictedCountries({ orgId }: { orgId: string | null }) {
  const { data } = useSuspenseQuery(restrictionsQueryOptions(orgId));
  const add = useMutation(addRestrictionMutation());
  const lift = useMutation(liftRestrictionMutation());
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-5">
      <Section title="Record a restriction (s.16(1) notification)">
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const el = e.currentTarget;
            const f = new FormData(el);
            const country = fd(f, "country").toUpperCase();
            const p = foreignCountryProblem(country) ?? (!fd(f, "notification") ? "Cite the Gazette notification" : !fd(f, "effectiveFrom") ? "Enter the date it applies from" : null);
            setProblem(p);
            if (p) return;
            add.mutate({ country, notification: fd(f, "notification"), effectiveFrom: fd(f, "effectiveFrom") }, { onSuccess: () => el.reset() });
          }}
          className="grid gap-3 sm:grid-cols-4 sm:items-end"
        >
          <TextField name="country" isRequired>
            <Label>Country</Label>
            <Input maxLength={2} placeholder="XX" />
          </TextField>
          <TextField name="notification" isRequired>
            <Label>Notification</Label>
            <Input maxLength={100} placeholder="G.S.R. 123(E)" />
          </TextField>
          <TextField name="effectiveFrom" type="date" isRequired>
            <Label>Effective from</Label>
            <Input />
          </TextField>
          <Button type="submit" variant="primary" isPending={add.isPending}>
            Record
          </Button>
          <div className="sm:col-span-4">
            <FormMessage error={problem ?? (add.isError ? toErrorMessage(add.error) : lift.isError ? toErrorMessage(lift.error) : null)} />
          </div>
        </Form>
      </Section>
      <Section title="Recorded restrictions">
        {data === null ? (
          <p className="text-sm text-muted">Join an organization to list restrictions here (they apply to every organization).</p>
        ) : data.length === 0 ? (
          <p className="text-sm text-muted">None.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-separator text-sm">
            {data.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>
                  <span className="font-medium">{r.country}</span> <span className="text-muted">{r.notification} · from {formatDate(r.effectiveFrom)}</span>
                  {r.liftedOn ? <span className="text-muted"> · lifted {formatDate(r.liftedOn)}</span> : null}
                </span>
                {!r.liftedOn ? (
                  <FormModal title={`Lift restriction on ${r.country}`} triggerLabel="Lift" triggerVariant="outline">
                    {(close) => (
                      <Form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const liftedOn = fd(new FormData(e.currentTarget), "liftedOn");
                          if (liftedOn) lift.mutate({ restrictionId: r.id, liftedOn }, { onSuccess: close });
                        }}
                        className="flex flex-col gap-3 pb-2"
                      >
                        <TextField name="liftedOn" type="date" isRequired fullWidth>
                          <Label>Lifted on</Label>
                          <Input />
                        </TextField>
                        <Button type="submit" variant="primary" isPending={lift.isPending}>
                          Lift
                        </Button>
                      </Form>
                    )}
                  </FormModal>
                ) : (
                  <StatusChip status="lifted" tones={{ lifted: "default" }} label={humanize("lifted")} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
