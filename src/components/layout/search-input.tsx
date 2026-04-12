import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn, formControlIconSvg } from "@/lib/utils";

export function SearchInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <div
      className={cn(
        "relative min-w-0 max-w-full shrink-0 w-[280px]",
        formControlIconSvg,
        className
      )}
    >
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400"
        aria-hidden
      />
      <Input className="h-9 pl-9" {...props} />
    </div>
  );
}
