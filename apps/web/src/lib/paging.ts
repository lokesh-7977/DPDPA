import { z } from "zod";

/** URL search for growing lists (CLAUDE.md: limit ≤ 500, default 100). Bad values fall back. */
export const PagingSearch = z.object({
  limit: z.coerce.number().int().min(1).max(500).catch(100).default(100),
  offset: z.coerce.number().int().min(0).catch(0).default(0),
});
export type Paging = z.infer<typeof PagingSearch>;

/** API query params are strings. */
export const toApiPaging = (p: Paging): { limit: string; offset: string } => ({
  limit: String(p.limit),
  offset: String(p.offset),
});
