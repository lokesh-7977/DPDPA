import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { Card, linkClass } from "../../../../../components/ui/index.ts";
import { NoticeText } from "../../../../../features/notices/components/notices.tsx";
import { NOTICE_LANGUAGES, type NoticeLanguage } from "../../../../../features/notices/utils/notice.ts";
import { formatDate } from "../../../../../lib/formatters/index.ts";
import { getPublicNotice } from "../../../../../server/functions/notices/index.ts";

const Search = z.object({ lang: z.enum(NOTICE_LANGUAGES).optional().catch(undefined) });

const noticeQuery = (slug: string, code: string, lang?: NoticeLanguage) =>
  queryOptions({
    queryKey: ["public", "notice", slug, code, lang ?? null],
    queryFn: () => getPublicNotice({ data: { slug, code, ...(lang ? { lang } : {}) } }),
    staleTime: 5 * 60_000,
  });

/** Published notice for Data Principals (no session), in the requested language. */
export const Route = createFileRoute("/_public/p/$slug/notices/$code")({
  validateSearch: Search,
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) =>
    context.queryClient.ensureQueryData(noticeQuery(params.slug, params.code, deps.lang)),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.content.title} · ${loaderData.organization}` : "Notice" }],
  }),
  component: PublicNoticePage,
  notFoundComponent: () => <p className="mx-auto max-w-xl p-10 text-center text-sm">This notice does not exist.</p>,
});

function PublicNoticePage() {
  const { slug, code } = Route.useParams();
  const { lang } = Route.useSearch();
  const { data: n } = useSuspenseQuery(noticeQuery(slug, code, lang));
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10">
      <p className="text-sm text-muted">
        {n.organization} · {n.label} · published {formatDate(n.publishedAt)}
      </p>
      {n.availableLanguages.length > 1 ? (
        <nav aria-label="Languages" className="flex flex-wrap gap-2 text-sm">
          {n.availableLanguages.map((l) => {
            const option = NOTICE_LANGUAGES.find((x) => x === l);
            return option ? (
              <Link
                key={l}
                from={Route.fullPath}
                search={{ lang: option }}
                className={l === n.language ? "font-semibold" : linkClass}
              >
                {l}
              </Link>
            ) : null;
          })}
        </nav>
      ) : null}
      <Card>
        <Card.Content>
          <NoticeText content={n.content} purposes={n.purposes} />
        </Card.Content>
      </Card>
      <ul className="flex flex-col gap-1 text-sm">
        <li>
          <a className={linkClass} href={n.withdrawUrl} rel="noopener noreferrer">
            Withdraw consent
          </a>
        </li>
        <li>
          <a className={linkClass} href={n.rightsUrl} rel="noopener noreferrer">
            Exercise your rights
          </a>
        </li>
        {n.complaintUrl ? (
          <li>
            <a className={linkClass} href={n.complaintUrl} rel="noopener noreferrer">
              Make a complaint
            </a>
          </li>
        ) : null}
      </ul>
    </main>
  );
}
