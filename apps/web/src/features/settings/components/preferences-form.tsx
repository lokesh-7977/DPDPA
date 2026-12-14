import { Label, ListBox, Select } from "../../../components/ui/index.ts";
import {
  usePreferencesActions,
  useTableDensity,
  type TableDensity,
} from "../../../stores/preferences.store.ts";

const DENSITIES: { value: TableDensity; label: string }[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

export function PreferencesForm() {
  const density = useTableDensity();
  const { setTableDensity } = usePreferencesActions();
  return (
    <Select
      className="max-w-xs"
      selectedKey={density}
      onSelectionChange={(key) => {
        const next = DENSITIES.find((d) => d.value === key);
        if (next) setTableDensity(next.value);
      }}
    >
      <Label>Table density</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {DENSITIES.map((d) => (
            <ListBox.Item key={d.value} id={d.value} textValue={d.label}>
              {d.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
