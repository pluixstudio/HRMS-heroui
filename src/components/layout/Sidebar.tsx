"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffectivePreviewRole } from "@/hooks/use-effective-preview-role";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSidebar } from "@/context/sidebar-context";
import {
  getLayoutNavForRole,
  navItemIsActive,
} from "@/components/layout/layout-nav";
import type { AppRole } from "@/types/next-auth";

type SidebarNavProps = {
  collapsed: boolean;
  role: AppRole;
  onNavigate?: () => void;
  className?: string;
};

export function SidebarNav({
  collapsed,
  role,
  onNavigate,
  className,
}: SidebarNavProps) {
  const pathname = usePathname();
  const groups = React.useMemo(() => getLayoutNavForRole(role), [role]);

  const linkClass = (active: boolean, col: boolean) =>
    cn(
      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
      col ? "justify-center px-0" : "border-l-2 border-transparent px-3",
      active
        ? "border-green-600 bg-green-50 font-medium text-green-700 dark:border-primary dark:bg-primary/15 dark:text-primary"
        : "font-normal text-muted-foreground hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-muted/60"
    );

  return (
    <nav className={cn("flex flex-col gap-1", className)}>
      {groups.map((group, gi) => (
        <div
          key={group.label}
          className={cn("space-y-0.5", gi > 0 && "mt-4")}
        >
          {!collapsed ? (
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              {group.label}
            </p>
          ) : null}
          {group.items.map((item) => {
            const active = navItemIsActive(pathname, item.href);
            const Icon = item.icon;
            const link = (
              <Link
                href={item.href}
                onClick={onNavigate}
                className={linkClass(active, collapsed)}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                {!collapsed ? (
                  <span className="truncate">{item.label}</span>
                ) : null}
              </Link>
            );

            if (collapsed) {
              return (
                <div key={`${group.label}-${item.href}`}>
                  <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right" className="max-w-[240px] text-xs">
                      {group.label} · {item.label}
                    </TooltipContent>
                  </Tooltip>
                </div>
              );
            }

            return <div key={`${group.label}-${item.href}`}>{link}</div>;
          })}
        </div>
      ))}
    </nav>
  );
}

type SidebarFrameProps = {
  /** Mobile drawer: omit fixed positioning wrapper */
  variant?: "desktop" | "drawer";
  onNavigate?: () => void;
};

export function Sidebar({ variant = "desktop", onNavigate }: SidebarFrameProps) {
  const { collapsed, toggleCollapsed } = useSidebar();
  const role = useEffectivePreviewRole("admin");
  const showBrandText = !collapsed || variant === "drawer";
  const navCollapsed = variant === "drawer" ? false : collapsed;

  const inner = (
    <>
      <div
        className={cn(
          "flex h-16 shrink-0 items-center gap-3 border-b px-4",
          collapsed && variant !== "drawer" && "justify-center px-2"
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-600">
          <span className="text-sm font-bold text-white">HR</span>
        </div>
        {showBrandText ? (
          <div className="flex min-w-0 flex-col justify-center gap-0.5 overflow-hidden">
            <p className="truncate text-sm font-semibold leading-tight text-gray-900 dark:text-foreground">
              Fíric
            </p>
            <p className="truncate text-[11px] leading-tight text-gray-500 dark:text-muted-foreground">
              People operations
            </p>
          </div>
        ) : null}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="py-2 pr-1">
          <SidebarNav
            collapsed={navCollapsed}
            role={role}
            onNavigate={onNavigate}
            className="px-1"
          />
        </div>
      </ScrollArea>

      {variant !== "drawer" ? (
        <div className="flex h-12 shrink-0 items-center border-t border-border px-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              "h-9 w-full gap-2 text-muted-foreground hover:text-foreground",
              collapsed ? "justify-center px-0" : "justify-start"
            )}
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
                <span className="text-xs font-medium">Collapse</span>
              </>
            )}
          </Button>
        </div>
      ) : null}
    </>
  );

  if (variant === "drawer") {
    return (
      <div className="flex h-full flex-col bg-[var(--portal-sidebar,#F8FAFC)]">
        {inner}
      </div>
    );
  }

  return (
    <aside
      className={cn(
        "hidden h-full shrink-0 border-r border-border bg-[var(--portal-sidebar,#F8FAFC)] shadow-sm md:flex md:flex-col",
        collapsed ? "w-16" : "w-56"
      )}
    >
      {inner}
    </aside>
  );
}
