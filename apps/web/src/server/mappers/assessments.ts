import { z } from "zod";

/** Poll while the worker renders the PDF / evidence pack; stop on ready / failed. */
export const assessmentPollMs = (status: "generating" | "ready" | "failed"): number | false =>
  status === "generating" ? 3000 : false;

const SnapshotSchema = z.object({
  components: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      weight: z.number(),
      value: z.number().nullable(),
      detail: z.string(),
    }),
  ),
  drivers: z.array(z.object({ key: z.string(), label: z.string(), lost: z.number(), detail: z.string() })),
});

/**
 * The frozen snapshot is untyped JSON. Only score components and drivers go to the browser;
 * raw signals stay on the server. Unknown shapes → null.
 */
export function snapshotSummary(snapshot: unknown): z.infer<typeof SnapshotSchema> | null {
  const parsed = SnapshotSchema.safeParse(snapshot);
  return parsed.success ? { components: parsed.data.components, drivers: parsed.data.drivers } : null;
}
