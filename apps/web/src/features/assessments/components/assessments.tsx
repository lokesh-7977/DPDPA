import { mutationOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { DataTable, KeyValue, StatusChip, type Column } from "../../../components/data/index.tsx";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Button, Card, Chip, Spinner, linkClass, type Tone } from "../../../components/ui/index.ts";
import { artifactHref } from "../../../lib/artifacts.ts";
import { toErrorMessage } from "../../../lib/errors/index.ts";
import { formatDateTime } from "../../../lib/formatters/index.ts";
import { assessmentListQueryOptions, assessmentQueryOptions, assessmentsKeys } from "../../../queries/assessments/index.ts";
import { createAssessment, listAssessments } from "../../../server/functions/assessments/index.ts";
import { useCan } from "../../auth/hooks/use-can.ts";

type Row = Awaited<ReturnType<typeof listAssessments>>[number];

const STATUS_TONES: Record<string, Tone> = { generating: "accent", ready: "success", failed: "danger" };
const GRADE_TONES: Record<string, Tone> = { A: "success", B: "success", C: "warning", D: "danger" };

const createOptions = (orgId: string) =>
  mutationOptions({
    mutationKey: ["assessments", orgId, "create"],
    mutationFn: () => createAssessment({ data: { orgId } }),
    onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: assessmentsKeys.all(orgId) }),
  });

/** Freeze the live score into an immutable assessment (DPO / admin). */
export function FreezeButton({ orgId }: { orgId: string }) {
  const router = useRouter();
  const create = useMutation(createOptions(orgId));
  if (!useCan("data.approve")) return null;
  return (
    <div className="flex flex-col items-end gap-2">
      <FormMessage error={create.isError ? toErrorMessage(create.error) : null} />
      <Button
        size="sm"
        variant="primary"
        isPending={create.isPending}
        onPress={() =>
          create.mutate(undefined, {
            onSuccess: ({ id }) => router.navigate({ to: "/assessments/$assessmentId", params: { assessmentId: id } }),
          })
        }
      >
        Freeze assessment
      </Button>
    </div>
  );
}

export function AssessmentTable({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(assessmentListQueryOptions(orgId));
  const columns: Column<Row>[] = [
    {
      key: "n",
      header: "Assessment",
      cell: (a) => (
        <Link to="/assessments/$assessmentId" params={{ assessmentId: a.id }} className="font-medium hover:underline">
          #{a.number}
        </Link>
      ),
    },
    { key: "score", header: "Score", cell: (a) => <span className="tabular-nums">{a.score}</span> },
    {
      key: "grade",
      header: "Grade",
      cell: (a) => (
        <Chip size="sm" variant="soft" color={GRADE_TONES[a.grade] ?? "default"}>
          {a.grade}
        </Chip>
      ),
    },
    { key: "status", header: "Report", cell: (a) => <StatusChip status={a.status} tones={STATUS_TONES} /> },
    { key: "date", header: "Frozen", cell: (a) => formatDateTime(a.createdAt) },
  ];
  return <DataTable rows={data} columns={columns} rowKey={(a) => a.id} empty="No assessments yet" caption="Assessments" />;
}

export function AssessmentDetailView({ orgId, assessmentId }: { orgId: string; assessmentId: string }) {
  const { data: a } = useSuspenseQuery(assessmentQueryOptions(orgId, assessmentId));
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end gap-4">
        <div>
          <p className="text-sm text-muted">Assessment #{a.number} · {formatDateTime(a.createdAt)}</p>
          <p className="text-5xl font-semibold tabular-nums">
            {a.score}
            <span className="text-lg text-muted"> / 100</span>
          </p>
        </div>
        <Chip variant="soft" color={GRADE_TONES[a.grade] ?? "default"} className="mb-2">
          Grade {a.grade}
        </Chip>
      </header>
      <Card>
        <Card.Header>
          <Card.Title>Report</Card.Title>
        </Card.Header>
        <Card.Content>
          {a.status === "generating" ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Spinner size="sm" aria-label="Generating" /> Generating the PDF report and evidence pack…
            </p>
          ) : a.status === "failed" ? (
            <p className="text-sm text-danger">Report generation failed. Freeze a new assessment to retry.</p>
          ) : (
            <KeyValue
              items={[
                ["PDF report", a.reportArtifactId ? <a key="r" className={linkClass} href={artifactHref(orgId, a.reportArtifactId)} download>Download PDF</a> : null],
                ["Evidence pack", a.evidenceArtifactId ? <a key="e" className={linkClass} href={artifactHref(orgId, a.evidenceArtifactId)} download>Download JSON</a> : null],
              ]}
            />
          )}
        </Card.Content>
      </Card>
      {a.summary ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <Card.Header>
              <Card.Title>Where points were lost</Card.Title>
            </Card.Header>
            <Card.Content>
              <ul className="flex flex-col gap-2 text-sm">
                {a.summary.drivers.map((d) => (
                  <li key={d.key} className="flex justify-between gap-3">
                    <span>
                      <span className="font-medium">{d.label}</span>
                      <span className="block text-xs text-muted">{d.detail}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-danger">−{d.lost}</span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title>Components</Card.Title>
            </Card.Header>
            <Card.Content>
              <ul className="flex flex-col gap-2 text-sm">
                {a.summary.components.map((c) => (
                  <li key={c.key} className="flex justify-between gap-3">
                    <span>{c.label}</span>
                    <span className="tabular-nums text-muted">
                      {c.value === null ? "No data" : `${Math.round(c.value * 100)}%`} · weight {c.weight}
                    </span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
