import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  title: string;
  description?: string;
  className?: string;
  /** Built-in SVG illustration when no `icon` is passed */
  illustration?: "inbox" | "folder" | "calendar" | "chart";
  children?: React.ReactNode;
  /** Same as children — used by admin tables */
  action?: React.ReactNode;
  /** Lucide icon in a tile — used by directory-style empty states */
  icon?: LucideIcon;
  /** Classes for the Lucide icon (e.g. size/contrast) */
  iconClassName?: string;
  /** Renders a primary button when `onAction` is set */
  actionLabel?: string;
  onAction?: () => void;
};

function Illustration({
  variant,
}: {
  variant: NonNullable<EmptyStateProps["illustration"]>;
}) {
  const common = "mx-auto h-28 w-28 text-[#93C5FD]";
  switch (variant) {
    case "folder":
      return (
        <svg className={common} viewBox="0 0 120 120" fill="none" aria-hidden>
          <path
            d="M24 36h28l8 10h44a8 8 0 018 8v44a8 8 0 01-8 8H24a8 8 0 01-8-8V44a8 8 0 018-8z"
            stroke="currentColor"
            strokeWidth="2.5"
            fill="#E8F5E9"
          />
          <path d="M24 36h40l6 8H24V36z" fill="#2E7D32" opacity="0.35" />
        </svg>
      );
    case "calendar":
      return (
        <svg className={common} viewBox="0 0 120 120" fill="none" aria-hidden>
          <rect
            x="20"
            y="28"
            width="80"
            height="72"
            rx="8"
            stroke="currentColor"
            strokeWidth="2.5"
            fill="#E8F5E9"
          />
          <path d="M20 44h80" stroke="currentColor" strokeWidth="2.5" />
          <rect x="36" y="16" width="8" height="16" rx="2" fill="#2E7D32" opacity="0.5" />
          <rect x="76" y="16" width="8" height="16" rx="2" fill="#2E7D32" opacity="0.5" />
          <circle cx="44" cy="68" r="4" fill="#2E7D32" opacity="0.4" />
          <circle cx="60" cy="68" r="4" fill="#2E7D32" opacity="0.4" />
          <circle cx="76" cy="68" r="4" fill="#2E7D32" opacity="0.4" />
        </svg>
      );
    case "chart":
      return (
        <svg className={common} viewBox="0 0 120 120" fill="none" aria-hidden>
          <path
            d="M24 96V40l20 32 16-24 20 28 16-36v76H24z"
            fill="#E8F5E9"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M24 96h72"
            stroke="#2E7D32"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.5"
          />
        </svg>
      );
    case "inbox":
    default:
      return (
        <svg className={common} viewBox="0 0 120 120" fill="none" aria-hidden>
          <path
            d="M24 44h72l12 20v40a8 8 0 01-8 8H20a8 8 0 01-8-8V64l12-20z"
            stroke="currentColor"
            strokeWidth="2.5"
            fill="#E8F5E9"
          />
          <path
            d="M24 44l36 24 36-24"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function EmptyState({
  title,
  description,
  className,
  illustration = "inbox",
  children,
  action,
  icon: Icon,
  iconClassName,
  actionLabel = "Get started",
  onAction,
}: EmptyStateProps) {
  const cta =
    children ??
    action ??
    (onAction ? (
      <Button type="button" variant="primary" onClick={onAction}>
        {actionLabel}
      </Button>
    ) : null);

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC]/80 px-6 py-10 text-center",
        className
      )}
    >
      {Icon ? (
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-[#E2E8F0]"
          aria-hidden
        >
          <Icon
            className={cn("h-7 w-7 text-[#6B7280]", iconClassName)}
          />
        </div>
      ) : (
        <Illustration variant={illustration} />
      )}
      <h3 className="mt-4 text-base font-medium text-[#111827]">{title}</h3>
      {description ? (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#6B7280]">
          {description}
        </p>
      ) : null}
      {cta ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {cta}
        </div>
      ) : null}
    </div>
  );
}
