"use client";

import * as React from "react";
import { Menu, Search } from "lucide-react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSearchMenu } from "@/context/search-menu-context";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { UserMenu } from "@/components/layout/UserMenu";

type TopBarProps = {
  onOpenMobileNav: () => void;
};

export function TopBar({ onOpenMobileNav }: TopBarProps) {
  const { setOpen } = useSearchMenu();
  const { data, status } = useSession();

  return (
    <header className="sticky top-0 z-20 w-full min-w-0 shrink-0">
      <div
        className="flex h-14 min-w-0 items-center justify-between gap-2 border-b border-gray-200 bg-white sm:gap-3"
        style={{ paddingLeft: "100px", paddingRight: "100px" }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <div className="shrink-0 md:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0 rounded-lg"
              onClick={onOpenMobileNav}
              aria-label="Open navigation menu"
            >
              <Menu className="h-[18px] w-[18px]" aria-hidden />
            </Button>
          </div>

          <div className="search-bar-wrapper hidden min-w-0 max-w-md md:block">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className={cn(
                "flex h-8 w-full items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-left text-sm text-muted-foreground transition-colors",
                "hover:border-[#1E40AF]/30 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]/40"
              )}
            >
              <Search className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
              <span className="min-w-0 flex-1 truncate">Search…</span>
              <kbd className="pointer-events-none hidden items-center gap-1 rounded border border-gray-200 bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-400 sm:flex">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0 rounded-lg md:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open search"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden />
          </Button>
          <NotificationBell />
          {status === "loading" ? (
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white"
              aria-hidden
            >
              {(data as { user?: { name?: string | null } } | null | undefined)
                ?.user?.name?.charAt(0) ?? "U"}
            </div>
          ) : data?.user ? (
            <UserMenu />
          ) : null}
        </div>
      </div>
    </header>
  );
}
