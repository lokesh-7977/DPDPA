import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AuditorArea, AuditorRoomHeader } from "../../features/auditor/components/portal.tsx";
import { portalView, ROOM_SCOPES } from "../../features/auditor/utils/auditor.ts";
import { auditorSessionQueryOptions, auditorViewQueryOptions } from "../../queries/auditor/index.ts";

const Search = z.object({
  view: z.enum(ROOM_SCOPES).optional().catch(undefined),
  framework: z.enum(["DPDPA_2023", "AIGIS_BASELINE"]).optional().catch(undefined),
  code: z.string().max(50).optional().catch(undefined),
  policyId: z.uuid().optional().catch(undefined),
  versionId: z.uuid().optional().catch(undefined),
  riskId: z.uuid().optional().catch(undefined),
});

/**
 * External auditor portal. No member session: the room session lives in its own HttpOnly cookie
 * (server/functions/auditor). The emailed link carries the token in the URL fragment, read only
 * when the auditor presses "Sign in", then removed from the address bar.
 */
export const Route = createFileRoute("/_public/auditor")({
  validateSearch: Search,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const room = await context.queryClient.ensureQueryData(auditorSessionQueryOptions());
    const view = room ? portalView(deps, room.scopes) : null;
    if (view) await context.queryClient.ensureQueryData(auditorViewQueryOptions(view));
  },
  head: () => ({ meta: [{ title: "Auditor room" }, { name: "referrer", content: "no-referrer" }] }),
  component: AuditorPage,
});

function AuditorPage() {
  const search = Route.useSearch();
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
      <AuditorRoomHeader />
      <AuditorArea search={search} />
    </main>
  );
}
