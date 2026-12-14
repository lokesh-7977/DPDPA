import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { TrustSnapshotView } from "../../../../../features/sharing/components/trust-center.tsx";
import { publicTrustQueryOptions } from "../../../../../queries/sharing/index.ts";

/** Public trust center (no session): the latest published snapshot, never live data. */
export const Route = createFileRoute("/_public/p/$slug/trust/")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(publicTrustQueryOptions(params.slug)),
  head: ({ loaderData }) => ({ meta: [{ title: loaderData ? `Trust center · ${loaderData.organization}` : "Trust center" }] }),
  component: PublicTrustPage,
  notFoundComponent: () => <p className="mx-auto max-w-xl p-10 text-center text-sm">This trust center is not available.</p>,
});

function PublicTrustPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(publicTrustQueryOptions(slug));
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{data.organization} · Trust center</h1>
      <TrustSnapshotView snapshot={data} slug={slug} />
    </main>
  );
}
