"use client";

import * as React from "react";
import { Chip, chipVariants } from "@heroui/react";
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

type LegacyVariant =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "success"
  | "warning";

function mapLegacyVariant(variant?: LegacyVariant | null): {
  color: React.ComponentProps<typeof Chip>["color"];
  variant: React.ComponentProps<typeof Chip>["variant"];
  outlineClass?: string;
} {
  switch (variant) {
    case "destructive":
      return { color: "danger", variant: "soft" };
    case "secondary":
      return { color: "default", variant: "soft" };
    case "outline":
      return {
        color: "default",
        variant: "secondary",
        outlineClass: "border border-border bg-transparent shadow-none",
      };
    case "success":
      return { color: "success", variant: "soft" };
    case "warning":
      return { color: "warning", variant: "soft" };
    case "default":
    default:
      return { color: "success", variant: "soft" };
  }
}

export interface BadgeProps
  extends Omit<
    React.ComponentProps<typeof Chip>,
    "color" | "variant" | "size"
  > {
  /** When set, applies design-system status colors automatically */
  status?: BadgeStatus;
  /** shadcn-style variants mapped to Chip color / variant */
  variant?: LegacyVariant | null;
  size?: React.ComponentProps<typeof Chip>["size"];
}

function Badge({
  className,
  variant,
  status,
  size = "sm",
  ...props
}: BadgeProps) {
  if (status) {
    return (
      <Chip
        size={size}
        variant="soft"
        color="default"
        className={cn(
          "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
          BADGE_STATUS_MAP[status],
          className
        )}
        {...props}
      />
    );
  }
  const mapped = mapLegacyVariant(variant ?? undefined);
  return (
    <Chip
      size={size}
      variant={mapped.variant}
      color={mapped.color}
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
        mapped.outlineClass,
        className
      )}
      {...props}
    />
  );
}

export { Badge, chipVariants as badgeVariants };
