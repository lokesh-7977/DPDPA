import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ConfirmButton, DataTable, FormModal, KeyValue, Pager, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FileField, fd, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextField, buttonVariants } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import type { Paging } from "../../../lib/paging.ts";
import {
  connectAwsMutation,
  connectWorkspaceMutation,
  githubInstallMutation,
  githubRepoMutation,
  moveIntegrationMutation,
} from "../../../mutations/integrations/index.ts";
import { githubQueryOptions, integrationQueryOptions, integrationsQueryOptions } from "../../../queries/integrations/index.ts";
import type { getGithub, listIntegrations } from "../../../server/functions/integrations/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { keyFileProblem, parseRegions, ROLE_ARN, SEVERITY_TONES, SYNC_TONES } from "../utils/integrations.ts";

type Integration = Awaited<ReturnType<typeof listIntegrations>>[number];
type Repo = Awaited<ReturnType<typeof getGithub>>["repositories"][number];

export function IntegrationTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(integrationsQueryOptions(orgId));
  const columns: Column<Integration>[] = [
    {
      key: "name",
      header: "Connection",
      cell: (i) => (
        <Link to="/integrations/$integrationId" params={{ integrationId: i.id }} className="font-medium hover:underline">
          {i.name}
          <span className="block text-xs text-muted">{i.kind === "aws" ? "AWS" : "Google Workspace"}</span>
        </Link>
      ),
    },
    { key: "status", header: "Status", cell: (i) => <StatusChip status={i.active ? "active" : "revoked"} tones={{ active: "success", revoked: "default" }} /> },
    {
      key: "sync",
      header: "Last sync",
      cell: (i) =>
        i.lastSyncAt ? (
          <span>
            {formatDateTime(i.lastSyncAt)} {i.lastSyncStatus ? <StatusChip status={i.lastSyncStatus} tones={SYNC_TONES} /> : null}
          </span>
        ) : (
          "Never"
        ),
    },
  ];
  return <DataTable rows={data} columns={columns} rowKey={(i) => i.id} empty="No cloud accounts connected" caption="Integrations" />;
}

export function ConnectButtons({ orgId }: { orgId: string }) {
  if (!useCan("org.manage")) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <ConnectAws orgId={orgId} />
      <ConnectWorkspace orgId={orgId} />
    </div>
  );
}

