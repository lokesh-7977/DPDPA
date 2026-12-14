import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ConfirmButton, DataTable, FormModal, KeyValue, StatusChip, TextBlock, type Column } from "../../../components/data/index.tsx";
import { BoolField, CheckGroup, EnumSelect, fd, fdAll, fdBool, NoteForm, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Description, Form, Input, Label, ProgressBar, TextField } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime, humanize } from "../../../lib/formatters/index.ts";
import {
  addDomainMutation,
  addTestAccountMutation,
  cancelWebScanMutation,
  revokeAuthorizationMutation,
  revokeTestAccountMutation,
  signAuthorizationMutation,
  startWebScanMutation,
  verifyDomainMutation,
} from "../../../mutations/websites/index.ts";
import { webScanQueryOptions, websiteQueryOptions, websitesQueryOptions } from "../../../queries/websites/index.ts";
import type { getWebsite, listWebsites } from "../../../server/functions/websites/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import {
  authorizationProblem,
  DOMAIN_STATUS_TONES,
  localToIso,
  MAX_DEPTH,
  MAX_PAGES,
  parsePaths,
  SCAN_STATUS_TONES,
  SCAN_TYPE_LABEL,
  SCAN_TYPES,
  SEVERITY_TONES,
  type ScanType,
} from "../utils/websites.ts";

type Domain = Awaited<ReturnType<typeof listWebsites>>["domains"][number];
type Scan = Awaited<ReturnType<typeof listWebsites>>["scans"][number];
type Website = Awaited<ReturnType<typeof getWebsite>>;

function scanColumns(domains?: readonly Domain[]): Column<Scan>[] {
  return [
    {
      key: "when",
      header: "Scan",
      cell: (s) => (
        <Link to="/websites/scans/$scanId" params={{ scanId: s.id }} className="font-medium hover:underline">
          {formatDateTime(s.createdAt)}
          {domains ? <span className="block text-xs text-muted">{domains.find((d) => d.id === s.domainId)?.hostname ?? ""}</span> : null}
        </Link>
      ),
    },
    { key: "type", header: "Type", cell: (s) => humanize(s.scanType) },
    { key: "status", header: "Status", cell: (s) => <StatusChip status={s.status} tones={SCAN_STATUS_TONES} /> },
    { key: "pages", header: "Pages", cell: (s) => `${s.pagesFetched} / ${s.maxPages}` },
  ];
}

export function DomainTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(websitesQueryOptions(orgId));
  const columns: Column<Domain>[] = [
    {
      key: "host",
      header: "Website",
      cell: (d) => (
        <Link to="/websites/$domainId" params={{ domainId: d.id }} className="font-medium hover:underline">
          {d.hostname}
        </Link>
      ),
    },
    { key: "status", header: "Ownership", cell: (d) => <StatusChip status={d.status} tones={DOMAIN_STATUS_TONES} /> },
    { key: "verified", header: "Verified", cell: (d) => (d.verifiedAt ? `${formatDate(d.verifiedAt)} · ${humanize(d.method ?? "")}` : "—") },
    { key: "checked", header: "Last checked", cell: (d) => (d.lastCheckedAt ? formatDateTime(d.lastCheckedAt) : "—") },
  ];
  return (
    <div className="flex flex-col gap-5">
      <DataTable rows={data.domains} columns={columns} rowKey={(d) => d.id} empty="No websites yet" caption="Websites" />
      <Section title="Recent scans">
        <DataTable rows={data.scans} columns={scanColumns(data.domains)} rowKey={(s) => s.id} empty="No scans yet" caption="Recent scans" />
      </Section>
    </div>
  );
}

