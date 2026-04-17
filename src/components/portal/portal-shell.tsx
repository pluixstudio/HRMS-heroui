"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, PanelLeft, PanelLeftClose } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { portalNavGroups, navItemMatches } from "./nav-config";
import { useSidebar } from "@/context/sidebar-context";
import { PortalTopbar } from "./portal-topbar";
import { DataModeMobileRow } from "./data-mode-topbar";

const NAV_SECTIONS_KEY = "hrms-nav-sections";

function defaultOpenSections(): Record<string, boolean> {
  const o: Record<string, boolean> = {};
  portalNavGroups.forEach((g) => {
    o[g.label] = true;
  });
  return o;
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { collapsed, toggleCollapsed } = useSidebar();
  const [mobileNav, setMobileNav] = React.useState(false);
  const [openSections, setOpenSections] = React.useState<Record<string, boolean>>(
    defaultOpenSections
  );

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(NAV_SECTIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        setOpenSections({ ...defaultOpenSections(), ...parsed });
      }
    } catch {
      /* ignore */
    }
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(NAV_SECTIONS_KEY, JSON.stringify(openSections));
    } catch {
      /* ignore */
    }
  }, [openSections]);

  React.useEffect(() => {
    setMobileNav(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!mobileNav) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileNav(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNav]);

  const NavLinks = ({
    onNavigate,
    collapsed: col,
  }: {
    onNavigate?: () => void;
    collapsed?: boolean;
  }) => {
    const renderItemLink = (item: (typeof portalNavGroups)[0]["items"][0], groupLabel: string) => {
      const active = navItemMatches(pathname, item.href);
      const Icon = item.icon;
      const link = (
        <Link
          href={item.href}
          onClick={onNavigate}
          className={cn(
            "group flex items-center gap-3 rounded-r-lg py-2.5 text-sm font-medium transition-colors",
            col
              ? "justify-center rounded-lg px-2"
              : "border-l-2 border-transparent pl-3 pr-3",
            active
              ? col
                ? "bg-green-50 text-green-700 ring-1 ring-green-200"
                : "border-green-600 bg-green-50 text-green-700"
              : "text-muted-foreground hover:bg-green-50/70 hover:text-green-700"
          )}
        >
          <Icon className="h-[18px] w-[18px] shrink-0" />
          {!col && <span className="truncate">{item.label}</span>}
        </Link>
      );

      const tip = col && groupLabel ? `${groupLabel} · ${item.label}` : item.label;

      if (col) {
        return (
          <div key={`${groupLabel}-${item.href}`}>
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right" className="max-w-[240px] text-xs font-medium">
                {tip}
              </TooltipContent>
            </Tooltip>
          </div>
        );
      }

      return <div key={`${groupLabel}-${item.href}`}>{link}</div>;
    };

    if (col) {
      return (
        <nav className="flex flex-col gap-0.5 p-2">
          {portalNavGroups.map((group) => (
            <div
              key={group.label}
              className="space-y-0.5 border-t border-border/40 pt-2 first:border-0 first:pt-0"
            >
              {group.items.map((item) => renderItemLink(item, group.label))}
            </div>
          ))}
        </nav>
      );
    }

    return (
      <nav className="flex flex-col gap-1 p-2">
        {portalNavGroups.map((group) => (
          <Collapsible
            key={group.label}
            open={openSections[group.label] ?? true}
            onOpenChange={(v) =>
              setOpenSections((s) => ({ ...s, [group.label]: v }))
            }
          >
            <CollapsibleTrigger
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left",
                "text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground",
                "hover:bg-muted/80 hover:text-foreground"
              )}
            >
              <span className="truncate">{group.label}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                  (openSections[group.label] ?? true) && "rotate-180"
                )}
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="overflow-hidden">
              <div className="space-y-0.5 pb-1 pt-0.5">
                {group.items.map((item) => renderItemLink(item, group.label))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        ))}
      </nav>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--portal-canvas)]">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-[var(--portal-sidebar)] shadow-sm md:flex",
          collapsed ? "w-[4.75rem]" : "w-64"
        )}
      >
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border/80 px-2">
          <div
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden pl-1",
              collapsed && "flex-1 justify-center pl-0"
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-green-600 text-sm font-bold text-white shadow-sm">
              F
            </div>
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-semibold tracking-tight">
                  Fíric
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  People operations
                </p>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0 rounded-lg"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeft className="h-[18px] w-[18px]" />
            ) : (
              <PanelLeftClose className="h-[18px] w-[18px]" />
            )}
          </Button>
        </div>

        <ScrollArea className="flex-1 py-2">
          <NavLinks collapsed={collapsed} />
        </ScrollArea>
      </aside>

      <div
        className={cn(
          "flex min-h-screen flex-col",
          collapsed ? "md:ml-[4.75rem]" : "md:ml-64"
        )}
      >
        <PortalTopbar onOpenMobileNav={() => setMobileNav(true)} />

        <main className="flex-1" style={{ paddingBottom: "80px" }}>
          <div className="portal-container mx-auto w-full px-4 py-6 sm:px-5 sm:py-8 md:px-6 lg:px-8 xl:px-10 2xl:px-12">
            {children}
          </div>
        </main>
      </div>

      {mobileNav && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] md:hidden"
            onClick={() => setMobileNav(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[min(100vw-3rem,300px)] flex-col border-r border-border bg-card shadow-2xl md:hidden">
            <div className="flex h-14 items-center gap-3 border-b border-border px-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-green-600 text-sm font-bold text-white">
                F
              </div>
              <span className="font-semibold">Fíric</span>
            </div>
            <ScrollArea className="flex-1">
              <NavLinks
                onNavigate={() => setMobileNav(false)}
                collapsed={false}
              />
            </ScrollArea>
            <div className="border-t border-border p-4">
              <DataModeMobileRow />
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
