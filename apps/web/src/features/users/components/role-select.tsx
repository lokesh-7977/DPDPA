import { Label, ListBox, Select } from "../../../components/ui/index.ts";
import { OrgRoleSchema } from "../../../lib/validation/index.ts";
import type { OrgRole } from "../../../types/api.ts";
import { ROLE_OPTIONS } from "../constants/index.ts";

/** HeroUI select over the five org roles. Controlled (`value`) or form-field (`name`). */
export function RoleSelect({
  label,
  value,
  name,
  defaultValue,
  isDisabled,
  onChange,
  className,
}: {
  label: string;
  value?: OrgRole;
  name?: string;
  defaultValue?: OrgRole;
  isDisabled?: boolean;
  onChange?: (role: OrgRole) => void;
  className?: string;
}) {
  return (
    <Select
      className={className}
      name={name}
      selectedKey={value}
      defaultSelectedKey={defaultValue}
      isDisabled={isDisabled}
      onSelectionChange={(key) => {
        const role = OrgRoleSchema.safeParse(key);
        if (role.success && onChange) onChange(role.data);
      }}
    >
      <Label className={value === undefined ? undefined : "sr-only"}>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {ROLE_OPTIONS.map((o) => (
            <ListBox.Item key={o.value} id={o.value} textValue={o.label}>
              {o.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
