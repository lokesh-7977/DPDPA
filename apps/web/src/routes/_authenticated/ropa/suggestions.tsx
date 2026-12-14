import { createFileRoute, Link } from "@tanstack/react-router";
import { NoOrganization, PageHeader } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { RopaSuggestions } from "../../../features/ropa/components/ropa.tsx";
import { ropaSuggestionsQueryOptions } from "../../../queries/ropa/index.ts";

export const Route = createFileRoute("/_authenticated/ropa/suggestions")({
  loader: async ({ context }) => {
    if (context.orgId) await context.queryClient.ensureQueryData(ropaSuggestionsQueryOptions(context.orgId));
  },
  head: () => ({ meta: [{ title: "ROPA suggestions · DPDPA" }] }),
  component: SuggestionsPage,
});

function SuggestionsPage() {
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  if (!orgId) return <NoOrganization />;
  return (
    <>
      <Link to="/ropa" className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Records of processing
      </Link>
      <PageHeader title="Suggestions" description="Found by code and cloud scans: data categories, recipients and systems not yet in your registers." />
      <RopaSuggestions orgId={orgId} />
    </>
  );
}
