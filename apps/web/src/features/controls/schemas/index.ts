import { z } from "zod";
import { UuidSchema } from "../../../lib/validation/index.ts";
import { CadenceSchema } from "../utils/rules.ts";

export const FRAMEWORKS = ["DPDPA_2023", "AIGIS_BASELINE"] as const;
export const CONTROL_STATUSES = ["met", "not_met", "stale", "not_determined", "not_applicable"] as const;

export const ControlListSearch = z.object({
  framework: z.enum(FRAMEWORKS).catch("DPDPA_2023").default("DPDPA_2023"),
  status: z.enum(CONTROL_STATUSES).optional().catch(undefined),
});
export type ControlListSearch = z.infer<typeof ControlListSearch>;

export const CodeSchema = z.string().regex(/^[A-Z0-9-]{2,40}$/);
export const ControlKey = z.object({ orgId: UuidSchema, framework: z.enum(FRAMEWORKS), code: CodeSchema });

/** https only: auditors open evidence links (apps/api AddEvidenceSchema). */
const HttpsUrl = z.url({ protocol: /^https$/, error: "Use an https:// link" }).max(2000);
const Day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .transform((d) => new Date(`${d}T00:00:00Z`).toISOString());

export const AddEvidenceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("link"),
    title: z.string().trim().min(1, "Enter a title").max(300),
    description: z.string().trim().max(5000).nullable().optional(),
    url: HttpsUrl,
    validUntil: Day.optional(),
  }),
  z.object({
    kind: z.literal("note"),
    title: z.string().trim().min(1, "Enter a title").max(300),
    description: z.string().trim().min(1, "Write the note").max(10000),
    validUntil: Day.optional(),
  }),
]);
export type AddEvidenceInput = z.infer<typeof AddEvidenceSchema>;

export const ControlSettingsSchema = z
  .object({
    ownerUserId: UuidSchema.nullable(),
    reviewEveryDays: CadenceSchema,
    approvalRequired: z.boolean(),
  })
  .partial();

export const ScopingSchema = z
  .object({ applicable: z.boolean(), justification: z.string().trim().max(1000).optional() })
  .refine((v) => v.applicable || !!v.justification, {
    path: ["justification"],
    message: "Say why it does not apply",
  });
