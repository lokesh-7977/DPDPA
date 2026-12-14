import { Link } from "@tanstack/react-router";
import { useActiveMembership, useIsSuperAdmin } from "../../features/auth/hooks/use-session.ts";
import { can } from "../../lib/permissions.ts";
import { useUiActions } from "../../stores/ui.store.ts";
import { NAV_GROUPS, platformNav, visibleNav } from "./nav-items.ts";

/**
 * Grouped sidebar; items the member's role can't use are hidden. Active styling comes from the
 * router's own state (activeProps): no effect, no extra subscription. Hover preloads route data.
 */
export function MainNav() {
  const { closeSidebar } = useUiActions();
  const membership = useActiveMembership();
  const isSuperAdmin = useIsSuperAdmin();
  const groups = [...visibleNav(NAV_GROUPS, (p) => !!membership && can(membership.role, p)), ...platformNav(isSuperAdmin)];
  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-wide text-muted">
            {g.label}
          </p>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((item) => (
              <li key={item.label}>
                <Link
                  to={item.to}
                  onClick={closeSidebar}
                  className="block rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-default hover:text-foreground"
                  activeProps={{
                    className: "bg-default font-medium !text-foreground",
                    "aria-current": "page",
                  }}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
