import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { NoOrganization } from "../../../components/shared/index.tsx";
import { linkClass } from "../../../components/ui/index.ts";
import { ControlDetailView } from "../../../features/controls/components/control-detail.tsx";
import { CodeSchema, FRAMEWORKS } from "../../../features/controls/schemas/index.ts";
import { controlQueryOptions } from "../../../queries/controls/index.ts";

const frameworkOf = (f: string) => FRAMEWORKS.find((x) => x === f);

export const Route = createFileRoute("/_authenticated/controls/$framework/$code")({
  loader: async ({ context, params }) => {
    const framework = frameworkOf(params.framework);
    if (!framework || !CodeSchema.safeParse(params.code).success) throw notFound();
    if (context.orgId) {
      await context.queryClient.ensureQueryData(controlQueryOptions(context.orgId, framework, params.code));
    }
  },
  head: ({ params }) => ({ meta: [{ title: `${params.code} · DPDPA` }] }),
  component: ControlPage,
  notFoundComponent: () => (
    <div className="p-6 text-sm">
      Control not found.{" "}
      <Link to="/controls" className={linkClass}>
        Back to controls
      </Link>
    </div>
  ),
});

function ControlPage() {
  const { framework, code } = Route.useParams();
  const orgId = Route.useRouteContext({ select: (c) => c.orgId });
  const f = frameworkOf(framework);
  if (!orgId) return <NoOrganization />;
  if (!f) return null;
  return (
    <>
      <Link to="/controls" search={{ framework: f }} className={`${linkClass} mb-3 inline-block text-sm`}>
        ← Controls
      </Link>
      <ControlDetailView orgId={orgId} framework={f} code={code} />
    </>
  );
}
