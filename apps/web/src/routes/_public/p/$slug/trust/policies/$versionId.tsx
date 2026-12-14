import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { TextBlock } from "../../../../../../components/data/index.tsx";
import { linkClass } from "../../../../../../components/ui/index.ts";
import { formatDate } from "../../../../../../lib/formatters/index.ts";
import { publicTrustPolicyQueryOptions } from "../../../../../../queries/sharing/index.ts";

/** A policy listed on the published trust center (Markdown source shown as text). */
export const Route = createFileRoute("/_public/p/$slug/trust/policies/$versionId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(publicTrustPolicyQueryOptions(params.slug, params.versionId)),
  head: ({ loaderData }) => ({ meta: [{ title: loaderData ? loaderData.title : "Policy" }] }),
  component: PublicPolicyPage,
  notFoundComponent: () => <p className="mx-auto max-w-xl p-10 text-center text-sm">This policy is not available.</p>,
});

function PublicPolicyPage() {
  const { slug, versionId } = Route.useParams();
  const { data } = useSuspenseQuery(publicTrustPolicyQueryOptions(slug, versionId));
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10">
      <Link to="/p/$slug/trust" params={{ slug }} className={`${linkClass} text-sm`}>
        ← Trust center
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{data.title}</h1>
      <p className="text-sm text-muted">
        Version {data.version} · approved {formatDate(data.approvedAt)}
      </p>
      <TextBlock text={data.body} className="text-sm" />
    </main>
  );
}
