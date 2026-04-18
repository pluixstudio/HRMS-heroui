import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** design-system.md — Status Badge Color Map */
export const BADGE_STATUS_MAP = {
  active: "bg-[#D1FAE5] text-[#065F46] border-transparent",
  inactive: "bg-[#F3F4F6] text-[#6B7280] border-transparent",
  pending: "bg-[#FEF3C7] text-[#92400E] border-transparent",
  approved: "bg-[#D1FAE5] text-[#065F46] border-transparent",
  rejected: "bg-[#FEE2E2] text-[#991B1B] border-transparent",
  draft: "bg-[#F3F4F6] text-[#374151] border-transparent",
  published: "bg-[#E8F5E9] text-[#2E7D32] border-transparent",
  closed: "bg-[#F3F4F6] text-[#6B7280] border-transparent",
  terminated: "bg-[#FEE2E2] text-[#991B1B] border-transparent",
  on_leave: "bg-[#FEF3C7] text-[#92400E] border-transparent",
  signed: "bg-[#D1FAE5] text-[#065F46] border-transparent",
  sent: "bg-[#E8F5E9] text-[#2E7D32] border-transparent",
  overdue: "bg-[#FEE2E2] text-[#991B1B] border-transparent",
  complete: "bg-[#D1FAE5] text-[#065F46] border-transparent",
  in_progress: "bg-[#E8F5E9] text-[#2E7D32] border-transparent",
} as const;

export type BadgeStatus = keyof typeof BADGE_STATUS_MAP;

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-white shadow hover:bg-destructive/80",
        outline: "text-foreground",
        success:
          "border-transparent bg-[#D1FAE5] text-[#065F46]",
        warning:
          "border-transparent bg-[#FEF3C7] text-[#92400E]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  /** When set, applies design-system status colors automatically */
  status?: BadgeStatus;
}

function Badge({ className, variant, status, ...props }: BadgeProps) {
  if (status) {
    return (
      <div
        className={cn(
          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
          BADGE_STATUS_MAP[status],
          className
        )}
        {...props}
      />
    );
  }
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
