"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import type { LucideIcon } from "lucide-react";
import {
  Briefcase,
  Calendar,
  CalendarDays,
  CheckCircle2,
  FileCheck,
  FileSignature,
  Minus,
  Timer,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { trpc } from "@/lib/trpc/react";
import {
  useDashboardHeadcount,
  useDashboardKpis,
  useDashboardLeaveSummary,
  useDashboardPendingActions,
  useDashboardRecentActivity,
  useDashboardRecruitmentFunnel,
} from "@/hooks/useDashboard";
import { useDepartments } from "@/hooks/useDepartments";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { formatAuditEntityBadgeLabel } from "@/lib/audit-format";
import { PageHeader } from "@/components/layout/PageHeader";

function KpiCardSkeleton() {
  return (
    <div className="flex min-h-[152px] flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex animate-pulse items-center gap-3">
        <div className="h-9 w-9 shrink-0 rounded-xl bg-muted" />
        <div className="h-3 w-28 rounded bg-muted" />
      </div>
      <div className="h-10 w-32 animate-pulse rounded bg-muted" />
      <div className="mt-2 h-3 w-40 animate-pulse rounded bg-muted" />
    </div>
  );
}

function TrendLine({
  changePct,
  invert,
}: {
  changePct: number;
  invert?: boolean;
}) {
  const neutral = changePct === 0;
  const effectivePositive = invert ? changePct < 0 : changePct > 0;
  const effectiveNegative = invert ? changePct > 0 : changePct < 0;
  const Icon = neutral ? Minus : changePct > 0 ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-medium",
        neutral && "text-muted-foreground",
        effectivePositive && "text-emerald-700 dark:text-emerald-400",
        effectiveNegative && "text-destructive"
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>
        {neutral
          ? "No change vs last month"
          : `${changePct > 0 ? "+" : ""}${changePct}% vs last month`}
      </span>
    </span>
  );
}

function KpiStatCard({
  label,
  value,
  changePct,
  invertTrend,
  href,
  icon: Icon,
}: {
  label: string;
  value: number;
  changePct: number;
  invertTrend?: boolean;
  href: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group block h-full min-h-[152px] rounded-2xl outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      )}
    >
      <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Icon className="h-4 w-4 text-primary" aria-hidden />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {label}
          </span>
        </div>
        <div className="text-4xl font-bold tracking-tight text-foreground tabular-nums">
          {value.toLocaleString()}
        </div>
        <div className="mt-2 text-sm font-normal text-muted-foreground">
          <TrendLine changePct={changePct} invert={invertTrend} />
        </div>
      </div>
    </Link>
  );
}

function SectionCard({
  eyebrow,
  title,
  description,
  children,
  className,
  titleClassName,
  contentClassName,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  titleClassName?: string;
  contentClassName?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border bg-card p-5 shadow-sm",
        className
      )}
    >
      <div className="mb-4">
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
            {eyebrow}
          </p>
        ) : null}
        <h2 className={cn("text-lg font-bold tracking-tight text-foreground", titleClassName)}>
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm font-normal text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <div
        className={cn(
          "rounded-xl border border-border/50 bg-muted/40 p-4",
          contentClassName
        )}
      >
        {children}
      </div>
    </section>
  );
}

const PENDING_ICONS = {
  leave: CalendarDays,
  document: FileSignature,
  probation: Timer,
} as const;

function pendingRowIconShell(kind: keyof typeof PENDING_ICONS) {
  return cn(
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
    kind === "leave" &&
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/35 dark:text-emerald-300",
    kind === "document" && "bg-primary/10 text-primary dark:bg-primary/20",
    kind === "probation" &&
      "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
  );
}

