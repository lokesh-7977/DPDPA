import { createRouter } from "@tanstack/react-router";
import { NotFound, PagePending, RouteError } from "./components/feedback/index.tsx";
import { setupQueryIntegration } from "./integrations/tanstack-query/index.ts";
import { createQueryClient } from "./queries/query-client.ts";
import { routeTree } from "./routeTree.gen.ts";
import { rehydratePreferences } from "./stores/preferences.store.ts";

/**
 * Called once per SSR request and once in the browser. The QueryClient is created here, never
 * at module scope, so server requests never share cached data.
 */
export function getRouter() {
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Hover / focus on a <Link> runs its loaders ahead of the click.
    defaultPreload: "intent",
    // Query owns freshness; the router's own preload cache would hide Query's staleTime.
    defaultPreloadStaleTime: 0,
    // Show the pending UI only for slow loads (no skeleton flash on fast navigations).
    defaultPendingMs: 300,
    defaultPendingMinMs: 300,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: NotFound,
    defaultPendingComponent: PagePending,
  });
  setupQueryIntegration(router, queryClient);

  if (typeof window !== "undefined") {
    // Stored preferences apply after the first client render: hydration matches the SSR HTML.
    const unsubscribe = router.subscribe("onRendered", () => {
      unsubscribe();
      rehydratePreferences();
    });
  }
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
