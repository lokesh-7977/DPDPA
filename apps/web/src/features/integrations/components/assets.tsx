import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { DataTable, FormModal, KeyValue, StatusChip, type Column } from "../../../components/data/index.tsx";
import { EnumSelect, fd, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, humanize } from "../../../lib/formatters/index.ts";
import { createAssetMutation, setAssetBranchMutation } from "../../../mutations/integrations/index.ts";
import { assetDataMapQueryOptions, assetsQueryOptions } from "../../../queries/integrations/index.ts";
import type { listAssets } from "../../../server/functions/integrations/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import { branchProblem, REPO_FULL_NAME, REPO_PROVIDERS } from "../utils/integrations.ts";

type Asset = Awaited<ReturnType<typeof listAssets>>[number];
const SENSITIVITY_TONES = { low: "default", medium: "warning", high: "danger" } as const;

export function AssetTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(assetsQueryOptions(orgId));
  const columns: Column<Asset>[] = [
    {
      key: "name",
      header: "Repository",
      cell: (a) => (
        <Link to="/assets/$assetId" params={{ assetId: a.id }} className="font-medium hover:underline">
          {a.fullName}
        </Link>
      ),
    },
    { key: "provider", header: "Provider", cell: (a) => humanize(a.provider) },
    { key: "branch", header: "Baseline branch", cell: (a) => <code>{a.defaultBranch}</code> },
    { key: "created", header: "Added", cell: (a) => formatDate(a.createdAt) },
  ];
  return (
    <DataTable
      rows={data}
      columns={columns}
      rowKey={(a) => a.id}
      empty="No repositories yet. They appear on the first CI upload, or add one here."
      caption="Code repositories"
    />
  );
}

export function AddAssetButton({ orgId }: { orgId: string }) {
  const add = useMutation(createAssetMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  if (!useCan("data.write")) return null;
  return (
    <FormModal title="Register a repository" triggerLabel="Add repository">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const fullName = fd(f, "fullName");
            const defaultBranch = fd(f, "defaultBranch") || "main";
            const p = !REPO_FULL_NAME.test(fullName) ? "Repository as owner/name" : branchProblem(defaultBranch);
            setProblem(p);
            if (p) return;
            add.mutate({ provider: fd(f, "provider") as (typeof REPO_PROVIDERS)[number], fullName, defaultBranch }, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (add.isError ? toErrorMessage(add.error) : null)} />
          <EnumSelect name="provider" label="Provider" options={REPO_PROVIDERS} defaultValue="github" />
          <TextField name="fullName" isRequired fullWidth>
            <Label>Repository</Label>
            <Input maxLength={200} placeholder="acme/payments-api" />
          </TextField>
          <TextField name="defaultBranch" defaultValue="main" fullWidth>
            <Label>Baseline branch</Label>
            <Input maxLength={255} />
            <Description>Scans of this branch decide which findings are open.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={add.isPending}>
            Add
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function AssetView({ orgId, assetId }: { orgId: string; assetId: string }) {
  const { data } = useSuspenseQuery(assetDataMapQueryOptions(orgId, assetId));
  const canApprove = useCan("data.approve");
  const a = data.asset;
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">{humanize(a.provider)} repository</p>
        <h1 className="text-2xl font-semibold tracking-tight">{a.fullName}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          Baseline branch <code>{a.defaultBranch}</code>
          {canApprove ? <BranchButton orgId={orgId} assetId={assetId} current={a.defaultBranch} /> : null}
        </div>
      </header>

      <Section title="Where personal data goes">
        {Object.keys(data.bySinkType).length === 0 ? (
          <p className="text-sm text-muted">No flows found yet.</p>
        ) : (
          <KeyValue
            items={Object.entries(data.bySinkType).map(([sink, n]) => [
              humanize(sink),
              <span key={sink}>
                {n.flows} flows{n.risky ? <span className="text-danger"> · {n.risky} risky</span> : null}
              </span>,
            ])}
          />
        )}
      </Section>

      <Section title={`Personal data in the code (${data.elements.length})`}>
        {data.elements.length === 0 ? (
          <p className="text-sm text-muted">None found by the last baseline scan.</p>
        ) : (
          <ul className="flex flex-wrap gap-2 text-sm">
            {data.elements.map((e) => (
              <li key={e.name}>
                <StatusChip status={e.sensitivity ?? "low"} tones={SENSITIVITY_TONES} label={`${e.name} · ${e.occurrenceCount}`} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Flows">
        <ul className="flex max-h-[32rem] flex-col gap-1 overflow-auto text-xs">
          {data.flows.map((f, i) => (
            <li key={`${f.filePath ?? ""}:${f.line ?? ""}:${i}`} className={f.risky ? "text-danger" : undefined}>
              <code>
                {f.filePath ?? "?"}
                {f.line ? `:${f.line}` : ""}
              </code>{" "}
              {f.dataElements.join(", ")} → {f.sinkName ?? humanize(f.sinkType ?? "sink")}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function BranchButton({ orgId, assetId, current }: { orgId: string; assetId: string; current: string }) {
  const save = useMutation(setAssetBranchMutation(orgId, assetId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <FormModal title="Baseline branch" triggerLabel="Change" triggerVariant="outline">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const b = fd(new FormData(e.currentTarget), "branch");
            const p = branchProblem(b);
            setProblem(p);
            if (!p) save.mutate(b, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (save.isError ? toErrorMessage(save.error) : null)} />
          <TextField name="branch" defaultValue={current} isRequired fullWidth>
            <Label>Branch</Label>
            <Input maxLength={255} />
            <Description>Not changeable while the GitHub App scans this repository.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={save.isPending}>
            Save
          </Button>
        </Form>
      )}
    </FormModal>
  );
}
