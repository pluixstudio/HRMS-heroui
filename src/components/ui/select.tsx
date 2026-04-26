"use client";

import * as React from "react";
import type { Key } from "@react-types/shared";
import {
  ListBox,
  ListBoxItem,
  Select as HeroSelect,
  SelectIndicator,
  SelectPopover,
  SelectTrigger as HeroSelectTrigger,
  SelectValue as HeroSelectValue,
} from "@heroui/react";

type HeroSelectProps = React.ComponentProps<typeof HeroSelect>;

const PlaceholderBridgeContext = React.createContext<
  ((p: string | undefined) => void) | undefined
>(undefined);

export type SelectProps = Omit<
  HeroSelectProps,
  | "value"
  | "defaultValue"
  | "onChange"
  | "placeholder"
  | "children"
  | "selectedKey"
  | "defaultSelectedKey"
  | "onSelectionChange"
  | "onValueChange"
  | "disabled"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Shown when empty; can also be set on `SelectValue` for compatibility */
  placeholder?: string;
  children?: React.ReactNode;
  /** Radix-style alias for `isDisabled` */
  disabled?: boolean;
};

function toRacValue(v: string | undefined): Key | null | undefined {
  if (v === undefined) return undefined;
  if (v === "") return null;
  return v;
}

function Select({
  value,
  defaultValue,
  onValueChange,
  placeholder: rootPlaceholder,
  children,
  disabled,
  ...rest
}: SelectProps) {
  const [fromValuePlaceholder, setFromValuePlaceholder] = React.useState<
    string | undefined
  >();
  const mergedPlaceholder = rootPlaceholder ?? fromValuePlaceholder;

  const racValue = value !== undefined ? toRacValue(value) : undefined;
  const racDefault =
    defaultValue !== undefined ? toRacValue(defaultValue) : undefined;

  const handleChange = (k: Key | Key[] | null) => {
    if (Array.isArray(k)) {
      onValueChange?.(k.length ? String(k[0]) : "");
      return;
    }
    onValueChange?.(k == null ? "" : String(k));
  };

  const { isDisabled: racIsDisabled, ...heroRest } = rest as typeof rest & {
    isDisabled?: boolean;
  };
  const isDisabled = disabled ?? racIsDisabled;

  return (
    <PlaceholderBridgeContext.Provider value={setFromValuePlaceholder}>
      <HeroSelect
        {...heroRest}
        isDisabled={isDisabled}
        value={racValue}
        defaultValue={racDefault}
        onChange={handleChange}
        placeholder={mergedPlaceholder}
      >
        {children}
      </HeroSelect>
    </PlaceholderBridgeContext.Provider>
  );
}

export type SelectTriggerProps = Omit<
  React.ComponentProps<typeof HeroSelectTrigger>,
  "children"
> & {
  children?: React.ReactNode;
};

const SelectTrigger = React.forwardRef<
  HTMLButtonElement,
  SelectTriggerProps
>(({ children, className, ...props }, ref) => {
  return (
    <HeroSelectTrigger ref={ref} className={className} {...props}>
      {children}
      <SelectIndicator />
    </HeroSelectTrigger>
  );
});
SelectTrigger.displayName = "SelectTrigger";

export type SelectValueProps = React.ComponentProps<typeof HeroSelectValue> & {
  placeholder?: string;
};

const SelectValue = React.forwardRef<HTMLSpanElement, SelectValueProps>(
  ({ placeholder, ...props }, ref) => {
    const setPh = React.useContext(PlaceholderBridgeContext);
    React.useLayoutEffect(() => {
      if (!setPh) return;
      if (placeholder != null) setPh(placeholder);
      return () => setPh(undefined);
    }, [placeholder, setPh]);

    return <HeroSelectValue ref={ref} {...props} />;
  }
);
SelectValue.displayName = "SelectValue";

export type SelectContentProps = Omit<
  React.ComponentProps<typeof SelectPopover>,
  "children"
> & {
  children?: React.ReactNode;
};

const SelectContent = React.forwardRef<
  HTMLDivElement,
  SelectContentProps
>(({ className, children, ...props }, ref) => {
  return (
    <SelectPopover ref={ref} className={className} {...props}>
      <ListBox>{children}</ListBox>
    </SelectPopover>
  );
});
SelectContent.displayName = "SelectContent";

export type SelectItemProps = Omit<
  React.ComponentProps<typeof ListBoxItem>,
  "id" | "value"
> & {
  value: string;
  disabled?: boolean;
};

const SelectItem = React.forwardRef<HTMLDivElement, SelectItemProps>(
  ({ value, disabled, children, textValue, ...props }, ref) => {
    const tv =
      textValue ??
      (typeof children === "string" ? children : undefined);
    return (
      <ListBoxItem
        ref={ref}
        id={value}
        isDisabled={disabled}
        textValue={tv}
        {...props}
      >
        {children}
      </ListBoxItem>
    );
  }
);
SelectItem.displayName = "SelectItem";

/** Radix-style no-ops / stubs for barrel compatibility (not used in app). */
const SelectGroup = (props: React.HTMLAttributes<HTMLDivElement>) => (
  <div data-select-group="" {...props} />
);
const SelectLabel = (props: React.HTMLAttributes<HTMLDivElement>) => (
  <div data-select-label="" {...props} />
);
const SelectSeparator = (props: React.HTMLAttributes<HTMLDivElement>) => (
  <div data-select-separator="" role="separator" {...props} />
);
const SelectScrollUpButton = () => null;
const SelectScrollDownButton = () => null;

export {
  Select,
  SelectGroup,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
  SelectTrigger,
  SelectContent,
  SelectValue,
};
