import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton, FormModal, StatusChip, TextBlock } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { EmptyState } from "../../../components/shared/index.tsx";
import {
  Alert,
  Button,
  Card,
  Checkbox,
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
import { formatDate } from "../../../lib/formatters/index.ts";
import {
  createNoticeMutation,
  newVersionMutation,
  publishMutation,
  translationMutation,
  updateDraftMutation,
} from "../../../mutations/notices/index.ts";
import { purposesQueryOptions } from "../../../queries/consent/index.ts";
import { noticeVersionQueryOptions, noticesQueryOptions } from "../../../queries/notices/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";
import {
  contentFromFields,
  NOTICE_LANGUAGES,
  noticeVersionEditable,
  purposeField,
  type NoticeContent,
} from "../utils/notice.ts";

const STATUS_TONES = { draft: "warning", published: "success", retired: "default" } as const;
type Lang = (typeof NOTICE_LANGUAGES)[number];

export function NoticeList({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(noticesQueryOptions(orgId));
  const canWrite = useCan("data.write");
  const newVersion = useMutation(newVersionMutation(orgId));
  const router = useRouter();
  if (data.notices.length === 0) return <EmptyState title="No notices yet">Create the notice shown before asking for consent (s.5).</EmptyState>;
  return (
    <div className="flex flex-col gap-4">
      <FormMessage error={newVersion.isError ? toErrorMessage(newVersion.error) : null} />
      {data.notices.map(({ notice, versions }) => {
        const hasDraft = versions.some((v) => v.status === "draft");
        return (
          <Card key={notice.id}>
            <Card.Header className="flex flex-row items-start justify-between gap-3">
              <div>
                <Card.Title>{notice.name}</Card.Title>
                <Card.Description>{notice.code}</Card.Description>
              </div>
              {canWrite && !hasDraft ? (
                <Button
                  size="sm"
                  variant="outline"
                  isPending={newVersion.isPending}
                  onPress={() =>
                    newVersion.mutate(notice.id, {
                      onSuccess: ({ id }) => router.navigate({ to: "/notices/$versionId", params: { versionId: id } }),
                    })
                  }
                >
                  New version
                </Button>
              ) : null}
            </Card.Header>
            <Card.Content>
              <ul className="flex flex-col divide-y divide-separator text-sm">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2">
                    <Link to="/notices/$versionId" params={{ versionId: v.id }} className="font-medium hover:underline">
                      Version {v.versionNo}
                    </Link>
                    <span className="flex items-center gap-2">
                      {v.publishedAt ? <span className="text-xs text-muted">{formatDate(v.publishedAt)}</span> : null}
                      <StatusChip status={v.status} tones={STATUS_TONES} />
                    </span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>
        );
      })}
    </div>
  );
}

export function CreateNoticeButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createNoticeMutation(orgId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!useCan("data.write")) return null;
  return (
    <FormModal title="New notice" triggerLabel="New notice">
      {(close) => (
        <Form
          validationBehavior="aria"
          validationErrors={errors}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const code = String(f.get("code") ?? "").trim();
            const name = String(f.get("name") ?? "").trim();
            const next: Record<string, string> = {};
            if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(code)) next.code = "Lowercase letters, digits, _ -";
            if (!name) next.name = "Enter a name";
            setErrors(next);
            if (Object.keys(next).length) return;
            create.mutate(
              { code, name },
              {
                onSuccess: ({ versionId }) => {
                  close();
                  void router.navigate({ to: "/notices/$versionId", params: { versionId } });
                },
              },
            );
          }}
          className="flex flex-col gap-3 pb-2"
        >
          <FormMessage error={create.isError ? toErrorMessage(create.error) : null} />
          <TextField name="name" isRequired fullWidth>
            <Label>Name</Label>
            <Input maxLength={200} placeholder="Customer privacy notice" />
            <FieldError />
          </TextField>
          <TextField name="code" isRequired fullWidth>
            <Label>Code</Label>
            <Input maxLength={40} placeholder="main" />
            <Description>Used in the public link and recorded on consents (e.g. main.v2).</Description>
            <FieldError />
          </TextField>
          <Button type="submit" variant="primary" isPending={create.isPending}>
            Create
          </Button>
        </Form>
      )}
    </FormModal>
  );
}

