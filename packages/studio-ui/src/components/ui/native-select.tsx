import { NativeSelect as Select } from "@chakra-ui/react";

export interface NativeSelectRootProps extends Select.RootProps {
  icon?: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
}

/** The browser's own select, styled: for a short, fixed list of plain options. */
export function NativeSelectRoot({
  ref,
  icon,
  children,
  ...rest
}: NativeSelectRootProps) {
  return (
    <Select.Root ref={ref} {...rest}>
      {children}
      <Select.Indicator>{icon}</Select.Indicator>
    </Select.Root>
  );
}

export interface NativeSelectItem {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface NativeSelectFieldProps extends Select.FieldProps {
  items?: readonly (string | NativeSelectItem)[];
  ref?: React.Ref<HTMLSelectElement>;
}

export function NativeSelectField({
  ref,
  items,
  children,
  ...rest
}: NativeSelectFieldProps) {
  return (
    <Select.Field ref={ref} {...rest}>
      {children}
      {items
        ?.map((item) =>
          typeof item === "string" ? { label: item, value: item } : item,
        )
        .map((item) => (
          <option key={item.value} value={item.value} disabled={item.disabled}>
            {item.label}
          </option>
        ))}
    </Select.Field>
  );
}
