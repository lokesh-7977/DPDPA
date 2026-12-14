import { Link, type LinkProps } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { humanize } from "../../lib/formatters/index.ts";
import { Button, Chip, Modal, buttonVariants, type Tone } from "../ui/index.ts";

export { DataTable, type Column } from "./data-table.tsx";

/** Status as a soft chip; unknown statuses fall back to the default tone. */
export function StatusChip({
  status,
  tones,
  label,
}: {
  status: string;
  tones: Partial<Record<string, Tone>>;
  label?: string;
}) {
  return (
    <Chip size="sm" variant="soft" color={tones[status] ?? "default"}>
      {label ?? humanize(status)}
    </Chip>
  );
}

/** Two-step destructive action (no window.confirm: blocking dialogs hurt UX and automation). */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  isPending,
  variant = "danger",
  size = "sm",
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  isPending?: boolean;
  variant?: "danger" | "primary" | "outline";
  size?: "sm" | "md";
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button size={size} variant="outline" onPress={() => setConfirming(true)}>
        {label}
      </Button>
    );
  }
  return (
    <span className="inline-flex gap-2">
      <Button
        size={size}
        variant={variant}
        isPending={isPending}
        onPress={() => {
          onConfirm();
          setConfirming(false);
        }}
      >
        {confirmLabel}
      </Button>
      <Button size={size} variant="ghost" onPress={() => setConfirming(false)}>
        Cancel
      </Button>
    </span>
  );
}

/**
 * Previous / next by router links (state lives in the URL search, so back/forward and sharing a
 * link keep the page). `hasMore` = the page came back full.
 */
export function Pager({
  limit,
  offset,
  hasMore,
  linkProps,
}: {
  limit: number;
  offset: number;
  hasMore: boolean;
  linkProps: (offset: number) => LinkProps;
}) {
  if (offset === 0 && !hasMore) return null;
  const cls = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-2 text-sm">
      {offset > 0 ? (
        <Link {...linkProps(Math.max(0, offset - limit))} className={cls}>
          Previous
        </Link>
      ) : null}
      <span className="text-muted">
        {offset + 1}–{offset + limit}
      </span>
      {hasMore ? (
        <Link {...linkProps(offset + limit)} className={cls}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}

/** Dialog opened by a button; `children(close)` lets a form close it on success. */
export function FormModal({
  title,
  triggerLabel,
  triggerVariant = "primary",
  children,
}: {
  title: string;
  triggerLabel: string;
  triggerVariant?: "primary" | "outline" | "secondary";
  children: (close: () => void) => ReactNode;
}) {
  return (
    <Modal>
      <Button variant={triggerVariant} size="sm">
        {triggerLabel}
      </Button>
      <Modal.Backdrop isDismissable>
        <Modal.Container size="md">
          <Modal.Dialog>
            {({ close }) => (
              <>
                <Modal.Header>
                  <Modal.Heading>{title}</Modal.Heading>
                </Modal.Header>
                <Modal.Body>{children(close)}</Modal.Body>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

/** Free text from the API, rendered as text (never HTML), line breaks kept. */
export function TextBlock({ text, className }: { text: string | null | undefined; className?: string }) {
  if (!text) return <span className="text-muted">—</span>;
  return <p className={`whitespace-pre-wrap break-words ${className ?? ""}`}>{text}</p>;
}

/** Label / value list for detail pages. */
export function KeyValue({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="min-w-0">{value ?? <span className="text-muted">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