export function AddDomainButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const add = useMutation(addDomainMutation(orgId));
  if (!useCan("org.manage")) return null;
  return (
    <FormModal title="Add your website" triggerLabel="Add website">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const hostname = fd(new FormData(e.currentTarget), "hostname").toLowerCase();
            if (!hostname) return;
            add.mutate(hostname, {
              onSuccess: ({ id }) => {
                close();
                void router.navigate({ to: "/websites/$domainId", params: { domainId: id } });
              },
            });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={add.isError ? toErrorMessage(add.error) : null} />
          <TextField name="hostname" isRequired fullWidth>
            <Label>Domain name</Label>
            <Input maxLength={253} placeholder="www.example.in" />
            <Description>Only your organization's own public websites. You prove ownership next.</Description>
          </TextField>
          <Button type="submit" variant="primary" isPending={add.isPending}>
            Add
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function WebsiteView({ orgId, domainId }: { orgId: string; domainId: string }) {
  const { data } = useSuspenseQuery(websiteQueryOptions(orgId, domainId));
  const isAdmin = useCan("org.manage");
  const canApprove = useCan("data.approve");
  const d = data.domain;
  const activeAuths = data.authorizations.filter((a) => a.status === "active" && Date.parse(a.windowEnd) > Date.parse(data.now));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{d.hostname}</h1>
        <StatusChip status={d.status} tones={DOMAIN_STATUS_TONES} />
      </header>

      <Ownership orgId={orgId} site={data} canVerify={isAdmin} />

      <Section title="Scan authorizations" actions={isAdmin && d.status === "verified" ? <SignAuthorization orgId={orgId} domainId={domainId} site={data} /> : null}>
        <Authorizations orgId={orgId} site={data} canRevoke={canApprove} />
      </Section>

      <Section title="Test accounts (logged-in crawls)" actions={isAdmin ? <AddTestAccount orgId={orgId} domainId={domainId} /> : null}>
        <TestAccounts orgId={orgId} site={data} canRevoke={isAdmin} />
      </Section>

      <Section title="Scans" actions={canApprove && activeAuths.length ? <StartScan orgId={orgId} site={data} authorizations={activeAuths} /> : null}>
        {canApprove && !activeAuths.length ? <p className="mb-3 text-sm text-muted">A scan needs an active, signed authorization within its window.</p> : null}
        <DataTable rows={data.scans} columns={scanColumns()} rowKey={(s) => s.id} empty="No scans yet" caption="Scans" />
      </Section>
    </div>
  );
}

