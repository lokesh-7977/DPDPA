import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { EmptyState } from "../../../components/shared/index.tsx";
import { Card } from "../../../components/ui/index.ts";
import { StatusChip, TextBlock } from "../../../components/data/index.tsx";
import { backlogQueryOptions } from "../../../queries/controls/index.ts";
import { CONTROL_STATUS_LABEL, CONTROL_STATUS_TONES } from "../constants/index.ts";
import { FRAMEWORKS } from "../schemas/index.ts";

/** Applicable controls not met yet, worst first, with what evidence would satisfy each. */
export function BacklogList({ orgId }: { orgId: string }) {
  const { data } = useSuspenseQuery(backlogQueryOptions(orgId));
  if (data.length === 0) return <EmptyState title="Every applicable control is met" />;
  return (
    <ol className="flex flex-col gap-3">
      {data.map((c) => {
        const framework = FRAMEWORKS.find((f) => f === c.framework);
        return (
          <Card key={`${c.framework}:${c.code}`}>
            <Card.Content className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {framework ? (
                  <Link to="/controls/$framework/$code" params={{ framework, code: c.code }} className="font-medium hover:underline">
                    <span className="text-muted">{c.code}</span> {c.title}
                  </Link>
                ) : (
                  <span className="font-medium">{c.title}</span>
                )}
                <StatusChip status={c.status} tones={CONTROL_STATUS_TONES} label={CONTROL_STATUS_LABEL[c.status]} />
                {c.pendingEvidence ? <span className="text-xs text-warning">{c.pendingEvidence} evidence to review</span> : null}
              </div>
              {c.evidenceGuidance ? <TextBlock text={c.evidenceGuidance} className="text-sm text-muted" /> : null}
            </Card.Content>
          </Card>
        );
      })}
    </ol>
  );
}
