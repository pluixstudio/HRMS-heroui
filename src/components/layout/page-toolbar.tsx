import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Standard list-page toolbar: filters on the left (flex-1), actions on the right (ml-auto).
 */
export function PageToolbar({
  children,
  actions,
  className,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("mb-6 flex items-center gap-3", className)}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {children}
      </div>
      {actions ? (
        <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
