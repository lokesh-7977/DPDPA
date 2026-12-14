import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, KeyValue, StatusChip, TextBlock } from "../../../components/data/index.tsx";
import { BoolField, CheckGroup, fd, fdAll, fdBool, fdOrNull, Section } from "../../../components/data/fields.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Form, Input, Label, TextArea, TextField, linkClass } from "../../../components/ui/index.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDate, formatDateTime } from "../../../lib/formatters/index.ts";
import { publishTrustMutation, saveTrustSettingsMutation, trustVisibilityMutation } from "../../../mutations/sharing/index.ts";
import { trustCenterQueryOptions } from "../../../queries/sharing/index.ts";
import type { getPublicTrust } from "../../../server/functions/sharing/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";

type Snapshot = Awaited<ReturnType<typeof getPublicTrust>>;

export function TrustCenterAdmin({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(trustCenterQueryOptions(orgId));
  const canEdit = useCan("data.approve");
  const isAdmin = useCan("org.manage");
  const save = useMutation(saveTrustSettingsMutation(orgId));
  const publish = useMutation(publishTrustMutation(orgId));
  const visibility = useMutation(trustVisibilityMutation(orgId));
  const [problem, setProblem] = useState<string | null>(null);
  const s = data.settings;

  return (
    <div className="flex flex-col gap-5">
      <Section
        title="Public page"
        actions={
          <span className="flex flex-wrap items-center gap-2">
            <StatusChip status={s.enabled ? "on" : "off"} tones={{ on: "success", off: "default" }} label={s.enabled ? "Public" : "Not public"} />
            {isAdmin ? (
              s.enabled ? (
                <ConfirmButton label="Turn off" confirmLabel="Take page down" isPending={visibility.isPending} onConfirm={() => visibility.mutate(false)} />
              ) : (
                <Button size="sm" variant="primary" isDisabled={!data.latest} isPending={visibility.isPending} onPress={() => visibility.mutate(true)}>
                  Make public
                </Button>
              )
            ) : null}
          </span>
        }
      >
        <FormMessage error={visibility.isError ? toErrorMessage(visibility.error) : publish.isError ? toErrorMessage(publish.error) : null} />
        <div className="flex flex-col gap-2 text-sm">
          {s.enabled ? (
            <p>
              Live at{" "}
              <Link to="/p/$slug/trust" params={{ slug: data.slug }} className={linkClass} target="_blank">
                /p/{data.slug}/trust
              </Link>
              . Visitors see the latest published snapshot, never live data.
            </p>
          ) : (
            <p className="text-muted">Publish a snapshot, then the org admin can make the page public.</p>
          )}
          <p className="text-muted">
            {data.latest ? `Version ${data.latest.version} published ${formatDateTime(data.latest.publishedAt)}.` : "Nothing published yet."}
            {data.history.length > 1 ? ` ${data.history.length} versions in total.` : ""}
          </p>
          {canEdit ? (
            <Button size="sm" variant="outline" className="self-start" isPending={publish.isPending} onPress={() => publish.mutate()}>
              Publish a new snapshot
            </Button>
          ) : null}
        </div>
      </Section>

      <Section title="What to show">
        {canEdit ? (
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const email = fdOrNull(f, "contactEmail");
              const p = email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "Enter a valid contact email" : null;
              setProblem(p);
              if (p) return;
              save.mutate({
                headline: fdOrNull(f, "headline"),
                overview: fdOrNull(f, "overview"),
                contactEmail: email,
                showReadiness: fdBool(f, "showReadiness"),
                showProcessors: fdBool(f, "showProcessors"),
                policyIds: fdAll(f, "policyIds").slice(0, 30),
              });
            }}
            className="flex flex-col gap-3"
          >
            <FormMessage error={problem ?? (save.isError ? toErrorMessage(save.error) : null)} success={save.isSuccess ? "Saved. Publish to make it visible." : null} />
            <TextField name="headline" defaultValue={s.headline ?? ""} fullWidth>
              <Label>Headline</Label>
              <Input maxLength={200} />
            </TextField>
            <TextField name="overview" defaultValue={s.overview ?? ""} fullWidth>
              <Label>Overview</Label>
              <TextArea rows={4} maxLength={5000} />
            </TextField>
            <TextField name="contactEmail" type="email" defaultValue={s.contactEmail ?? ""} fullWidth>
              <Label>Contact email</Label>
              <Input maxLength={254} />
            </TextField>
            <BoolField name="showReadiness" label="Show readiness per framework" defaultSelected={s.showReadiness} />
            <BoolField name="showProcessors" label="Show processors and their countries" defaultSelected={s.showProcessors} />
            <CheckGroup
              name="policyIds"
              legend="Policies to list (each needs an approved version)"
              options={data.policies.map((p) => ({ id: p.id, label: p.approved ? p.title : `${p.title} (no approved version)` }))}
              selected={s.policyIds}
              empty="No policies yet."
            />
            <Button type="submit" variant="primary" className="self-start" isPending={save.isPending}>
              Save
            </Button>
          </Form>
        ) : (
          <KeyValue
            items={[
              ["Headline", s.headline],
              ["Contact", s.contactEmail],
              ["Readiness shown", s.showReadiness ? "Yes" : "No"],
              ["Processors shown", s.showProcessors ? "Yes" : "No"],
            ]}
          />
        )}
      </Section>

      {data.latest ? (
        <Section title={`Preview · version ${data.latest.version}`}>
          <TrustSnapshotView snapshot={data.latest} />
        </Section>
      ) : null}
    </div>
  );
}

/** The published snapshot as visitors see it (also used by the public page). */
export function TrustSnapshotView({ snapshot: t, slug }: { snapshot: Snapshot; slug?: string }) {
  return (
    <div className="flex flex-col gap-5 text-sm">
      {t.headline ? <p className="text-lg font-medium">{t.headline}</p> : null}
      {t.overview ? <TextBlock text={t.overview} /> : null}
      <KeyValue
        items={[
          ["Organization", t.legalName ? `${t.organization} (${t.legalName})` : t.organization],
          ["Contact", t.contactEmail],
          ["Data Protection Officer", t.dpo ? [t.dpo.name, t.dpo.email].filter(Boolean).join(" · ") || null : null],
          ["Grievances", t.grievanceEmail],
        ]}
      />
      {t.readiness?.length ? (
        <div>
          <h3 className="mb-2 font-medium">Compliance readiness</h3>
          <ul className="flex flex-col gap-1">
            {t.readiness.map((r) => (
              <li key={r.framework}>
                {r.framework.replaceAll("_", " ")}: <span className="font-medium">{Math.round(r.percent)}%</span>{" "}
                <span className="text-muted">
                  ({r.met} of {r.applicable} controls)
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {t.processors?.length ? (
        <div>
          <h3 className="mb-2 font-medium">Processors</h3>
          <ul className="flex flex-col gap-1">
            {t.processors.map((p) => (
              <li key={`${p.name}-${p.country}`}>
                {p.name} <span className="text-muted">{p.country}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {t.policies.length ? (
        <div>
          <h3 className="mb-2 font-medium">Policies</h3>
          <ul className="flex flex-col gap-1">
            {t.policies.map((p) => (
              <li key={p.versionId}>
                {slug ? (
                  <Link to="/p/$slug/trust/policies/$versionId" params={{ slug, versionId: p.versionId }} className={linkClass}>
                    {p.title}
                  </Link>
                ) : (
                  p.title
                )}{" "}
                <span className="text-muted">
                  v{p.version} · approved {formatDate(p.approvedAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-xs text-muted">Published {formatDateTime(t.publishedAt)}</p>
    </div>
  );
}
