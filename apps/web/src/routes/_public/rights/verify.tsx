import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { FormMessage } from "../../../components/feedback/index.tsx";
import { Alert, Button, Card } from "../../../components/ui/index.ts";
import { formatDate } from "../../../lib/formatters/index.ts";
import { verifyPublicRights } from "../../../server/functions/rights/index.ts";

const Search = z.object({ token: z.string().min(20).max(200).optional().catch(undefined) });

/**
 * Link from the confirmation email (apps/api rights-emails: `/rights/verify?token=`). Confirming
 * is a button press (POST), never page load: mail scanners that open links must not use up the
 * single-use token.
 */
export const Route = createFileRoute("/_public/rights/verify")({
  validateSearch: Search,
  head: () => ({ meta: [{ title: "Confirm your request" }, { name: "referrer", content: "no-referrer" }] }),
  component: VerifyPage,
});

function VerifyPage() {
  const token = Route.useSearch({ select: (s) => s.token });
  const verify = useMutation({ mutationFn: (t: string) => verifyPublicRights({ data: { token: t } }) });

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Card>
        <Card.Header>
          <Card.Title>Confirm your request</Card.Title>
        </Card.Header>
        <Card.Content className="flex flex-col gap-4">
          {!token ? (
            <p className="text-sm text-muted">This link is incomplete. Open the link from the email again.</p>
          ) : verify.isSuccess ? (
            <Alert status="success">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Request confirmed</Alert.Title>
                <Alert.Description>
                  {verify.data.organization} will respond by {formatDate(verify.data.dueAt)}. Your reference is{" "}
                  <strong>{verify.data.reference}</strong>.
                </Alert.Description>
              </Alert.Content>
            </Alert>
          ) : (
            <>
              <FormMessage
                error={verify.isError ? "This link is invalid, already used or expired. Please send your request again." : null}
              />
              <Button variant="primary" isPending={verify.isPending} onPress={() => verify.mutate(token)}>
                Confirm my request
              </Button>
            </>
          )}
        </Card.Content>
      </Card>
    </main>
  );
}
