import { z } from "zod";
import { PagingSearch } from "../../lib/paging.ts";
import { HEATMAP_BASES, REGISTER_STATUSES, RISK_CATEGORIES, RISK_LEVELS } from "./utils/risks.ts";

/** /risks URL search: filters, paging and heat-map basis. */
export const RiskListSearch = PagingSearch.extend({
  status: z.enum(REGISTER_STATUSES).optional().catch(undefined),
  category: z.enum(RISK_CATEGORIES).optional().catch(undefined),
  level: z.enum(RISK_LEVELS).optional().catch(undefined),
  reviewOverdue: z.boolean().optional().catch(undefined),
  basis: z.enum(HEATMAP_BASES).catch("residual").default("residual"),
});
export type RiskListSearch = z.infer<typeof RiskListSearch>;
