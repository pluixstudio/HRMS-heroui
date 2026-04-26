"use client";

import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  CalendarDays,
  ClipboardList,
  Crown,
  FileSignature,
  FolderOpen,
  Plane,
  Target,
  UserCircle,
} from "lucide-react";
import { trpc } from "@/lib/trpc/react";
import { useLeaveBalance } from "@/hooks/useLeaveBalance";
import {Card, CardBody, CardHeader} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/layout/PageHeader";

const quickLinks = [
  { href: "/me/leave/request", label: "Request leave", icon: Plane },
  { href: "/me/calendar", label: "My calendar", icon: CalendarDays },
  { href: "/me/documents", label: "Documents", icon: FolderOpen },
  { href: "/me/performance", label: "Performance", icon: Target },
  { href: "/me/profile", label: "Profile", icon: UserCircle },
  { href: "/me/onboarding", label: "Onboarding", icon: ClipboardList },
] as const;

export function EmployeeDashboardClient() {
  const dash = trpc.employees.myDashboard.useQuery();
  const balance = useLeaveBalance();

  const balanceRows = React.useMemo(() => {
    const b = balance.data;
    if (!b?.balances?.length) return [];
    const byType = new Map<string, (typeof b.balances)[number]>();
    for (const row of b.balances) {
      if (!byType.has(row.leaveTypeId)) byType.set(row.leaveTypeId, row);
    }
    return [...byType.values()];
  }, [balance.data]);

  if (dash.isLoading || balance.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (dash.error || balance.error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {dash.error?.message ?? balance.error?.message}
      </p>
    );
  }

  const d = dash.data!;

  return (
    <div className="space-y-8">
      <PageHeader
        title="My dashboard"
        description="Your leave, documents, and upcoming reviews."
      />

      <section aria-labelledby="balances-heading">
        <h2 id="balances-heading" className="mb-3 text-lg font-medium text-[#111827]">
          Leave balances
        </h2>
        <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {balanceRows.length === 0 ? (
            <EmptyState
              title="No leave types yet"
              description="Your administrator will assign leave types and balances."
              illustration="calendar"
              className="col-span-full border-dashed bg-card/80 sm:col-span-2 lg:col-span-3"
            >
              <Link
                href="/me/leave"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "font-semibold inline-flex"
                )}
              >
                View leave
              </Link>
            </EmptyState>
          ) : (
            balanceRows.map((row) => (
              <Card key={row.leaveTypeId} className="border-border">
                <CardHeader className="pb-2">
                  <h3 className="flex items-center gap-2 text-base font-semibold leading-tight tracking-tight">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: row.colorHex }}
                      aria-hidden
                    />
                    {row.name}
                  </h3>
                </CardHeader>
                <CardBody>
                  <p className="text-3xl font-semibold tabular-nums text-foreground">
                    {row.remaining}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      days left
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">
                    {row.used} used · {row.pending} pending
                  </p>
                </CardBody>
              </Card>
            ))
          )}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <h3 className="text-base font-semibold leading-tight tracking-tight">Upcoming approved leave</h3>
            <Link
              href="/me/leave"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "font-semibold inline-flex"
              )}
            >
              View all
            </Link>
          </CardHeader>
          <CardBody>
            {d.upcomingApprovedLeave.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <CalendarDays
                  className="h-10 w-10 text-gray-300"
                  aria-hidden
                />
                <p className="mt-3 text-sm font-medium text-foreground">
                  No upcoming leave
                </p>
                <p className="mt-1 max-w-xs text-xs text-gray-500">
                  Approved time off will show here with dates.
                </p>
                <Link
                  href="/me/leave/request"
                  className="mt-2 inline-block text-sm text-green-600 hover:text-green-700 hover:underline"
                >
                  Request leave
                </Link>
              </div>
            ) : (
              <ul className="space-y-3">
                {d.upcomingApprovedLeave.map((r) => (
                  <li key={r.id} className="text-sm">
                    <span className="font-medium">{r.leaveType.name}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      · {format(r.startDate, "d MMM")} –{" "}
                      {format(r.endDate, "d MMM yyyy")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold leading-tight tracking-tight">Next review</h3>
          </CardHeader>
          <CardBody>
            {!d.nextReview ? (
              <div className="flex flex-col items-center py-8 text-center">
                <Crown className="h-10 w-10 text-gray-300" aria-hidden />
                <p className="mt-3 text-sm font-medium text-foreground">
                  No review scheduled
                </p>
                <p className="mt-1 max-w-xs text-xs text-gray-500">
                  When your manager schedules a review, details will appear here.
                </p>
                <Link
                  href="/me/performance"
                  className="mt-2 inline-block text-sm text-green-600 hover:text-green-700 hover:underline"
                >
                  Performance
                </Link>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <p className="font-medium">{d.nextReview.type.replace(/_/g, " ")}</p>
                <p className="text-muted-foreground">
                  {format(d.nextReview.periodStart, "d MMM yyyy")} –{" "}
                  {format(d.nextReview.periodEnd, "d MMM yyyy")}
                </p>
                <Badge variant="secondary">{d.nextReview.status.replace(/_/g, " ")}</Badge>
                <div className="pt-2">
                  <Link
                    href="/me/performance"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "font-semibold inline-flex"
                    )}
                  >
                    Open performance
                  </Link>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <Card
        className={cn(
          d.pendingSignatures > 0
            ? "rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20"
            : undefined
        )}
      >
        <CardHeader className="flex flex-row items-center gap-2 space-y-0 pb-2">
          <FileSignature className="h-5 w-5 text-amber-700 dark:text-amber-400" />
          <h3 className="text-base font-semibold leading-tight tracking-tight">Documents awaiting signature</h3>
        </CardHeader>
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {d.pendingSignatures === 0
              ? "You’re all caught up."
              : `${d.pendingSignatures} document(s) need your signature.`}
          </p>
          <Link
            href="/me/documents"
            className={cn(
              buttonVariants({ variant: "primary", size: "sm" }),
              "font-semibold inline-flex"
            )}
          >
            Go to documents
          </Link>
        </CardBody>
      </Card>

      <section aria-labelledby="quick-heading">
        <h2 id="quick-heading" className="mb-3 text-sm font-semibold">
          Quick links
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {quickLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/50"
            >
              <Icon
                className="size-[18px] shrink-0 text-green-500"
                aria-hidden
              />
              <span className="truncate text-sm font-medium text-gray-700">
                {label}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
