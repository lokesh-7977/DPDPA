import type { ReactNode } from "react";
import { Card } from "../../../components/ui/index.ts";
import type { Section } from "../../../types/api.ts";

/**
 * Card for one dashboard section. A section the member's role cannot read, or that failed,
 * shows a short note instead of breaking the whole dashboard.
 */
export function SectionCard<T>({
  title,
  description,
  section,
  className,
  action,
  children,
}: {
  title: string;
  description?: string;
  section: Section<T>;
  className?: string;
  action?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  return (
    <Card className={className}>
      <Card.Header className="flex flex-row items-start justify-between gap-3">
        <div>
          <Card.Title>{title}</Card.Title>
          {description ? <Card.Description>{description}</Card.Description> : null}
        </div>
        {section.ok ? action : null}
      </Card.Header>
      <Card.Content>
        {section.ok ? (
          children(section.data)
        ) : (
          <p className="text-sm text-muted">
            {section.reason === "forbidden"
              ? "Your role cannot view this area."
              : "Could not load this right now. It retries automatically."}
          </p>
        )}
      </Card.Content>
    </Card>
  );
}

/** Big number with a caption, for counts at the top of a card. */
export function Stat({
  value,
  label,
  tone = "default",
}: {
  value: string | number;
  label: string;
  tone?: "default" | "danger" | "warning" | "success";
}) {
  const color =
    tone === "danger"
      ? "text-danger"
      : tone === "warning"
        ? "text-warning"
        : tone === "success"
          ? "text-success"
          : "text-foreground";
  return (
    <div>
      <p className={`text-3xl font-semibold tabular-nums ${color}`}>{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