function ConnectAws({ orgId }: { orgId: string }) {
  const router = useRouter();
  const connect = useMutation(connectAwsMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <FormModal title="Connect AWS (read-only)" triggerLabel="Connect AWS" triggerVariant="outline">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const roleArn = fd(f, "roleArn");
            const { regions, problem: rp } = parseRegions(fd(f, "regions"));
            const p = !fd(f, "name") ? "Name the connection" : !ROLE_ARN.test(roleArn) ? "Role ARN like arn:aws:iam::123456789012:role/dpdpa-readonly" : rp;
            setProblem(p);
            if (p) return;
            connect.mutate(
              { name: fd(f, "name"), roleArn, regions },
              {
                onSuccess: ({ id }) => {
                  close();
                  void router.navigate({ to: "/integrations/$integrationId", params: { integrationId: id } });
                },
              },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (connect.isError ? toErrorMessage(connect.error) : null)} />
          <p className="text-sm text-muted">
            Create a read-only cross-account role first (see the cloud guide). The next page shows the external ID to put in its trust policy.
          </p>
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={100} placeholder="Production account" />
          </TextField>
          <TextField name="roleArn" isRequired fullWidth>
            <Label>Role ARN</Label>
            <Input maxLength={200} placeholder="arn:aws:iam::123456789012:role/dpdpa-readonly" />
          </TextField>
          <TextField name="regions" defaultValue="ap-south-1" isRequired fullWidth>
            <Label>Regions</Label>
            <Input />
            <Description>Comma separated region codes.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={connect.isPending}>
            Connect
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

/** The key file is read in the browser and sent once; the form is reset and nothing is kept. */
function ConnectWorkspace({ orgId }: { orgId: string }) {
  const router = useRouter();
  const connect = useMutation(connectWorkspaceMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>, close: () => void) {
    e.preventDefault();
    const el = e.currentTarget;
    const f = new FormData(el);
    const file = f.get("file");
    if (!(file instanceof File) || file.size === 0) return setProblem("Choose the service-account key file");
    const early = keyFileProblem(file, null);
    if (early) return setProblem(early);
    const text = await file.text();
    const p = keyFileProblem(file, text) ?? (!fd(f, "domain") || !fd(f, "adminEmail") ? "Enter the domain and an admin email" : null);
    setProblem(p);
    if (p) return;
    connect.mutate(
      { name: fd(f, "name") || fd(f, "domain"), domain: fd(f, "domain"), adminEmail: fd(f, "adminEmail"), serviceAccountKey: text },
      {
        onSettled: () => el.reset(),
        onSuccess: ({ id }) => {
          close();
          void router.navigate({ to: "/integrations/$integrationId", params: { integrationId: id } });
        },
      },
    );
  }

  return (
    <FormModal title="Connect Google Workspace (read-only)" triggerLabel="Connect Google Workspace" triggerVariant="outline">
      {(close) => (
        <form onSubmit={(e) => void onSubmit(e, close)} className="flex flex-col gap-3 pb-2">
          <FormMessage error={problem ?? (connect.isError ? toErrorMessage(connect.error) : null)} />
          <TextField name="name" fullWidth>
            <Label>Name</Label>
            <Input maxLength={100} placeholder="Company Workspace" />
          </TextField>
          <TextField name="domain" isRequired fullWidth>
            <Label>Primary domain</Label>
            <Input maxLength={253} placeholder="example.in" />
          </TextField>
          <TextField name="adminEmail" type="email" isRequired fullWidth>
            <Label>Admin to act as</Label>
            <Input maxLength={320} />
            <Description>Domain-wide delegation impersonates this admin, read-only.</Description>
          </TextField>
          <FileField label="Service-account key (.json)" accept="application/json,.json" hint="Encrypted by the API; never shown again." />
          <Button type="submit" variant="primary" isPending={connect.isPending}>
            Connect
          </Button>
        </form>
      )}
    </FormModal>
  );
}

export function IntegrationView({ orgId, integrationId, paging }: { orgId: string; integrationId: string; paging: Paging }) {
  const { data } = useSuspenseQuery(integrationQueryOptions(orgId, integrationId, paging));
  const i = data.integration;
  const isAdmin = useCan("org.manage");
  const canSync = useCan("data.approve");
  const move = useMutation(moveIntegrationMutation(orgId, integrationId));
  const hasMore = data.resources.length === paging.limit || data.findings.length === paging.limit;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">{i.kind === "aws" ? "AWS account" : "Google Workspace"}</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{i.name}</h1>
          <StatusChip status={i.active ? "active" : "revoked"} tones={{ active: "success", revoked: "default" }} />
        </div>
        <FormMessage error={move.isError ? toErrorMessage(move.error) : null} success={move.isSuccess && move.variables === "sync" ? "Sync queued" : null} />
        {i.active ? (
          <div className="flex flex-wrap gap-2">
            {canSync ? (
              <Button size="sm" variant="primary" isPending={move.isPending && move.variables === "sync"} onPress={() => move.mutate("sync")}>
                Sync now
              </Button>
            ) : null}
            {isAdmin ? <ConfirmButton label="Disconnect" confirmLabel="Disconnect and wipe key" isPending={move.isPending} onConfirm={() => move.mutate("revoke")} /> : null}
          </div>
        ) : null}
      </header>

      <Section title="Connection">
        <KeyValue
          items={
            i.kind === "aws"
              ? [
                  ["Role ARN", i.config.roleArn ? <code key="r" className="break-all">{i.config.roleArn}</code> : null],
                  ["External ID", i.config.externalId ? <code key="e" className="break-all">{i.config.externalId}</code> : null],
                  ["Regions", i.config.regions.join(", ") || null],
                ]
              : [
                  ["Domain", i.config.domain],
                  ["Admin", i.config.adminEmail],
                ]
          }
        />
      </Section>

      <Section title={`Findings (${data.findings.length}${data.findings.length === paging.limit ? "+" : ""})`}>
        {data.findings.length === 0 ? (
          <p className="text-sm text-muted">No open findings from the last successful sync.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {data.findings.map((f, n) => (
              <li key={`${f.code}-${f.resource}-${n}`} className="flex flex-wrap items-start gap-2">
                <StatusChip status={f.severity} tones={SEVERITY_TONES} />
                <span>
                  <span className="font-medium">{f.resource}</span> — {f.message} <span className="text-xs text-muted">{f.citation}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Data stores">
        <DataTable
          rows={data.resources}
          rowKey={(r) => `${r.kind}:${r.region}:${r.name}`}
          empty="Nothing found yet"
          caption="Data stores"
          columns={[
            { key: "name", header: "Name", cell: (r) => r.name },
            { key: "kind", header: "Kind", cell: (r) => humanize(r.kind) },
            { key: "where", header: "Region", cell: (r) => `${r.region}${r.country ? ` (${r.country})` : ""}` },
            { key: "enc", header: "Encrypted", cell: (r) => yesNo(r.encrypted) },
            { key: "pub", header: "Public", cell: (r) => (r.publicAccess ? <span className="text-danger">Yes</span> : yesNo(r.publicAccess)) },
            { key: "bk", header: "Backups", cell: (r) => yesNo(r.backups) },
            { key: "log", header: "Logging", cell: (r) => yesNo(r.logging) },
          ]}
        />
        <Pager
          limit={paging.limit}
          offset={paging.offset}
          hasMore={hasMore}
          linkProps={(offset) => ({ to: "/integrations/$integrationId", params: { integrationId }, search: { ...paging, offset } })}
        />
      </Section>

      <Section title="Sync history">
        <ul className="flex flex-col gap-1 text-sm">
          {data.syncs.length === 0 ? <li className="text-muted">No syncs yet.</li> : null}
          {data.syncs.map((s) => (
            <li key={s.startedAt}>
              <StatusChip status={s.status} tones={SYNC_TONES} /> {formatDateTime(s.finishedAt)} · {s.resources} stores · {s.findings} findings
              {s.error ? <span className="text-danger"> · {s.error}</span> : null}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

const yesNo = (v: boolean | null) => (v === null ? <span className="text-muted">Unknown</span> : v ? "Yes" : "No");

/* ─── GitHub App ──────────────────────────────────────────────────────────── */

const GITHUB_MESSAGES: Record<string, string> = {
  connected: "GitHub connected.",
  updated: "GitHub settings updated.",
  failed: "The GitHub install could not be linked. Start it again from this page.",
  unavailable: "The service is unavailable. Try again shortly.",
};

export function GithubView({ orgId, notice }: { orgId: string; notice?: string }) {
  const { data } = useSuspenseQuery(githubQueryOptions(orgId));
  const isAdmin = useCan("org.manage");
  const canScan = useCan("data.approve");
  const install = useMutation(githubInstallMutation(orgId));
  const repo = useMutation(githubRepoMutation(orgId));
  const active = data.installations.filter((i) => i.status === "active");
  const message = notice ? GITHUB_MESSAGES[notice] : undefined;

  const columns: Column<Repo>[] = [
    {
      key: "name",
      header: "Repository",
      cell: (r) => (
        <span>
          <span className="font-medium">{r.fullName}</span>
          <span className="block text-xs text-muted">
            {r.private ? "Private" : "Public"}
            {r.defaultBranch ? ` · ${r.defaultBranch}` : ""}
          </span>
        </span>
      ),
    },
    { key: "enabled", header: "Scanning", cell: (r) => <StatusChip status={r.enabled ? "on" : "off"} tones={{ on: "success", off: "default" }} /> },
    {
      key: "last",
      header: "Last scan",
      cell: (r) =>
        r.lastScanAt ? (
          <span>
            {formatDateTime(r.lastScanAt)} {r.lastScanStatus ? <StatusChip status={r.lastScanStatus} tones={SYNC_TONES} /> : null}
            {r.lastScanError ? <span className="block text-xs text-danger">{r.lastScanError}</span> : null}
          </span>
        ) : (
          "—"
        ),
    },
    ...(canScan
      ? [
          {
            key: "act",
            header: "",
            cell: (r: Repo) => (
              <span className="flex gap-2">
                <Button size="sm" variant="outline" isPending={repo.isPending} onPress={() => repo.mutate({ repoId: r.id, action: r.enabled ? "disable" : "enable" })}>
                  {r.enabled ? "Turn off" : "Turn on"}
                </Button>
                {r.enabled ? (
                  <Button size="sm" variant="ghost" isPending={repo.isPending} onPress={() => repo.mutate({ repoId: r.id, action: "scan" })}>
                    Scan now
                  </Button>
                ) : null}
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-5">
      {message ? <FormMessage error={notice === "failed" || notice === "unavailable" ? message : null} success={notice === "connected" || notice === "updated" ? message : null} /> : null}
      <Section
        title="Installations"
        actions={
          isAdmin ? (
            install.data ? (
              <a href={install.data.url} className={buttonVariants({ variant: "primary", size: "sm" })} rel="noopener noreferrer">
                Continue on GitHub
              </a>
            ) : (
              <Button size="sm" variant="primary" isPending={install.isPending} onPress={() => install.mutate()}>
                Install the GitHub App
              </Button>
            )
          ) : null
        }
      >
        <FormMessage error={install.isError ? toErrorMessage(install.error) : null} />
        {data.installations.length === 0 ? (
          <p className="text-sm text-muted">Not installed. The org admin installs the App on the GitHub account that owns your repositories.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {data.installations.map((i) => (
              <li key={i.id}>
                <span className="font-medium">{i.accountLogin}</span> <span className="text-xs text-muted">{i.accountType}</span>{" "}
                <StatusChip status={i.status} tones={{ active: "success", suspended: "warning", removed: "default" }} />
                <span className="text-xs text-muted"> · since {formatDate(i.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Repositories">
        <FormMessage error={repo.isError ? toErrorMessage(repo.error) : null} success={repo.isSuccess && repo.variables?.action === "scan" ? "Scan queued" : null} />
        {active.length === 0 && data.repositories.length > 0 ? <p className="mb-2 text-sm text-warning">No active installation: scanning can't be turned on.</p> : null}
        <DataTable rows={data.repositories} columns={columns} rowKey={(r) => r.id} empty="No repositories shared with the App" caption="GitHub repositories" />
      </Section>
    </div>
  );
}
