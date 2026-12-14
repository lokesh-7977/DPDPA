import { createFileRoute, redirect } from "@tanstack/react-router";
import { mapApiLink } from "../../../../lib/api-links.ts";
import { authKeys } from "../../../../queries/auth/keys.ts";
import { selectOrg } from "../../../../server/functions/orgs/index.ts";

/**
 * Landing for links the API puts in emails: `/orgs/{orgId}/<area>[/<id>]`. Switches to that org
 * when the member belongs to it, then redirects to this app's screen for the area.
 */
export const Route = createFileRoute("/_authenticated/orgs/$orgId/$")({
  beforeLoad: async ({ context, params }) => {
    let target = mapApiLink(params._splat ?? "");
    if (params.orgId !== context.orgId) {
      try {
        await selectOrg({ data: { orgId: params.orgId } });
        await context.queryClient.invalidateQueries({ queryKey: authKeys.session() });
      } catch {
        // Not a member of that org (or it is suspended): don't show another org's record.
        target = "/dashboard";
      }
    }
    throw redirect({ href: target, replace: true });
  },
});
