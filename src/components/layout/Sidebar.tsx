"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { trpc } from "@/lib/trpc/react";

function portalRoleLabel(role: AppRole) {
  if (role === "manager") return "Manager";
  if (role === "employee") return "Employee";
  return "User";
}

function initialsFromDisplayName(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "U";
}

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
        ? "border-blue-600 bg-blue-50 font-medium text-blue-700 dark:border-primary dark:bg-primary/15 dark:text-primary"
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
  const { data: session, status: sessionStatus } = useSession();
  const role = (session?.user?.role ?? "admin") as AppRole;
  const isPortalUser = role === "employee" || role === "manager";
  const showBrandText = !collapsed || variant === "drawer";
  const navCollapsed = variant === "drawer" ? false : collapsed;

  const profileQuery = trpc.employees.getMyProfile.useQuery(undefined, {
    enabled: isPortalUser && sessionStatus === "authenticated",
  });

  const displayName = React.useMemo(() => {
    if (!isPortalUser) return "";
    if (profileQuery.data) {
      const { firstName, lastName, preferredName } = profileQuery.data;
      const legal = [firstName, lastName].filter(Boolean).join(" ").trim();
      return (
        (preferredName?.trim() || legal) ||
        session?.user?.name ||
        session?.user?.email ||
        "User"
      );
    }
    return session?.user?.name ?? session?.user?.email ?? "User";
  }, [
    isPortalUser,
    profileQuery.data,
    session?.user?.email,
    session?.user?.name,
  ]);

  const avatarUrl =
    profileQuery.data?.avatarUrl ?? session?.user?.image ?? undefined;

  const inner = (
    <>
      <div
        className={cn(
          "flex h-16 shrink-0 items-center gap-3 border-b border-gray-100 px-4",
          collapsed && variant !== "drawer" && "justify-center px-2"
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600">
          <span className="text-sm font-bold text-white">HR</span>
        </div>
        {showBrandText ? (
          isPortalUser ? (
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
              <Avatar className="h-8 w-8 shrink-0 border border-gray-200">
                {avatarUrl ? (
                  <AvatarImage src={avatarUrl} alt="" />
                ) : null}
                <AvatarFallback className="bg-blue-600 text-[10px] font-semibold text-white">
                  {initialsFromDisplayName(displayName)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-xs font-semibold text-gray-900">
                  {profileQuery.isLoading ? (
                    <span className="inline-block h-3.5 w-[6rem] max-w-full animate-pulse rounded bg-muted" />
                  ) : (
                    displayName
                  )}
                </p>
                <Badge
                  variant="secondary"
                  className="mt-0.5 h-4 border-0 bg-gray-100 px-1.5 py-0 text-[9px] font-semibold uppercase tracking-wide text-gray-600"
                >
                  {portalRoleLabel(role)}
                </Badge>
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col justify-center gap-0.5 overflow-hidden">
              <p className="truncate text-sm font-semibold leading-tight text-gray-900">
                HRMS Core
              </p>
              <p className="truncate text-[11px] leading-tight text-gray-500">
                People operations
              </p>
            </div>
          )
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
        <div className="shrink-0 border-t border-border p-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              "w-full gap-2 text-muted-foreground hover:text-foreground",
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
        "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-[var(--portal-sidebar,#F8FAFC)] shadow-sm md:flex",
        collapsed ? "w-16" : "w-56"
      )}
    >
      {inner}
    </aside>
  );
}
