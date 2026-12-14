import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { toErrorMessage } from "../../lib/errors/index.ts";
import { Alert, Button, Skeleton, linkClass } from "../ui/index.ts";

/** Route error boundary: retry resets both the query error and the route match. */
export function RouteError({ error }: ErrorComponentProps) {
  const router = useRouter();
  const { reset } = useQueryErrorResetBoundary();
  return (
    <Alert status="danger" className="mx-auto max-w-lg">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>This page could not be loaded</Alert.Title>
        <Alert.Description>{toErrorMessage(error)}</Alert.Description>
        <Button
          className="mt-3"
          size="sm"
          variant="outline"
          onPress={() => {
            reset();
            void router.invalidate();
          }}
        >
          Try again
        </Button>
      </Alert.Content>
    </Alert>
  );
}

export function NotFound() {
  return (
    <div className="mx-auto max-w-lg p-10 text-center">
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-muted">This page does not exist or was removed.</p>
      <Link to="/" className={`${linkClass} mt-4 inline-block text-sm`}>
        Go home
      </Link>
    </div>
  );
}

/** Shown while a route's loader is still running (after the router's pending delay). */
export function PagePending() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-56 rounded-lg" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}

export function FormMessage({ error, success }: { error?: string | null; success?: string | null }) {
  if (!error && !success) return null;
  return (
    <Alert status={error ? "danger" : "success"}>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Description>{error ?? success}</Alert.Description>
      </Alert.Content>
    </Alert>
  );
}
