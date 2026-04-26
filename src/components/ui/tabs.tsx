"use client";

import * as React from "react";
import type { Key } from "@react-types/shared";
import {
  Tab,
  TabIndicator,
  TabList,
  TabListContainer,
  TabPanel,
  Tabs as HeroTabs,
} from "@heroui/react";
import { cn } from "@/lib/utils";

type HeroTabsProps = React.ComponentProps<typeof HeroTabs>;

export type TabsProps = Omit<
  HeroTabsProps,
  | "selectedKey"
  | "defaultSelectedKey"
  | "onSelectionChange"
  | "children"
  | "variant"
  | "color"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  children?: React.ReactNode;
};

function Tabs({
  value,
  defaultValue,
  onValueChange,
  children,
  className,
  ...rest
}: TabsProps) {
  const selectedKey =
    value !== undefined ? (value === "" ? null : value) : undefined;
  const defaultSelectedKey =
    defaultValue !== undefined
      ? defaultValue === ""
        ? null
        : defaultValue
      : undefined;

  return (
    <HeroTabs
      className={cn(className)}
      variant="primary"
      selectedKey={selectedKey ?? undefined}
      defaultSelectedKey={defaultSelectedKey ?? undefined}
      onSelectionChange={(key) => {
        onValueChange?.(key == null ? "" : String(key));
      }}
      {...rest}
    >
      {children}
    </HeroTabs>
  );
}

export type TabsListProps = {
  className?: string;
  children?: React.ReactNode;
};

const TabsList = React.forwardRef<HTMLDivElement, TabsListProps>(
  ({ className, children }, ref) => (
    <TabListContainer ref={ref} className={className}>
      <TabList>
        {children}
        <TabIndicator />
      </TabList>
    </TabListContainer>
  )
);
TabsList.displayName = "TabsList";

export type TabsTriggerProps = Omit<
  React.ComponentProps<typeof Tab>,
  "id"
> & {
  value: string;
};

const TabsTrigger = React.forwardRef<HTMLDivElement, TabsTriggerProps>(
  ({ className, value, children, ...props }, ref) => (
    <Tab ref={ref} id={value as Key} className={className} {...props}>
      {children}
    </Tab>
  )
);
TabsTrigger.displayName = "TabsTrigger";

export type TabsContentProps = Omit<
  React.ComponentProps<typeof TabPanel>,
  "id"
> & {
  value: string;
};

const TabsContent = React.forwardRef<HTMLDivElement, TabsContentProps>(
  ({ className, value, children, ...props }, ref) => (
    <TabPanel ref={ref} id={value as Key} className={className} {...props}>
      {children}
    </TabPanel>
  )
);
TabsContent.displayName = "TabsContent";

export { Tabs, TabsList, TabsTrigger, TabsContent };
export { Tab, Tabs as TabsRoot } from "@heroui/react";
