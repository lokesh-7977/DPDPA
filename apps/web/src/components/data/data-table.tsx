import type { ReactNode } from "react";
import { cn } from "../../lib/utils/cn.ts";
import { EmptyState } from "../shared/index.tsx";
import { Card } from "../ui/index.ts";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
};

/**
 * Plain semantic table in a HeroUI card. Rows are rendered from already-shaped data; keep
 * `cell` functions cheap (no hooks), so a refetch only re-renders changed rows' text.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  empty = "Nothing here yet",
  caption,
}: {
  rows: readonly T[];
  columns: readonly Column<T>[];
  rowKey: (row: T) => string;
  empty?: string;
  caption?: string;
}) {
  if (rows.length === 0) return <EmptyState title={empty} />;
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className="bg-surface-secondary text-xs uppercase text-muted">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn("px-4 py-2 font-medium", c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-t border-border">
              {columns.map((c) => (
                <td key={c.key} className={cn("px-4 py-3 align-top", c.className)}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