export function NoticeVersionView({ orgId, versionId }: { orgId: string; versionId: string }) {
  const { data } = useSuspenseQuery(noticeVersionQueryOptions(orgId, versionId));
  const { data: notices } = useSuspenseQuery(noticesQueryOptions(orgId));
  const { data: purposes } = useSuspenseQuery(purposesQueryOptions(orgId));
  const v = data.version;
  const canWrite = useCan("data.write");
  const editable = noticeVersionEditable(v.status) && canWrite;
  const canApprove = useCan("data.approve");
  const publish = useMutation(publishMutation(orgId, versionId));
  const update = useMutation(updateDraftMutation(orgId, versionId));
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(data.purposes.map((p) => p.id)));
  const [lang, setLang] = useState<Lang>((data.translations[0]?.language as Lang | undefined) ?? "en");
  const languageName = new Map(notices.languages.map((l) => [l.code, l.name]));
  const current = data.translations.find((t) => t.language === lang)?.content ?? null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">{data.label}</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Version {v.versionNo}</h1>
          <StatusChip status={v.status} tones={STATUS_TONES} />
        </div>
        {v.status === "draft" ? (
          data.issues.length ? (
            <Alert status="warning">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Not ready to publish (r.3)</Alert.Title>
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {data.issues.map((i, n) => (
                    <li key={`${i.code}-${n}`}>
                      {i.language ? `${languageName.get(i.language) ?? i.language}: ` : ""}
                      {i.message}
                    </li>
                  ))}
                </ul>
              </Alert.Content>
            </Alert>
          ) : canApprove ? (
            <div className="flex flex-col gap-2">
              <FormMessage error={publish.isError ? toErrorMessage(publish.error) : null} />
              <ConfirmButton label="Publish" confirmLabel="Publish (text is frozen)" variant="primary" isPending={publish.isPending} onConfirm={() => publish.mutate()} />
            </div>
          ) : (
            <p className="text-sm text-muted">Ready: a DPO / admin can publish it.</p>
          )
        ) : null}
      </header>

      <Card>
        <Card.Header>
          <Card.Title>Purposes and links</Card.Title>
          <Card.Description>The notice must cover every purpose it is used for, with withdrawal and rights links (https).</Card.Description>
        </Card.Header>
        <Card.Content>
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const link = (k: string) => String(f.get(k) ?? "").trim() || null;
              update.mutate({
                purposeIds: [...selected],
                withdrawUrl: link("withdrawUrl"),
                rightsUrl: link("rightsUrl"),
                complaintUrl: link("complaintUrl"),
              });
            }}
            className="flex flex-col gap-3"
          >
            <FormMessage error={update.isError ? toErrorMessage(update.error) : null} success={update.isSuccess ? "Saved" : null} />
            <div className="grid gap-2 sm:grid-cols-2">
              {purposes.filter((p) => p.active).map((p) => (
                <Checkbox
                  key={p.id}
                  isDisabled={!editable}
                  isSelected={selected.has(p.id)}
                  onChange={(on) =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (on) next.add(p.id);
                      else next.delete(p.id);
                      return next;
                    })
                  }
                >
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <Checkbox.Content>
                    <Label>{p.name}</Label>
                  </Checkbox.Content>
                </Checkbox>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["withdrawUrl", "Withdraw consent link", v.withdrawUrl],
                  ["rightsUrl", "Exercise rights link", v.rightsUrl],
                  ["complaintUrl", "Complaint link (optional)", v.complaintUrl],
                ] as const
              ).map(([name, label, value]) => (
                <TextField key={name} name={name} type="url" defaultValue={value ?? ""} isReadOnly={!editable} fullWidth>
                  <Label>{label}</Label>
                  <Input placeholder="https://" />
                </TextField>
              ))}
            </div>
            {editable ? (
              <Button type="submit" size="sm" variant="outline" isPending={update.isPending} className="self-start">
                Save purposes and links
              </Button>
            ) : null}
          </Form>
        </Card.Content>
      </Card>

      <Card>
        <Card.Header className="flex flex-row flex-wrap items-end justify-between gap-3">
          <div>
            <Card.Title>Text</Card.Title>
            <Card.Description>English or any Eighth Schedule language (s.5(3)).</Card.Description>
          </div>
          <Select className="w-56" selectedKey={lang} onSelectionChange={(k) => {
            const l = NOTICE_LANGUAGES.find((x) => x === k);
            if (l) setLang(l);
          }}>
            <Label>Language</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {NOTICE_LANGUAGES.map((l) => (
                  <ListBox.Item key={l} id={l} textValue={languageName.get(l) ?? l}>
                    {languageName.get(l) ?? l}
                    {data.translations.some((t) => t.language === l) ? " ✓" : ""}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </Card.Header>
        <Card.Content>
          {editable ? (
            <TranslationForm
              key={`${lang}-${versionId}`}
              orgId={orgId}
              versionId={versionId}
              language={lang}
              purposes={data.purposes}
              current={current}
            />
          ) : current ? (
            <NoticeText content={current} purposes={data.purposes} />
          ) : (
            <p className="text-sm text-muted">No text in this language.</p>
          )}
        </Card.Content>
      </Card>
    </div>
  );
}

function TranslationForm({
  orgId,
  versionId,
  language,
  purposes,
  current,
}: {
  orgId: string;
  versionId: string;
  language: Lang;
  purposes: readonly { id: string; code: string; name: string; dataCategories: string[] }[];
  current: NoticeContent | null;
}) {
  const save = useMutation(translationMutation(orgId, versionId));
  const codes = purposes.map((p) => p.code);
  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault();
        const fields = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));
        save.mutate({ language, content: contentFromFields(fields, codes) });
      }}
      className="flex flex-col gap-3"
    >
      <FormMessage error={save.isError ? toErrorMessage(save.error) : null} success={save.isSuccess ? "Saved" : null} />
      <TextField name="title" defaultValue={current?.title ?? ""} fullWidth>
        <Label>Title</Label>
        <Input maxLength={200} />
      </TextField>
      <TextField name="introduction" defaultValue={current?.introduction ?? ""} fullWidth>
        <Label>Introduction</Label>
        <TextArea rows={3} maxLength={5000} />
      </TextField>
      {purposes.map((p) => (
        <fieldset key={p.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-medium">{p.name}</legend>
          <TextField name={purposeField(p.code, "description")} defaultValue={current?.purposes[p.code]?.description ?? ""} fullWidth>
            <Label>What it is for</Label>
            <TextArea rows={2} maxLength={3000} />
          </TextField>
          <TextField name={purposeField(p.code, "personalData")} defaultValue={current?.purposes[p.code]?.personalData ?? p.dataCategories.join(", ")} fullWidth>
            <Label>Personal data used (itemised)</Label>
            <TextArea rows={2} maxLength={3000} />
          </TextField>
        </fieldset>
      ))}
      {(
        [
          ["withdrawal", "How to withdraw consent"],
          ["rights", "Your rights and how to exercise them"],
          ["complaint", "How to complain to the Data Protection Board"],
        ] as const
      ).map(([name, label]) => (
        <TextField key={name} name={name} defaultValue={current?.[name] ?? ""} fullWidth>
          <Label>{label}</Label>
          <TextArea rows={3} maxLength={3000} />
        </TextField>
      ))}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" isPending={save.isPending}>
          Save text
        </Button>
        {current ? (
          <ConfirmButton label="Remove language" confirmLabel="Remove this language" isPending={save.isPending} onConfirm={() => save.mutate({ language, content: null })} />
        ) : null}
      </div>
    </Form>
  );
}

/** Read-only notice text (published / retired versions, and the public page). */
export function NoticeText({
  content,
  purposes,
}: {
  content: NoticeContent;
  purposes: readonly { code: string; name?: string }[];
}) {
  return (
    <article className="flex flex-col gap-4 text-sm">
      <h2 className="text-lg font-semibold">{content.title}</h2>
      <TextBlock text={content.introduction} />
      {purposes.map((p) => {
        const block = content.purposes[p.code];
        if (!block) return null;
        return (
          <section key={p.code} className="flex flex-col gap-1">
            <h3 className="font-medium">{p.name ?? p.code}</h3>
            <TextBlock text={block.description} />
            <p className="text-muted">Personal data: {block.personalData}</p>
          </section>
        );
      })}
      <section>
        <h3 className="font-medium">Withdrawing consent</h3>
        <TextBlock text={content.withdrawal} />
      </section>
      <section>
        <h3 className="font-medium">Your rights</h3>
        <TextBlock text={content.rights} />
      </section>
      <section>
        <h3 className="font-medium">Complaints</h3>
        <TextBlock text={content.complaint} />
      </section>
    </article>
  );
}
