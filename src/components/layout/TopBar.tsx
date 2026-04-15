"use client";

import * as React from "react";
import { Menu, Search } from "lucide-react";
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

  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex h-16 w-full shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3 sm:gap-3 sm:px-4"
      )}
    >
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

      <div className="mx-auto hidden min-w-0 flex-1 justify-center px-2 md:flex lg:px-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "flex h-8 w-full max-w-md items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-left text-sm text-muted-foreground transition-colors",
            "hover:border-[#1E40AF]/30 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]/40"
          )}
        >
          <Search className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
          <span className="flex-1 truncate">Search…</span>
          <kbd className="pointer-events-none hidden items-center gap-1 rounded border border-gray-200 bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-400 sm:flex">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-lg md:hidden"
          onClick={() => setOpen(true)}
          aria-label="Open search"
        >
          <Search className="h-[18px] w-[18px]" aria-hidden />
        </Button>
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}
