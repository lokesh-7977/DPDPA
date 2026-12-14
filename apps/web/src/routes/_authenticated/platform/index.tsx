import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "../../../components/shared/index.tsx";
import { CreateOrgButton, PlatformOrgs } from "../../../features/platform/components/platform.tsx";
import { platformOrgsQueryOptions } from "../../../queries/platform/index.ts";

export const Route = createFileRoute("/_authenticated/platform/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(platformOrgsQueryOptions()),
  head: () => ({ meta: [{ title: "Organizations · Platform" }] }),
  component: () => (
    <>
      <PageHeader title="Organizations" description="Every customer organization on the platform." actions={<CreateOrgButton />} />
      <PlatformOrgs />
    </>
  ),
});
