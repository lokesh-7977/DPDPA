import { createServerFn } from "@tanstack/react-start";
import type { Session } from "../../../types/global.ts";
import { createApi, unwrap } from "../../integrations/dpdpa-api/client.server.ts";
import {
  clearSession,
  readSessionCookies,
  resolveAccessToken,
} from "../../utils/session.server.ts";

/** Current user + active org, or null when signed out. Never throws for anonymous callers. */
export const getSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<Session | null> => {
    const accessToken = await resolveAccessToken();
    if (!accessToken) return null;
    const res = await createApi(accessToken).auth.me.$get();
    if (res.status === 401) {
      clearSession();
      return null;
    }
    const user = await unwrap(res);
    const { orgId } = readSessionCookies();
    const active = user.orgs.filter((o) => o.status === "active");
    const activeOrgId = active.find((o) => o.orgId === orgId)?.orgId ?? active[0]?.orgId ?? null;
    return { user, activeOrgId };
  },
);
