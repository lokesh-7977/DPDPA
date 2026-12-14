import { humanize } from "../../lib/formatters/index.ts";
import { Checkbox, Label, ListBox, Select } from "../ui/index.ts";

const ALL = "all";

/** "All" + options select for list filters; `undefined` = all. */
export function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  optionLabel = humanize,
}: {
  label: string;
  value: T | undefined;
  options: readonly T[];
  onChange: (v: T | undefined) => void;
  optionLabel?: (v: T) => string;
}) {
  return (
    <Select
      className="w-44"
      selectedKey={value ?? ALL}
      onSelectionChange={(k) => {
        if (k === ALL) onChange(undefined);
        else if (typeof k === "string" && (options as readonly string[]).includes(k)) onChange(k as T);
      }}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={ALL} textValue="All">
            All
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {options.map((o) => (
            <ListBox.Item key={o} id={o} textValue={optionLabel(o)}>
              {optionLabel(o)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

/** Boolean filter; unchecked = no filter. */
export function FilterCheck({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean | undefined;
  onChange: (v: true | undefined) => void;
}) {
  return (
    <Checkbox isSelected={value === true} onChange={(on) => onChange(on ? true : undefined)}>
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Content>
        <Label>{label}</Label>
      </Checkbox.Content>
    </Checkbox>
  );
}
