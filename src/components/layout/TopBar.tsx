"use client";

import * as React from "react";
import { Menu, Moon, Search, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSearchMenu } from "@/context/search-menu-context";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { UserMenu } from "@/components/layout/UserMenu";
import { SHELL_HORIZONTAL_PADDING } from "@/components/layout/shell-padding";

type TopBarProps = {
  onOpenMobileNav: () => void;
};

/** Desktop ⌘K search trigger (left side of portal top bar). */
export function SearchBar() {
  const { setOpen } = useSearchMenu();

  return (
    <div className="search-bar-wrapper hidden min-w-0 max-w-md flex-1 md:block">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-8 w-full items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-left text-sm text-muted-foreground transition-colors",
          "hover:border-[#2E7D32]/30 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF50]/40"
        )}
      >
        <Search className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
        <span className="min-w-0 flex-1 truncate">Search…</span>
        <kbd className="pointer-events-none hidden items-center gap-1 rounded border border-gray-200 bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-400 sm:flex">
          ⌘K
        </kbd>
      </button>
    </div>
  );
}

export function TopBar({ onOpenMobileNav }: TopBarProps) {
  const { setOpen } = useSearchMenu();
  const { data, status } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header
      role="banner"
      className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-background"
      style={{
        paddingLeft: SHELL_HORIZONTAL_PADDING,
        paddingRight: SHELL_HORIZONTAL_PADDING,
      }}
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

        <SearchBar />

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
      </div>

      <div className="flex flex-shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={() =>
            setTheme(resolvedTheme === "dark" ? "light" : "dark")
          }
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-accent"
          aria-label="Toggle dark mode"
        >
          {!mounted ? (
            <Moon size={16} className="text-muted-foreground" aria-hidden />
          ) : resolvedTheme === "dark" ? (
            <Sun size={16} className="text-muted-foreground" aria-hidden />
          ) : (
            <Moon size={16} className="text-muted-foreground" aria-hidden />
          )}
        </button>
        <NotificationBell />
        {status === "loading" ? (
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-semibold text-white"
            aria-hidden
          >
            {(data as { user?: { name?: string | null } } | null | undefined)
              ?.user?.name?.charAt(0) ?? "U"}
          </div>
        ) : data?.user ? (
          <UserMenu />
        ) : null}
      </div>
    </header>
  );
}
