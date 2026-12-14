import { z } from "zod";
import { UuidSchema } from "../../../lib/validation/index.ts";

export const BREACH_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export const BREACH_STATUSES = ["reported", "investigating", "contained", "closed", "dismissed"] as const;

/** Register URL search (filters live in the URL: shareable, back/forward work). */
export const BreachListSearch = z.object({
  status: z.enum(BREACH_STATUSES).optional().catch(undefined),
  severity: z.enum(BREACH_SEVERITIES).optional().catch(undefined),
  reportOverdue: z.boolean().optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(500).catch(100).default(100),
});
export type BreachListSearch = z.infer<typeof BreachListSearch>;

export const BreachRef = z.object({ orgId: UuidSchema, breachId: UuidSchema });

const Text = (max: number) => z.string().trim().max(max);
const OptText = (max: number) => Text(max).nullable().optional();

/** ISO instant from a `datetime-local` value (browser local time). */
const LocalInstant = z
  .string()
  .min(1)
  .transform((v, ctx) => {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time" });
      return z.NEVER;
    }
    return d.toISOString();
  });

export const ReportBreachSchema = z.object({
  title: Text(300).min(1, "Enter a title"),
  description: Text(10000).min(1, "Describe what happened"),
  severity: z.enum(BREACH_SEVERITIES),
  awareAt: LocalInstant.optional(),
});
export type ReportBreachInput = z.infer<typeof ReportBreachSchema>;

/** Editable facts (r.7(2)(b) report items). Only changed fields are sent. */
export const BreachFactsSchema = z
  .object({
    title: Text(300).min(1),
    description: Text(10000).min(1),
    severity: z.enum(BREACH_SEVERITIES),
    nature: OptText(2000),
    extent: OptText(2000),
    location: OptText(1000),
    likelyImpact: OptText(4000),
    causeAndCircumstances: OptText(10000),
    mitigation: OptText(10000),
    remedialMeasures: OptText(10000),
    consequencesForPrincipals: OptText(4000),
    safetyStepsForPrincipals: OptText(4000),
    principalsAffectedEstimate: z.number().int().min(0).max(2_000_000_000).nullable().optional(),
    involvesChildren: z.boolean().optional(),
  })
  .partial();
export type BreachFactsInput = z.infer<typeof BreachFactsSchema>;

export const BreachActionSchema = BreachRef.extend({
  action: z.enum(["investigate", "contain", "close", "dismiss", "reopen"]),
  reason: Text(2000).optional(),
});

export const BoardKindSchema = z.enum(["initial", "report"]);
export const RecordBoardNoticeSchema = BreachRef.extend({
  kind: BoardKindSchema,
  body: Text(50000).min(1, "Paste the exact text sent to the Board"),
  sentAt: LocalInstant.optional(),
  boardReference: Text(200).nullable().optional(),
});
export const BoardExtensionSchema = BreachRef.extend({
  extendedUntil: LocalInstant,
  note: Text(2000).min(1, "Record the Board's decision"),
});

export const AddAffectedSchema = BreachRef.extend({
  principalIds: z.array(UuidSchema).min(1, "Add at least one principal id").max(1000),
});
export const ApprovePrincipalNoticeSchema = BreachRef.extend({
  subject: Text(200).min(1),
  body: Text(20000).min(1),
});

/** One UUID per line / comma; blanks ignored. */
export const parseIdList = (text: string): string[] =>
  text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
