"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  LayoutDashboard,
  UserCircle,
  Plane,
  FolderOpen,
  CalendarDays,
  LineChart,
  ClipboardList,
  Menu,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { UserMenu } from "@/components/layout/UserMenu";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { PageTransition } from "@/components/layout/page-transition";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc/react";

const employeePortalNavItems = [
  { href: "/me/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/me/profile", label: "My Profile", icon: UserCircle },
  { href: "/me/leave", label: "Leave", icon: Plane },
  { href: "/me/documents", label: "Documents", icon: FolderOpen },
  { href: "/me/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/me/performance", label: "Performance", icon: LineChart },
  { href: "/me/onboarding", label: "Onboarding", icon: ClipboardList },
] as const;

function linkActive(pathname: string, href: string) {
  if (pathname === href) return true;
  if (href !== "/me/dashboard" && pathname.startsWith(`${href}/`)) {
    return true;
  }
  return false;
}

function EmployeeNavLinks({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav className={cn("flex flex-col gap-0.5", className)} aria-label="Employee portal">
      {employeePortalNavItems.map(({ href, label, icon: Icon }) => {
        const active = linkActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
              active
                ? "bg-blue-50 font-medium text-blue-800"
                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            )}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function EmployeeSidebarUserCard({
  displayName,
  avatarUrl,
  isLoading,
}: {
  displayName: string;
  avatarUrl: string | null | undefined;
  isLoading: boolean;
}) {
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "—";

  if (isLoading) {
    return (
      <div className="flex items-center gap-3 px-2 py-1">
        <Skeleton className="size-11 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-full max-w-[10rem]" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-3">
      <Avatar className="size-11 shrink-0 border border-gray-200">
        {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
        <AvatarFallback className="bg-blue-600 text-sm font-semibold text-white">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-gray-900">{displayName}</p>
        <p className="truncate text-xs text-gray-500">Employee portal</p>
      </div>
    </div>
  );
}

export function EmployeeShell({ children }: { children: React.ReactNode }) {
  const { data: session, status: sessionStatus } = useSession();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const profileQuery = trpc.employees.getMyProfile.useQuery(undefined, {
    enabled: sessionStatus === "authenticated",
  });

  const displayName = React.useMemo(() => {
    if (profileQuery.data) {
      const { firstName, lastName, preferredName } = profileQuery.data;
      const legal = [firstName, lastName].filter(Boolean).join(" ").trim();
      return (
        (preferredName?.trim() || legal) ||
        session?.user?.name ||
        session?.user?.email ||
        "Employee"
      );
    }
    return session?.user?.name ?? session?.user?.email ?? "Employee";
  }, [profileQuery.data, session?.user?.email, session?.user?.name]);

  const avatarUrl =
    profileQuery.data?.avatarUrl ?? session?.user?.image ?? undefined;

  return (
    <div className="employee-portal flex min-h-screen bg-[var(--portal-canvas,#F8FAFC)]">
      <aside className="relative hidden w-56 shrink-0 flex-col border-r border-gray-200 bg-white md:flex">
        <div className="flex h-14 items-center border-b border-gray-100 px-4">
          <Link
            href="/me/dashboard"
            className="text-sm font-semibold tracking-tight text-gray-900"
          >
            HRMS Core
          </Link>
        </div>
        <div className="flex flex-1 flex-col gap-4 p-4">
          <EmployeeSidebarUserCard
            displayName={displayName}
            avatarUrl={avatarUrl}
            isLoading={profileQuery.isLoading && sessionStatus === "authenticated"}
          />
          <EmployeeNavLinks className="flex-1" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-gray-200 bg-white px-4 md:px-6">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 md:hidden"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
          <Link
            href="/me/dashboard"
            className="truncate text-sm font-semibold text-gray-900 md:hidden"
          >
            HRMS Core
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <UserMenu />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-auto p-4 outline-none md:p-6"
        >
          <div className="mx-auto w-full min-w-0 max-w-screen-xl overflow-x-hidden">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
      </div>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-sm">
          <DialogHeader className="border-b border-border px-4 py-3 text-left">
            <DialogTitle className="text-base">Menu</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto px-4 py-4">
            <EmployeeSidebarUserCard
              displayName={displayName}
              avatarUrl={avatarUrl}
              isLoading={
                profileQuery.isLoading && sessionStatus === "authenticated"
              }
            />
            <EmployeeNavLinks
              className="mt-4"
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
