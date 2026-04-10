import { cn } from "@/lib/utils";

/** 12-column grid; children use e.g. `className="col-span-12 xl:col-span-8"`. */
export function PageGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("portal-grid", className)}>{children}</div>;
}
