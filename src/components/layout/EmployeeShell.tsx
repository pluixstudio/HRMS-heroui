"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  UserCircle,
  Plane,
  FolderOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { UserMenu } from "@/components/layout/UserMenu";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { PageTransition } from "@/components/layout/page-transition";

/** Spec: Home, Leave, Documents, Profile — calendar/performance via dashboard links. */
const mobileNav = [
  { href: "/me/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/me/leave", label: "Leave", icon: Plane },
  { href: "/me/documents", label: "Documents", icon: FolderOpen },
  { href: "/me/profile", label: "Profile", icon: UserCircle },
] as const;

export function EmployeeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="employee-portal flex min-h-screen flex-col bg-[var(--portal-canvas,#F8FAFC)] pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-gray-200 bg-white px-6">
        <Link
          href="/me/dashboard"
          className="text-sm font-semibold text-gray-900"
        >
          HRMS Core
        </Link>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <UserMenu />
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 overflow-auto p-6 outline-none"
      >
        <div className="mx-auto w-full min-w-0 max-w-screen-xl overflow-x-hidden">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>

      <nav
        className="fixed bottom-0 left-0 right-0 z-30 flex min-h-[52px] overflow-x-auto border-t border-border bg-white pb-[env(safe-area-inset-bottom)] pt-2 md:hidden"
        aria-label="Primary"
      >
        {mobileNav.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex min-h-[48px] min-w-[3.25rem] shrink-0 flex-col items-center justify-center gap-0.5 px-2 py-2 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2",
                active
                  ? "text-[#1E40AF]"
                  : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              <span className="max-w-[4.25rem] truncate text-center">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
