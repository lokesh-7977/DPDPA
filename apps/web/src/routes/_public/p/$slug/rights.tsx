import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Card } from "../../../../components/ui/index.ts";
import { PublicRightsForm } from "../../../../features/rights/components/public-rights-form.tsx";
import { getPublicRightsInfo } from "../../../../server/functions/rights/index.ts";

const infoQuery = (slug: string) =>
  queryOptions({
    queryKey: ["public", "rights-info", slug],
    queryFn: () => getPublicRightsInfo({ data: { slug } }),
    staleTime: 5 * 60_000,
  });

/** Public page where Data Principals exercise their rights (no session). */
export const Route = createFileRoute("/_public/p/$slug/rights")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(infoQuery(params.slug)),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `Your data rights · ${loaderData.organization}` : "Your data rights" }],
  }),
  component: PublicRightsPage,
  notFoundComponent: () => <p className="mx-auto max-w-xl p-10 text-center text-sm">This page does not exist.</p>,
});

function PublicRightsPage() {
  const { slug } = Route.useParams();
  const { data: info } = useSuspenseQuery(infoQuery(slug));
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-10">
      <header>
        <p className="text-sm text-muted">{info.organization}</p>
        <h1 className="text-2xl font-semibold">Your data rights</h1>
        <p className="mt-2 text-sm text-muted">
          Under India&apos;s Digital Personal Data Protection Act, 2023 you can ask for a summary of your data, its
          correction or erasure, nominate someone, or raise a grievance. We respond within {info.responseDays} days of
          you confirming your email.
        </p>
        {info.contact?.email ? (
          <p className="mt-2 text-sm">
            Contact: {info.contact.name ? `${info.contact.name}, ` : ""}
            <a className="text-accent underline-offset-4 hover:underline" href={`mailto:${info.contact.email}`}>
              {info.contact.email}
            </a>
          </p>
        ) : null}
      </header>
      <Card>
        <Card.Content>
          <PublicRightsForm slug={slug} info={info} />
        </Card.Content>
      </Card>
      <p className="text-xs text-muted">
        If you are not satisfied with the response you may complain to the Data Protection Board of India.
      </p>
    </main>
  );
}
