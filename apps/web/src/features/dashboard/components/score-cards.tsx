import { Chip, Label, ProgressBar } from "../../../components/ui/index.ts";
import { GRADE_TONE, readinessTone } from "../constants/index.ts";
import { useOverviewSection } from "../hooks/index.ts";
import { SectionCard } from "./section-card.tsx";

/** Headline score with grade, and where points are lost. */
export function ScoreCard({ orgId }: { orgId: string }) {
  const section = useOverviewSection(orgId, "score");
  return (
    <SectionCard title="Compliance score" description="Live, explainable 0–100" section={section}>
      {(s) => (
        <div className="flex flex-col gap-5">
          <div className="flex items-end gap-3">
            <span className="text-6xl font-semibold tabular-nums leading-none">{s.score}</span>
            <span className="pb-1 text-muted">/ 100</span>
            <Chip color={GRADE_TONE[s.grade]} variant="soft" className="mb-1 ml-auto">
              Grade {s.grade}
            </Chip>
          </div>
          {s.drivers.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
                Biggest losses
              </p>
              <ul className="flex flex-col gap-2">
                {s.drivers.slice(0, 3).map((d) => (
                  <li key={d.key} className="flex items-start justify-between gap-3 text-sm">
                    <span>
                      <span className="font-medium">{d.label}</span>
                      <span className="block text-xs text-muted">{d.detail}</span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-danger">−{d.lost}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted">No points lost. Keep evidence current.</p>
          )}
        </div>
      )}
    </SectionCard>
  );
}

/** Controls met per framework (DPDPA, AIGIS); stale evidence called out. */
export function ReadinessCard({ orgId }: { orgId: string }) {
  const section = useOverviewSection(orgId, "readiness");
  return (
    <SectionCard
      title="Control readiness"
      description="Met / applicable. Not determined never counts as met."
      section={section}
    >
      {(rows) =>
        rows.length === 0 ? (
          <p className="text-sm text-muted">Run the program setup to scope controls.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {rows.map((r) => (
              <ProgressBar
                key={r.framework}
                value={r.percent}
                color={readinessTone(r.percent)}
                size="sm"
              >
                <div className="flex justify-between text-sm">
                  <Label>{r.framework}</Label>
                  <span className="tabular-nums text-muted">
                    {r.met}/{r.applicable} · <ProgressBar.Output />
                  </span>
                </div>
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
                {r.stale > 0 ? (
                  <p className="text-xs text-warning">{r.stale} with expired evidence</p>
                ) : null}
              </ProgressBar>
            ))}
          </div>
        )
      }
    </SectionCard>
  );
}
