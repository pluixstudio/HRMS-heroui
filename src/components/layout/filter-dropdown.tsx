import * as React from "react";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type FilterDropdownProps = {
  value: string;
  onValueChange: (v: string) => void;
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
  children: React.ReactNode;
};

export function FilterDropdown({
  value,
  onValueChange,
  placeholder,
  "aria-label": ariaLabel,
  className,
  children,
}: FilterDropdownProps) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        className={cn("h-9 w-[160px] shrink-0 px-3", className)}
        aria-label={ariaLabel}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  );
}