function DashboardActivityStrip({
  kpis,
}: {
  kpis:
    | {
        totalHeadcount: { value: number };
        docsAwaitingSignature: { value: number };
        pendingLeaveRequests: { value: number };
        upcomingProbationReviews: { value: number };
      }
    | undefined;
}) {
  const items = [
    {
      icon: Users,
      label: "Employees active",
      value: !kpis
        ? "Loading…"
        : kpis.totalHeadcount.value > 0
          ? "All systems go"
          : "No employees on file",
    },
    {
      icon: FileCheck,
      label: "Documents",
      value: !kpis
        ? "Loading…"
        : kpis.docsAwaitingSignature.value === 0
          ? "Up to date"
          : `${kpis.docsAwaitingSignature.value} awaiting signature`,
    },
    {
      icon: Calendar,
      label: "Leave requests",
      value: !kpis
        ? "Loading…"
        : kpis.pendingLeaveRequests.value === 0
          ? "No pending"
          : `${kpis.pendingLeaveRequests.value} pending`,
    },
    {
      icon: TrendingUp,
      label: "Probation reviews",
      value: !kpis
        ? "Loading…"
        : kpis.upcomingProbationReviews.value === 0
          ? "None overdue"
          : `${kpis.upcomingProbationReviews.value} upcoming`,
    },
  ] as const;

  return (
    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(({ icon: ItemIcon, label, value }) => (
        <div
          key={label}
          className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <ItemIcon className="h-4 w-4 text-primary" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-normal text-muted-foreground">{label}</p>
            <p className="text-sm font-semibold text-foreground">{value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AdminDashboardClient() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [deptFilter, setDeptFilter] = React.useState<string>("all");

  const kpisQ = useDashboardKpis();
  const headcountQ = useDashboardHeadcount(
    deptFilter === "all" ? undefined : deptFilter
  );
  const leaveQ = useDashboardLeaveSummary();
  const funnelQ = useDashboardRecruitmentFunnel();
  const activityQ = useDashboardRecentActivity();
  const pendingQ = useDashboardPendingActions();
  const { data: departments } = useDepartments();

  const approveLeave = trpc.dashboard.approveLeaveRequest.useMutation({
    onSuccess: async () => {
      toast.success("Leave request approved");
      await Promise.all([
        utils.analytics.pendingActions.invalidate(),
        utils.analytics.dashboardStats.invalidate(),
        utils.analytics.leaveSummary.invalidate(),
      ]);
    },
    onError: (e) => toast.error(e.message ?? "Could not approve"),
  });

  const rejectLeave = trpc.dashboard.rejectLeaveRequest.useMutation({
    onSuccess: async () => {
      toast.success("Leave request rejected");
      await Promise.all([
        utils.analytics.pendingActions.invalidate(),
        utils.analytics.dashboardStats.invalidate(),
      ]);
    },
    onError: (e) => toast.error(e.message ?? "Could not reject"),
  });

  const resendDoc = trpc.documents.resendDocument.useMutation({
    onSuccess: async () => {
      toast.success("Resend queued");
      await utils.analytics.pendingActions.invalidate();
    },
    onError: (e) => toast.error(e.message ?? "Could not resend"),
  });

  const kpis = kpisQ.data;

  const leaveTotalDays = React.useMemo(() => {
    if (!leaveQ.data?.length) return 0;
    return leaveQ.data.reduce((a, r) => a + r.days, 0);
  }, [leaveQ.data]);

  const funnelTotal = React.useMemo(() => {
    if (!funnelQ.data?.length) return 0;
    return funnelQ.data.reduce((a, r) => a + r.count, 0);
  }, [funnelQ.data]);

  return (
    <div className="w-full min-w-0 space-y-8">
      <PageHeader
        title="Overview"
        description="People, leave, hiring, and activity at a glance."
      />

      <div className="grid auto-rows-fr grid-cols-1 items-stretch gap-4 md:grid-cols-3">
        {kpisQ.isLoading || !kpis ? (
          Array.from({ length: 6 }).map((_, i) => <KpiCardSkeleton key={i} />)
        ) : (
          <>
            <KpiStatCard
              label="Total headcount"
              value={kpis.totalHeadcount.value}
              changePct={kpis.totalHeadcount.changePct}
              href="/people/employees"
              icon={Users}
            />
            <KpiStatCard
              label="New hires this month"
              value={kpis.newHiresThisMonth.value}
              changePct={kpis.newHiresThisMonth.changePct}
              href="/people/employees"
              icon={UserPlus}
            />
            <KpiStatCard
              label="Open positions"
              value={kpis.openPositions.value}
              changePct={kpis.openPositions.changePct}
              href="/recruitment/jobs"
              icon={Briefcase}
            />
            <KpiStatCard
              label="Pending leave requests"
              value={kpis.pendingLeaveRequests.value}
              changePct={kpis.pendingLeaveRequests.changePct}
              invertTrend
              href="/time/leave-requests"
              icon={CalendarDays}
            />
            <KpiStatCard
              label="Docs awaiting signature"
              value={kpis.docsAwaitingSignature.value}
              changePct={kpis.docsAwaitingSignature.changePct}
              invertTrend
              href="/documents/log"
              icon={FileSignature}
            />
            <KpiStatCard
              label="Upcoming probation reviews"
              value={kpis.upcomingProbationReviews.value}
              changePct={kpis.upcomingProbationReviews.changePct}
              invertTrend
              href="/performance/probation"
              icon={Timer}
            />
          </>
        )}
      </div>

      <SectionCard
        eyebrow="Queue"
        title="Pending actions"
        description="Leave, documents, and probation items that need attention."
      >
        {pendingQ.isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[4.5rem] animate-pulse rounded-xl bg-muted/60"
              />
            ))}
          </div>
        ) : !pendingQ.data?.length ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 bg-muted/20 py-12 text-center">
            <CheckCircle2
              className="size-12 text-primary"
              strokeWidth={1.25}
              aria-hidden
            />
            <p className="mt-3 text-sm font-semibold text-foreground">
              All caught up!
            </p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              No pending actions right now.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {pendingQ.data.map((item) => {
                const Icon = PENDING_ICONS[item.kind];
                const when = formatDistanceToNow(item.createdAt, {
                  addSuffix: true,
                });
                const title =
                  item.kind === "leave" ? item.employeeName : item.title;
                const meta =
                  item.kind === "leave"
                    ? `${item.subtitle} · ${when}`
                    : `${item.employeeName} · ${when}`;
                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex flex-col gap-4 rounded-xl border border-border/50 bg-muted/40 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-4">
                      <div className={pendingRowIconShell(item.kind)}>
                        <Icon className="h-5 w-5 shrink-0" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">
                          {title}
                        </p>
                        <p className="text-sm font-normal text-muted-foreground">{meta}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      {item.kind === "leave" ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="border-green-600 text-green-700 hover:bg-green-50 dark:hover:bg-green-950/30"
                            isDisabled={approveLeave.isPending || rejectLeave.isPending}
                            onClick={() => approveLeave.mutate({ id: item.id })}
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="border-red-600 text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                            isDisabled={approveLeave.isPending || rejectLeave.isPending}
                            onClick={() => rejectLeave.mutate({ id: item.id })}
                          >
                            Reject
                          </Button>
                          <Link
                            href="/time/leave-requests"
                            className={cn(
                              buttonVariants({ variant: "ghost", size: "sm" }),
                              "font-semibold inline-flex"
                            )}
                          >
                            View
                          </Link>
                        </>
                      ) : null}
                      {item.kind === "document" ? (
                        <>
                          <Link
                            href="/documents/log"
                            className={cn(
                              buttonVariants({ variant: "outline", size: "sm" }),
                              "font-semibold inline-flex"
                            )}
                          >
                            View
                          </Link>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            isDisabled={resendDoc.isPending}
                            onClick={() => resendDoc.mutate({ id: item.id })}
                          >
                            Resend
                          </Button>
                        </>
                      ) : null}
                      {item.kind === "probation" ? (
                        <Link
                          href={`/performance/probation/${item.id}`}
                          className={cn(
                            buttonVariants({ variant: "primary", size: "sm" }),
                            "font-semibold inline-flex"
                          )}
                        >
                          Start review
                        </Link>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 text-center">
              <Link
                href="/time/leave-requests"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                View all
              </Link>
            </div>
          </>
        )}
      </SectionCard>

      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-2">
        <SectionCard
          eyebrow="People"
          title="Headcount over time"
          className="flex h-full flex-col"
        >
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-normal text-muted-foreground">
              Trailing 12 months (month-end headcount).
            </p>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger
                className="h-8 w-full text-sm sm:w-44"
                aria-label="Department filter"
              >
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {(departments ?? []).map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {headcountQ.isLoading ? (
            <div
              className="h-[280px] animate-pulse rounded-xl bg-muted/60"
              aria-busy="true"
            />
          ) : !headcountQ.data?.length ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No headcount data for this range.
            </p>
          ) : (
            <div className="h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={headcountQ.data}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    tickLine={false}
                    axisLine={{ stroke: "#E2E8F0" }}
                  />
                  <YAxis
                    width={40}
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    tickLine={false}
                    axisLine={{ stroke: "#E2E8F0" }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid #E2E8F0",
                      fontSize: 12,
                    }}
                    formatter={(v) => [
                      typeof v === "number"
                        ? v.toLocaleString()
                        : String(v ?? ""),
                      "Headcount",
                    ]}
                    labelFormatter={(_, payload) =>
                      (payload?.[0]?.payload as { label?: string })?.label ?? ""
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    name="Headcount"
                    stroke="#4CAF50"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard
          eyebrow="Time off"
          title="Leave summary this month"
          className="flex h-full flex-col"
        >
          <p className="mb-4 text-sm font-normal text-muted-foreground">
            Approved working days overlapping the current calendar month.
          </p>
          {leaveQ.isLoading ? (
            <div
              className="h-[280px] animate-pulse rounded-xl bg-muted/60"
              aria-busy="true"
            />
          ) : !leaveQ.data?.length ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No approved leave recorded for this month yet.
            </p>
          ) : (
            <div>
              <div className="relative mx-auto h-[280px] w-full max-w-sm">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={leaveQ.data}
                      dataKey="days"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {leaveQ.data.map((entry) => (
                        <Cell key={entry.leaveTypeId} fill={entry.colorHex} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, _name, item) => {
                        const name =
                          (item?.payload as { name?: string } | undefined)
                            ?.name ?? "Leave";
                        const num =
                          typeof value === "number"
                            ? value
                            : Number(value ?? 0);
                        return [`${num.toFixed(1)} days`, name];
                      }}
                      contentStyle={{
                        borderRadius: 8,
                        border: "1px solid #E2E8F0",
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <p className="text-2xl font-semibold tabular-nums text-foreground">
                    {leaveTotalDays.toFixed(1)}
                  </p>
                  <p className="text-sm font-normal text-muted-foreground">
                    days taken
                  </p>
                </div>
              </div>
              <ul className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 border-t border-border/50 pt-4 text-xs text-foreground">
                {leaveQ.data.map((entry) => (
                  <li key={entry.leaveTypeId} className="flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: entry.colorHex }}
                      aria-hidden
                    />
                    <span className="font-medium">{entry.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {entry.days.toFixed(1)} d
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        eyebrow="Hiring"
        title="Recruitment funnel"
        description="Active applications by pipeline stage."
      >
        {funnelQ.isLoading ? (
          <div className="animate-pulse space-y-3" aria-busy="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 rounded-md bg-muted/60" />
            ))}
          </div>
        ) : funnelTotal === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            0 active candidates in the funnel.
          </p>
        ) : (
          <button
            type="button"
            className="w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF50] focus-visible:ring-offset-2"
            onClick={() => router.push("/recruitment/pipeline")}
            aria-label="Open recruitment pipeline"
          >
            <div className="space-y-4">
              {funnelQ.data!.map((row) => (
                <div key={row.stage} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-foreground">{row.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {row.count}{" "}
                      <span className="text-muted-foreground/70">
                        ({row.percentOfTotal}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-[#4CAF50] transition-all"
                      style={{
                        width: `${Math.min(100, row.percentOfTotal)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-center text-sm font-semibold text-primary">
              Open pipeline →
            </p>
          </button>
        )}
      </SectionCard>

      <SectionCard
        eyebrow="Audit"
        title="Recent activity"
        description="Latest audit events across the portal."
      >
        {activityQ.isLoading ? (
          <div className="animate-pulse space-y-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                <div className="size-9 rounded-full bg-muted/60" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-[75%] rounded bg-muted/60" />
                  <div className="h-3 w-24 rounded bg-muted/60" />
                </div>
              </div>
            ))}
          </div>
        ) : !activityQ.data?.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No activity recorded yet.
          </p>
        ) : (
          <ul
            className="max-h-[320px] space-y-1 overflow-y-auto pr-1"
            aria-label="Recent activity"
          >
            {activityQ.data.map((row) => {
              const initials = row.displayName
                .split(/\s+/)
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const entityLabel = formatAuditEntityBadgeLabel(row.entityType);
              return (
                <li
                  key={row.id}
                  className="flex gap-3 rounded-lg py-2.5 pl-1 pr-2 transition-colors hover:bg-muted/50"
                >
                  <Avatar className="size-9 shrink-0 border border-[#E2E8F0]">
                    {row.avatarUrl ? (
                      <AvatarImage src={row.avatarUrl} alt="" />
                    ) : null}
                    <AvatarFallback className="bg-[#E8F5E9] text-xs text-[#2E7D32]">
                      {initials || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm text-foreground">{row.summary}</p>
                      <Badge variant="secondary" className="text-[10px] font-normal">
                        {entityLabel}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {row.displayName} ·{" "}
                      {formatDistanceToNow(row.createdAt, { addSuffix: true })}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <DashboardActivityStrip kpis={kpis} />
    </div>
  );
}
