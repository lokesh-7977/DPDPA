import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "../../../components/shared/index.tsx";
import { Card } from "../../../components/ui/index.ts";
import { ChangePasswordForm } from "../../../features/settings/components/change-password-form.tsx";
import { PreferencesForm } from "../../../features/settings/components/preferences-form.tsx";

export const Route = createFileRoute("/_authenticated/settings/")({
  head: () => ({ meta: [{ title: "Settings · DPDPA" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6">
        <Card>
          <Card.Header>
            <Card.Title>Password</Card.Title>
          </Card.Header>
          <Card.Content>
            <ChangePasswordForm />
          </Card.Content>
        </Card>
        <Card>
          <Card.Header>
            <Card.Title>Display</Card.Title>
          </Card.Header>
          <Card.Content>
            <PreferencesForm />
          </Card.Content>
        </Card>
      </div>
    </>
  );
}
