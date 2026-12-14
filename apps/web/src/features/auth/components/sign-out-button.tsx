import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Button } from "../../../components/ui/index.ts";
import { logoutMutationOptions } from "../../../mutations/auth/options.ts";

/** Sign out: revokes the session at the API, clears cookies and the whole query cache. */
export function SignOutButton() {
  const router = useRouter();
  const logout = useMutation(logoutMutationOptions());
  return (
    <Button
      variant="ghost"
      size="sm"
      isPending={logout.isPending}
      onPress={() =>
        logout.mutate(undefined, {
          onSettled: () => router.navigate({ to: "/login", replace: true }),
        })
      }
    >
      Sign out
    </Button>
  );
}
