import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { ListBox, Select } from "../../../components/ui/index.ts";
import { selectOrgMutationOptions } from "../../../mutations/settings/options.ts";
import { useRequiredSession } from "../../auth/hooks/use-session.ts";

/**
 * Active-org picker. After the switch the router re-runs guards and loaders so every page reads
 * the new org (org data is cached per orgId, so switching back is instant).
 */
export function OrgSwitcher() {
  const router = useRouter();
  const { user, activeOrgId } = useRequiredSession();
  const select = useMutation(selectOrgMutationOptions());
  const orgs = user.orgs.filter((o) => o.status === "active");

  if (orgs.length < 2) {
    return <span className="truncate text-sm font-medium">{orgs[0]?.name ?? "No organization"}</span>;
  }
  return (
    <Select
      aria-label="Organization"
      selectedKey={activeOrgId}
      isDisabled={select.isPending}
      onSelectionChange={(key) => {
        if (typeof key === "string" && key !== activeOrgId) {
          select.mutate(key, { onSuccess: () => router.invalidate() });
        }
      }}
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {orgs.map((o) => (
            <ListBox.Item key={o.orgId} id={o.orgId} textValue={o.name}>
              {o.name}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