function Ownership({ orgId, site, canVerify }: { orgId: string; site: Website; canVerify: boolean }) {
  const verify = useMutation(verifyDomainMutation(orgId, site.domain.id));
  const i = site.domain.instructions;
  return (
    <Section title="Ownership">
      <div className="flex flex-col gap-4 text-sm">
        <p className="text-muted">Publish either of these, then check. Verified domains are re-checked every 30 days.</p>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
            <p className="font-medium">DNS TXT record</p>
            <KeyValue
              items={[
                ["Name", <code key="n" className="break-all">{i.dns_txt.name}</code>],
                ["Type", i.dns_txt.type],
                ["Value", <code key="v" className="break-all">{i.dns_txt.value}</code>],
              ]}
            />
            {canVerify ? (
              <Button size="sm" variant="outline" className="self-start" isPending={verify.isPending && verify.variables === "dns_txt"} onPress={() => verify.mutate("dns_txt")}>
                Check DNS
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
            <p className="font-medium">File on the website</p>
            <KeyValue
              items={[
                ["URL", <code key="u" className="break-all">{i.well_known_file.url}</code>],
                ["Content", <code key="c" className="break-all">{i.well_known_file.content}</code>],
              ]}
            />
            {canVerify ? (
              <Button
                size="sm"
                variant="outline"
                className="self-start"
                isPending={verify.isPending && verify.variables === "well_known_file"}
                onPress={() => verify.mutate("well_known_file")}
              >
                Check file
              </Button>
            ) : null}
          </div>
        </div>
        <FormMessage
          error={verify.isError ? toErrorMessage(verify.error) : verify.data && !verify.data.ok ? verify.data.detail : null}
          success={verify.data?.ok ? "Ownership verified" : null}
        />
        {site.checks.length ? (
          <details>
            <summary className="cursor-pointer text-muted">Check history</summary>
            <ul className="mt-2 flex flex-col gap-1 text-xs">
              {site.checks.map((c, n) => (
                <li key={`${c.createdAt}-${n}`}>
                  {formatDateTime(c.createdAt)} · {humanize(c.method)} · <span className={c.ok ? "text-success" : "text-danger"}>{c.ok ? "OK" : "Failed"}</span> — {c.detail}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Section>
  );
}

function Authorizations({ orgId, site, canRevoke }: { orgId: string; site: Website; canRevoke: boolean }) {
  const revoke = useMutation(revokeAuthorizationMutation(orgId));
  if (site.authorizations.length === 0) return <p className="text-sm text-muted">None signed yet.</p>;
  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={revoke.isError ? toErrorMessage(revoke.error) : null} />
      <ul className="flex flex-col divide-y divide-separator text-sm">
        {site.authorizations.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <span className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <StatusChip status={a.status} tones={{ active: "success", revoked: "default" }} />
                {formatDateTime(a.windowStart)} – {formatDateTime(a.windowEnd)} · {a.maxRps} req/s
              </span>
              <span className="text-xs text-muted">{a.scanTypes.map((t) => SCAN_TYPE_LABEL[t as ScanType] ?? t).join(" · ")}</span>
              <span className="text-xs text-muted">
                Paths {a.includePaths.join(", ")}
                {a.excludePaths.length ? ` · except ${a.excludePaths.join(", ")}` : ""}
              </span>
              <span className="text-xs text-muted">
                Signed by {a.signerName}, {a.signerTitle}, {formatDateTime(a.signedAt)} · terms v{a.termsVersion}
              </span>
            </span>
            {canRevoke && a.status === "active" ? (
              <FormModal title="Revoke authorization" triggerLabel="Revoke" triggerVariant="outline">
                {(close) => (
                  <NoteForm label="Reason" submit="Revoke" isPending={revoke.isPending} onSubmit={(reason) => revoke.mutate({ authorizationId: a.id, reason }, { onSuccess: close })} />
                )}
              </FormModal>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SignAuthorization({ orgId, domainId, site }: { orgId: string; domainId: string; site: Website }) {
  const sign = useMutation(signAuthorizationMutation(orgId, domainId));
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <FormModal title="Sign a scan authorization" triggerLabel="Sign authorization">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const draft = {
              scanTypes: fdAll(f, "scanTypes").filter((t): t is ScanType => (SCAN_TYPES as readonly string[]).includes(t)),
              includePaths: parsePaths(fd(f, "includePaths")),
              excludePaths: parsePaths(fd(f, "excludePaths")),
              windowStart: localToIso(fd(f, "windowStart")),
              windowEnd: localToIso(fd(f, "windowEnd")),
              maxRps: Number(fd(f, "maxRps")),
              signerName: fd(f, "signerName"),
              signerTitle: fd(f, "signerTitle"),
              acceptTerms: fdBool(f, "acceptTerms"),
            };
            const p = authorizationProblem(draft);
            setProblem(p);
            if (p) return;
            sign.mutate({ ...draft, acceptTerms: true, termsSha256: site.terms.sha256 }, { onSuccess: close });
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={problem ?? (sign.isError ? toErrorMessage(sign.error) : null)} />
          <CheckGroup name="scanTypes" legend="What may be scanned" options={SCAN_TYPES.map((t) => ({ id: t, label: SCAN_TYPE_LABEL[t] }))} selected={["web_crawl_public"]} />
          <TextField name="includePaths" defaultValue="/" isRequired fullWidth>
            <Label>Include paths</Label>
            <Input />
            <Description>Space or comma separated, each starting with /.</Description>
          </TextField>
          <TextField name="excludePaths" fullWidth>
            <Label>Exclude paths</Label>
            <Input placeholder="/admin /checkout" />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="windowStart" type="datetime-local" isRequired fullWidth>
              <Label>From</Label>
              <Input />
            </TextField>
            <TextField name="windowEnd" type="datetime-local" isRequired fullWidth>
              <Label>Until (max 90 days)</Label>
              <Input />
            </TextField>
          </div>
          <TextField name="maxRps" type="number" defaultValue="2" fullWidth>
            <Label>Max requests per second</Label>
            <Input min={1} max={10} />
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="signerName" isRequired fullWidth>
              <Label>Your name</Label>
              <Input maxLength={200} />
            </TextField>
            <TextField name="signerTitle" isRequired fullWidth>
              <Label>Your title</Label>
              <Input maxLength={200} />
            </TextField>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">Terms (version {site.terms.version})</summary>
            <TextBlock text={site.terms.text} className="mt-2 max-h-64 overflow-auto rounded-lg bg-surface-secondary p-3 text-xs" />
          </details>
          <BoolField name="acceptTerms" label="I accept these terms for my organization" />
          <Button type="submit" variant="primary" isPending={sign.isPending}>
            Sign
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

function TestAccounts({ orgId, site, canRevoke }: { orgId: string; site: Website; canRevoke: boolean }) {
  const revoke = useMutation(revokeTestAccountMutation(orgId));
  if (site.accounts.length === 0) return <p className="text-sm text-muted">No test accounts.</p>;
  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={revoke.isError ? toErrorMessage(revoke.error) : null} />
      <ul className="flex flex-col divide-y divide-separator text-sm">
        {site.accounts.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <span>
              <span className="font-medium">{a.label}</span>{" "}
              <span className="text-xs text-muted">
                login {a.loginPath} · marker “{a.loggedInMarker}”{a.lastUsedAt ? ` · last used ${formatDate(a.lastUsedAt)}` : ""}
              </span>
            </span>
            {a.active ? (
              canRevoke ? (
                <ConfirmButton label="Revoke" confirmLabel="Revoke and wipe" isPending={revoke.isPending} onConfirm={() => revoke.mutate(a.id)} />
              ) : null
            ) : (
              <StatusChip status="revoked" tones={{ revoked: "default" }} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Uncontrolled form: the password lives only in the DOM until submit, and the form is reset after. */
function AddTestAccount({ orgId, domainId }: { orgId: string; domainId: string }) {
  const add = useMutation(addTestAccountMutation(orgId, domainId));
  return (
    <FormModal title="Add a test account" triggerLabel="Add test account" triggerVariant="outline">
      {(close) => (
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            const el = e.currentTarget;
            const f = new FormData(el);
            const field = (k: string) => fd(f, k) || null;
            add.mutate(
              {
                label: fd(f, "label"),
                loginPath: fd(f, "loginPath"),
                loggedInMarker: fd(f, "loggedInMarker"),
                username: fd(f, "username"),
                password: String(f.get("password") ?? ""),
                usernameField: field("usernameField"),
                passwordField: field("passwordField"),
              },
              {
                onSettled: () => el.reset(),
                onSuccess: close,
              },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={add.isError ? toErrorMessage(add.error) : null} />
          <p className="text-sm text-warning">Use a dedicated account with test data, never a real customer's.</p>
          <TextField name="label" isRequired fullWidth>
            <Label>Label</Label>
            <Input maxLength={100} placeholder="QA shopper" />
          </TextField>
          <TextField name="loginPath" isRequired fullWidth>
            <Label>Login page path</Label>
            <Input maxLength={300} placeholder="/login" />
          </TextField>
          <TextField name="loggedInMarker" isRequired fullWidth>
            <Label>Text shown only when logged in</Label>
            <Input maxLength={200} placeholder="Sign out" />
          </TextField>
          <TextField name="username" isRequired fullWidth>
            <Label>Username</Label>
            <Input maxLength={320} autoComplete="off" />
          </TextField>
          <TextField name="password" type="password" isRequired fullWidth>
            <Label>Password</Label>
            <Input maxLength={500} autoComplete="new-password" />
            <Description>Encrypted by the API; never shown again.</Description>
          </TextField>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="usernameField" fullWidth>
              <Label>Username field name</Label>
              <Input maxLength={100} placeholder="auto-detect" />
            </TextField>
            <TextField name="passwordField" fullWidth>
              <Label>Password field name</Label>
              <Input maxLength={100} placeholder="auto-detect" />
            </TextField>
          </div>
          <Button type="submit" variant="primary" isPending={add.isPending}>
            Add
          </Button>
        </form>
      )}
    </FormModal>
  );
}

function StartScan({ orgId, site, authorizations }: { orgId: string; site: Website; authorizations: Website["authorizations"] }) {
  const router = useRouter();
  const start = useMutation(startWebScanMutation(orgId));
  const accounts = site.accounts.filter((a) => a.active);
  const NONE = "none";
  return (
    <FormModal title="Start a scan" triggerLabel="Start scan">
      {(close) => (
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const credential = fd(f, "credentialId");
            start.mutate(
              {
                authorizationId: fd(f, "authorizationId"),
                kind: fd(f, "kind") === "security" ? "security" : "privacy",
                credentialId: credential && credential !== NONE ? credential : null,
                activeProbes: fdBool(f, "activeProbes"),
                maxPages: Math.min(MAX_PAGES, Math.max(1, Number(fd(f, "maxPages")) || 50)),
                maxDepth: Math.min(MAX_DEPTH, Math.max(0, Number(fd(f, "maxDepth")) || 0)),
              },
              {
                onSuccess: ({ id }) => {
                  close();
                  void router.navigate({ to: "/websites/scans/$scanId", params: { scanId: id } });
                },
              },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={start.isError ? toErrorMessage(start.error) : null} />
          <EnumSelect
            name="authorizationId"
            label="Authorization"
            options={authorizations.map((a) => a.id)}
            optionLabel={(id) => {
              const a = authorizations.find((x) => x.id === id);
              return a ? `Until ${formatDate(a.windowEnd)} · ${a.scanTypes.length} scan types` : id;
            }}
          />
          <EnumSelect name="kind" label="Scan" options={["privacy", "security"]} optionLabel={(k) => (k === "privacy" ? "Privacy crawl (DPDPA findings)" : "Security checks")} />
          <EnumSelect
            name="credentialId"
            label="Log in as (privacy crawl)"
            options={[NONE, ...accounts.map((a) => a.id)]}
            optionLabel={(id) => (id === NONE ? "Public pages only" : (accounts.find((a) => a.id === id)?.label ?? id))}
            defaultValue={NONE}
          />
          <BoolField name="activeProbes" label="Safe active probes (security scan; needs that scan type authorized)" />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField name="maxPages" type="number" defaultValue="50" fullWidth>
              <Label>Max pages</Label>
              <Input min={1} max={MAX_PAGES} />
            </TextField>
            <TextField name="maxDepth" type="number" defaultValue="3" fullWidth>
              <Label>Max link depth</Label>
              <Input min={0} max={MAX_DEPTH} />
            </TextField>
          </div>
          <Button type="submit" variant="primary" isPending={start.isPending}>
            Start
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function WebScanView({ orgId, scanId }: { orgId: string; scanId: string }) {
  const { data } = useSuspenseQuery(webScanQueryOptions(orgId, scanId));
  const s = data.scan;
  const cancel = useMutation(cancelWebScanMutation(orgId, scanId));
  const canApprove = useCan("data.approve");
  const running = s.status === "queued" || s.status === "running";
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          {humanize(s.scanType)} · started {s.startedAt ? formatDateTime(s.startedAt) : "soon"}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Website scan</h1>
          <StatusChip status={s.status} tones={SCAN_STATUS_TONES} />
          <Link to="/websites/$domainId" params={{ domainId: s.domainId }} className="text-sm hover:underline">
            Website →
          </Link>
        </div>
        <ProgressBar aria-label="Pages fetched" value={s.pagesFetched} maxValue={s.maxPages} className="max-w-md" />
        <p className="text-xs text-muted">
          {s.pagesFetched} of up to {s.maxPages} pages · depth ≤ {s.maxDepth}
          {s.stopReason ? ` · ${s.stopReason}` : ""}
        </p>
        <FormMessage error={cancel.isError ? toErrorMessage(cancel.error) : null} />
        {running && canApprove ? (
          <ConfirmButton label="Stop scan" confirmLabel="Stop now" isPending={cancel.isPending} onConfirm={() => cancel.mutate()} />
        ) : null}
      </header>

      {s.summary ? (
        <Section title="Summary">
          <KeyValue
            items={[
              ["Consent banner", s.summary.cmp ?? <span className="text-warning">None detected</span>],
              ["Pages with forms", String(s.summary.pagesWithForms)],
              ["Trackers", s.summary.trackers.join(", ") || null],
              ["Third-party hosts", s.summary.thirdPartyHosts.join(", ") || null],
            ]}
          />
        </Section>
      ) : null}

      <Section title={`Findings (${data.findings.length})`}>
        {data.findings.length === 0 ? (
          <p className="text-sm text-muted">{running ? "Scanning…" : "No findings."}</p>
        ) : (
          <ul className="flex flex-col gap-3 text-sm">
            {data.findings.map((f, i) => (
              <li key={`${f.code}-${f.path ?? ""}-${i}`} className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <StatusChip status={f.severity} tones={SEVERITY_TONES} />
                  <span className="font-medium">{f.title}</span>
                  <span className="text-xs text-muted">{f.refs.join(", ")}</span>
                </span>
                {f.path ? <code className="text-xs text-muted">{f.path}</code> : null}
                {f.evidence.length ? (
                  <ul className="ml-4 list-disc text-xs text-muted">
                    {f.evidence.map((ev) => (
                      <li key={ev}>{ev}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {s.probes?.length ? (
        <Section title="Active probes">
          <ul className="flex flex-col gap-1 text-sm">
            {s.probes.map((p) => (
              <li key={`${p.code}-${p.path}`}>
                <StatusChip status={p.outcome} tones={{ exposed: "danger", ok: "success", skipped: "default", failed: "warning" }} /> <code>{p.path}</code>
                {p.note ? <span className="text-muted"> — {p.note}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title="Pages">
        <p className="mb-2 text-xs text-muted">
          {Object.entries(data.pageCounts)
            .map(([k, v]) => `${humanize(k)}: ${v}`)
            .join(" · ")}
        </p>
        <ul className="flex max-h-96 flex-col gap-1 overflow-auto text-xs">
          {data.pages.map((p) => (
            <li key={p.path}>
              <StatusChip status={p.status} tones={{ fetched: "success", failed: "danger", skipped: "default", queued: "default" }} /> <code>{p.path}</code>
              {p.httpStatus ? <span className="text-muted"> · {p.httpStatus}</span> : null}
              {p.note ? <span className="text-muted"> · {p.note}</span> : null}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
