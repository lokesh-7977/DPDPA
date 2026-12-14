import type { Me } from "./api.ts";

/** What the browser knows about the signed-in user. Tokens never appear here. */
export type Session = {
  user: Me;
  /** Org the dashboard works in; null when the user has no active membership. */
  activeOrgId: string | null;
};
