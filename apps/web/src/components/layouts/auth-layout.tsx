import type { ReactNode } from "react";
import { appConfig } from "../../config/app.config.ts";
import { Card } from "../ui/index.ts";

/** Centered card for sign-in / invitation pages. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background-secondary px-4 py-10">
      <Card className="w-full max-w-sm">
        <Card.Header>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{appConfig.name}</p>
          <Card.Title className="text-xl">{title}</Card.Title>
        </Card.Header>
        <Card.Content>{children}</Card.Content>
      </Card>
    </main>
  );
}
