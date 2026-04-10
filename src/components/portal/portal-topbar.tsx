"use client";

import Link from "next/link";
import { Menu, Settings, HelpCircle, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "next-auth/react";
import { DataModeTopbar } from "./data-mode-topbar";
import { NotificationCenter } from "./notification-center";
import { SearchDropdown } from "./search-dropdown";

type PortalTopbarProps = {
  onOpenMobileNav: () => void;
};

export function PortalTopbar({ onOpenMobileNav }: PortalTopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex min-h-14 w-full shrink-0 items-center gap-2 border-b border-border bg-card/90 px-3 py-2 shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-card/75 sm:h-14 sm:gap-3 sm:px-4 sm:py-0">
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 shrink-0 rounded-lg md:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
      >
        <Menu className="h-[18px] w-[18px]" />
      </Button>

      <div className="min-w-0 flex-1 md:max-w-2xl lg:max-w-3xl xl:max-w-[40rem]">
        <SearchDropdown />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
        <DataModeTopbar />
        <NotificationCenter />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-9 gap-2 rounded-lg px-1.5 sm:pr-2"
              aria-label="Account menu"
            >
              <Avatar className="h-8 w-8 border border-border shadow-sm">
                <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                  DL
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-[100px] truncate text-left text-sm font-medium lg:inline">
                Demo Lead
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" sideOffset={8}>
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-0.5">
                <span>Demo Lead</span>
                <span className="text-xs font-normal text-muted-foreground">
                  demo@acme.test
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings/company" className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" />
                Workspace settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/dashboard" className="cursor-pointer">
                <HelpCircle className="mr-2 h-4 w-4" />
                Help center
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer text-destructive focus:text-destructive"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
